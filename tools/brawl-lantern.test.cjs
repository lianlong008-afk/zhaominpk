// node --test tools/brawl-lantern.test.cjs
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const part of ['roster','stages','lantern','engine','replay']) require('../public/up-brawl/'+part+'.js')
const B=globalThis.Brawl
const stage=B.stages.find(s=>s.id==='lantern')
const game=()=>B.createGame({stage,roster:B.roster.slice(0,2),itemsEnabled:false,seed:42,seconds:4})
function punch(f,deck,x=-92){
  const p=stage.platforms[deck]
  Object.assign(f,{action:'attack',actionTime:.1,x:p.x+p.w/2+x,y:p.y,face:x<=0?1:-1})
}

test('three independent lamps, one reward each every ten seconds, capped at 100',()=>{
  const g=game(), a=g.fighters[0]
  for(let i=0;i<3;i++){
    punch(a,i)
    stage.react(g)
    assert.equal(a.energy,15*(i+1))
    assert.equal(g.events[i].type,'lantern')
    assert.equal(g.events[i].energy,15)
  }
  assert.equal(a.hits,0)
  assert.equal(g.rng,g.seed)
  a.energy=94
  g.elapsed=9.99
  stage.react(g)
  assert.equal(a.energy,94)
  g.elapsed=10
  stage.react(g)
  assert.equal(a.energy,100)
  assert.equal(g.events.at(-1).energy,6)
  assert.ok(!game().lanterns)
  assert.ok(!('lanterns' in stage))
})
test('only an active hitbox facing the lantern or a grounded stomp breaks it',()=>{
  const g=game(),a=g.fighters[0]
  punch(a,0)
  a.face=-1;stage.react(g)
  a.face=1;a.actionTime=.05;stage.react(g)
  a.actionTime=.24;stage.react(g)
  a.actionTime=.1;a.stun=.08;stage.react(g)
  a.stun=0;a.action='charge';stage.react(g)
  assert.equal(a.energy,0)
  punch(a,0,-154)
  a.action='heavy';a.charge=0;stage.react(g)
  assert.equal(a.energy,0)
  a.charge=1;stage.react(g)
  assert.equal(a.energy,15)
  punch(a,1)
  a.action='stomp';a.actionTime=0;stage.react(g)
  assert.equal(a.energy,15)
  a.pulse=1;stage.react(g)
  assert.equal(a.energy,30)
  punch(a,2)
  a.action='heavy';a.angle=-1;a.y+=142;stage.react(g)
  assert.equal(a.energy,45)
})
test('opposing strikes favour the closer hand, exact ties share',()=>{
  const g=game(),[a,b]=g.fighters
  punch(a,0,-111);punch(b,0,61);stage.react(g)
  assert.deepEqual([a.energy,b.energy],[0,15])
  punch(a,1,-109);punch(b,1,109);stage.react(g)
  assert.deepEqual([a.energy,b.energy],[15,30])
})
test('lessons suspend lantern rewards until free practice resumes',()=>{
  const g=game(),a=g.fighters[0]
  a.x=710
  g.inLesson=true
  B.step(g,[{attack:true},{}],.2)
  assert.equal(a.energy,0)
  g.inLesson=false
  B.step(g,[{attack:true},{}],.3)
  assert.equal(a.energy,15)
})
test('playback reproduces the break on the same tick and restores the same meter',()=>{
  const g=game(),w=B.recordMatch(g,'solo')
  function run(g,input){
    const events=[]
    for(let frame=0;frame<245&&!g.over;frame++){
      B.step(g,input(frame))
      if(g.events.some(e=>e.type==='lantern'))events.push(frame)
    }
    return [events,g.fighters[0].energy,g.lanterns]
  }
  const first=run(g,frame=>{
    const buttons=[frame<31?{right:true}:{heavy:frame<62},{}]
    w.add(buttons)
    return buttons
  })
  assert.equal(first[0].length,1)
  assert.equal(first[1],15)
  const playback=B.playMatch(w.finish())
  assert.deepEqual(run(playback.game,playback.next),first)
})
