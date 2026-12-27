(() => {
  'use strict';
  const B = globalThis.Brawl ||= {};
  const { abs, min, max, sign } = Math;
  const clamp = (n, a, b) => min(b, max(a, n));
  const approach = (v, goal, amount) => v + clamp(goal - v, -amount, amount);
  const tick = (n, dt) => n <= dt + 1e-8 ? 0 : n - dt;
  const gravity = 1930;
  const bossRules = B.bossRules = Object.freeze({
    stocks: 3, seconds: 120, resist: .25, respawnEnergy: 35
  });
  const buttons = ['up', 'down', 'dodge', 'attack', 'special', 'ult', 'interact', 'heavy'];
  const attackBit = 1 << buttons.indexOf('attack');
  const powerHit = B.powerHit = Object.freeze({
    full: .65, auto: .95, active: .10, end: .19, duration: .50,
    dive: .10, radius: 155, recovery: .35
  });
  // Each move has a wind-up, active frames and recovery. Times are in seconds.
  const moves = {
    tim:    { cd: 2.7, lock: .42, pulses: [.15] },
    bao:    { cd: 3.0, lock: .91, dive: .13, rise: -290, radius: 164, damage: 19 },
    lin:    { cd: 2.5, lock: .44, duration: .26, speed: 1050, damage: 14 },
    he:     { cd: 2.8, lock: .51, pulses: [.18], radius: 201, damage: 16 },
    tomato: { cd: 3.2, lock: .57, pulses: [.1, .25, .4] },
    luo:    { cd: 3.4, lock: 1.05, dive: .26, rise: -610, radius: 197, damage: 22 },
    tiger:  { cd: 2.8, lock: .52, duration: .24, speed: 995, damage: 16 },
    bunny:  { cd: 3.1, lock: .64, pulses: [.13, .36], radius: 225, damage: 13 },
    zhao:   { cd: 2.9, lock: .69, pulses: [.18, .41], radius: 246, damage: 15 }
  };
  const defaultMoves = { projectile: 'tim', slam: 'bao', dash: 'lin', burst: 'he' };
  const moveOf = f => moves[f.char.id] || moves[defaultMoves[f.char.kind]];

  function event(g, f, type, details) {
    g.events.push({ type, index: f.index, x: f.x, y: f.y, dir: f.face, ...details });
  }

  function spawn(g, f, first) {
    const base = g.stage.platforms[0];
    const slots = g.fighters.length === 2 ? [.27, .73] : g.fighters.length === 3 ? [.2, .8, .5] : [.14, .86, .38, .62];
    const slot = slots[f.index];
    Object.assign(f, {
      x: base.x + base.w * (first ? slot : .5 + (slot - .5) * .5),
      y: base.y - (first ? 0 : 115), vx: 0, vy: 0, face: slot > .5 ? -1 : 1,
      grounded: first, platform: first ? 0 : -1, jumps: 0, coyote: 0,
      damage: 0, stun: 0, invuln: first ? 0 : 1.7, respawn: 0, cd: 0, dodgeCd: 0,
      combo: 0, comboTime: 0, chain: 0, lastHit: -Infinity, lastBy: -1,
      action: first ? 'idle' : 'fall', actionTime: 0, lock: 0,
      pulse: 0, mask: 0, angle: 0, charge: 0, queue: {},
      link: null, branch: null, stride: 0, footwork:null,
      canEvade:false, counterTime:0, counterTarget:-1, counter:null,
      item: null, carry: -1, caughtBy: -1, grabCd: 0, chill: 0, queuedThrow:null,
      thrownBy: -1, thrownTime: 0, throwMask: 0
    });
    if (!first) event(g, f, 'spawn');
  }

  B.createGame = function ({ stage, roster, mode, stocks = 3, seconds = 120, training = false,
    seed = Math.floor(Math.random()*4294967296), itemsEnabled = true, pivot = true, rules = 6 }) {
    // Only the opponent in the challenge has bonuses, even in a mirror match.
    const boss = mode === 'boss' && !training && roster.length === 2 && roster[1].id === 'zhao';
    if (boss) {
      stocks = bossRules.stocks;
      seconds = bossRules.seconds;
    }
    const fighters = roster.map((char, index) => ({
      index, char, stocks, kos: 0, hits: 0, dealt: 0, boss: boss && index === 1,
      energy: boss && index === 1 ? 100 : 0, held: 0, outAt: Infinity
    }));
    const game = {
      stage, fighters, training, boss, pivot, remaining: seconds, elapsed: 0, over: false, winner: -1,
      // Earlier tapes use the original jab timings even in a newer build.
      rules: rules >= 6 && B.evasion ? 6 : rules >= 5 && B.chains ? 5 : 4,
      events: [], shots: [], ranking: fighters.map(f => f.index),
      seed: seed >>> 0, rng: seed >>> 0, itemsEnabled: !!itemsEnabled, items: [],
      nextDrop: training ? 3.5 : 1.65, lastItem: null, dropCount: 0
    };
    for (const f of fighters) spawn(game, f, true);
    return game;
  };

  function cancelCounter(f) {
    f.canEvade = false;
    f.counterTime = 0;
    f.counterTarget = -1;
  }

  function action(f, name, duration) {
    if(name!=='carry') f.queuedThrow=null;
    // Permit a short, stationary reaction window after the jab recovers.
    // Movement, any other action and taking a hit all break the link.
    if (name !== 'idle' || f.action !== 'attack' || !f.link?.hits) f.link = null;
    f.branch = null;
    f.stride = 0;
    if (f.counter || (name !== 'idle' && name !== 'run' && name !== 'jump' && name !== 'fall'))
      cancelCounter(f);
    f.counter = null;
    f.footwork = (name==='idle'||name==='jump') && f.action==='run' ? {from:'run', t:f.actionTime} : null;
    f.action = name;
    f.actionTime = 0;
    f.lock = duration;
    f.mask = f.pulse = f.angle = f.charge = 0;
  }

  function lift(f, speed) {
    f.platform = -1;
    f.grounded = false;
    f.coyote = 0;
    f.vy = speed;
  }

  // A small input buffer permits taps slightly before a landing or a move's end.
  function readInput(f, input, dt) {
    let held = 0;
    for (let i = 0; i < buttons.length; ++i) {
      const key = buttons[i], bit = 1 << i;
      if (input[key]) held |= bit;
      f.queue[key] = (held & bit) && !(f.held & bit) ? .105 : tick(f.queue[key] || 0, dt);
    }
    f.held = held;
  }

  // A private random stream makes supply locations independent of effects,
  // hardware and bot decisions. The start seed, not this cursor, is recorded.
  function random(g) {
    g.rng = (Math.imul(g.rng,1664525)+1013904223) >>> 0;
    return g.rng / 4294967296;
  }

  const types = B.itemTypes = {
    glove:  { name:'重拳手套', tint:'#ff3e51', speed:890,  damage:17, gravity:680,  vy:-140, size:57, desc:'直线重击，把对手横向打出场外。' },
    ball:   { name:'弹力篮球', tint:'#ff922e', speed:745,  damage:13, gravity:1650, vy:100,  size:52, desc:'在平台上弹跳三次，命中后向上挑飞。' },
    soda:   { name:'冰镇汽水', tint:'#46eaff', speed:795,  damage:10, gravity:850,  vy:-170, size:53, desc:'冷气让对手的移动速度降低约一半，持续 2.25 秒。' },
    bomb:   { name:'弹幕炸弹', tint:'#ffce2b', speed:655,  damage:21, gravity:1220, vy:-275, size:61, desc:'碰到人或地面时爆炸，可同时打中多个对手。' },
    disc:   { name:'回旋唱片', tint:'#de76ff', speed:830,  damage:9,  gravity:0,    vy:0,    size:55, desc:'穿过对手后飞回，去程与回程都能命中。' },
    rocket: { name:'加速火箭', tint:'#4affc2', speed:1060, damage:15, gravity:0,    vy:0,    size:67, desc:'向前加速，自动修正高度追击对手。' }
  };
  const ids = Object.keys(types);
  const active = f => f && f.stocks>0 && !f.respawn;
  const throws = {
    // Damage, horizontal launch, vertical launch. Up/down override the arc.
    tim:[14,1.17,.85], bao:[18,1.12,1.12], lin:[14,.94,1.34], he:[15,1.08,1.06],
    tomato:[14,1.24,.78], luo:[17,1.03,1.22], tiger:[16,1.18,.98], bunny:[14,.87,1.42],
    zhao:[15,1.08,1.06]
  };

  function spawnItem(g,id,x,deck,instant=false) {
    const y = g.stage.platforms[deck].y-28;
    const it = {id,x,y:instant?y:y-380,mode:instant?'rest':'fall',deck,
      owner:-1,vx:0,vy:80,age:0,life:14,spin:0};
    g.items.push(it);
    g.lastItem = id;
    g.dropCount++;
    if(!instant) event(g,g.fighters[0],'dropItem',{item:id,x,y});
    return it;
  }

  function supply(g) {
    const platforms=g.stage.platforms;
    const deck=platforms.length<2 || g.dropCount===0 || random(g)<.72 ? 0 : 1+Math.floor(random(g)*(platforms.length-1));
    const p=platforms[deck];
    const candidates=ids.filter(k=>k!==g.lastItem);
    const id=candidates[Math.floor(random(g)*candidates.length)];
    let x;
    for(let i=0;i<8;i++){
      x = p.x+70+random(g)*(p.w-140);
      if (g.items.every(a=>a.mode==='fly' || Math.abs(a.x-x)>145 || a.deck!==deck)) break;
    }
    spawnItem(g,id,x,deck);
    g.nextDrop=5.25+random(g)*2.8;
  }

  B.nearItem = (g,f) => {
    let best, radius=88;
    for(const it of g.items){
      if(it.mode!=='rest' || abs(it.y+28-f.y)>60) continue;
      const dx=abs(it.x-f.x);
      if(dx<=radius) { best=it; radius=dx; }
    }
    return best;
  };

  B.grabTarget = (g,f) => {
    let best, dist=Infinity;
    for(const t of g.fighters){
      if(t===f || !active(t) || t.invuln || t.caughtBy>=0 || t.carry>=0 || t.action==='ult') continue;
      const dx=(t.x-f.x)*f.face,dy=abs(t.y-f.y);
      if(dx < -18 || dx>92 || dy>76) continue;
      const score=abs(dx)+dy*.7;
      if(score<dist){best=t;dist=score;}
    }
    return best;
  };

  // Use an actual drop at the player's feet so training exercises the ordinary
  // pickup, wind-up and release path. Training never creates a replay.
  B.trainingDrop=(g,id)=>{
    const f=g.fighters[0];
    if(!g.training || !active(f) || !f.grounded || !ids.includes(id) || f.carry>=0 || f.caughtBy>=0 || f.action==='toss') return false;
    const deck=g.stage.platforms[f.platform];
    g.items=g.items.filter(it=>it.mode==='fly' || (it.deck!==f.platform || abs(it.x-f.x)>112));
    // If the player reopened the practice box immediately after releasing
    // the dummy, the previous throw's recovery must not swallow the pickup.
    if(f.action==='throw') action(f,'idle',0);
    f.item=null;
    spawnItem(g,id,clamp(f.x+51*f.face,deck.x+25,deck.x+deck.w-25),f.platform,true);
    g.nextDrop=8;
    return true;
  };
  B.trainingDuel=g=>{
    if(!g.training) return;
    g.shots.length=g.items.length=0;
    g.nextDrop=8;
    for(const f of g.fighters){
      spawn(g,f,true);
      f.held=0;
      f.x=800+(f.index?36:-36);
    }
  };
  function fumble(g,f){
    const deck=g.stage.platforms.findIndex(p=>p.y>=f.y-25 && f.x>=p.x && f.x<=p.x+p.w);
    if(deck>=0 && g.items.length<5){
      const it=spawnItem(g,f.item,f.x,deck,true);
      it.mode='fall';
      it.y=f.y-95;
      it.vy=-220;
      it.vx=-105*f.face;
      it.life=8;
    }
    f.item=null;
  }
  function launch(g,f){
    const id=f.item, info=types[id];
    const angle=f.angle;
    const item={id,mode:'fly',age:0,life:2.5,owner:f.index,face:f.face,spin:0,mask:0,bounces:0,
      x:f.x+42*f.face,y:f.y-97,vx:f.face*info.speed*(angle ? .77 : 1),
      vy:info.vy+(angle>0?515:angle<0?-490:0)};
    f.item=null;
    g.items.push(item);
    event(g,f,'toss',{item:id,x:item.x,y:item.y});
  }
  function impact(g,it,x,y){
    event(g,g.fighters[it.owner],'itemHit',{x,y,item:it.id,dir:sign(it.vx)});
  }
  function explode(g,it,pending){
    const owner=g.fighters[it.owner];
    impact(g,it,it.x,it.y);
    for(const f of g.fighters){
      if(Math.hypot(f.x-it.x,f.y-78-it.y)<=165)
        contact(pending,owner,f,types.bomb.damage,'bomb',sign(f.x-it.x)||it.face);
    }
    it.life=0;
  }
  function fly(g,it,pending,dt){
    const a=g.fighters[it.owner], m=types[it.id], disc=it.id==='disc';
    const lastY=it.y;
    if(disc && (it.age>=.58 || it.x<70 || it.x>1530 || it.y<24)){
      if(!it.returning){it.returning=true;it.mask=0;}
      const dx=a.x-it.x,dy=a.y-90-it.y,d=Math.hypot(dx,dy);
      if(!active(a) || d<39){it.life=0;return;}
      it.vx=dx/d*946;
      it.vy=dy/d*946;
    }else if(it.id==='rocket'){
      let best=900,aim=null;
      for(const t of g.fighters){
        const dx=(t.x-it.x)*it.face;
        if(t!==a && active(t) && dx>0 && dx<best && abs(t.y-83-it.y)<245) {
          aim=t;best=dx;
        }
      }
      it.vx=it.face*min(1650,abs(it.vx)+930*dt);
      if(aim)it.vy=approach(it.vy,clamp((aim.y-83-it.y)*5,-540,540),2800*dt);
    }
    it.x+=it.vx*dt;
    it.y+=(it.vy+m.gravity*dt/2)*dt;
    it.vy+=m.gravity*dt;
    it.spin+=dt*it.face*(disc?13:it.id==='glove'?1.5:9);
    for(const target of g.fighters){
      if(target===a || !active(target) || target.invuln || (it.mask & (1<<target.index))) continue;
      if(abs(it.x-target.x)>53 || abs(target.y-83-it.y)>84) continue;
      if(it.id==='bomb'){explode(g,it,pending);return;}
      contact(pending,a,target,m.damage,it.id,sign(it.vx));
      impact(g,it,it.x,it.y);
      it.mask|=1<<target.index;
      if(!disc){it.life=0;return;}
    }
    if(!disc && it.vy>0){
      let floor=Infinity;
      for(const p of g.stage.platforms){
        if(it.x<p.x || it.x>p.x+p.w || lastY+21>p.y || it.y+21<p.y) continue;
        floor=min(floor,p.y);
      }
      if(isFinite(floor)){
        it.y=floor-21;
        if(it.id==='bomb'){explode(g,it,pending);return;}
        impact(g,it,it.x,it.y);
        if(it.id==='ball' && it.bounces<3){
          it.vy= -max(385,620-105*it.bounces++);
          it.vx*=.91;
        }else it.life=0;
      }
    }
    if(it.x< -70||it.x>1670||it.y>970||it.y< -180) it.life=0;
  }
  function updateItems(g,pending,dt){
    if(g.itemsEnabled && (g.nextDrop-=dt)<=0){
      if(g.items.filter(it=>it.mode==='fall'||it.mode==='rest').length<3) supply(g);
      else g.nextDrop=.65;
    }
    for(const it of g.items){
      it.age+=dt;
      it.life-=dt;
      if(it.mode==='fly') fly(g,it,pending,dt);
      if(it.mode==='fall'){
        const deck=g.stage.platforms[it.deck];
        it.x=clamp(it.x+dt*it.vx,deck.x+20,deck.x+deck.w-20);
        it.y+=it.vy*dt;
        it.vy=min(670,it.vy+1250*dt);
        if(it.y>=deck.y-28){
          it.y=deck.y-28;
          it.age=it.vx=it.vy=0;
          it.mode='rest';
        }
      }
    }
    g.items=g.items.filter(it=>it.mode!=='taken'&&it.life>0);
  }

  // Pairing is bidirectional. Break the link on interruption, ring-out or
  // escape before applying a launch, even when two hits share one tick.
  function release(g,f,protect){
    if(!f || f.carry<0) return;
    const t=g.fighters[f.carry];
    f.carry=-1;
    f.grabCd=.62;
    if(f.action==='carry') action(f,'idle',.14);
    if(!t || t.caughtBy!==f.index) return;
    t.caughtBy=-1;
    t.queue={};
    action(t,'fall',0);
    lift(t,-128);
    t.vx=138*f.face;
    if(protect) t.invuln=.29;
  }
  function catchFighter(g,f,t){
    if(t.item) fumble(g,t);
    t.thrownTime=t.invuln=t.stun=t.combo=t.comboTime=0;
    t.thrownBy=-1;
    t.queue={};
    f.carry=t.index;
    t.caughtBy=f.index;
    t.face=-f.face;
    action(f,'carry',1.7);
    action(t,'caught',2);
    f.vx*=.25;
    t.vx=t.vy=0;
    t.grounded=false;t.platform=-1;
    t.jumps=min(t.jumps,1);
    event(g,f,'catch',{x:t.x,y:t.y-88,target:t.index});
  }
  function grapple(g,pending){
    const grabs=[];
    for(const f of g.fighters){
      if(!active(f) || f.caughtBy>=0)continue;
      if(f.thrownTime && f.thrownBy>=0){
        const owner=g.fighters[f.thrownBy];
        for(const foe of g.fighters){
          if(!active(foe) || foe.invuln || f.throwMask&(1<<foe.index))continue;
          if(abs(foe.x-f.x)<79 && abs(foe.y-f.y)<108){
            contact(pending,owner,foe,9,'bump',sign(f.vx));
            f.throwMask|=1<<foe.index;
          }
        }
      }
      if(f.action==='toss' && f.item && f.actionTime>=.105)launch(g,f);
      if(f.action==='grab' && !f.pulse && f.actionTime>=.085){
        f.pulse=1;
        const t=B.grabTarget(g,f);
        if(t) grabs.push({f,t,d:Math.hypot(t.x-f.x,t.y-f.y)});
      }
    }
    // Resolve mutual grabs as a clash, not a win for the lower player index.
    for(const {f,t} of grabs){
      if(f.action!=='grab' || !grabs.some(b=>b.f===t && b.t===f))continue;
      for(const who of [f,t]){
        action(who,'escape',.23);
        who.vx=-who.face*350;
        lift(who,-230);
        who.invuln=.24;
      }
      event(g,f,'escape',{target:t.index,clash:true,x:(f.x+t.x)/2,y:f.y-92});
    }
    for(const {f,t} of grabs.sort((a,b)=>a.d-b.d)){
      if(f.action==='grab' && t.carry<0 && t.caughtBy<0 && !t.invuln)catchFighter(g,f,t);
    }
    for(const f of g.fighters){
      if(f.carry<0) continue;
      const t=g.fighters[f.carry];
      if(!active(f) || !active(t)){release(g,f,true);continue;}
      if(f.action==='carry' && t.actionTime>=.38 && t.queue.dodge && !t.dodgeCd){
        release(g,f,true);
        action(t,'escape',.23);
        t.vx=f.face*310;
        t.vy=-410;
        t.dodgeCd=.85;
        f.vx=-170*f.face;
        event(g,t,'escape',{target:f.index,x:t.x,y:t.y-74});
        continue;
      }
      const h=clamp(t.actionTime/.23,0,1);
      const liftUp=h*h*(3-2*h);
      const shove=f.action==='throw'?clamp(f.actionTime/.12,0,1):0;
      t.face=-f.face;
      t.x=f.x+f.face*(60-42*liftUp+56*shove);
      t.y=f.y-18-117*liftUp+64*shove;
      if(shove===1){
        const angle=f.angle;
        const style=angle<0?'loft':angle>0?'smash':'fling';
        release(g,f,false);
        const dmg=throws[f.char.id]?.[0]??15;
        contact(pending,f,t,angle>0?dmg+3:dmg,style,f.face);
        event(g,f,'throw',{x:t.x,y:t.y-72,target:t.index,style});
      }
    }
  }

  function swing(g, f, angle, charge) {
    action(f, 'heavy', powerHit.duration);
    f.charge = charge;
    f.angle = angle;
    event(g, f, 'heavy', { angle, charge });
  }

  function jab(g, f, input) {
    const first = f.link;
    f.queue.attack = f.invuln = 0;
    f.combo = f.combo % 3 + 1;
    f.comboTime = .65;
    action(f, 'attack', f.combo === 3 ? .45 : .28);
    if (!f.grounded) f.angle = input.down ? 1 : input.up ? -1 : 0;
    if (g.rules >= 5 && B.chains && f.combo < 3 && !f.angle) {
      f.link = {hits:0, first:first?.hits || 0, gap:Infinity, grace:0};
      // Step into the second jab, stopping short of the nearest opponent.
      if (first?.hits) f.stride = clamp(first.gap - 55, 0, 36);
    }
    event(g, f, 'attack', { combo: f.combo });
  }

  function followUp(g, f, input) {
    const q = f.queue;
    if (!f.link.hits || (f.action === 'attack' && f.actionTime + 1e-8 < .1) || q.interact ||
        (q.dodge && !f.dodgeCd) || (q.ult && f.energy >= 100)) return;
    const routes = B.chains.list(f.char);
    const trigger = q.special && !f.cd ? 'special' : q.heavy ? 'heavy' : null;
    // An explicit second tap cancels earlier than a held J. If K arrived
    // after this tap but before contact, keep it through the second windup.
    if (q.attack && f.combo === 1 && (!trigger || q.attack < q[trigger])) {
      jab(g, f, input);
      if (trigger) q[trigger] = .15;
      return;
    }
    if (!trigger || !routes.length) return;
    const depth = B.chains.ready(f);
    const move = routes[trigger === 'heavy' ? 2 : depth - 1];
    // The first jab is still pushing the target away. Leave room for the
    // shoulder and glove on a dash and for the rising knee on an uppercut.
    const distance = clamp(f.link.gap - (move.hop ? 55 : 66), 0, move.travel);
    q.attack = q.special = q.heavy = q.up = q.down = 0;
    f.invuln = f.combo = f.comboTime = 0;
    if (trigger === 'special') f.cd = f.char.cooldown || moveOf(f).cd;
    action(f, 'chain', move.duration);
    f.branch = move;
    f.stride = distance;
    event(g, f, 'chain', {branch:move.id, name:move.name, depth});
  }

  function command(g, f, input, dir) {
    const q = f.queue;
    if (dir) f.face = dir;
    if (q.dodge && !f.dodgeCd) {
      q.dodge = 0;
      action(f, 'dodge', .2);
      // Spawn protection, post-combo protection and held items must not
      // grant a free counter. An ordinary dodge still works in each case.
      f.canEvade = g.rules >= 6 && !f.invuln && !f.item && !f.stun && !!B.evasion.move(f.char);
      f.dodgeCd = .85;
      f.invuln = max(f.invuln, .2);
      if (!f.grounded) f.vy = min(-300, f.vy);
      event(g, f, 'dodge');
      return;
    }
    if ((q.interact || (f.item && q.attack)) && !(q.ult && f.energy>=100)) {
      q.interact = 0;
      if (f.item) {
        q.attack = q.up = q.down = f.invuln = 0;
        action(f, 'toss', .34);
        f.angle = input.down ? 1 : input.up ? -1 : 0;
        return;
      }
      const it = B.nearItem(g,f);
      if (it) {
        q.attack = q.up = q.down = 0;
        it.mode = 'taken';
        f.item = it.id;
        action(f, 'pickup', .21);
        event(g, f, 'pickup', {item:it.id,x:it.x,y:it.y});
        return;
      }
      if (!f.grabCd) {
        q.attack = q.up = q.down = f.invuln = 0;
        action(f, 'grab', .3);
        f.grabCd = .55;
        event(g, f, 'grab');
        return;
      }
    }
    // A chord with Up must be resolved before jump or platform drop.
    if (q.heavy && !(q.ult && f.energy >= 100) && !(q.special && !f.cd)) {
      q.heavy = q.up = q.down = q.attack = f.invuln = f.combo = f.comboTime = 0;
      const angle = input.up ? -1 : 0;
      if (f.grounded) {
        f.vx = f.vy = 0;
        action(f, 'charge', powerHit.auto);
        f.angle = angle;
        event(g, f, 'charge', { angle, charge: 0 });
      } else if (input.down) {
        // Commit to the landing. Starting beyond the deck is a real risk.
        action(f, 'stomp', 1.15);
        f.angle = 1;
        f.vx *= .33;
        event(g, f, 'stomp');
      } else swing(g, f, angle, 0);
      return;
    }
    if (q.up && f.jumps < 2) {
      q.up = 0;
      const first = f.grounded || f.coyote;
      lift(f, first ? -875 : -850 - ((f.char.recovery || 3) - 3) * 8);
      f.jumps++;
      action(f, 'jump', 0);
      event(g, f, 'jump');
    } else if (q.down && f.platform > 0 && !input.attack && !input.special) {
      q.down = 0;
      lift(f, 260);
      f.y += 2;
    }
    if (q.ult && f.energy >= 100) {
      const move = f.char.finisher;
      q.ult = 0;
      f.energy = 0;
      f.vx = 0;
      // Protected through the last impact, with a punishable recovery.
      f.invuln = move.times[2] + .045;
      action(f, 'ult', move.duration);
      event(g, f, 'ult');
    } else if (q.special && !f.cd) {
      const m = moveOf(f);
      q.special = f.invuln = 0;
      f.cd = f.char.cooldown || m.cd;
      action(f, 'special', m.lock);
      if (m.dive) {
        lift(f, m.rise);
        f.invuln = m.dive + .065;
      } else if (m.radius) f.invuln = .19;
      event(g, f, 'special');
    } else if (!f.counterTime && (q.attack || input.attack)) jab(g, f, input);
  }

  function respond(g, f, fresh, dt) {
    const foe = g.fighters[f.counterTarget];
    if (!active(foe) || f.stun || f.item || f.carry >= 0 || f.caughtBy >= 0) {
      cancelCounter(f);
      return;
    }
    if (!fresh || (f.lock && f.action !== 'dodge')) {
      f.counterTime = tick(f.counterTime,dt);
      if (!f.counterTime) cancelCounter(f);
      return;
    }
    // Aim once. A moving rival can still escape the finite hitbox. When a
    // roll crossed right through them, take a half step back to make space.
    const m = B.evasion.move(f.char), dx = foe.x - f.x;
    action(f,'counter',m.duration);
    f.face = sign(dx) || -foe.face;
    f.stride = clamp(abs(dx) - 78,-60,m.travel);
    f.counter = m;
    f.counterTarget = foe.index;
    f.combo = f.comboTime = 0;
    f.queue = {};
    event(g,f,'counter',{target:foe.index,name:m.name});
  }

  function advance(g, f, input, dt) {
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const fresh = input.attack && !(f.held & attackBit);
    readInput(f, input, dt);
    f.actionTime += dt;
    for (const key of ['cd', 'dodgeCd', 'invuln', 'lock', 'stun', 'coyote', 'comboTime','grabCd','chill','thrownTime'])
      f[key] = tick(f[key], dt);
    if (!f.comboTime) f.combo = 0;
    if (!f.thrownTime) f.thrownBy = -1;
    if (f.canEvade && f.actionTime + 1e-8 >= B.evasion.perfect) f.canEvade = false;
    if (f.counterTime) respond(g,f,fresh,dt);
    if (f.caughtBy >= 0) return;
    // A quick second tap can arrive before the hands have closed. Remember the
    // direction with that tap. A missed grab or an interruption cancels it.
    if ((f.action==='pickup' || f.action==='grab') && (f.queue.interact || f.queue.attack)) {
      f.queuedThrow={dir,up:!!input.up,down:!!input.down};
      f.queue.interact=f.queue.attack=f.queue.up=f.queue.down=0;
    }
    if (f.queuedThrow && (f.action==='carry' || (f.action==='pickup' && !f.lock))) {
      dir=f.queuedThrow.dir || dir;
      input=f.queuedThrow;
      f.queuedThrow=null;
      f.queue.interact=.02;
    }
    if (f.link?.hits) {
      f.link.grace = tick(f.link.grace, dt);
      if (!f.link.grace || (f.action === 'idle' && (dir || f.queue.up))) f.link = null;
      else followUp(g, f, input);
    }
    if (f.action === 'charge') {
      f.charge = min(1, f.actionTime / powerHit.full);
      // Lock the facing, allow an upward aim until release. Charge never
      // grants armour and a held button cannot loop into another swing.
      if (input.up) f.angle = -1;
      if (!input.heavy || !f.lock) swing(g, f, f.angle, f.charge);
    } else if (f.carry >= 0) {
      if (f.action === 'carry') {
        if (dir) f.face = dir;
        if (f.actionTime >= 1.55 || f.queue.interact || f.queue.attack) {
          f.queue.interact = f.queue.attack = f.queue.up = f.queue.down = 0;
          action(f, 'throw', .42);
          f.angle = input.down ? 1 : input.up ? -1 : 0;
        }
      }
    } else if (!f.lock) command(g, f, input, dir);

    const m = f.lock && f.action === 'special' ? moveOf(f) : null;
    if (f.stun) {
      f.vx *= 1 - .56 * dt;
    } else if (f.counter && f.lock) {
      f.vx = f.actionTime + 1e-8 < f.counter.wind ? f.stride * f.face / f.counter.wind : 0;
    } else if (f.branch && f.lock) {
      const m = f.branch;
      f.vx = f.actionTime + 1e-8 < m.wind ? f.stride * f.face / m.wind : 0;
      if (m.hop && !f.pulse && f.actionTime + 1e-8 >= m.wind - 2 / 60) {
        if (f.grounded) lift(f, -m.hop);
        f.pulse = 1;
      }
    } else if (f.link && f.stride) {
      if (f.actionTime + 1e-8 >= 4 / 60) f.stride = 0;
      f.vx = f.stride * f.face * 15;
    } else if (f.lock && f.action === 'dodge') {
      f.vx = 700 * f.face;
    } else if (f.action === 'stomp' && !f.pulse && f.lock) {
      f.vy = f.actionTime + 1e-8 < powerHit.dive ? -80 : 1370;
      f.vx *= .85;
    } else if (m?.speed && f.actionTime < m.duration) {
      f.vx = m.speed * f.face;
      if (f.char.id === 'tiger' && f.actionTime >= .12 && !f.pulse) {
        lift(f, -508);
        f.pulse++;
      } else if (f.char.id !== 'tiger' && !f.grounded) f.vy = 0;
    } else {
      if (m?.speed) f.vx *= .42;
      const speed = (435 + 25 * ((f.char.speed || 3) - 3)) * (f.chill ? .48 : 1);
      const control = f.action==='carry' ? .45 : !f.lock ? 1 : f.action === 'attack' ? .61 : m?.dive ? .36 : 0;
      const acceleration = f.grounded || m?.speed ? 4650 : 2450;
      if (g.pivot && input.down && dir && f.grounded && !f.lock) f.vx = 0;
      else f.vx = approach(f.vx, dir * speed * control, acceleration * dt);
      if (m?.dive && !f.pulse && f.actionTime >= m.dive) f.vy = 1250;
      if (!f.lock && input.down && f.vy >= 0) f.vy = max(f.vy, 930);
    }

    f.x += f.vx * dt;
    const platforms = g.stage.platforms;
    const above = p => f.x >= p.x - 14 && f.x <= p.x + p.w + 14;
    if (f.grounded && !above(platforms[f.platform])) {
      lift(f, 0);
      f.coyote = .095;
    }
    let landed = 0;
    if (!f.grounded) {
      const oldY = f.y;
      f.y += (f.vy + gravity * dt / 2) * dt;
      f.vy = min(1400, f.vy + gravity * dt);
      // One-way platforms. Catch the highest surface crossed even on a fast dive.
      for (let i = 0; i < platforms.length; ++i) {
        const p = platforms[i];
        if (oldY <= p.y && f.y >= p.y && above(p)) {
          f.y = p.y;
          f.grounded = true;
          f.platform = i;
          landed = max(landed,f.vy);
          f.vy = f.jumps = 0;
        }
      }
    }
    if (!f.lock && f.carry < 0) {
      const next = f.grounded ? abs(f.vx) > 15 ? 'run' : 'idle' : f.vy < 0 ? 'jump' : 'fall';
      if (next !== f.action) action(f, next, 0);
      if (landed && (next === 'run' || next === 'idle')) f.footwork = {from:'fall',speed:landed};
    }
  }

  // Collect contact candidates first. Simultaneous punches trade independently of
  // array order, and a dogpile cannot apply several launch impulses in one tick.
  function contact(pending, f, target, damage, style, dir, phase, source) {
    if (target.invuln || f === target || !target.stocks || target.respawn) return;
    if (damage <= (pending[target.index]?.damage || 0)) return;
    pending[target.index] = { f, target, damage, style, dir: dir || sign(target.x - f.x) || f.face, phase, source };
  }

  // Called only after a live melee hitbox overlaps the defender. An early
  // dodge crossing empty space cannot trigger this on proximity alone.
  function evaded(g, f, t, style) {
    if (!t.invuln) return false;
    if (t.canEvade && t.action === 'dodge' && active(t) && f !== t && !t.stun &&
        t.caughtBy < 0 && t.carry < 0 && !t.item && t.actionTime + 1e-8 < B.evasion.perfect) {
      t.canEvade = false;
      t.counterTarget = f.index;
      t.counterTime = B.evasion.window;
      t.queue.attack = 0;
      f.mask |= 1 << t.index;
      event(g,t,'perfect',{target:f.index,style});
    }
    return true;
  }

  function radial(g, f, pending, radius, damage, style, melee=false) {
    for (const t of g.fighters) {
      if ((t.x - f.x) ** 2 + (t.y - f.y) ** 2 > radius ** 2) continue;
      if (melee && evaded(g,f,t,style)) continue;
      contact(pending, f, t, damage, style);
    }
  }

  function strike(g, f, pending) {
    const t = f.actionTime, id = f.char.id;
    if (f.counter) {
      const m = f.counter, target = g.fighters[f.counterTarget];
      if (t + 1e-8 < m.wind || t + 1e-8 >= m.wind + m.active || !active(target) || f.mask) return;
      const dx = (target.x - f.x) * f.face, dy = target.y - f.y;
      if (dx < -18 || dx > m.reach || dy < -117 || dy > 90 || evaded(g,f,target,'counter')) return;
      f.mask = 1 << target.index;
      contact(pending,f,target,m.damage,'counter',f.face,undefined,m);
      return;
    }
    if (f.branch) {
      const m = f.branch;
      if (t + 1e-8 < m.wind || t + 1e-8 >= m.wind + m.active) return;
      for (const target of g.fighters) {
        if (target === f || f.mask & (1 << target.index)) continue;
        const dx = (target.x - f.x) * f.face, dy = target.y - f.y;
        if (dx < -m.back || dx > m.reach || dy < -m.up || dy > m.down || evaded(g,f,target,'chain')) continue;
        f.mask |= 1 << target.index;
        const dir = dx < -30 ? -f.face : f.face;
        contact(pending, f, target, m.damage, 'chain', dir, undefined, m);
      }
      return;
    }
    if (f.action === 'stomp') {
      if (f.grounded && !f.pulse) {
        f.pulse = 1;
        f.actionTime = f.vx = 0;
        f.lock = powerHit.recovery;
        event(g, f, 'stompLand', { radius: powerHit.radius });
        radial(g, f, pending, powerHit.radius, 14, 'stomp', true);
      }
      return;
    }
    if (f.action === 'heavy') {
      if (t + 1e-8 < powerHit.active || t > powerHit.end) return;
      const up = f.angle < 0;
      const damage = Math.round((up ? 10 : 11) + 11 * f.charge);
      for (const target of g.fighters) {
        if (target === f || f.mask & (1 << target.index)) continue;
        const dx = (target.x - f.x) * f.face, dy = target.y - f.y;
        if (up ? dx < -58 || dx > 99 || dy < -185 || dy > 38
          : dx < -22 || dx > 145 + 17 * f.charge || abs(dy) > 86) continue;
        if (evaded(g,f,target,up ? 'launcher' : 'crush')) continue;
        f.mask |= 1 << target.index;
        contact(pending, f, target, damage, up ? 'launcher' : 'crush', f.face);
      }
      return;
    }
    if (f.action === 'ult') {
      const m = f.char.finisher, phase = f.pulse;
      if (phase >= m.times.length || t + 1e-8 < m.times[phase]) return;
      event(g, f, 'ultPulse', { pulse: ++f.pulse });
      for (const target of g.fighters) {
        const dx = (target.x - f.x) * f.face, dy = target.y - f.y;
        if (!B.inFinisher(m, dx, dy, phase)) continue;
        const dir = m.radii || m.back === m.forward ? sign(dx) * f.face : f.face;
        contact(pending, f, target, m.damage[phase], phase < 2 ? 'setup' : 'ultimate', dir, phase);
      }
      return;
    }
    const m = f.action === 'special' ? moveOf(f) : null;
    if (m?.dive) {
      if (f.grounded && !f.pulse) {
        f.pulse++;
        f.lock = .26;
        radial(g, f, pending, m.radius, m.damage, 'heavy', true);
      }
      return;
    }
    if (m?.pulses) {
      if (t < m.pulses[f.pulse] || f.pulse >= m.pulses.length) return;
      const light = ++f.pulse < m.pulses.length;
      if (m.radius) radial(g, f, pending, m.radius, light ? 6 : m.damage, light ? 'tap' : 'heavy');
      else {
        const volley = id === 'tomato';
        g.shots.push({
          owner: f.index, x: f.x + 40 * f.face, y: f.y - 50,
          vx: f.face * (volley ? 805 : 875), vy: volley ? (f.pulse - 2) * 35 : 0,
          r: volley ? 17 : 28, life: 1, damage: volley ? light ? 5 : 9 : 16, light
        });
      }
      return;
    }
    const dash = !!m?.speed;
    if (dash ? t > m.duration : f.action !== 'attack' || t < .064 || t > .185) return;
    for (const target of g.fighters) {
      if (f.mask & (1 << target.index)) continue;
      const dx = (target.x - f.x) * f.face, dy = target.y - f.y;
      if (dx < -29 || dx > (dash ? 93 : 119) || abs(dy - f.angle * 55) > (dash ? 95 : 82)) continue;
      const damage = dash ? m.damage : [0, 6, 7, 12][f.combo];
      const style = dash ? id === 'tiger' ? 'upper' : 'rush'
        : f.angle > 0 ? 'spike' : f.combo === 3 ? f.angle < 0 ? 'upper' : 'heavy' : 'tap';
      if (evaded(g,f,target,style)) continue;
      f.mask |= 1 << target.index;
      contact(pending, f, target, damage, style, f.face, undefined, f.link);
    }
  }

  function projectiles(g, pending, dt) {
    g.shots = g.shots.filter(s => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      for (const t of g.fighters) {
        if (s.owner === t.index || t.invuln || !t.stocks || t.respawn) continue;
        if (abs(t.x - s.x) <= s.r + 35 && abs(t.y - 50 - s.y) <= s.r + 46) {
          contact(pending, g.fighters[s.owner], t, s.damage, s.light ? 'tap' : 'shot', sign(s.vx));
          return false;
        }
      }
      return s.life > 0 && s.x > -40 && s.x < 1640;
    });
  }

  function hit(g, { f, target: t, damage, style, dir, phase, source }) {
    if (t.carry >= 0) release(g,t,true);
    if (t.caughtBy >= 0) release(g,g.fighters[t.caughtBy],false);
    if (t.item) fumble(g,t);
    t.thrownTime = 0;
    t.thrownBy = -1;
    const strong = style !== 'tap' && style !== 'setup';
    f.hits++;
    f.dealt += damage;
    t.damage = min(999, t.damage + damage);
    if (phase === undefined) f.energy = min(100, f.energy + Math.ceil(damage * .72));
    t.energy = min(100, t.energy + Math.ceil(damage * .31));
    t.chain = g.elapsed - t.lastHit < .58 ? t.chain + 1 : 1;
    t.lastHit = g.elapsed;
    t.lastBy = f.index;
    const power = 1 + ((f.char.power || 3) - 3) * .045;
    const force = min(t.damage, 265) * power * (g.fighters.length > 2 ? .73 : .81);
    const multiplier = style === 'shot' || style === 'rush' ? .88 : 1;
    t.vx = dir * (strong ? (403 + force * 7.6) * multiplier : 117 + force * 1.27);
    let vy = strong ? -(429 + force * 3.8) * multiplier : -(159 + force * .56);
    if (style === 'upper') { t.vx *= .69; vy *= 1.27; }
    if (style === 'tap' && source && f.link === source) {
      source.hits |= 1 << t.index;
      source.grace = .32;
      source.gap = min(source.gap, (t.x - f.x) * f.face);
    }
    if (style === 'chain' || style === 'counter') {
      t.vx *= source.horizontal;
      vy *= source.vertical;
    }
    // Derive impulse from the queued damage, never the attacker's current
    // action, as a simultaneous strike may already have interrupted it.
    if (style === 'crush') {
      t.vx *= .98 + (damage - 11) * .038;
      vy *= .87;
    }
    if (style === 'launcher') {
      t.vx *= .42;
      vy *= 1.38 + (damage - 10) * .045;
    }
    if (style === 'stomp') { t.vx *= .80; vy *= 1.18; }
    if (style === 'spike' && !t.grounded) vy = 490 + force * 4;
    t.stun = strong ? min(.67, .25 + force * .002) : .155;
    if (style === 'setup') {
      const m = f.char.finisher, gap = m.times[phase + 1] - m.times[phase];
      // Stagger until the next pulse. All three still test their own area,
      // so knockback from another combatant can break the sequence.
      t.stun = gap + .035;
      t.vx = 0;
      vy = -100;
      if (m.pull) {
        t.vx = clamp((f.x - t.x) / gap, -m.pull, m.pull);
        vy = clamp((f.y - t.y) / gap, -m.pull, m.pull) - gravity * gap / 2;
      }
    }
    if (style === 'ultimate') {
      const [horizontal, vertical] = f.char.finisher.launch;
      t.vx *= horizontal;
      vy *= vertical;
    }
    if (style === 'fling' || style === 'loft' || style === 'smash') {
      const profile = throws[f.char.id] || throws.tim;
      t.vx *= style==='loft' ? .46 : style==='smash' ? .52 : profile[1];
      vy = style==='loft' ? vy*1.7 : style==='smash' ? 930 : vy*profile[2];
      t.thrownBy = f.index;
      t.thrownTime = .42;
      t.throwMask = (1 << f.index) | (1 << t.index);
      t.stun = max(.36,t.stun);
    }
    if (style === 'soda') {
      t.chill = 2.25;
      t.vx *= .54;
      vy *= .77;
    }
    if (style === 'glove') t.vx *= 1.25;
    if (style === 'ball') { vy *= 1.25; t.vx *= .81; }
    if (style === 'disc') { t.vx *= .61; vy *= .68; }
    // Preserve scripted pull trajectories and all damage and stun values.
    if (t.boss && style !== 'setup') {
      t.vx *= 1 - bossRules.resist;
      vy *= 1 - bossRules.resist;
    }
    lift(t, vy);
    action(t, 'hit', t.stun);
    // Short escape window after a combo. A multi-hit ultimate is one sequence.
    t.invuln = t.chain >= 4 && style !== 'setup' ? t.stun + .145 : .1;
    t.combo = t.comboTime = 0;
    event(g, f, 'hit', { x: t.x, y: t.y - 50, dir, target: t.index, damage, strong, style,
      ...(style === 'chain' && {branch:source.id, name:source.name}),
      ...(style === 'counter' && {name:source.name}) });
  }

  function knockout(g, f) {
    cancelCounter(f);
    for (const fighter of g.fighters)
      if (fighter.counterTime && fighter.counterTarget === f.index) cancelCounter(fighter);
    if (f.carry >= 0) release(g,f,true);
    if (f.caughtBy >= 0) release(g,g.fighters[f.caughtBy],false);
    f.item = null;
    f.chill = f.thrownTime = 0;
    const killer = g.elapsed - f.lastHit <= 7 ? f.lastBy : -1;
    if (killer >= 0) g.fighters[killer].kos++;
    if (!g.training) f.stocks--;
    if (f.boss && f.stocks) f.energy = min(100, f.energy + bossRules.respawnEnergy);
    if (!f.stocks) f.outAt = g.elapsed;
    f.respawn = f.stocks ? g.training ? .55 : 1.15 : 0;
    event(g, f, 'ko', {
      killer, dir: f.x < 800 ? -1 : 1,
      x: clamp(f.x, 50, 1550), y: clamp(f.y, 65, 835)
    });
  }

  function finish(g) {
    // A double final KO on the same frame is a tie. At the time limit, compare
    // remaining lives first, then knockouts, then damage on the current life.
    const compare = (a, b) => b.stocks - a.stocks || (a.stocks
      ? b.kos - a.kos || a.damage - b.damage : b.outAt - a.outAt);
    const ranked = [...g.fighters].sort(compare);
    g.ranking = ranked.map(f => f.index);
    g.over = true;
    g.winner = compare(ranked[0], ranked[1]) ? ranked[0].index : -1;
    event(g, ranked[0], 'end', { index: g.winner });
  }

  function simulate(g, inputs, dt) {
    g.elapsed += dt;
    if (!g.training) g.remaining = tick(g.remaining, dt);
    const pending = [];
    for (const f of g.fighters) {
      if (!f.stocks) continue;
      if (f.respawn) {
        f.respawn = tick(f.respawn, dt);
        if (!f.respawn) spawn(g, f, false);
      } else advance(g, f, inputs[f.index] || {}, dt);
    }
    grapple(g,pending);
    for (const f of g.fighters) {
      if (!f.stocks || f.respawn || f.caughtBy >= 0) continue;
      if (f.x < -40 || f.x > 1640 || f.y < -130 || f.y > 980) knockout(g, f);
      else if (f.lock) strike(g, f, pending);
    }
    updateItems(g,pending,dt);
    projectiles(g, pending, dt);
    for (const h of pending) if (h && !h.target.respawn && h.target.stocks) hit(g, h);
    if (!g.inLesson) g.stage.react?.(g,dt);
    if (!g.training && (!g.remaining || g.fighters.filter(f => f.stocks).length <= 1)) finish(g);
  }

  B.step = function (game, inputs = [], dt = 1 / 60) {
    game.events = [];
    if (!(dt > 0 && Number.isFinite(dt))) return;
    const n = Math.ceil(dt * 60);
    for (let i = 0; i < n && !game.over; ++i) simulate(game, inputs, dt / n);
  };
})();
