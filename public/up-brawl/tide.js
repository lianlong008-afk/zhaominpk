// 潮生月殿 · the stage clock, including both springs, follows simulation time.
(() => {
  'use strict'
  const B=globalThis.Brawl
  const {PI,sin,cos,max,min,abs,sqrt}=Math
  const tau=PI*2,water=676
  const span=1104, edge=800-span/2, jets=[edge+20,1600-edge-20]
  const range=127, period=8, start=6, length=1.25
  const phase=t=>(t+1e-8)%period
  const clamp=n=>min(1,max(0,n))

  // Velocity only: no teleporting, damage, jump refresh, recovery or stun cancel.
  // A fighter can ride either lip once per pulse, including below the ledge.
  function react(game) {
    const clock=phase(game.elapsed)
    if(clock<start || clock>=start+length)return
    const cycle=Math.floor(game.elapsed/period)
    for(const f of game.fighters){
      if(!f.stocks || f.respawn || f.lock || f.stun || f.thrownTime || f.carry>=0 ||
         f.caughtBy>=0 || f.tideRide===cycle || f.y<water-60 || f.y>963)continue
      const dir=f.x<800?1:-1
      if(abs(f.x-jets[dir===1?0:1])>range)continue
      f.tideRide=cycle
      f.platform=-1
      f.grounded=false
      f.coyote=0
      f.vy=-sqrt(3860*(f.y-(water-334)))
      // Carry an offstage player back over the rim even with no jumps left.
      if(f.x<edge || f.x>1600-edge)f.vx=dir*max(755,f.vx*dir)
      f.action='jump'
      f.actionTime=0
      game.events.push({type:'tide',index:f.index,x:f.x,y:f.y,dir})
    }
  }

  const ink='#062539', sky='#a4fcff', gold='#ffdf8d', jade='#0c5668'
  function grad(c,y,h,...shades){
    const g=c.createLinearGradient(0,y,0,y+h)
    shades.forEach((color,i)=>g.addColorStop(i/(shades.length-1),color))
    return g
  }
  function ellipse(c,x,y,w,h,fill,line,size=2){
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,tau)
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=size;c.stroke()}
  }
  function poly(c,col,...p){
    c.beginPath()
    c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.closePath()
    c.fillStyle=col
    c.fill()
  }
  function glow(c,x,y,w,h,color){
    c.save()
    c.translate(x,y)
    c.scale(1,h/w)
    const g=c.createRadialGradient(0,0,0,0,0,w)
    g.addColorStop(0,color)
    g.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=g
    c.fillRect(-w,-w,w*2,w*2)
    c.restore()
  }
  function side(c,draw){
    c.save()
    draw()
    c.translate(1600,0)
    c.scale(-1,1)
    draw()
    c.restore()
  }

  // Redraw the moon's reflection across open water instead of retaining the
  // costume preview's foreground pedestal as a second, phantom platform.
  function horizon(c,img){
    c.fillStyle=grad(c,0,900,'#082249','#195575','#1890a4','#004466','#061e3a')
    c.fillRect(0,0,1600,900)
    if(img){
      const w=img.naturalWidth,h=img.naturalHeight
      c.drawImage(img,0,0,w,h*.618,0,0,1600,578)
      c.drawImage(img,w*.51,h*.641,w*.49,h*.23,0,578,1600,330)
    }
    c.fillStyle=grad(c,486,184,'#05264400','#20809f55','#276989','#11577788','#063f6900')
    c.fillRect(0,486,1600,184)
    glow(c,368,586,657,108,'#74ebfbb0')
    glow(c,1250,415,426,336,'#00a4d231')
    for(let j=0;j<130;j++){
      const f=(j*317%137)/137, x=344+cos(j*17.2)*(38+f*192)
      const y=575+f*322
      ellipse(c,x,y,(.4+sin(j)**2)*(12+43*f),.9+f,'#8eeafe45')
    }
    for(let i=0;i<32;i++)glow(c,i*61-40,564+sin(i*7.9)*23,146,12+9*sin(i),'#85ffff17')
    c.fillStyle=grad(c,0,150,'#0011246b','#01285500')
    c.fillRect(0,0,1600,150)
  }
  function terrace(c){
    const y=water,x=edge,r=1600-x
    // Deep lapis frieze, gold-inlaid scallops, mirrored wing brackets.
    poly(c,ink,x,y,r,y,r-13,y+69,r-75,y+120,800,y+205,x+75,y+120,x+13,y+69)
    poly(c,grad(c,y+15,104,'#72dfdd','#164455','#0d283e','#031529'),
      x+8,y+12,r-8,y+12,r-34,y+81,r-80,y+114,800,y+193,x+80,y+114,x+34,y+81)
    for(let i=-7;i<=7;i++){
      const at=800+i*66
      ellipse(c,at,y+44,31,33,'#03435466','#48bbba96',3)
      ellipse(c,at,y+44,23,24,null,'#39d0e084',2)
      poly(c,'#75fff5',at-5,y+71,at,y+62,at+5,y+71,at,y+81)
    }
    side(c,()=>{
      poly(c,'#c49458',x+5,y+23,x+178,y+40,x+98,y+57,x+143,y+92,x+52,y+82)
      poly(c,'#fff5b6',x+9,y+28,x+156,y+40,x+77,y+51,x+113,y+71,x+52,y+72)
      poly(c,'#3b7983',x+30,y+41,x+98,y+42,x+53,y+50,x+87,y+63,x+51,y+61)
      poly(c,'#efa767',x+52,y+76,x+87,y+76,x+72,y+135)
      poly(c,sky,x+60,y+77,x+82,y+77,x+72,y+117)
    })
    // Pale jade floor. Its luminous top edge is the actual collision surface.
    c.fillStyle=grad(c,y,39,'#fffde9','#abffff','#62cfd9','#1b8596','#083d51')
    c.fillRect(x,y,span,39)
    c.fillStyle=grad(c,y+32,11,'#fff8bc','#efbd6d','#6f4622')
    c.fillRect(x,y+32,span,11)
    for(let j=1;j<12;j++){
      const u=x+span*j/12
      poly(c,'#1e63766e',u,y,u+2,y,u+5+(j-6)*3,y+25,u+(j-6)*3,y+25)
    }
    c.fillStyle='#efffff'
    c.fillRect(x,y,span,5)
    c.fillStyle='#d4fff5'
    c.fillRect(x+8,y+26,span-16,2)
    // Moon crest with gold wings under the central collision plane.
    side(c,()=>{
      poly(c,ink,508,y+21,800,y+21,800,y+118,592,y+64)
      poly(c,grad(c,y+22,65,gold,'#b77b39','#fff2a0'),527,y+26,800,y+26,800,y+109,601,y+60)
      poly(c,jade,564,y+33,800,y+33,800,y+99,615,y+57)
      poly(c,gold,590,y+43,791,y+50,751,y+76,748,y+58)
      poly(c,sky,625,y+54,745,y+67,749,y+83)
    })
    c.save()
    c.translate(800,y+63)
    for(let j=0;j<12;j++){
      c.rotate(PI/6)
      poly(c,gold,0,-62,13,-38,0,-25,-13,-38)
    }
    ellipse(c,0,0,46,46,ink,gold,4)
    ellipse(c,0,0,38,38,'#087485','#32eaef',2)
    ellipse(c,0,0,29,29,'#fff8c7')
    ellipse(c,7,-7,26,26,'#087485')
    poly(c,sky,5,-19,10,-5,21,0,10,4,5,19,0,5,-12,0,0,-4)
    c.restore()
  }
  let still
  function paintBackground(c){
    const image=B.images?.['zhao-sea']
    const img=image?.complete && image.naturalWidth ? image : null
    if(!still||still.img!==img){
      const plate=c.canvas.ownerDocument?.createElement('canvas')||new OffscreenCanvas(1600,900)
      plate.width=1600;plate.height=900
      const pen=plate.getContext('2d')
      horizon(pen,img)
      terrace(pen)
      still={plate,img}
    }
    c.drawImage(still.plate,0,0)
  }
  function spray(c,x,t,h){
    const y=water+heightOffset(t),w=100
    const top=y-h
    glow(c,x,y-h*.4,189,h*.74,'#00eaff8f')
    const col=grad(c,top,h+182,'#ceffffd1','#27deffbc','#1297ec82','#007fcb00')
    c.beginPath()
    c.moveTo(x-w,892)
    c.quadraticCurveTo(x-35,y-h*.45,x-w,top)
    c.quadraticCurveTo(x,top+38,x+w,top)
    c.quadraticCurveTo(x+35,y-h*.45,x+w,892)
    c.fillStyle=col
    c.fill()
    for(let j=0;j<19;j++){
      const f=(j*.772+t*2.2)%1
      const u=x+(j-9)*10+sin(4*f+j)*5
      const v=y+110-f*(h+91)
      c.strokeStyle=j%2?'#defeffae':'#49dfffaf'
      c.lineWidth=j%4+1
      c.beginPath()
      c.moveTo(u,v)
      c.quadraticCurveTo(u+2,v-16,u+cos(j)*4,v-42)
      c.stroke()
    }
    ellipse(c,x,top,w+7,17,'#55f9ff6e','#eaffffec',5)
    for(let j=0;j<29;j++){
      const s=6+4*sin(t*11+j*3)
      ellipse(c,x+97*cos(t+j*2.41),top+14*sin(t+j*2.41),s*1.5,s,'#f1ffffb8')
    }
    for(let j=0;j<59;j++){
      const f=(t*1.8+j*.213)%1
      const u=x+(j%2?1:-1)*(14+72*abs(sin(j*33))+76*f)
      const v=top+161*f*f-(66+137*abs(sin(j*91)))*f
      ellipse(c,u,v,5-3*f,8-5*f,j%3?'#baf8ffdc':'#ffffffd6')
    }
  }
  const heightOffset=t=>5*sin(18*t)
  function fountain(c,x,t,showcase){
    const clock=phase(t)
    const u=clock-start
    const ready=u>=-2&&u<0
    const active=u>=0&&u<length
    const y=water+3
    if(!ready&&!active&&!showcase)return
    c.save()
    const scale=showcase?.57:active?min(1,.24+u*7,(length-u)*5):0
    if(scale>0){
      // The jet sits behind the fighters, with a bright cap on either rim.
      c.save()
      c.globalAlpha=showcase?.8:clamp(scale*2)
      c.beginPath()
      c.rect(x-196,180,392,water-181)
      c.rect(x<800?0:1600-edge,water-1,edge,224)
      c.clip()
      spray(c,x,t,302*scale)
      c.restore()
    }
    const shine=ready?1+u*.5:1
    glow(c,x,y,range+12,55,ready?'#ffce2d9e':'#74fffee5')
    ellipse(c,x,y,range,16,null,ready?gold:sky,3.5)
    ellipse(c,x,y,range-13,11,null,'#ffffffcf',2)
    if(ready){
      const rise=(t*1.65)%1
      c.globalAlpha=1-rise*.8
      ellipse(c,x,y-105*rise,range-35*rise,14,null,gold,3)
      c.globalAlpha=1
      c.lineWidth=5
      c.strokeStyle=gold
      c.beginPath()
      c.arc(x,y-57,31,-PI*.5,tau*shine-PI*.5)
      c.stroke()
    }
    if(ready||showcase||active){
      const v=y-53-8*sin(t*10)
      for(let k=0;k<2;k++){
        const at=v-k*15
        poly(c,ink,x-25,at+3,x,at-13,x+25,at+3,x+25,at+18,x,at+3,x-25,at+18)
        poly(c,ready?gold:'#c1ffff',x-21,at+5,x,at-9,x+21,at+5,x+21,at+12,x,at-2,x-21,at+12)
      }
    }
    c.restore()
  }
  function paint(c,t=0,game){
    c.save()
    paintBackground(c)
    if(!game?.inLesson)for(const x of jets)fountain(c,x,t,!game)
    for(let j=0;j<45;j++){
      const phase=(t*.09+j*.671)%1,x=j*379%1600+11*sin(t+7*j)
      const y=687-579*phase
      c.globalAlpha=.61*sin(PI*phase)
      const s=1+j%3
      ellipse(c,x,y,s,s,j%5?sky:gold)
    }
    c.restore()
  }
  function front(c,t=0){
    c.save()
    const shade=grad(c,764,136,'#051c3400','#0736558c','#071b34d9')
    c.fillStyle=shade
    c.fillRect(0,764,1600,136)
    for(let j=0;j<9;j++){
      const y=825+14*j,x=-150
      c.beginPath()
      c.moveTo(x,y)
      for(let i=0;i<=64;i++){
        const z=i*26
        c.lineTo(z,y+13*cos(z*.014+j*.9+t*2)+21*sin(z*.009-t+j*.3))
      }
      c.lineWidth=j%3+1
      c.strokeStyle=j%3?'#42cdda52':'#e0feff7a'
      c.stroke()
    }
    for(let i=0;i<15;i++){
      const s=(t*.113+i*.76)%1, x=(i%2?1567:33)+51*sin(t*.93+13*i)
      ellipse(c,x,858-351*s,2+i%7,2+i%7,'#61e2ff2d','#bdffff60',1.6)
    }
    c.restore()
  }
  B.stages.push({
    id:'tide',name:'潮生月殿',caption:'涌泉助跳',
    hint:'两侧金环亮起 2 秒后涌泉升空。跳入水柱能借力返场，保留剩余跳跃。',
    platforms:[{x:edge,y:water,w:span}],react,paint,front
  })
})()
