const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const sources=['roster','stages','lantern','tide','engine','route'].map(n=>
  fs.readFileSync(path.join(__dirname,'../public/up-brawl/'+n+'.js'),'utf8'))
function build(store=new Map()){
  const localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
  const world=vm.createContext({localStorage})
  for(const source of sources)vm.runInContext(source,world)
  const B=world.Brawl,root={}
  let config,html
  function render(){
    B.route.render({
      scene:{style:{},querySelector:s=>s==='.tour'?root:null},
      show:(_,s)=>html=s,ic:()=>'',image:()=>'',head:()=>'',skin:3,play:s=>config=s
    })
    return html
  }
  function click(dataset){
    root.onclick({target:{closest:()=>({dataset})},detail:1})
  }
  function start(){
    click({route:'play'})
    const roster=config.picks.slice(0,config.size).map(i=>i===8?B.bossLook(config.skin):B.roster[i])
    const game=B.createGame({...config,stage:B.stages[config.map],roster})
    return {config,game}
  }
  // Ring everyone except the selected winner out on the same engine tick.
  function settle(game,winner){
    for(const f of game.fighters)if(f.index!==winner){f.stocks=1;f.x=-500}
    B.step(game)
    assert.equal(game.winner,winner)
    assert.ok(game.over)
    return B.route.finish(game)
  }
  return {render,click,start,settle,route:B.route}
}

test('the five actual rule sets take each hero against all seven rivals and the boss',()=>{
  const {render,click,start,settle,route}=build()
  render()
  for(let hero=0;hero<8;hero++){
    click({hero})
    const rivals=[]
    for(let map=0;map<5;map++){
      const {config,game}=start()
      assert.equal(config.map,map)
      assert.equal(new Set(config.picks).size,4)
      assert.equal(game.fighters[0].char.i,hero)
      assert.equal(game.fighters.length,[2,3,2,4,2][map])
      assert.equal(game.fighters[0].stocks,[2,2,1,2,3][map])
      assert.equal(game.remaining,[60,90,60,120,120][map])
      assert.equal(game.boss,map===4)
      if(game.boss){
        assert.equal(game.fighters[1].char.skin,3)
        assert.equal(game.fighters[1].energy,100)
      }
      rivals.push(...game.fighters.slice(1).map(f=>f.char.i))
      assert.match(settle(game,0),map<4?/下一关/:/擂主/)
      assert.equal(route.finish(game),'')
      assert.equal(route.status().step,map+1)
      render()
    }
    assert.equal(new Set(rivals).size,8)
    assert.ok(!rivals.includes(hero))
    assert.equal(route.status().wins,hero+1)
    assert.match(render(),/再战一轮/)
    assert.equal(start().config.map,0)
    assert.equal(route.status().step,0)
    assert.equal(route.status().wins,hero+1)
  }
})

test('stage progress is separate for each hero and difficulty and reloads after a loss',()=>{
  const store=new Map()
  const a=build(store)
  a.render()
  a.click({hero:6})
  a.click({level:2})
  a.settle(a.start().game,0)
  a.render()
  assert.match(a.settle(a.start().game,1),/重试/)
  const b=build(store)
  assert.equal(b.route.status().hero,6)
  assert.equal(b.route.status().difficulty,2)
  assert.match(b.render(),/重试本关/)
  assert.equal(b.route.status().step,1)
  b.click({level:0})
  assert.equal(b.route.status().step,0)
  b.click({level:2})
  b.click({hero:5})
  assert.equal(b.route.status().step,0)
  b.click({hero:6})
  assert.match(b.settle(b.start().game,-1),/平局/)
  assert.equal(b.route.status().step,1)
  assert.match(b.settle(b.start().game,0),/下一关/)
  assert.equal(b.route.status().step,2)
})

test('malformed local storage and unrelated rounds cannot unlock a route',()=>{
  for(const data of ['{','{"hero":40,"difficulty":-9,"runs":[null,null,null,null,null,null,null,null,{"step":99}]}']){
    const {route,start,render,settle}=build(new Map([['up-brawl.route.v1',data]]))
    render()
    const {game}=start()
    assert.equal(route.finish(game),'')
    game.training=true
    assert.equal(route.finish(game),'')
    game.training=false
    game.stage={...game.stage,id:'not-this-round'}
    assert.equal(settle(game,0),'')
    assert.equal(route.status().step,0)
    assert.equal(route.status().hero,0)
    assert.equal(route.status().difficulty,1)
  }
})
