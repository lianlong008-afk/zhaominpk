(() => {
  'use strict'
  const B=globalThis.Brawl
  B.dangerAt=100
  // Both drawing paths and the status cards read the same instantaneous state.
  B.faceState=f=>{
    if(!f || f.stocks===0 || f.respawn) return ''
    if(f.action==='hit' || f.action==='caught' || f.stun>0) return '-hit'
    if(f.action==='ult' || f.action==='throw') return '-awake'
    return f.damage>=B.dangerAt ? '-danger' : ''
  }

  // Backlight, middle tone, rim, portrait width and horizontal composition.
  // All panels are laid out in a common 1600 × 900 coordinate space.
  const looks={
    tim:   ['#093077','#127cff','#6cffff',1080,-90],
    bao:   ['#68011a','#d41e13','#ffad53',1080,-135],
    lin:   ['#672007','#eb8308','#ffee66',1040,-107],
    he:    ['#00443d','#009d89','#54ffcf',1060,-124],
    tomato:['#800827','#f33921','#ffc045',1010,-137],
    luo:   ['#390860','#773ced','#dd9cff',1040,-102],
    tiger: ['#68200e','#f7640e','#ffdf55',1050,-112],
    bunny: ['#640b54','#c61878','#ff95f1',1060,-108],
    zhao:  ['#08226b','#057dde','#65faff',953,-78],
  }
  const unit=t=>Math.min(1,Math.max(0,t))
  const rush=t=>1-(1-unit(t))**4
  const tau=Math.PI*2
  const frac=x=>x-Math.floor(x)
  const noise=i=>frac(Math.sin(i*12.9898+4.178)*43758.5453)
  function path(c,...p){
    c.beginPath()
    c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1])
  }
  function poly(c,fill,...p){
    path(c,...p)
    c.closePath()
    c.fillStyle=fill
    c.fill()
  }
  function ray(c,color,w,...p){
    path(c,...p)
    c.lineWidth=w
    c.strokeStyle=color
    c.stroke()
  }
  function halo(c,x,y,r,color){
    const light=c.createRadialGradient(x,y,0,x,y,r)
    light.addColorStop(0,color)
    light.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=light
    c.fillRect(x-r,y-r,r*2,r*2)
  }
  function ring(c,x,y,r,w,ink,start=0,end=tau){
    c.beginPath()
    c.arc(x,y,r,start,end)
    c.lineWidth=w
    c.strokeStyle=ink
    c.stroke()
  }
  // Visual signatures behind the fighter, independent of the gameplay hitboxes.
  function sigil(c,id,t,rim){
    c.save()
    c.translate(448,436)
    c.globalCompositeOperation='lighter'
    const ink=rim+'88'
    switch(id){
      case 'tim':
        c.rotate(t*.4)
        for(const r of [322,337,360,422]) ring(c,0,0,r,2,ink)
        for(let i=0;i<72;i++){
          c.rotate(tau/72)
          ray(c,ink,i%6?2:8,0,360,0,i%6?372:394)
          if(i%9===0) ray(c,rim,8,0,322,155,245)
        }
        break
      case 'bao':
        for(let i=0;i<14;i++){
          c.rotate(.45)
          const p=[175,0,276,26,370,-24,398,-12,540,-48,709,22]
          ray(c,'#ff4a0944',22,...p)
          ray(c,ink,5,...p)
          ray(c,ink,2,398,-12,435,66,478,80,582,201)
        }
        break
      case 'lin':
        for(let i=0;i<25;i++){
          const x=i*66-517-60*t
          const y=210-i*19+Math.sin(i*.85)*100
          const h=55+144*noise(i)
          c.fillStyle=rim+'77'
          c.fillRect(x,y-h*.5,34,h)
          c.fillRect(x+15,y-h*.5-42,4,h+84)
        }
        ray(c,rim,12,-550,230,-232,-12,112,75,346,-183,421,-111,624,-356)
        poly(c,rim,624,-356,591,-250,543,-309)
        break
      case 'he':
        c.rotate(-t*.67)
        for(let i=0;i<3;i++){
          c.rotate(Math.PI/3)
          c.beginPath()
          c.ellipse(0,0,524,242,0,0,tau)
          c.lineWidth=4
          c.strokeStyle=ink
          c.stroke()
          const a=t*3+i
          halo(c,524*Math.cos(a),242*Math.sin(a),54,rim)
        }
        break
      case 'tomato':
        for(let i=0;i<24;i++){
          c.rotate(tau/24)
          const d=362+noise(i)*161
          poly(c,ink,-20,245,7,d,25,271,0,180)
          ring(c,55,d+70,7+noise(i+2)*34,6,ink)
        }
        break
      case 'luo':
        c.rotate(-.1)
        ray(c,ink,16,-481,-155,0,-275,481,-155)
        for(const x of [-396,396]){
          ray(c,ink,6,x-133,81,x,-174,x+133,81,x-133,81)
          ring(c,x,44,140,14,ink,.27,Math.PI-.27)
          ring(c,x,-174,21,9,rim)
        }
        break
      case 'tiger':
        c.rotate(-.3)
        for(let i=0;i<6;i++){
          const x=i*300-750+340*t
          poly(c,ink,x,-600,x+156,0,x,-35,x-180,-600)
          poly(c,ink,x-180,600,x,-35,x+156,0,x,600)
        }
        break
      case 'bunny':
        for(let i=0;i<81;i++){
          const amp=25+355*Math.abs(Math.sin(i*.13+t)*Math.cos(i*.36-t*2))
          c.fillStyle=ink
          c.fillRect(i*22-540,-amp,11,2*amp)
        }
        for(let i=0;i<3;i++) ring(c,0,0,300+90*frac(t+i/3),4,ink)
        break
      case 'zhao':
        for(let i=0;i<5;i++) {
          const a=i*1.253+t*1.43
          const r=336+i*31
          ring(c,0,0,r,i%2?4:10,ink,a,a+1.93)
          halo(c,r*Math.cos(a),r*Math.sin(a),66,rim)
          for(let j=0;j<13;j++) {
            const b=a-j*.081, d=r+noise(i+j)*47
            ring(c,d*Math.cos(b),d*Math.sin(b),3+noise(i*13+j)*10,2,ink)
          }
        }
        break
    }
    c.restore()
  }
  function field(c,id,t,shade,base,rim){
    c.fillStyle='#050618'
    c.fillRect(0,0,1600,900)
    const bg=c.createLinearGradient(0,0,1600,450)
    for(const [u,color] of [[0,shade],[.32,base],[.61,shade],[1,'#080621']]) bg.addColorStop(u,color)
    c.fillStyle=bg
    c.fillRect(0,0,1600,900)
    halo(c,425,417,570,rim)
    sigil(c,id,t,rim)
    poly(c,'#05051b77',674,900,950,0,1600,0,1600,900)
    poly(c,base+'6a',609,900,982,0,1031,0,698,900)
    poly(c,rim+'aa',609,900,982,0,991,0)
    c.save()
    c.translate(537,436)
    for(let i=1;i<148;i++){
      const v=noise(i+147)
      const d=frac(v+t*(.22+noise(i)*.78))*790
      const w=i%9===0?31:v*4
      c.rotate(2.39996)
      poly(c,i%6===0?rim+'99':i%7===0?'#ffffff99':base+'80',183+d,0,712+d,w,1920+d,w*3)
    }
    c.restore()
    halo(c,882,328,376,base+'77')
  }
  function lettering(c,ch,t,rim,base,strip){
    const title=B.images[ch.id+'-title']
    const on=rush((t-.115)/.292)
    if(!on) return
    c.save()
    const water=ch.id==='zhao'
    c.translate((water?1190:1144)+(1-on)*371,strip?428:497)
    c.rotate(-.075)
    const scale=(1.19-.19*on)*(strip ? .93 : 1)*(water?.92:1)
    c.scale(scale,scale)
    c.globalAlpha*=unit(on*2)
    // Handwritten gold lettering on a slashed ink field.
    poly(c,'#060619cc',-531,147,-377,-117,558,-184,492,79)
    for(let i=0;i<39;i++){
      const y=noise(i)*250-105
      poly(c,'#06061985',-375-noise(i+7)*164-y*.3,y,535,y-96,400,y-51)
    }
    ray(c,rim,3,-297,153,551,92)
    poly(c,'#fffac1',-368,157,439,89,240,114)
    if(title?.naturalWidth){
      const w=766,h=w*title.naturalHeight/title.naturalWidth
      c.shadowColor='#00000e'
      c.shadowBlur=13
      c.shadowOffsetY=10
      c.drawImage(title,-w*.5,-h*.5,w,h)
      c.shadowColor='transparent'
    } else if(ch.id==='zhao') {
      c.save()
      c.transform(1,0,-.15,1,0,0)
      c.font='1000 184px KaiTi,STKaiti,"Microsoft YaHei",sans-serif'
      c.lineJoin='round'
      c.textAlign='center'
      c.lineWidth=21
      c.strokeStyle='#060f31'
      c.strokeText(ch.ultimate,0,64,756)
      c.lineWidth=4
      c.strokeStyle='#fff9bd'
      c.strokeText(ch.ultimate,0,64,756)
      const metal=c.createLinearGradient(0,-106,0,65)
      for(const [offset,color] of [[0,'#ffffd2'],[.47,'#fff65c'],[.66,'#ffae27'],[1,'#ffef8a']]) metal.addColorStop(offset,color)
      c.fillStyle=metal
      c.fillText(ch.ultimate,0,64,756)
      c.restore()
    } else {
      c.fillStyle='#ffe06a'
      c.font='900 172px "Microsoft YaHei",sans-serif'
      c.textAlign='center'
      c.fillText(ch.ultimate,0,62)
    }
    c.translate(-9,-182)
    c.transform(1,0,-.18,1,0,0)
    const name=ch.name
    c.font='900 48px "Microsoft YaHei",sans-serif'
    const width=Math.ceil(c.measureText(name).width)+58
    const x=-(width+148)/2
    poly(c,'#090b20',x,-37,x+width+148,-37,x+width+148,36,x,36)
    c.fillStyle='#ffe14e'
    c.fillRect(x,-37,139,73)
    c.textAlign='center'
    c.fillStyle='#161126'
    c.font='900 42px "Microsoft YaHei",sans-serif'
    c.fillText('觉 醒',x+69,15)
    c.font='900 48px "Microsoft YaHei",sans-serif'
    c.fillStyle='#ffffff'
    c.fillText(name,x+139+width/2,17)
    for(let j=0;j<3;j++){
      c.fillStyle=j===0?rim:base
      c.fillRect(x+155+width+j*19,-37,11,73)
    }
    c.restore()
  }
  function sparks(c,t,rim){
    c.save()
    c.globalCompositeOperation='lighter'
    for(let i=0;i<86;i++){
      const x=frac(noise(i+27)+t*(noise(i+5)+.15)*.27)*1850-175
      const y=noise(i+15)*1110-240+106*t-x*.091
      if((x>109 && x<614 && y<570) || (x>787 && y>166 && y<604)) continue
      const w=1+noise(i+11)**4*7
      const l=w*(2+noise(i)*9)
      poly(c,i%4?rim+'ac':'#ffdb64',x,y,x+l,y-w-l*.18,x+l*.72,y+w-l*.133)
    }
    const x=(t-.3)*2390+743, y=763-x*.099
    halo(c,x,y,72,rim+'cc')
    poly(c,'#ffffdf',x-282,y+28,x,y-6,x+230,y-23,x,y+5)
    c.restore()
  }
  // The wardrobe, cinematic and battle rig all use one expression texture.
  // The five outfit atlases differ slightly in collar and palm placement.
  const offsets=[[0,0],[31,-10],[31,-10],[15,-3],[15,-3]]
  B.drawZhaoPortrait=(c,skin,t)=>{
    const uniform=B.images['zhao-awake'+(skin?'-'+skin:'')]
    const face=B.images['zhao-head-awake']||B.images['zhao-head']
    if(!face?.naturalWidth||!uniform?.naturalWidth)return
    const [dx,dy]=offsets[skin]
    c.save()
    c.translate(dx,dy)
    // Only draw the torso, collar, extended arm and the ribbon of water.
    c.save()
    path(c,-dx,273,174,254,188,247,249,218,291,222,309,266,
      362,249,406,264,421,134,630,120,630,650,-dx,650)
    c.closePath()
    c.clip()
    c.drawImage(uniform,-dx,-dy,630,630)
    c.restore()
    c.save()
    c.shadowColor='#08244666'
    c.shadowBlur=7
    c.shadowOffsetY=4
    c.drawImage(face,83,1,280,316)
    c.restore()
    // Follow the fine wet highlights down both cheeks, then turn the tears
    // into the two larger cascades at the collar.
    const streams=[
      [221,160,208,174,215,200,207,236,202,263,231,281,211,316],
      [319,159,330,178,336,189,332,215,330,245,296,275,303,317]
    ]
    c.lineCap='round'
    for(let j=0;j<2;j++){
      const [x,y,ax,ay,bx,by,cx,cy,ex,ey,fx,fy,gx,gy]=streams[j]
      c.beginPath()
      c.moveTo(x,y)
      c.bezierCurveTo(ax,ay,bx,by,cx,cy)
      c.bezierCurveTo(ex,ey,fx,fy,gx,gy)
      if(j)c.bezierCurveTo(308,364,370,449,433,425)
      const water=c.createLinearGradient(x,y,x,318)
      water.addColorStop(0,'#9dffff55')
      water.addColorStop(.65,'#18c7ecaa')
      water.addColorStop(1,'#33cde325')
      c.lineWidth=6
      c.strokeStyle=water
      c.stroke()
      c.setLineDash([7,13,4,21,14,12])
      c.lineDashOffset=-t*249+j*16
      c.lineWidth=2.1
      c.strokeStyle='#e4ffffe0'
      c.stroke()
      c.setLineDash([])
      halo(c,x,y,8+2*Math.sin(16*t),'#a5ffffbd')
      const u=frac(t*2.25+.5*j)
      B.tearDrop?.(c,cx+(j?1:-1)*(6+u*19),cy+77*u*u,2.7+u*1.9,.07)
    }
    c.globalCompositeOperation='lighter'
    halo(c,480,258,127,'#57ecff4f')
    for(let j=0;j<4;j++){
      const z=frac(t*1.6+j*.25)
      c.globalAlpha=.78*(1-z)
      c.beginPath()
      c.ellipse(477,246,75+109*z,94+125*z,.47,1.23+j*1.51,2.63+j*1.51)
      c.strokeStyle='#9bffff'
      c.lineWidth=4-3*z
      c.stroke()
    }
    c.restore()
  }
  function spray(c,t){
    for(let i=0;i<34;i++){
      const u=frac(noise(i)+t*.91)
      const x=(i%2?1450:147)+(noise(i+5)-.5)*440+95*u
      const y=902-u*(521+342*noise(i+21))+u*u*203
      if((x>158 && x<632 && y<635) || x>820 && y<625) continue
      B.tearDrop?.(c,x,y,3+noise(i+13)*12,2.68-.39*noise(i))
    }
  }
  function panel(c,ch,t,tile,strip,flip){
    const [shade,base,rim,w,x]=looks[ch.id]
    const skin=ch.id==='zhao'?ch.skin||0:0
    const portrait=B.images[ch.id+'-awake'+(skin?'-'+skin:'')]
    const enter=rush(t/.238)
    const leave=unit((t-.824)/.176)**3
    const span=(tile?447:390)*(enter-leave)
    const slope=tile?0:55
    c.save()
    if(flip){c.translate(1600,0);c.scale(-1,1)}
    const top=450-span, bottom=450+span
    path(c,0,top+slope,1600,top-slope,1600,bottom-slope,0,bottom+slope)
    c.closePath()
    c.clip()
    field(c,ch.id,t,shade,base,rim)
    if(portrait?.naturalWidth){
      const width=w*(1+t*.076+(1-enter)*.16)
      const h=width*portrait.naturalHeight/portrait.naturalWidth
      const y=(tile?24:strip?132:109)+(ch.id==='zhao'?21-offsets[skin][1]*1.5:0)
      const left=x-475*(1-enter)-t*31+leave*160-(skin?(skin<=2?45:23):0)
      if(ch.id==='zhao'){
        c.save()
        c.translate(left,y-28*t)
        c.scale(width/630,width/630)
        B.drawZhaoPortrait(c,skin,t)
        c.restore()
      }else c.drawImage(portrait,left,y-28*t,width,h)
    }
    const vignette=c.createLinearGradient(0,0,0,900)
    vignette.addColorStop(0,'#05071988')
    vignette.addColorStop(.21,'#05071900')
    vignette.addColorStop(.71,'#05071900')
    vignette.addColorStop(1,'#030416ed')
    c.fillStyle=vignette
    c.fillRect(0,0,1600,900)
    if(ch.id==='zhao') spray(c,t)
    if(flip){
      c.save()
      c.translate(2288,0)
      c.scale(-1,1)
      lettering(c,ch,t,rim,base,strip)
      c.restore()
    } else lettering(c,ch,t,rim,base,strip)
    sparks(c,t,rim)
    for(const y of [top,bottom]){
      ray(c,base+'b0',26,0,y+slope,1600,y-slope)
      ray(c,rim,12,0,y+slope,1600,y-slope)
      ray(c,'#fffdea',6,0,y+slope,1600,y-slope)
    }
    c.restore()
  }
  B.drawAwakening=(c,fighters,progress,options={})=>{
    const n=fighters.length
    const t=options.reduced ? .52 : unit(progress)
    c.save()
    c.globalAlpha=options.reduced?unit(Math.min(progress,1-progress)*10):unit(Math.min(t,1-t)*12)
    c.fillStyle='#020314ec'
    c.fillRect(0,0,1600,900)
    for(let i=0;i<n;i++){
      c.save()
      const strip=n===2 || (n===3 && i===0)
      if(strip){
        // Full-width face-off. Crop only the portrait edges, never stretch it.
        const y=i*450
        c.beginPath()
        c.rect(0,y,1600,450)
        c.clip()
        c.translate(0,y-144)
      } else if(n>=3){
        const j=i+(n===3?1:0)
        c.translate(j%2*800,(j>>1)*450)
        c.scale(.5,.5)
      }
      panel(c,fighters[i].char,t,n>=3 && !strip,strip,n===2 && i===1)
      c.restore()
    }
    if(n===2 || n===3){
      ray(c,'#fff4a1',7,0,450,1600,450)
      ray(c,'#ffffff',3,0,450,1600,450)
    }
    c.restore()
  }
})()
