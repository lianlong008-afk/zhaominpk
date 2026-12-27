// Presentation only. Real-time seconds never advance the simulation clock or the replay tape.
(() => {
  'use strict'
  const B = globalThis.Brawl
  const ink='#080d29', ivory='#fffce8', yellow='#ffdc22'
  const {sin,cos,PI}=Math
  const clamp=t=>Math.max(0,Math.min(1,t))
  const out=t=>1-(1-clamp(t))**4
  const frac=x=>x-Math.floor(x)
  const noise=i=>frac(sin(i*97.641)*1418.265)
  function poly(c,color,...p){
    c.beginPath()
    c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.closePath()
    c.fillStyle=color
    c.fill()
  }
  function ramp(c,y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k))
    return g
  }
  function text(c,value,x,y,size,w,color,stroke=0){
    c.save()
    c.translate(x,y)
    c.transform(1,0,-.13,1,0,0)
    c.font='1000 '+size+'px "Arial Black","Microsoft YaHei","PingFang SC",sans-serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.lineJoin='round'
    if(stroke){
      c.strokeStyle=ink
      c.lineWidth=stroke
      c.strokeText(value,0,stroke*.31,w)
      c.strokeText(value,0,0,w)
    }
    c.fillStyle=color
    c.fillText(value,0,0,w)
    c.restore()
  }

  // Eye alignment across the nine hand-painted cutouts. Zhao's wardrobe uses the
  // same five fitted jackets and facial artwork as her in-match awakening.
  const eyes=[.342,.455,.475,.403,.393,.397,.36,.371,.39]
  function portrait(c,ch,x,y,h,flip,t){
    const img=B.images?.[ch.id+'-awake']
    if(!img?.naturalWidth)return
    c.save()
    c.translate(x,y)
    if(flip)c.scale(-1,1)
    if(ch.id==='zhao'&&B.drawZhaoPortrait){
      const r=h/550
      c.scale(r,r)
      c.translate(-265,-155)
      B.drawZhaoPortrait(c,ch.skin||0,t)
    }else{
      const w=h*img.naturalWidth/img.naturalHeight
      c.drawImage(img,-w*eyes[ch.i],-h*.265,w,h)
    }
    c.restore()
  }
  function rays(c,x,y,t,strength){
    c.save()
    c.translate(x,y)
    c.globalAlpha*=strength
    for(let j=0;j<65;j++){
      const a=j*2*PI/65,u=frac(noise(j+17)+t*.7),r=155+u*750,w=(1+noise(j+2)**3*13)
      c.save()
      c.rotate(a)
      poly(c,j%5?'#fffefa77':'#ffffff',r,0,r+18+w*29,-w,r+68,w*.35)
      c.restore()
    }
    c.restore()
  }
  function panel(c,f,n,x,t,mode){
    const ch=f.char,w=1600/n,l=x-w/2,r=x+w/2
    const slide=1-out((t-.025*f.index)/.245)
    const flip=x>800
    const move=(slide*1.05-clamp((t-.829)/.171)**3)*(f.index%2?1:-1)
    const skew=64
    const hue=ch.color
    c.save()
    c.translate(0,960*move)
    poly(c,ink,f.index?l+skew:0,0,r+skew,0,f.index===n-1?1600:r-skew,900,l-skew,900)
    c.clip()
    c.fillStyle=ramp(c,0,900,ink,hue,hue,ink)
    c.fillRect(l-skew,0,w+skew*2,900)
    const head=x+(n===2?(flip?59:-59):15)
    rays(c,head,314,t,.95)
    for(let k=0;k<12;k++){
      const y=900*noise(k),s=10+noise(k+7)*76
      poly(c,k%2?'#ffffff22':'#13042a29',l-90,y,l-90,y+s,r+92,y-154)
    }
    portrait(c,ch,head,319,(n===2?930:n===3?830:758)*(1+.061*t),flip,t)
    c.fillStyle=ramp(c,470,408,'#07082300','#0708238f','#080d29')
    c.fillRect(l-skew,470,w+skew*2,430)
    const y=680+(1-out((t-.13)/.18))*182
    const seat=f.boss?'BOSS':!f.index?'1P':mode==='local'&&f.index===1?'2P':'CPU '+(f.index-(mode==='local'?1:0))
    const tx=x-30
    c.save()
    c.translate(tx,y)
    c.rotate(-.062)
    poly(c,hue,-112,52,unitWidth(w),52,120,61,-140,64)
    poly(c,ink,-164,-110,165,-110,154,-62,-176,-62)
    poly(c,f.boss?'#75fbff':yellow,-164,-110,-36,-110,-47,-62,-176,-62)
    text(c,seat,-104,-85,28,112,ink)
    text(c,ch.alias,58,-85,25,171,ivory)
    text(c,ch.name,0,-2,n===2?95:72,w-93,ivory,13)
    c.restore()
    if(f.index>0){
      poly(c,ink,l+skew,0,l+skew+19,0,l-skew+19,900,l-skew,900)
      poly(c,ivory,l+skew+5,0,l+skew+13,0,l-skew+11,900,l-skew+2,900)
    }
    c.restore()
  }
  const unitWidth=w=>Math.min(234,w*.41)
  function versus(c,x,t,small){
    const start=out((t-.128)/.134),size=(small?.59:1)*(.48+.52*start+sin(start*PI)*.44)
    c.save()
    c.globalAlpha*=start
    c.translate(x,455)
    c.scale(size,size)
    c.rotate(-.10)
    poly(c,ivory,-151,46,-106,-55,-87,-48,-54,-123,-15,-82,50,-151,32,-84,161,-122,108,-47,153,-53,95,-11,187,-12,117,22,120,56,75,52,32,124,-11,76,-98,136,-73,75,-192,103,-116,31)
    poly(c,ink,-139,63,-95,-86,30,-77,89,-106,82,-72,157,-82,85,72,-39,60,-72,93,-63,69)
    poly(c,'#ff3154',-126,116,10,-111,80,-111,35,-32,130,-45,-44,116,-7,41)
    text(c,'VS',0,9,163,221,ramp(c,-80,165,'#fffdd9',yellow,'#ff8a0e'),17)
    c.restore()
  }
  function opening(c,g,t,mode){
    const n=g.fighters.length
    c.fillStyle='rgba(8,13,41,'+(1-clamp((t-.855)/.145))+')'
    c.fillRect(0,0,1600,900)
    g.fighters.forEach((f,i)=>panel(c,f,n,1600*(i+.5)/n,t,mode))
    c.globalAlpha*=1-clamp((t-.81)/.12)
    for(let i=1;i<n;i++)versus(c,1600*i/n+9,t,n!==2)
    c.translate(800,56-94*(1-out(t/.21)))
    poly(c,ink,-277,-59,287,-59,213,32,-231,32)
    for(let j=0;j<3;j++){
      poly(c,yellow,-291+j*18,-55,-281+j*18,-55,-232+j*18,17,-242+j*18,17)
      poly(c,yellow,291-j*18,-55,281-j*18,-55,232-j*18,17,242-j*18,17)
    }
    text(c,g.stage.name,0,-10,43,360,ivory)
  }
  function finish(c,g,t,ko,hit,view){
    const ch=g.fighters[g.winner].char
    const loser=g.fighters[ko.index].char
    const scale=view.z??1
    const x0=hit?hit.x*scale+(view.x||0):800
    const y0=hit?hit.y*scale+(view.y||0):514
    const x1=ko.x*scale+(view.x||0),y1=ko.y*scale+(view.y||0)
    const u=out(t/.28),turn=x1<800
    const x=x0+(x1-x0)*u,y=y0+(y1-y0)*u
    c.fillStyle='rgba(10,7,39,'+(.28+.57*out(t/.3))+')'
    c.fillRect(0,0,1600,900)
    const a=Math.atan2(y1-y0,x1-x0)
    c.save()
    c.translate(x0,y0)
    c.rotate(a)
    const d=Math.hypot(x1-x0,y1-y0)*u
    poly(c,'#ff166ba1',0,0,d,-108,d,108)
    poly(c,yellow,0,0,d,-44,d,44)
    poly(c,ivory,0,0,d,-14,d,14)
    c.restore()
    rays(c,x,y,t,.9)
    for(let j=0;j<3;j++){
      const p=clamp(t*1.6-j*.074)
      c.beginPath()
      c.arc(x,y,out(p)*875,0,2*PI)
      c.lineWidth=22*(1-p)+1
      c.strokeStyle='rgba(255,244,185,'+(1-p)+')'
      c.stroke()
    }
    const punch=out((t-.075)/.23),stamp=out((t-.14)/.18)
    c.save()
    if(turn){c.translate(1600,0);c.scale(-1,1)}
    c.translate((punch-1)*942,0)
    poly(c,ramp(c,0,900,ink,ch.color,ink),0,0,970,0,611,900,0,900)
    poly(c,ivory,962,0,980,0,619,900,608,900)
    rays(c,417,320,t,.72)
    portrait(c,ch,375,292,1000,false,t)
    c.restore()
    c.save()
    c.translate(turn?481:1119,407)
    c.rotate(-.105)
    const z=1+(1-stamp)*1.3+.025*t
    c.scale(z,z)
    c.globalAlpha*=stamp
    poly(c,'#f9224b',-410,-32,347,-224,189,-94,455,-146,289,49,416,31,-341,192,-185,77,-471,134)
    text(c,'KO!',0,0,325,700,ramp(c,-155,272,'#fffcec',yellow,'#ff8c12'),35)
    c.restore()
    c.globalAlpha*=punch
    c.translate(0,700+(1-punch)*264)
    poly(c,ink,0,-18,1600,-64,1600,129,0,177)
    poly(c,yellow,0,-22,1600,-69,1600,-59,0,-10)
    text(c,ch.name,turn?1200:400,54,94,610,ivory)
    text(c,loser.name+'  出局',turn?395:1205,54,56,630,yellow)
  }
  B.createClimax=(game,options={},mode='solo')=>{
    const skip=game.training||mode==='replay'||options.cinema===false||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let shot=skip?'':'vs',age=0,ko
    const hits=[]
    return {
      get active(){return !!shot},
      skip(){shot=''},
      push(events){
        if(skip)return
        for(const e of events)if(e.type==='hit')hits[e.target]={x:e.x,y:e.y,at:game.elapsed}
        if(!game.over||game.winner<0||ko)return
        ko=events.find(e=>e.type==='ko'&&!game.fighters[e.index]?.stocks)
        if(ko){shot='ko';age=0}
      },
      draw(c,dt,view={x:0,y:0,z:1}){
        if(!shot)return
        const duration=shot==='vs'?1.35:1.05
        age+=Math.max(0,dt)
        c.save()
        if(shot==='vs')opening(c,game,clamp(age/duration),mode)
        else{
          const last=hits[ko.index]
          finish(c,game,clamp(age/duration),ko,last&&game.elapsed-last.at<=2?last:null,view)
        }
        c.restore()
        if(age>=duration-1e-9)shot=''
      }
    }
  }
})()
