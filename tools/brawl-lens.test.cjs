const test=require('node:test')
const assert=require('node:assert/strict')
globalThis.Brawl={}
require('../public/up-brawl/lens.js')
function fixture(xs=[740,860]){
  const game={elapsed:1,fighters:xs.map(x=>({x,y:666,stocks:1,char:{color:'#0055ff'}}))}
  const lens=Brawl.createLens(game,'local')
  const base={x:-320,y:-281,z:1.4}
  const e={type:'hit',style:'crush',index:0,target:1,damage:22,strong:true}
  return {game,lens,base,e}
}
test('close-up holds the hit and both fighters, then returns to the arena without changing gameplay',()=>{
  const {game,lens,base,e}=fixture(), before=JSON.stringify(game)
  assert(lens.push([e])>.1)
  for(let i=0;i<38;i++){
    const v=lens.frame(base,1/60,true)
    if(i===6)assert(v.z>=3)
    for(const f of game.fighters){
      assert(f.x*v.z+v.x>150 && f.x*v.z+v.x<1450)
      assert((f.y-186)*v.z+v.y>80 && f.y*v.z+v.y<720)
    }
    if(i===37)assert.equal(v,base)
  }
  assert.equal(JSON.stringify(game),before)
})
test('a distant CPU duel is ignored, and every player remains visible through every hit-stop frame',()=>{
  const {game,lens,e}=fixture([740,860,132,1440]),base={x:0,y:0,z:1}
  assert.equal(lens.push([{...e,index:2,target:3}]),0)
  lens.push([e])
  let power=0
  for(let n=0;n<40;n++){
    const v=lens.frame(base,1/60,true)
    power=Math.max(power,v.power||0)
    for(const f of game.fighters)assert(f.x*v.z+v.x>=65&&f.x*v.z+v.x<=1535)
  }
  assert(power>.8)
})
test('both corners keep a strong close-up without a sudden cut, including a target knockout',()=>{
  for(const xs of [[81,186],[1519,1414]]){
    const {game,lens,e}=fixture(xs),base={x:0,y:0,z:1}
    lens.push([e])
    let prev=base
    for(let n=0;n<32;n++){
      if(n===11)game.fighters[1].respawn=1
      const v=lens.frame(base,1/60,true)
      assert(v.z>=1&&v.x<=.001&&v.x+1600*v.z>=1599.999)
      assert(v.y<=.001&&v.y+900*v.z>=899.999)
      assert(Math.abs(v.z-prev.z)<.4)
      if(n===8)assert(v.z>3)
      for(const x of xs){
        const p=x*v.z+v.x
        assert(p>=58*v.z&&p<=1600-58*v.z)
        assert(Math.abs(p-x*prev.z-prev.x)<85)
      }
      prev=v
    }
    assert.equal(prev,base)
  }
})
test('airborne and low players do not disappear on opposite sides of a two-tier stage',()=>{
  const {game,lens,e}=fixture([961,1043,944,701])
  const base={x:0,y:0,z:1}
  game.fighters[3].y=297
  game.fighters[2].y=804
  lens.push([e])
  for(let i=0;i<38;i++){
    const v=lens.frame(base,1/60,true)
    for(const f of game.fighters){
      assert((f.y-185)*v.z+v.y>0)
      assert(f.y*v.z+v.y<900)
    }
  }
})
test('a perfect dodge and immediate counter are a continuous shot, with a different focal point',()=>{
  const {game,lens,e,base}=fixture()
  const pause=lens.push([{type:'perfect',index:0,target:1,style:'crush'}])
  assert(pause>.05&&pause<.11)
  const first=lens.frame(base,.145,true)
  assert(first.perfect)
  assert(first.z>2&&first.z<2.5)
  assert.equal(first.cx,game.fighters[0].x*first.z+first.x)
  game.elapsed+=.12
  assert(lens.push([{...e,style:'counter',damage:15}])>pause)
  const start=lens.frame(base,0,true)
  assert.equal(start.z,first.z)
  assert.equal(start.x,first.x)
  assert.equal(start.y,first.y)
  const last=lens.frame(base,.14,true)
  assert(last.z>first.z)
  assert.equal(last.cx,game.fighters[1].x*last.z+last.x)
  assert.equal(last.perfect,false)
})
test('light, strong, and finisher use different accents, skip on seek and reduced motion',()=>{
  const {game,lens,e,base}=fixture()
  assert.equal(lens.push([e],false),0)
  assert.equal(lens.push([{...e,style:'setup'}]),0)
  const light=lens.push([{...e,strong:false,style:'tap',damage:6}])
  const heavy=lens.push([e])
  const final=lens.push([{...e,style:'ultimate'}])
  assert(light<heavy&&heavy<final)
  assert.equal(lens.frame(base,.1,false),base)
  lens.reset()
  assert.equal(lens.frame(base,.1,true),base)
  lens.push([e]);game.over=true
  assert.equal(lens.frame(base,.1,true),base)
})
