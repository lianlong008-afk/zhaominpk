const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const f of ['roster','stages','lantern','tide','chains','evasion','engine','icons','lab','lessons'])
  require('../public/up-brawl/'+f+'.js')
const B=globalThis.Brawl
function drill(char=B.allFighters[1],stage=B.stages[0]){
  const game=B.createGame({training:true,stage,roster:[char,B.roster[0]],seed:347})
  const lab=B.createLab(game)
  lab.setMode('fight')
  const lessons=B.createLessons(game,lab,()=>{lab.reset();B.trainingDuel(game)})
  lessons.start(11)
  const events=[]
  function tick(input){
    const inputs=[input||{},lessons.bot()??{}]
    B.step(game,inputs)
    lab.step(inputs)
    lessons.step(inputs)
    events.push(...game.events)
  }
  return {game,lab,lessons,tick,events}
}
test('the real teacher strike and theatre inputs agree for every hero and stage',()=>{
  for(const ch of B.allFighters)for(const stage of B.stages){
    const {game,lab,lessons,tick,events}=drill(ch,stage)
    const [hero,foe]=game.fighters
    assert.equal((lessons.panel().match(/<em>\d\d<\/em>/g)||[]).length,12)
    assert.ok(lessons.panel().includes(B.evasion.move(ch).name))
    for(let frame=0;frame<265;frame++){
      if(frame===B.counterDrill.opening)assert.equal(lessons.tempo,.25)
      tick(B.counterDrill.sample(frame))
      if(frame===B.counterDrill.contact)assert.equal(lessons.tempo,.5)
    }
    assert.equal(lessons.active,false)
    assert.equal(lessons.bot(),undefined)
    assert.equal(lab.mode,'fight')
    assert.equal(lessons.tempo,1)
    assert.equal(game.itemsEnabled,true)
    assert.equal(hero.damage,0)
    assert.equal(foe.damage,B.evasion.move(ch).damage)
    assert.equal(events.filter(e=>e.type==='perfect').length,1)
    assert.equal(events.filter(e=>e.style==='counter'&&e.type==='hit').length,1)
  }
})
test('a premature dodge, no dodge, and a missed response all retry cleanly',()=>{
  for(const trigger of [0,Infinity,B.counterDrill.opening]){
    const {game,tick,lessons,events}=drill()
    let reset=false
    for(let n=0;n<196;n++){
      tick({dodge:n===trigger})
      if(n>1&&game.fighters.every(f=>!f.actionTime)){reset=true;break}
    }
    assert.ok(reset)
    assert.equal(lessons.current,11)
    assert.deepEqual(game.fighters.map(f=>[f.counterTime,f.dodgeCd,f.damage,f.action]),[[0,0,0,'idle'],[0,0,0,'idle']])
    assert.equal(events.filter(e=>e.type==='perfect').length,Number(trigger===B.counterDrill.opening))
    for(let n=0;n<265;n++)tick(B.counterDrill.sample(n))
    assert.equal(lessons.active,false)
  }
})
test('leaving a counter drill cannot release a live heavy into free practice',()=>{
  const {game,tick,lessons}=drill()
  for(let frame=0;frame<53;frame++)tick()
  assert.equal(game.fighters[1].action,'charge')
  lessons.stop()
  for(let frame=0;frame<90;frame++)tick()
  assert.equal(lessons.tempo,1)
  assert.equal(game.fighters[0].damage,0)
  assert.equal(game.inLesson,false)
})
