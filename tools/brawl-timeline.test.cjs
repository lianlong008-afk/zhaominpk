const test=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['roster','stages','lantern','tide','engine','replay','timeline'])require('../public/up-brawl/'+file+'.js')
const B=globalThis.Brawl
function fight(id){
  const g=B.createGame({stage:B.stages.find(s=>s.id===id),mode:'boss',roster:[B.roster[0],B.bossLook(3)],seed:75})
  const recorder=B.recordMatch(g,'boss'),events=[]
  while(!g.over){
    const commands=[{left:true,heavy:false},g.elapsed?{}:{ult:true}]
    recorder.add(commands)
    B.step(g,commands)
    for(const e of g.events)if(e.type==='ko'||e.type==='ult')events.push({frame:Math.round(g.elapsed*60),ko:e.type==='ko'})
  }
  return {card:recorder.finish(g),game:g,events}
}
test('exact seek and continuation on both reactive arenas',()=>{
  for(const id of ['tide','lantern']){
    const {card,game}=fight(id)
    const before=B.totals()
    for(const start of [0,11,192,card.frames-1,card.frames]){
      const restored=B.seekReplay(card,(start+.1)/60)
      assert.equal(Math.round(restored.game.elapsed*60),start)
      for(let n=start;n<card.frames;n++)B.step(restored.game,restored.next())
      assert.deepEqual(restored.game,game)
      assert.equal(restored.next(),null)
    }
    assert.deepEqual(before,B.totals())
  }
})
test('moments reflect actual attack and exit frames, with a playable lead-in',()=>{
  const {card,events}=fight('lantern')
  const before=B.history()
  const marks=B.replayMoments(card)
  assert.deepEqual(marks.map(({frame,ko})=>({frame,ko})),events)
  assert.equal(marks.length,4)
  assert.equal(marks[0].start,0)
  assert.ok(marks[0].label.includes('赵敏'))
  for(const m of marks)assert.ok(m.frame>m.start&&m.start>=0)
  assert.deepEqual(before,B.history())
})
test('invalid recordings fail closed and out-of-range seeks are clamped',()=>{
  const {card,game}=fight('tide')
  const bad={...card,tape:card.tape.slice(0,-4)}
  assert.equal(B.seekReplay(bad,0),null)
  assert.deepEqual(B.replayMoments(bad),[])
  assert.equal(B.seekReplay(card,-9).game.elapsed,0)
  assert.deepEqual(B.seekReplay(card,1000).game,game)
})
