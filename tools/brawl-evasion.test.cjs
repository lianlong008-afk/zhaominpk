// node --test tools/brawl-evasion.test.cjs
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['roster','stages','lantern','tide','chains','evasion','engine','ai','replay','timeline'])
  require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl, J={attack:true}, L={dodge:true}
function duel(char=B.roster[0],gap=90,options={}){
  const g=B.createGame({roster:[char,B.roster[1]],stage:B.stages[0],itemsEnabled:false,seed:91,...options})
  const [a,b]=g.fighters
  a.x=800-gap/2;b.x=800+gap/2
  a.face=Math.sign(gap);b.face=-a.face
  return g
}
function run(g,count,keys=()=>[]){
  const events=[]
  for(let n=0;n<count;n++){
    B.step(g,keys(n))
    events.push(...g.events.map(e=>({...e,n})))
  }
  return events
}
const reply=(n,j=14)=>[n===2?L:n===j?J:{},n===0?J:{}]

test('nine individual counters reverse after crossing, connect once at the specified time, and recover',()=>{
  const names=new Set()
  for(const char of B.allFighters)for(const side of [1,-1])for(const stage of B.stages){
    const g=duel(char,90*side,{stage}),[a,b]=g.fighters
    assert.equal(g.rules,6)
    const move=B.evasion.move(char)
    names.add(move.name)
    const start=run(g,15,reply).filter(e=>e.type!=='lantern')
    assert.deepEqual(start.map(e=>[e.type,e.n]),[['attack',0],['dodge',2],['perfect',4],['counter',14]])
    assert.equal(start[2].index,0)
    assert.equal(start[2].target,1)
    assert.equal(start[2].style,'tap')
    assert.equal(start[3].name,move.name)
    assert.equal(start[3].dir,-side)
    assert.equal(a.action,'counter')
    assert.equal(a.face,-side)
    assert.equal(a.counter,move)
    assert.equal(a.counterTime,0)
    assert.equal(a.counterTarget,b.index)
    assert.equal(a.lock,move.duration)
    const hits=run(g,45).filter(e=>e.type==='hit')
    assert.equal(hits.length,1)
    const [hit]=hits
    assert.equal(hit.n+1,Math.round(move.wind*60))
    assert.equal(hit.style,'counter')
    assert.ok(hit.strong)
    assert.equal(hit.name,move.name)
    assert.equal(hit.damage,move.damage)
    assert.equal(b.damage,move.damage)
    assert.equal(a.damage,0)
    assert.equal(a.action,'idle')
    assert.equal(a.counterTarget,-1)
    assert.equal(a.counter,null)
  }
  assert.equal(names.size,9)
})

test('perfect interval is the first six simulation frames of an actual overlapping dodge',()=>{
  for(let age=0;age<=8;age++){
    const g=duel()
    const ev=run(g,16,n=>[n===4?L:{},n===age?J:{}])
    assert.equal(ev.filter(e=>e.type==='perfect').length,age<6?1:0)
    assert.equal(g.fighters[0].damage,0)
  }
  for(const gap of [114,350,90]){
    const g=duel(undefined,gap)
    const [a,b]=g.fighters
    if(gap===114)b.face=1
    if(gap===90)b.y-=160
    const trace=run(g,11,n=>[n===2?L:{},n===0?J:{}])
    assert.ok(!trace.some(e=>e.type==='perfect'))
    assert.equal(a.counterTime,0)
  }
  const empty=run(duel(),16,n=>[n===0?L:{}])
  assert.deepEqual(empty.map(e=>e.type),['dodge'])
})

test('only a new attack edge in the following 27 frames spends the counter',()=>{
  for(const key of [5,6,14,22,31,32]){
    const trace=run(duel(),41,n=>reply(n,key))
    assert.equal(trace.some(e=>e.type==='counter'),key<=31)
    assert.equal(trace.filter(e=>e.style==='counter').length,key<=31?1:0)
  }
  const g=duel()
  const trace=run(g,22,n=>[{dodge:n===2,attack:n>=2},n===0?J:{}])
  assert.equal(trace.filter(e=>e.type==='perfect').length,1)
  assert.ok(!trace.some(e=>e.type==='counter'))
  assert.ok(g.fighters[0].counterTime>0)
  run(g,1)
  assert.equal(run(g,1,()=>[J])[0].type,'counter')
})

test('a multi-attacker overlap grants a single reply and only the attacker can be hit',()=>{
  const g=duel(undefined,90,{roster:B.roster.slice(0,3)}),[a,b,c]=g.fighters
  c.x=b.x+40;c.face=b.face
  const events=run(g,32,n=>[...reply(n),n===0?J:{}])
  assert.equal(events.filter(e=>e.type==='perfect').length,1)
  assert.equal(events.filter(e=>e.type==='counter').length,1)
  assert.equal(a.hits,1)
  assert.equal(c.damage,0)
})

test('an opponent can evade the turn-around or escape its fixed collision area',()=>{
  const g=duel()
  const events=run(g,32,n=>n===17?[{},L]:reply(n))
  assert.ok(events.some(e=>e.type==='counter'))
  assert.ok(events.some(e=>e.type==='perfect'&&e.index===1&&e.style==='counter'))
  assert.equal(g.fighters[1].damage,0)
  for(const escape of ['horizontal','vertical']){
    const miss=duel()
    run(miss,15,reply)
    const [a,b]=miss.fighters, origin=a.x
    if(escape==='horizontal')b.x-=350
    else b.y-=210
    run(miss,20)
    assert.equal(b.damage,0)
    assert.ok(Math.abs(a.x-origin)<=B.evasion.move(a.char).travel)
  }
})

test('spawn shields, carried items and other invincibility cannot farm perfect dodges',()=>{
  for(const state of [{invuln:1.7},{invuln:.15},{item:'glove'},{respawn:.1},{stocks:0}]){
    const g=duel()
    Object.assign(g.fighters[0],state)
    const events=run(g,20,reply)
    assert.ok(!events.some(e=>e.type==='perfect'||e.type==='counter'))
  }
  for(const interrupt of ['hit','knockout','targetKO','trainingReset']){
    const g=duel(undefined,90,{training:true,roster:B.roster.slice(0,3)}),[a,b,c]=g.fighters
    c.x=980;c.face=-1
    run(g,10,reply)
    assert.ok(a.counterTime>0)
    if(interrupt==='hit')run(g,7,n=>[{}, {},n===0?J:{}])
    if(interrupt==='knockout')a.y=1100
    if(interrupt==='targetKO')b.y=1100
    if(interrupt==='trainingReset')B.trainingDuel(g)
    run(g,1)
    assert.equal(a.counterTime,0,interrupt)
    assert.equal(a.counterTarget,-1,interrupt)
    assert.ok(!run(g,6,()=>[J]).some(e=>e.type==='counter'))
  }
})

test('heavy, dive, dash and branch hitboxes count, while items, bursts and ultimates do not',()=>{
  for(const [action,setup,style] of [
    ['heavy',{actionTime:.09},'crush'],
    ['heavy',{actionTime:.09,angle:-1},'launcher'],
    ['stomp',{},'stomp'],
    ['special',{},'heavy'],
    ['special',{char:B.roster[2]},'rush'],
    ['chain',{branch:B.chains.list('bao')[0],actionTime:.09},'chain'],
    ['special',{char:B.roster[3],actionTime:.17},null],
    ['ult',{actionTime:.28},null],
    ['grab',{actionTime:.08},null]
  ]){
    const g=duel()
    Object.assign(g.fighters[1],{action,lock:.4,...setup})
    const trace=run(g,1,()=>[L])
    assert.equal(trace.find(e=>e.type==='perfect')?.style??null,style,action)
  }
  const g=duel(),[a]=g.fighters
  g.shots.push({owner:1,x:a.x+12,y:a.y-50,vx:0,vy:0,r:15,life:.1,damage:5,light:true})
  g.items.push({id:'glove',mode:'fly',age:0,life:.1,owner:1,face:-1,spin:0,mask:0,bounces:0,
    x:a.x+12,y:a.y-97,vx:0,vy:0})
  assert.ok(!run(g,10,n=>[n?{}:L]).some(e=>e.type==='perfect'))
})

test('AI reacts once to a real flash, and different difficulties decline or delay the reply',()=>{
  const times=[]
  for(const level of [0,1,2]){
    const g=duel(),bot=B.createBot(0,level,()=>.3)
    run(g,5,reply)
    const events=run(g,27,()=>[bot(g)])
    const responses=events.filter(e=>e.type==='counter')
    assert.equal(responses.length,level===0?0:1)
    if(responses.length)times.push(responses[0].n)
  }
  assert.ok(times[0]>times[1])
})

test('run stops and landings expose deterministic footwork and clear it on the next action',()=>{
  const g=duel(),[a]=g.fighters
  run(g,15,()=>[{left:true}])
  assert.equal(a.action,'run')
  run(g,12)
  assert.equal(a.footwork.from,'run')
  assert.ok(a.footwork.t>0)
  run(g,1,()=>[{up:true}])
  assert.equal(a.footwork,null)
  run(g,60)
  assert.equal(a.footwork.from,'fall')
  assert.ok(a.footwork.speed>0)
})

test('new sparse rule 6 tapes seek frame-exactly without changing older rule 4 or 5 fights',()=>{
  for(const rules of [4,5,6]){
    const g=B.createGame({roster:B.roster.slice(0,2),stage:B.stages[0],seconds:2,itemsEnabled:false,seed:3,rules})
    const writer=B.recordMatch(g,'local'),snapshots=[]
    for(let n=0;n<120;n++){
      const keys=n<31?[{right:true},{left:true}]:reply(n-40)
      if(rules===4&&n===0)keys[0].heavy=false
      writer.add(keys)
      B.step(g,keys)
      snapshots.push(structuredClone(g))
    }
    const tape=writer.finish()
    assert.equal(tape.rules,rules)
    const moments=B.replayMoments(tape).filter(m=>m.reply)
    assert.equal(moments.length,rules===6?1:0)
    if(rules===6){
      const mark=moments[0]
      assert.equal(mark.label,'Tim · 反击')
      assert.ok(mark.start<mark.frame&&snapshots[mark.frame-1].events.some(e=>e.style==='counter'))
    }
    assert.equal(snapshots.some(s=>s.events.some(e=>e.type==='perfect')),rules===6)
    assert.equal(snapshots.some(s=>s.events.some(e=>e.style==='counter')),rules===6)
    const replay=B.playMatch(tape)
    for(let i=0;i<tape.frames;i++){
      B.step(replay.game,replay.next())
      assert.deepEqual(replay.game,snapshots[i])
    }
    for(const frame of [45,55,61,120])assert.deepEqual(B.seekReplay(tape,frame/60).game,snapshots[frame-1])
    const data=Buffer.from(tape.tape,'base64')
    data.writeUInt16LE(3**10)
    assert.equal(B.playMatch({...tape,tape:data.toString('base64')}),null)
  }
})
