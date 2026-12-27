// Use the combat rig and its real joint clocks on both the select and results screens.
(() => {
  'use strict'
  const B=globalThis.Brawl
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  const {sin,cos,PI,min,max}=Math
  function flourish(c,ch,time,win){
    const accent=win?'#ffde3b':ch.color
    const clock=time%(win?3.4:3)
    const t=min(1,max(0,(clock-(win?.83:.19))/(win?1.3:.86)))
    c.save()
    c.translate(0,-90)
    if(t<1&&t>0){
      c.globalAlpha=sin(PI*t)
      for(let j=0;j<26;j++){
        c.rotate(PI*2/26)
        const r=44+60*(1-(1-t)**3)+sin(j*39)*10
        c.fillStyle=j%2?accent:'#fffdf3'
        c.beginPath()
        c.moveTo(r-17,0)
        c.lineTo(r+14,-1-j%3)
        c.lineTo(r+5,1+j%3)
        c.fill()
      }
    }
    for(let i=0;i<12;i++){
      const a=i*2.39996+time*.16,r=66+17*sin(i*7.48)
      const glow=max(0,sin(time*4+i*17))
      if(!glow)continue
      c.save()
      c.globalAlpha=glow
      c.translate(r*cos(a),r*sin(a))
      c.scale(.35+.68*glow,.35+.68*glow)
      c.fillStyle=i%3?'#fff':accent
      c.beginPath()
      c.moveTo(-6,0);c.quadraticCurveTo(0,0,0,-9);c.quadraticCurveTo(0,0,6,0)
      c.quadraticCurveTo(0,0,0,9);c.quadraticCurveTo(0,0,-6,0)
      c.fill()
      c.restore()
    }
    c.restore()
  }
  function sample(f,pose,t){
    const i=f.char.i
    if(!pose||pose==='victory'){
      f.show=pose||'select'
      f.actionTime=t
      return
    }
    // Slow in the active frames and return to guard before the next loop.
    const cast=pose==='-special',kick=pose==='-kick'
    const beat=cast?[.15,.22,.16,.18,.25,.37,.16,.36,.18][i]:kick?.135:.1
    const duration=cast?[.42,.74,.44,.51,.57,.81,.52,.64,.69][i]:kick?.45:.28
    const clock=t%(cast?2.1:1.8)
    const at=clock<.62?beat*clock/.62:beat+(clock-.62)*.72
    f.action=at>=duration?'idle':cast?'special':'attack'
    f.actionTime=at>=duration?at-duration:at
    f.lock=max(0,duration-at)
    f.combo=kick?3:1
    f.grounded=true
    f.y=f.vy=0
    if(cast&&at<duration){
      if(f.char.kind==='slam'||i===6){
        const u=min(1,at/(beat+.042))
        f.y=-21*sin(PI*u)
        f.grounded=u>=1
        f.vy=750*(2*u-1)
      }
    }
  }
  B.showcase=(host,ch,pose,options,large=false)=>{
    const cv=document.createElement('canvas')
    cv.width=cv.height=large?780:520
    const c=cv.getContext('2d')
    const f={char:ch,index:0,stocks:1,x:0,y:0,face:1,grounded:true,vx:0,vy:0,damage:0,lock:0,combo:1,action:'idle',actionTime:0,angle:0,pulse:0,carry:-1,caughtBy:-1}
    const win=pose==='victory', fallback=(ch.i===8?'zhao-'+ch.skin:ch.id)
    const sheet=host.querySelector('img')
    let live=options.live,prev,age=0
    function frame(now){
      if(!host.isConnected)return
      const blocked=document.getElementById('scene').inert
      const still=reduced.matches
      if(!blocked&&(prev===undefined||now-prev>=1000/40-1)){
        if(prev!==undefined)age+=min(.08,(now-prev)/1000)
        prev=now
        const t=still?(win?1.7:pose?.62:.65):age
        sample(f,pose,t)
        const draw=live&&B.renderActors({fighters:[f],elapsed:t},true)
        if(!draw)live=false
        c.setTransform(1,0,0,1,0,0)
        c.clearRect(0,0,cv.width,cv.height)
        c.save()
        c.translate(cv.width*.48,cv.height*.96)
        const z=cv.height/(pose==='-special'?219:206)
        c.scale(z,z)
        flourish(c,ch,t,win)
        if(draw)draw(c,f)
        else {
          const step=win?['','-step','-jump','-jump','-special','']:['','-step','-punch','-step','-kick','']
          const key=pose&&!win?f.action==='idle'?'':pose:step[min(5,Math.floor(t%3.2*4))]
          const image=B.images[fallback+key]||B.images[fallback]
          if(image)c.drawImage(image,-104,-201,208,208)
        }
        c.restore()
        if(!cv.isConnected){
          sheet.hidden=true
          host.append(cv)
        }
      }else if(blocked)prev=undefined
      if(!still||blocked)requestAnimationFrame(frame)
    }
    frame(performance.now())
    return live
  }
  B.showChampion=(scene,ch,options)=>{
    scene.classList.add('podium')
    const stage=document.createElement('aside')
    stage.className='winner-stage'
    stage.style.setProperty('--hero',ch.color)
    const move=B.showName(ch.i,'victory')
    stage.innerHTML='<div class="winner-radial"></div><div class="winner-stand"></div>'+
      '<div class="winner-model" role="img" aria-label="'+ch.name+' · '+move+'"><img alt="" src="'+B.asset((ch.i===8?'zhao-'+ch.skin:ch.id)+'.webp')+'"></div>'+
      '<div class="winner-ribbon"><strong>'+ch.name+'</strong><span>'+move+'</span></div>'
    scene.append(stage)
    B.showcase(stage.querySelector('.winner-model'),ch,'victory',options,true)
  }
})()
