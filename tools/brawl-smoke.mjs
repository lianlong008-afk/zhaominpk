// Run with Node and a local Chrome installation. Set BRAWL_HTML to the standalone
// HTML file (absolute path, file URL, or path relative to the current directory).
// Only observes engine ticks. All player commands go through the browser UI.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const target = process.env.BRAWL_HTML
const file = !target ? new URL('../public/up-brawl/index.html', import.meta.url).href
  : /^file:/i.test(target) ? new URL(target).href : pathToFileURL(target).href
const out = fileURLToPath(new URL('../output/up-brawl/qa/', import.meta.url))
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = []

async function test(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 },
    // Simulate a touch-capable desktop, but actually start its matches by mouse.
    isMobile: mobile, hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(6500)
  page.on('pageerror', e => errors.push(String(e.stack || e.message)))
  page.on('requestfailed', r => {
    if (!r.failure()?.errorText.includes('ERR_ABORTED')) errors.push(r.url() + ' ' + r.failure()?.errorText)
  })
  const shot = name => page.screenshot({ path: out + 'v5-' + name + '.png' })
  const scene = (name, timeout = 6500) => page.locator('#scene.' + name).waitFor({ state: 'attached', timeout })
  const act = async (name, index) => {
    const btn = page.locator('[data-act="' + name + '"]' +
      (index == null ? '' : '[data-i="' + index + '"]') + ':visible').first()
    await (mobile ? btn.tap() : btn.click())
  }
  const pause = async () => {
    await act('pause')
    await page.locator('#overlay').waitFor({ state: 'visible' })
  }
  const checkDefaultPose = async () => {
    assert.equal(await page.locator('.poses .on[aria-pressed="true"]').textContent(), '站姿')
    assert.equal(await page.locator('.heroModel img').count(), 1)
    assert.equal(await page.locator('.heroPrint').count(), 0)
  }
  const enter = async (mode, stage) => {
    await act(mode)
    await scene('select')
    await checkDefaultPose()
    if (mode === 'local') {
      await act('slot', 1)
      assert.deepEqual(await page.locator('.skill kbd').allTextContents(), ['2','5'])
      await act('slot', 0)
      assert.deepEqual(await page.locator('.skill kbd').allTextContents(), ['K','I'])
    }
    if (mode === 'training' && !mobile) {
      await act('slot', 0)
      await act('pick', 2)
      await act('slot', 1)
      await act('pick', 3)
      await shot('02-select')
    }
    await act('maps')
    await scene('maps')
    if (mode==='training') {
      const ultimate = await page.evaluate(()=>Brawl.roster.find(c =>
        c.name===document.querySelector('.teams span').lastChild.textContent.trim()).ultimate)
      assert.ok((await page.locator('.instructions').textContent()).includes(ultimate))
    }
    await act('map', stage)
    if (mode === 'training' && !mobile) await shot('03-maps')
    await page.evaluate(() => { check.game = null })
    await act('start')
    await scene('fight')
    await page.waitForFunction(() => window.check.game?.elapsed > .1)
    await page.locator('#arena').waitFor({ state: 'visible' })
    if (!mobile) {
      assert.ok(await page.locator('#touch').isHidden(), 'Mouse-started match showed touch controls')
      assert.equal(await page.locator('#touch [data-input]:visible').count(), 0)
    }
    assert.equal(await page.evaluate(() => check.game.stage.id), ['skyline','sunset','neon'][stage])
  }
  const toMenu = async () => {
    await pause()
    await act('home')
    await scene('home')
  }
  const results = () => page.evaluate(() => ({
    winner:check.game.winner, order:check.game.ranking, frames:Math.round(check.game.elapsed * 60),
    fighters:check.game.fighters.map(({ char, stocks, kos, hits, damage }) => [char.id, stocks, kos, hits, damage]),
    count:Brawl.totals().played,
  }))
  try {
    await page.goto(file, { timeout: 30000 })
    await scene('home')
    await page.evaluate(async () => {
      const state = window.check = { game:null, events:[], controls:[] }
      const step = Brawl.step
      Brawl.step = (game, inputs, dt) => {
        if (state.game !== game) {
          state.game = game
          state.events = []
          state.controls = game.fighters.map(() => ({}))
        }
        step(game, inputs, dt)
        for (const e of game.events) state.events.push(e.index + ':' + e.type)
        inputs.forEach((input, i) => {
          for (const key in input) if (input[key]) state.controls[i][key] = true
        })
      }
      // Decode every shipped texture, including poses that may not occur in a short round.
      const poses = ['', '-face', '-punch', '-jump', '-run', '-kick', '-hit', '-step', '-special', '-awake', '-title']
      const heads = ['-head', '-head-hit', '-head-danger', '-head-awake']
      const headIds = Brawl.roster.flatMap(c => heads.map(suffix => c.id + suffix))
      const ids = ['city', 'poster-1', 'poster-2', ...headIds,
        ...Object.keys(Brawl.itemTypes).map(key=>'item-'+key),
        ...Brawl.roster.flatMap(c => poses.map(suffix => c.id + suffix))]
      await Promise.all(ids.map(async id => {
        const img = new Image()
        img.src = Brawl.asset(id + '.webp')
        try { await img.decode() }
        catch { throw new Error('Texture decode failed: ' + id + '.webp') }
      }))
      const sources = await Promise.all(headIds.map(async id => {
        const img = Brawl.images[id]
        if (!img) throw new Error('Head not preloaded: ' + id)
        await img.decode()
        if (!img.naturalWidth || !img.naturalHeight) throw new Error('Empty head: ' + id)
        return img.src
      }))
      if (new Set(sources).size !== 32) throw new Error('Expected 32 distinct expression textures')
      const track = new Audio(Brawl.asset('battle.mp3'))
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Music load timeout')), 5000)
        track.oncanplay = () => { clearTimeout(timer); resolve() }
        track.onerror = () => { clearTimeout(timer); reject(new Error('Music decode failed')) }
        track.load()
      })
      if (!(track.duration > 47 && track.duration < 49)) throw new Error('Unexpected music duration')
    })
    if (mobile) {
      await enter('training', 0)
      for (const key of ['up','attack']) await page.locator('[data-input="' + key + '"]').tap()
      await page.waitForFunction(() => check.events.includes('0:jump') && check.events.includes('0:attack'))
      await shot('08-touch')
      await toMenu()
      await enter('solo', 1)
      await page.locator('#touch [data-input="attack"]').waitFor({state:'visible'})
      await shot('09-touch-four')
      await toMenu()
      console.log('Landscape touch controls passed')
      return
    }

    await shot('01-home')
    await act('guide')
    assert.deepEqual(await page.locator('.keyrow').last().locator('b,kbd').allTextContents(), ['专属大招','I','5','Y'])
    await page.keyboard.press('Escape')
    await act('gallery')
    await page.locator('.gallery-print[data-page="0"]').waitFor()
    await shot('01-gallery')
    await act('gallery',1)
    await page.locator('.gallery-print[data-page="1"]').waitFor()
    await shot('01-gallery-2')
    await page.keyboard.press('ArrowLeft')
    await page.locator('.gallery-print[data-page="0"]').waitFor()
    await page.keyboard.press('Escape')
    await act('solo')
    await scene('select')
    for(let i=0; i<8; i++) {
      await act('pick',i)
      await checkDefaultPose()
      const ch=await page.evaluate(i=>Brawl.roster[i],i)
      assert.equal(await page.locator('.heroBio h2').textContent(), ch.name)
      assert.ok(ch.ultimate && ch.ultDesc)
      assert.deepEqual(await page.locator('.skill kbd').allTextContents(), ['K','I'])
      assert.deepEqual(await page.locator('.skill strong').allTextContents(), [ch.skill,ch.ultimate])
      assert.deepEqual(await page.locator('.skill p').allTextContents(), [ch.desc,ch.ultDesc])
      assert.deepEqual(await page.locator('.meter').evaluateAll(all=>all.map(m=>m.querySelectorAll('.lit').length)),
        [ch.power,ch.speed,ch.recovery])
      const overflow=await page.locator('.heroData, .skill, .skill h3, .skill p').evaluateAll(nodes =>
        nodes.some(el=>el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1))
      assert.equal(overflow,false,'Skill panel overflow for '+ch.id)
      if(await page.locator('.face-view').isVisible()){
        await act('moods')
        assert.equal(await page.locator('#overlay h2').textContent(), ch.name + ' · 战斗表情')
        assert.deepEqual(await page.locator('.moodsheet b').allTextContents(),['常态','受击','濒危','觉醒'])
        assert.equal(await page.locator('.moodsheet canvas').count(),4)
        await page.keyboard.press('ArrowRight')
        assert.equal(await page.locator('.moodsheet canvas').first().getAttribute('data-index'),String((i+1)%8))
        await act('close')
      }
      await act('cinema')
      await page.locator('canvas.gallery-print').waitFor()
      assert.equal(await page.locator('canvas.gallery-print').getAttribute('data-index'),String(i))
      await page.keyboard.press('ArrowLeft')
      assert.equal(await page.locator('canvas.gallery-print').getAttribute('data-index'),String((i+7)%8))
      await act('close')
      for(const [pose,suffix] of ['', '-punch', '-kick', '-special'].entries()){
        if (pose) await act('pose',pose)
        const asset=await page.evaluate(([i,suffix])=>Brawl.asset(Brawl.roster[i].id+suffix+'.webp'),[i,suffix])
        assert.equal(await page.locator('.heroModel img').getAttribute('src'),asset)
      }
      if (i===1) await shot('02-fighter')
      await act('pose',4)
      const preview=await page.locator('.heroPrint').getAttribute('style')
      const sheet=await page.evaluate(i=>Brawl.asset('poster-'+(1+(i>>2))+'.webp'),i)
      assert.ok(preview.includes(sheet),'Wrong portrait sheet')
      assert.equal(await page.locator('.heroModel').count(),0)
      await act('pose',0)
    }
    for(let i=6;i>=0;i--) await act('pick',i)
    await act('home')
    console.log('Both gallery pages, eight portraits, 32 heads, 32 poses and 16 skill descriptions passed')
    await enter('training', 2)
    assert.deepEqual(await page.evaluate(() => check.game.fighters.map(f => f.char.id)), ['lin','he'])
    await act('damage')
    assert.deepEqual(await page.evaluate(() => check.game.fighters.map(Brawl.faceState)), ['-danger','-danger'])
    await act('damage')
    assert.deepEqual(await page.evaluate(() => check.game.fighters.map(Brawl.faceState)), ['',''])
    await act('refill')
    assert.ok((await page.locator('#notice').textContent()).includes(await page.evaluate(()=>check.game.fighters[0].char.ultimate)))
    await page.keyboard.press('i')
    await page.waitForFunction(() => check.events.includes('0:ult'))
    await page.waitForFunction(() => check.events.includes('0:ultPulse'))
    await act('dummy')
    await page.waitForFunction(() => Object.keys(check.controls[1]).length)
    await shot('04-training')
    await pause()
    const before = await page.evaluate(() => check.game.elapsed)
    await shot('05-paused')
    assert.equal(await page.evaluate(() => check.game.elapsed), before, 'Simulation advanced while paused')
    await act('resume')
    await page.waitForFunction(t => check.game.elapsed > t, before)
    await toMenu()
    assert.equal(await page.evaluate(() => Brawl.totals().played), 0)

    await enter('solo', 1)
    assert.equal(await page.evaluate(() => check.game.fighters.length), 4)
    await page.waitForFunction(() => Object.keys(check.controls[1]).length)
    await shot('06-solo')
    await page.keyboard.down('j')
    await page.waitForFunction(() => check.events.includes('0:attack') &&
      check.game.fighters[0].action === 'attack' && check.game.fighters[0].actionTime >= .065)
    await shot('06-solo-attack')
    await page.keyboard.up('j')
    await toMenu()
    assert.equal(await page.evaluate(() => Brawl.totals().played), 0)

    await enter('local', 0)
    await page.keyboard.press('j')
    await page.keyboard.press('1')
    await page.waitForFunction(() => check.events.includes('0:attack') && check.events.includes('1:attack'))
    // Let 1P walk off the edge after each respawn to finish a real match quickly.
    await page.keyboard.down('a')
    await scene('result', 45000)
    await page.keyboard.up('a')
    const original = await results()
    assert.equal(original.count, 1)
    assert.equal(original.winner, 1)
    await shot('07-result')
    await act('replay')
    await scene('fight')
    await scene('result', 45000)
    assert.deepEqual(await results(), original, 'Replaying changed the result or counted twice')
    await act('home')
    await scene('home')
    await page.reload()
    assert.equal(await page.evaluate(() => Brawl.totals().played), 1)
    assert.ok(await page.evaluate(() => Boolean(Brawl.history()[0]?.tape)))
    console.log('Desktop flow and replay passed', original)
  } catch (err) {
    await shot(mobile ? 'failure-mobile' : 'failure-desktop').catch(() => {})
    console.error('Scene', await page.locator('#scene').getAttribute('class').catch(() => '?'), errors)
    throw err
  } finally {
    await page.close()
  }
}
try {
  await test(false)
  await test(true)
  assert.deepEqual(errors, [])
  console.log('UP Brawl smoke tests passed. Screenshots saved in', out)
} finally {
  await browser.close()
}
