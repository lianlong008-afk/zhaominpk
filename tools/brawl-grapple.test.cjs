// node --test tools/brawl-grapple.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
for (const file of ['roster', 'stages', 'engine']) require('../public/up-brawl/' + file + '.js');
const B = globalThis.Brawl;
const interact = { interact: true }, attack = { attack: true }, dodge = { dodge: true };

function match(xs = [720, 784], options = {}) {
  const g = B.createGame({ stage: B.stages[0], roster: B.roster.slice(0, xs.length),
    seed: 32, training: true, ...options });
  xs.forEach((x, i) => { g.fighters[i].x = x; });
  return g;
}

function play(g, frames, ...inputs) {
  const events = [];
  for (let i = 0; i < frames; ++i) {
    B.step(g, inputs, 1 / 60);
    events.push(...g.events);
  }
  return events;
}

function pickup(g, id) {
  const [p] = g.fighters;
  assert.ok(B.trainingDrop(g, id));
  assert.equal(B.nearItem(g, p).id, id);
  assert.ok(play(g, 1, interact).some(e => e.type === 'pickup' && e.item === id));
  assert.equal(p.item, id);
  assert.equal(B.nearItem(g, p), undefined);
  play(g, 15);
}

function capture(g) {
  const [p, q] = g.fighters;
  assert.ok(play(g, 7, interact).some(e => e.type === 'catch' && e.target === 1));
  assert.equal(p.carry, 1);
  assert.equal(q.caughtBy, 0);
  assert.equal(q.grounded, false);
  play(g, 1);
}

function unlinked(g) {
  for (const p of g.fighters) {
    assert.equal(p.carry, -1);
    assert.equal(p.caughtBy, -1);
    assert.ok(!['caught', 'carry'].includes(p.action));
  }
}

test('training drops require a real item and a free grounded player and replace the nearby supply', () => {
  assert.equal(B.trainingDrop(match(undefined, { training: false }), 'bomb'), false);
  const g = match(), [p] = g.fighters;
  for (const bad of ['unknown', 'constructor', 'toString', '__proto__', null])
    assert.equal(B.trainingDrop(g, bad), false);
  assert.equal(g.items.length, 0);
  assert.ok(B.trainingDrop(g, 'soda'));
  assert.ok(B.trainingDrop(g, 'disc'));
  assert.deepEqual(g.items.map(it => it.id), ['disc']);
  assert.equal(B.nearItem(g, p).deck, 0);
  play(g, 1, { up: true });
  assert.equal(B.trainingDrop(g, 'bomb'), false);
  assert.equal(B.nearItem(g, p).id, 'disc');
  play(g, 10);
  assert.equal(B.nearItem(g, p), undefined);
  const ledge = g.stage.platforms[1];
  Object.assign(p, { grounded: true, platform: 1, x: ledge.x + ledge.w, y: ledge.y, vy: 0 });
  assert.ok(B.trainingDrop(g, 'rocket'));
  const item = B.nearItem(g, p);
  assert.equal(item.deck, 1);
  assert.ok(item.x <= ledge.x + ledge.w);
  assert.equal(g.items.length, 2);
});

test('seeded drops fall, land, expire and never repeat immediately or exceed the floor cap', () => {
  function drops(seed, itemsEnabled = true) {
    const g = match(undefined, { training: false, seed, itemsEnabled });
    const log = [];
    let first;
    for (let t = 0; t < 7200; t++) {
      B.step(g);
      assert.ok(g.items.length <= 3);
      for (const e of g.events.filter(e => e.type === 'dropItem')) {
        const it = g.items.at(-1), deck = g.stage.platforms[it.deck];
        assert.equal(it.mode, 'fall');
        assert.ok(it.x >= deck.x && it.x <= deck.x + deck.w);
        assert.notEqual(e.item, log.at(-1)?.item);
        log.push({ t, item: e.item, x: e.x, y: e.y });
        first ||= it;
      }
      if (t === 180 && itemsEnabled) {
        assert.equal(first.mode, 'rest');
        assert.equal(first.y, log[0].y);
      }
    }
    assert.ok(!g.items.includes(first));
    return log;
  }
  const log = drops(32);
  assert.deepEqual(new Set(log.map(e => e.item)), new Set(Object.keys(B.itemTypes)));
  assert.deepEqual(drops(32), log);
  assert.notDeepEqual(drops(33), log);
  assert.deepEqual(drops(32, false), []);
});

test('pickup beats a grab, holding does not auto-throw and a buffered tap launches only once', () => {
  const g = match(), [p] = g.fighters;
  assert.ok(B.grabTarget(g, p));
  assert.ok(B.trainingDrop(g, 'glove'));
  play(g, 24, interact);
  assert.equal(p.item, 'glove');
  unlinked(g);
  play(g, 1);
  play(g, 1, attack);
  assert.equal(p.action, 'toss');
  assert.equal(B.trainingDrop(g, 'soda'), false);
  assert.equal(play(g, 28).filter(e => e.type === 'toss').length, 1);
  assert.equal(p.item, null);

  const buffered = match();
  assert.ok(B.trainingDrop(buffered, 'soda'));
  play(buffered, 1, interact);
  play(buffered, 9);
  play(buffered, 1, interact);
  assert.equal(play(buffered, 25).filter(e => e.type === 'toss').length, 1);
});

test('rapid double-taps remember the direction through pickup or grab and cancel on whiff', () => {
  const g=match([600,950]);
  assert.ok(B.trainingDrop(g,'ball'));
  play(g,1,interact);
  play(g,2);
  play(g,1,{...interact, up:true, left:true});
  assert.equal(play(g,18).filter(e=>e.type==='toss').length,1);
  assert.ok(g.items[0].vx<0 && g.items[0].vy<0);
  assert.equal(g.fighters[0].jumps,0);
  const h=match();
  play(h,1,interact);
  play(h,2);
  play(h,1,{...attack,down:true});
  assert.equal(play(h,25).filter(e=>e.type==='throw' && e.style==='smash').length,1);
  const miss=match([600,980]);
  play(miss,1,interact);
  play(miss,2);
  play(miss,1,interact);
  play(miss,35);
  assert.equal(miss.fighters[0].queuedThrow,null);
  assert.equal(miss.fighters[0].action,'idle');
});

test('the practice box accepts a pickup as soon as the dummy is released', () => {
  const g=match(), [p]=g.fighters;
  capture(g);
  play(g,9,interact);
  assert.ok(p.lock>0 && p.action==='throw' && p.carry<0);
  assert.ok(B.trainingDrop(g,'disc'));
  play(g,1);
  play(g,1,interact);
  assert.equal(p.item,'disc');
});

test('all six items give correct hit credit, with two separate hits for the returning disc', () => {
  const launches = {};
  for (const [id, info] of Object.entries(B.itemTypes)) {
    const g = match([550, 800]), [p, q] = g.fighters;
    pickup(g, id);
    play(g, 1, interact);
    const hits = [];
    for (let t = 0; t < 95; t++) {
      B.step(g);
      for (const e of g.events.filter(e => e.type === 'hit')) {
        assert.equal(e.index, 0);
        assert.equal(e.target, 1);
        assert.equal(e.style, id);
        hits.push(e.damage);
        launches[id] = [q.vx, q.vy];
      }
    }
    const n = id === 'disc' ? 2 : 1;
    assert.deepEqual(hits, Array(n).fill(info.damage), id);
    assert.equal(q.damage, n * info.damage);
    assert.equal(p.dealt, q.damage);
    assert.equal(p.hits, n);
    assert.equal(p.damage, 0);
    assert.equal(g.items.length, 0);
    if (id === 'soda') {
      assert.ok(q.chill > 0);
      play(g, 12, {}, { right: true });
      const slow = q.vx;
      play(g, 65);
      assert.equal(q.chill, 0);
      play(g, 12, {}, { right: true });
      assert.ok(slow > 0 && slow < q.vx * .55);
    }
  }
  assert.ok(launches.glove[0] > launches.ball[0]);
  assert.ok(launches.ball[1] < launches.glove[1]);
  assert.ok(launches.disc[0] < 0);
});

test('a downward basketball rebounds three times and expires on the fourth impact', () => {
  const g = match([250, 1128]);
  g.fighters[1].invuln = 3;
  pickup(g, 'ball');
  play(g, 1, { ...interact, down: true });
  const impacts = play(g, 150).filter(e => e.type === 'itemHit');
  assert.equal(impacts.length, 4);
  assert.ok(impacts.every(e => e.item === 'ball' && e.y === g.stage.platforms[0].y - 21));
  assert.equal(g.items.length, 0);
});

test('bomb splash hits nearby foes once, rocket steers upwards toward a higher platform', () => {
  const g = match([700, 925, 1004, 1210]);
  pickup(g, 'bomb');
  play(g, 1, interact);
  const hits = play(g, 50).filter(e => e.type === 'hit');
  assert.deepEqual(hits.map(e => e.target), [1, 2]);
  assert.ok(hits.every(e => e.style === 'bomb'));
  const r = match([500, 1080]);
  Object.assign(r.fighters[1], { platform: 2, y: r.stage.platforms[2].y });
  pickup(r, 'rocket');
  play(r, 14, interact);
  assert.ok(r.items[0].vy < 0 && r.items[0].vx > B.itemTypes.rocket.speed);
  assert.ok(play(r, 40).some(e => e.type === 'hit' && e.style === 'rocket'));
});

test('a grabbed player drops a held item that can be picked up again', () => {
  const g = match(), [p, q] = g.fighters;
  pickup(g, 'glove');
  play(g, 8, {}, interact);
  assert.equal(q.carry, 0);
  assert.equal(p.item, null);
  assert.equal(g.items[0].mode, 'fall');
  play(g, 32);
  assert.equal(g.items[0].mode, 'rest');
  assert.equal(g.items[0].id, 'glove');
  assert.equal(g.items[0].owner, -1);
  play(g, 1, dodge);
  play(g, 55);
  play(g, 5, { left: true });
  assert.ok(play(g, 1, interact).some(e => e.type === 'pickup' && e.item === 'glove'));
  assert.equal(p.item, 'glove');
  assert.equal(g.items.length, 0);
});

test('grab range excludes fighters behind, too high, dodging or casting a finisher', () => {
  const g = match(), [p, q] = g.fighters;
  for (const [dx, dy] of [[-30, 0], [93, 0], [44, 77]]) {
    q.x = p.x + dx;
    q.y = p.y - dy;
    assert.equal(B.grabTarget(g, p), undefined);
  }
  q.x = p.x + 92;
  q.y = p.y;
  assert.equal(B.grabTarget(g, p), q);
  play(g, 8, interact, dodge);
  unlinked(g);
  const u = match();
  u.fighters[1].energy = 100;
  play(u, 8, interact, { ult: true });
  assert.equal(u.fighters[1].action, 'ult');
  unlinked(u);
});

test('mutual grabs clash symmetrically, competing grabs award one hold to the nearer player', () => {
  const g = match(), [p, q] = g.fighters;
  const events = play(g, 8, interact, interact);
  assert.equal(events.filter(e => e.type === 'escape' && e.clash).length, 1);
  assert.ok(p.vx < 0 && q.vx > 0 && p.invuln && q.invuln);
  assert.equal(p.damage + q.damage, 0);
  unlinked(g);
  const h = match([720, 784, 820]);
  h.fighters[2].face = -1;
  const catches = play(h, 8, interact, {}, interact).filter(e => e.type === 'catch');
  assert.equal(catches.length, 1);
  assert.equal(h.fighters[1].caughtBy, 2);
  assert.equal(h.fighters[0].carry, -1);
});

test('escape requires a fresh dodge in the escape window and respects dodge cooldown', () => {
  const g = match(), [p, q] = g.fighters;
  capture(g);
  assert.equal(B.trainingDrop(g, 'disc'), false);
  play(g, 26, {}, dodge);
  assert.equal(p.carry, 1);
  play(g, 1);
  assert.ok(play(g, 1, {}, dodge).some(e => e.type === 'escape' && e.index === 1));
  assert.ok(q.invuln && q.dodgeCd && p.grabCd);
  unlinked(g);
  const cd = match();
  capture(cd);
  play(cd, 24);
  cd.fighters[1].dodgeCd = .5;
  play(cd, 8, {}, dodge);
  assert.equal(cd.fighters[0].carry, 1);
});

test('forward, reverse, upward and downward throws launch correctly and land back on stage', () => {
  const launches = [];
  for (const [keys, style] of [[interact, 'fling'], [{ ...attack, left: true }, 'fling'],
    [{ ...interact, up: true }, 'loft'], [{ ...attack, down: true }, 'smash']]) {
    const g = match(), [p, q] = g.fighters;
    capture(g);
    const events = play(g, 9, keys);
    assert.equal(events.filter(e => e.type === 'throw' && e.style === style).length, 1);
    assert.equal(q.thrownBy, 0);
    assert.equal(p.dealt, q.damage);
    assert.ok(q.damage > 0 && q.stun && !q.grounded);
    unlinked(g);
    launches.push([q.vx, q.vy, q.damage]);
    play(g, 80);
    assert.equal(q.platform, 0);
    assert.equal(q.thrownBy, -1);
    assert.equal(q.y, g.stage.platforms[0].y);
  }
  const [forward, back, up, down] = launches;
  assert.ok(forward[0] > 0 && back[0] < 0);
  assert.ok(up[1] < forward[1] && down[1] > 0);
  assert.ok(down[2] > forward[2]);
});

test('every fighter releases an unattended hold once, including when interact is held', () => {
  for (const char of B.roster) {
    const g = match(undefined, { roster: [char, B.roster[0]] });
    const events = play(g, 130, interact);
    assert.equal(events.filter(e => e.type === 'throw').length, 1, char.id);
    assert.equal(g.fighters[0].hits, 1);
    unlinked(g);
  }
});

test('a thrown fighter damages another player once, credited to the thrower', () => {
  const g = match([700, 780, 863]);
  capture(g);
  const hits = play(g, 35, interact).filter(e => e.type === 'hit');
  assert.deepEqual(hits.map(e => [e.index, e.target, e.style]), [[0, 1, 'fling'], [0, 2, 'bump']]);
  assert.equal(g.fighters[0].damage, 0);
  unlinked(g);
});

test('an outside hit on either side breaks a hold without an unintended throw', () => {
  for (const target of [0, 1]) {
    const g = match([720, 784, 638]), other = g.fighters[2];
    other.face = 1;
    if (target === 1) Object.assign(other, { y: g.stage.platforms[1].y, platform: 1 });
    capture(g);
    play(g, 12);
    const events = play(g, 8, {}, {}, attack);
    assert.ok(events.some(e => e.type === 'hit' && e.index === 2 && e.target === target));
    unlinked(g);
    assert.ok(!play(g, 105).some(e => e.type === 'throw'));
  }
});

test('walking off the platform during a hold releases both players before respawn', () => {
  const g = match([1320, 1370], { training: false, itemsEnabled: false });
  capture(g);
  const events = play(g, 85, { right: true });
  assert.ok(events.some(e => e.type === 'ko' && e.index === 0));
  unlinked(g);
  play(g, 105);
  for (const p of g.fighters) {
    assert.equal(p.respawn, 0);
    assert.equal(p.platform, 0);
    assert.equal(p.item, null);
    assert.equal(p.chill, 0);
  }
  unlinked(g);
});
