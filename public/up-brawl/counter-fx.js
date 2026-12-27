// Draw behind the live cast. Capture the rendered 3D pose, never draw an
// additional model, change a fighter or advance the clock during hit stop.
(() => {
  'use strict'
  const B=globalThis.Brawl ||= {}
  const {min,max,abs,sin,cos,PI}=Math
  const unit=x=>min(1,max(0,x))
  const ease=x=>1-(1-unit(x))**3
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const ice='#61ffee',foam='#f3fffb',blue='#1682fc'
  const active=f=>f&&f.stocks&&!f.respawn
  const grad=(c,x1,y1,x2,y2,tint,shine)=>{
    const g=c.createLinearGradient(x1,y1,x2,y2)
    g.addColorStop(0,tint+'00')
    g.addColorStop(.52,tint+'cc')
    g.addColorStop(1,shine)
    return g
  }
  function blade(c,tint,x,y,mx,my,ex,ey,dx,dy){
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(mx+dx,my+dy,ex,ey)
    c.quadraticCurveTo(mx-dx,my-dy,x,y)
    c.fillStyle=tint
    c.fill()
  }
  function shard(c,tint,x,y,r){
    c.beginPath()
    c.moveTo(x-r,y)
    c.lineTo(x,y-r*.52)
    c.lineTo(x+r*1.66,y)
    c.lineTo(x,y+r*.52)
    c.closePath()
    c.fillStyle=tint
    c.fill()
  }
  function slip(c,f,perfect){
    const t=f.actionTime,w=ease(t/.055)*unit((.21-t)/.068)
    if(!w)return
    const tint=perfect?ice:f.char.color,length=min(156,46+t*790)
    c.save()
    c.translate(f.x,f.y-70)
    c.scale(f.face,1)
    c.globalAlpha=w*(perfect?.95:.64)
    const air=grad(c,-length,0,30,0,tint,foam)
    for(const side of [-1,1]){
      const y=side*35
      blade(c,air,-length,y*1.55,-35,y*.53,58,y*.69,0,9)
      blade(c,foam,-length*.83,y*1.56,-25,y*.86,44,y*.68,0,2)
    }
    c.restore()
  }
  // Two swept crescents peel apart at the point the attack missed. A long
  // centre line stays in the original plane as the dodger passes through it.
  function split(c,e,t,still){
    const k=still?0:ease(t/.26),r=78+k*46
    c.save()
    c.translate(e.x,e.y-82)
    c.scale(e.dir,1)
    c.globalAlpha=unit((.30-t)/.20)
    c.rotate(-.23)
    const air=grad(c,-145,0,90,0,blue,ice)
    for(const side of [-1,1]){
      c.save()
      c.scale(1,side)
      blade(c,air,-r*1.83,-14,22,-r*2.22,r*.95,-12,8,19)
      blade(c,foam,-r*1.39,-47,23,-r*2.06,r*.97,-4,1,4)
      if(!still){
        blade(c,ice,-r*1.19,-r*.75,13,-r*1.66,r*.64,-r*.78,1,2)
        for(let i=0;i<4;i++){
          const x=(1+i*.28)*r,y=-r*(.18+.11*(i%2)+.12*i)
          shard(c,i%2?ice:foam,-x,y,(6-i*.7)*(1-k*.4))
        }
      }
      c.restore()
    }
    blade(c,air,-205,0,0,0,138,0,0,10)
    blade(c,foam,-168,0,0,0,143,0,0,3)
    c.restore()
  }
  // Each edge follows the strike's active window. High kicks rise, the
  // gavel falls, and the shutter, pulse and vocals propagate straight out.
  const shapes=[
    [96,-5,'#73faff'],[79,-24,'#ffbc32'],[104,-64,'#fff76e'],
    [90,0,'#92ffec'],[91,28,'#ffc044'],[75,61,'#ffe6a4'],
    [99,-10,'#fff565'],[89,-29,'#ffd2ed'],[85,15,'#b3ffff']
  ]
  function riposte(c,f,still){
    const {wind,reach,active}=f.counter,t=f.actionTime,i=f.char.i
    const q=unit(t/wind),fade=unit(1-(t-wind-active*.4)/.156)
    if(!q||!fade)return
    const [height,bend,shine]=shapes[i],tint=f.char.color
    const end=reach*(still?1:.52+.48*ease((q-.4)/.6))
    c.save()
    c.translate(f.x,f.y-height)
    c.scale(f.face,1)
    c.globalAlpha=fade*ease(q)*.92
    const cut=grad(c,-95,0,end,0,tint,shine)
    const y=still?0:bend*(unit((t-wind+.04)/.16)-.25)
    for(const side of [-1,1]){
      const h=side*30
      blade(c,cut,-97,h-bend,16,h*1.62-bend*1.7,end,y+h*.16,0,20*fade)
      blade(c,foam,-61,h-bend,27,h*1.97-bend*1.72,end-1,y+h*.2,0,3*fade)
    }
    if(!still){
      if(i===0||i===3||i===7){
        // Split shutter, pulsing signal or concentric sound wave.
        for(let n=0;n<3;n++){
          const x=end-21*n,r=36+n*11
          c.beginPath()
          if(i===0)c.rect(x-12,y-r*.81,24,1.62*r)
          else if(i===3){
            for(let j=0;j<6;j++)c.lineTo(x+cos(j*PI/3)*r*.47,y+sin(j*PI/3)*r)
            c.closePath()
          }else c.ellipse(x,y,r*.39,r,0,-1.52,1.52)
          c.strokeStyle=n===0?foam:n===1?shine:tint
          c.lineWidth=3
          c.stroke()
        }
      }else{
        blade(c,cut,13,-75-bend*.6,1.58*end,-bend*.68,17,78-bend*.6,27,2)
        blade(c,foam,23,-80-bend*.6,1.66*end,-bend*.68,37,73-bend*.6,6,2)
        for(let n=0;n<6;n++){
          const x=-98+22*n,y=(n%2?1:-1)*(28+12*cos(7*n))-bend
          if(i===8||i===4||i===2){
            c.beginPath()
            c.ellipse(x,y,7,4,.25,0,2*PI)
            c.fillStyle=n%2?tint:shine
            c.fill()
          }else shard(c,n%2?tint:shine,x,y,7)
        }
      }
    }
    c.restore()
  }
  // Atlas slots are overwritten each frame. A four-slot ring per moving
  // fighter keeps actual earlier skeleton poses, including the current skin.
  function trace(c,f,render,track,now,perfect){
    const counter=f.action==='counter'&&f.counter
    const capturing=f.action==='dodge'||(counter&&f.actionTime<counter.wind)
    const life=perfect?.215:.15
    c.save()
    for(const frame of track.frames){
      const age=now-frame.at
      if(age<=0||age>=life||abs(frame.x-f.x)+abs(frame.y-f.y)<15) continue
      c.globalAlpha=(perfect?.47:.29)*(1-age/life)
      c.drawImage(frame.canvas,frame.x-160,frame.y-212)
    }
    c.restore()
    if(!capturing||now-track.last<.045||!globalThis.document)return
    const index=track.cursor++%4
    let frame=track.frames[index]
    if(!frame){
      const canvas=document.createElement('canvas')
      canvas.width=320;canvas.height=244
      frame=track.frames[index]={canvas,ctx:canvas.getContext('2d')}
    }
    const ctx=frame.ctx
    if(!ctx)return
    ctx.save()
    ctx.clearRect(0,0,320,244)
    ctx.translate(160-f.x,212-f.y)
    render(ctx,f)
    ctx.restore()
    ctx.save()
    ctx.globalCompositeOperation='source-atop'
    ctx.globalAlpha=perfect?.72:.5
    ctx.fillStyle=counter?f.char.color:perfect?ice:blue
    ctx.fillRect(0,0,320,244)
    ctx.restore()
    frame.x=f.x;frame.y=f.y;track.last=frame.at=now
  }
  B.createCounterFX=()=>{
    const tracks=[]
    const get=i=>tracks[i]??={frames:[],last:-1,cursor:0}
    return {
      push(events,game){
        for(const e of events){
          if(e.type==='perfect')get(e.index).flash={...e,at:game.elapsed}
          else if(e.type==='ko'||e.type==='spawn')tracks[e.index]=null
        }
      },
      draw(c,game,render){
        const now=game.elapsed,still=reduced?.matches
        for(const f of game.fighters)if(active(f)){
          const track=get(f.index),flash=track.flash
          const t=flash?now-flash.at:1
          const perfect=t>=0&&t<.30
          if(!perfect)track.flash=null
          if(!still&&render)trace(c,f,render,track,now,perfect||!!f.counterTime)
          if(!still&&f.action==='dodge')slip(c,f,perfect)
          if(perfect)split(c,flash,t,still)
          if(f.action==='counter'&&f.counter)riposte(c,f,still)
        }
      }
    }
  }
})()
