(() => {
  'use strict'
  const B=globalThis.Brawl, ink='#081333', white='#fffdec'
  const {cos,sin,PI,abs,min,max}=Math
  const tau=PI*2
  const still=matchMedia('(prefers-reduced-motion:reduce)')
  const unit=x=>min(1,max(0,x))
  function line(c,color,width,x,y,u,v){
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.stroke()
  }
  function oval(c,color,x,y,w,h,stroke=0){
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,tau)
    if(stroke){
      c.strokeStyle=color
      c.lineWidth=stroke
      c.stroke()
    }else{
      c.fillStyle=color
      c.fill()
    }
  }
  function shine(c,x,y,r){
    c.beginPath()
    for(let i=0;i<8;i++){
      const d=i%2?r*.24:r
      c.lineTo(x+d*cos(i*PI/4),y+d*sin(i*PI/4))
    }
    c.fillStyle=white;c.fill()
  }
  function icon(c,id,x,y,size,angle=0,dir=1){
    const img=B.images['item-'+id]
    if(!img?.naturalWidth) return
    const k=size/max(img.naturalWidth,img.naturalHeight)
    const w=img.naturalWidth*k,h=img.naturalHeight*k
    c.save()
    c.translate(x,y)
    c.scale(dir,1)
    c.rotate(angle)
    c.shadowColor='#040723dc'
    c.shadowBlur=4
    c.shadowOffsetY=3
    c.drawImage(img,-w*.5,-h*.5,w,h)
    c.restore()
  }
  function platform(c,it,time,game){
    const m=B.itemTypes[it.id],x=it.x,dy=it.mode==='fall'?it.y:it.y-7
    const t=still.matches?0:time*4+x*.03
    const y=dy+sin(t)*3
    const landing=it.mode==='fall'
    c.save()
    if(it.life<1)c.globalAlpha*=unit(it.life*1.7)
    if(landing){
      const floor=game.stage.platforms[it.deck].y
      oval(c,'#0813319a',x,floor-2,47,8)
      oval(c,m.tint,x,floor-2,39+sin(t)*5,7,3)
      line(c,m.tint+'a6',3,x,y+12,x,floor-7)
      for(const s of [-1,1])line(c,white,3,x+13*s,y-18,x+13*s,y-61)
    }else{
      const floor=it.y+26
      const light=c.createLinearGradient(x,floor,x,floor-94)
      light.addColorStop(0,m.tint+'ed');light.addColorStop(1,m.tint+'00')
      c.fillStyle=light
      c.beginPath()
      c.moveTo(x-28,floor);c.lineTo(x-44,floor-94);c.lineTo(x+44,floor-94);c.lineTo(x+28,floor);c.fill()
      oval(c,ink,x,floor,39,8)
      oval(c,m.tint,x,floor,36,6,4)
      oval(c,white,x,floor,28,3,1.6)
      if(it.age<.32)oval(c,white,x,floor,37+76*it.age,8+15*it.age,3*(1-it.age/.32))
      for(let i=0;i<3;i++){
        const angle=t*.7+i*tau/3
        shine(c,x+36*cos(angle),y+30*sin(angle),3+abs(cos(angle*2))*4.6)
      }
    }
    icon(c,it.id,x,y,m.size*(landing ? .9:1),sin(t)*.075)
    c.restore()
  }
  function flight(c,it){
    const m=B.itemTypes[it.id],speed=Math.hypot(it.vx,it.vy)
    const x=it.x,y=it.y,theta=Math.atan2(it.vy,it.vx)
    c.save()
    c.translate(x,y);c.rotate(theta)
    const length=min(speed*min(.145,it.age),189)
    const grad=c.createLinearGradient(-length,0,0,0)
    grad.addColorStop(0,m.tint+'00');grad.addColorStop(1,m.tint)
    c.fillStyle=grad
    c.beginPath()
    c.moveTo(-length,1);c.lineTo(-1,-23);c.lineTo(17,1);c.lineTo(0,23);c.fill()
    for(let i=-1;i<=1;i++)line(c,white,2,-7,i*12,-length*(i ? .56:.88),i*9)
    if(it.id==='rocket'){
      const flame=47+16*sin(it.age*55)
      oval(c,'#82ffff8c',-37,0,flame,10)
      oval(c,white,-36,0,flame*.69,6)
    }
    c.restore()
    const aim=it.id==='rocket'||it.id==='glove'
    icon(c,it.id,x,y,m.size,aim?theta+.8:it.spin)
  }
  function chill(c,f){
    c.save()
    c.globalAlpha*=unit(f.chill*2)
    for(let i=0;i<7;i++){
      const a=i*2.4+f.chill
      const x=f.x+cos(a)*53,y=f.y-57+sin(a*2)*41
      for(let n=0;n<3;n++){
        const dx=8*cos(n*PI/3),dy=8*sin(n*PI/3)
        line(c,'#057de2',4,x-dx,y-dy,x+dx,y+dy)
        line(c,'#bfffff',2,x-dx,y-dy,x+dx,y+dy)
      }
    }
    c.restore()
  }
  B.drawSupplies=(c,g)=>{
    for(const item of g.items) if(item.mode!=='fly')platform(c,item,g.elapsed,g)
  }
  B.drawFlight=(c,g)=>{
    for(const item of g.items) if(item.mode==='fly')flight(c,item)
  }
  B.drawGrip=(c,f,live)=>{
    if(f.chill)chill(c,f)
    if(!f.item || ['ult','special','dodge'].includes(f.action))return
    const pos=live && B.itemAnchor?.(f) || {x:f.x+48*f.face,y:f.y-103}
    const r=f.action==='pickup'?unit(.3+f.actionTime*6):1
    const x=pos.x+6*f.face
    icon(c,f.item,x,pos.y-10,B.itemTypes[f.item].size*.88*r,
      f.action==='toss'?f.actionTime*5:0,f.face)
  }

  // Hints sit next to the fighter's own HUD, leaving faces unobstructed.
  B.drawContext=(c,g,f,key,touch,x,y)=>{
    let label='', prop=null, color='#ffdf21', progress=0
    const use=touch?'抓投':key
    if(!f.stocks || f.respawn || g.over)return false
    if(f.caughtBy>=0){
      progress=unit(f.actionTime/1.55)
      const ready=f.actionTime>=.38 && !f.dodgeCd
      label=ready?(touch?'闪避':key==='U'?'L':'3')+'  挣脱':'准备挣脱'
      color=ready?'#3dffd5':'#ff7867'
    }else if(f.carry>=0){
      progress=unit(f.actionTime/1.55)
      label=use+'  投出对手'
    }else if(f.item){
      prop=f.item
      label=use+'  扔'+B.itemTypes[prop].name
    }else if(!f.stun){
      const item=B.nearItem(g,f)
      if(item){
        prop=item.id
        label=use+'  捡'+B.itemTypes[prop].name
      }else if(!f.grabCd && !f.lock && B.grabTarget(g,f)){
        label=use+'  抓人'
        color='#72ffdb'
      }
    }
    if(!label && f.chill){
      label='减速  '+f.chill.toFixed(1)+'s'
      color='#63ebff'
    }
    if(!label)return false
    c.save()
    c.translate(x,y)
    const w=prop?112:87
    if(prop)color=B.itemTypes[prop].tint
    c.beginPath()
    c.moveTo(-w+7,-18);c.lineTo(w+5,-18);c.lineTo(w-5,18);c.lineTo(-w-4,18);c.closePath()
    c.lineWidth=6;c.strokeStyle=ink;c.stroke()
    c.fillStyle=ink;c.fill()
    c.lineWidth=2;c.strokeStyle=color;c.stroke()
    c.fillStyle=white
    c.textAlign='center';c.textBaseline='middle'
    c.font='900 21px "Microsoft YaHei",sans-serif'
    c.fillText(label,prop?17:0,0,prop?164:145)
    if(prop)icon(c,prop,-w+20,-5,45)
    if(progress)line(c,color,4,-w,18,-w+2*w*(1-progress),18)
    c.restore()
    return true
  }
})()
