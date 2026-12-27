// node --test tools/brawl-engine.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
for (const file of ['roster', 'stages', 'engine', 'ai']) require('../public/up-brawl/' + file + '.js');
const { createGame, createBot, step, roster, stages } = globalThis.Brawl;

function match(options = {}) {
  return createGame({ stage: stages[0], roster: roster.slice(0, 2), ...options });
}

function play(g, frames, a = {}, b = {}) {
  const events = [];
  for (let i = 0; i < frames; i++) {
    step(g, [a, b]);
    events.push(...g.events);
  }
  return events;
}

test('single press jumps once; a second press gives one air jump, restored on landing', () => {
  const g = match(), [f] = g.fighters;
  f.x = 800;
  play(g, 26, { up: true });
  assert.equal(f.jumps, 1);
  play(g, 1);
  play(g, 1, { up: true });
  assert.equal(f.jumps, 2);
  play(g, 12);
  assert.ok(!play(g, 1, { up: true }).some(e => e.type === 'jump'));
  play(g, 100);
  assert.equal(f.jumps, 0);
  assert.equal(f.platform, 0);
});

test('landing catches a higher platform from below, down drops through only elevated platforms', () => {
  for (const stage of stages) {
    const g = match({ stage }), [f] = g.fighters;
    const ledge = stage.platforms[1];
    f.x = ledge.x + ledge.w / 2;
    play(g, 50, { up: true });
    assert.equal(f.platform, 1);
    assert.equal(f.y, ledge.y);
    play(g, 35, { down: true });
    assert.equal(f.platform, 0);
    assert.equal(f.y, stage.platforms[0].y);
  }
});

test('tap, hold and simultaneous trades respect active frames and hit each target once', () => {
  const g = match(), [a, b] = g.fighters;
  a.x = 706;
  b.x = 768;
  const events = play(g, 55, { attack: true });
  assert.deepEqual(events.filter(e => e.type === 'hit').map(e => e.damage), [6, 7, 12]);
  assert.equal(a.hits, 3);
  assert.equal(b.damage, 25);
  assert.ok(b.vx > 0 && b.y < g.stage.platforms[0].y);
  const trade = match(), [p, q] = trade.fighters;
  p.x = 724;
  q.x = 804;
  play(trade, 1, { attack: true }, { attack: true });
  play(trade, 11);
  assert.equal(p.damage, 6);
  assert.equal(q.damage, 6);
  assert.ok(p.vx < 0 && q.vx > 0);
});

test('special damage, individual cooldowns and single-press detection for all eight fighters', () => {
  const expected = { tim: [16], bao: [19], lin: [14], he: [16], tomato: [5, 5, 9], luo: [22], tiger: [16], bunny: [6, 13] };
  for (const char of roster) {
    const g = match({ roster: [char, roster[1]] }), [a, b] = g.fighters;
    a.x = 706;
    b.x = 798;
    const events = play(g, 1, { special: true });
    assert.equal(a.cd, char.cooldown, char.id);
    events.push(...play(g, 240, { special: true }));
    assert.deepEqual(events.filter(e => e.type === 'hit').map(e => e.damage), expected[char.id], char.id);
    assert.equal(a.cd, 0);
    assert.equal(g.shots.length, 0);
    assert.equal(events.filter(e => e.type === 'special').length, 1);
  }
});

test('dodging a punch grants short invulnerability, followed by a cooldown', () => {
  const g = match(), [a, b] = g.fighters;
  a.x = 690;
  b.x = 790;
  play(g, 12, { attack: true }, { dodge: true, left: true });
  assert.equal(b.damage, 0);
  play(g, 8);
  assert.ok(b.dodgeCd > 0 && b.invuln === 0);
  assert.ok(!play(g, 1, {}, { dodge: true }).some(e => e.type === 'dodge'));
});

test('all eight finishers consume 100 energy, connect at their three scheduled times and recover', () => {
  const rhythms = new Set(), launches = new Set();
  for (const char of roster) {
    const g = match({ roster: [char, roster[1]] }), [a, b] = g.fighters;
    const m = char.finisher;
    a.x = 710;
    b.x = 890;
    a.energy = 99;
    play(g, 15, { ult: true });
    assert.equal(a.energy, 99);
    assert.equal(b.damage, 0);
    play(g, 1);
    a.energy++;
    const pulses = [], hits = [];
    for (let frame = 0; frame < 85; ++frame) {
      step(g, [{ ult: true }]);
      if (frame === 0) assert.equal(a.lock, m.duration);
      for (const e of g.events) {
        if (e.type === 'ultPulse') {
          assert.equal(e.pulse, pulses.length + 1);
          pulses.push(frame);
        }
        if (e.type === 'hit') {
          hits.push(e.damage);
          assert.equal(e.strong, hits.length === 3);
          if (e.strong) {
            launches.add(Math.round(100 * b.vx / -b.vy));
            if (char.id === 'he') assert.ok(Math.abs(a.x - b.x) < 35);
          }
        }
      }
    }
    assert.equal(a.energy, 0);
    assert.equal(a.action, 'idle');
    assert.equal(a.invuln, 0);
    assert.deepEqual(pulses, m.times.map(t => Math.ceil(t * 60 - 1e-8)), char.id);
    assert.deepEqual(hits, m.damage, char.id);
    assert.equal(hits.length, 3);
    assert.ok(b.damage >= 28 && b.damage <= 34);
    rhythms.add(pulses.join('/'));
  }
  assert.equal(rhythms.size, 8);
  assert.equal(launches.size, 8);
});

test('the facing, depth and vertical boundaries of each pulse match the advertised footprint', () => {
  // Place a stationary target just at and just beyond each edge for a single pulse.
  function connects(char, phase, face, dx, dy) {
    const stage = { platforms:[{ x:0, y:450, w:1600 }] };
    const g = match({ stage, roster: [char, roster[1]] }), [a, b] = g.fighters;
    Object.assign(a, {
      x: face === 1 ? 500 : 1100, face, action: 'ult', lock: .3, pulse: phase,
      actionTime: char.finisher.times[phase] - 1/60
    });
    b.x = a.x + face * dx;
    b.y = a.y + dy;
    step(g);
    return b.damage > 0;
  }
  for (const char of roster) for (const face of [1,-1]) for (let phase = 0; phase < 3; ++phase) {
    const m = char.finisher, radius = m.radii?.[phase];
    for (const [dx,dy] of [[radius || m.forward,0],[-(radius || m.back),0],[0,-(radius || m.up)],[0,radius || m.down]]) {
      assert.ok(connects(char, phase, face, dx, dy), char.id);
      assert.ok(!connects(char, phase, face, dx + Math.sign(dx), dy + Math.sign(dy)), char.id);
    }
    if (radius) assert.ok(!connects(char, phase, face, radius, radius));
  }
  assert.deepEqual(roster.find(c => c.id === 'bunny').finisher.radii, [270,360,450]);
});

test('CPU turns and uses the correct ultimate range and height', () => {
  function choose(id, dx, dy) {
    const g = match({ roster: [roster.find(c => c.id === id), roster[1]] }), [a, b] = g.fighters;
    a.energy = 100;
    a.x = 850;
    b.x = a.x + dx;
    b.y = a.y + dy;
    return createBot(0, 2, () => .5)(g);
  }
  assert.deepEqual(choose('tim', -550, 0), { left:true, ult:true });
  assert.ok(!choose('tim', 185, -165).ult);
  assert.ok(choose('lin', 122, -365).ult);
  assert.ok(!choose('bao', 120, -200).ult);
  assert.ok(!choose('bunny', 355, 0).ult);
  for (const char of roster) assert.ok(choose(char.id, 130, 0).ult, char.id);
});

test('a legacy score survives the rules change without playing an incompatible input tape', () => {
  const source = require('node:fs').readFileSync(require.resolve('../public/up-brawl/replay.js'), 'utf8');
  const Brawl = { ...globalThis.Brawl }, localStorage = { getItem: () => text };
  const totals = { played:1, wins:0, kos:0, hits:0 };
  const players = roster.slice(0, 2).map(({ id }) => ({ id, hits:0, dealt:0, stocks:3, damage:0, kos:0 }));
  const card = { id:'legacy', date:1, mode:'solo', stage:stages[0].id, players, winner:-1, ranking:[0,1],
    stocks:3, seconds:1, frames:60, rules:1, tape:Buffer.alloc(120).toString('base64') };
  const text = JSON.stringify({ history:[card], totals });
  require('node:vm').runInNewContext(source, { Brawl, localStorage, atob, btoa });
  assert.equal(Brawl.totals().played, 1);
  assert.equal(Brawl.history()[0].id, card.id);
  assert.equal(Brawl.history()[0].tape, null);
  assert.equal(Brawl.playMatch(card), null);
});

test('a ring-out credits the attacker; respawn is protected; final KO freezes the result', () => {
  const g = match({ stocks: 2 }), [a, b] = g.fighters;
  a.x = 1220;
  b.x = 1300;
  b.damage = 160;
  const events = play(g, 65, { special: true });
  assert.equal(events.find(e => e.type === 'ko')?.killer, 0);
  assert.equal(a.kos, 1);
  assert.equal(b.stocks, 1);
  assert.ok(b.respawn > 0);
  assert.ok(play(g, 40).some(e => e.type === 'spawn'));
  assert.ok(b.invuln > 0 && !b.damage);
  b.y = 990;
  step(g);
  assert.equal(g.winner, 0);
  assert.ok(g.over);
  assert.equal(g.events.at(-1).type, 'end');
  const elapsed = g.elapsed;
  step(g);
  assert.equal(elapsed, g.elapsed);
  assert.equal(g.events.length, 0);
});

test('time limit compares stocks before KOs and damage; simultaneous last KOs tie', () => {
  const g = match({ seconds: 1, roster: roster.slice(0, 4) });
  const [a, b, c, d] = g.fighters;
  a.stocks = 2;
  a.kos = 6;
  c.kos = 2;
  d.damage = 34;
  play(g, 60);
  assert.ok(g.over);
  assert.deepEqual(g.ranking, [c.index, b.index, d.index, a.index]);
  const draw = match({ stocks: 1 });
  for (const f of draw.fighters) f.y = 1000;
  step(draw);
  assert.ok(draw.over);
  assert.equal(draw.winner, -1);
});

test('training loops without spending time or stocks', () => {
  const g = match({ stocks: 1, seconds: 1, training: true });
  const [a] = g.fighters;
  a.y = 1100;
  play(g, 120);
  assert.ok(a.grounded && !g.over);
  assert.equal(a.stocks, 1);
  assert.equal(g.remaining, 1);
});
