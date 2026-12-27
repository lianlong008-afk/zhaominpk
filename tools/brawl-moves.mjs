// Run against the source build or set BRAWL_HTML to the packaged HTML.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath,pathToFileURL } from 'node:url'

const file=process.env.BRAWL_HTML?pathToFileURL(process.env.BRAWL_HTML):new URL('../public/up-brawl/index.html',import.meta.url)
const out=fileURLToPath(new URL('../output/up-brawl/qa/',import.meta.url))
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const p=await browser.newPage({viewport:{width:1600,height:900},locale:'zh-CN'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('requestfailed',r=>errors.push(r.url().slice(0,140)))
  p.setDefaultTimeout(12000)
  await p.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await p.clock.pauseAt(new Date('2026-01-01T00:00:05Z'))
  await p.goto(file.href,{timeout:60000})
  await p.evaluate(()=>Promise.all(Object.values(Brawl.images).map(img=>img.decode())))
  const click=(name,i)=>p.locator((name==='close'?'#overlay ':'#scene ')+'[data-act="'+name+'"]'+(i==null?'':'[data-i="'+i+'"]')).first().click()
  const capture=async(name)=>{
    await p.mouse.move(0,0)
    await p.screenshot({path:out+'v9-'+name+'.png'})
    assert.deepEqual(errors,[])
  }
  const watch=async(n=1)=>{for(let k=0;k<n;k++)await p.clock.fastForward(48)}
  const results=await p.evaluate(()=>[Brawl.totals().played,Brawl.history().length])
  await click('boss')
  await watch()
  await capture('room')
  await click('zoomBoss')
  for(let i=0;i<5;i++){
    await click('skin',i)
    await watch()
    assert.ok(await p.locator('.boss-stage.closeup canvas').isVisible())
    await capture('portrait-'+i)
  }
  await click('zoomBoss')
  assert.equal(await p.locator('.boss-stage.closeup').count(),0)
  await click('moves')
  const status=p.locator('.demo-frame output')
  const bar=p.locator('.demo-time')
  const control=name=>p.locator('[data-'+name+']').click()
  const rewind=()=>p.locator('[data-restart]').click()
  for (let index=8;index>=0;index--){
    if(index!==8)await p.keyboard.press('ArrowLeft')
    const who=await p.locator('.demo-frame canvas').getAttribute('data-index')
    assert.equal(+who,index)
    for(const key of ['special','ult','heavy','rise','stomp']){
      await p.locator('[data-sample="'+key+'"]').click()
      await watch(16)
      if(index===8||index===2||index===6)await capture('sample-'+index+'-'+key)
      await watch(key==='ult'?23:key==='special'?13:17)
      assert.ok(await status.isVisible(),index+' / '+key+' failed to connect')
      const value=await status.textContent()
      assert.match(value,/\+[1-9]\d*%/)
      if(index===8&&key==='ult')assert.match(value,/3 次命中.+38%/)
      if(key==='heavy')assert.match(value,/1 次命中.+22%/)
      if(key==='rise')assert.match(value,/1 次命中.+21%/)
      if(key==='stomp')assert.match(value,/1 次命中.+14%/)
      console.log(index,key,value)
    }
  }
  await rewind()
  await watch(5)
  await control('run')
  const mark=await bar.getAttribute('style')
  await watch(3)
  assert.equal(await bar.getAttribute('style'),mark)
  await control('rate')
  await control('run')
  await watch(5)
  assert.notEqual(await bar.getAttribute('style'),mark)
  await click('close')
  await click('home')
  await click('solo')
  for(let i=0;i<9;i++){
    await click('pick',i)
    assert.ok(await p.locator('.skill [data-act=moves]').isVisible())
    assert.ok(await p.locator('.skill h3').first().evaluate(el=>el.scrollWidth<=el.clientWidth+2))
  }
  await capture('picked')
  await p.emulateMedia({reducedMotion:'reduce'})
  await click('moves')
  await watch(2)
  assert.equal(await p.locator('[data-run]').innerText(),'播放')
  await control('run')
  await watch(16)
  await p.keyboard.press('Escape')
  await click('home')
  assert.deepEqual(await p.evaluate(()=>[Brawl.totals().played,Brawl.history().length]),results)
  assert.deepEqual(errors,[])
  console.log('Five portrait views, 45 demonstrations, pause, playback speed, reduced motion and isolated history passed')
}finally{await browser.close()}
