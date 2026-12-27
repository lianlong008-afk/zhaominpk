(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const ink = '#090f2e', paper = '#fffdf0', gold = '#ffda26'
  const colors = ['#2ddaff','#ff536e','#ffd432','#80f496']
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const clamp = (v, min, max) => Math.max(min, Math.min(max,v))
  const family = '"Arial Black", "Microsoft YaHei", "PingFang SC", sans-serif'

  function poly(c, color, points, width = 0, border = ink) {
    c.beginPath()
    c.moveTo(points[0],points[1])
    for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1])
    c.closePath()
    if (width) {
      c.lineWidth = width
      c.strokeStyle = border
      c.stroke()
    }
    c.fillStyle = color
    c.fill()
  }

  function text(c, label, x, y, size, color, maxWidth, align = 'center', border = 0, italic = false) {
    c.font = (italic ? 'italic ' : '')+'900 '+size+'px '+family
    c.textAlign = align
    c.textBaseline = 'middle'
    if (border) {
      c.lineWidth = border
      c.strokeStyle = ink
      c.strokeText(label,x,y,maxWidth)
    }
    c.fillStyle = color
    c.fillText(label,x,y,maxWidth)
  }

  function clock(c,game) {
    const time = Math.ceil(game.remaining)
    const urgent = !game.training && time<=10
    const label = game.training ? '∞' : Math.floor(time/60)+':'+String(time%60).padStart(2,'0')
    const rim = [697,15,903,15,886,76,714,76]
    poly(c,paper,rim,13)
    poly(c,ink,rim,5,paper)
    for(const dir of [-1,1]) {
      const anchor = 800+dir*94
      poly(c,dir===1 ? colors[1] : colors[0],
        [anchor,22,anchor-dir*11,22,anchor-dir*24,69,anchor-dir*13,69])
    }
    text(c,label,800,47,game.training ? 58 : 45,urgent ? colors[1] : paper,128,'center',0,true)
  }

  const panel = [7,0,356,0,341,102,0,102]
  const portrait = [5,-41,110,-41,94,73,-5,73]
  const inset = [8,-38,106,-38,91,72,-2,72]
  function drawPortrait(c,f,color,rim) {
    const id=f.char.id
    const pose = f.stocks && !f.respawn && B.faceState?.(f)
    const head = pose && B.images?.[id+'-head'+pose]
    const w = head?.naturalWidth ?? head?.width
    const h = head?.naturalHeight ?? head?.height
    const portraitImage = B.images?.[id+'-face']
    poly(c,ink,portrait,14)
    poly(c,ink,portrait,6,rim)
    poly(c,color,inset)
    c.save()
    c.clip()
    if (w>0 && h>0) {
      const fill=c.createLinearGradient(18,-38,66,73)
      fill.addColorStop(0,paper)
      fill.addColorStop(.36,color)
      fill.addColorStop(1,ink)
      c.fillStyle=fill
      c.fillRect(-2,-38,111,112)
      // Keep hair, ears and chin inside the narrowest part of the diagonal.
      const ratio=Math.min(83/w,104/h)
      c.drawImage(head,49.5-w*ratio*.5,17-h*ratio*.5,w*ratio,h*ratio)
    } else if ((portraitImage?.naturalWidth ?? portraitImage?.width)>0) {
      c.drawImage(portraitImage,-3,-38,111,111)
    }
    c.restore()
  }

  function card(c,f,x,y,scale,label,training,t,reward) {
    const color = colors[f.index]
    const danger = f.stocks>0 && !f.respawn && f.damage>=(B.dangerAt??100)
    const pulse = reduced?.matches ? .45 : .5+.5*Math.cos(7.6*t)
    const rim = danger ? 'rgb(255,'+Math.round(47+72*pulse)+','+Math.round(67+54*pulse)+')' : paper
    c.save()
    c.translate(x-178*scale,y)
    c.scale(scale,scale)
    poly(c,ink,panel,14)
    poly(c,danger?'#260e2b':ink,panel,6,rim)
    if (danger) {
      c.save()
      c.clip()
      const glow=c.createRadialGradient(171,57,2,171,57,101)
      glow.addColorStop(0,'#f3184640')
      glow.addColorStop(1,'#f3184600')
      c.fillStyle=glow
      c.fillRect(90,21,176,78)
      c.restore()
    }
    drawPortrait(c,f,color,rim)
    poly(c,color,[-5,72,94,72,89,101,-8,101],7)
    text(c,label,44,88,23,ink,78,'center',0,true)
    if(f.dodgeCd>0&&f.stocks&&!f.respawn){
      poly(c,ink,[-6,63,97,63,95,74,-7,74])
      c.fillStyle='#6ffff9'
      c.fillRect(-3,66,96*clamp(1-f.dodgeCd/.85,0,1),5)
    }
    poly(c,'#242f54',[111,5,349,5,345,33,107,33])
    poly(c,color,[111,5,118,5,114,33,107,33])
    const gain=reward&&reward.until>t&&f.stocks&&!f.respawn
    text(c,gain?reward.label:f.char.name,126,20,24,gain?gold:paper,130,'left')
    if (f.stocks) {
      // The alert replaces the heart inside its allocated slot. Stocks, skill
      // cooldown and energy retain their positions even at three-digit damage.
      if (danger) {
        poly(c,'#df1b42',[286,7,301,31,271,31],3,paper)
        poly(c,paper,[283.7,15,288.3,15,287.6,23,284.4,23])
        c.fillStyle=paper
        c.fillRect(284,25,4,3)
      } else {
        poly(c,'#ff4b6d',[271,15,276,10,282,10,286,14,290,10,296,10,301,15,301,20,286,30,271,20],4)
      }
      text(c,training ? '∞' : '×'+f.stocks,321,21,training ? 29 : 22,paper,36)
      const damage = f.damage
      const heat = danger ? '#ff6179' : damage < 40 ? paper : damage < 80 ? gold : '#ff8c30'
      text(c,damage+'%',103,62,55,heat,152,'left',0,true)
      if (f.respawn>0) {
        text(c,'返场',300,61,22,gold,65)
      } else {
        const cool = f.cd>0
        poly(c,cool?'#384566':color,[271,43,340,43,335,76,266,76])
        text(c,cool ? (Math.ceil(f.cd*10)/10).toFixed(1)+'s' : '技能',303,61,20,cool?paper:ink,58)
      }
      const charged = f.energy>=100
      const bar = [130,85,334,85,332,97,128,97]
      poly(c,'#374463',bar)
      c.save()
      c.clip()
      c.fillStyle = charged||gain ? gold : color
      c.fillRect(128,85,206*clamp(f.energy/100,0,1),12)
      c.fillStyle = '#ffffff57'
      c.fillRect(128,85,206,3)
      if(charged) {
        const shine = 120+(t*210)%272
        poly(c,paper,[shine,85,shine+12,85,shine+2,97,shine-10,97])
      }
      for (let a=170; a<330; a+=41) poly(c,ink,[a,84,a+3,84,a+1,98,a-2,98])
      c.restore()
      poly(c,charged?gold:paper,[122,79,106,93,114,93,110,102,126,88,118,88])
    } else {
      text(c,'已淘汰',112,68,35,'#adbad8',189,'left',0,true)
    }
    c.restore()
  }

  const displayName = f => f.char.name
  const height = 177
  const ultimate = f => f.char.ultimate || '终极技能'
  const intersects = (boxes,l,t,r,b) => boxes.some(z =>
    l < z.r && r > z.l && t < z.b && b > z.t)

  // Coordinates are in arena pixels. Leave the clock, actions, scorecards and
  // their taller portraits clear, including when the touch controls are active.
  function occupiedSpace(game,mode,small,upper,replay,actors,hints) {
    const zones = []
    const block = (l,t,r,b) => zones.push({l,t,r,b})
    if (small) {
      block(0,691,430,900)
      block(1100,595,1600,900)
      if (upper) {
        block(0,90,328,228)
        block(1272,90,1600,228)
      }
    } else if (hints) {
      block(413,95,1187,mode==='local' ? 197 : 150)
    }
    if (game.over) block(547,249,1053,513)
    else if (!replay && !game.training && game.elapsed<.46) block(547,176,1053,372)
    for (const p of actors) {
      if (!p.stocks || p.respawn) continue
      // Wider hair and gloves need different clearances from the feet.
      const {x,y,z} = p
      block(x-60*z,y-height*z-8,x+60*z,y-(height-74)*z)
      const reach = ['attack','special','ult','chain','counter'].includes(p.action) ? 112 : 75
      block(x-(p.face<0 ? reach : 75)*z,y-111*z,x+(p.face>0 ? reach : 75)*z,y-44*z)
      block(x-48*z,y-48*z,x+48*z,y+5)
    }
    return zones
  }

  // Spread neighbouring tags sideways before searching above or below. With
  // two fighters touching, both arrow tips can still point at their own heads.
  function markers(c,actors,humans,labels,zones) {
    c.font = '900 21px '+family
    const tags = actors.filter(f=>f.stocks && !f.respawn).map(f=>{
      const player = f.index<humans ? labels[f.index] : ''
      const badge = player ? 36 : 0
      const team = f.cue||displayName(f)
      const w = Math.ceil((clamp(c.measureText(team).width,45,119)+badge+22)/2)
      return {f,player,badge,team,w}
    })
    for(const tag of tags) {
      const {f,w}=tag
      let shift=0
      for(const other of tags) {
        if(other===tag || Math.abs(other.f.y-f.y)>48) continue
        const gap=f.x-other.f.x
        const overlap=w+other.w+20-Math.abs(gap)
        if(overlap>0) shift+=Math.sign(gap || f.index-other.f.index)*overlap*.5
      }
      marker(c,tag,zones,clamp(shift,-w,w))
    }
  }

  // The world anchors follow the camera, but badge and type sizes never scale.
  function marker(c,{f,player,badge,team,w},zones,shift) {
    const edge = f.x<0 ? -1 : f.x>1600 ? 1 : 0
    const margin = w+(edge ? 24 : 10)
    const center = clamp(f.x,margin,1600-margin)
    const above = f.y-height*f.z-45, below = f.y+32
    const high = above<116
    const free = (x,y,side,dir) => {
      const l=x-w-(side<0 ? 20 : 8), r=x+w+(side>0 ? 20 : 8)
      const t=y-(!side && dir<0 ? 27 : 21), b=y+(!side && dir>0 ? 32 : 20)
      if (l<0 || r>1600 || t<94 || b>730 || intersects(zones,l,t,r,b)) return false
      zones.push({l,t,r,b})
      return true
    }
    let x=edge ? center : clamp(f.x+shift,margin,1600-margin)
    let y=clamp(high ? below : above,127,689), side=edge, dir=high ? -1 : 1
    if (!free(x,y,side,dir)) {
      // Leave the top lane for the nearest head. A close side tag is less
      // ambiguous than a second down arrow behind another player's name.
      x=center
      const mid = f.y-92*f.z, offset = w+75*f.z+24
      const lanes = [
        [x,y,side,dir], [x,high ? above : below,side,-dir],
        [f.x-offset,mid,1,0], [f.x+offset,mid,-1,0],
        [x,y-dir*55,side,dir],
        [f.x-w-48*f.z-22,f.y-17,1,0], [f.x+w+48*f.z+22,f.y-17,-1,0],
        [x,y-dir*110,side,dir], [x,y-dir*165,side,dir]
      ]
      let spot = lanes.find(args => free(...args))
      // When several players crowd the touch buttons the vertical lane can
      // be entirely occupied. Search outward, staying close to this fighter.
      const row = clamp(mid,116,706)
      for (let i=0; !spot && i<=12; i++) {
        for(const v of [row-i*48,row+i*48]){
          if (v<115 || v>708) continue
          const alt=[x,v,edge,v<mid ? 1 : -1]
          if (free(...alt)) { spot=alt; break }
          for (const distance of [offset+40,offset+122,offset+204]) {
            const left = [f.x-distance,v,1,0], right = [f.x+distance,v,-1,0]
            if (free(...left)) { spot=left; break }
            if (free(...right)) { spot=right; break }
          }
          if (spot) break
        }
      }
      if (!spot) return
      const [u,v,s,d] = spot
      x=u; y=v; side=s; dir=d
    }
    const color = f.cue?'#83fff7':colors[f.index]
    c.save()
    c.translate(x,y)
    if (side) {
      const dy = clamp((f.y-92*f.z-y)*17/Math.max(40,Math.abs(f.x-x)-w),-17,17)
      poly(c,color,[side*w,-10,side*(w+17),dy,side*w,10],6)
    } else {
      const dx = clamp((f.x-x)*.75,16-w,w-16)
      const tip = clamp(f.x-x,4-w,w-4)
      poly(c,color,[dx-10,dir*16,dx+10,dir*16,tip,dir<0 ? -24 : 28],6)
    }
    poly(c,color,[-w+4,-16,w+3,-16,w-3,16,-w-3,16],6)
    if(player) {
      poly(c,ink,[-w+7,-13,-w+41,-13,-w+36,13,-w+2,13])
      text(c,player,-w+21,1,18,paper,29,'center',0,true)
    }
    text(c,team,badge/2,1,21,ink,2*w-badge-16)
    if(f.cue){
      c.fillStyle=ink
      c.fillRect(-w,12,2*w,6)
      c.fillStyle='#ffdf2c'
      c.fillRect(-w,12,2*w*f.time/B.evasion.window,4)
    }
    c.restore()
  }

  B.createHUD = (game,mode) => {
    const fighters = game.fighters, count = fighters.length
    const humans = mode==='local' ? 2 : 1
    const labels = fighters.map((f,i) => f.boss ? 'BOSS' : i<humans ? (i+1)+'P' :
      'CPU'+(count-humans===1 ? '' : i-humans+1))
    const touch = document.getElementById('touch')
    const replay = !!document.querySelector?.('.battle-actions [data-act="speed"]')
    const messages = [], feed = [], rewards=[]
    // Keep simultaneous targets separate. A sweep through three players
    // should not read as a three-hit combo on the same opponent.
    const runs = [], highlights = []
    let available = 0, serial = 0
    function push(events) {
      for(const e of events){
        if(e.type==='hit'){
          const last=runs[e.target]
          const follow=last&&last.by===e.index&&game.elapsed-last.start<.58
          const hit=runs[e.target]={by:e.index,start:game.elapsed,target:e.target,
            hits:(follow?last.hits:0)+1,damage:e.damage+(follow?last.damage:0),
            reply:e.style==='counter',title:e.name||(e.style==='ultimate'?ultimate(fighters[e.index]):'')}
          const current=highlights[e.index]
          if((hit.hits>1||hit.title)&&(!current||current.start!==hit.start||current.hits<hit.hits))
            highlights[e.index]=hit
        }else if(e.type==='ko')runs[e.index]=null
        else if(e.type==='lantern')rewards[e.index]={until:game.elapsed+.94,label:e.energy?'能量 +'+e.energy:'能量已满'}
        if(e.type!=='ko' && e.type!=='ult') continue
        const ko=e.type==='ko', actor=ko && e.killer>=0 ? e.killer : e.index
        const text=ko ? (e.killer>=0 ? '击飞了 '+displayName(fighters[e.index]) : '掉出了场外') : '放出'+ultimate(fighters[actor])+'！'
        feed.unshift({actor,text,start:game.elapsed})
        if(feed.length>2) feed.pop()
      }
      if (game.training || game.over || game.elapsed<available) return
      const e = events.find(ev=>ev.type==='ko' || ev.type==='ult' ||
        (ev.type==='hit' && ev.strong && fighters[ev.target].damage>=60))
      if (!e) return
      const f = fighters[e.index]
      const lines = e.type==='ko' ? ['这下飞得够远！','直接送出屏幕！','好家伙，起飞了'] :
        e.type==='ult' ? [ultimate(f)+'！','大招来了！！','这一波有了'] :
        ['这招我学会了','前方高能！','666666',f.char.alias+'，冲！']
      messages.push({label:lines[serial%lines.length],start:game.elapsed,row:serial%2})
      serial++
      available = game.elapsed+3.7
    }
    function chains(c,zones,upper){
      for(const hit of highlights){
        if(!hit)continue
        const age=game.elapsed-hit.start
        if(age>.92||age<0)continue
        const f=fighters[hit.by], side=hit.by%2, accent=colors[hit.by]
        const x=side?1418:182
        let y=(upper?311:189)+(hit.by>1?159:0)
        const free=row=>!intersects(zones,x-161,row-73,x+161,row+73)
        if(!free(y))y+=153
        if(y>602||!free(y))continue
        zones.push({l:x-161,r:x+161,t:y-73,b:y+73})
        c.save()
        c.globalAlpha=clamp((.92-age)*4,0,1)
        c.translate(x,y)
        c.transform(1,-.05,-.12,1,0,0)
        poly(c,ink,[-131,7,140,7,121,57,-140,57],5,paper)
        poly(c,accent,[-133,11,-112,11,-126,54,-141,54])
        text(c,hit.title||f.char.name,-106,33,27,hit.title?gold:paper,211,'left')
        c.translate(0,-26)
        const scale=reduced?.matches?1:1+.16*Math.max(0,1-age/.16)
        c.scale(scale,scale)
        if(hit.reply)text(c,'反击！',-42,3,49,'#7ffffa',156,'center',10,true)
        else{
          text(c,hit.hits,-82,0,76,gold,87,'center',12,true)
          text(c,'连击',-5,7,33,paper,77,'center',9)
        }
        text(c,'+'+hit.damage+'%',81,7,32,accent,90,'center',9,true)
        c.restore()
      }
    }
    function draw(c,dt,options={},view={x:0,y:0,z:1}) {
      const small = touch && !touch.hidden
      const upper = small && count>2
      const actors = fighters.map(f=>({
        x:f.x*view.z+view.x,y:f.y*view.z+view.y,z:view.z,
        time:f.counterTime,cue:f.counterTime>0?(replay||f.index>=humans?'精准闪避':
          !f.index&&small?'点按反击':(f.index?'1':'J')+' 反击'):'',
        stocks:f.stocks,respawn:f.respawn,index:f.index,char:f.char,action:f.action,face:f.face
      }))
      c.save()
      c.lineJoin = 'round'
      clock(c,game)
      const zones = occupiedSpace(game,mode,small,upper,replay,actors,view.hints)
      if(view.lab)zones.push({l:1208,t:102,r:1570,b:246})
      if(view.lesson)zones.push(B.lessonHintBox?.(game,view)||{l:434,t:102,r:1166,b:192})
      if(view.notice) zones.push({l:520,t:122,r:1080,b:197})
      B.drawUltimateNames?.(c,game,zones,view)
      chains(c,zones,upper)
      markers(c,actors,humans,labels,zones)
      while (messages.length && game.elapsed-messages[0].start>7.5) messages.shift()
      if (options.danmu) {
        for(const m of messages){
          const x=1780-(game.elapsed-m.start)*270, y=124+m.row*44
          if(intersects(zones,x-162,y-19,x+162,y+19)) continue
          c.globalAlpha=.83
          text(c,m.label,x,y,28,m.row?paper:'#ffed75',320,'center',5)
        }
        c.globalAlpha=1
      }
      const top=upper ? 251 : 118
      while(feed.length && game.elapsed-feed.at(-1).start>2.2) feed.pop()
      for(let i=0; i<feed.length; i++){
        const {actor,text:verb,start}=feed[i]
        const y=top+i*54, age=game.elapsed-start
        if(intersects(zones,20,y-23,412,y+25)) continue
        c.save()
        c.globalAlpha=clamp((2.2-age)*3,0,1)
        c.translate(30,y)
        poly(c,ink,[5,-20,388,-20,378,22,-5,22],4,paper)
        poly(c,colors[actor],[5,-18,15,-18,6,20,-4,20])
        text(c,displayName(fighters[actor]),26,2,23,colors[actor],113,'left')
        text(c,verb,146,2,23,paper,223,'left')
        c.restore()
      }
      for (const f of fighters) {
        const i=f.index
        if (upper && i>1) {
          const x = i===2 ? 169 : 1431
          const overlap = actors.some(p => p.stocks && !p.respawn &&
            Math.abs(x-p.x)<154+70*p.z && p.y>=85 && p.y<225+height*p.z)
          c.globalAlpha = overlap ? .3 : 1
          card(c,f,x,131,.81,labels[i],game.training,game.elapsed,rewards[i])
          c.globalAlpha = 1
        } else {
          const gap = small ? 354 : count===2 ? 556 : count===3 ? 445 : 390
          const x = 800+(i-((small?2:count)-1)/2)*gap
          card(c,f,x,small ? 788 : 779,small ? .91 : 1,labels[i],game.training,game.elapsed,rewards[i])
          const interaction=i<humans && !replay && (f.counterTime>0||B.drawContext(c,game,f,i===0?'U':'4',small,x+37,small?762:751))
          if(!interaction && f.energy>=100 && i<humans && f.stocks && !f.respawn){
            const prompt=(small ? '' : (i===0 ? 'I' : '5')+'  ')+ultimate(f)
            c.save()
            c.translate(x+28,small ? 767 : 755)
            poly(c,gold,[-82,-17,87,-17,80,16,-89,16],7)
            text(c,prompt,0,1,21,ink,150,'center',0,true)
            c.restore()
          }
        }
      }
      c.restore()
    }
    return {push,draw}
  }
})()
