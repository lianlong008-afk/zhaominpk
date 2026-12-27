// node --test tools/brawl-chains.test.cjs
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['roster','stages','lantern','tide','chains','engine','lab','ai','replay','timeline']) require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl, {list,ready,demo}=B.chains
const jab={attack:true}, skill={special:true}, heavy={heavy:true}
function duel(char=B.roster[0],gap=72,options={}){
  const g=B.createGame({roster:[char,B.roster[1]],stage:B.stages[0],training:true,itemsEnabled:false,seed:4,...options})
  g.fighters[0].x=800-gap/2
  g.fighters[1].x=800+gap/2
  return g
}
function play(g,frames,controls=()=>({}),other=()=>({})){
  const events=[]
  for(let i=0;i<frames;i++){
    B.step(g,[controls(i),other(i)])
    for(const e of g.events)events.push({...e,frame:i})
  }
  return events
}

test('all 27 demo paths hit from either side on all five stages with the advertised launch and recovery',()=>{
  const names=new Set()
  for(const char of B.allFighters){
    assert.deepEqual(list(char).map(m=>m.keys),['JK','JJK','JQ'])
    for(const m of list(char)){
      names.add(m.name)
      for(const stage of B.stages)for(const face of [1,-1]){
        const g=duel(char,72*face,{stage}),[a,b]=g.fighters
        assert.equal(g.rules,5)
        a.face=face;b.face=-face
        const trace=play(g,25,n=>demo(m.id,n))
        const moves=trace.filter(e=>e.type==='chain'),hits=trace.filter(e=>e.type==='hit')
        const depth=m.id==='rise'?2:1
        assert.equal(moves.length,1)
        assert.equal(moves[0].depth,depth)
        assert.equal(moves[0].name,m.name)
        assert.equal(a.branch,m)
        assert.equal(a.action,'chain')
        assert.equal(ready(a),0)
        assert.equal(m.id!=='break',a.cd>0)
        assert.equal(m.id==='rise',!a.grounded)
        assert.equal(m.id==='break',a.x===800-36*face)
        assert.equal(hits.length,depth+1)
        assert.equal(hits.at(-1).frame,moves[0].frame+Math.round(m.wind*60))
        assert.equal(hits.at(-1).style,'chain')
        assert.equal(hits.at(-1).branch,m.id)
        assert.equal(hits.at(-1).name,m.name)
        assert.ok(hits.at(-1).strong)
        assert.equal(b.damage,m.damage+(depth===2?13:6))
        assert.equal(a.dealt,b.damage)
        assert.ok(face*b.vx>0)
        if(m.id==='rise')assert.ok(-b.vy>Math.abs(b.vx))
        assert.ok(!play(g,45).some(e=>e.type==='hit'))
        assert.equal(a.action,'idle')
        assert.equal(a.branch,null)
        assert.equal(a.combo,0)
      }
    }
  }
  assert.equal(names.size,27)
})

test('early tap buffers, normal rhythm, late stationary follow-up and max jab range',()=>{
  for(const gap of [0,72,119])for(const char of B.allFighters){
    for(const [j,k] of [[2,3],[7,13],[14,22],[18,30],[23,46]]){
      const events=play(duel(char,gap),65,n=>n===0||n===j?jab:n===k?skill:{})
      assert.deepEqual(events.filter(e=>e.type==='hit').map(e=>e.style),['tap','tap','chain'])
      assert.equal(events.find(e=>e.type==='chain')?.branch,'rise')
    }
    for(const k of [1,4,6,17,22]){
      const events=play(duel(char,gap),40,n=>n===0?jab:n===k?skill:{})
      assert.deepEqual(events.filter(e=>e.type==='hit').map(e=>e.style),['tap','chain'])
    }
  }
})

test('a held attack remains the basic three hit sequence, cooldown blocks K but not Q',()=>{
  const held=play(duel(),48,()=>jab)
  assert.deepEqual(held.filter(e=>e.type==='hit').map(e=>e.damage),[6,7,12])
  for(const key of [heavy,skill]){
    const g=duel(),[a]=g.fighters
    a.cd=1.5
    const events=play(g,35,n=>n===0?jab:key)
    assert.equal(events.some(e=>e.type==='special'||e.type==='charge'),false)
    assert.deepEqual(events.filter(e=>e.type==='chain').map(e=>e.branch),key===heavy?['break']:[])
    assert.ok(a.cd>0&&a.cd<1)
  }
  const jjq=play(duel(),28,n=>n===0||n===7?jab:n===13?heavy:{})
  assert.deepEqual(jjq.filter(e=>e.type==='hit').map(e=>e.damage),[6,7,list('tim')[2].damage])
})

test('no link from misses, trade interruptions, elapsed windows, movement, or old tape inputs',()=>{
  for(const g of [duel(undefined,120),duel(undefined,72,{rules:4}),duel(undefined,72,{rules:3})]){
    const trace=play(g,40,n=>demo('rush',n))
    assert.ok(!trace.some(e=>e.type==='chain'))
  }
  const simultaneous=duel()
  play(simultaneous,6,n=>n===0?jab:{},n=>n===0?jab:{})
  for(const f of simultaneous.fighters){
    assert.equal(f.damage,6)
    assert.equal(ready(f),0)
  }
  for(const move of [{},{left:true},{up:true}]){
    const g=duel(),[a]=g.fighters
    play(g,18,n=>n===0?jab:{})
    assert.equal(ready(a),1)
    play(g,Object.keys(move).length?1:7,()=>move)
    assert.equal(ready(a),0)
    const events=play(g,3,()=>skill)
    assert.equal(events.find(e=>e.type==='special')?.index,0)
  }
  const reset=duel()
  play(reset,5,n=>n===0?jab:{})
  assert.equal(ready(reset.fighters[0]),1)
  B.trainingDuel(reset)
  assert.equal(ready(reset.fighters[0]),0)
})

test('a projectile overlapping a whiff and a stronger simultaneous strike cannot fake confirmation',()=>{
  const g=duel(B.roster[4],160)
  const [a,b]=g.fighters
  g.shots.push({owner:0,x:b.x,y:b.y-50,vx:0,vy:0,r:10,life:1,damage:5,light:true})
  const events=play(g,20,n=>demo('rush',n))
  assert.equal(a.hits,1)
  assert.equal(b.damage,5)
  assert.ok(!events.some(e=>e.type==='chain'))
  const crowd=duel(undefined,72,{roster:B.roster.slice(0,3)})
  const [p,q,r]=crowd.fighters
  r.x=q.x+70;r.face=-1
  // The third player's full charge reaches its active frame with the jab.
  Object.assign(r,{action:'heavy',lock:.4,actionTime:1/60,charge:1})
  play(crowd,5,n=>n===0?jab:{})
  assert.equal(q.damage,22)
  assert.equal(ready(p),0)
})

test('the lift needs two hits on one opponent, a wide sweep can hit both sides only once',()=>{
  const g=duel(undefined,72,{roster:B.roster.slice(0,3)})
  const [a,b,c]=g.fighters
  c.x=a.x+320
  play(g,7,n=>demo('rise',n))
  assert.equal(ready(a),1)
  b.x=a.x+330
  c.x=a.x+72
  const hits=play(g,20,n=>demo('rise',n+7))
  assert.equal(hits.find(e=>e.type==='chain')?.branch,'rush')
  const sweep=duel(undefined,72,{roster:[B.roster[3],B.roster[0],B.roster[1]]})
  const [me,right,left]=sweep.fighters
  left.x=me.x-85
  const trace=play(sweep,23,n=>demo('break',n))
  assert.equal(trace.filter(e=>e.style==='chain').length,2)
  assert.ok(left.vx<0&&right.vx>0)
  assert.equal(left.damage,list('he')[2].damage)
  assert.equal(right.damage,left.damage+6)
})

test('training dummy can evade a slow sweep, fast rush beats the first legal dodge',()=>{
  for(const id of ['break','rush']){
    const g=duel(),lab=B.createLab(g)
    lab.setMode('dodge')
    let hits=0
    for(let i=0;i<25;i++){
      const inputs=[demo(id,i),lab.bot(()=>({}))]
      B.step(g,inputs)
      lab.step(inputs)
      hits+=g.events.filter(e=>e.style==='chain').length
    }
    assert.equal(hits,id==='rush'?1:0)
    assert.equal(lab.stats.hits,1+hits)
    assert.equal(lab.stats.damage,g.fighters[1].damage)
  }
})

test('current sparse or full tapes keep rule 5 during playback and seeking, older tapes never gain chains',()=>{
  for(const rules of [4,5])for(const id of ['rush','rise','break']){
    const g=B.createGame({stage:B.stages[0],roster:B.roster.slice(0,2),seconds:2,seed:197,itemsEnabled:false,rules})
    const writer=B.recordMatch(g,'local')
    const commands=[], snapshots=[]
    let connected=false
    for(let n=0;n<120;n++){
      // Approach using real movement so playback always starts from spawn.
      const inputs=n<31?[{right:true},{left:true}]:[demo(id,n-42),{}]
      commands.push(inputs)
      writer.add(inputs)
      B.step(g,inputs)
      if(g.events.some(e=>e.style==='chain'&&e.branch===id))connected=true
      snapshots.push(structuredClone(g))
    }
    assert.equal(connected,rules===5)
    const card=writer.finish()
    assert.equal(card.rules,rules===5?5:id==='break'?4:3)
    const total=B.totals()
    const replay=B.playMatch(card)
    for(let i=0;i<commands.length;i++){
      const inputs=replay.next()
      assert.deepEqual(inputs,commands[i])
      B.step(replay.game,inputs)
      assert.deepEqual(replay.game,snapshots[i])
    }
    for(const frame of [48,57,72,120])assert.deepEqual(B.seekReplay(card,frame/60).game,snapshots[frame-1])
    assert.deepEqual(B.totals(),total)
    const damaged=Buffer.from(card.tape,'base64')
    damaged.writeUInt16LE(3**10)
    assert.equal(B.playMatch({...card,tape:damaged.toString('base64')}),null)
  }
})

test('all AI levels use real buttons and stronger levels choose more confirmed routes',()=>{
  const counts=[]
  const routes=new Set()
  for(const level of [0,1,2]){
    let total=0
    for(let trial=0;trial<60;trial++){
      const g=duel()
      let seed=(trial+1)*9973
      const bot=B.createBot(0,level,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
      for(let frame=0;frame<49;frame++){
        const before=structuredClone(g.fighters[0])
        const input=frame===0?jab:bot(g)
        assert.deepEqual(g.fighters[0],before)
        B.step(g,[input,{}])
        const hit=g.events.find(e=>e.style==='chain')
        if(hit){
          total++
          routes.add(hit.branch)
          break
        }
      }
    }
    counts.push(total)
  }
  assert.deepEqual([...routes].sort(),['break','rise','rush'])
  assert.ok(0<counts[0]&&counts[0]<counts[1]&&counts[1]<counts[2],counts.join(','))
})

test('AI chooses a safe stationary sweep during cooldown or at the ledge and notices incoming sweep range',()=>{
  for(const edge of [false,true]){
    const g=duel(),[a,b]=g.fighters
    if(edge){
      const deck=g.stage.platforms[0]
      a.x=deck.x+deck.w-55
      b.x=a.x+50
    }else a.cd=2
    const bot=B.createBot(0,2,()=>.4)
    const events=play(g,22,n=>n?bot(g):jab)
    assert.equal(events.find(e=>e.type==='chain')?.branch,'break')
    assert.equal(a.action,'chain')
    assert.ok(a.grounded)
  }
  const g=duel(B.roster[3],130)
  Object.assign(g.fighters[0],{action:'chain',branch:list('he')[2],actionTime:.12})
  const react=level=>B.createBot(1,level,()=>.4)(g)
  assert.ok(react(2).dodge)
  assert.ok(!react(0).dodge)
  g.fighters[0].actionTime=.38
  assert.ok(!react(2).dodge)
})
