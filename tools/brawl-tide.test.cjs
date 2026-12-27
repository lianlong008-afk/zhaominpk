const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['roster','stages','tide','engine','replay'])require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl
const stage=B.stages.find(s=>s.id==='tide'),ground=stage.platforms[0]
const game=(options={})=>B.createGame({stage,roster:[B.roster[0],B.bossLook(1)],itemsEnabled:false,seed:31,...options})

test('Both rim springs warn for two seconds and fire at 6s once per player',()=>{
  const g=game({training:true})
  g.fighters[0].x=ground.x
  g.fighters[1].x=ground.x+ground.w
  for(let i=0;i<359;i++)B.step(g)
  assert.ok(g.fighters.every(f=>f.grounded))
  B.step(g)
  assert.deepEqual(g.events.map(e=>e.type),['tide','tide'])
  assert.ok(g.fighters.every(f=>!f.grounded&&f.vy<0&&f.damage===0&&f.jumps===0))
  for(let i=0;i<479;i++){
    B.step(g)
    assert.ok(!g.events.some(e=>e.type==='tide'))
  }
  B.step(g)
  assert.deepEqual(g.events.map(e=>e.type),['tide','tide'])
})

test('Offstage jumpers can return from below with no jump attempts left',()=>{
  const g=game()
  g.elapsed=6
  for(const f of g.fighters)Object.assign(f,{x:f.index?1457:143,y:938,vy:150,platform:-1,jumps:2,grounded:false})
  B.step(g)
  assert.ok(g.fighters.every(f=>f.vy<0&&f.jumps===2))
  for(let i=0;i<92;i++)B.step(g)
  assert.ok(g.fighters.every(f=>f.grounded&&f.platform===0&&f.stocks===3))
})

test('No spring cancelling a locked move, hit stun, carry or knockout',()=>{
  const g=game(), a=g.fighters[0]
  g.elapsed=6
  const clean={...a,x:ground.x}
  for(const fields of [{lock:.25,action:'ult'},{lock:.3,action:'stomp'},{stun:.4},{carry:1},
    {caughtBy:1},{thrownTime:.1},{respawn:.5},{stocks:0},{x:800},{y:378}]){
    Object.assign(a,clean,fields)
    stage.react(g)
    assert.equal(g.events.length,0)
    assert.equal(a.vy,0)
  }
})

test('Rim launch remains deterministic in a recorded match without touching a shared stage',()=>{
  const original=JSON.stringify(stage)
  const g=game({seconds:9}),writer=B.recordMatch(g,'local')
  let launches=0
  for(let tick=0;!g.over;tick++){
    const inputs=[{left:tick<32},{right:tick<34}]
    writer.add(inputs)
    B.step(g,inputs)
    launches+=g.events.filter(e=>e.type==='tide').length
  }
  assert.equal(launches,2)
  const played=B.playMatch(writer.finish())
  while(!played.game.over)B.step(played.game,played.next())
  assert.deepEqual(played.game.fighters,g.fighters)
  assert.equal(JSON.stringify(stage),original)
})
