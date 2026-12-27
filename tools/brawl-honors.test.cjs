const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {readFileSync}=require('node:fs')
const path=require('node:path')
const source=n=>readFileSync(path.join(__dirname,'../public/up-brawl/'+n+'.js'),'utf8')
const card=(id,who='tim',winner=1,mode='solo')=>({
  id,winner,mode,players:[{id:who,hits:4,kos:1}]
})
function load(box,history=[],totals={}){
  const localStorage={
    getItem(){if(!box)throw Error('storage blocked');return box.value},
    setItem(_,v){if(!box)throw Error('storage blocked');box.value=v}
  }
  const context=vm.createContext({localStorage,Brawl:{history:()=>history.slice(),totals:()=>totals}})
  vm.runInContext(source('roster'),context)
  vm.runInContext(source('honors'),context)
  return context.Brawl.honors
}
const end={over:true}
test('First valid match unlocks one aura and duplicate results never inflate mastery',()=>{
  const box={},h=load(box)
  assert.equal(h.status().title,'原装')
  assert.equal(h.status().count,0)
  assert.equal(h.finish({},card('new')),'')
  assert.equal(h.finish({over:true,training:true},card('new')),'')
  assert.equal(h.finish(end,card('ghost','invalid')),'')
  assert.match(h.finish(end,card('new')),/初露锋芒/)
  assert.equal(h.status().count,1)
  assert.equal(h.finish(end,card('new')),'')
  assert.equal(JSON.parse(box.value).heroes[0],1)
  const reloaded=load(box,[card('new')])
  assert.equal(reloaded.status().count,1)
  assert.equal(JSON.parse(box.value).heroes[0],1)
})
test('Prior totals and ten-card-style local history migrate without double counting',()=>{
  const box={}
  const records=[card('b','he',0,'boss'),card('a','tim')]
  const h=load(box,records,{played:14,hits:98,wins:3,kos:7})
  assert.equal(h.status().count,5)
  assert.equal(JSON.parse(box.value).heroes[3],2)
  h.finish(end,card('c','zhao',0,'local'))
  assert.equal(h.status().count,6)
  const save=JSON.parse(box.value)
  assert.equal(save.played,15)
  assert.equal(save.heroes[8],2)
  assert.equal(save.hits,102)
  assert.equal(save.boss,1)
})
test('Blocked or malformed save data leaves a playable, unequipped game',()=>{
  for(const box of [null,{value:'{'},{value:'{"equipped":5,"seen":42,"heroes":false}'}]){
    const h=load(box)
    assert.equal(h.status().title,'原装')
    assert.equal(h.status().count,0)
    assert.match(h.finish(end,card('x','bunny',0)),/光环/)
    assert.equal(h.status().count,2)
    assert.equal(h.status().title,'原装')
  }
})
test('Equipped aura only draws around an active grounded player and preserves simulation',()=>{
  const box={value:'{"equipped":0,"played":2}'},h=load(box)
  assert.equal(h.status().title,'初露锋芒')
  let strokes=0,depth=0
  const ctx=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--},stroke(){strokes++},
    createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{})})
  const p={x:200,y:300,stocks:2,caughtBy:-1,action:'idle',grounded:true}
  const draw=()=>h.draw(ctx,{fighters:[p],elapsed:1},{x:10,y:50,z:1.4})
  const copy={...p}
  draw()
  assert.ok(strokes>0)
  assert.equal(depth,0)
  assert.deepEqual(p,copy)
  strokes=0
  p.action='charge';draw()
  p.action='jump';p.grounded=false;draw()
  p.grounded=true;p.respawn=1;draw()
  assert.equal(strokes,0)
})
