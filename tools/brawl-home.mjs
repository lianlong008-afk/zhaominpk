// node tools/brawl-home.mjs  (optionally set BRAWL_HTML to a portable build)
// Use the real animation timeline. Playwright's mock JS clock does not pause CSS.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const target = process.env.BRAWL_HTML
const file = !target ? new URL('../public/up-brawl/index.html',import.meta.url).href
  : /^file:/i.test(target) ? new URL(target).href : pathToFileURL(target).href
const out = fileURLToPath(new URL('../output/up-brawl/qa/',import.meta.url))
await mkdir(out,{recursive:true})
const browser = await chromium.launch({channel:'chrome',headless:true})

async function inspect(touch) {
  const page = await browser.newPage({
    viewport:touch ? {width:640,height:360} : {width:1600,height:900},
    hasTouch:touch,isMobile:touch,locale:'zh-CN',reducedMotion:touch?'reduce':'no-preference',
  })
  const errors = []
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>{
    if (['image','script','stylesheet'].includes(r.resourceType()) &&
      !r.failure()?.errorText.includes('ERR_ABORTED')) errors.push(r.url().slice(0,150))
  })
  const cast = page.locator('#scene.home .intro-cast')
  const fighters = cast.locator('.intro-fighter')
  const scene = name => page.locator('#scene.'+name).waitFor({state:'visible'})
  const act = async (name,i) => {
    const button = page.locator('[data-act="'+name+'"]'+
      (i==null?'':'[data-i="'+i+'"]')+':visible').first()
    if (touch) await button.tap()
    else await button.click()
    assert.deepEqual(errors,[])
  }
  const shot = async label => {
    if (!touch) await page.mouse.move(4,4)
    await page.screenshot({path:out+'v8-home'+label+'.png'})
    assert.deepEqual(errors,[])
  }
  async function checkHome() {
    await scene('home')
    await cast.waitFor({state:'visible'})
    assert.equal(await cast.count(),1)
    assert.equal(await fighters.count(),8)
    await cast.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
    const ids = await fighters.evaluateAll(nodes => {
      const roster = Brawl.roster.map(c=>c.id)
      const seen = nodes.map(node => {
        const id=node.dataset.id, image=node.querySelector('img')
        if (!image) throw new Error('Missing cast image '+id)
        const src=new URL(Brawl.asset(id+'-awake.webp'),document.baseURI).href
        if (image.currentSrc!==src || !image.naturalWidth || !image.naturalHeight)
          throw new Error('Wrong artwork for '+id)
        return id
      })
      return [seen.sort(),roster.sort()]
    })
    assert.deepEqual(ids[0],ids[1])
    await page.waitForFunction(()=>{
      const stage=document.querySelector('#game').getBoundingClientRect()
      // Mobile resize dispatch and the game's 90-degree rotation can land on
      // different frames. Hit-test buttons only once the stage fits again.
      if (stage.x < -1 || stage.y < -1 || stage.right>innerWidth+1 || stage.bottom>innerHeight+1) return false
      return [...document.querySelectorAll('.intro-fighter img')].every(img=>{
        const box=img.getBoundingClientRect()
        const w=Math.min(stage.right,box.right)-Math.max(stage.left,box.left)
        const h=Math.min(stage.bottom,box.bottom)-Math.max(stage.top,box.top)
        return w>20 && h>20 && img.checkVisibility({opacityProperty:true,visibilityProperty:true})
      })
    })
    const reachable = await page.locator('#scene.home [data-act]').evaluateAll(buttons=>buttons.map(el=>{
      const r=el.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2
      const hit=el.contains(document.elementFromPoint(x,y))
      return {name:el.dataset.act,hit}
    }))
    for (const name of ['solo','boss','local','training','guide','gallery','history','settings'])
      assert.ok(reachable.some(b=>b.name===name && b.hit),'Obstructed home button '+name)
    assert.deepEqual(errors,[])
  }

  async function motion(mode) {
    const rows = await fighters.evaluateAll(async nodes => {
      const loops = node => node.getAnimations().filter(a =>
        a.effect?.target===node && a.effect.getTiming().iterations===Infinity)
      await Promise.all(nodes.flatMap(el=>loops(el).map(a=>a.ready)))
      const sample = () => nodes.map(el=>{
        const r=el.getBoundingClientRect()
        return {
          id:el.dataset.id, position:[r.x,r.y,r.width,r.height,getComputedStyle(el).transform],
          loops:loops(el).map(a=>({time:a.currentTime,state:a.playState})),
        }
      })
      const before=sample()
      await new Promise(resolve=>{
        const start=performance.now()
        function next() {
          if (performance.now()-start>=220) resolve()
          else requestAnimationFrame(next)
        }
        requestAnimationFrame(next)
      })
      return [before,sample()]
    })
    const [before,after]=rows
    assert.equal(before.length,8)
    let moved=0
    for (const [i,f] of after.entries()) {
      if (mode==='running') {
        assert.ok(f.loops.some((a,j)=>a.state==='running' && a.time>before[i].loops[j]?.time),
          f.id+' CSS loop is not advancing')
        if (JSON.stringify(f.position)!==JSON.stringify(before[i].position)) moved++
      } else {
        if (mode==='paused') assert.ok(f.loops.length>0,'Dialog discarded the loop for '+f.id)
        assert.ok(f.loops.every(a=>a.state==='paused'),mode+' '+f.id+' is moving')
        assert.deepEqual(f,before[i],mode+' '+f.id+' drifted')
      }
    }
    if (mode==='running') assert.ok(moved>0,'No visible cast movement')
    else {
      const looping=await cast.evaluate(el=>el.getAnimations({subtree:true})
        .filter(a=>a.playState==='running' && a.effect.getTiming().iterations===Infinity)
        .map(a=>a.animationName))
      assert.deepEqual(looping,[],mode+' backdrop is still moving')
    }
  }

  await page.goto(file,{timeout:30000})
  await checkHome()
  if (touch) {
    await motion('reduced')
    await shot('-narrow')
    await act('boss')
    await scene('boss')
    await act('home')
    await checkHome()
    await act('training')
    await scene('select')
    await act('home')
    await page.setViewportSize({width:390,height:844})
    await checkHome()
    await shot('-portrait')
    await act('guide')
    await page.locator('#overlay').waitFor({state:'visible'})
    await act('close')
    await act('solo')
    await scene('select')
    await act('home')
    await checkHome()
    await motion('reduced')
    console.log('Touch controls passed in landscape and rotated portrait')
  } else {
    await motion('running')
    await shot('')
    await motion('running')
    await shot('-motion')
    await act('guide')
    await page.locator('#overlay').waitFor({state:'visible'})
    await motion('paused')
    await shot('-dialog')
    await page.keyboard.press('Escape')
    await page.locator('#overlay').waitFor({state:'hidden'})
    await motion('running')

    // Returning after playing a character from either row should recreate
    // one complete eight-person cast, without leaving stale animations behind.
    for (const i of [7,0]) {
      await act('training')
      await act('pick',i)
      await act('maps')
      await act('start')
      await scene('fight')
      assert.equal(await page.locator('.intro-cast').count(),0)
      await act('pause')
      await act('home')
      await checkHome()
      await motion('running')
    }
    await shot('-returned')
    await page.emulateMedia({reducedMotion:'reduce'})
    await checkHome()
    await motion('reduced')
    await shot('-still')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await motion('running')
    console.log('Eight animated portraits, modal pause, match returns and reduced motion passed')
  }
  assert.deepEqual(errors,[])
  await page.close()
}

try {
  await inspect(false)
  await inspect(true)
} finally {
  await browser.close()
}
