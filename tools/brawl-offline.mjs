// End-to-end QA for the packaged offline game. Only ordinary player inputs.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
mkdirSync('output/up-brawl/qa',{recursive:true})
const browser=await chromium.launch({channel:"chrome",headless:true})
try{
const p=await browser.newPage({viewport:{width:1440,height:810},locale:'zh-CN',hasTouch:true,reducedMotion:'no-preference'})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('requestfailed',r=>errors.push(r.url().slice(0,60)))
p.setDefaultTimeout(8000)
await p.clock.install({time:new Date('2026-01-01T00:00:00Z')})
await p.clock.pauseAt(new Date('2026-01-01T00:00:02Z'))
await p.goto(process.env.BRAWL_HTML?pathToFileURL(process.env.BRAWL_HTML).href:new URL('../public/up-brawl/index.html',import.meta.url).href,{timeout:60000})
await p.evaluate(()=>Promise.all(Object.values(Brawl.images).map(img=>img.decode())))
await p.evaluate(()=>{
  const run=Brawl.startMatch
  Brawl.startMatch=args=>window.currentBattle=run(args)
})
const advance=async(n=1)=>{for(let i=0;i<n;i++)await p.clock.fastForward(53)}
const click=s=>p.locator(s).first().click()
const act=(k,i)=>click((k==='close'?'#overlay ':'#scene ')+'[data-act="'+k+'"]'+(i==null?'':'[data-i="'+i+'"]'))
const shot=async(k)=>{await p.mouse.move(0,0);await advance();await p.screenshot({path:'output/up-brawl/qa/next-'+k+'.png'});assert.deepEqual(errors,[])}
const key=(k)=>p.keyboard.press(k)
const esc=()=>key('Escape')

await act('settings');await shot('prefs');await act('close')
await act('local')
await act('pick',6);await act('slot',1);await act('pick',1)
await act('maps');await act('map',3)
await click('[data-key="stocks"][data-value="1"]')
await act('start');await advance(12);await shot('versus')
assert(await p.locator('.skip-vs').isVisible())
await act('skip');await advance(40)
await p.keyboard.down('d')
await p.keyboard.down('ArrowLeft')
await advance(9);await p.keyboard.up('d')
await p.keyboard.up('ArrowLeft')
await p.keyboard.down('d');await advance(1);await p.keyboard.up('d')
await p.keyboard.down('q');await advance(13);await shot('charging')
await p.keyboard.up('q');await advance(2);await shot('breaklamp')
assert.deepEqual(await p.evaluate(()=>currentBattle.game.fighters.map(f=>[f.damage,f.energy]).flat().slice(0,3)),[0,31,22])
await p.keyboard.down('d')
for(let k=0;k<55;k++){
  await advance()
  if(await p.evaluate(()=>{const [a,b]=currentBattle.game.fighters;return b.x-a.x<105 && a.action==='run'}))break
}
await p.keyboard.up('d')
await p.keyboard.down('q');await advance(14);await p.keyboard.up('q')
for(let k=0;k<100;k++){
 await advance()
 if(await p.locator('#game.spotlight').count())break
}
assert(await p.locator('#game.spotlight').count())
await advance(10)
await shot('ko')
await advance(33)
await shot('end')
assert.equal(await p.evaluate(()=>Brawl.history().length),1)
assert.equal(await p.evaluate(()=>Brawl.history()[0].players[0].kos),1)
assert.equal(await p.evaluate(()=>Brawl.history()[0].players[0].dealt),44)
await act('replay')
await advance(10);await shot('history')
await click('[data-jump="1"]')
await advance()
await shot('moment')
const rail=p.locator('.tape-scrub')
await rail.focus()
await key('Home')
const val=()=>rail.getAttribute('aria-valuenow').then(Number)
assert.equal(await val(),0)
await key('ArrowRight')
assert.equal(await val(),60)
await key('Home');await act('speed')
await advance(75);await shot('end-replay')
assert.equal(await p.evaluate(()=>Brawl.history().length),1)
assert(await p.locator('#scene.result').count())
await act('home');await act('history')
await click('[data-act=watch]')
await p.setViewportSize({width:390,height:844});await advance()
await rail.tap()
await shot('mobile-timeline')
assert((await val())>10)

assert.deepEqual(errors,[])
console.log('Passed',await p.title())
}finally{await browser.close()}
