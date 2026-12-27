// Regenerate the offline sprites directly from the five live combat rigs.
// Run only when the boss skeleton, materials or face maps change.
import { chromium } from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const src=new URL('../public/up-brawl/',import.meta.url)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  page.on('pageerror',err=>console.error(err.message))
  await page.goto(new URL('index.html',src).href)
  const poses=[
    ['','idle',.4],['hit','hit',.13],['run','run',.26],['step','run',.42],
    ['punch','attack',.099],['kick','attack',.127],['special','special',.18],
    ['jump','jump',.22],['carry','carry',.46],['caught','caught',.47],
    ['throw','throw',.185],['toss','toss',.15],['grab','grab',.105],
    ['pickup','pickup',.06],['escape','escape',.09],['ult','ult',.99]
  ]
  await page.evaluate(async()=>{await Promise.all(['','-hit','-danger','-awake'].map(k=>Brawl.images['zhao-head'+k].decode()))})
  for(let skin=0;skin<5;skin++){
    const out=await page.evaluate(({skin,poses})=>{
      const B=Brawl
      const cv=document.createElement('canvas')
      cv.width=cv.height=400
      const c=cv.getContext('2d',{willReadFrequently:true})
      return poses.map(([suffix,action,t])=>{
        const f={char:B.bossLook(skin),index:0,stocks:3,x:0,y:0,face:1,grounded:!['jump','caught','escape'].includes(action),
          vx:action==='run'?420:action==='hit'?-320:0,vy:action==='jump'?-366:0,action,actionTime:t,damage:0,angle:0,
          lock:.31,combo:suffix==='kick'?3:1,pulse:0,carry:-1,caughtBy:-1,stun:action==='hit'?.28:0}
        const render=B.renderActors({fighters:[f],elapsed:t},true)
        if(!render)throw Error('A WebGL 2 context and a working rig are required to bake poses')
        let scale=2.05, x=200, y=388
        for(let attempt=0;attempt<5;attempt++){
          c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,400,400)
          c.translate(x,y);c.scale(scale,scale)
          render(c,f)
          let left=400,top=400,right=0,bottom=0
          const data=c.getImageData(0,0,400,400).data
          for(let a=3;a<data.length;a+=4)if(data[a]>64){
            const px=(a>>2)%400,py=Math.floor(a/1600)
            left=Math.min(px,left);right=Math.max(px,right)
            top=Math.min(py,top);bottom=Math.max(py,bottom)
          }
          if(top===400)throw Error('Empty frame in '+action)
          if(right>395){x-=12;continue}
          if(left<4){x+=12;continue}
          if(bottom>396){y-=13;continue}
          if(top<4){scale-=.06;continue}
          return [suffix,cv.toDataURL('image/webp',.93).split(',')[1]]
        }
        throw Error('Pose extends outside the frame '+skin+' '+action)
      })
    },{skin,poses})
    for(const [suffix,data] of out){
      const buf=Buffer.from(data,'base64')
      assert.equal(buf.toString('ascii',8,12),'WEBP')
      await writeFile(new URL('art/zhao-'+skin+(suffix?'-'+suffix:'')+'.webp',src),buf)
    }
    console.log('outfit',skin+1,out.length,'frames')
  }
}finally{await browser.close()}
