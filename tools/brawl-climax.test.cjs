const assert=require('node:assert/strict')
const {test}=require('node:test')
for(const name of ['roster','stages','engine','climax'])require('../public/up-brawl/'+name+'.js')
const B=globalThis.Brawl
function battle(n=2,training=false){
  return B.createGame({stage:B.stages[0],roster:[B.bossLook(3),...B.roster.slice(0,n-1)],training,stocks:1})
}
function surface(){
  let depth=0
  const texts=[]
  const c={
    save(){depth++},restore(){assert.ok(depth>0);depth--},
    createLinearGradient(){return {addColorStop(){}}},
    fillText(s){texts.push(s)},globalAlpha:1
  }
  const ctx=new Proxy(c,{get(target,prop){
    return target[prop]??((...args)=>{
      for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),prop)
    })
  }})
  return {ctx,texts,get depth(){return depth}}
}
test('all opening shots hold the timer and restore the canvas at 1.35 seconds',()=>{
  for(const n of [2,3,4]){
    const g=battle(n),before=structuredClone(g),s=surface()
    const show=B.createClimax(g,{},'local')
    assert.equal(show.active,true)
    show.draw(s.ctx,.8)
    assert.ok(s.texts.includes('2P'))
    assert.equal(s.texts.filter(k=>k==='VS').length,n-1)
    assert.ok(g.fighters.every(f=>s.texts.includes(f.char.name)))
    assert.ok(s.texts.includes(g.stage.name))
    assert.equal(show.active,true)
    show.draw(s.ctx,.55)
    assert.equal(show.active,false)
    assert.equal(s.depth,0)
    assert.deepEqual(g,before)
  }
})
test('final ring-out displays a single winner shot, but no shot on a timeout or a draw',()=>{
  for(const kind of ['left','right','timeout','tied']){
    const g=battle(),s=surface(),show=B.createClimax(g)
    show.draw(s.ctx,1.35)
    if(kind==='left')g.fighters[0].x=-82
    if(kind==='right')g.fighters[1].x=1682
    if(kind==='timeout'){g.remaining=.01;g.fighters[1].damage=15}
    if(kind==='tied')for(const f of g.fighters)f.y=1080
    show.push([{type:'hit',index:0,target:1,x:850,y:540}])
    B.step(g,[])
    assert.ok(g.over)
    show.push(g.events)
    if(kind==='timeout'||kind==='tied'){assert.equal(show.active,false);continue}
    const before=structuredClone(g)
    assert.ok(show.active)
    show.draw(s.ctx,.48,{x:-175,y:-100,z:1.24})
    assert.ok(s.texts.includes('KO!'))
    assert.equal(s.texts.at(-2),g.fighters[g.winner].char.name)
    assert.equal(s.depth,0)
    show.draw(s.ctx,.57)
    assert.equal(show.active,false)
    show.push(g.events)
    assert.equal(show.active,false)
    assert.deepEqual(g,before)
  }
})
test('training, replay, disabled and reduced motion modes bypass both shots',()=>{
  for(const mode of ['training','replay','disabled','reduced']){
    const g=battle(2,mode==='training')
    globalThis.matchMedia=()=>({matches:mode==='reduced'})
    const show=B.createClimax(g,{cinema:mode!=='disabled'},mode)
    delete globalThis.matchMedia
    assert.equal(show.active,false)
    g.over=true
    g.fighters[1].stocks=0
    g.winner=0
    show.push([{type:'ko',index:1}])
    assert.equal(show.active,false)
  }
})
