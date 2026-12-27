const {test} = require('node:test')
const assert = require('node:assert/strict')
const reduced={matches:false}
globalThis.matchMedia=()=>reduced
for(const name of ['roster','stages','engine','impact']) require('../public/up-brawl/'+name+'.js')
const B=globalThis.Brawl

function duel(i=0){
  const g=B.createGame({stage:B.stages[0],roster:[B.allFighters[i],B.roster[(i+1)%8]],itemsEnabled:false})
  g.fighters[0].x=750
  g.fighters[1].x=849
  return g
}
// Capture painting instructions so different time steps can be compared
// without assuming a particular rasterizer or antialiasing implementation.
function render(fx,g,dt=0){
  let depth=0,ops=[]
  const c=new Proxy({
    save(){depth++},restore(){assert.ok(depth>0);depth--},
    createRadialGradient(...v){ops.push(['radial',...v]);return c},
    createLinearGradient(...v){ops.push(['linear',...v]);return c}
  },{
    set(o,p,v){ops.push([p,v===c?'gradient':v]);return true},
    get(o,p){return o[p]??((...v)=>ops.push([p,...v]))}
  })
  fx.behind(c,g,dt)
  const behind=ops
  assert.equal(depth,0)
  ops=[]
  fx.front(c,g)
  assert.equal(depth,0)
  for(const op of behind.concat(ops)) for(const value of op)
    if(typeof value==='number')assert.ok(Number.isFinite(value),op.join())
  return {behind,front:ops}
}
function connect(i,move='attack'){
  const g=duel(i),fx=B.createImpact()
  for(let tick=0;tick<78;tick++){
    B.step(g,[{attack:move==='attack',heavy:move!=='attack'&&tick<39,up:move==='rise'},{}])
    fx.push(g.events,g)
    if(g.events.some(e=>e.type==='hit'))return {fx,g}
  }
  assert.fail('missed '+move+' for slot '+i)
}
test('nine jabs, heavy strikes and launchers use game time, with no state writes or leaked transforms',()=>{
  for(const f of B.allFighters)for(const move of ['attack','heavy','rise']){
    const {g,fx}=connect(f.i,move),state=structuredClone(g)
    const {behind,front}=render(fx,g)
    assert.ok(behind.length>front.length&&front.length>0)
    assert.ok(behind.some(op=>op.includes(f.color)))
    if(f.id==='zhao')assert.ok(behind.some(op=>op[0]==='ellipse'))
    assert.deepEqual(render(fx,g,.075),{behind,front})
    assert.deepEqual(g,state)
    for(let n=0;n<42;n++){
      B.step(g,[])
      fx.push(g.events,g)
      const next=render(fx,g,1/60)
      if(n>=11)assert.equal(next.front.length,0)
    }
    assert.deepEqual(render(fx,g),{behind:[],front:[]})
  }
})
test('launch fan follows velocity, wake survives a replay seek, reset has no residue',()=>{
  const {fx,g}=connect(1,'rise')
  const [caster,target]=g.fighters
  const angle=render(fx,g).front.find(op=>op[0]==='rotate')[1]
  assert.ok(angle<-1.1)
  const elapsed=g.elapsed
  while(g.elapsed-elapsed<.08) B.step(g,[])
  const recovered=render(B.createImpact(),g)
  assert.ok(recovered.behind.some(op=>op[0]==='linear'))
  assert.equal(recovered.front.length,0)
  caster.action='idle'
  target.grounded=true
  g.elapsed=0
  assert.deepEqual(render(fx,g),{behind:[],front:[]})
})
test('reduced motion keeps a small confirmation and suppresses streaks and spray',()=>{
  reduced.matches=true
  try{
    const {fx,g}=connect(8,'heavy')
    const shot=render(fx,g)
    assert.equal(shot.behind.length,0)
    assert.ok(shot.front.some(op=>op[0]==='fill'))
    for(let i=0;i<12;i++)B.step(g,[])
    assert.deepEqual(render(fx,g),{behind:[],front:[]})
  }finally{reduced.matches=false}
})
