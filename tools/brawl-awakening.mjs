// node tools/brawl-awakening.mjs  (optionally set BRAWL_HTML to a standalone build)
// Uses a real two-player match and the generated input tape. No charge, time,
// positions or combat events are injected into the live match or its replay.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const target = process.env.BRAWL_HTML
const file = !target ? new URL('../public/up-brawl/index.html', import.meta.url).href
  : /^file:/i.test(target) ? new URL(target).href : pathToFileURL(target).href
const out = fileURLToPath(new URL('../output/up-brawl/qa/', import.meta.url))
await mkdir(out, { recursive:true })
const browser = await chromium.launch({ channel:'chrome', headless:true })
try {
  const page = await browser.newPage({
    viewport:{width:1600, height:900}, locale:'zh-CN', reducedMotion:'no-preference',
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(6500)
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  await page.goto(file)
  const faces = await page.evaluate(() => {
    const B = Brawl
    // Isolated fixtures exercise exact thresholds and a true knockout/respawn.
    return B.roster.map((char,i) => {
      const roster = [char,B.roster[(i+1)%B.roster.length]]
      const g = B.createGame({stage:B.stages[0], roster, training:true})
      const f = g.fighters[0]
      const states = [B.faceState(f)]
      f.damage = 99
      states.push(B.faceState(f))
      f.damage = 100
      states.push(B.faceState(f))
      f.stun = .1
      f.action = 'hit'
      states.push(B.faceState(f))
      f.action = 'ult'
      states.push(B.faceState(f)) // Stun takes priority over the remaining action.
      f.stun = 0
      states.push(B.faceState(f))
      f.action = 'idle'
      states.push(B.faceState(f))
      f.y = 1050
      B.step(g)
      if (!f.respawn) throw new Error('Fixture did not leave the arena')
      states.push(B.faceState(f))
      for (let i=0; i<120 && f.respawn; i++) B.step(g)
      states.push(B.faceState(f))
      // Run a full held attack through the same fixed-step engine as a live fight.
      const combo = B.createGame({stage:B.stages[0], roster, training:true})
      const [a,b] = combo.fighters
      a.x = 706
      b.x = 768
      const attacks = [], hits = []
      for (let tick=0; tick<55; tick++) {
        B.step(combo, [{attack:true},{}])
        for (const e of combo.events) {
          if (e.type === 'attack') attacks.push(e.combo)
          if (e.type === 'hit') hits.push([e.damage,B.faceState(b)])
        }
      }
      return {id:char.id, states, damage:f.damage, attacks, hits}
    })
  })
  assert.equal(faces.length,8)
  for (const f of faces) {
    assert.deepEqual(f.states, ['', '', '-danger', '-hit', '-hit', '-awake', '-danger', '', ''], f.id)
    assert.equal(f.damage, 0)
    assert.deepEqual(f.attacks, [1,2,3], f.id)
    assert.deepEqual(f.hits, [[6,'-hit'],[7,'-hit'],[12,'-hit']], f.id)
  }
  console.log('Eight fighters passed 99/100% thresholds, expression priority, respawn and three-hit combos')

  await page.evaluate(() => {
    const draw = Brawl.drawAwakening, step = Brawl.step
    Brawl.step = (game, inputs, dt) => {
      step(game, inputs, dt)
      if (window.duel?.game !== game)
        window.duel = {game, frames:0, casts:[], pulses:[], progress:0, draws:0}
      duel.frames++
      for (const e of game.events) {
        if (e.type === 'ult') duel.casts.push([duel.frames,e.index])
        if (e.type === 'ultPulse') duel.pulses.push([duel.frames,e.index,e.pulse])
      }
    }
    Brawl.drawAwakening = (ctx, casters, progress, options) => {
      if (casters.map(f => f.index).sort().join() !== '0,1') throw new Error('Missing caster')
      if (duel.frames !== duel.casts[0][0]) throw new Error('Cut-in consumed simulation frames')
      if (!(progress >= duel.progress && progress <= 1)) throw new Error('Cut-in progress invalid')
      duel.progress = progress
      duel.draws++
      return draw(ctx, casters, progress, options)
    }
  })
  const act = (action, i) => page.locator('[data-act="' + action + '"]' +
    (i == null ? '' : '[data-i="' + i + '"]') + ':visible').first().click()
  const state = () => page.evaluate(() => {
    if (!window.duel) return {}
    const {game,frames,casts,pulses,progress,draws} = duel
    const [a,b] = game.fighters
    return {frames, casts, pulses, progress, draws, elapsed:game.elapsed, gap:b.x-a.x,
      stunned:!!(a.stun || b.stun), busy:!!(a.lock || b.lock || a.invuln || b.invuln),
      energy:[a.energy,b.energy], result:document.querySelector('#scene').className === 'result'}
  })
  async function until(label, done, advance = 32, max = 120) {
    let s
    for (let i=0; i<max; ++i) {
      if (errors.length) throw new Error(errors.join('\n'))
      s = await state()
      if (done(s)) return s
      await page.clock.runFor(advance)
    }
    throw new Error(label + ' timeout: ' + JSON.stringify(s))
  }
  async function checkCutin(name) {
    const first = await until(name, s => s.progress >= .4, 16)
    assert.equal(first.casts.length, 2)
    assert.deepEqual(first.casts.map(c => c[0]), [first.frames,first.frames])
    assert.deepEqual(first.energy, [0,0])
    assert.deepEqual(first.pulses, [])
    await page.screenshot({path:out + 'v5-awake-duo-' + name + '.png'})
    await page.keyboard.press('Escape')
    await page.locator('[data-act=resume]').waitFor()
    await page.clock.runFor(1300)
    assert.deepEqual(await state(), first, 'Pause advanced the cut-in or the simulation')
    await act('resume')
    await until('resumed cut-in', s => s.progress > first.progress)
    await until('both finishers', s => s.pulses.length === 6)
  }
  const summary = () => page.evaluate(() => {
    const {game,frames,casts,pulses} = duel
    const record = Brawl.history()[0]
    if (!record?.tape || record.frames !== frames || frames !== Math.round(game.elapsed*60))
      throw new Error('Replay duration and simulation frame counts disagree')
    return {frames, casts, pulses, ranking:game.ranking, winner:game.winner, totals:Brawl.totals(),
      fighters:game.fighters.map(f => [f.char.id,f.stocks,f.kos,f.dealt,f.hits,f.damage,f.energy])}
  })
  const toggle = page.locator('[data-key=cutins]')
  await act('settings')
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  await act('close')
  await act('local')
  await act('pick', 0)
  await act('slot', 1)
  await act('pick', 4) // Equal speed and power allow symmetrical charge by trading hits.
  await act('maps')
  await act('map', 0)
  await page.locator('[data-key=stocks][data-value="1"]').click()
  await act('start')
  await until('intro', s => s.frames > 0)
  const controls = { idle:[], approach:['d','ArrowLeft'], strike:['j','1'] }
  let held = 'idle'
  async function hold(mode) {
    if (held === mode) return
    for (const key of controls[held]) await page.keyboard.up(key)
    for (const key of controls[mode]) await page.keyboard.down(key)
    held = mode
  }
  for (let i=0; i<720; i++) {
    const s = await state()
    if (s.energy.every(n => n === 100)) break
    await hold(s.stunned ? 'idle' : s.gap > 95 ? 'approach' : 'strike')
    await page.clock.runFor(16)
  }
  await hold('idle')
  const charged = await until('recovery', s => !s.busy)
  assert.deepEqual(charged.energy, [100,100])
  // The clock is paused, so both taps reach the same fixed simulation tick.
  await page.keyboard.press('i')
  await page.keyboard.press('5')
  await checkCutin('local')
  await page.keyboard.down('a')
  await until('live result', s => s.result, 64, 170)
  await page.keyboard.up('a')
  const original = await summary()
  assert.equal(original.totals.played, 1)
  await act('replay')
  await page.clock.runFor(64)
  await until('replay cast', s => s.casts.length === 2, 64, 200)
  await checkCutin('replay')
  await until('replay result', s => s.result, 64, 170)
  assert.deepEqual(await summary(), original)
  await act('home')
  await act('settings')
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  await act('close')
  await act('history')
  await act('watch',0)
  await page.clock.runFor(64)
  const end = await until('replay without cut-ins', s => s.result, 96, 240)
  assert.equal(end.draws, 0)
  assert.deepEqual(await summary(), original)
  assert.deepEqual(errors, [])
  console.log('Simultaneous casts, pause/resume and both replays passed:', original.frames, 'frames')
} finally {
  await browser.close()
}
