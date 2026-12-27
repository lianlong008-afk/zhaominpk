// node tools/brawl-finishers.mjs [fighter id ...]
// Set BRAWL_HTML to exercise the standalone build instead of the development game.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const target = process.env.BRAWL_HTML
const file = !target ? new URL('../public/up-brawl/index.html', import.meta.url).href
  : /^file:/i.test(target) ? new URL(target).href : pathToFileURL(target).href
const out = fileURLToPath(new URL('../output/up-brawl/qa/', import.meta.url))
const only = process.argv.slice(2)
// Stage and starting distance for each technique. Walk in from the actual spawn.
const setup = {
  tim:[2,320], bao:[1,200], lin:[2,160], he:[1,245],
  tomato:[0,228], luo:[2,188], tiger:[0,190], bunny:[2,220],
}
await mkdir(out, { recursive:true })
const browser = await chromium.launch({ channel:'chrome', headless:true })
try {
  const page = await browser.newPage({
    viewport:{ width:1600, height:900 }, locale:'zh-CN', reducedMotion:'no-preference',
  })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  await page.goto(file)
  const roster = await page.evaluate(async () => {
    await Promise.all(Object.values(Brawl.images).map(img => img.decode()))
    const step = Brawl.step, draw = Brawl.drawAwakening
    if (typeof draw !== 'function') throw new Error('Awakening renderer is missing')
    Brawl.drawAwakening = (ctx, fighters, progress, options) => {
      if (fighters.length !== 1 || fighters[0] !== watch.game.fighters[0]) throw new Error('Wrong cut-in fighter')
      if (!(progress >= watch.progress && progress <= 1)) throw new Error('Invalid cut-in progress')
      if (watch.freeze !== watch.game.elapsed) throw new Error('Simulation advanced during a cut-in')
      watch.progress = progress
      return draw(ctx, fighters, progress, options)
    }
    Brawl.step = (game, inputs, dt) => {
      step(game, inputs, dt)
      if (window.watch?.game !== game) window.watch = { game, casts:0, pulses:[], hits:[], progress:0 }
      for (const e of game.events) if (e.index === 0) {
        if (e.type === 'ult') {
          watch.casts++
          watch.freeze = game.elapsed
        }
        if (e.type === 'ultPulse') watch.pulses.push(e.pulse)
        if (e.type === 'hit') watch.hits.push(e.damage)
      }
    }
    return Brawl.roster.map(({ id, i, ultimate, finisher }) => ({ id, i, ultimate, finisher }))
  })
  assert.equal(roster.length, 8)
  for (const id of only) assert.ok(roster.some(c => c.id === id), 'Unknown fighter ' + id)
  const act = (name, i) => page.locator('[data-act="' + name + '"]' +
    (i == null ? '' : '[data-i="' + i + '"]') + ':visible').first().click()
  const read = () => page.evaluate(() => {
    const { game, casts, pulses, hits, progress, freeze } = watch
    const [a,b] = game.fighters
    return { id:a.char.id, gap:b.x - a.x, energy:a.energy, t:a.actionTime, casts, pulses, hits,
      progress, freeze, elapsed:game.elapsed }
  })
  async function advanceUntil(predicate, label) {
    for (let tick = 0; tick < 180; tick++) {
      const s = await read()
      if (predicate(s)) return s
      if (errors.length) throw new Error(errors.join('\n'))
      await page.clock.runFor(16)
    }
    throw new Error(label + ' timed out: ' + JSON.stringify(await read()))
  }
  for (const { id, i, ultimate, finisher } of roster) {
    if (only.length && !only.includes(id)) continue
    const [stage, distance] = setup[id]
    await act('training')
    await act('pick', i)
    await act('slot', 1)
    await act('pick', (i + 1) % roster.length)
    await act('maps')
    await act('map', stage)
    await act('start')
    await act('refill')
    await page.mouse.move(8, 8)
    await page.clock.fastForward(2100) // Let the refill notification clear.
    const initial = await read()
    assert.equal(initial.id, id)
    assert.equal(initial.energy, 100)
    await page.keyboard.down('d')
    for (let j = 0; j < 50 && (await read()).gap > distance + 24; j++) {
      await page.clock.runFor(32)
    }
    await page.keyboard.up('d')
    await page.clock.runFor(145)
    const { gap } = await read()
    assert.ok(gap > 90 && gap <= (finisher.radii?.[0] ?? finisher.forward), id + ' gap ' + gap)
    await page.keyboard.press('i')
    const middle = await advanceUntil(s => s.progress >= .49, id + ' cut-in')
    assert.equal(middle.casts, 1, id + ' did not activate')
    assert.ok(middle.progress <= .54, id + ' cut-in skipped the midpoint')
    assert.equal(middle.elapsed, middle.freeze)
    assert.equal(middle.energy, 0)
    assert.deepEqual(middle.pulses, [])
    await page.screenshot({ path:out + 'v5-awake-' + id + '.png' })
    // Follow simulation time instead of matching real time. Hit stops and a
    // slow renderer must not move the capture to the next attack phase.
    const samples = []
    for (const [index, time] of finisher.times.entries()) {
      const s = await advanceUntil(s => s.t >= time + .03, id + ' pulse ' + index)
      assert.equal(s.casts, 1)
      assert.deepEqual(s.pulses, [1,2,3].slice(0,index + 1))
      assert.ok(s.t >= time && s.t < time + .07, id + ' mistimed frame ' + s.t)
      assert.deepEqual(s.hits, finisher.damage.slice(0,index + 1), id + ' missed target')
      samples.push(s.t.toFixed(3))
      await page.screenshot({ path:out + 'v5-ult-' + id + '-' + index + '.png' })
    }
    console.log(id, ultimate, 'gap', Math.round(gap), 'impacts', samples.join(' / '))
    await act('pause')
    await act('home')
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
