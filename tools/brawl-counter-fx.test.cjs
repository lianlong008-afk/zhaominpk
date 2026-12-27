const {test}=require('node:test')
const assert=require('node:assert/strict')
const motion={matches:false}
globalThis.matchMedia=()=>motion
for(const name of ['roster','stages','chains','evasion','engine','counter-fx'])require('../public/up-brawl/'+name+'.js')
const B=globalThis.Brawl
function surface(){
  const stats={depth:0,copies:[],colors:[],ops:0}
  const c=new Proxy({
    save(){stats.depth++},restore(){assert(stats.depth>0);stats.depth--},
    createLinearGradient(){return c},
    drawImage(canvas,x,y){stats.copies.push([canvas.id,x,y])},
    addColorStop(u,color){assert(u>=0&&u<=1);stats.colors.push(color)}
  },{
    get(o,k){return o[k]??((...v)=>{
      stats.ops++
      for(const n of v)if(typeof n==='number')assert(Number.isFinite(n),String(k))
    })}
  })
  return {c,stats}
}
function arena(i=0){
  const game=B.createGame({roster:[B.allFighters[i],B.roster[(i+1)%8]],stage:B.stages[0],itemsEnabled:false})
  game.fighters[0].x=755;game.fighters[1].x=845
  return game
}
function step(fx,g,t){
  B.step(g,[t===2?{dodge:true}:t===14?{attack:true}:{},t===0?{attack:true}:{}])
  fx.push(g.events,g)
}
test('perfect and follow-up effects match the timing and colour of all nine counters without touching the simulation',()=>{
  for(const fighter of B.allFighters){
    const fx=B.createCounterFX(),g=arena(fighter.i)
    let perfect=0,counter=0
    for(let i=0;i<60;i++){
      step(fx,g,i)
      const {c,stats}=surface(),before=JSON.stringify(g)
      fx.draw(c,g,false)
      assert.equal(stats.depth,0)
      assert.equal(JSON.stringify(g),before)
      if(g.events.some(e=>e.type==='perfect')){
        perfect++
        assert(stats.colors.includes('#61ffee'))
      }
      if(g.events.some(e=>e.type==='hit'&&e.style==='counter')){
        counter++
        assert(stats.colors.includes(fighter.color+'00'))
      }
      if(i>54)assert.equal(stats.ops,0)
    }
    assert.equal(perfect,1)
    assert.equal(counter,1)
  }
})
test('real model echoes use bounded atlas copies, expire and are never resampled during hit stop',()=>{
  const frames=[]
  globalThis.document={createElement(){const s=surface();frames.push(s);return {id:frames.length,getContext:()=>s.c}}}
  const fx=B.createCounterFX(),g=arena(),poses=[]
  const render=(c,f)=>poses.push([f.action,f.actionTime,f.x])
  try{
    for(let i=0;i<42;i++){
      step(fx,g,i)
      const {c,stats}=surface()
      fx.draw(c,g,render)
      const count=poses.length
      fx.draw(c,g,render)
      assert.equal(poses.length,count)
      if(i===6)assert(stats.copies.some(p=>p[1]===poses[0][2]-160))
      if(i===41)assert.equal(stats.copies.length,0)
    }
    assert(poses.some(p=>p[0]==='dodge')&&poses.some(p=>p[0]==='counter'))
    assert(poses.length>frames.length&&frames.length<=4)
    assert(frames.every(s=>s.stats.depth===0))
  }finally{delete globalThis.document}
})
test('reduced motion suppresses moving trails and still confirms the perfect dodge',()=>{
  const fx=B.createCounterFX(),g=arena()
  motion.matches=true
  try{
    for(let i=0;i<6;i++){
      step(fx,g,i)
      const {c,stats}=surface()
      fx.draw(c,g,()=>assert.fail('sampled model'))
      if(i<4)assert.equal(stats.ops,0)
      else assert(stats.colors.includes('#61ffee'))
      assert.equal(stats.copies.length,0)
    }
  }finally{motion.matches=false}
})
