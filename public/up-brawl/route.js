(() => {
  'use strict'
  const B=globalThis.Brawl ||= {}
  const key='up-brawl.route.v1'
  const levels=['简单','普通','困难']
  // Every tour meets each of the other seven creators exactly once.
  const rounds=[
    ['开场对决',2,60,2,'把对手逼到台边，蓄力重击将他打出场外。'],
    ['三人争擂',3,90,2,'借高台避开夹击，等两人缠斗时再出手。'],
    ['一命定胜负',2,60,1,'只有一次机会，留好二段跳和闪避返场。'],
    ['灯会大乱斗',4,120,2,'打破红灯笼回能，抢先开大清场。'],
    ['决战赵敏',2,120,3,'赵敏开场就能开大。留意三重巨浪，借涌泉返场。']
  ]
  const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
  const fresh=()=>({step:0,wins:0,losses:0})
  let hero=0,difficulty=1,pending=null,temporary=false
  const runs=Array.from({length:24},fresh)
  try{
    const data=JSON.parse(globalThis.localStorage.getItem(key))
    if(valid(data?.hero,7))hero=data.hero
    if(valid(data?.difficulty,2))difficulty=data.difficulty
    if(Array.isArray(data?.runs))runs.forEach((_,i)=>{
      const row=data.runs[i]
      if(valid(row?.step,5)&&valid(row.wins,999999)&&valid(row.losses,999999)){
        runs[i]={step:row.step,wins:row.wins,losses:row.losses}
      }
    })
  }catch{temporary=true}
  const run=()=>runs[difficulty*8+hero]
  function save(){
    try{
      globalThis.localStorage.setItem(key,JSON.stringify({hero,difficulty,runs}))
      temporary=false
    }catch{temporary=true}
  }
  function status(){
    return {hero,difficulty,step:run().step,complete:run().step===5,
      wins:runs.reduce((sum,r)=>sum+r.wins,0)}
  }
  function opponents(){
    const line=[1,3,4,6,2,5,7].map(i=>(hero+i)%8)
    return [[line[0]],line.slice(1,3),[line[3]],line.slice(4),[8]]
  }
  function start(skin){
    const record=run()
    if(record.step===5){record.step=record.losses=0;save()}
    const map=record.step
    const [,size,seconds,stocks]=rounds[map]
    const picks=[hero,...opponents()[map]]
    for(let i=0;picks.length<4;i++)if(!picks.includes(i))picks.push(i)
    pending={map,hero,difficulty,ids:picks.slice(0,size).map(i=>B.allFighters[i].id)}
    return {mode:map===4?'boss':'solo',picks,size,map,difficulty,stocks,seconds,skin}
  }
  function finish(game){
    if(!pending||!game?.over||game.training||game.stage?.id!==B.stages[pending.map]?.id||
      game.fighters?.length!==pending.ids.length||
      !pending.ids.every((id,i)=>id===game.fighters[i].char.id))return ''
    const {map,hero:who,difficulty:level}=pending
    const record=runs[level*8+who]
    const label='第 '+(map+1)+' 关'
    if(game.winner!==0){
      if(game.winner!==-1)record.losses=Math.min(999999,record.losses+1)
      save()
      return label+' · '+(game.winner===-1?'平局':'再接再厉')+'，可在本关重试'
    }
    pending=null
    record.step++
    record.losses=0
    if(record.step===5)record.wins=Math.min(999999,record.wins+1)
    save()
    return record.step===5?'五关全胜 · '+levels[level]+'擂主！':label+'通过 · 下一关 '+rounds[record.step][0]
  }
  function render(ui){
    const {show,scene,head,ic,skin=0,image,play,audio}=ui
    pending=null
    const {step,complete}=status()
    const record=run()
    const current=Math.min(step,4)
    const route=opponents()
    const fighter=B.roster[hero],enemies=route[current].map(i=>B.allFighters[i])
    const [title,size,seconds,stocks,hint]=rounds[current]
    const button=(kind,id,caption,extra='')=>
      `<button type="button" data-${kind}="${id}" ${extra}>${caption}</button>`
    const path=route.map(([i],j)=>{
      const target=B.allFighters[i]
      const state=j<step?'cleared':j===step?'current':'next'
      const mark=state==='cleared'?ic('check'):j===4?ic('trophy'):'0'+(j+1)
      return `<li class="${state}" ${j===step?'aria-current="step"':''} style="--enemy:${target.color}">
        <div>${image(target.id+'-face')}<strong>${mark}</strong></div>
        <span>${B.stages[j].name}</span></li>`
    }).join('')
    const roster=B.roster.map((c,i)=>{
      const cup=runs[difficulty*8+i].wins
      return button('hero',i,image(c.id+'-face')+(cup?ic('trophy'):''),
        `aria-pressed="${i===hero}" aria-label="${c.name}${cup?' · 已夺冠':''}" title="${c.name}"`)
    }).join('')
    const difficultyOptions=levels.map((name,i)=>button('level',i,name,`aria-pressed="${difficulty===i}"`)).join('')
    const foes=enemies.map(c=>c.name).join('、')
    const rival=enemies[0]
    const portrait=rival.i===8?'<canvas width="630" height="630" aria-label="赵敏"></canvas>':image(rival.id+'-awake')
    const badge=complete?'五关全胜':record.losses?'再战第 '+(step+1)+' 关':step===0?'第 1 关':'第 '+(step+1)+' 关'
    const playText=complete?'再战一轮':record.losses?'重试本关':step?'继续闯关':'开始闯关'
    show('route',`${head('擂主之路','home')}
      <div class="tour" style="--hero:${fighter.color};--rival:${rival.color}">
        <div class="tour-map">
          <div class="tour-line" style="--pct:${current*25}%"></div>
          <ol aria-label="五关赛程">${path}</ol>
        </div>
        <article class="tour-duel ${complete?'champion':''}">
          <div class="tour-lead">${image(fighter.id+'-awake')}<strong><i>1P</i>${fighter.name}</strong></div>
          <div class="tour-rival">${complete?ic('trophy'):portrait}
            <strong>${complete?levels[difficulty]+' · 冠军':foes}</strong></div>
          <div class="tour-preview">
            <span>${ic(complete?'trophy':'swords')}${badge}</span>
            <h2>${complete?fighter.name+' 称霸全场':title}</h2>
            <b>${complete?'本角色 · '+levels[difficulty]+'难度 · '+record.wins+' 次夺冠':
              (size===2?'1 对 1':size+' 人混战')+'　/　每人 '+stocks+' 命　/　'+seconds+' 秒'}</b>
            <p>${complete?'切换角色或难度，收集更多冠军奖杯。':hint}</p>
          </div>
        </article>
        <div class="tour-footer">
          <section><h3>选择出战选手</h3><div class="tour-roster">${roster}</div></section>
          <section><h3>挑战难度</h3><div class="tour-level">${difficultyOptions}</div></section>
          ${button('route','play',playText+ic('right'),'class="gold proceed"')}
        </div>
        <p class="tour-tip">${ic('check')}${temporary?'本机存储不可用，进度仅保留至关闭或刷新页面':'每位选手在各难度下单独保存进度'}</p>
      </div>`)
    scene.style.backgroundImage='linear-gradient(180deg,#07154022,#00072c1a 45%,#020d32eb 82%),url("'+B.asset('lantern.webp')+'")'
    const cv=scene.querySelector('.tour-rival canvas')
    if(cv){
      // A last-round checkpoint can open before the costume has been decoded.
      const paint=()=>{
        if(!cv.isConnected)return
        const ctx=cv.getContext('2d')
        ctx.clearRect(0,0,630,630)
        B.drawZhaoPortrait(ctx,skin,.42)
      }
      for(const key of ['zhao-head-awake','zhao-awake'+(skin?'-'+skin:'')]){
        const img=B.images[key]
        if(img&&!img.complete)img.addEventListener('load',paint,{once:true})
      }
      paint()
    }
    const root=scene.querySelector('.tour')
    root.onclick=e=>{
      const button=e.target.closest('button')
      if(!button)return
      const d=button.dataset
      if(d.route==='play'){
        audio?.play('ready')
        return play(start(skin))
      }
      if('hero' in d)hero=Number(d.hero)
      else if('level' in d)difficulty=Number(d.level)
      else return
      audio?.play('select')
      save()
      render(ui)
      if(!e.detail)scene.querySelector('hero' in d?'[data-hero][aria-pressed=true]':'[data-level][aria-pressed=true]')?.focus({preventScroll:true})
    }
  }
  B.route={render,finish,status}
})()
