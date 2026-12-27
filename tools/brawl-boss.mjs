// node tools/brawl-boss.mjs [wardrobe] [training] [solo] [local] [boss] [flat]
// BRAWL_HTML may point to the standalone build. Drive all fights via the UI.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const target = process.env.BRAWL_HTML
const file = !target ? new URL('../public/up-brawl/index.html',import.meta.url).href
  : /^file:/i.test(target) ? new URL(target).href : pathToFileURL(target).href
const out = fileURLToPath(new URL('../output/up-brawl/qa/',import.meta.url))
const only = process.argv.slice(2)
const wanted = name => !only.length || only.includes(name)
for (const arg of only) assert.ok(['wardrobe','training','solo','local','boss','flat'].includes(arg),arg)
await mkdir(out,{recursive:true})
const browser = await chromium.launch({channel:'chrome',headless:true})
try {
  const page = await browser.newPage({
    viewport:{width:1600,height:900}, locale:'zh-CN', reducedMotion:'no-preference',
  })
  const errors = []
  page.setDefaultTimeout(8500)
  page.on('pageerror',e => errors.push(e.message))
  page.on('requestfailed',req => {
    if (['script','image','stylesheet'].includes(req.resourceType())) errors.push(req.url().slice(0,120))
  })
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  await page.goto(file,{timeout:30000})
  await page.evaluate(async () => {
    const B = Brawl
    await Promise.all(Object.values(B.images).map(img=>img.decode()))
    for (const key of ['awake','awake-1','awake-2','awake-3','awake-4','title','face','head','head-hit','head-danger','head-awake',
      'sheet1','sheet2','sea',0,1,2,3,4]) {
      if (!B.images['zhao-'+key]?.naturalWidth) throw new Error('Undecoded art zhao-'+key)
    }
    // The wrappers below observe the live simulation and render calls. They do
    // not edit the fighters, inputs, outcome, options or replay.
    const start = B.startMatch, step = B.step, draw = B.renderActors, cut = B.drawAwakening
    B.startMatch = args => {
      const match = start(args)
      if (match) window.round = {game:match.game,mode:match.mode,replay:!!args.record,
        frames:0,draws:0,events:[],cut:null,flat:[],looks:[]}
      return match
    }
    B.step = (game,inputs,dt) => {
      step(game,inputs,dt)
      if (game !== window.round?.game) return
      round.frames++
      for (const e of game.events) {
        round.events.push({...e,frame:round.frames})
        if (e.type === 'ult') round.cut = null
      }
    }
    B.renderActors = (g,preview) => {
      const render = draw(g,preview)
      if (g === window.round?.game && render && !preview) {
        round.draws++
        for (const f of g.fighters) if (f.char.id === 'zhao' && !round.looks.includes(f.char.skin))
          round.looks.push(f.char.skin)
      }
      return render
    }
    B.drawAwakening = (ctx,casters,progress,options) => {
      const item = casters.find(f=>f.char.id === 'zhao')
      if (item && window.round?.game.fighters.includes(item)) {
        if (round.cut && round.cut.frame !== round.frames) throw new Error('Cut-in advanced the simulation')
        round.cut = {index:item.index,skin:item.char.skin,frame:round.frames,progress}
      }
      return cut(ctx,casters,progress,options)
    }
    // The fallback caches each source on an offscreen canvas before drawing it.
    const arena = document.getElementById('arena')
    const sprite = CanvasRenderingContext2D.prototype.drawImage
    const flat = new WeakMap(B.outfits.map((_,i)=>[B.images['zhao-'+i],i]))
    const looks = new WeakMap(B.outfits.map((_,i)=>[B.images['zhao-awake'+(i?'-'+i:'')],i]))
    CanvasRenderingContext2D.prototype.drawImage = function(img,...args) {
      if (looks.has(img)) window.lastCutInSkin = looks.get(img)
      if (img===B.images['zhao-head-awake']) {
        if (this.canvas.classList.contains('boss-impact')) window.bannerSkin=window.lastCutInSkin
        if (this.canvas.classList.contains('gallery-print')) window.cutInFace=true
      }
      const skin = flat.get(img)
      if (skin != null) {
        if (this.canvas === arena) {
          if (window.round && !round.flat.includes(skin)) round.flat.push(skin)
        } else flat.set(this.canvas,skin)
      }
      return sprite.call(this,img,...args)
    }
  })

  const act = async (name,i) => {
    await page.locator('[data-act="'+name+'"]'+
      (i==null?'':'[data-i="'+i+'"]')+':visible').first().click()
    if (errors.length) throw new Error(name+' failed '+errors.join('\n'))
  }
  const rule = (key,value) => page.locator('[data-key="'+key+'"][data-value="'+value+'"]').click()
  const advance = ms => page.clock.fastForward(ms)
  const shot = async label => {
    await page.mouse.move(5,5)
    await page.screenshot({path:out+'v7-'+label+'.png'})
    assert.deepEqual(errors,[])
  }
  const state = () => page.evaluate(() => {
    const {game:g,events,frames,cut,draws,flat,looks,mode,replay} = round
    const z = g.fighters.find(f=>f.char.id==='zhao')
    return {screen:document.querySelector('#scene').className,elapsed:g.elapsed,
      mode,replay,boss:g.boss,remaining:g.remaining,frames,draws,looks,flat,cut,
      ids:g.fighters.map(f=>f.char.id),stocks:g.fighters.map(f=>f.stocks),
      gap:g.fighters[1].x-g.fighters[0].x,damage:g.fighters.map(f=>f.damage),
      index:z?.index,skin:z?.char.skin,bonus:z?.boss,energy:z?.energy,
      action:z?.action,t:z?.actionTime,mood:z&&Brawl.faceState(z),pulse:z?.pulse,
      count:events.length,hits:events.filter(e=>e.index===z?.index && e.type==='hit').map(e=>e.damage)}
  })
  async function until(label,ready,pace=65,limit=110) {
    let s
    for (let n=0;n<limit;n++) {
      if (errors.length) throw new Error(errors.join('\n'))
      s=await state()
      if (ready(s)) return s
      await advance(pace)
    }
    throw new Error(label+' timed out '+JSON.stringify(s))
  }
  async function begin(mode,index,skin,live=true) {
    await act('start')
    const s = await until('start '+mode,s=>s.elapsed>.13,75)
    assert.equal(s.mode,mode)
    assert.equal(s.index,index)
    assert.equal(s.skin,skin)
    assert.equal(s.ids.filter(id=>id==='zhao').length,1)
    assert.equal(s.boss,mode==='boss')
    assert.equal(s.bonus,mode==='boss')
    assert.equal(s.energy,mode==='boss'?100:0)
    assert.equal(s.replay,false)
    assert.equal(s.draws>0,live)
    if (!live) assert.ok(s.flat.includes(skin),'Missing fallback sprite')
    return s
  }
  async function leave() {
    await act('pause')
    await act('home')
  }
  async function resetDuel() {
    await act('supply')
    await act('duel')
    await advance(2100)
    const s = await state()
    assert.equal(s.gap,72)
    assert.deepEqual(s.damage,[0,0])
  }
  async function skin(i) {
    await act('skin',i)
    await advance(100)
    assert.equal(await selectedSkin(),String(i))
  }
  const selectedSkin = () => page.locator('[data-act="skin"][aria-pressed="true"]').getAttribute('data-i')
  async function edit(i) {
    await act('wardrobe')
    await skin(i)
    await page.locator('.boss-nav [data-act=confirmSkin]').click()
    assert.equal(await page.locator('#scene').getAttribute('class'),'select')
  }
  const totals = () => page.evaluate(()=>Brawl.totals().played)
  const current = () => page.evaluate(()=>({
    winner:round.game.winner,ranking:round.game.ranking,seed:round.game.seed,rng:round.game.rng,
    events:round.events,frames:round.frames,
    players:round.game.fighters.map(f=>[f.char.id,f.char.skin,f.boss,f.damage,f.stocks,f.energy,
      f.kos,f.hits,f.dealt,f.x,f.y]),
  }))

  if (wanted('wardrobe')) {
    await shot('home')
    await act('boss')
    assert.equal(await page.locator('[data-act=skin]').count(),5)
    for (let i=0;i<5;i++) {
      await skin(i)
      assert.ok(await page.locator('.boss-stage canvas').isVisible())
      await shot('wardrobe-'+i)
      await act('references')
      assert.ok(await page.locator('#overlay .turnaround').isVisible())
      await shot('reference-'+i)
      await act('close')
      assert.equal(await page.evaluate(()=>{
        window.lastCutInSkin=null
        window.cutInFace=false
        return window.bannerSkin
      }),i,'Wardrobe banner outfit or face mismatch')
      await act('cinema',8)
      await advance(32)
      await advance(560)
      assert.equal(await page.evaluate(()=>window.lastCutInSkin),i,'Awakening outfit mismatch')
      assert.ok(await page.evaluate(()=>window.cutInFace),'Awakening must use the in-game expression')
      await shot('cinema-'+i)
      await act('close')
    }
    await page.keyboard.press('ArrowRight')
    assert.equal(await selectedSkin(),'0')
    await page.keyboard.press('ArrowLeft')
    assert.equal(await selectedSkin(),'4')
    for (const [action,count] of [['moods',4],['combos',3]]) {
      await act(action,8)
      const panels = page.locator('#overlay canvas[data-index="8"]')
      assert.equal(await panels.count(),count)
      const distinct=await panels.evaluateAll(nodes=>new Set(nodes.map(c=>{
        const {data}=c.getContext('2d').getImageData(0,0,c.width,c.height)
        let solid=0,color=0
        for (let i=0;i<data.length;i+=16) if (data[i+3]>100) {
          solid++
          color+=data[i]+3*data[i+1]+7*data[i+2]
        }
        if (solid<1000) throw new Error('Empty preview')
        return solid+'/'+color
      })).size)
      assert.equal(distinct,count)
      await shot('wardrobe-'+action)
      await act('close')
    }
    await act('cinema',8)
    await advance(32)
    await advance(560)
    assert.equal(await page.locator('#overlay canvas').getAttribute('data-index'),'8')
    await shot('cinema')
    await act('close')
    await act('home')
    console.log('Wardrobe, five outfits, keyboard navigation and cut-in passed')
  }
  if (wanted('training')) {
    await act('boss')
    await skin(4)
    await act('bossPlay')
    assert.equal(await page.locator('.slots b').first().textContent(),'赵敏')
    await edit(0)
    await shot('training-select')
    await act('maps')
    await act('map',0)
    await begin('training',0,0)
    for (let i=0;i<5;i++) {
      const before = await state()
      if (i) await act('swapSkin')
      await advance(2000)
      const next = await state()
      assert.ok(next.elapsed>before.elapsed,'Skin change paused training')
      assert.equal(next.skin,i)
      assert.equal(next.draws>before.draws,true)
      assert.ok(next.looks.includes(i))
      assert.deepEqual(next.damage,before.damage)
      assert.equal(next.energy,before.energy)
      await shot('outfit-'+i)
    }
    await act('swapSkin')
    await advance(2000)
    assert.equal((await state()).skin,0)
    await resetDuel()
    await page.keyboard.press('k')
    await until('first palm',s=>s.action==='special' && s.pulse===1,25)
    await shot('palm-1')
    const second = await until('second palm',s=>s.pulse===2,25)
    assert.deepEqual(second.hits,[6,15])
    await shot('palm-2')
    await resetDuel()
    await act('refill')
    await advance(2100)
    await page.keyboard.press('i')
    const cut = await until('training cut-in',s=>s.cut?.progress>=.49,24)
    assert.equal(cut.cut.index,0)
    assert.equal(cut.cut.skin,0)
    assert.equal(cut.mood,'-awake')
    assert.equal(cut.energy,0)
    await shot('awake')
    for (const i of [1,2,3]) {
      const s = await until('wave '+i,s=>s.action==='ult' && s.pulse===i,35)
      assert.deepEqual(s.hits,[6,15,...[6,8,24].slice(0,i)])
      await shot('wave-'+i)
    }
    await leave()
    // Use a second training fight with Zhao as the opponent to inspect damage states.
    await act('training')
    await act('pick',0)
    await act('slot',1)
    await act('pick',8)
    await edit(2)
    await act('maps')
    await act('map',1)
    await begin('training',1,2)
    await resetDuel()
    await act('damage')
    await advance(2100)
    assert.equal((await state()).mood,'-danger')
    await shot('danger')
    await page.keyboard.press('j')
    await until('hurt',s=>s.action==='hit' && s.mood==='-hit',20)
    await shot('hit')
    await until('recovery',s=>s.mood==='-danger')
    await leave()
    console.log('Training shortcuts, live outfits, both palms, three waves and damage states passed')
  }
  for (const mode of ['solo','local']) {
    if (!wanted(mode)) continue
    const index=mode==='local'?1:0, costume=mode==='local'?1:3
    await act(mode)
    await rule('size',4)
    await act('slot',index)
    await act('pick',8)
    await edit(costume)
    assert.equal(await page.locator('.slots b').nth(index).textContent(),'赵敏')
    await shot(mode+'-select')
    await act('maps')
    await act('map',2)
    const start = await begin(mode,index,costume)
    assert.equal(start.ids.length,4)
    await until('ready',s=>s.elapsed>.48)
    await shot(mode+'-four')
    await page.keyboard.press(index?'2':'k')
    await until(mode+' special',s=>s.action==='special' && s.pulse===1,25)
    await shot(mode+'-fight')
    await leave()
    console.log(mode,'4P outfit and special passed')
  }
  assert.equal(await totals(),0)
  if (wanted('boss')) {
    await act('boss')
    await skin(4)
    await act('challenge')
    await act('pick',0)
    assert.deepEqual(await page.locator('.slots b').allTextContents(),['Tim','赵敏'])
    assert.equal(await page.locator('[data-act=slot][data-i="1"]').count(),0)
    await shot('challenge-select')
    await act('maps')
    await act('map',0)
    await rule('difficulty',0)
    await rule('difficulty',1)
    assert.equal(await page.locator('[data-key=difficulty].on').getAttribute('data-value'),'1')
    await shot('challenge-maps')
    const start=await begin('boss',1,4)
    assert.ok(start.remaining>119 && start.remaining<=120)
    assert.deepEqual(start.stocks,[3,3])
    await until('ready',s=>s.elapsed>.46)
    await shot('challenge')
    await page.keyboard.down('d')
    await until('approach',s=>s.gap < 290 || s.cut,40)
    await page.keyboard.up('d')
    const cut=await until('boss cut-in',s=>s.cut?.progress>=.49,35)
    assert.equal(cut.cut.index,1)
    assert.equal(cut.cut.skin,4)
    assert.equal(cut.energy,0)
    await shot('challenge-awake')
    await until('boss final wave',s=>s.pulse===3,40)
    await shot('challenge-wave')
    await page.keyboard.down('a')
    await until('leave arena',s=>s.stocks[0]<3,75)
    await until('result',s=>s.screen==='result',75,450)
    await page.keyboard.up('a')
    await shot('challenge-result')
    const end=await current()
    assert.equal(end.winner,1)
    assert.equal(await totals(),1)
    const card=await page.evaluate(()=>{
      const r=Brawl.history()[0]
      return [r.mode,r.frames,r.players[1].skin,!!r.tape]
    })
    assert.deepEqual(card,['boss',end.frames,4,true])
    await act('replay')
    await act('speed')
    const replay=await until('replay',s=>s.elapsed>.2)
    assert.ok(replay.replay && replay.boss && replay.bonus)
    assert.equal(replay.skin,4)
    await shot('challenge-replay')
    await until('replay result',s=>s.screen==='result',75,300)
    assert.deepEqual(await current(),end)
    assert.equal(await totals(),1)
    await shot('challenge-replay-result')
    await act('home')
    // The history player must use the recorded costume, even after a wardrobe change.
    await act('boss')
    await skin(0)
    await act('home')
    await act('history')
    await shot('challenge-history')
    await act('watch',0)
    const saved=await until('history replay',s=>s.elapsed>.2)
    assert.ok(saved.replay && saved.boss && saved.bonus)
    assert.equal(saved.skin,4)
    await leave()
    assert.equal(await totals(),1)
    console.log('Challenge, AI cast, loss, recorded outfit and exact replay passed',end.frames,'ticks')
  }
  if (wanted('flat')) {
    await act('settings')
    const toggle=page.locator('[data-key=live]')
    assert.equal(await toggle.getAttribute('aria-pressed'),'true')
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'),'false')
    await act('close')
    await act('training')
    await act('pick',8)
    await edit(1)
    await shot('flat-select')
    await act('maps')
    await act('map',0)
    await begin('training',0,1,false)
    await shot('flat-fight')
    await act('swapSkin')
    await advance(2100)
    const swapped=await state()
    assert.equal(swapped.skin,2)
    assert.ok(swapped.flat.includes(2))
    await resetDuel()
    await page.keyboard.press('k')
    await until('fallback palm',s=>s.pulse===1,25)
    await shot('flat-palm')
    await leave()
    console.log('3D disabled, fallback sprites, skin change and palm passed')
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
