// node tools/brawl-roster.mjs, optionally with BRAWL_HTML pointing to the portable build.
// All combat uses UI inputs. The four-way split is a separate, static render fixture.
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
  page.setDefaultTimeout(8500)
  page.on('pageerror', e => errors.push(e.message))
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'))
  await page.goto(file)
  const roster = await page.evaluate(async () => {
    const B = Brawl
    await Promise.all(Object.values(B.images).map(img => img.decode()))
    for (const c of B.roster) for (const pose of ['', '-hit', '-danger', '-awake']) {
      const key = c.id + '-head' + pose
      const img = B.images[key]
      if (!img?.naturalWidth || img.src.startsWith('file:'))
        throw new Error('Missing WebGL-ready head: ' + key + '. Rebuild the portable textures before testing.')
    }
    const step = B.step, render = B.renderActors
    B.step = (g, inputs, dt) => {
      step(g, inputs, dt)
      if (window.bout?.game !== g) window.bout = {game:g, attacks:[], hits:[], draws:0}
      for (const e of g.events) if (e.index === 0) {
        if (e.type === 'attack') bout.attacks.push(e.combo)
        if (e.type === 'hit') bout.hits.push(e.damage)
      }
    }
    B.renderActors = (g, preview) => {
      const draw = render(g, preview)
      if (!preview && draw && window.bout?.game === g) bout.draws++
      return draw
    }
    return B.roster.slice(4).map(({i,id,name}) => ({i,id,name}))
  })
  assert.equal(roster.length, 4)
  const act = (name, i) => page.locator('[data-act="' + name + '"]' +
    (i == null ? '' : '[data-i="' + i + '"]') + ':visible').first().click()
  const shot = async name => {
    await page.mouse.move(6,6)
    await page.screenshot({path:out + 'v5-' + name + '.png'})
    assert.deepEqual(errors, [])
  }
  const read = () => page.evaluate(() => {
    if (!window.bout) return {}
    const {game, attacks, hits, draws} = bout
    const {fighters} = game
    return {draws, attacks, hits, gap:fighters[1].x - fighters[0].x,
      ids:fighters.map(f => f.char.id), damage:fighters.map(f => f.damage),
      moods:fighters.map(Brawl.faceState), elapsed:game.elapsed}
  })
  async function until(label, ready, pace=16, max=90) {
    let s
    for (let n=0; n<max; n++) {
      if (errors.length) throw new Error(errors.join('\n'))
      s = await read()
      if (ready(s)) return s
      await page.clock.fastForward(pace)
    }
    throw new Error(label + ' timed out: ' + JSON.stringify(s))
  }
  async function start(stage, fighters) {
    await act('maps')
    await act('map', stage)
    await page.evaluate(() => { window.bout = null })
    await act('start')
    const s = await until('3D fight', s => s.elapsed > .16 && s.draws > 0, 75)
    assert.deepEqual(s.ids, fighters.map(f => f.id))
  }
  async function leave() {
    await page.keyboard.press('Escape')
    await act('home')
  }

  await act('solo')
  await act('preset',4)
  assert.deepEqual(await page.locator('.slots b').allTextContents(),roster.map(c=>c.name))
  await act('preset',0)
  assert.deepEqual(await page.locator('.slots b').allTextContents(),['Tim','旭旭宝宝','小Lin说','何同学'])
  for (const [slot, char] of roster.entries()) {
    await act('slot', slot)
    await act('pick', char.i)
    await page.locator('.heroModel canvas').waitFor()
    assert.equal(await page.locator('.heroBio h2').textContent(), char.name)
    await shot('select-' + char.id)
    await act('moods', char.i)
    const panels = page.locator('.moodsheet canvas')
    await panels.first().waitFor()
    assert.equal(await page.locator('#overlay h2').textContent(), char.name + ' · 战斗表情')
    assert.deepEqual(await panels.evaluateAll(nodes => nodes.map(c => c.getAttribute('aria-label'))),
      ['常态','受击','濒危','觉醒'])
    // Detect a missing model or four identical fallback renders, even if labels are correct.
    const distinct = await panels.evaluateAll(nodes => new Set(nodes.map(c => {
      const {data} = c.getContext('2d').getImageData(0,0,c.width,c.height)
      let solid = 0, sum = 0
      for (let i=0; i<data.length; i+=16) if (data[i+3] > 120) {
        solid++
        sum += data[i] + data[i+1] * 3 + data[i+2] * 7
      }
      if (solid < 2500) throw new Error('Empty expression preview')
      return solid + '/' + sum
    })).size)
    assert.equal(distinct, 4, char.id + ' expression previews')
    await shot('faces-' + char.id)
    await act('close')
  }

  await start(0, roster)
  await until('ready', s => s.elapsed > .48, 48)
  await shot('roster-four')
  await page.keyboard.down('j')
  await until('live attack', s => s.attacks.length > 0)
  await page.clock.runFor(92)
  await page.keyboard.up('j')
  await shot('roster-combat')
  // Render all four loaded cut-ins onto a temporary display surface. The
  // running game is untouched and remains frozen on its last frame.
  const layers = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.id = 'qa-split'
    canvas.width = 1600
    canvas.height = 900
    canvas.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#05091b'
    const ctx = canvas.getContext('2d')
    const painted = new Set(), draw = ctx.drawImage.bind(ctx)
    ctx.drawImage = (img,...args) => {
      painted.add(img)
      draw(img,...args)
    }
    const cast = bout.game.fighters
    Brawl.drawAwakening(ctx,cast,.5,{reduced:false})
    document.body.append(canvas)
    return cast.map(f => ['-awake','-title'].every(s => painted.has(Brawl.images[f.char.id+s])))
  })
  assert.deepEqual(layers,[true,true,true,true])
  await shot('roster-four-awake')
  await page.locator('#qa-split').evaluate(c => c.remove())
  await leave()

  for (const pair of [roster.slice(0,2), roster.slice(2)]) {
    const label = pair.map(c => c.id).join('-')
    await act('training')
    for (const [i,char] of pair.entries()) {
      await act('slot',i)
      await act('pick',char.i)
    }
    await start(pair[0].i === 4 ? 1 : 2, pair)
    await act('damage')
    await page.clock.fastForward(2100)
    const danger = await read()
    assert.deepEqual(danger.damage,[100,100])
    assert.deepEqual(danger.moods,['-danger','-danger'])
    await shot('danger-' + label)
    await act('damage')
    await page.clock.fastForward(2100)
    assert.deepEqual((await read()).moods,['',''])
    assert.deepEqual((await read()).damage,[0,0])

    await page.keyboard.down('d')
    await until('reach target', s => s.gap < 79)
    await page.keyboard.up('d')
    await page.clock.runFor(150)
    await page.keyboard.down('j')
    const combo = await until('three-hit combo', s => s.hits.length >= 3)
    await page.keyboard.up('j')
    assert.deepEqual(combo.attacks,[1,2,3])
    assert.deepEqual(combo.hits,[6,7,12])
    assert.equal(combo.moods[1],'-hit')
    await shot('combo-' + label)
    await leave()
  }
  assert.equal(await page.evaluate(() => Brawl.totals().played),0)
  assert.deepEqual(errors, [])
  console.log('Last four portraits, 16 expressions, 4P arena, split render, 100% danger and live combos passed')
} finally {
  await browser.close()
}
