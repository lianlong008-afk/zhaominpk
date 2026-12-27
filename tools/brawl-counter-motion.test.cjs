const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
for(const name of ['roster','stages','chains','evasion','engine','counter-motion'])
  require('../public/up-brawl/'+name+'.js')
const B=globalThis.Brawl
const source=name=>fs.readFileSync(path.join(__dirname,'../public/up-brawl/'+name+'.js'),'utf8')

// Exercise the actual articulated rigs and their two-bone solver. Only the
// final GPU draw is replaced, so these tests can run without a browser.
let root
const sandbox=vm.createContext({
  console,Brawl:B,document:{createElement:()=>({getContext:()=>({isContextLost:()=>false})})}
})
vm.runInContext(source('three.min'),sandbox)
class Capture {
  setSize(){}
  setPixelRatio(){}
  setClearColor(){}
  setDrawingBufferSize(){}
  render(scene){
    scene.updateMatrixWorld()
    root=scene.children.find(c=>c.isGroup&&c.visible).children[0]
  }
}
sandbox.Brawl3D={...sandbox.Brawl3D,WebGLRenderer:Capture}
vm.runInContext(source('actors'),sandbox)
B.images=Object.fromEntries(B.allFighters.map(c=>[c.id+'-head',{naturalWidth:400}]))
function build(char){
  const g=B.createGame({stage:B.stages[0],roster:[char,B.roster[0]],training:true})
  g.fighters[0].x=680
  g.fighters[1].x=770
  return g
}
function pose(g){
  const [f]=g.fighters,copy=structuredClone(f)
  const draw=B.renderActors({fighters:[f],elapsed:g.elapsed,stage:g.stage})
  assert.equal(typeof draw,'function')
  assert.deepEqual(f,copy)
  root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  return root.children[0].position.y
}

test('nine counter motions turn into contact on the exact hit tick and recover',()=>{
  const shapes=new Set()
  for(const char of B.allFighters){
    const g=build(char),[f]=g.fighters
    let hit=0,seen=false
    for(let frame=0;frame<56;frame++){
      B.step(g,[{dodge:frame===2,attack:frame===14},{attack:frame===0}])
      if(f.action!=='counter')continue
      seen=true
      const m=B.evasion.move(char)
      if(frame===14||frame===16||f.actionTime>=m.duration-.02)pose(g)
      if(!g.events.some(e=>e.type==='hit'&&e.style==='counter'))continue
      hit++
      assert.ok(Math.abs(f.actionTime-m.wind)<1e-6)
      assert.equal(f.face,-1)
      const hip=pose(g)
      const chest=root.children[0]
      shapes.add([hip,chest.position.x,chest.rotation.y,chest.rotation.z].join('/'))
      assert.ok(root.children.every(node=>node.scale.y<34))
      assert.ok(B.itemAnchor(f).x<f.x)
    }
    assert.ok(seen)
    assert.equal(hit,1)
    assert.equal(f.counter,null)
  }
  assert.equal(shapes.size,B.allFighters.length)
})

test('a real fall compresses the knees and rebounds, spawn and normal idle do not',()=>{
  const g=build(B.roster[1]),[f]=g.fighters
  assert.equal(f.footwork,null)
  const first=pose(g)
  B.step(g,[{up:true},{}])
  assert.equal(f.grounded,false)
  for(let frame=0;frame<100&&!f.grounded;frame++)B.step(g,[{},{}])
  assert.ok(f.grounded&&f.footwork.from==='fall'&&f.footwork.speed>700)
  const touch=pose(g)
  for(let frame=0;frame<4;frame++)B.step(g,[{},{}])
  const loaded=pose(g)
  assert.ok(loaded<touch-10&&loaded<first-10)
  for(let frame=0;frame<6;frame++)B.step(g,[{},{}])
  assert.ok(pose(g)>first)
  for(let frame=0;frame<6;frame++)B.step(g,[{},{}])
  const settled=pose(g)
  f.footwork=null
  assert.equal(pose(g),settled)
})

test('braking continues the last stride, then fades completely to guard',()=>{
  const g=build(B.bossLook(4)),[f]=g.fighters
  for(let n=0;n<16;n++)B.step(g,[{left:true},{}])
  assert.equal(f.action,'run')
  let run
  for(let n=0;n<12&&f.action==='run';n++){
    run=pose(g)
    B.step(g,[{},{}])
  }
  assert.equal(f.footwork.from,'run')
  assert.ok(Math.abs(run-pose(g))<4)
  assert.ok(B.recoverStride(f).weight>.95)
  for(let n=0;n<16;n++)B.step(g,[{},{}])
  assert.equal(B.recoverStride(f).weight,0)
  const settled=pose(g)
  f.footwork=null
  assert.equal(pose(g),settled)
})

test('running jumps preserve stride at toe-off before blending to the leap',()=>{
  for(const char of B.allFighters){
    const g=build(char),[f]=g.fighters
    for(let n=0;n<15;n++)B.step(g,[{left:true},{}])
    const running=pose(g)
    const before=root.children.map(node=>node.position.clone())
    B.step(g,[{left:true,up:true},{}])
    assert.equal(f.action,'jump')
    assert.equal(f.footwork.from,'run')
    assert.ok(Math.abs(pose(g)-running)<3)
    assert.ok(root.children.every((node,j)=>node.position.distanceTo(before[j])<16))
    for(let n=0;n<8;n++)B.step(g,[{left:true},{}])
    const soaring=pose(g)
    f.footwork=null
    assert.equal(pose(g),soaring)
  }
})
