(() => {
  'use strict';
  const B = globalThis.Brawl ||= {};
  const { abs, sign, min, max } = Math;
  const clamp = (v, lo, hi) => max(lo, min(hi, v));
  // Only the cadence and the choices change. The CPU uses ordinary button inputs.
  const levels = [
    { think: .215, lead: .02, guard: .16, gap: .61, combo: .18, skill: .50,
      pickup: .36, toss: .55, grab: .10, throwAt: .65, escape: .23, escapeAt: .69 },
    { think: .130, lead: .09, guard: .49, gap: .38, combo: .53, skill: .75,
      pickup: .65, toss: .78, grab: .21, throwAt: .44, escape: .57, escapeAt: .49 },
    { think: .075, lead: .15, guard: .78, gap: .26, combo: .83, skill: .92,
      pickup: .88, toss: .95, grab: .29, throwAt: .32, escape: .88, escapeAt: .39 }
  ];

  function findTarget(players, me, current, base) {
    let best = Infinity, target;
    for (const foe of players) {
      if (foe === me || foe.stocks <= 0 || foe.respawn > 0 || (foe.caughtBy ?? -1) >= 0) continue;
      // Prefer the current duel to constant switching in the middle of a combo.
      const score = abs(me.x - foe.x) + abs(me.y - foe.y) * 1.3
        + (foe.y > base.y + 15 ? 420 : 0) + (foe.invuln > .1 ? 320 : 0)
        - (current === foe.index ? 105 : 0) - min(foe.damage, 120) * .48;
      if (score < best) { best = score; target = foe; }
    }
    return target;
  }

  function danger(game, me) {
    for (const s of game.items || []) {
      if (s.mode !== 'fly' || s.owner === me.index) continue;
      const t = (me.x - s.x) / (s.vx - me.vx);
      if (t > 0 && t < .22 && abs(s.y - me.y + 83 + (s.vy - me.vy) * t) < 83)
        return sign(s.vx);
    }
    for (const s of game.shots || []) {
      if (s.owner === me.index) continue;
      const t = (me.x - s.x) / (s.vx - me.vx);
      if (t > 0 && t < .24 && abs(s.y + s.vy * t - me.y - me.vy * t + 48) < 50 + s.r)
        return sign(s.vx);
    }
    for (const foe of game.fighters) {
      if (foe === me || foe.stocks <= 0 || foe.respawn > 0) continue;
      const dx = me.x - foe.x;
      if (foe.action==='stomp' && !foe.pulse && abs(dx)<156 &&
          me.y>foe.y && me.y-foe.y<218) return sign(dx)||foe.face;
      if ((foe.action==='charge' && foe.charge>.68 || foe.action==='heavy' && foe.actionTime<.12) &&
          dx*foe.face>=-23 && abs(dx)<163 && abs(foe.y-me.y)<93) return sign(dx)||foe.face;
      if (foe.action === 'chain' && foe.branch) {
        const m = foe.branch, dy = me.y - foe.y;
        const remaining = clamp(1 - foe.actionTime / m.wind, 0, 1) * foe.stride;
        if (foe.actionTime < m.wind + m.active && dx * foe.face >= -m.back &&
            dx * foe.face <= m.reach + remaining && dy >= -m.up && dy <= m.down)
          return sign(dx) || foe.face;
      }
      if (foe.action === 'counter' && foe.counter && foe.counterTarget === me.index) {
        const m = foe.counter, remaining = max(0,foe.stride) * clamp(1-foe.actionTime/m.wind,0,1);
        if (foe.actionTime < m.wind+m.active && dx*foe.face >= -18 &&
            dx*foe.face <= m.reach+remaining && abs(me.y-foe.y) < 100) return sign(dx)||foe.face;
      }
      if (foe.action === 'ult') {
        const m = foe.char.finisher, phase = foe.pulse || 0;
        if (m && m.times[phase] - foe.actionTime <= .19 &&
            B.inFinisher(m, dx * foe.face, me.y - foe.y, phase)) return sign(dx) || foe.face;
        continue;
      }
      if (foe.action === 'special' && foe.char.id === 'zhao') {
        if (foe.actionTime < .41 && Math.hypot(dx, me.y - foe.y) <= 246) return sign(dx) || foe.face;
        continue;
      }
      const reach = foe.action === 'grab' && foe.actionTime < .13 && dx * foe.face >= 0 ? 92
        : foe.action === 'special' ? 180
        : foe.action === 'attack' && foe.actionTime < .14 ? 115 : 0;
      if (abs(dx) < reach && abs(me.y - foe.y) < 100 &&
          (foe.action !== 'attack' || dx * foe.face >= -24)) return sign(dx) || foe.face;
    }
    return 0;
  }

  // Route to a high perch via a reachable side platform instead of jumping in
  // the gap below it. Airborne opponents have no permanent perch to aim for.
  function waypoint(platforms, me, foe) {
    if (me.y - foe.y <= 275 || !foe.grounded) return null;
    let best = Infinity, result;
    for (const p of platforms) {
      if (p.y <= foe.y || p.y >= me.y - 60 || me.y - p.y > 260) continue;
      const x = clamp((me.x + foe.x) / 2, p.x + 45, p.x + p.w - 45);
      const distance = abs(me.x - x) + abs(foe.x - x) * .42;
      if (distance < best) { best = distance; result = { x, y: p.y }; }
    }
    return result;
  }

  function canSpecial(char, dist, dy, room) {
    // Leave room for the first palm's knockback before the second pulse.
    if (char.id === 'zhao') return Math.hypot(dist, dy) < 224;
    switch (char.kind) {
      case 'projectile': return dist > 126 && dist < 712 && abs(dy) < 70;
      case 'slam': return dist < 144 && dy > -88 && dy < 96;
      case 'burst': return dist * dist + dy * dy < 172 * 172;
      case 'dash': return dist > 90 && dist < 315 && abs(dy) < 76 && room > 320;
      default: return false;
    }
  }

  function canFinish(me, foe, dir, lead, phase = 0) {
    const m = me.char.finisher;
    const dx = foe.x - me.x, dy = foe.y - me.y;
    if (!m) return dx * dx + dy * dy < 253 * 253;
    // Allow an early cast against an approaching opponent. A long wind-up
    // should not be spent on a target already flying out of the attack path.
    const ahead = min(m.times[0], lead + .07);
    const vertical = f => f.grounded ? 0 : f.vy * ahead + 965 * ahead * ahead;
    const x = (dx + clamp(foe.vx * ahead, -135, 135)) * dir;
    const y = dy + vertical(foe) - vertical(me);
    return B.inFinisher(m, x, y, phase);
  }

  // Pickups work from either side. Only detour for an item on this deck,
  // and do not run past an opponent or walk off a platform to get one.
  function itemWaypoint(game, me, dir, dist) {
    if (dist < 180) return;
    const deck = game.stage.platforms[me.platform] || game.stage.platforms[0];
    let best = Infinity, item;
    for (const it of game.items || []) {
      if (it.mode !== 'rest' || abs(it.y - me.y) > 54) continue;
      const dx = it.x - me.x, d = abs(dx);
      if (d >= best || d > min(350, dist - 65) || dx * dir < -125 ||
          it.x < deck.x || it.x > deck.x + deck.w) continue;
      best = d; item = it;
    }
    return item;
  }

  function canToss(me, foe, dir, dist, lead) {
    const info = B.itemTypes?.[me.item];
    const speed = info?.speed || 760;
    // The object leaves a hand 42 px forward and slightly above the torso.
    const t = max(0, dist - 42) / max(150, speed - foe.vx * dir);
    const ahead = min(t + .105, lead + .06);
    const dy = foe.y - me.y + (foe.grounded ? 0 : foe.vy * ahead + 965 * ahead * ahead);
    if (me.item === 'rocket') return t < .8 && abs(dy) < 190;
    if (me.item === 'ball') return t < .75 && abs(dy) < 65;
    const arc = (info?.vy || 0) * t + .5 * (info?.gravity || 0) * t * t;
    return t < .71 && abs(dy + 14 - arc) < 78;
  }

  function continuation(game, me, ai, previous, random) {
    // Make one roll per confirmed jab, never roll again each frame until
    // it succeeds. A committed lift still needs to land the second jab.
    const depth = B.chains.ready(me);
    const lift = depth === 2 && previous?.key === 'attack' && previous.used;
    const plan = {link:me.link};
    if (!depth || (!lift && random() >= ai.combo)) return plan;
    const [rush, rise, sweep] = B.chains.list(me.char);
    if (!rush) return plan;
    const deck = game.stage.platforms[me.platform] || game.stage.platforms[0];
    const room = me.face > 0 ? deck.x + deck.w - me.x : me.x - deck.x;
    const crowd = game.fighters.some(f => f !== me && f.stocks && !f.respawn &&
      (f.x - me.x) * me.face < 0 && abs(f.x - me.x) <= sweep.back && abs(f.y - me.y) < 80);
    const foe = game.fighters.find(f => me.link.hits & (1 << f.index));
    if (!foe) return plan;
    // A sweep is safe at an edge and can catch a second opponent behind.
    // Launch early at high damage. Otherwise try the longer rising route.
    const travel = depth === 2 ? rise.travel : rush.travel;
    if (me.cd > 0 || room < travel + 15 || crowd || (!lift && random() < .19)) plan.key = 'heavy';
    else if (me.combo === 1 && foe.damage < 78 && random() < ai.combo) plan.key = 'attack';
    else plan.key = 'special';
    plan.when = game.elapsed + ai.think * .8 - .03 + random() * .025;
    plan.target = foe.index;
    return plan;
  }

  B.createBot = function createBot(index, difficulty = 1, random = Math.random) {
    const ai = levels[difficulty] || levels[1];
    let think = 0, swing = 0, evade = 0, hop = 0, targetId, goal, retreat = 0;
    let useWait = 0, grapple, heldFor = 0, windup = 0, branch, answer;

    return function bot(game, dt = 1 / 60) {
      const me = game.fighters[index];
      const input = {};
      if (game.over || !me || me.stocks <= 0 || me.respawn > 0) {
        think = swing = evade = hop = retreat = useWait = heldFor = 0;
        targetId = goal = grapple = branch = answer = undefined;
        return input;
      }
      if (!me.counterTime) answer = undefined;
      think -= dt; swing -= dt; evade -= dt; hop -= dt; retreat -= dt; useWait -= dt;
      // A confirmed pickup has its own animation lock. An unsuccessful
      // request still waits before checking the ground again.
      if (me.item && !heldFor) useWait = 0;
      heldFor = me.item ? heldFor + dt : 0;
      const platforms = game.stage.platforms;
      const base = platforms[0], left = base.x, right = left + base.w;
      const middle = (left + right) / 2;
      const ready = !(me.lock > 0);
      const move = dir => { if (dir) input[dir < 0 ? 'left' : 'right'] = true; };

      // Make one decision on entering a grapple. Both attempts are button
      // edges. A missed escape window must not become 60 retries per second.
      const caught = (me.caughtBy ?? -1) >= 0;
      if (caught || (me.carry ?? -1) >= 0) {
        if (me.action === 'throw') return input;
        const other = caught ? me.caughtBy : me.carry;
        if (!grapple || grapple.caught !== caught || grapple.other !== other) {
          const delay = caught ? (random() < ai.escape ? ai.escapeAt + random() * ai.think : Infinity)
            : ai.throwAt + random() * .28;
          grapple = { caught, other, delay, dir: sign(me.x - middle) || me.face };
        }
        const act = me.actionTime >= grapple.delay && (!caught || !me.dodgeCd);
        if (caught) {
          if (act) input.dodge = true;
        } else {
          const deck = platforms[me.platform] || base;
          const space = grapple.dir > 0 ? deck.x + deck.w - me.x : me.x - deck.x;
          if (act || space > 65) move(grapple.dir);
          if (act) input.interact = true;
        }
        if (act) grapple.delay = Infinity;
        return input;
      }
      if (grapple) {
        grapple = undefined;
        think = swing = retreat = 0;
        useWait = .35;
      }
      if (me.action !== 'attack') branch = undefined;
      if (me.stun > 0) return input;
      if(me.action==='charge'){
        const foe=game.fighters[targetId];
        if(!foe||foe.respawn||!foe.stocks)return {};
        const gap=(foe.x-me.x)*me.face;
        // The decision to charge is based on the rival's visible animation.
        // Release early if they start approaching or move beyond our reach.
        const time=gap<100&&foe.lock<.1?Math.min(.10,windup):windup;
        return me.actionTime<time&&gap>=-22&&gap<174?{heavy:true}:{};
      }

      // Recovery takes priority over attacks. Save the second jump while rising.
      const beyond = max(left - me.x, me.x - right);
      if (!me.grounded && (beyond > 0 || me.y > base.y + 6)) {
        think = 0;
        move(sign(middle - me.x) || me.face);
        if (!ready) return input;
        const needsLift = me.y > base.y - 75 || (beyond > 170 && me.y > base.y - 195);
        if (me.jumps < 2 && hop <= 0 && me.vy > -105 && needsLift) {
          input.up = true; hop = .18;
        } else if (me.jumps >= 2 && me.vy > -120 && needsLift) {
          if (me.char.kind === 'dash' && me.cd <= 0 && beyond > 132) input.special = true;
          else if (!(me.dodgeCd > 0) && evade <= 0) { input.dodge = true; evade = .85; }
        }
        return input;
      }

      if (game.rules >= 6 && me.counterTime) {
        // Commit once on the visible flash. Deliberately miss some windows
        // and allow the rival to dodge or back out during the reaction time.
        if (!answer) answer = {at:random() < ai.guard ? game.elapsed + ai.think + random()*.054 : 0};
        if (answer.at && game.elapsed < answer.at) return input;
        if (answer.at) {
          answer.at = 0;
          const foe = game.fighters[me.counterTarget], m = B.evasion.move(me.char);
          if (foe?.stocks && !foe.respawn && !foe.invuln && abs(foe.y-me.y) < 86 &&
              abs(foe.x-me.x) < m.reach + m.travel - 12) {
            goal = me.x;
            swing = m.duration + .04;
            return {attack:true};
          }
        }
      }
      if (game.rules >= 5 && me.action === 'attack' && me.link?.hits) {
        if (branch?.link !== me.link) branch = continuation(game, me, ai, branch, random);
        if (branch.key && !branch.used) {
          if (game.elapsed < branch.when) return input;
          branch.used = true;
          const foe = game.fighters[branch.target];
          const gap = (foe.x - me.x) * me.face;
          if (foe.stocks && !foe.respawn && foe.invuln <= .11 && gap >= -25 &&
              gap < 164 && abs(foe.y - me.y) < 93) {
            input[branch.key] = true;
            swing = branch.key === 'attack' ? .20 : .45;
            retreat = 0;
            goal = me.x;
            return input;
          }
        }
      }

      if (think <= 0) {
        think = ai.think * (.82 + .36 * random());
        const foe = findTarget(game.fighters, me, targetId, base);
        if (!foe) { targetId = null; goal = middle; }
        else {
          targetId = foe.index;
          const dx = foe.x - me.x, dy = foe.y - me.y, dist = abs(dx);
          const dir = sign(dx) || me.face, room = dir > 0 ? right - me.x : me.x - left;
          const ledge = waypoint(platforms, me, foe);
          const aim = foe.x + clamp(foe.vx * ai.lead, -78, 78);
          const close = dist < 112 && abs(dy) < 76;
          const threat = ready && evade <= 0 && me.invuln <= 0 && danger(game, me);
          const strike = ready && swing <= 0 && foe.invuln < .08;
          // At high damage the boss will commit to catching a foe on wave two
          // instead of waiting for the full three-hit opening.
          const urgent = me.boss && (me.damage >= 100 || me.stocks === 1);
          const finish = strike && me.energy >= 100 && canFinish(me, foe, dir, ai.lead, urgent ? 1 : 0);

          if (threat && !(urgent && finish) && random() < ai.guard) {
            const escape = me.x + threat * 196;
            if (!(me.dodgeCd > 0)) {
              const cross = game.rules >= 6 && me.grounded && !me.item && room > 195 &&
                dist < 127 && abs(dy) < 70 && ['attack','heavy','chain','counter'].includes(foe.action) &&
                random() < ai.guard * .65;
              move(cross ? dir : escape > left && escape < right ? threat : -threat);
              input.dodge = true; evade = .85;
              return input;
            }
            if (me.grounded && hop <= 0) {
              input.up = true; hop = .32;
            }
          }

          const canHandle = ready && !input.up && !finish && !me.item && me.grounded &&
            !me.combo && swing <= 0 && useWait <= 0;
          if (canHandle) {
            const pickup = game.items?.length && (B.nearItem ? B.nearItem(game, me) : game.items.find(it =>
              it.mode === 'rest' && abs(it.x - me.x) <= 88 && abs(it.y + 28 - me.y) <= 60));
            const item = !pickup && !threat && !ledge && retreat <= 0 && itemWaypoint(game, me, dir, dist);
            if (pickup) {
              useWait = .38;
              if (random() < ai.pickup * (close ? .6 : 1)) {
                goal = me.x;
                return { interact: true };
              }
            } else if (item && random() < ai.pickup) {
              goal = item.x;
              move(sign(goal - me.x));
              return input;
            } else if (strike && dist <= 92 && abs(dy) < 55 && (foe.grounded || foe.vy > 0) &&
                !foe.invuln && !(me.grabCd > 0) && (foe.carry ?? -1) < 0 && foe.action !== 'ult' &&
                random() < ai.grab * (foe.dodgeCd > .15 || foe.lock > .13 ? 1.5 : 1)) {
              move(dir);
              input.interact = true;
              goal = me.x;
              useWait = .58;
              swing = .24;
              return input;
            }
          }
          if (strike && !input.up) {
            if (finish) {
              input.ult = true;
            } else if (me.item) {
              // A normal attack would also throw the item. Hold it until
              // there is a plausible line of fire and turn on release.
              if (useWait <= 0 && canToss(me, foe, dir, dist, ai.lead) &&
                  (heldFor > .9 || random() < ai.toss)) {
                move(dir);
                input.interact = true;
                useWait = .36;
                swing = .24;
                goal = me.x;
                return input;
              }
            } else if (me.grounded && !me.combo && dist<140 && abs(dy)<65 &&
                (foe.damage>=74 || foe.lock>.30) && random() < ai.skill*.74){
              windup=clamp((foe.lock||0)-.115,ai.think*.85,.67);
              move(dir);
              input.heavy=true;
              swing=windup+.53;
              return input;
            } else if(!me.grounded && me.vy>=-60 && dy>85 && dy<255 && dist<119 &&
                foe.grounded && me.x>left+85 && me.x<right-85 && random()<ai.skill*.70){
              input.down=input.heavy=true;
              swing=.54;
              return input;
            } else if (me.cd <= 0 && canSpecial(me.char, dist, dy, room)
                && random() < ai.skill &&
                // Save K for a confirmed follow-up some of the time. Otherwise
                // close-range specialists almost never open with a jab.
                !(game.rules >= 5 && close && !me.combo && random() < ai.combo * .48)) {
              input.special = true;
            } else if (close && !me.counterTime) {
              input.attack = true;
              if (!me.grounded && dy > 48) input.down = true;
            }
            if (input.attack || input.special || input.ult) {
              move(dir);
              const combo = input.attack && me.combo !== 2 && random() < ai.combo;
              swing = combo ? .23 : ai.gap * (.9 + .4 * random());
              retreat = !combo && close && random() < .38 ? .17 + random() * .16 : 0;
              goal = retreat > 0 ? me.x - dir * 105 : aim - dir * 54;
              return input;
            }
          }

          // Reposition during cooldowns and give opponents room while invulnerable.
          const kite = foe.invuln > .16 || retreat > 0;
          const offset = me.char.kind === 'projectile' && me.cd <= 0 && dist > 320 ? 238 : 56;
          goal = ledge ? ledge.x : aim - dir * (kite ? 205 : min(offset, dist * .62));
          const rise = me.y - (ledge || foe).y;
          const dxGoal = abs((ledge ? ledge.x : aim) - me.x);
          if (ready && !input.up) {
            if (dy > 102 && me.grounded && me.y < base.y - 10 && dist < 270) {
              input.down = true;
            } else if (rise > 86 && dxGoal < 275 && hop <= 0 && me.jumps < 2 &&
                (me.grounded || (me.vy > -212 && (foe.grounded || dist < 140)))) {
              input.up = true; hop = .21;
            } else if (me.grounded && hop <= 0 && dist > 245 && dist < 525 &&
                !kite && !ledge && random() < .042) {
              input.up = true; hop = .41;
            }
          }
        }
      }
      // Brake early near the main platform's edges. Keep decisions between ticks.
      const wanted = clamp(goal ?? middle, left + 35, right - 35);
      const delta = wanted - me.x - clamp(me.vx * .064, -38, 38);
      if (abs(delta) > 17) move(sign(delta));
      return input;
    };

  };
})();
