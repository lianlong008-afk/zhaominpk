(() => {
  'use strict'
  const B = globalThis.Brawl
  const $ = id => document.getElementById(id)
  const root=$('game'), scene=$('scene'), overlay=$('overlay'), ic=B.icon
  const btn=(act,label,cls='',extra='')=>`<button type="button" data-act="${act}" class="${cls}" ${extra}>${label}</button>`
  const iconBtn=(act,name,label,cls='')=>btn(act,ic(name),'square '+cls,`aria-label="${label}" title="${label}"`)
  const image=(id,cls='')=>`<img draggable="false" alt="" class="${cls}" src="${B.asset(id+'.webp')}">`
  const tag=(label)=>`<span class="tag">${label}</span>`
  const modeNames={solo:'单人乱斗',local:'本地双人',training:'训练场',boss:'首领挑战'}
  const rules={size:[2,3,4],difficulty:['简单','普通','困难'],stocks:[1,3,5],seconds:[60,120,180]}
  const options={music:55,sfx:65,muted:false,danmu:true,live:true,cutins:true,cinema:true,drops:true,zoom:true,shake:!matchMedia('(prefers-reduced-motion:reduce)').matches}
  try{
    const saved=JSON.parse(localStorage.getItem('up-brawl-prefs'))
    for(const key in options) if(typeof saved?.[key]===typeof options[key]) options[key]=saved[key]
  }catch{}
  const audio=B.createAudio(), input=B.createInput($('touch'),pause)
  const config={mode:'solo',picks:[0,1,2,3],map:0,difficulty:1,stocks:3,seconds:120,size:2}
  config.skin=0
  try{ config.skin=B.bossLook(Number(localStorage.getItem('up-brawl-zhao-skin'))).skin }catch{}
  const fighter=i=>i===8?B.bossLook(config.skin):B.allFighters[i]
  const setSkin=i=>{
    config.skin=B.bossLook(i).skin
    try{localStorage.setItem('up-brawl-zhao-skin',String(config.skin))}catch{}
  }
  let editing=false
  let chapter=null
  const previews=()=>screen==='boss'||config.picks[slot]===8?B.allFighters.length:B.roster.length
  let screen='', modal='', slot=0, match=null, currentReplay=null, noticeId, priorFocus
  const poses=[['','登场'],['-punch','起手'],['-kick','终击'],['-special','技能'],[null,'立绘'],['victory','胜利']]
  let stance=0
  function settings(){
    audio.configure(options)
    try{localStorage.setItem('up-brawl-prefs', JSON.stringify(options))}catch{}
  }
  settings()
  function resize(){
    const w=innerWidth,h=innerHeight
    const turn=h>w
    const s=Math.min((turn?h:w)/1600,(turn?w:h)/900)
    root.style.transform=`translate(-50%,-50%) rotate(${turn?90:0}deg) scale(${s})`
  }
  resize()
  addEventListener('resize',resize)
  B.images={}
  const pending=['city','lantern','intro-sky','intro-mark','poster-1','poster-2',
    ...Object.keys(B.itemTypes).map(id=>'item-'+id),
    ...B.allFighters.flatMap(c=>['','-hit','-danger','-awake'].map(k=>c.id+'-head'+k)),
    'zhao-awake','zhao-title','zhao-face','zhao-sheet1','zhao-sheet2','zhao-sea',
    ...[1,2,3,4].map(i=>'zhao-awake-'+i),
    ...B.outfits.flatMap((_,i)=>['','-hit','-run','-step','-punch','-kick','-special','-jump',
      '-carry','-caught','-throw','-toss','-grab','-pickup','-escape','-ult'].map(k=>'zhao-'+i+k)),
    ...B.roster.flatMap(c=>['','-punch','-jump','-face','-hit','-run','-step','-kick','-special','-awake','-title'].map(k=>c.id+k))].map(id=>{
    const img=B.images[id]=new Image()
    img.src=B.asset(id+'.webp')
    return img.decode().catch(()=>{ if(!img.naturalWidth) delete B.images[id] })
  })
  const loaded=Promise.all(pending)
  const character=id=>B.allFighters.find(c=>c.id===id)
  const who=i=>!i?'1P':config.mode==='boss'?'BOSS':config.mode==='local' && i===1?'2P':config.mode==='training'?'陪练':'CPU'+(config.mode==='local'?i-1:i)
  const attribute=i=>`data-i="${i}"`
  const snd=()=>iconBtn('sound',options.muted?'muted':'sound',options.muted?'开启声音':'静音')
  const full=()=>iconBtn('fullscreen',document.fullscreenElement?'exit':'full',document.fullscreenElement?'退出全屏':'全屏')
  const tools=()=>`<div class="actions">${snd()}${iconBtn('settings','settings','设置')}${full()}</div>`
  const head=(title,back)=>`<header>${btn(back,ic('back')+'返回','dark back')}<h1>${title}</h1>${tools()}</header>`
  function show(next,html){
    $('notice').classList.remove('visible')
    screen=next
    scene.className=next
    scene.style.backgroundImage=''
    scene.innerHTML=html
    scene.inert=false
    overlay.hidden=true
    overlay.innerHTML=modal=''
  }
  function toast(msg){
    $('notice').textContent=msg
    $('notice').classList.add('visible')
    clearTimeout(noticeId)
    noticeId=setTimeout(()=>$('notice').classList.remove('visible'),1850)
  }
  function leave(){
    if(match) match.stop()
    match=null
    currentReplay=null
    chapter=null
    audio.scene('menu')
  }
  function intro(){
    const cast=B.roster.map(ch=>`<div class="intro-fighter" data-id="${ch.id}">
      ${image(ch.id+'-awake')}<i></i></div>`).join('')
    const streaks=Array.from({length:24},(_,i)=>
      `<i style="--a:${i*15+3}deg;--duration:${1.2+(i*7%13)*.11}s;--lag:-${i*.38}s;--thickness:${2+i%4}px"></i>`).join('')
    return `<div class="intro-cast" aria-hidden="true">
      ${image('intro-sky','intro-sky')}<div class="intro-trails">${streaks}</div>
      ${cast}<div class="intro-mark" style="--badge:url('${B.asset('intro-mark.webp')}')">${image('intro-mark')}<i></i><i></i><i></i></div>
      <div class="intro-burst"></div></div>`
  }
  function home(){
    leave()
    const tour=B.route.status(),award=B.honors.status()
    show('home',`<h1 class="sr">UP主大乱斗</h1>${intro()}
      <nav class="modes">
        ${btn('solo',ic('game')+'开始对战'+ic('right'),'gold jumbo')}
        ${btn('route',ic('trophy')+'擂主之路<small>'+(tour.complete?'已夺冠':tour.step?'第 '+(tour.step+1)+' 关':'单人闯关')+'</small>'+ic('next'),'route-entry')}
        ${btn('boss',image('zhao-head-awake')+'<b>超级 BOSS</b><span>赵敏</span>'+ic('right'),'boss-entry')}
        <div>${btn('local',ic('local')+'本地双人','white versus')}${btn('training',ic('target')+'训练场','white practice')}</div>
      </nav>
      <nav class="home-dock">
        ${btn('history',ic('retry')+'战绩回放','dark')}
        ${btn('honors',ic('trophy')+'荣誉室 <small>'+award.count+'/'+award.total+'</small>','dark')}
        ${btn('branches',ic('bolt')+'极限反击 <small>V18</small>','dark latest-moves',attribute(1)+' data-route="counter"')}
        ${btn('gallery',ic('gallery')+'角色图鉴','dark',attribute(0))}
        ${btn('guide',ic('guide')+'操作指南','dark')}
      </nav>
      ${tools()}`)
  }
  function route(){
    leave()
    B.route.render({scene,show,head,btn,image,ic,audio,skin:config.skin,toast,play(settings){
      chapter=settings
      start()
    }})
  }
  function honors(){ B.honors.open({open,overlay,btn,image,ic,audio,skin:config.skin}) }
  function chooseMode(mode){
    if(config.mode==='boss')config.picks=[0,1,2,3]
    config.mode=mode
    stance=0
    config.size=mode==='solo'?4:2
    slot=0
    select()
  }
  function bossRoom(edit=false){
    editing=edit
    B.bossMenu({config,options,scene,loaded,show,head,btn,image,ic,editing})
  }
  function startBoss(play){
    const other=config.picks[0]===8?0:config.picks[0]
    const pair=play?[8,other===0?1:other]:[other,8]
    config.picks=[...pair,...B.roster.map(c=>c.i).filter(i=>!pair.includes(i)).slice(0,2)]
    config.mode=play?'training':'boss'
    if(!play)config.map=B.stages.findIndex(m=>m.id==='tide')
    config.size=2
    stance=slot=0
    select()
  }
  function segment(key,label){
    return `<div class="setting"><strong>${label}</strong><div class="group">${rules[key].map((v,i)=>{
      const n=key==='difficulty'?i:v
      return btn('rule',v+({size:'人',seconds:'秒',stocks:'命'}[key]||''),config[key]===n?'on':'',`data-key="${key}" data-value="${n}"`)
    }).join('')}</div></div>`
  }
  function select(){
    const ch=fighter(config.picks[slot])
    const challenge=config.mode==='boss'
    const training=config.mode==='training'
    const pose=poses[stance][0], print=pose===null
    const team=ch.name
    const lower=config.picks.every(i=>i>=4&&i<8)
    const pickBoss=challenge?btn('wardrobe',image('zhao-head')+'赵敏换装','dark boss-pick'):
      btn('pick',image('zhao-head')+'赵敏','dark boss-pick'+(ch.i===8?' picked':''),attribute(8)+' aria-pressed="'+(ch.i===8)+'"')
    const preset=config.size===4 ? btn('preset',ic('local')+(lower?'上排全选':'下排全选'),'dark',attribute(lower?0:4)) : ''
    const second=config.mode==='local' && slot===1
    const meters=[['击飞',ch.power],['速度',ch.speed],['返场',ch.recovery]].map(([name,n])=>
      `<div class="meter"><b>${name}</b>${Array.from({length:5},(_,j)=>`<i class="${j<n?'lit':''}"></i>`).join('')}</div>`).join('')
    show('select',`${head(challenge?'选择挑战者':'选择 UP 主',challenge?'boss':'home')}
      <div class="pickmain">
        <div class="leftpick">
          <div class="pickbar"><div>${tag(modeNames[config.mode])}<b>为 <em>${who(slot)}</em> 选择角色</b></div><div>${pickBoss}${preset}${btn('random',ic('random')+'随机','dark')}</div></div>
          <div class="roster">${B.roster.map((c,i)=>{
            const position=config.picks.indexOf(i)
            const occupied=position>=0 && position<config.size
            return btn('pick',`${image(c.id+'-face')}<b>${c.name}</b>${occupied?`<i class="flag p${position}">${who(position)}</i>`:''}`,
              'portrait '+(i===ch.i?'chosen':''),attribute(i)+` aria-label="${c.name}" aria-pressed="${i===ch.i}"`)
          }).join('')}</div>
        </div>
        <article class="hero panel" style="--hero:${ch.color}">
          <div class="heroart">
            ${print?(ch.i===8?B.zhaoArt(config.skin,'heroPrint'):`<div class="heroPrint" style="background-image:url('${B.asset('poster-'+(1+(ch.i>>2))+'.webp')}');background-position-x:${(ch.i%4)*100/3}%" role="img" aria-label="${ch.name}立绘"></div>`):`<div class="heroModel" role="img" aria-label="${team} · ${ch.alias} · ${poses[stance][1]}">${image((ch.i===8?'zhao-'+config.skin:ch.id)+(pose==='victory'?'':pose))}</div>`}
            <div class="heroBio"><small>${ch.channel}</small><h2 class="${team.length>4?'long':''}">${team}</h2>${ch.i===8?btn('wardrobe','换装 · 0'+(config.skin+1)+ic('next'),'swap-link'):'<span>'+ch.alias+'</span>'}</div>
            <div class="poses" aria-label="立绘与战斗动作预览">${poses.map((p,i)=>btn('pose',p[1],i===stance?'on':'',attribute(i)+' aria-pressed="'+(i===stance)+'"')).join('')}${btn('moods','表情','face-view',attribute(ch.i)+' hidden')}${btn('combos','连招','combo-view',attribute(ch.i)+' hidden')}</div>
          </div>
          <div class="heroData">
            <div class="skill"><h3><kbd>${second?'2':'K'}</kbd><strong>${ch.skill}</strong><small>专属技 · ${ch.cooldown.toFixed(1)} 秒冷却</small>${btn('moves',ic('play')+'招式演练','film',attribute(ch.i))}</h3><p>${ch.desc}</p></div>
            <div class="skill ult"><h3><kbd>${second?'5':'I'}</kbd><strong>${ch.ultimate}</strong><small>满能量</small>${btn('cinema',ic('play')+'预览特写','film',attribute(ch.i))}</h3><p>${ch.ultDesc}</p></div>
            <div class="meters">${meters}${btn('branches',ic('play')+'组合技','to-branch',attribute(ch.i))}</div>
          </div>
        </article>
      </div>
      <footer class="pickend">
        <div class="slotwrap">
          <div class="slots">${config.picks.slice(0,config.size).map((i,j)=>btn(challenge&&j===1?'wardrobe':'slot',`${image(fighter(i).id+'-face')}<div><i class="p${j}">${who(j)}</i><b>${fighter(i).name}</b></div>`,'slot '+(slot===j?'active':''),attribute(j))).join('')}</div>
          ${challenge?'<span class="tip">赵敏 · '+B.outfits[config.skin].name+'　开局满能量</span>':!training ? segment('size','参战人数') : '<span class="tip">无限时间 · 无限复活</span>'}
        </div>
        ${btn('maps','选择舞台'+ic('right'),'gold proceed')}
      </footer>`)
    const host=scene.querySelector('.heroModel')
    const faces=scene.querySelector('.face-view')
    loaded.then(()=>{
      if(!faces.isConnected)return
      const live=host?B.showcase(host,ch,pose,options):options.live&&B.live3D
      if(live){
        faces.hidden=false
        scene.querySelector('.combo-view').hidden=false
      }
    })
  }
  function pick(i){
    if(config.mode==='boss'&&(i===8||slot===1))return
    const old=config.picks[slot], idx=config.picks.indexOf(i)
    if(idx!==-1) config.picks[idx]=old
    config.picks[slot]=i
    select()
  }
  function maps(){
    const challenge=config.mode==='boss'
    const hasBot=config.mode!=='local'||config.size>2
    const training=config.mode==='training'
    const captions=['双侧浮台','三层高台','中央浮台']
    const hints=['宽阔平地适合远射。避开火力时，从两边的浮台跃回中央。','三层平台错开高度。从最高处重踏，压制下方的对手。','主台较窄。保留第二跳，随时准备从边缘回场。']
    const selected=B.stages[config.map]
    show('maps',`${head('选择舞台','select')}
      <div class="stage-catalog">
        <div class="stage-large"><canvas id="mapview" width="1600" height="900" aria-label="${selected.name}舞台预览"></canvas>
          <strong>${selected.name}<small>${selected.caption||captions[config.map]}</small></strong>
          <p>${ic('bolt')}${selected.hint||hints[config.map]}</p>
        </div>
        <div class="stagegrid">${B.stages.map((m,i)=>btn('map',`<canvas width="400" height="225" id="preview${i}"></canvas>
          <span class="stage-label"><b>${m.name}</b>${m.react?'<small>互动</small>':''}</span>${i===config.map?`<i>${ic('check')}</i>`:''}`,'stage '+(i===config.map?'chosen':''),attribute(i)+' aria-pressed="'+(i===config.map)+'"')).join('')}
          ${btn('shuffle',ic('random')+'随机舞台','stage surprise')}</div>
      </div>
      <div class="rules panel">${challenge?'<strong>超级 BOSS · 赵敏　每人 3 命 · 120 秒</strong>':training?'<strong>训练场 · 无限时间与复活</strong>':segment('stocks','初始命数')+segment('seconds','对局时长')}${hasBot?segment('difficulty',challenge?'挑战难度':training?'陪练难度':'电脑难度'):''}</div>
      <footer class="lineup"><div><div class="teams">${config.picks.slice(0,config.size).map((i,j)=>`<div>${image(fighter(i).id+'-face')} <span><i class="p${j}">${who(j)}</i>${fighter(i).name}</span></div>`).join('')}</div>
      <div class="instructions">${ic('bolt')}${challenge?'赵敏开局满能量，击飞速度降低 25%，每掉一命恢复 35 点能量。':training?'「课堂」第 12 课可练精准闪避和「'+B.evasion.move(fighter(config.picks[0])).name+'」。打开「实验室」可调整速度。':config.mode==='local'?'2P 用方向键移动，1 普攻、2 技能、3 闪避、4 抓投、5 大招、6 重击。':'按住 Q 蓄力，贴近对手松开。空中按 S + Q 重踏！'}</div>
      </div>${btn('start',ic('swords')+(training?'开始训练':'开战！'),'gold proceed')}</footer>`)
    loaded.then(()=>{
      if(screen!=='maps') return
      const panel=$('mapview'),c=panel.getContext('2d')
      B.stages.forEach((stage,i)=>{
        const thumb=$('preview'+i).getContext('2d')
        thumb.setTransform(.25,0,0,.25,0,0)
        B.drawStage(thumb,stage,0,B.images.city)
      })
      const still=matchMedia('(prefers-reduced-motion: reduce)').matches
      let previous=0
      function preview(t){
        if(!panel.isConnected)return
        if(!previous||(!modal&&t-previous>40)){
          previous=t
          const age=still?0:t/1000
          B.drawStage(c,selected,age,B.images.city)
          B.drawForeground(c,selected,age)
        }
        if(!still)requestAnimationFrame(preview)
      }
      preview(performance.now())
    })
  }

  function open(id,title,body,extra=''){
    $('notice').classList.remove('visible')
    if(!modal) priorFocus=document.activeElement
    modal=id
    overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-label="${title}" class="panel modal ${extra}">
       ${iconBtn('close','close','关闭','closer')}<h2>${title}</h2>${body}</section>`
    overlay.hidden=false
    scene.inert=true
    const focus=overlay.querySelector('.primary') || overlay.querySelector('button')
    focus.focus({preventScroll:true})
  }
  function close(){
    const resume=['pause','supply','lab','lesson'].includes(modal)
    if(screen==='fight'&&!resume)return pause()
    if(resume){
      if(match.lab)scene.querySelector('[data-act=dummy]').textContent='陪练 · '+match.lab.label
      match.resume()
    }
    const refresh=modal==='settings'&&liveOnOpen!==options.live
    modal=''
    scene.inert=false
    overlay.hidden=true
    overlay.innerHTML=''
    if(refresh&&screen==='boss')bossRoom(editing)
    if(refresh&&screen==='select')select()
    if(refresh)priorFocus=scene.querySelector('[data-act="settings"]')||priorFocus
    priorFocus?.focus?.({preventScroll:true})
  }
  function gallery(page=0){
    const names=B.roster.slice(page*4,page*4+4).map(c=>c.name).join('、')
    open('gallery','角色图鉴',`<div class="gallery-nav">
      ${btn('gallery',ic('left'),'square',attribute(1-page)+' aria-label="上一页"')}
      <b aria-live="polite">${page+1} / 2</b>
      ${btn('gallery',ic('next'),'square',attribute(1-page)+' aria-label="下一页"')}
    </div><img class="gallery-print" draggable="false" data-page="${page}" alt="${names}的角色设定图" src="${B.asset('poster-'+(page+1)+'.webp')}">`,'gallery')
  }
  function moods(i){
    const ch=fighter(i),n=previews()
    const title=ch.name+' · 战斗表情'
    const states=[['','常态'],['-hit','受击'],['-danger','濒危'],['-awake','觉醒']]
    open('moods',title,`<div class="gallery-nav">
      ${btn('moods',ic('left'),'square',attribute((i+n-1)%n)+' aria-label="上一位"')}
      <b aria-live="polite">${i+1} / ${n}</b>
      ${btn('moods',ic('next'),'square',attribute((i+1)%n)+' aria-label="下一位"')}
    </div>${btn('cinema',ic('play')+'觉醒特写','dark again',attribute(i))}
    <div class="moodsheet">${states.map(([,label])=>`<div><canvas data-index="${i}" width="360" height="470" aria-label="${label}"></canvas><b>${label}</b></div>`).join('')}</div>`,'gallery')
    for(const [j,c] of overlay.querySelectorAll('canvas').entries()){
      if(!B.modelPreview(c,ch,states[j][0])){
        close()
        toast('当前设备无法显示实时 3D 模型')
        return
      }
    }
  }
  const comboNames=[
    ['镜头前顶','低位直拳','抬腿高踢'],
    ['刺拳','后手摆拳','双拳砸落'],
    ['金币挑击','低扫腿','转身高踢'],
    ['手机虚晃','反手推掌','双手震击'],
    ['护茄直拳','番茄上挑','跃身飞踢'],
    ['法典格击','横扫法槌','重槌落定'],
    ['铲勾拳','提膝撞击','跃步升龙'],
    ['甩麦轻击','展臂推掌','舞步侧踢'],
    ['云手拨掌','提膝破浪','回旋踢']
  ]
  function combos(i){
    const ch=fighter(i),n=previews()
    const shortcut=config.mode==='local'&&slot===1?'1':'J'
    open('combos',ch.name+' · 三连击',`<div class="gallery-nav">
      ${btn('combos',ic('left'),'square',attribute((i+n-1)%n)+' aria-label="上一位"')}
      <b aria-live="polite">${i+1} / ${n}</b>
      ${btn('combos',ic('next'),'square',attribute((i+1)%n)+' aria-label="下一位"')}
    </div>${btn('playCombo',ic('play')+'慢动作','dark again','aria-pressed="false"')}
    <div class="combosheet" style="--color:${ch.color}">${comboNames[i].map((label,j)=>`
      <div><i>0${j+1}</i><canvas width="560" height="610" data-index="${i}" aria-label="${label}"></canvas>
      <b>${label}<em>+${[6,7,12][j]}%</em></b></div>`).join('')}</div>
    <div class="combo-tip">空手长按 <kbd>${shortcut}</kbd> 或屏幕上的「攻击」连出三招　<span>全中 +25%</span>${btn('branches',ic('play')+'看组合技','gold to-chains',attribute(i))}</div>`,'gallery')
    const panes=[...overlay.querySelectorAll('.combosheet canvas')]
    const trigger=overlay.querySelector('[data-act=playCombo]')
    const actor={char:ch,index:0,stocks:1,x:0,y:0,face:1,grounded:true,vx:0,vy:0,
      action:'attack',damage:0,angle:0,pulse:0}
    const duration=[.28,.28,.45], impact=[.095,.096,.125]
    function sample(j,t){
      Object.assign(actor,{combo:j+1,actionTime:t,lock:duration[j]-t})
      const draw=B.renderActors({fighters:[actor],elapsed:.2+j*.28+t},true)
      if(!draw)return
      const c=panes[j].getContext('2d')
      c.setTransform(1,0,0,1,0,0)
      c.clearRect(0,0,560,610)
      c.translate(242,582)
      c.scale(2.72,2.72)
      draw(c,actor)
    }
    let raf
    function freeze(){
      cancelAnimationFrame(raf)
      raf=0
      trigger.innerHTML=ic('play')+'慢动作'
      trigger.setAttribute('aria-pressed','false')
      panes.forEach((p,j)=>{
        p.parentNode.classList.remove('playing')
        sample(j,impact[j])
      })
    }
    freeze()
    trigger.onclick=()=>{
      if(raf)return freeze()
      trigger.setAttribute('aria-pressed','true')
      trigger.innerHTML=ic('pause')+'看定格'
      let last,step=-1,age=0
      function frame(now){
        if(!trigger.isConnected)return
        age+=Math.min(70,now-(last??now))/3000
        last=now
        const j=age<.28?0:age<.56?1:age<1.01?2:3
        if(step!==j){
          if(step>=0){
            panes[step].parentNode.classList.remove('playing')
            sample(step,impact[step])
          }
          if(j===3)return freeze()
          panes[j].parentNode.classList.add('playing')
          step=j
        }
        sample(j,age-.28*j)
        raf=requestAnimationFrame(frame)
      }
      raf=requestAnimationFrame(frame)
    }
  }
  function cinema(i){
    const n=previews()
    const char=fighter(i)
    open('cinema','觉醒特写',`<div class="gallery-nav">
      ${btn('cinema',ic('left'),'square',attribute((i+n-1)%n)+' aria-label="上一位"')}
      <b aria-live="polite">${i+1} / ${n}</b>
      ${btn('cinema',ic('next'),'square',attribute((i+1)%n)+' aria-label="下一位"')}
    </div>${btn('cinema',ic('retry')+'重播','dark again',attribute(i))}
      <canvas class="gallery-print" role="img" aria-label="${char.name}的${char.ultimate}" data-index="${i}" width="1600" height="900"></canvas>`,'gallery')
    const c=overlay.querySelector('canvas'), context=c.getContext('2d')
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
    loaded.then(()=>{
      let start
      function frame(now){
        if(!c.isConnected) return
        start??=now
        const t=reduced ? .64 : Math.min(.72,(now-start)/1080)
        context.fillStyle='#05091b'
        context.fillRect(0,0,c.width,c.height)
        B.drawAwakening(context,[{char}],t,{reduced})
        if(!reduced && t<.72) requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
  }
  const supplies=Object.entries(B.itemTypes)
  function lesson(){
    if(!match?.lessons)return
    match.pause()
    open('lesson','实战课堂',match.lessons.panel(),'lesson')
    match.lessons.bind(overlay,close)
  }
  function lab(){
    if(!match?.lab)return
    match.pause()
    match.lessons.stop()
    open('lab','训练实验室',match.lab.panel(true),'lab')
    match.lab.bind(overlay,close,match.duel)
  }
  function supply(){
    if(!match || match.mode!=='training' || match.game.over) return
    const touch=!$('touch').hidden
    match.pause()
    open('supply','训练道具箱',`<div class="itemshelf">${supplies.map(([id,m],i)=>
      btn('deliver',image('item-'+id)+`<div><h3>${m.name}</h3><p>${m.desc}</p><b>伤害 ${m.damage}%${id==='disc'?' × 2':''}</b></div>`,
        'supply-item',attribute(i)+` style="--tint:${m.tint}"`)).join('')}</div>
      <div class="supply-bottom"><b>选一件放在脚边，${touch?'点「抓投」':'按 U'} 拾取，再按一次投出。</b>
      ${btn('duel',ic('target')+'贴身练抓投','gold')}</div>`,'supplies')
  }
  function guide(){
    const rows=[
      ['移动','A / D','← / →','左摇杆'],['跳跃','W / 空格','↑','A'],['快速下落','S','↓','摇杆下'],
      ['普攻','J','1','X'],['蓄力重击','Q','6','LT'],['专属技','K','2','B'],['闪避 / 挣脱','L','3','LB / RB'],['拾取 / 抓投','U','4','RT'],['专属大招','I','5','Y']
    ]
    open('guide','操作指南',`<div class="keygrid">
      <div class="keyrow cap"><b>操作</b><b>1P</b><b>2P</b><b>手柄</b></div>
      ${rows.map(row=>`<div class="keyrow">${row.map((v,i)=>i?`<kbd>${v}</kbd>`:`<b>${v}</b>`).join('')}</div>`).join('')}</div>
      <div class="help"><p><b>重击</b>　按住蓄力，松开挥击。地面 ↑ 加重击上挑，空中 ↓ 加重击踏地。按住下再点方向键转身。</p>
      <p><b>抓投</b>　近身优先捡道具，空手可抓人。再按一次投出，配合上下键挑飞或下砸。被举起时按闪避挣脱。</p>
      <p><b>连招</b>　按住普攻打三连。突进、上挑、横扫分别按 JK、JJK、JQ，2P 按 12、112、16。</p>
      <p><b>反击</b>　空手在近战命中前 0.1 秒内闪避，蓝光亮起后 0.45 秒内点普攻。1P 按 L → J，2P 按 3 → 1。</p>
      <p><b>返场</b>　伤害越高越易被击飞。二段跳、闪避可返场，出界扣一命。最后留在场上者胜。Esc 或 P 暂停。</p></div>`,'wide controls')
  }
  let liveOnOpen
  function prefs(){
    if(modal!=='settings')liveOnOpen=options.live
    open('settings','游戏设置',`<div class="prefrows">
    ${[['music','背景音乐'],['sfx','游戏音效']].map(([k,n])=>`<label>${n}<input type="range" aria-label="${n}" data-level="${k}" min="0" max="100" value="${options[k]}"><output>${options[k]}</output></label>`).join('')}
    ${[['muted','静音'],['danmu','战斗弹幕'],['shake','画面震动'],['zoom','交手时拉近镜头'],['live','实时 3D 角色'],['cutins','觉醒特写'],['cinema','开场与决胜特写'],['drops','随机道具'+(match&&screen==='fight'?'（下局生效）':'')]].map(([k,n])=>
      `<div>${n}${btn('toggle',options[k]?'开':'关','switch '+(options[k]?'on':''),`data-key="${k}" aria-label="${n}" aria-pressed="${options[k]}"`)}</div>`).join('')}
      </div><small class="disclaimer">非官方同人游戏 · 角色与技能均为创意演绎</small>`)
  }
  function history(){
    const t=B.totals(), rounds=B.history()
    open('history','战绩回放',`<div class="totals">${[['对局',t.played],['获胜',t.wins],['击飞',t.kos],['命中',t.hits]].map(([k,v])=>`<div><strong>${v}</strong>${k}</div>`).join('')}</div>
      <p class="hint">1P 本机战绩 · 保留最近 10 局和最近 3 场回放</p>
      <div class="history">${rounds.map((r,i)=>{
        const c=character(r.players[0].id), d=new Date(r.date)
        return `<div class="entry">${image(c.id+'-face')}<div><b>${c.name} · ${r.winner===0?'胜利':r.winner<0?'平局':'第 '+(r.ranking.indexOf(0)+1)+' 名'}</b>
        <small>${modeNames[r.mode]} · ${B.stages.find(s=>s.id===r.stage).name} · ${Math.ceil(r.duration)} 秒</small></div>
        <span>${d.getMonth()+1}/${d.getDate()}　${d.toTimeString().slice(0,5)}</span>
        ${r.tape?btn('watch',ic('play')+'回放','white',attribute(i)):'<small class="old">仅战绩</small>'}</div>`
      }).join('')||`<div class="blank">${ic('trophy')}<b>还没有对战记录</b>完成一场单人或双人对战后，就可以在这里看回放。</div>`}</div>`,'wide')
  }
  function pause(){
    if(screen!=='fight'||!match||match.game.over) return
    match.pause()
    open('pause',currentReplay?'回放暂停':'已暂停',`<div class="pauseitems">
      ${btn('resume',ic('play')+'继续','gold primary')}
      ${btn('retry',ic('retry')+(currentReplay?'重新播放':'重新开始'),'white')}
      ${currentReplay?'':chapter?btn('route',ic('trophy')+'返回赛程','white'):btn('reselect',ic('local')+'重新选人','white')}
      <div>${btn('guide',ic('guide')+'操作','white')}${btn('settings',ic('settings')+'设置','white')}</div>
      ${btn('home',ic('home')+'返回主菜单','dark')}</div>`,'narrow')
  }
  function result(game,stored){
    const replay=!!currentReplay
    const won=game.winner===0
    const win=game.fighters[game.winner]
    const stage=game.stage.name
    const award=replay?'':B.honors.finish(game,stored)
    const progress=chapter&&!replay?B.route.finish(game):''
    match.stop()
    currentReplay=stored
    audio.scene('result')
    audio.play(won || (stored?.mode==='local' && win)?'win':'lose')
    const mode=stored?.mode||chapter?.mode||config.mode
    const role=i=>!i?'1P':mode==='boss'?'BOSS':mode==='local' && i===1?'2P':'CPU'
    const title=!win?'势均力敌 · 平局':mode==='boss'?(won?'挑战成功 · 击败赵敏！':'挑战失败 · 赵敏获胜'):`${role(win.index)}　${win.char.name} 获胜！`
    show('result',`<div class="result-title">${ic('trophy')}<h1>${title}</h1></div>
      <div class="results panel">
        <div class="summary">${replay?'回放结束':'本局战报'}　/　${chapter?'擂主之路':modeNames[mode]}　·　${stage}　·　${Math.ceil(game.elapsed)} 秒</div>
        <div class="row labels"><b>排名</b><b>角色</b><b>剩余命数</b><b>击飞</b><b>命中</b><b>造成伤害</b></div>
        ${game.ranking.map((n,i)=>{
          const f=game.fighters[n]
          return `<div class="row ${game.winner===n?'first':''}"><strong>${!win&&i<2?'–':i+1}</strong><b>${image(f.char.id+'-face')}<i class="p${n}">${role(n)}</i>${f.char.name}</b><span>${f.stocks}</span><span>${f.kos}</span><span>${f.hits}</span><span>${f.dealt}%</span></div>`
        }).join('')}
      </div>
      ${progress||award?`<div class="round-gains">${progress?'<span>'+ic('trophy')+progress+'</span>':''}${award?btn('honors',ic('bolt')+award+ic('next')):''}</div>`:''}
      <nav class="resultnav">${btn('home',ic('home')+'主菜单','white')}
        ${stored?.tape?btn('replay',ic('play')+'回放','white'):''}
        ${chapter?btn('route',ic('trophy')+(won?(B.route.status().complete?'查看奖杯':'下一关'):'返回赛程'),won?'gold':'white')+(!won?btn('rechallenge',ic('retry')+'重试本关','gold'):''):
        replay?btn('history',ic('trophy')+'战绩','gold'):btn('reselect','重新选人','white')+btn('retry',ic('retry')+'再来一局','gold')}
      </nav>`)
    // Keep the skyline, lanterns and moonlight from the last arena.
    const scenery=document.createElement('canvas')
    scenery.className='result-stage'
    scenery.width=1600
    scenery.height=900
    scenery.setAttribute('aria-hidden','true')
    B.drawStage(scenery.getContext('2d'),game.stage,game.elapsed,B.images.city,game)
    scene.prepend(scenery)
    if(win)B.showChampion(scene,win.char,options)
    if(win&&(won||mode==='local')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const confetti=document.createElement('div')
      confetti.className='celebrate'
      confetti.setAttribute('aria-hidden','true')
      confetti.innerHTML=Array.from({length:50},(_,j)=>
        `<i style="left:${j%2?1+j*11%14:85+j*13%14}%;animation-delay:${(j*3%27)/11-.9}s;animation-duration:${2.3+(j*7%18)/10}s"></i>`).join('')
      scene.prepend(confetti)
    }
    if(!replay) currentReplay=null
    lastRecord=stored
  }
  let lastRecord
  function start(record=null){
    match?.stop()
    const round=chapter||config
    const canSwap=!record && round.mode==='training' && round.picks.slice(0,2).includes(8)
    currentReplay=record
    const training=!record && round.mode==='training'
    const caption=chapter?'第 '+(round.map+1)+' 关':modeNames[round.mode]
    show('fight',`<div class="battle-actions">${record?tag('对战回放')+btn('speed','1×','dark'):training?
      btn('lesson','课堂','dark')+btn('lab','实验室','dark')+btn('dummy','陪练 · 静止','dark')+btn('refill','能量充满','dark')+btn('damage','伤害 0 / 100%','dark')+btn('supply','道具箱','dark supply'):tag(caption+' · '+B.stages[round.map].name)}</div>
      ${record?'<div id="timeline"></div>':btn('skip','跳过'+ic('right'),'dark skip-vs')}
      <div class="actions">${canSwap?btn('swapSkin','换装 · 0'+(config.skin+1),'dark swap-now'):''}${snd()}${full()}${iconBtn('pause','pause','暂停')}</div>`)
    match=B.startMatch({config:round,record,options,input,audio,onEnd:result,onError:()=>{home();toast('回放不完整，无法继续播放')}})
  }
  function updateSound(){
    settings()
    const button=scene.querySelector('[data-act=sound]')
    if(button) button.outerHTML=snd()
  }
  const actions={
    references:()=>open('references','赵敏 · '+B.outfits[config.skin].name,B.zhaoArt(config.skin,'turnaround',true),'gallery boss-print'),
    boss:()=>bossRoom(),wardrobe:()=>bossRoom(true),confirmSkin:select,
    zoomBoss:()=>{config.closeup=!config.closeup;bossRoom(editing);scene.querySelector('[data-act=zoomBoss]').focus({preventScroll:true})},
    moves:i=>B.showMoves({i,open,overlay,fighter,loaded,options,ic,btn,attribute,audio,second:screen==='select'&&config.mode==='local'&&slot===1}),
    branches:(i,el)=>B.showMoves({i,open,overlay,fighter,loaded,options,ic,btn,attribute,audio,second:screen==='select'&&config.mode==='local'&&slot===1,branch:true,initial:el?.dataset?.route}),
    practiceBranch:(i,el)=>{
      const route=el.dataset.route==='counter'?3:B.chains.list(fighter(i)).findIndex(m=>m.id===el.dataset.route)
      if(route<0)return
      const others=[...new Set([...config.picks,0,1,2,3])].filter(id=>id!==i)
      config.picks=[i,...others.slice(0,3)]
      config.mode='training'
      config.size=2
      slot=stance=0
      chapter=null
      start()
      match.lessons.start(8+route)
    },
    challenge:()=>startBoss(false),bossPlay:()=>startBoss(true),
    skin:i=>{setSkin(i);bossRoom(editing)},
    swapSkin:(_,el)=>{
      if(match?.mode!=='training')return
      const zhao=match.game.fighters.find(f=>f.char.id==='zhao')
      if(!zhao)return
      setSkin((config.skin+1)%B.outfits.length)
      zhao.char=fighter(8)
      el.textContent='换装 · 0'+(config.skin+1)
      toast('赵敏 · '+B.outfits[config.skin].name)
    },
    solo:()=>chooseMode('solo'),local:()=>chooseMode('local'),training:()=>chooseMode('training'),
    home,route,honors,guide,gallery,cinema,moods,combos,history,settings:prefs,close,select,maps,pause,resume:close,supply,lab,lesson,
    deliver:i=>{
      match.lessons.stop()
      const [id,m]=supplies[i]
      const success=match.trainingDrop(id)
      close()
      toast(success?`${m.name} · ${$('touch').hidden?'按 U':'点「抓投」'} 拾取`:'请先落地并结束抓投动作')
    },
    duel:()=>{
      match.lessons.stop()
      match.duel()
      scene.querySelector('[data-act=dummy]').textContent='陪练 · 静止'
      close()
      toast($('touch').hidden?'按 U 抓住陪练，再按 U 投出':'连续点两次「抓投」抓起并扔出陪练')
    },
    start:()=>start(),rechallenge:()=>start(),retry:()=>start(currentReplay),replay:()=>start(lastRecord),watch:i=>start(B.history()[i]),
    sound:()=>{options.muted=!options.muted;updateSound()},
    fullscreen:async()=>{
      try{ if(document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen() }
      catch{toast('当前浏览器无法全屏，可试用 F11')}
    },
    toggle:(_,el)=>{const k=el.dataset.key;options[k]=!options[k];updateSound();prefs()},
    slot:i=>{slot=i;select()},
    preset:start=>{config.picks=Array.from({length:4},(_,j)=>start+j);stance=0;select()},
    pick,pose:i=>{stance=i;select()},random:()=>pick((1+config.picks[slot]+Math.floor(Math.random()*7))%8),
    reselect:()=>{leave();slot=stance=0;select()},
    rule:(_,el)=>{
      const k=el.dataset.key
      config[k]=Number(el.dataset.value)
      if(k==='size'){slot=Math.min(slot,config.size-1);select()}else maps()
    },
    map:i=>{config.map=i;maps()},
    shuffle:()=>actions.map((config.map+1+Math.floor(Math.random()*(B.stages.length-1)))%B.stages.length),
    dummy:(_,el)=>{match.lessons.stop();el.textContent=match.toggleBot()?'陪练 · 还击':'陪练 · 静止'},
    damage:()=>{
      const n=match.trainingDamage()
      if(n!==undefined) toast(n?'伤害达到 100% · 濒危状态':'伤害已清零')
    },
    refill:()=>{
      match.refill()
      toast(`能量已满 · ${$('touch').hidden?'按 I':'点「大招」'}释放「${match.game.fighters[0].char.ultimate}」`)
    },
    speed:(_,el)=>{el.textContent=match.speed()+'×'},
    skip:()=>match?.skip()
  }
  root.addEventListener('click',e=>{
    if(e.target===overlay){close();return}
    const el=e.target.closest('[data-act]')
    if(!el || !actions[el.dataset.act]) return
    const a=el.dataset.act
    audio.play(['close','home','select'].includes(a)?'back':a==='start'?'ready':'select')
    actions[a](Number(el.dataset.i),el)
  })
  root.addEventListener('input',e=>{
    const key=e.target.dataset.level
    if(!key) return
    options[key]=Number(e.target.value)
    e.target.nextElementSibling.value=e.target.value
    settings()
  })
  root.addEventListener('pointerover',e=>{
    const el=e.target.closest('[data-act]')
    if(el && !el.contains(e.relatedTarget) && e.pointerType==='mouse') audio.play('hover')
  })
  document.addEventListener('fullscreenchange',()=>{
    const el=scene.querySelector('[data-act=fullscreen]')
    if(el) el.outerHTML=full()
    resize()
  })
  addEventListener('pointerdown',audio.unlock,{capture:true})
  addEventListener('keydown',e=>{
    audio.unlock()
    if(e.repeat||e.metaKey||e.ctrlKey||e.altKey) return
    const code=e.code
    if(!modal&&screen==='fight'&&root.classList.contains('spotlight')&&code==='Enter'){
      e.preventDefault()
      match.skip()
      return
    }
    if(code==='Escape'||(code==='KeyP'&&screen==='fight')){
      e.preventDefault()
      if(modal)close()
      else if(screen==='fight')pause()
      else if(screen==='maps')select()
      else if(screen==='select'&&config.mode==='boss')bossRoom()
      else if(screen==='boss'&&editing)select()
      else home()
      return
    }
    if(['cinema','moods','combos','moves','branches'].includes(modal) && (code==='ArrowLeft'||code==='ArrowRight')){
      e.preventDefault()
      const i=Number(overlay.querySelector('canvas').dataset.index)
      const n=modal==='moves'||modal==='branches'?B.allFighters.length:previews()
      actions[modal]((i+n+(code==='ArrowLeft'?-1:1))%n)
    }
    if(modal==='gallery' && (code==='ArrowLeft'||code==='ArrowRight')){
      e.preventDefault()
      gallery(1-Number(overlay.querySelector('.gallery-print').dataset.page))
    }
    if(modal || screen==='fight' || e.target.matches?.('input')) return
    if(screen==='boss'){
      if(code==='ArrowLeft'||code==='ArrowRight')actions.skin((config.skin+(code==='ArrowLeft'?4:1))%5)
      if(code==='Enter'&&!e.target.closest?.('button')) editing?select():startBoss(false)
      return
    }
    if(code==='Enter' && !e.target.closest?.('button')){
      e.preventDefault()
      if(screen==='route')return scene.querySelector('[data-route=play]')?.click()
      const act={home:'solo',select:'maps',maps:'start',result:chapter?'route':currentReplay?'home':'retry'}[screen]
      scene.querySelector('[data-act='+act+']')?.click()
    }
    if(screen==='select'){
      const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:4,ArrowDown:4}[code]
      if(step){e.preventDefault();pick((config.picks[slot]+step+8)%8)}
      if((code==='KeyQ'||code==='KeyE')&&config.mode!=='boss'){slot=(slot+(code==='KeyE'?1:-1)+config.size)%config.size;select()}
      if(code==='KeyZ'&&config.mode!=='boss')pick(8)
    }
    if(screen==='maps' && (code==='ArrowRight'||code==='ArrowLeft')){
      config.map=(config.map+(code==='ArrowLeft'?B.stages.length-1:1))%B.stages.length
      maps()
    }
  })
  addEventListener('blur',()=>{input.clear();if(screen==='fight'&&!modal) pause()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(screen==='fight'&&!modal)pause()
      audio.scene('hidden')
    }else audio.scene(screen==='fight'?modal?'pause':'fight':screen==='result'?'result':'menu')
  })
  home()
})()
