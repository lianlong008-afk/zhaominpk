const test = require('node:test');
const assert = require('node:assert/strict');
require('../public/up-brawl/ai.js');
const { createBot } = globalThis.Brawl;

function arena(me = {}, enemy = {}) {
  const fighter = {
    x: 650, y: 670, vx: 0, vy: 0, face: 1, stocks: 3, damage: 0, invuln: 0,
    action: 'idle', stun: 0, lock: 0, cd: 0, jumps: 0, grounded: true, energy: 0,
    char: { kind: 'projectile' }
  };
  return {
    stage: { platforms: [
      { x: 250, y: 670, w: 1100 },
      { x: 390, y: 490, w: 275 },
      { x: 700, y: 320, w: 200 }
    ] },
    fighters: [
      { ...fighter, index: 0, ...me },
      { ...fighter, index: 1, x: 1000, face: -1, ...enemy }
    ],
    shots: []
  };
}

const choose = (game, level = 1) => createBot(0, level, () => .3)(game, 1 / 60);

test('charge against recovery, release on approach, and stomp only above safe ground',()=>{
  const g=arena({cd:1},{x:780,lock:.54});
  const bot=createBot(0,2,()=>.43);
  assert.deepEqual(bot(g),{right:true,heavy:true});
  Object.assign(g.fighters[0],{action:'charge',actionTime:.16,lock:.8});
  assert.deepEqual(bot(g),{heavy:true});
  Object.assign(g.fighters[1],{x:715,lock:0});
  assert.deepEqual(bot(g),{});
  assert.deepEqual(choose(arena({grounded:false,y:512,vy:100},{x:715}),2),{heavy:true,down:true});
  assert.ok(!choose(arena({grounded:false,x:256,y:512,vy:100},{x:295}),2).heavy);
})

test('approaches and attacks with legal input without mutating the scene', () => {
  const g = arena({ cd: 1 });
  const original = structuredClone(g);
  assert.deepEqual(choose(g), { right: true });
  assert.deepEqual(g, original);
  assert.deepEqual(choose(arena({}, { x: 570 })), { left: true, attack: true });
  assert.deepEqual(choose(arena({ energy: 100 }, { x: 842 })), { right: true, ult: true });
  for (const [kind, x] of [['projectile', 1140], ['slam', 780], ['dash', 880], ['burst', 808]]) {
    assert.equal(choose(arena({ char: { kind } }, { x })).special, true);
  }
  // Near the edge, a dash would carry the CPU off the stage.
  assert.ok(!choose(arena({ x: 1090, char: { kind: 'dash' } }, { x: 1310 })).special);
});

test('does not act during stun, respawn, elimination or after the result', () => {
  for (const condition of [{ stun: .1 }, { respawn: .1 }, { stocks: 0 }]) {
    assert.deepEqual(choose(arena(condition)), {});
  }
  assert.deepEqual(choose({ ...arena(), over: true }), {});
});

test('returns from either edge, preserves a jump on ascent and dodges after both jumps', () => {
  const air = { grounded: false, y: 690, jumps: 1, vy: 100 };
  assert.deepEqual(choose(arena({ ...air, x: 191 })), { right: true, up: true });
  assert.deepEqual(choose(arena({ ...air, x: 1450, vy: -460 })), { left: true });
  assert.deepEqual(choose(arena({ ...air, x: 1450, jumps: 2 })), { left: true, dodge: true });
  assert.equal(choose(arena({ x: 780 }, { x: 790, y: 320 })).up, true);
  assert.equal(choose(arena({ y: 490 }, { x: 645 })).down, true);
});

test('reacts to hostile shots, not friendly shots or invisible player intentions', () => {
  const g = arena();
  g.shots.push({ x: 750, y: 630, vx: -600, vy: 0, r: 15, owner: 1 });
  assert.equal(choose(g, 2).dodge, true);
  assert.ok(!choose(g, 0).dodge);
  g.shots[0].owner = 0;
  assert.ok(!choose(g, 2).dodge);
  g.shots[0].owner = 1;
  g.shots[0].vx = 600;
  assert.ok(!choose(g, 2).dodge);
});

test('higher difficulties sustain faster combos under identical conditions', () => {
  const counts = [0, 1, 2].map(level => {
    const cpu = createBot(0, level, () => .68);
    const g = arena({}, { x: 725 });
    let count = 0;
    for (let i = 0; i < 300; i++) if (cpu(g, 1 / 60).attack) count++;
    return count;
  });
  assert.ok(counts[0] < counts[1] && counts[1] < counts[2], counts.join(' / '));
});

test('a grounded pickup works behind the player, without busy inputs or scene writes', () => {
  const g = arena({ cd: 1 });
  g.items = [{ id: 'ball', mode: 'rest', x: 580, y: 670 }];
  const original = structuredClone(g);
  const cpu = createBot(0, 2, () => .1);
  assert.deepEqual(cpu(g), { interact: true });
  for (let n = 0; n < 18; n++) assert.ok(!cpu(g).interact);
  assert.deepEqual(g, original);
  for (const mode of ['fly', 'fall']) {
    g.items[0].mode = mode;
    assert.ok(!choose(g).interact);
  }
  g.items[0].mode = 'rest';
  g.items[0].y = 490;
  assert.ok(!choose(g).interact);
  g.items[0].y = 670;
  g.fighters[0].grounded = false;
  assert.ok(!choose(g).interact);
});

test('an item can replace a ranged special but never interrupts a combo or ready finisher', () => {
  const g = arena();
  g.items = [{ id: 'glove', mode: 'rest', x: 802, y: 670 }];
  assert.deepEqual(choose(g), { right: true });
  g.items[0].x = 623;
  g.fighters[1].x = 714;
  const eager = () => createBot(0, 2, () => .01)(g);
  g.fighters[0].combo = 1;
  assert.deepEqual(eager(), { right: true, attack: true });
  g.fighters[0].combo = 0;
  g.fighters[0].energy = 100;
  assert.deepEqual(eager(), { right: true, ult: true });
  g.fighters[0].energy = 0;
  assert.deepEqual(eager(), { interact: true });
});

test('aims a held item, waits for an opening, and dodges an incoming enemy item', () => {
  const g = arena({ item: 'disc' }, { x: 390 });
  assert.deepEqual(choose(g), { left: true, interact: true });
  g.fighters[1].y = 490;
  const tracking = choose(g);
  assert.ok(!tracking.interact && !tracking.attack);
  g.items = [{ id: 'ball', owner: 1, mode: 'fly', x: 534, y: 619, vx: 730, vy: 0 }];
  assert.equal(choose(g, 2).dodge, true);
  g.items[0].owner = 0;
  assert.ok(!choose(g, 2).dodge);
});

test('grabs are occasional grounded openings respecting reach and cooldowns', () => {
  const attempt = (me, enemy = {}, level = 2, roll = .12) =>
    createBot(0, level, () => roll)(arena(me, { x: 583, ...enemy }));
  assert.deepEqual(attempt({}), { left: true, interact: true });
  assert.equal(attempt({}, {}, 0).attack, true);
  assert.equal(attempt({ grabCd: .5 }).attack, true);
  assert.equal(attempt({ grounded: false }).attack, true);
  assert.equal(attempt({}, { x: 549 }).attack, true);
  assert.ok(!attempt({}, { invuln: .25 }).interact);
  assert.ok(!attempt({ lock: .19 }).interact);
});

test('moves towards the closer edge and throws once, without walking off', () => {
  const g = arena({ carry: 1, action: 'carry', actionTime: 0, lock: 2 });
  const cpu = createBot(0, 1, () => .1);
  assert.deepEqual(cpu(g), { left: true });
  g.fighters[0].x = 284;
  assert.deepEqual(cpu(g), {});
  g.fighters[0].actionTime = .6;
  assert.deepEqual(cpu(g), { left: true, interact: true });
  g.fighters[0].actionTime = 1.1;
  assert.deepEqual(cpu(g), {});
});

test('a victim of player zero chooses a single legal escape time per capture', () => {
  const g = arena({}, { caughtBy: 0, action: 'caught', stun: 1, lock: 1 });
  const attempts = level => {
    const cpu = createBot(1, level, () => .4);
    const times = [];
    for (let tick = 0; tick <= 90; tick++) {
      const t = g.fighters[1].actionTime = tick / 60;
      const input = cpu(g);
      if (input.dodge) times.push(t);
      else assert.deepEqual(input, {});
    }
    return times;
  };
  const [easy, normal, hard] = [0, 1, 2].map(attempts);
  assert.deepEqual(easy, []);
  assert.equal(normal.length, 1);
  assert.equal(hard.length, 1);
  assert.ok(.38 <= hard[0] && hard[0] < normal[0] && normal[0] < 1.55);
});
