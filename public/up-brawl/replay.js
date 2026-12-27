(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  // A replay is tied to the fixed-step rules. Change this version if physics
  // changes, so old scorecards survive without replaying the wrong fight.
  const evade = 6, chain = 5, heavy = 4, items = 3, legacy = 2, hz = 60, maxSeconds = 600
  const rules = B.evasion ? evade : B.chains ? chain : heavy
  const key = 'up-brawl.match-history.v1'
  const buttons = ['left', 'right', 'up', 'down', 'attack', 'special', 'dodge', 'ult', 'interact', 'heavy']
  const nineKeys = 3 ** 9, tenKeys = 3 ** buttons.length
  const validInt = (n, low = 0, high = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= low && n <= high
  const character = id => (B.allFighters || B.roster).find(c => c.id === id)
  const stageFor = id => B.stages.find(s => s.id === id)
  const validMode = mode => mode === 'solo' || mode === 'local' || mode === 'boss'
  const copy = r => ({ ...r, ranking: r.ranking.slice(), players: r.players.map(p => ({ ...p })) })

  // Each fixed tick stores one little-endian word per fighter. Ten ternary
  // digits preserve missing / pressed / released, so sparse bot commands and
  // full keyboard states both round-trip without changing their shape.
  function pack(input) {
    let word = 0
    if (input) for (let j = buttons.length - 1; j >= 0; j--) {
      const v = input[buttons[j]]
      word = word * 3 + (v === false ? 2 : v ? 1 : 0)
    }
    return word
  }

  function unpack(word) {
    const input = {}
    for (let j = 0; word; j++) {
      const digit = word % 3
      if (digit) input[buttons[j]] = digit === 1
      word = Math.floor(word / 3)
    }
    return input
  }

  function encode(bytes) {
    let raw = ''
    for (let i = 0; i < bytes.length; i += 8192)
      raw += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return btoa(raw)
  }

  function decode(r) {
    const old = r.rules === legacy
    if (!old && (!validInt(r.rules, items, rules) || !validInt(r.seed, 0, 0xffffffff) ||
        typeof r.itemsEnabled !== 'boolean')) return null
    const maxWord = r.rules >= heavy ? tenKeys : nineKeys
    const size = r.frames * r.players.length * (old ? 1 : 2)
    if (typeof r.tape !== 'string' || r.tape.length !== Math.ceil(size / 3) * 4) return null
    try {
      const raw = atob(r.tape)
      if (raw.length !== size) return null
      if (!old) for (let i = 0; i < raw.length; i += 2) {
        if ((raw.charCodeAt(i) | raw.charCodeAt(i + 1) << 8) >= maxWord) return null
      }
      return raw
    } catch { return null }
  }

  // Rebuild a strict scorecard from local storage. A missing/corrupt tape
  // should not cost a player the associated result.
  function readCard(r, keepTape) {
    if (!r || typeof r.id !== 'string' || !/^[a-z0-9-]{1,48}$/.test(r.id) ||
        !validInt(r.date, 1, 8640000000000000) || !validMode(r.mode) || !stageFor(r.stage) ||
        !validInt(r.stocks, 1, 99) || !validInt(r.seconds, 1, maxSeconds) ||
        !validInt(r.frames, 1, r.seconds * hz) ||
        !Array.isArray(r.players) || !validInt(r.players.length, 2, 4)) return null
    const n = r.players.length
    if (!validInt(r.winner, -1, n - 1) || !Array.isArray(r.ranking) || r.ranking.length !== n ||
        !r.ranking.every(i => validInt(i, 0, n - 1)) || new Set(r.ranking).size !== n ||
        (r.winner !== -1 && r.winner !== r.ranking[0])) return null
    const players = []
    // Both word formats record the chosen outfit, including mirror matches.
    let compatible = r.mode !== 'boss' || (n === 2 && r.players[1]?.id === 'zhao' &&
      r.stocks === B.bossRules.stocks && r.seconds === B.bossRules.seconds)
    for (const p of r.players) {
      if (!p || !character(p.id) || !validInt(p.kos, 0, r.stocks * (n - 1)) ||
          !validInt(p.hits, 0, r.frames * (n - 1)) || !validInt(p.dealt, 0, 100 * p.hits) ||
          !validInt(p.stocks, 0, r.stocks) || !validInt(p.damage, 0, 999)) return null
      const { id, kos, hits, dealt, stocks, damage } = p
      const player = { id, kos, hits, dealt, stocks, damage }
      if (id === 'zhao') {
        const validSkin = validInt(p.skin, 0, 4)
        if (!validSkin || !validInt(r.rules, items, rules)) compatible = false
        player.skin = validSkin ? p.skin : 0
      }
      players.push(player)
    }
    const { id, date, mode, stage, stocks, seconds, winner, ranking, frames } = r
    const version = validInt(r.rules, 1, rules) ? r.rules : 0
    // Rule 2 predates items. Enforce that world even if metadata was edited.
    const seed = version >= items && validInt(r.seed, 0, 0xffffffff) ? r.seed : 0
    const itemsEnabled = version >= items && r.itemsEnabled === true
    // Legacy tapes with no pivot flag translate Down + direction into a run.
    const pivot = version >= chain ? r.pivot !== false : version === heavy || r.pivot === true
    return { id, date, mode, stage, stocks, seconds, winner, ranking: ranking.slice(), players,
      duration: frames / hz, frames, rules:version, seed, itemsEnabled, pivot,
      tape: keepTape && compatible && decode(r) ? r.tape : null }
  }

  function load() {
    const state = { totals: { played: 0, wins: 0, kos: 0, hits: 0 }, history: [] }
    try {
      const text = globalThis.localStorage.getItem(key)
      // Three 600-second, four-player tapes plus ten scorecards.
      if (!text || text.length > 1200000) return state
      const data = JSON.parse(text)
      if (Array.isArray(data?.history)) {
        const seen = new Set()
        for (const raw of data.history.slice(0, 10)) {
          const r = readCard(raw, state.history.length < 3)
          if (r && !seen.has(r.id)) {
            seen.add(r.id)
            state.history.push(r)
          }
        }
      }
      const t = data?.totals
      if (t && validInt(t.played) && validInt(t.wins, 0, t.played) && validInt(t.kos) && validInt(t.hits))
        state.totals = { played: t.played, wins: t.wins, kos: t.kos, hits: t.hits }
    } catch { /* Storage may be disabled for local files. */ }
    return state
  }
  const state = load()

  function save(record) {
    const { history, totals } = state
    totals.played++
    if (record.winner === 0) totals.wins++
    totals.kos += record.players[0].kos
    totals.hits += record.players[0].hits
    history.unshift(record)
    if (history.length > 10) history.pop()
    if (history[3]) history[3].tape = null
    // Under quota pressure preserve scorecards first. Retain all three
    // available replays in this tab even when nothing can be persisted.
    for (let count = Math.min(history.length, 3); count >= 0; count--) {
      try {
        const cards = history.map((r, i) => i < count ? r : { ...r, tape: null })
        globalThis.localStorage.setItem(key, JSON.stringify({ totals, history: cards }))
        return
      } catch (error) { if (error?.name !== 'QuotaExceededError') break }
    }
  }

  B.history = () => state.history.map(copy)
  B.totals = () => ({ ...state.totals })
  B.recordMatch = (game, mode) => {
    const n = game.fighters.length, seconds = game.remaining, stocks = game.fighters[0].stocks
    const { seed, itemsEnabled } = game
    const eligible = validMode(mode) && (mode === 'boss') === !!game.boss && !game.training && game.elapsed === 0 &&
      validInt(seconds, 1, maxSeconds) && validInt(n, 2, 4)
    const bytes = new Uint8Array(eligible ? seconds * hz * n * 2 : 0)
    // Both rule-5 jab cancels and rule-6 dodge counters can change the match
    // without using the tenth button. Always preserve the recorded physics.
    let position = 0, saved = null, version = game.rules >= chain ? game.rules : items
    return {
      add(inputs) {
        if (saved || position >= bytes.length) return
        for (let i = 0; i < n; i++) {
          const word = pack(inputs[i])
          if (version === items && word >= nineKeys) version = heavy
          bytes[position++] = word & 255
          bytes[position++] = word >>> 8
        }
      },
      finish(end = game) {
        if (saved) return copy(saved)
        if (!eligible || !end.over || end !== game) return null
        const date = Date.now(), frames = Math.round(end.elapsed * hz)
        const id = date.toString(36) + '-' + Math.random().toString(36).slice(2, 10)
        const players = end.fighters.map(({ char, kos, hits, dealt, stocks, damage }) => {
          const player = { id: char.id, kos, hits, dealt, stocks, damage }
          if (char.id === 'zhao') player.skin = char.skin ?? 0
          return player
        })
        const tape = frames * n * 2 === position ? encode(bytes.subarray(0, position)) : null
        saved = readCard({ id, date, mode, stage: end.stage.id, players, stocks, seconds,
          winner: end.winner, ranking: end.ranking, frames, rules:version, seed, itemsEnabled, pivot:game.pivot, tape }, true)
        if (!saved) return null
        save(saved)
        return copy(saved)
      },
    }
  }

  B.playMatch = record => {
    const r = readCard(record, true)
    if (!r?.tape) return null
    const raw = decode(r)
    const game = B.createGame({ mode:r.mode, stage: stageFor(r.stage),
      roster: r.players.map(p => p.id === 'zhao' ? B.bossLook(p.skin) : character(p.id)),
      stocks: r.stocks, seconds: r.seconds, seed:r.seed, itemsEnabled:r.itemsEnabled, pivot:r.pivot, rules:r.rules })
    let at = 0
    return {
      game,
      next() {
        if (at >= raw.length || game.over) return null
        return r.players.map(() => {
          const mask = raw.charCodeAt(at++)
          if (r.rules !== legacy) return unpack(mask | raw.charCodeAt(at++) << 8)
          const input = {}
          for (let j = 0; j < 8; j++) if (mask & (1 << j)) input[buttons[j]] = true
          return input
        })
      },
    }
  }
})()
