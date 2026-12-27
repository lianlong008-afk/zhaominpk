// The follow-through runs from the simulation clock and the active frame
// of the actual strike. All three finishers use the same fighter IK as jabs.
(() => {
  'use strict'
  const B=globalThis.Brawl
  const {min,max,sin,PI}=Math
  const clamp=t=>min(1,max(0,t))
  const smooth=t=>(t=clamp(t),t*t*(3-2*t))
  const mix=(a,b,t)=>a+(b-a)*t
  // Per route: chest pitch, shoulder turn, pelvis travel, height change,
  // rear hand, forward hand, prop tilt, optional kicking foot. In rig units.
  const forms=[
    [
      [-.21,.84,10,-7,[-6,13,25],[48,29,.87],0],
      [.16,.25,4,5,[-5,22,25],[30,46,.33],0],
      [-.16,.04,6,-14,[-1,12,18],[49,18,1.26],0]
    ],[
      [-.32,.03,14,-7,[-12,39,23],[83,35,10],0],
      [.12,.69,10,3,[13,42,26],[42,91,9],0],
      [-.27,1.06,9,-15,[67,25,24],[49,35,7],0]
    ],[
      [-.24,.05,12,-10,[-44,13,9],[72,26,18],-.47],
      [.39,.82,-3,5,[-31,16,21],[39,52,8],-.32,[46,120,.04]],
      [.07,1.04,6,-7,[-49,19,9],[66,34,15],1.8]
    ],[
      [-.28,.18,13,-8,[18,18,31],[73,25,14],-1.19],
      [.12,.4,3,4,[-37,18,15],[34,84,21],-.11],
      [.02,-.12,2,-11,[-63,24,13],[65,25,11],-1.52]
    ],[
      [-.39,.85,14,-10,[62,39,22],[3,17,25],0],
      [.08,1.02,9,4,[39,83,20],[24,19,9],0],
      [.18,.86,-2,-12,[-38,42,12],[14,55,24],0,[82,55,-.85]]
    ],[
      [-.2,.22,8,-4,[15,22,21],[66,37,12],-1.27],
      [.12,.33,7,5,[-9,18,24],[37,75,11],-.5],
      [-.29,.08,12,-13,[-24,26,19],[67,22,9],-1.91]
    ],[
      [-.35,.9,14,-9,[37,32,27],[11,41,24],0],
      [.02,.35,9,5,[21,51,27],[42,28,9],0,[32,70,-1.2]],
      [.24,1.16,-4,-4,[-44,23,12],[13,29,20],0,[86,83,-.71]]
    ],[
      [-.16,.99,10,-5,[66,34,19],[23,35,20],.78],
      [.08,.16,3,3,[-47,76,19],[25,41,24],.74],
      [-.02,-.09,0,-8,[-58,38,19],[57,34,17],-.83]
    ],[
      [-.17,.1,13,-12,[19,15,27],[76,39,10],0],
      [.08,.3,5,4,[15,59,28],[42,83,12],0],
      [.02,.08,3,-14,[-56,28,15],[63,25,11],0]
    ]
  ]
  B.chainPose=(f,p)=>{
    const i=f.char.i,m=f.branch,t=f.actionTime
    const up=m.id==='rise',sweep=m.id==='break'
    const [pitch,turn,travel,dip,rear,front,tilt,kick]=forms[i][up?1:sweep?2:0]
    const u=t/m.wind
    const coil=smooth(u/.37)*(1-smooth((u-.34)/.62))
    const drive=smooth((u-.22)/.71)*(1-smooth((t-m.wind-.045)/(m.duration-m.wind-.05)))
    const reach=smooth((u-.31)/.69)*(1-smooth((t-m.wind-.066)/(m.duration*.52)))
    const finish=smooth((t-m.wind)/.11)*(1-smooth((t-m.wind-.106)/(m.duration-m.wind-.114)))
    const arc=(sweep?1:up?-.56:.24)*sin(clamp((u-.3)/1.2)*PI)
    // Load the planted leg, rotate from the hips, then let the striking
    // hand trail the shoulder through contact. Recover to each real guard.
    p.hip+=dip*drive-(up?11:sweep?8:5)*coil-3*finish
    p.shift+=travel*drive-6*coil+3*finish
    p.lean=mix(p.lean,pitch,drive)+(up?-.21:.17)*coil-.09*finish
    p.yaw=mix(p.yaw,turn,drive)+(turn>.55?-.6:.54)*coil+(turn>.55?.27:-.25)*finish
    p.nod+=.13*coil-(up?.16:.04)*reach+.09*finish
    p.turn+=.16*drive-.12*coil
    p.wrist=(up?.17:sweep?.67:.37)*reach
    p.propAngle=mix(p.propAngle,tilt,reach)+(i===5?1.13:.32)*coil-(i===5?.5:.18)*finish
    p.propScale+=.12*reach
    p.forcePose=reach
    p.pair([-22,up?12:42,20],[16,up?5:32,29],coil)
    p.pair(rear,i===0?[23,19,14]:front,reach)
    if(i===0)p.cameraAim=[front[0]-8*coil,front[1]+(up?3:-5)*finish,front[2]-.54*coil]
    if(!kick){
      const active=[4,7].includes(i)&&!sweep?p.left:p.right
      active.y+=arc*(i===5?21:8)+finish*(up?6:-13)
      active.z+=arc*14
      active.x-=finish*(i===6?12:6)
    }
    if(f.grounded){
      p.step(0,sweep?-41:-32,7.6,0,coil)
      p.step(1,sweep?40:16,kick?27:13,-.47,coil)
      p.step(0,sweep?-23:-19,7.6+(sweep?0:7*drive),sweep?.15:-.56,drive)
      p.step(1,travel+39,7.6,0,drive)
    }else{
      p.step(0,-27,37,-1.23,drive)
      p.step(1,39,22,-.43,drive)
    }
    if(kick){
      const [x,y,roll]=kick
      p.step(1,x-13*finish,y+8*arc-20*finish,roll-.34*finish,reach)
    }
    return p
  }

  const quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function trace(c,color,width,x,y,px,py,tx,ty){
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(px,py-width,tx,ty)
    c.quadraticCurveTo(px,py+width,x,y)
    c.fillStyle=color
    c.fill()
  }
  // Ground, lateral and vertical paths share a colour family. Signature
  // motifs are attached to those paths, always behind faces and fists.
  B.drawChainTrail=(c,f)=>{
    const m=f.branch
    if(!m||f.action!=='chain')return
    const t=f.actionTime,up=m.id==='rise',sweep=m.id==='break',i=f.char.i
    const u=clamp(t/m.wind),fade=1-smooth((t-m.wind-.04)/.23)
    if(!fade)return
    const color=f.char.color
    const range=(sweep?m.reach*.83:m.reach*.78)*(.42+u*.58)
    c.save()
    c.translate(f.x,f.y-78)
    c.scale(f.face,1)
    c.globalAlpha=fade*smooth(u/.6)*(quiet?.matches?.46:.93)
    if(up){
      c.translate(47,0)
      c.rotate(-1.24)
    }
    const g=c.createLinearGradient(-95,0,range,0)
    g.addColorStop(0,color+'00')
    g.addColorStop(.56,color)
    g.addColorStop(1,'#fffbe8')
    if(sweep)c.scale(1,.84)
    for(const d of [-1,1]){
      const x=sweep?-m.back*.78-29:-91
      const path=[x,d*(sweep?4:44),14,d*(sweep?109:32),range,d*4]
      trace(c,color+'77',34,...path)
      trace(c,g,17,...path)
      trace(c,'#fffbdc',3,...path)
    }
    const v=clamp(t/(m.wind+.2))
    for(let j=0;j<6;j++){
      c.save()
      const s=(j+.2)/6
      const y=(j%2?1:-1)*(sweep?56:33)
      c.translate((range+50)*s-50+12*v,y+sin(j+v*7)*9)
      c.rotate(s+v*2)
      c.fillStyle='#fffcde'
      c.strokeStyle='#fff'
      c.lineWidth=1.8
      switch(i){
        case 0: // focus brackets
          c.fillRect(-9,-6,15,3);c.fillRect(-9,-6,3,13);break
        case 1: // embers
          c.beginPath();c.moveTo(-14,0);c.lineTo(5,-7);c.lineTo(0,8);c.fillStyle=j%3?'#ffcb20':'#ff6544';c.fill();break
        case 2:
        case 4:
          c.fillStyle=i===2?'#ffcd17':'#f44321'
          c.beginPath();c.ellipse(0,0,i===2?5:8,9,0,0,2*PI);c.fill();c.stroke()
          c.fillStyle=i===2?'#fff49f':'#65e28a'
          c.fillRect(-2,-9,5,i===2?17:6);break
        case 3:
          c.fillStyle=j%2?'#11e299':'#c3fff1';c.fillRect(-5,-5,10,10);c.strokeRect(-8,-8,16,16);break
        case 5:
          c.strokeStyle='#ffe177';c.lineWidth=3;c.strokeRect(-6,-6,12,12);c.fillRect(-3,-3,6,6);break
        case 6:
          c.fillRect(-3,-10,3,20);c.fillRect(2,-8,3,16);break
        case 7:
          c.fillStyle='#fceffe'
          c.beginPath();c.ellipse(-2,4,6,4,-.4,0,PI*2);c.fill()
          c.fillRect(1,-10,3,14);c.fillRect(2,-10,7,3);break
        case 8:
          c.fillStyle='#8ef9ff';c.beginPath();c.ellipse(0,0,4,11,0,0,2*PI);c.fill();c.stroke()
      }
      c.restore()
    }
    c.restore()
  }
})()
