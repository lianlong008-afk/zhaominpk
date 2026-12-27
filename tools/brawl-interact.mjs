// node tools/brawl-interact.mjs [fighter id ...] [local] [touch] [combo]
// BRAWL_HTML may point at the portable build.
// Observe the fixed-step engine, but drive the game only through its UI.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const target = process.env.BRAWL_HTML
const file = !target ? new URL('../public/up-brawl/index.html', import.meta.url).href
  : /^file:/i.test(target) ? new URL(target).href : pathToFileURL(target).href
const out = fileURLToPath(new URL('../output/up-brawl/qa/', import.meta.url))
const only = process.argv.slice(2)
const wanted = id => !only.length || only.includes(id)
await mkdir(out, { recursive:true })
const browser = await chromium.launch({ channel:'chrome', headless:true })

async function session(touch) {
  const page = await browser.newPage({
    viewport:touch ? {width:896, height:414} : {width:1600, height:900},
    locale:'zh-CN', hasTouch:touch, isMobile:touch, reducedMotion:'no-preference',
  })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('requestfailed', req => {
    if (['script','stylesheet','image'].includes(req.resourceType()))
      errors.push(req.url().slice(0,130))
  })
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  await page.goto(file)
  const { roster, items } = await page.evaluate(async () => {
    const B = Brawl
    await Promise.all(Object.values(B.images).map(img => img.decode()))
    const items = Object.keys(B.itemTypes)
    for (const id of items) {
      if (!B.images['item-' + id]?.naturalWidth) throw new Error('Missing item art ' + id)
    }
    const step = B.step
    B.step = (game, inputs, dt) => {
      step(game, inputs, dt)
      if (window.bout?.game !== game) window.bout = { game, events:[], drawn:[] }
      bout.events.push(...game.events)
    }
    for (const name of ['drawSupplies','drawGrip','drawFlight']) {
      const draw = B[name]
      if (!draw) throw new Error('Missing ' + name)
      B[name] = (ctx, value, ...args) => {
        const result = draw(ctx, value, ...args)
        if (window.bout) {
          const ids = name === 'drawGrip' ? [value.item]
            : value.items.filter(it => (it.mode === 'fly') === (name === 'drawFlight')).map(it => it.id)
          for (const id of ids) if (id && !bout.drawn.includes(name + id)) bout.drawn.push(name + id)
        }
        return result
      }
    }
    return {roster:B.roster.map(c => c.id), items}
  })
  assert.equal(roster.length, 8)
  assert.equal(items.length, 6)
  for (const arg of only) assert.ok([...roster,'touch','local','combo'].includes(arg), 'Unknown case ' + arg)
  const act = async (name, i) => {
    const button = page.locator('[data-act="' + name + '"]' +
      (i == null ? '' : '[data-i="' + i + '"]') + ':visible').first()
    if (touch) await button.tap()
    else await button.click()
  }
  const use = () => touch ? page.locator('#touch [data-input="interact"]').tap() : page.keyboard.press('u')
  const shot = async label => {
    if (!touch) await page.mouse.move(5,5)
    await page.screenshot({path:out + 'v6-' + label + '.png'})
    assert.deepEqual(errors, [])
  }
  const read = () => page.evaluate(() => {
    if (!window.bout) return {}
    const {game:g, events, drawn} = bout
    const [p,q] = g.fighters
    return {
      id:p.char.id, elapsed:g.elapsed, events, drawn, gap:q.x - p.x, facing:p.face,
      action:p.action, t:p.actionTime, item:p.item, near:Brawl.nearItem(g,p)?.id,
      fly:g.items.find(it => it.mode === 'fly'), carry:p.carry, caughtBy:p.caughtBy,
      target:q.action, targetTime:q.actionTime, targetDamage:q.damage, targetY:q.y,
      moving:p.vx, grounded:p.grounded, combo:p.combo,
    }
  })
  const advance = ms => page.clock.fastForward(ms)
  async function until(label, ready, pace=40) {
    let s
    for (let i=0; i<100; i++) {
      if (errors.length) throw new Error(errors.join('\n'))
      s = await read()
      if (ready(s)) return s
      await advance(pace)
    }
    throw new Error(label + ' timed out ' + JSON.stringify(s))
  }
  async function start(i, mode='training') {
    await act(mode)
    await act('pick',i)
    await act('slot',1)
    await act('pick',(i+1)%roster.length)
    await act('maps')
    await act('map',i%3)
    await page.evaluate(() => { window.bout = null })
    await act('start')
    const s = await until('fight', s => s.id === roster[i] && s.elapsed > .13, 75)
    assert.equal(s.item,null)
    assert.equal(await page.locator('#touch').isVisible(),touch)
  }
  async function leave() {
    await act('pause')
    await act('home')
  }
  async function supply(photo) {
    const before = (await read()).elapsed
    await act('supply')
    assert.equal(await page.locator('[data-act="deliver"]').count(),6)
    if (photo) {
      await page.locator('.itemshelf img').evaluateAll(images => Promise.all(images.map(img => img.decode())))
      await advance(400)
      assert.equal((await read()).elapsed,before)
      await shot(photo)
    }
  }
  async function duel() {
    await supply()
    await act('duel')
    await advance(2100)
    const s = await read()
    assert.equal(s.gap,72)
    assert.equal(s.item,null)
    assert.equal(s.targetDamage,0)
    assert.equal(s.carry,-1)
    assert.equal(s.near,undefined)
  }
  async function item(i) {
    const id = items[i]
    await duel()
    // Walk back to let the projectile travel before turning toward the dummy.
    await page.keyboard.down('a')
    await until('back away',s => s.gap > 295,60)
    await page.keyboard.up('a')
    await page.keyboard.press('d')
    await until('turn right',s => s.facing === 1 && s.moving === 0)
    await supply(i === 0 ? 'supply' : null)
    await act('deliver',i)
    await advance(2100)
    const ground = await until('drop ' + id, s => s.near === id)
    assert.ok(ground.drawn.includes('drawSupplies'+id))
    if (!i) await shot('drop-' + id)
    await use()
    const held = await until('pickup ' + id,s => s.item === id && s.action === 'idle')
    assert.ok(held.drawn.includes('drawGrip'+id))
    assert.ok(held.events.some(e => e.type === 'pickup' && e.item === id))
    await shot('held-' + id)
    await use()
    const fly = await until('flight ' + id,s => s.fly?.id === id && s.fly.age >= .11,24)
    assert.ok(fly.drawn.includes('drawFlight'+id))
    assert.equal(fly.item,null)
    await shot('flight-' + id)
    const hit = await until('impact ' + id,s => s.events.some(e => e.type === 'hit' && e.style === id),24)
    assert.ok(hit.targetDamage > 0)
    await shot('impact-' + id)
  }
  async function grab(style, label) {
    await duel()
    await use()
    const held = await until('lift',s => s.carry === 1 && s.action === 'carry' && s.t >= .5)
    assert.equal(held.target,'caught')
    assert.ok(held.targetY < 565)
    assert.ok(held.events.some(e => e.type === 'catch' && e.target === 1))
    await shot('lift-' + label)
    const direction = {loft:'w', smash:'s'}[style]
    if (direction) await page.keyboard.down(direction)
    await use()
    const thrown = await until('throw ' + style,s => s.carry < 0 && s.target === 'hit',20)
    if (direction) await page.keyboard.up(direction)
    assert.ok(thrown.events.some(e => e.type === 'throw' && e.style === style))
    assert.ok(thrown.targetDamage > 0)
    await until('throw recoil',s => s.targetTime >= .06,20)
    await shot('throw-' + label)
  }
  async function combo(id) {
    await duel()
    const at = (await read()).events.length
    await page.keyboard.down('j')
    const last = await until('three hits ' + id,s =>
      s.events.slice(at).filter(e => e.type === 'hit').length === 3)
    await page.keyboard.up('j')
    const events = last.events.slice(at)
    assert.deepEqual(events.filter(e => e.type === 'attack').map(e => e.combo),[1,2,3])
    assert.deepEqual(events.filter(e => e.type === 'hit').map(e => e.damage),[6,7,12])
    assert.equal(last.target,'hit')
    assert.equal(last.combo,3)
    await shot('combo-' + id)
  }
  if (!touch && wanted('combo')) {
    await act('training')
    await act('pick',0)
    await page.locator('.heroModel canvas').waitFor()
    await page.locator('#scene [data-act="combos"]').waitFor()
    await shot('newselect')
    await act('combos',0)
    const panels = page.locator('#overlay .combosheet canvas')
    const play = page.locator('#overlay button[data-act="playCombo"]')
    const preview = async index => {
      const samples = await panels.evaluateAll(canvases => canvases.map(c => {
        const { data } = c.getContext('2d').getImageData(0,0,c.width,c.height)
        let opaque = 0, sum = 0
        for (let p=0; p<data.length; p+=16) {
          if (data[p+3] < 100) continue
          opaque++
          sum += data[p] + data[p+1]*3 + data[p+2]*7
        }
        return {index:Number(c.dataset.index), fill:opaque*16/data.length, opaque, sum}
      }))
      assert.deepEqual(samples.map(s => s.index),[index,index,index])
      for (const s of samples) assert.ok(s.fill > .025, 'Empty combo preview for ' + roster[index])
      return samples
    }
    const frames = new Set()
    for (const [i,id] of roster.entries()) {
      if (i) await page.keyboard.press('ArrowRight')
      const stills = await preview(i)
      assert.equal(new Set(stills.map(s => s.opaque+'/'+s.sum)).size,3,id + ' has duplicate moves')
      frames.add(stills.map(s => s.opaque+'/'+s.sum).join(','))
      assert.deepEqual(await page.locator('.combosheet em').allTextContents(),['+6%','+7%','+12%'])
      assert.equal(await play.getAttribute('aria-pressed'),'false')
      await shot('moves-' + id)
      await act('playCombo')
      assert.equal(await play.getAttribute('aria-pressed'),'true')
      await advance(65)
      const first = await preview(i)
      await advance(65)
      assert.notEqual(first[0].opaque,(await preview(i))[0].opaque,id + ' slow motion did not advance')
      await act('playCombo')
      await advance(100)
      assert.equal(await play.getAttribute('aria-pressed'),'false')
      const frozen = await preview(i)
      // A second WebGL draw can round a few edge colors differently.
      for (const [j,s] of frozen.entries()) {
        assert.ok(Math.abs(s.opaque/stills[j].opaque-1) < .002 && Math.abs(s.sum/stills[j].sum-1) < .002,
          id + ' did not return to still frames')
      }
      await advance(120)
      assert.deepEqual(await preview(i),frozen,id + ' did not stop')
    }
    assert.equal(frames.size,8)
    await page.keyboard.press('ArrowRight')
    await preview(0)
    await page.keyboard.press('ArrowLeft')
    await preview(7)
    await page.locator('#overlay [data-act="combos"][data-i="0"]').click()
    await preview(0)
    await page.locator('#overlay [data-act="combos"][data-i="7"]').click()
    await preview(7)
    // Allow a complete slow-motion cycle to finish without manual intervention.
    await act('playCombo')
    const phases = new Set()
    for (let tick=0; tick<52; tick++) {
      await advance(68)
      const phase = await panels.evaluateAll(nodes => nodes.findIndex(c => c.parentNode.classList.contains('playing')))
      if (phase < 0) break
      phases.add(phase)
    }
    assert.deepEqual([...phases],[0,1,2])
    assert.equal(await play.getAttribute('aria-pressed'),'false')
    await act('close')
    assert.equal(await page.locator('#overlay').isVisible(),false)
    assert.equal(await page.locator('[data-act="pick"][aria-pressed="true"]').getAttribute('data-i'),'0')
    await act('home')
    console.log('Eight combo sheets, 24 poses, keyboard and button paging, slow motion and stills passed')
  }
  if (!touch) {
    for (const [i,id] of roster.entries()) {
      if (!wanted(id)) continue
      await start(i)
      if (items[i]) await item(i)
      await grab(['fling','loft','smash'][i%3],id)
      await combo(id)
      await leave()
      console.log(id, items[i] || '', 'lift, throw, combo passed')
    }
  }
  if (!touch && wanted('local')) {
    // Local keyboard controls: approach, 2P top-row 4 grab and 1P L escape.
    await start(0,'local')
    await page.keyboard.down('d')
    await page.keyboard.down('ArrowLeft')
    await until('approach',s => s.gap < 95,24)
    await page.keyboard.up('d')
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('4')
    await until('P2 carry',s => s.caughtBy === 1 && s.t > .42)
    await shot('local-caught')
    await page.keyboard.press('l')
    await until('P1 escape',s => s.action === 'escape' && s.caughtBy === -1)
    await shot('local-escape')
    await leave()
    console.log('Local keyboard grab and escape passed')
  }
  if (touch) {
    await start(4)
    const boxes = await page.locator('#touch [data-input]').evaluateAll(nodes =>
      nodes.map(el => {
        const {x,y,right,bottom} = el.getBoundingClientRect()
        const cx = (x+right)/2, cy = (y+bottom)/2
        if (document.elementFromPoint(cx,cy)?.closest('[data-input]') !== el)
          throw new Error('Obscured control ' + el.dataset.input)
        return {x,y,right,bottom,cx,cy,r:(right-x)/2,id:el.dataset.input}
      }))
    assert.equal(boxes.length,10)
    assert.ok(boxes.some(b=>b.id==='heavy'))
    for (const [i,a] of boxes.entries()) {
      assert.ok(a.x >= 0 && a.y >= 0 && a.right <= 896 && a.bottom <= 414,a.id)
      // CSS border-radius:50% gives these buttons circular pointer targets.
      for (const b of boxes.slice(i+1)) assert.ok(Math.hypot(a.cx-b.cx,a.cy-b.cy) >= a.r+b.r,
        a.id + ' overlaps ' + b.id)
    }
    await supply('touch-supply')
    await act('deliver',5)
    await advance(2100)
    await use()
    await until('mobile pickup',s => s.item === items[5] && s.action === 'idle')
    await shot('touch-held')
    await use()
    await until('mobile toss',s => s.fly?.id === items[5])
    await grab('fling','touch')
    await leave()
    console.log('Mobile hitboxes, touch pickup, toss and throw passed')
  }
  assert.equal(await page.evaluate(() => Brawl.totals().played),0)
  assert.deepEqual(errors,[])
  await page.close()
}

try {
  if (!only.length || only.some(id => id !== 'touch')) await session(false)
  if (wanted('touch')) await session(true)
} finally {
  await browser.close()
}
