const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['roster','stages','lantern','tide','engine','lab','icons','lessons'])require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl
function classroom(hero=B.boss,stage=B.stages[0]){
  const g=B.createGame({stage,roster:[hero,B.roster[hero.i===0?1:0]],training:true,itemsEnabled:true,seed:30})
  const lab=B.createLab(g)
  const lessons=B.createLessons(g,lab,()=>{B.trainingDuel(g);lab.reset()})
  function select(i){
    const button={dataset:{course:String(i)}}
    let closed=false
    lessons.bind({querySelectorAll:()=>[button]},()=>{closed=true})
    button.onclick()
    assert.ok(closed)
  }
  function advance(n,input={}){
    while(n--){
      const controls=[input,lab.bot(()=>({}))]
      B.step(g,controls)
      lab.step(controls)
      lessons.step(controls)
    }
  }
  return {lessons,advance,select,lab,g}
}
test('failed attempts reset the drill without granting a medal',()=>{
  const {select,advance,lessons,g}=classroom()
  select(2)
  advance(4,{heavy:true})
  advance(120)
  assert.equal(lessons.current,2)
  assert.equal(g.fighters[1].damage,0)
  assert.match(lessons.panel(),/<strong>0 <i>/)
})
test('exiting manually restores training bot and random drop setting',()=>{
  const {select,advance,lessons,g,lab}=classroom()
  lab.setMode('counter')
  select(4)
  assert.equal(lab.mode,'idle')
  assert.equal(g.itemsEnabled,false)
  advance(550)
  assert.equal(g.items.length,0)
  select('exit')
  assert.equal(lessons.active,false)
  assert.equal(lab.mode,'counter')
  assert.equal(g.itemsEnabled,true)
})
test('all eight lessons finish with actual hero inputs for each fighter and map',()=>{
  for(const ch of B.allFighters)for(const stage of B.stages){
    const {select,advance,lessons,g}=classroom(ch,stage)
    const verify=n=>assert.equal(lessons.current,n,ch.name+' '+stage.name+' expected course '+n)
    select(0)
    advance(18,{right:true})
    advance(1,{up:true})
    advance(82)
    verify(1)
    advance(44,{attack:true})
    advance(86)
    verify(2)
    advance(43,{heavy:true})
    advance(92)
    verify(3)
    advance(12,{up:true})
    advance(8,{down:true,heavy:true})
    advance(105)
    verify(4)
    advance(1,{interact:true})
    advance(25)
    advance(1,{interact:true})
    advance(88)
    verify(5)
    advance(1,{interact:true})
    advance(25)
    advance(1,{attack:true})
    advance(104)
    verify(6)
    advance(1,{special:true})
    advance(158)
    verify(7)
    advance(1,{ult:true})
    advance(225)
    assert.equal(lessons.active,false)
    assert.equal(g.itemsEnabled,true)
    assert.match(lessons.panel(),/<strong>8 <i>/)
  }
})
