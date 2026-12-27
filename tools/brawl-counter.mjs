// Exercise a touch-only run from the first screen into a real match.
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const out='output/up-brawl/v18'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,locale:'zh-CN'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('requestfailed',r=>errors.push(r.url().slice(0,50)))
  p.setDefaultTimeout(8000)
  await p.clock.install({time:new Date(2026,0,1)})
  await p.clock.pauseAt(new Date(2026,0,1,0,0,2))
  await p.goto(pathToFileURL(process.env.BRAWL_HTML||'output/UP主大乱斗.html').href,{timeout:60000})
  await p.evaluate(async()=>{
    await Promise.all(Object.values(Brawl.images).map(img=>img.decode()))
    const start=Brawl.startMatch
    Brawl.startMatch=args=>window.match18=start(args)
  })
  const advance=async n=>{while(n--)await p.clock.fastForward(42)}
  const tap=selector=>p.locator(selector).first().tap()
  const action=k=>tap('[data-act="'+k+'"]')
  const shot=async name=>p.screenshot({path:out+'/touch-'+name+'.jpg',quality:95})
  const until=async (pred,n=160)=>{
    while(n-->0){
      if(await p.evaluate(pred))return
      await advance(1)
    }
    throw Error('Timeout '+pred+' '+JSON.stringify(await p.evaluate(()=>match18.game.fighters.map(f=>[f.action,f.damage]))))
  }
  await action('branches')
  await advance(6)
  await tap('[data-act=branches][aria-label="上一位"]')
  await tap('[data-act=branches][aria-label="上一位"]')
  await advance(49)
  assert.equal(await p.locator('.demo-frame output').innerText(),'1 次命中　+16%')
  await shot('sample')
  await action('practiceBranch')
  await advance(3)
  const input=k=>'#touch [data-input="'+k+'"]'
  assert(await p.locator(input('dodge')).isVisible())
  await action('swapSkin')
  await tap(input('dodge'))
  await advance(3)
  await shot('early')
  await until(()=>match18.game.fighters[1].action==='heavy')
  await advance(2)
  await tap(input('dodge'))
  await until(()=>match18.game.fighters[0].counterTime>0)
  await advance(5)
  assert.equal(await p.locator(input('attack')).innerText(),'反击')
  assert(await p.locator(input('dodge')+'.rest').count())
  await shot('dodge')
  await tap(input('attack'))
  await until(()=>match18.game.fighters[1].damage===16)
  await advance(3)
  await shot('hit')
  assert.equal(await p.locator(input('attack')).innerText(),'攻击')
  await until(()=>!match18.lessons.active)
  assert.deepEqual(await p.evaluate(()=>[match18.game.fighters[0].char.skin,match18.game.fighters[0].damage,Brawl.history().length]),[1,0,0])
  assert.equal(await p.locator(input('dodge')+'.rest').count(),0)
  await action('lesson')
  assert.equal(await p.locator('button.passed[data-course="11"]').count(),1)
  await shot('result')
  await tap('[data-course="11"]')
  await advance(18)
  await action('lesson')
  await tap('[data-course="exit"]')
  await advance(22)
  assert.deepEqual(await p.evaluate(()=>match18.game.fighters.map(f=>[f.action,f.damage])),[['idle',0],['idle',0]])
  assert.deepEqual(errors,[])
  console.log('Touch-only Zhao Min counter, wardrobe, early retry, cooldown, medal, exit during charge passed.')
}finally{await browser.close()}
