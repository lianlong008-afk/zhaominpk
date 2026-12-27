// Browser regression for the V18 standalone, using only game controls.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const out='output/up-brawl/v18/'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('requestfailed',r=>errors.push(r.url().slice(0,72)))
  p.setDefaultTimeout(6200)
  await p.clock.install({time:new Date(2026,0,1)})
  await p.clock.pauseAt(new Date(2026,0,1,0,0,2))
  await p.goto(pathToFileURL(process.env.BRAWL_HTML||'output/UP主大乱斗.html').href)
  await p.evaluate(async()=>{
    await Promise.all(Object.values(Brawl.images).map(i=>i.decode()))
    const start=Brawl.startMatch
    Brawl.startMatch=args=>window.battle=start(args)
  })
  const click=async s=>{await p.locator(s).first().click();await p.mouse.move(0,0)}
  const act=(k,i)=>click('[data-act="'+k+'"]'+(i==null?'':'[data-i="'+i+'"]'))
  const wait=async(n,ms=50)=>{for(let f=0;f<n;f++)await p.clock.fastForward(ms)}
  const key=k=>p.keyboard.press(k)
  async function shot(k){
    await p.screenshot({path:out+k+'.jpg',quality:93})
    assert.deepEqual(errors,[])
  }
  const idle=()=>p.evaluate(()=>Brawl.live3D)
  await wait(8);await shot('home')
  await act('branches',1)
  assert.equal(await p.locator('[data-sample=counter]').getAttribute('aria-pressed'),'true')
  await wait(30);await shot('sample-dodge')
  await wait(13);await shot('sample-counter')
  await act('close')
  await act('guide');await shot('keys');await act('close')
  await act('training')
  await act('pick',1);await wait(11);await shot('select')
  await act('branches',1)
  for(const i of [1,2,3,4,5,6,7,8,0]){
    if(i!==1)await key('ArrowRight')
    const el=p.locator('.demo-frame canvas')
    assert.equal(await el.getAttribute('data-index'),String(i))
    for(const [j,type] of ['rush','rise','break'].entries()){
      await click('[data-sample="'+type+'"]')
      await wait(j===1?24:21)
      if([1,2,6,8].includes(i))await shot('chain-'+i+'-'+type)
      await wait(8)
      const actual=await p.locator('.demo-frame output').textContent()
      const damage=await p.evaluate(([i,j])=>Brawl.chains.list(Brawl.allFighters[i])[j].damage,[i,j])
      assert.equal(actual,(j===1?'3':'2')+' 次命中　+'+(damage+(j===1?13:6))+'%',i+' '+type+' got '+actual)
      assert.equal(await idle(),true)
    }
    await click('[data-sample=counter]')
    await wait(42)
    const expected=await p.evaluate(i=>Brawl.evasion.move(Brawl.allFighters[i]).damage,i)
    assert.equal(await p.locator('.demo-frame output').textContent(),'1 次命中　+'+expected+'%')
    if(i===8||i===6||i===2)await shot('counter-'+i)
    console.log('3 chains and 1 counter verified',i)
  }
  await act('close');await act('maps');await act('map',4)
  await act('start');await wait(46)
  await act('lesson');await shot('lessons')
  await click('[data-course="8"]')
  const course=()=>p.evaluate(()=>battle.lessons.current)
  const state=()=>p.evaluate(()=>{const [a,b]=battle.game.fighters;return [a.action,b.damage,a.branch?.name,a.actionTime]})
  for(const [i,k] of ['jk','jjk','jq'].entries()){
    assert.equal(await course(),i+8)
    await wait(3)
    for(const letter of k){
      await key(letter)
      await wait(3,45)
    }
    for(let j=0;j<11;j++){
      if((await state())[1]>14)break
      await wait(1,34)
    }
    await wait(2,33);await shot('lesson-'+i)
    console.log(await state())
    assert((await state())[1]>14)
    await wait(32)
  }
  assert.equal(await course(),11)
  const until=async(test,n=110)=>{
    for(let j=0;j<n;j++){
      if(await p.evaluate(test))return
      await wait(1,35)
    }
    assert.fail('Missed cue '+test+' '+JSON.stringify(await state()))
  }
  await until(()=>battle.game.fighters[1].action==='heavy')
  await shot('gold')
  await key('l')
  await until(()=>battle.game.fighters[0].counterTime>0)
  await wait(5,32);await shot('evade')
  await key('j')
  await until(()=>battle.game.fighters[1].damage===17)
  await wait(3,34);await shot('counter')
  await wait(57)
  assert.equal(await course(),-1)
  await act('lesson');await shot('completed')
  await act('close');await key('Escape')
  await click('#overlay [data-act=home]')
  await act('local');await act('slot',1)
  await click('.to-branch')
  assert.deepEqual(await p.locator('[data-sample] kbd').allTextContents(),['12','112','16','31'])
  await act('close')
  await act('settings');await click('[data-key="live"]')
  await act('close');await click('.to-branch')
  await click('[data-sample=rush]')
  await wait(34)
  assert.match(await p.locator('.demo-frame output').textContent(),/2 次命中/)
  assert.deepEqual(errors,[])
  await click('[data-sample=counter]');await wait(42)
  assert.match(await p.locator('.demo-frame output').textContent(),/1 次命中/)
  console.log('Passed 36 demos, 4 hands-on drills, 2P key hints and fallback')
}finally{await browser.close()}
