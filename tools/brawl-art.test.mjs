// Run with node --test tools/brawl-art.test.mjs. No server or image packages needed.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { chromium } from 'playwright'
import '../public/up-brawl/roster.js'

const poses = ['', '-step', '-run', '-jump', '-punch', '-kick', '-hit', '-special']
const art = new URL('../public/up-brawl/art/', import.meta.url)

test('Eight fighters each have eight distinct, aligned transparent WebP frames', async t => {
  const ids = globalThis.Brawl.roster.map(c => c.id)
  assert.equal(ids.length, 8)
  assert.equal(new Set(ids).size, 8)
  const files = await Promise.all(ids.flatMap(id => poses.map(async pose => {
    const name = id + pose + '.webp'
    const data = await readFile(new URL(name, art))
    assert.equal(data.toString('ascii', 0, 4), 'RIFF', name)
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', name)
    return { name, idle: !pose, src: 'data:image/webp;base64,' + data.toString('base64') }
  })))
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const report = await page.evaluate(async files => {
    const errors = [], frames = [], feet = [], coverage = []
    const context = size => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      return canvas.getContext('2d', { willReadFrequently: true })
    }
    const full = context(400), thumb = context(50)
    thumb.imageSmoothingQuality = 'high'
    for (const { name, idle, src } of files) {
      const img = new Image()
      img.src = src
      try { await img.decode() } catch { errors.push(name + ' cannot decode'); continue }
      if (img.width !== 400 || img.height !== 400) {
        errors.push(name + ' unexpected size ' + img.width + 'x' + img.height)
        continue
      }
      full.clearRect(0, 0, 400, 400)
      full.drawImage(img, 0, 0)
      const pixels = full.getImageData(0, 0, 400, 400).data
      let l = 400, r = 0, top = 400, bottom = 0, opaque = 0, clear = 0
      for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) {
        const a = pixels[(400 * y + x) * 4 + 3]
        if (!a) clear++
        if (a >= 240) opaque++
        if (a < 32) continue // Ignore only faint antialiasing at the silhouette edge.
        l = Math.min(x, l); r = Math.max(x, r)
        top = Math.min(y, top); bottom = Math.max(y, bottom)
      }
      const height = bottom - top + 1, baseline = bottom + 1
      const bounds = '[' + [l, top, r, bottom].join(', ') + ']'
      coverage.push(opaque / 1600)
      feet.push(baseline)
      if (clear < 40000) errors.push(name + ' lacks a transparent background')
      if (opaque < 19200 || r - l < 120 || height < 215)
        errors.push(name + ' too small or mostly empty ' + bounds)
      if (Math.min(l, top, 399 - r, 399 - bottom) < 3)
        errors.push(name + ' touches the crop margin ' + bounds)
      if (Math.abs(baseline - 388) > 4 || Math.abs((l + r) / 2 - 200) > 24)
        errors.push(name + ' off center or ground anchor ' + bounds)
      if (idle && height < 330) errors.push(name + ' standing height ' + height + 'px')

      // Compare reduced RGBA pixels so changing only the WebP encoding does not
      // disguise a reused pose. Stop comparing as soon as the error exceeds 2/255.
      thumb.clearRect(0, 0, 50, 50)
      thumb.drawImage(img, 0, 0, 50, 50)
      const data = thumb.getImageData(0, 0, 50, 50).data
      for (const other of frames) {
        let diff = 0
        for (let i = 0; i < data.length && diff <= 2 * data.length; i++)
          diff += Math.abs(data[i] - other.data[i])
        if (diff <= 2 * data.length) errors.push(name + ' duplicates ' + other.name)
      }
      frames.push({ name, data })
    }
    return { errors, feet, coverage }
  }, files)
  assert.deepEqual(report.errors, [], report.errors.join('\n'))
  const range = values => Math.min(...values).toFixed(1) + '–' + Math.max(...values).toFixed(1)
  t.diagnostic(files.length + ' frames, ground ' + range(report.feet) + 'px, solid area ' + range(report.coverage) + '%')
  assert.ok(Math.max(...report.feet) - Math.min(...report.feet) <= 4, 'Ground alignment varies by more than 4px')
})
