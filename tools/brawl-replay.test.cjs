// node --test tools/brawl-replay.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
for (const file of ['roster', 'stages', 'engine', 'ai']) require('../public/up-brawl/' + file + '.js')
const source = fs.readFileSync(path.join(__dirname, '../public/up-brawl/replay.js'), 'utf8')

function start(storage) {
  const Brawl = { ...globalThis.Brawl }
  vm.runInNewContext(source, { localStorage: storage, Brawl, atob, btoa })
  return Brawl
}

function storage(limit = Infinity) {
  return {
    text: '',
    getItem() { return this.text },
    setItem(key, text) {
      if (text.length > limit) throw new DOMException('quota', 'QuotaExceededError')
      this.text = text
    },
  }
}

function sample(B, n = 2, seconds = 1, mode = 'solo') {
  const g = B.createGame({ stage: B.stages[n - 2], roster: B.roster.slice(0, n), seconds })
  const record = B.recordMatch(g, mode)
  const bots = g.fighters.map((_, i) => B.createBot(i, i % 3))
  let frames = 0
  while (!g.over && frames++ < seconds * 60) {
    const inputs = bots.map(bot => bot(g, 1/60))
    record.add(inputs)
    B.step(g, inputs)
  }
  assert.ok(g.over)
  const card = record.finish(g)
  assert.equal(record.finish(g).id, card.id)
  return { card, g }
}

test('2–4 player replay survives reload and reproduces the exact end state without rerunning AI', () => {
  const db = storage(), B = start(db)
  for (const n of [2, 3, 4]) {
    const { card, g } = sample(B, n, 90, n === 2 ? 'local' : 'solo')
    const nextPage = start(db)
    const play = nextPage.playMatch(nextPage.history()[0])
    for (let i = 0; i < card.frames; i++) B.step(play.game, play.next())
    assert.equal(play.next(), null)
    // Move the second VM's arrays into the test realm before comparing prototypes.
    assert.deepEqual(structuredClone(play.game), g)
    assert.equal(nextPage.totals().played, n - 1)
  }
})

test('nine-button commands, original RNG seed and item rules survive every replay tick', () => {
  for (const [seed, itemsEnabled] of [[0,true], [0xffffffff,true], [0x12345678,false]]) {
    const db = storage(), B = start(db)
    const game = B.createGame({ stage:B.stages[0], roster:B.roster.slice(0,4), seconds:4, seed, itemsEnabled })
    const recorder = B.recordMatch(game, 'local'), requests = []
    const keys = ['left','right','up','down','attack','special','dodge','ult','interact']
    for (let frame = 0; frame < 240 && !game.over; ++frame) {
      const inputs = [
        Object.fromEntries(keys.map((key,i) => [key, (frame & (1 << i)) !== 0])),
        { interact:frame % 21 === 1, up:frame % 7 === 4, down:false },
        frame % 13 ? {} : { interact:true, attack:true },
        Object.fromEntries(keys.map(key => [key, frame % 14 === 1])),
      ]
      requests.push(inputs)
      recorder.add(inputs)
      B.step(game,inputs)
    }
    const card = recorder.finish(game)
    assert.equal(card.rules,3)
    assert.equal(card.frames,requests.length)
    assert.equal(card.duration,requests.length / 60)
    assert.equal(game.dropCount > 0,itemsEnabled)
    const reloaded = start(db), restored = reloaded.history()[0]
    assert.equal(restored.seed,seed)
    assert.equal(restored.itemsEnabled,itemsEnabled)
    const playback = reloaded.playMatch(restored)
    assert.equal(playback.game.seed,seed)
    assert.equal(playback.game.itemsEnabled,itemsEnabled)
    for (const expected of requests) {
      const actual = playback.next()
      assert.deepEqual(structuredClone(actual),expected)
      B.step(playback.game,actual)
    }
    assert.equal(playback.next(),null)
    assert.deepEqual(structuredClone(playback.game),game)
  }
})

test('a recorded grab, throw, seeded pickup and item hit replay on the exact original frames', () => {
  const db = storage(), B = start(db)
  const game = B.createGame({ stage:B.stages[0], roster:B.roster.slice(0,2),
    seed:2, itemsEnabled:true, seconds:4 })
  const recorder = B.recordMatch(game, 'local'), frames = []
  for (let n = 0; n < 240; n++) {
    const inputs = n < 32 ? [{right:true}, {left:true}] :
      [[32,51,154,172].includes(n) ? {interact:true} : {}, {}]
    recorder.add(inputs)
    B.step(game,inputs)
    frames.push({inputs, events:game.events})
  }
  const events = frames.flatMap(f => f.events)
  for (const type of ['catch','throw','dropItem','pickup','toss','itemHit'])
    assert.ok(events.some(e => e.type === type), type)
  assert.ok(events.some(e => e.type === 'hit' && e.style === 'ball'))
  assert.ok(recorder.finish(game).tape)
  const page = start(db), play = page.playMatch(page.history()[0])
  for (const {inputs,events} of frames) {
    const actual = play.next()
    assert.deepEqual(structuredClone(actual),inputs)
    B.step(play.game,actual)
    assert.deepEqual(structuredClone(play.game.events),events)
  }
  assert.deepEqual(structuredClone(play.game),game)
})

test('rule-2 local tapes retain their original eight-button layout and disable drops after saving again', () => {
  const db = storage(), B = start(db)
  const game = B.createGame({ stage:B.stages[0], roster:B.roster.slice(0,2), seconds:3,
    seed:0, itemsEnabled:false })
  const recorder = B.recordMatch(game, 'local'), oldBytes = []
  const keys = ['left','right','up','down','attack','special','dodge','ult']
  for (let frame=0; frame<180 && !game.over; ++frame) {
    const inputs = [0,1].map(i => {
      const bit = frame % 5 === 0 ? (frame+i) % 8 : -1
      oldBytes.push(bit < 0 ? 0 : 1 << bit)
      return bit < 0 ? {} : { [keys[bit]]:true }
    })
    recorder.add(inputs)
    B.step(game,inputs)
  }
  const legacy = { ...recorder.finish(game), rules:2, tape:Buffer.from(oldBytes).toString('base64') }
  delete legacy.seed
  delete legacy.itemsEnabled
  db.text = JSON.stringify({ history:[legacy], totals:B.totals() })
  sample(start(db))
  const page = start(db), card = page.history()[1]
  assert.equal(card.rules,2)
  const replay = page.playMatch(card)
  assert.equal(replay.game.itemsEnabled,false)
  for (let n=0; n<card.frames; n++) {
    const inputs = replay.next()
    assert.ok(inputs.every(p => !p.interact))
    B.step(replay.game,inputs)
  }
  assert.deepEqual(structuredClone(replay.game),game)
})

test('bad seeds, item flags, unknown versions and invalid input words invalidate only the tape', () => {
  const db = storage(), B = start(db)
  const { card } = sample(B)
  const bytes = Buffer.from(card.tape,'base64')
  // The bot can now choose a heavy strike. Its tenth input digit makes
  // 3**9 a valid command in rule 4. Check both corruption boundaries.
  bytes.writeUInt16LE(3 ** 9)
  const invalidNine = { rules:3, tape:bytes.toString('base64') }
  bytes.writeUInt16LE(3 ** 10)
  const invalidTen = { rules:4, tape:bytes.toString('base64') }
  for (const invalid of [
    ...[-1, 2 ** 32, 2.5, '8', null, undefined].map(seed => ({seed})),
    ...[1, 'true', null, undefined].map(itemsEnabled => ({itemsEnabled})),
    {rules:1}, {rules:99}, invalidNine, invalidTen,
  ]) {
    const broken = {...card, ...invalid}
    assert.equal(B.playMatch(broken),null)
    db.text = JSON.stringify({history:[broken],totals:B.totals()})
    const saved = start(db).history()[0]
    assert.equal(saved.id,card.id)
    assert.equal(saved.tape,null)
  }
})

test('three maximum-length four-player tapes and their scores fit the history reader', () => {
  const db = storage(), B = start(db)
  const {card} = sample(B,4)
  const seconds = 600, frames = 60 * seconds
  const tape = Buffer.alloc(frames * 4 * 2).toString('base64')
  const history = Array.from({length:10}, (_, i) => ({
    ...card, id:'match-' + i, frames, seconds, tape:i < 3 ? tape : null,
  }))
  db.text = JSON.stringify({ history, totals:B.totals() })
  const rows = start(db).history()
  assert.equal(rows.length,10)
  assert.equal(rows.filter(r => r.tape).length,3)
})

test('keeps ten scores, three replays and all P1 totals, including draws', () => {
  const db = storage(), B = start(db), ids = []
  let wins = 0, hits = 0, kos = 0
  for (let i = 0; i < 12; i++) {
    const { card } = sample(B, 2, 4)
    ids.unshift(card.id)
    wins += Number(card.winner === 0)
    hits += card.players[0].hits
    kos += card.players[0].kos
    card.players[0].hits = -999
  }
  for (const page of [B, start(db)]) {
    const rows = page.history()
    assert.deepEqual(Array.from(rows, r => r.id), ids.slice(0, 10))
    assert.equal(rows.filter(r => r.tape).length, 3)
    assert.ok(rows.every(r => r.players[0].hits >= 0))
    assert.deepEqual({ ...page.totals() }, { played:12, wins, hits, kos })
    assert.equal(page.playMatch(rows[3]), null)
  }
})

test('training, unfinished fights and replays cannot increment totals', () => {
  const B = start()
  for (const [training, mode] of [[true,'solo'], [false,'solo'], [false,'replay']]) {
    const game = B.createGame({ stage:B.stages[0], roster:B.roster.slice(0, 2), training, seconds:1 })
    const recorder = B.recordMatch(game, mode)
    for (let i = 0; i < (mode === 'replay' ? 60 : 10); i++) {
      recorder.add([{},{}])
      B.step(game, [{},{}])
    }
    assert.equal(recorder.finish(game), null)
  }
  assert.equal(B.totals().played, 0)
  assert.equal(B.history().length, 0)
})

test('quota fallback saves scores, retaining the replay in the current tab', () => {
  const db = storage(1500), B = start(db)
  sample(B, 4, 5)
  assert.ok(B.history()[0].tape)
  assert.equal(start(db).history()[0].tape, null)
  const denied = start()
  sample(denied)
  assert.equal(denied.totals().played, 1)
  assert.ok(denied.playMatch(denied.history()[0]))
})

test('reject malformed scorecards and discard a bad input tape without losing a valid score', () => {
  const db = storage(), B = start(db)
  const { card } = sample(B)
  const bad = [null, {}, { ...card, players: [null,null] }, { ...card, stage: 'missing' },
    { ...card, frames: 9999999 }, { ...card, ranking:[0,0] }, { ...card, id:'<b>invalid</b>' }]
  for (const r of bad) assert.equal(B.playMatch(r), null)
  db.text = JSON.stringify({ history: [...bad, { ...card, tape: '?'.repeat(card.tape.length) }] })
  const page = start(db)
  assert.equal(page.history().length, 1)
  assert.equal(page.history()[0].tape, null)
  db.text = '[broken'
  assert.equal(start(db).history().length, 0)
})
