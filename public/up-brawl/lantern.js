// 画舫灯会. Only react() advances the lanterns. Replays and live matches
// run it on the same clock, independently of canvas draws or camera zoom.
(() => {
  'use strict'
  const B = globalThis.Brawl
  const {sin,cos,PI,abs,min,max} = Math
  const platforms = [
    {x:218,y:680,w:1164},
    {x:318,y:504,w:348},
    {x:836,y:345,w:348}
  ]
  const lamps = platforms.map(p => ({x:p.x+p.w/2,y:p.y-92}))
  const cooldown = 10
  const visible = () => lamps.map(() => ({ready:0}))

  function connects(f,x,y){
    if(!f.stocks || f.respawn || f.stun || f.caughtBy>=0) return false
    // Use the same centres, facing tests and active frames as a standing foe.
    const dx=(x-f.x)*f.face,dy=y-f.y,t=f.actionTime
    if(f.action==='attack')
      return t>=.064 && t<=.185 && dx>=-29 && dx<=119 && abs(dy-f.angle*55)<=82
    if(f.action==='stomp')
      return f.pulse===1 && t===0 && dx*dx+dy*dy<=B.powerHit.radius**2
    if(f.action!=='heavy' || t+1e-8<B.powerHit.active || t>B.powerHit.end) return false
    return f.angle<0 ? dx>=-58 && dx<=99 && dy>=-185 && dy<=38
      : dx>=-22 && dx<=145+17*f.charge && abs(dy)<=86
  }

  function react(g){
    const state=g.lanterns ||= visible()
    for(let i=0;i<lamps.length;i++){
      const lamp=state[i],{x,y}=lamps[i]
      if(g.elapsed+1e-8<lamp.ready) continue
      // The nearest strike wins a contested lantern. Share a true tie.
      let nearest=Infinity, winners=[]
      for(const f of g.fighters){
        if(!connects(f,x,platforms[i].y)) continue
        const d=(x-f.x)**2+(platforms[i].y-f.y)**2
        if(d<nearest){nearest=d;winners=[]}
        if(d===nearest) winners.push(f)
      }
      if(!winners.length)continue
      lamp.ready=g.elapsed+cooldown
      lamp.rewards=winners.map(f=>{
        const energy=min(15,100-f.energy)
        f.energy+=energy
        g.events.push({type:'lantern',index:f.index,x,y,dir:f.face,energy})
        return {index:f.index,energy}
      })
    }
  }

  function gradient(c,y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function glow(c,x,y,r,color){
    const fill=c.createRadialGradient(x,y,0,x,y,r)
    fill.addColorStop(0,color)
    fill.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=fill
    c.fillRect(x-r,y-r,r*2,r*2)
  }
  function oval(c,x,y,w,h,color){
    c.fillStyle=color
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,2*PI)
    c.fill()
  }
  function stroke(c,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function fillPath(c,path,color,border,width){
    const p=new Path2D(path)
    c.fillStyle=color;c.fill(p)
    if(border){c.lineWidth=width;c.strokeStyle=border;c.stroke(p)}
  }
  function knot(c,x,y,s){
    c.save()
    c.translate(x,y);c.scale(s,s)
    oval(c,0,0,22,22,'#371c31')
    c.beginPath();c.arc(0,0,18,0,PI*2);stroke(c,'#f79d3a',4)
    for(let i=0;i<5;i++){
      c.rotate(PI*.4)
      oval(c,0,-8,4.5,6.3,'#ffde72')
    }
    oval(c,0,0,4.8,4.8,'#fffbc7')
    c.restore()
  }

  // Fixed ornaments are painted once at higher resolution so the lacquer,
  // brass fittings and fretwork stay sharp as the camera follows the fight.
  let scenery
  function deck(c,{x,y,w},i){
    c.save()
    c.translate(x,y)
    const main=!i,h=main?86:42,width=main?114:70
    const brass=gradient(c,0,h,'#fff6a9','#ffbd4e','#a94919','#ffde64')
    const timber=gradient(c,0,h,'#91221e','#631c23','#351935','#180f2f')
    const strip=(y,h,col)=>{c.fillStyle=col;c.fillRect(0,y,w,h)}
    c.lineCap='round';c.lineJoin='round'
    fillPath(c,`M0 0H${w} Q${w-16} ${h} ${w-width} ${h}H${width} Q16 ${h} 0 0Z`,timber,'#24132c',5)
    if(main){
      for(let k=0;k<6;k++){
        const v=k*9,a=24+v
        c.beginPath();c.moveTo(a,v+16);c.quadraticCurveTo(w/2,v+36,w-a,v+16)
        stroke(c,k%2?'#2c132c':'#a33e24',1.8)
      }
      for(const s of [1,-1]){
        c.save();c.translate(s>0?0:w,0);c.scale(s,1)
        fillPath(c,'M46 17 Q60 84 234 80 L305 79 L284 98 L148 98 Q53 90 46 17Z','#4a1931','#250f24',4)
        fillPath(c,'M67 38 Q106 93 277 87 L290 81 Q129 80 67 38Z',brass)
        c.restore()
      }
    }
    c.fillStyle=gradient(c,10,main?37:22,'#ef5825','#a82326','#611428')
    c.fillRect(28,12,w-56,main?41:19)
    const count=main?26:8
    const length=(w-100)/count
    for(let k=0;k<count;k++){
      c.save()
      c.translate(50+length*(k+.5),main?31:21)
      c.scale(length/40,main?1:.55)
      c.beginPath()
      c.moveTo(-19,-11);c.lineTo(9,-11);c.lineTo(9,2);c.lineTo(2,2)
      c.lineTo(2,-5);c.lineTo(-12,-5);c.lineTo(-12,11);c.lineTo(16,11)
      c.lineTo(16,-11)
      stroke(c,'#ffb34d',2.5)
      c.restore()
    }
    c.fillStyle='#ffb640';c.fillRect(38,main?51:31,w-76,2.5)
    if(main){
      c.fillStyle='#c04e2a';c.fillRect(106,70,w-212,4)
      c.fillStyle='#51202d';c.fillRect(106,78,w-212,3)
      for(let k=-3;k<=3;k++)if(k)knot(c,w/2+k*131,32,.86)
    }
    for(const s of [1,-1]){
      c.save();c.translate(s>0?0:w,0);c.scale(s,1)
      if(!main)c.scale(.61,.55)
      // Scrolled bow caps, deliberately below the collision line.
      fillPath(c,'M-2 0 Q-4 44 48 59 Q85 72 159 56 L122 40 Q67 53 51 18 L57 1Z',
        '#b5281f','#30142d',5)
      fillPath(c,'M5 5 Q10 43 51 52 Q98 64 148 54 Q95 74 45 57 Q4 43 5 5Z',brass)
      c.beginPath();c.moveTo(20,5);c.bezierCurveTo(29,53,69,37,45,23)
      c.bezierCurveTo(38,18,29,29,41,32)
      stroke(c,'#ffdd70',5)
      for(let k=0;k<3;k++){
        const a=60+19*k,b=26+9*k
        fillPath(c,`M${a} ${b}q3 25 42 10q-28 3 -42 -10Z`,'#ffbd42')
      }
      c.restore()
    }
    c.save()
    c.translate(w/2,0)
    if(!main)c.scale(.65,.54)
    fillPath(c,'M-104 6H104Q82 43 40 41L0 79L-40 41Q-82 43 -104 6Z','#2a2535','#39112a',5)
    fillPath(c,'M-95 9H95L48 29L0 72L-48 29Z','#007372','#f9ac3e',4)
    knot(c,0,32,1.34)
    c.restore()
    strip(0,14,'#34192b');strip(0,10,gradient(c,0,10,'#fffed0','#ffc53e','#d97323'))
    strip(0,3,'#fffad2')
    for(let k=12;k<w-12;k+=40)oval(c,k,6,1.7,1.7,'#a85020')
    c.restore()
  }
  function sky(c,t){
    const bg=B.images?.lantern
    if(bg?.naturalWidth)c.drawImage(bg,0,0,1600,900)
    else{
      c.fillStyle=gradient(c,0,900,'#0a2044','#229ac0','#082653')
      c.fillRect(0,0,1600,900)
    }
    for(let k=0;k<14;k++){
      const x=180+(k*283%1191)+17*sin(k+t*.68)
      const y=660-((k*119+t*(11+k%7))%710)
      const size=3+k%6
      c.save();c.translate(x,y);c.rotate(.18*sin(k+t));c.scale(size,size)
      c.globalAlpha=.86
      glow(c,0,0,3.5,'#ff9e4e88')
      c.fillStyle=gradient(c,-1,2,'#f8402b','#ff9443','#fffa9c')
      c.beginPath();c.roundRect(-.76,-1.2,1.52,2.1,.45);c.fill()
      oval(c,0,.9,.58,.23,'#fff5bc');c.restore()
    }
    // The projected reflections slide in different phases across the water.
    for(let i=1;i<140;i++){
      const y=742+i*31%158,x=144+i*113%1322+sin(t*1.8+i)*18
      const warm=x<370 || x>1230 || x>570 && x<1040
      c.fillStyle=warm?'#ffb054':'#70fbff'
      c.globalAlpha=(.25+.2*sin(t*2.5+i*23))*(1-(y-742)/178)
      c.fillRect(x,y,6+i*7%60,1+i%3)
    }
    c.globalAlpha=1
  }
  function lamp(c,x,y,t,i,scale){
    c.save();c.translate(x,y+sin(t*2.7+i*3)*3);c.rotate(.06*sin(t*2+i));c.scale(scale,scale)
    glow(c,0,1,86,'#ffa617cc')
    for(let k=-1;k<=1;k++){
      c.fillStyle=k?'#ff4f25':'#ffbd22'
      c.fillRect(k*4-2,41,3,18-k*k*3)
    }
    c.beginPath();c.arc(0,-31,10,PI,PI*2);stroke(c,'#ffe877',4)
    oval(c,0,0,41,32,'#651631')
    oval(c,0,-1,38,30,'#ffdc60')
    oval(c,0,-1,36,29,gradient(c,-30,58,'#df102b','#ff5634','#df0b22','#940f25'))
    for(const k of [17,29]){
      c.beginPath();c.ellipse(0,-1,k,29,0,0,PI*2);stroke(c,'#ffac4899',2)
    }
    for(const dy of [-33,25]){
      c.fillStyle='#69212a';c.fillRect(-18,dy,36,10)
      c.fillStyle='#ffda45';c.fillRect(-17,dy+1,34,6)
      c.fillStyle='#fff3bf';c.fillRect(-17,dy+1,34,2)
    }
    oval(c,0,39,6,6,'#ffbf34')
    fillPath(c,'M2 -20L-13 3 L-2 3L-6 19L14 -6H4L10 -20Z','#fffbbd','#a33a1e',2)
    c.restore()
  }
  function burst(c,t,game,l,state){
    const age=t-state.ready+cooldown
    if(age<0 || age>1.05)return
    const {x,y}=l,fade=min(1,(1.05-age)*3)
    c.save()
    const scale=min(1,1.82/(c.getTransform?.().a||1))
    if(age<.4){
      c.globalAlpha=.58*(1-age/.4)*scale
      glow(c,x,y,119,'#ffed57')
      c.beginPath();c.arc(x,y,26+age*200,0,PI*2);stroke(c,'#ffffcc',5)
    }
    c.globalAlpha=fade
    for(let k=0;k<25;k++){
      const a=k*PI*2/25,s=(k*23%91+48)*(1-Math.exp(-age*4))
      const px=x+cos(a)*s,py=y+sin(a)*s+age*age*135
      c.save();c.translate(px,py);c.rotate(a+t*3)
      c.fillStyle=k%3?'#fff48b':'#ff4222'
      c.fillRect(-6,-2,12,4)
      c.restore()
    }
    for(const {index} of state.rewards){
      const f=game.fighters[index]
      for(let k=0;k<7;k++){
        const u=(age-k*.028)*2.6
        if(u<0 || u>1)continue
        oval(c,x+(f.x-x)*u,y+(f.y-91-y)*u-10*sin(u*PI),7-k*.7,7-k*.7,'#fff362')
      }
    }
    // The recipient's HUD shows the exact gain even when two people hit
    // the same lamp. The confetti stays behind the combatants.
    c.restore()
  }

  function paint(c,t=0,game){
    c.save()
    sky(c,t)
    if(!scenery){
      const surface=c.canvas.ownerDocument?.createElement('canvas') || new OffscreenCanvas(2400,720)
      surface.width=2400;surface.height=720
      const layer=surface.getContext('2d')
      layer.scale(1.5,1.5);layer.translate(0,-315)
      platforms.forEach((p,i)=>deck(layer,p,i))
      scenery=surface
    }
    c.drawImage(scenery,0,315,1600,480)
    // Lessons suspend stage rules, so hide targets until free practice resumes.
    if(game?.inLesson){c.restore();return}
    for(let i=0;i<lamps.length;i++){
      const {x,y}=lamps[i],state=game?.lanterns?.[i]
      const left=(state?.ready||0)-t
      if(left<=1e-8){
        const scale=state?.ready?min(1,.52-left*2.8):1
        lamp(c,x,y,t,i,scale)
      } else if(left<2){
        c.beginPath();c.arc(x,y,17,-PI/2,PI*(1.5-left))
        stroke(c,'#ffdf76',4)
        oval(c,x,y,6,6,'#fff9ce')
      } else burst(c,t,game,lamps[i],state)
    }
    c.restore()
  }
  B.stages.push({id:'lantern',name:'画舫灯会',caption:'击灯回能',
    hint:'用普攻或重击打破红灯笼，恢复 15 点能量。灯笼每 10 秒重亮。',platforms,react,paint})
})()
