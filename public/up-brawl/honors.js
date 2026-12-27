// Local achievements use only completed scorecards. No combat attributes change.
(() => {
  'use strict'
  const B=globalThis.Brawl, roster=B.allFighters, key='up-brawl.honors.v1'
  const editions=[
    ['初露锋芒','完成 1 场对战','played',1,'#39efff','#1766ef','bolt'],
    ['连击达人','累计命中 12 次','hits',12,'#ff9cae','#ec174b','swords'],
    ['凌空破阵','累计击飞 3 人','kos',3,'#b3ff90','#009673','target'],
    ['初战告捷','赢得 1 场对战','wins',1,'#ffec75','#ff8000','trophy'],
    ['百变新星','用 3 名角色参赛','variety',3,'#e5a1ff','#833cf6','random'],
    ['御水天王','击败首领赵敏','boss',1,'#94ffef','#037dcc','gallery']
  ]
  const thresholds=[0,3,8,16,30]
  const num=n=>Number.isSafeInteger(n)&&n>0?Math.min(n,1e9):0
  const safeId=id=>typeof id==='string'&&/^[a-z0-9-]{1,48}$/.test(id)
  let data
  try{data=JSON.parse(globalThis.localStorage.getItem(key))}catch{}
  const stats={played:num(data?.played),hits:num(data?.hits),kos:num(data?.kos),
    wins:num(data?.wins),boss:num(data?.boss),
    heroes:roster.map((_,i)=>num(data?.heroes?.[i])),
    seen:Array.isArray(data?.seen)?data.seen.filter(safeId).slice(0,20):[],
    equipped:Number.isInteger(data?.equipped)?data.equipped:-1}
  const earned=i=>editions[i]&&stats[editions[i][2]]>=editions[i][3]
  const status=()=>({count:editions.filter((_,i)=>earned(i)).length,total:editions.length,
    title:editions[stats.equipped]?.[0]||'原装'})
  const level=x=>thresholds.filter(n=>x>=n).length
  const save=()=>{try{globalThis.localStorage.setItem(key,JSON.stringify(stats))}catch{}}
  function record(r){
    if(!safeId(r?.id)||stats.seen.includes(r.id))return false
    const p=r.players?.[0],i=roster.findIndex(f=>f.id===p?.id)
    if(i<0)return false
    stats.seen.unshift(r.id)
    stats.seen.length=Math.min(20,stats.seen.length)
    stats.played++
    stats.hits+=num(p.hits)
    stats.kos+=num(p.kos)
    stats.heroes[i]+=1+Number(r.winner===0)
    stats.variety=stats.heroes.filter(Boolean).length
    if(r.winner===0){
      stats.wins++
      if(r.mode==='boss')stats.boss++
    }
    return true
  }
  // Recover prior local scorecards after a version upgrade. Overall totals
  // may include older fights whose individual fighters are no longer known.
  stats.variety=stats.heroes.filter(Boolean).length
  for(const r of (B.history?.()||[]).reverse())record(r)
  const totals=B.totals?.()
  for(const k of ['played','hits','wins','kos'])stats[k]=Math.max(stats[k],num(totals?.[k]))
  if(!earned(stats.equipped))stats.equipped=-1
  save()
  function finish(game,r){
    if(!game?.over||game.training)return ''
    const locked=editions.map((_,i)=>!earned(i))
    if(!record(r))return ''
    save()
    const fresh=editions.filter((_,i)=>locked[i]&&earned(i))
    if(fresh.length)return '解锁光环 · '+fresh[0][0]+(fresh.length>1?' 等 '+fresh.length+' 款':'')
    const f=roster.find(c=>c.id===r.players[0].id)
    return f.name+' · Lv.'+level(stats.heroes[f.i])+'　熟练度 +'+(r.winner===0?2:1)
  }

  const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const tau=2*Math.PI
  // The same ellipse, particles and rune spacing drive both the preview
  // and the in-match effect, with no timers or random state in simulation.
  function halo(c,i,t){
    if(!editions[i])return
    if(still?.matches)t=0
    const [,,,,rim,base]=editions[i]
    const count=[5,7,3,8,4,6][i]
    c.save()
    c.scale(1,.255)
    const glow=c.createRadialGradient(0,0,13,0,0,92)
    glow.addColorStop(0,base+'00')
    glow.addColorStop(.67,base+'72')
    glow.addColorStop(1,base+'00')
    c.fillStyle=glow
    c.fillRect(-95,-95,190,190)
    c.rotate(t*(i%2?-.85:.72))
    c.strokeStyle=base
    c.lineWidth=9
    c.beginPath();c.arc(0,0,65,0,tau);c.stroke()
    c.strokeStyle='#ffffff'
    c.lineWidth=2.5
    c.stroke()
    c.strokeStyle=rim
    c.lineWidth=4
    c.beginPath()
    for(let j=0;j<count;j++){
      const a=tau*j/count
      c.moveTo(77*Math.cos(a+.08),77*Math.sin(a+.08))
      c.arc(0,0,77,a+.08,a+tau/count-.08)
      c.moveTo(48*Math.cos(a),48*Math.sin(a))
      c.arc(0,0,48,a,a+tau/count*.7)
    }
    c.stroke()
    for(let j=0;j<count;j++){
      c.rotate(tau/count)
      c.fillStyle=j%2?rim:'#fff'
      c.beginPath()
      c.moveTo(68,0);c.lineTo(77,-7);c.lineTo(89,0);c.lineTo(77,7)
      c.closePath();c.fill()
    }
    c.restore()
    for(let j=0;j<count;j++){
      c.save()
      const a=t*.8+j*tau/count,h=(t*.78+j*.37)%1
      const x=74*Math.cos(a),y=16*Math.sin(a)-h*39
      c.globalAlpha*=Math.sin(h*Math.PI)
      c.fillStyle=rim
      c.beginPath()
      if(i===5)c.arc(x,y,3.7,0,tau)
      else {c.moveTo(x,y-8);c.lineTo(x+3,y);c.lineTo(x,y+6);c.lineTo(x-3,y)}
      c.fill()
      c.restore()
    }
  }
  function draw(c,game,view){
    const p=game.fighters[0],i=stats.equipped
    if(i<0||!p.stocks||p.respawn||!p.grounded||p.caughtBy>=0||
      p.action==='charge'||p.action==='ult'||p.action==='stomp')return
    c.save()
    c.translate(p.x*view.z+view.x,p.y*view.z+view.y+1)
    c.scale(view.z,view.z)
    c.globalAlpha*=.92
    halo(c,i,game.elapsed)
    c.restore()
  }
  function show({open,overlay,image,ic,audio,skin=0}){
    let hero=roster.findIndex(f=>f.id===B.history?.()[0]?.players?.[0]?.id)
    if(hero<0)hero=0
    let picked=stats.equipped<0?0:stats.equipped
    const s=status()
    const tiles=editions.map(([name,hint,k,max,rim,base,icon],i)=>
      `<button class="honor-tile" data-halo="${i}" style="--gem:${base};--light:${rim}" aria-pressed="false">
        <i>${ic(icon)}</i><b>${name}</b><small>${hint}</small>
        <em>${earned(i)?ic('check'):`${stats[k]} / ${max}`}</em>
        <span><u style="width:${100*Math.min(1,stats[k]/max)}%"></u></span></button>`).join('')
    const bar=roster.map((f,i)=>`<button data-mastery="${i}" style="--hero:${f.color}" aria-label="${f.name}熟练度" aria-pressed="false">
      ${image(f.id+'-face')}<b>${f.name}</b><em>Lv.${level(stats.heroes[i])}</em></button>`).join('')
    open('honors','荣誉室',`
      <div class="honor-count">${ic('trophy')}光环 ${s.count} / ${s.total}</div>
      <section class="honor-main">
        <div class="honor-view">
          <strong></strong><canvas width="400" height="340" aria-label="光环试穿"></canvas>
          <button type="button" data-equip></button>
        </div>
        <div class="honor-grid">${tiles}</div>
      </section>
      <div class="honor-heading"><h3>本机熟练度</h3><small>1P 参赛 +1，获胜再 +1</small><strong></strong></div>
      <div class="honor-roster">${bar}</div>`,'honors')
    const host=overlay.querySelector('.honors'),get=q=>host.querySelector(q)
    const canvas=get('canvas'),c=canvas.getContext('2d'),equip=get('[data-equip]')
    const avatars=host.querySelectorAll('[data-mastery]'),cards=host.querySelectorAll('[data-halo]')
    let portrait
    function paint(t=0){
      c.clearRect(0,0,400,340)
      c.save()
      c.translate(200,295);c.scale(1.85,1.85)
      halo(c,picked,t*.001)
      c.restore()
      if(portrait?.naturalWidth)c.drawImage(portrait,48,0,304,304)
    }
    function animate(t){
      if(!host.isConnected)return
      if(!still?.matches)paint(t)
      requestAnimationFrame(animate)
    }
    function refresh(){
      const f=roster[hero],xp=stats.heroes[hero],lv=level(xp)
      const [name,,,,rim,base]=editions[picked]
      get('.honor-heading strong').textContent=f.name+'　Lv.'+lv+'　'+xp+(lv<5?' / '+thresholds[lv]:' · 已满级')
      get('.honor-view strong').textContent=name+' · '+(stats.equipped===picked?'已装备':'试穿')
      get('.honor-view').style.setProperty('--gem',base)
      get('.honor-view').style.setProperty('--light',rim)
      avatars.forEach((el,i)=>el.setAttribute('aria-pressed',i===hero))
      cards.forEach((el,i)=>{
        el.setAttribute('aria-pressed',i===picked)
        if(earned(i))el.querySelector('em').innerHTML=i===stats.equipped?'已装备':ic('check')
      })
      equip.disabled=!earned(picked)
      equip.className=stats.equipped===picked?'white':'gold'
      equip.innerHTML=equip.disabled?'达成条件后解锁':stats.equipped===picked?'卸下光环':ic('check')+'装备给 1P'
      portrait=B.images[f.id==='zhao'?'zhao-'+skin:f.id]
      if(portrait&&!portrait.complete)portrait.addEventListener('load',()=>host.isConnected&&paint(),{once:true})
      paint()
    }
    cards.forEach((el,i)=>el.onclick=()=>{picked=i;audio?.play('select');refresh()})
    avatars.forEach((el,i)=>el.onclick=()=>{hero=i;audio?.play('select');refresh()})
    equip.onclick=()=>{
      if(!earned(picked))return
      stats.equipped=stats.equipped===picked?-1:picked
      audio?.play(stats.equipped===picked?'ready':'back')
      save()
      refresh()
    }
    refresh()
    if(!still?.matches)requestAnimationFrame(animate)
  }
  B.honors={open:show,finish,draw,status}
})()
