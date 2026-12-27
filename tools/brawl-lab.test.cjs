// node --test tools/brawl-lab.test.cjs
const { test }=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['roster','stages','engine','lab','icons'])require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl

function practice(mode='idle'){
  const game=B.createGame({stage:B.stages[0],roster:[B.boss,B.roster[0]],training:true,seed:123,itemsEnabled:false})
  const [player,foe]=game.fighters
  B.trainingDuel(game)
  const lab=B.createLab(game)
  lab.setMode(mode)
  function step(input={}){
    const pair=[input,lab.bot(()=>({left:true}))]
    B.step(game,pair)
    lab.step(pair)
    return pair[1]
  }
  return {game,player,foe,lab,step}
}
for(const [mode,button,dir] of [['counter','attack','left'],['dodge','dodge','right']]){
  test('training '+mode+' reacts only on the first unlocked frame after contact',()=>{
    const {lab,step,foe}=practice(mode)
    for(let i=0;i<10;i++) assert.deepEqual(step(),{})
    for(let i=0;i<12&&!foe.stun;i++)assert.deepEqual(step({attack:i===0}),{})
    assert.equal(lab.stats.stun,10)
    const remaining=lab.stats.stun
    for(let i=1;i<remaining;i++)assert.deepEqual(step(),{})
    assert.deepEqual(step(),{[dir]:true,[button]:true})
    assert.equal(foe.action,button)
    for(let i=0;i<30;i++)assert.deepEqual(step(),{})
  })
}
test('idle, difficulty AI, close reset and training mode changes do not leak input',()=>{
  const {step,game,lab}=practice()
  assert.deepEqual(step(),{})
  assert.ok(lab.toggle())
  assert.equal(lab.label,'还击')
  assert.deepEqual(step(),{left:true})
  assert.ok(!lab.toggle())
  lab.setMode('counter')
  for(let i=0;i<6;i++)step({attack:true})
  assert.equal(lab.stats.hits,1)
  B.trainingDuel(game)
  lab.reset()
  assert.equal(lab.label,'静止')
  assert.deepEqual(lab.stats,{hits:0,best:0,damage:0,stun:0,move:'待机',history:[]})
  for(let i=0;i<20;i++)assert.deepEqual(step(),{})
})
test('multi-hit ultimate, combo timeout, peak tally and KO cancellation use actual events',()=>{
  const {game,player,lab,step}=practice()
  player.energy=100
  step({ult:true})
  assert.equal(lab.stats.move,'泪流满面')
  for(let i=0;i<90;i++)step()
  assert.equal(lab.stats.hits,3)
  assert.equal(lab.stats.damage,38)
  B.trainingDuel(game)
  for(let i=0;i<7;i++)step({attack:true})
  assert.equal(lab.stats.hits,1)
  assert.equal(lab.stats.damage,6)
  assert.equal(lab.stats.best,3)
  lab.setMode('counter')
  player.y=1200
  step()
  assert.ok(player.respawn)
  for(let i=0;i<40;i++)assert.deepEqual(step(),{})
})
test('input history records new presses once and preserves simultaneous buttons',()=>{
  const {step,lab}=practice()
  for(let i=0;i<5;i++)step({right:true})
  step({right:true,attack:true})
  step({right:true})
  assert.deepEqual(lab.stats.history,['→','→J'])
  step({down:true,heavy:true})
  step({dodge:true})
  step({interact:true})
  step({special:true})
  assert.deepEqual(lab.stats.history,['→J','↓Q','L','U','K'])
  assert.match(lab.panel(true),/data-act="lesson"/)
  assert.doesNotMatch(lab.panel(),/data-act="lesson"/)
})
test('panel changes speed and HUD visibility, then retains the selected training behavior at close range',()=>{
  const {lab,game}=practice()
  const controls=['normal','slow','show','hide','dodge','duel'].map(lab=>({
    dataset:{lab},setAttribute(){},parentElement:{querySelectorAll:()=>[]}
  }))
  let closed=false
  lab.bind({querySelectorAll:()=>controls},()=>{closed=true},()=>{B.trainingDuel(game);lab.reset()})
  for(const b of controls)b.onclick()
  assert.ok(closed)
  assert.equal(lab.mode,'dodge')
  assert.equal(lab.speed,.5)
  lab.draw(null)
  assert.equal(game.fighters[1].x-game.fighters[0].x,72)
})
