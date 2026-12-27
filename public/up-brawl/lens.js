// The lens uses presentation seconds. It never mutates fighters, replay or simulation clocks.
(() => {
  'use strict'
  const B=globalThis.Brawl
  const {min,max}=Math
  const clamp=(x,a=0,b=1)=>min(b,max(a,x))
  const ease=x=>(x=clamp(x),x*x*(3-2*x))
  const lerp=(a,b,t)=>a+(b-a)*t
  const spokes=Array.from({length:78},(_,i)=>{
    const a=i*2.399963
    return {x:Math.cos(a),y:Math.sin(a),width:1+(i*13%9),length:130+(i*71%270)}
  })
  const active=f=>f&&f.stocks&&!f.respawn
  const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t)})
  // Predict only outward travel. World-space margins cover hands, hair and
  // feet. Every living player contributes even during the freeze frame.
  function bounds(fighters,lead=0){
    let left=1600,right=0,top=900,bottom=0
    for(const f of fighters)if(active(f)){
      const dx=clamp((f.vx||0)*lead,-115,115)
      const dy=clamp((f.vy||0)*lead,-105,100)
      left=min(left,f.x-65+min(0,dx))
      right=max(right,f.x+65+max(0,dx))
      top=min(top,f.y-188+min(0,dy))
      bottom=max(bottom,f.y+5+max(0,dy))
    }
    return {left:max(0,left),right:min(1600,right),top:max(0,top),bottom:min(900,bottom)}
  }
  // Constrain both axes. Never move the camera past the edges of the artwork.
  // When off the stage, retain the game's actual ring-out boundary.
  function fit(view,box,padX,padY,floor){
    const {left,right,top,bottom}=box
    const z=max(1,min(view.z,(1600-2*padX)/max(1,right-left),(floor-padY)/max(1,bottom-top)))
    const x=clamp(view.x+(view.z-z)*(left+right)*.5,
      clamp(padX-left*z,1600*(1-z),0),clamp(1600-padX-right*z,1600*(1-z),0))
    const y=clamp(view.y+(view.z-z)*(top+bottom)*.5,
      clamp(padY-top*z,900*(1-z),0),clamp(floor-bottom*z,900*(1-z),0))
    return {x,y,z}
  }
  B.createLens=(game,mode)=>{
    let shot=null,previous=null,last=-10
    const humans=mode==='local'?2:1
    function push(events,enabled=true){
      if(!enabled||game.over)return 0
      const duel=game.fighters.filter(f=>f.stocks).length===2
      let e,score=-1
      for(const event of events){
        const perfect=event.type==='perfect'
        if(!perfect&&(event.type!=='hit'||event.style==='setup'))continue
        if(!duel&&event.index>=humans&&event.target>=humans)continue
        if(!active(game.fighters[event.index])||!active(game.fighters[event.target]))continue
        const s=perfect?65:event.style==='ultimate'?90:event.style==='counter'?55:event.damage||0
        if(s>score){e=event;score=s}
      }
      if(!e)return 0
      const perfect=e.type==='perfect',reply=!perfect&&e.style==='counter'
      const star=!perfect&&e.style==='ultimate'
      const major=!perfect&&(star||reply||e.damage>=18||['crush','launcher','stomp','smash','loft','fling'].includes(e.style))
      if(!star&&!perfect&&!reply&&game.elapsed-last<(e.strong?.30:.44))return 0
      if(e.strong||perfect)last=game.elapsed
      const duration=perfect?.45:star?.69:major?.60:e.strong?.49:.26
      const pause=perfect?.084:star?.15:major?.115:e.strong?.083:.024
      const rise=perfect?.142:e.strong?.135:.105
      const a=game.fighters[e.index],b=game.fighters[e.target]
      // A new shot blends from the current lens, including perfect → counter.
      // Keep part of the original contact as a lead, avoiding a hard snap to
      // the moving victim when the launch starts.
      shot={e,major,star,perfect,duration,pause,rise,age:0,from:previous,
        x:(a.x+b.x)*.5,y:(a.y+b.y)*.5-93,zoom:Infinity}
      return pause
    }
    function frame(base,dt,enabled){
      if(!enabled||game.over)shot=previous=null
      if(!shot)return base
      const {e,major,star,perfect,duration,pause,rise}=shot
      const a=game.fighters[e.index],b=game.fighters[e.target]
      const age=shot.age+=max(0,dt)
      if(age>=duration){shot=previous=null;return base}
      if(!active(a)||!active(b)){
        // Return gracefully if a player disappears before this shot ends.
        if(!previous){shot=null;return base}
        shot.out??={from:previous,when:age}
        const end=min(duration,shot.out.when+.20)
        const u=ease((age-shot.out.when)/(end-shot.out.when))
        if(u>=1){shot=previous=null;return base}
        const old=shot.out.from
        return previous={...old,...mix(old,base,u),power:old.power*(1-u),focus:old.focus*(1-u)}
      }
      const attack=ease(age/rise)
      const hold=max(pause+.024,rise+.012)
      const release=ease((age-hold)/(duration-hold))
      const focus=attack*(1-release)
      const power=lerp(shot.from?.power||0,perfect?.72:star?1:major?.91:e.strong?.67:.21,attack)*(1-release)
      const pointX=lerp(shot.x,(a.x+b.x)*.5,.69)
      const pointY=lerp(shot.y,(a.y+b.y)*.5-93,.69)
      const lead=.027+.062*ease((age-pause)/.15)
      const box=bounds(game.fighters,lead)
      const desired=perfect?2.36:star?3.27:major?3.14:e.strong?2.72:base.z+.20
      const target=fit({x:800-pointX*desired,y:402-pointY*desired,z:desired},box,31,95,718)
      // A subsequent drop in vertical speed cannot cause a second zoom-in.
      shot.zoom=min(shot.zoom,target.z)
      const zoom=max(base.z,shot.zoom)
      const gain=zoom-base.z
      const shift=(e.strong||perfect)?min(276,32+gain*174):24
      const aimed={x:base.x-pointX*gain,y:base.y-pointY*gain,z:zoom}
      aimed.x+=clamp(800-(pointX*base.z+base.x),-shift,shift)
      aimed.y+=clamp(402-(pointY*base.z+base.y),-shift,shift)
      const goal=fit(aimed,box,31,95,718)
      const from=shot.from||base
      const mixed=mix(mix(from,goal,attack),base,release)
      const current=bounds(game.fighters)
      const {x,y,z}=fit(mixed,current,4,13,880)
      const center=perfect?a:b
      const cx=clamp(center.x*z+x,1,1599),cy=clamp((center.y-85)*z+y,1,899)
      return previous={x,y,z,power,focus,perfect,color:perfect?'#54ffe9':a.char.color,
        cx:lerp(from.cx??cx,cx,attack),cy:lerp(from.cy??cy,cy,attack)}
    }
    function shade(c,v){
      if(!v.power)return
      c.save()
      c.setTransform(1,0,0,1,0,0)
      c.globalAlpha=v.power
      const g=c.createRadialGradient(v.cx,v.cy,25,v.cx,v.cy,975)
      g.addColorStop(0,v.color+'47')
      g.addColorStop(.48,v.perfect?'#042e498f':'#10104186')
      g.addColorStop(1,v.perfect?'#080f39ed':'#060528ec')
      c.fillStyle=g
      c.fillRect(0,0,1600,900)
      // Hand-drawn tapered rays are behind the live bodies, converging
      // on the victim's chest rather than the centre of the screen.
      c.translate(v.cx,v.cy)
      for(const [i,s] of spokes.entries()){
        if(v.perfect&&i%2)continue
        const edge=min((s.x>0?1600-v.cx:-v.cx)/s.x,(s.y>0?900-v.cy:-v.cy)/s.y)
        const far=edge+50, near=max(295,far-s.length*(.45+v.power*.75))
        if(far<=near)continue
        c.globalAlpha=v.power*(.32+(i%4)*.13)
        c.fillStyle=v.perfect?(i%4?v.color:'#f2fffe'):i%3?'#ffecca':v.color
        c.beginPath()
        c.moveTo(s.x*near,s.y*near)
        c.lineTo(s.x*far-s.y*s.width,s.y*far+s.x*s.width)
        c.lineTo(s.x*far+s.y*s.width,s.y*far-s.x*s.width)
        c.fill()
      }
      c.restore()
    }
    return {push,frame,shade,reset(){shot=previous=null;last=-10}}
  }
})()
