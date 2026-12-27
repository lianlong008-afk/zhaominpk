// node --test tools/brawl-boss.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
for (const file of ['roster','stages','engine','ai','lens']) require('../public/up-brawl/' + file + '.js')
const B = globalThis.Brawl
const source = name => fs.readFileSync(path.join(__dirname,'../public/up-brawl/' + name + '.js'),'utf8')
const replay = source('replay')
const tick = 1/60
const versus = (mode='boss', skin=0, options={}) => B.createGame({
  mode, stage:B.stages[0], roster:[B.roster[0],B.bossLook(skin)], seed:0, ...options
})
const db = () => ({
  getItem() { return this.text },
  setItem(key,text) { this.text = text },
})
function reload(localStorage) {
  const Brawl = {...B}
  vm.runInNewContext(replay,{Brawl,localStorage,atob,btoa})
  return Brawl
}

test('challenge locks three stocks and two minutes and limits bonuses to the second fighter', () => {
  const g = versus('boss',3,{stocks:1,seconds:60,roster:[B.bossLook(2),B.bossLook(3)]})
  assert.equal(g.boss,true)
  assert.equal(g.remaining,120)
  assert.deepEqual(g.fighters.map(f => [f.boss,f.stocks,f.energy]),[[false,3,0],[true,3,100]])
  for (const mode of ['solo','local','training']) {
    const ordinary = versus(mode,4,{training:mode==='training',stocks:5,seconds:180})
    assert.equal(ordinary.boss,false)
    assert.equal(ordinary.remaining,180)
    assert.ok(ordinary.fighters.every(f => f.stocks === 5 && !f.boss && !f.energy))
  }
  assert.equal(B.roster.length,8)
  assert.equal(B.allFighters[8],B.boss)
  assert.equal(B.boss.skin,0)
})

test('match configuration resolves all five looks in ordinary, local, training and challenge play', () => {
  // Exercise the actual match factory without scheduling a display frame.
  const noop = () => {}
  const Brawl = {...reload(db()),createFX:noop,createHUD:noop}
  const canvas = {getContext:noop,classList:{remove:noop}}
  vm.runInNewContext(source('match'),{Brawl,performance,matchMedia:()=>({matches:false}),
    document:{getElementById:()=>canvas},requestAnimationFrame:noop,cancelAnimationFrame:noop})
  for (const mode of ['solo','local','training','boss']) for (let skin=0;skin<5;skin++) {
    const picks = mode==='boss' ? [2,1,0,3] : mode==='solo' ? [2,1,8,3] : [8,2]
    const config = {mode,picks,size:picks.length,map:0,skin,stocks:1,seconds:60,difficulty:1}
    const match = Brawl.startMatch({config,options:{drops:false},input:{setActive:noop},audio:{scene:noop}})
    const {game} = match
    assert.equal(game.itemsEnabled,false)
    assert.equal(game.training,mode === 'training')
    assert.equal(game.boss,mode === 'boss')
    assert.equal(game.fighters.length,mode==='solo' ? 4 : 2)
    const zhao = game.fighters.find(f => f.char.id === 'zhao')
    assert.equal(zhao.char.skin,skin)
    assert.equal(zhao.boss,mode === 'boss')
    assert.equal(zhao.index,mode==='boss' ? 1 : picks.indexOf(8))
    match.stop()
  }
})

test('the two palms pulse at .18 and .41, with radius 246 and a 2.9s cooldown', () => {
  const g = versus('local',4,{roster:[B.roster[0],B.bossLook(4),B.roster[1],B.roster[2]]})
  const [victim,zhao,edge,outside] = g.fighters
  zhao.x=800
  victim.x=600
  edge.x=1046
  outside.x=1046.01
  const hits = []
  B.step(g,[{},{special:true}])
  assert.equal(zhao.cd,2.9)
  for (let frame=0;frame<42;frame++) {
    B.step(g)
    for (const e of g.events) if (e.type==='hit' && e.target===0) {
      const time = [.18,.41][hits.length]
      assert.ok(zhao.actionTime>=time && zhao.actionTime<time+tick)
      hits.push(e.damage)
    }
  }
  assert.deepEqual(hits,[6,15])
  assert.equal(victim.damage,21)
  assert.equal(edge.damage,6)
  assert.equal(outside.damage,0)
  B.step(g,[{},{special:true}])
  assert.ok(!g.events.some(e => e.type==='special'))
})

test('three expanding waves hit at the advertised times, pull inward, then launch', () => {
  const g = versus(), [target,zhao] = g.fighters
  const move = zhao.char.finisher
  assert.deepEqual(move.radii,[345,430,505])
  assert.equal(move.pull,355)
  for (const [i,r] of move.radii.entries()) {
    assert.equal(B.inFinisher(move,0,-r,i),true)
    assert.equal(B.inFinisher(move,-r,1,i),false)
  }
  zhao.x=800
  target.x=455
  B.step(g,[{},{ult:true}])
  assert.equal(zhao.energy,0)
  assert.equal(zhao.lock,1.36)
  const hits = []
  for (let j=0;j<85;j++) {
    B.step(g)
    for (const e of g.events) if (e.type==='hit') {
      const time = [.28,.61,.99][hits.length]
      assert.ok(zhao.actionTime>=time && zhao.actionTime<time+tick)
      if (hits.length<2) assert.equal(target.vx,355)
      else assert.ok(target.vx<0 && target.vy<0)
      hits.push(e.damage)
    }
  }
  assert.deepEqual(hits,[6,8,24])
  assert.equal(zhao.energy,0)
  assert.equal(zhao.lock,0)
})

test('challenge reduces only launch speed by 25% and grants 35 energy per lost life, capped at 100', () => {
  function hit(mode) {
    const game = versus(mode), [attacker,target] = game.fighters
    attacker.x=720
    target.x=800
    for (let i=0;i<10 && !target.damage;i++) B.step(game,[{attack:true}])
    assert.ok(target.damage > 0)
    return {game,target}
  }
  const plain = hit('solo').target, {game,target} = hit('boss')
  assert.equal(target.damage,plain.damage)
  assert.equal(target.stun,plain.stun)
  assert.equal(target.vx,plain.vx*.75)
  assert.equal(target.vy,plain.vy*.75)
  for (const [energy,expected] of [[10,45],[90,100]]) {
    target.energy=energy
    target.y=1000
    B.step(game)
    assert.ok(target.respawn)
    assert.equal(target.energy,expected)
    B.step(game,[],1.2)
    assert.equal(target.respawn,0)
    assert.equal(target.energy,expected)
    assert.equal(target.damage,0)
  }
  target.y=1000
  B.step(game)
  assert.equal(game.over,true)
  assert.equal(game.winner,0)
})

test('boss AI waits for range, commits on wave two when hurt, and respects invulnerability', () => {
  const choose = (gap,patch={},shield=0) => {
    const g=versus(),[target,me]=g.fighters
    Object.assign(me,{x:1000},patch)
    Object.assign(target,{x:me.x-gap,invuln:shield})
    return B.createBot(1,1,()=>.5)(g,tick)
  }
  assert.ok(choose(320).ult)
  assert.ok(!choose(390).ult)
  assert.ok(choose(390,{damage:100}).ult)
  assert.ok(!choose(485,{damage:100}).ult)
  assert.ok(!choose(200,{damage:100},1.5).ult)
  assert.ok(choose(215,{energy:0}).special)
  assert.ok(!choose(260,{energy:0}).special)
  assert.ok(!choose(215,{energy:0,cd:1}).special)
})

test('ordinary and boss tapes preserve look, bonuses, item sequence and exact final state across reloads', () => {
  for (const mode of ['solo','local','boss']) for (let skin=0;skin<5;skin++) {
    const disk=db(), B1=reload(disk)
    const g=versus(mode,skin,{seed:0xffffffff,seconds:4})
    const writer=B1.recordMatch(g,mode)
    const energy=[]
    // Spend the opening meter, then walk off the edge to exercise every respawn.
    for (let n=0;!g.over && n<7200;n++) {
      const inputs=[{},n===0 ? {ult:true} : {right:true}]
      writer.add(inputs)
      B.step(g,inputs)
      if (g.events.some(e=>e.type==='spawn')) energy.push(g.fighters[1].energy)
    }
    if (mode==='boss') assert.deepEqual(energy,[35,70])
    assert.ok(writer.finish(g)?.tape)
    const B2=reload(disk), card=B2.history()[0]
    assert.equal(card.mode,mode)
    assert.equal(card.players[1].skin,skin)
    const replay=B2.playMatch(card)
    assert.equal(replay.game.fighters[1].char.skin,skin)
    assert.equal(replay.game.fighters[1].energy,mode==='boss'?100:0)
    for (let i=0;i<card.frames;i++) B.step(replay.game,replay.next())
    assert.equal(replay.next(),null)
    assert.deepEqual(structuredClone(replay.game),g)
    assert.equal(B2.totals().played,1)
  }
})

test('corrupt look or incompatible challenge settings cannot replay as another fight', () => {
  const disk=db(), B1=reload(disk)
  const g=versus('local',2,{seconds:1}), writer=B1.recordMatch(g,'local')
  while (!g.over) { writer.add([{},{}]); B.step(g) }
  const card=writer.finish(g)
  assert.ok(B1.playMatch(card))
  assert.equal(B1.playMatch({...card,mode:'boss'}),null)
  for (const skin of [undefined,-1,5,.5,'3',null]) {
    const broken={...card,players:[card.players[0],{...card.players[1],skin}]}
    assert.equal(B1.playMatch(broken),null)
    disk.text=JSON.stringify({history:[broken]})
    const saved=reload(disk).history()[0]
    assert.equal(saved.id,card.id)
    assert.equal(saved.tape,null)
  }
})
