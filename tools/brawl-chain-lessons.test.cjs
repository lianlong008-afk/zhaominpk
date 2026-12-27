// node --test tools/brawl-chain-lessons.test.cjs
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
for(const file of ['roster','stages','lantern','tide','chains','engine','icons','lab','lessons'])
  require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl
function drill(char=B.roster[0],stage=B.stages[0],api=B){
  const g=B.createGame({stage,roster:[char,B.roster[1]],training:true,seed:27})
  const lab=B.createLab(g)
  const lesson=api.createLessons(g,lab,()=>{B.trainingDuel(g);lab.reset()})
  const select=id=>{
    const button={dataset:{course:String(id)}}
    lesson.bind({querySelectorAll:()=>[button]},()=>{})
    button.onclick()
  }
  function run(n,send=()=>({})){
    const result=[]
    for(let j=0;j<n;j++){
      const input=[send(j),lab.bot(()=>({}))]
      B.step(g,input)
      lab.step(input)
      lesson.step(input)
      result.push(...g.events)
    }
    return result
  }
  return {g,lab,lesson,run,select}
}

test('eleven lessons, 09–11 show the three current hero names and require matching hits',()=>{
  for(const hero of B.allFighters)for(const stage of B.stages){
    const {g,lab,lesson,run,select}=drill(hero,stage)
    lab.setMode('dodge')
    const panel=lesson.panel()
    assert.match(panel,/class="lesson-grid advanced"/)
    assert.equal((panel.match(/<em>\d\d<\/em>/g)||[]).length,11)
    assert.match(panel,/<em>10<\/em>/)
    assert.match(panel,/<em>11<\/em>/)
    select(7)
    run(188,n=>n===0?{ult:true}:{})
    assert.equal(lesson.current,8)
    for(const [i,move] of B.chains.list(hero).entries()){
      assert.ok(panel.includes(move.name))
      assert.equal(lesson.current,i+8)
      assert.equal(lab.mode,'idle')
      assert.equal(g.itemsEnabled,false)
      assert.equal(g.fighters[0].cd,0)
      const events=run(i===2?181:113,n=>B.chains.demo(move.id,n))
      assert.ok(events.some(e=>e.style==='chain'&&e.branch===move.id))
    }
    assert.equal(lesson.active,false)
    assert.equal(lab.mode,'dodge')
    assert.ok(g.itemsEnabled)
  }
})

test('a wrong route, missed window, extra jab before Q or bad opener resets both fighters',()=>{
  for(const [lessonId,send] of [
    [8,n=>B.chains.demo('rise',n)],
    [8,n=>B.chains.demo('break',n)],
    [9,n=>B.chains.demo('rush',n)],
    [9,n=>B.chains.demo('break',n)],
    [10,n=>B.chains.demo('rush',n)],
    [10,n=>n===0||n===7?{attack:true}:n===13?{heavy:true}:{}],
    [10,n=>n===0?{attack:true}:{}],
    [9,n=>n===0?{special:true}:{}],
    [9,n=>n===0?{heavy:true}:{}],
    [8,n=>n===0?{dodge:true}:{}],
    [8,n=>n===0?{up:true}:{}],
    [8,n=>n===0?{interact:true}:{}]
  ]){
    const {lesson,run,select,g}=drill()
    select(lessonId)
    run(112,send)
    assert.equal(lesson.current,lessonId)
    const [a,b]=g.fighters
    assert.equal(b.damage,0)
    assert.equal(a.cd,0)
    assert.equal(a.combo,0)
    assert.equal(b.x-a.x,72)
    run(182,n=>B.chains.demo(['rush','rise','break'][lessonId-8],n))
    assert.notEqual(lesson.current,lessonId)
  }
})

test('old full-course progress survives adding advanced medals, reopening, and repeating lessons',()=>{
  const storage=new Map([['up-brawl.lessons.v1','255']])
  function reload(){
    const api={...B}
    const source=fs.readFileSync(require.resolve('../public/up-brawl/lessons.js'),'utf8')
    vm.runInNewContext(source,{Brawl:api,localStorage:{
      getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)
    }})
    return drill(B.boss,B.stages[4],api)
  }
  const {lesson,run,select}=reload()
  assert.match(lesson.panel(),/<strong>8 <i>\/ 11/)
  select(8)
  run(100,n=>B.chains.demo('rush',n))
  select(8)
  run(100,n=>B.chains.demo('rush',n))
  assert.equal(storage.get('up-brawl.lessons.v1'),'255')
  assert.match(reload().lesson.panel(),/<strong>9 <i>\/ 11/)
})

test('hint chooses the safe lower lane when the magnified face reaches the banner',()=>{
  const {g}=drill()
  B.trainingDuel(g)
  const y=g.fighters[0].y
  const ordinary={z:1.4,x:800-800*1.4,y:652-y*1.4}
  const near={z:3.23,x:800-800*3.23,y:405-(y-93)*3.23}
  assert.equal(B.lessonHintBox(g,ordinary).t,102)
  const box=B.lessonHintBox(g,near)
  assert.ok(box.t>400&&box.b<730&&box.r<1100)
  g.fighters[1].y+=190
  assert.equal(B.lessonHintBox(g,near),null)
})
