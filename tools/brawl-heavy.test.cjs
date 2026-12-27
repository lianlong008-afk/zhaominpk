// node --test tools/brawl-heavy.test.cjs
const {test} = require('node:test')
const assert = require('node:assert/strict')
for (const file of ['roster','stages','engine','replay']) require('../public/up-brawl/' + file + '.js')
const B = globalThis.Brawl
const heavy = {heavy:true}
const upper = {heavy:true, up:true}
const stomp = {heavy:true, down:true}
const pivot = {left:true, down:true}
function duel(roster = B.roster.slice(0,2)) {
  const g = B.createGame({stage:B.stages[0], roster, itemsEnabled:false})
  g.fighters[0].x = 745
  g.fighters[1].x = 825
  return g
}
function advance(g, frames, a = {}, b = {}) {
  const events = []
  while (frames--) {
    B.step(g,[a,b])
    events.push(...g.events)
  }
  return events
}

test('tap, half charge and full charge scale damage and launch, only one hit per release', () => {
  for (const char of B.allFighters) {
    let priorSpeed = 0
    for (const [frames, damage] of [[1,11],[20,17],[40,22]]) {
      const g = duel([char,B.roster[1]])
      const [a,b] = g.fighters
      const buildup = advance(g,frames,heavy)
      assert.deepEqual(buildup.map(e=>e.type),['charge'])
      assert.equal(a.action,'charge')
      assert.ok(a.charge >= 0 && a.charge <= 1)
      const [release] = advance(g,1)
      assert.equal(release.type,'heavy')
      assert.equal(release.angle,0)
      assert.equal(a.action,'heavy')
      advance(g,5)
      assert.equal(b.damage,0)
      const [hit] = advance(g,1)
      assert.equal(hit.style,'crush')
      assert.equal(hit.damage,damage)
      assert.ok(b.vx > priorSpeed)
      priorSpeed = b.vx
      advance(g,40)
      assert.equal(a.hits,1)
      assert.equal(a.action,'idle')
      assert.equal(a.charge,0)
    }
  }
})

test('upper takes precedence over jump and can be aimed during windup', () => {
  for (const input of [upper,heavy]) {
    const g = duel(), [a,b] = g.fighters
    advance(g,12,input)
    advance(g,28,upper)
    assert.equal(a.angle,-1)
    assert.ok(a.grounded && !a.jumps)
    const events = advance(g,7)
    assert.deepEqual(events.map(e=>e.type),['heavy','hit'])
    assert.equal(events[1].style,'launcher')
    assert.equal(b.damage,21)
    assert.ok(-b.vy > 3 * b.vx)
  }
})

test('holding forever auto-releases exactly once, hits can cancel a charge, simultaneous hits trade', () => {
  const g = duel()
  const events = advance(g,180,heavy)
  assert.deepEqual(events.map(e=>e.type),['charge','heavy','hit'])
  assert.equal(events[1].charge,1)
  const second = duel()
  advance(second,6,heavy,{attack:true})
  assert.equal(second.fighters[0].action,'hit')
  assert.equal(second.fighters[0].charge,0)
  assert.ok(!advance(second,90,heavy).some(e=>e.type==='heavy'))
  const third = duel()
  advance(third,40,heavy,heavy)
  advance(third,7)
  assert.deepEqual(third.fighters.map(f=>f.damage),[22,22])
  assert.ok(third.fighters[0].vx < 0 && third.fighters[1].vx > 0)
})

test('stomp only pulses upon real contact, hits both sides and leaves a recovery window', () => {
  const g = duel(B.roster.slice(0,4))
  const [a,b,c,d] = g.fighters
  c.x = a.x - 155
  d.x = a.x + 156
  advance(g,15,{up:true})
  const events = advance(g,6,stomp)
  assert.deepEqual(events.map(e=>e.type),['stomp'])
  assert.ok(!a.grounded && a.vy < 0)
  advance(g,1,stomp)
  assert.ok(a.vy > 1300)
  while(!a.grounded && g.elapsed < 1) advance(g,1,stomp)
  assert.ok(a.grounded && a.pulse === 1)
  assert.equal(g.events[0].type,'stompLand')
  assert.equal(g.events[0].radius,155)
  assert.equal(a.actionTime,0)
  assert.deepEqual([b.damage,c.damage,d.damage],[14,14,0])
  assert.deepEqual(advance(g,8,{up:true}),[])
  assert.equal(a.action,'stomp')
  advance(g,16)
  assert.equal(a.hits,2)
  assert.equal(a.action,'idle')
  const miss = duel()
  advance(miss,1,{up:true})
  miss.fighters[0].x = 50
  const fall = advance(miss,45,stomp)
  assert.ok(!fall.some(e=>e.type==='stompLand'))
  assert.ok(fall.some(e=>e.type==='ko'))
})

test('pivot plants feet on main deck, ordinary Down in air does not stomp or use extra jumps', () => {
  const g = duel(), [a] = g.fighters
  const from = a.x
  advance(g,10,pivot)
  assert.equal(a.face,-1)
  assert.equal(a.x,from)
  advance(g,2,{up:true})
  advance(g,1)
  advance(g,4,{up:true})
  assert.equal(a.jumps,2)
  const events = advance(g,60,{down:true})
  assert.ok(!events.some(e=>e.type==='stomp'))
  assert.ok(a.grounded)
})

test('tenth input trit survives replay, legacy cards still run with Down + direction', () => {
  for (const modern of [false,true]) {
    const g = B.createGame({stage:B.stages[0], roster:[B.bossLook(2),B.roster[1]], seconds:3, pivot:modern})
    const record = B.recordMatch(g,'local'), requests = []
    const start = g.fighters[0].x
    for (let t = 0; t < 180; t++) {
      const inputs = [
        t < 8 ? pivot : !modern ? {} : t < 55 ? upper : t < 90 ? {heavy:false} : t < 105 ? {up:true} : stomp,
        modern ? {left:false, heavy:false, down:false, right:false, up:false, dodge:false, attack:false,
          interact:false, special:false, ult:false} : {}
      ]
      requests.push(inputs)
      record.add(inputs)
      B.step(g, inputs)
      if (t===7) assert.equal(g.fighters[0].x === start, modern)
    }
    const card = record.finish(g)
    assert.equal(card.rules,modern?4:3)
    if (!modern) delete card.pivot
    const b = Buffer.from(card.tape,'base64')
    b.writeUInt16LE(3 ** (modern ? 10 : 9))
    assert.equal(B.playMatch({...card,tape:b.toString('base64')}),null)
    const playback = B.playMatch(card)
    for (const expected of requests) {
      const inputs = playback.next()
      assert.deepEqual(inputs,expected)
      B.step(playback.game,inputs)
    }
    assert.deepEqual(playback.game,g)
  }
})
