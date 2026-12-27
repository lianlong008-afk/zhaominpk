// Skill theatre uses a private arena. It never starts an input session, adds
// to the user's history, or advances a paused training match.
(() => {
  'use strict'
  const B=globalThis.Brawl
  const tick=1/60
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  // No upper deck behind the fighters' heads when the camera is this close.
  const stage={...B.stages[2],platforms:B.stages[2].platforms.slice(0,1)}
  const gap=[292,125,177,147,253,143,176,159,141]
  let speed=1,ordinary='special',route='rush'
  B.showMoves=({i,open,overlay,fighter,loaded,options,ic,btn,attribute,audio,second,branch=false,initial})=>{
    const n=B.allFighters.length,ch=fighter(i),other=fighter(i===8?1:(i+1)%8)
    const page=branch?'branches':'moves'
    if(initial==='counter')route=initial
    let kind=branch?route:ordinary
    const drill=B.counterDrill
    const branches=[...B.chains.list(ch),{...B.evasion.move(ch),id:'counter',keys:'LJ',desc:'精准闪避后点按普攻，转身反击'}]
    const keys=move=>second?move.keys.replaceAll('J','1').replace('K','2').replace('Q','6').replace('L','3'):move.keys
    const choice=(k,key,name)=>`<button data-sample="${k}" aria-pressed="${k===kind}"><kbd>${key}</kbd>${name}</button>`
    open(page,ch.name+(branch?' · 组合技':' · 招式演练'),`
      <nav class="gallery-nav">
        ${btn(page,ic('left'),'square',attribute((i+n-1)%n)+' aria-label="上一位"')}
        <b aria-live="polite">${i+1} / ${n}</b>
        ${btn(page,ic('next'),'square',attribute((i+1)%n)+' aria-label="下一位"')}
      </nav>
      ${btn(branch?'moves':'branches',branch?'基础招式':'组合技','gold swap-demo',attribute(i))}
      <button class="dark again" data-restart>${ic('retry')}重播</button>
      <div class="demo-frame">
        <canvas width="1600" height="832" data-index="${i}" aria-label="${ch.name}的${branch?'组合技':'专属技与大招'}实战演示"></canvas>
        ${branch?'<div class="combo-call"></div><div class="combo-script"></div>'+btn('practiceBranch',ic('target')+(second?'用 1P 练习':'实战练习'),'gold drill-now',attribute(i)):''}
        <output></output><div class="demo-time"></div>
      </div>
      <nav class="demo-keys ${branch?'branch-keys':''}">
        ${branch?branches.map(m=>choice(m.id,keys(m),m.name)).join(''):`${choice('special',second?'2':'K',ch.skill)}
        ${choice('ult',second?'5':'I',ch.ultimate)}
        ${choice('heavy',second?'6':'Q','蓄力')}
        ${choice('rise',second?'↑6':'WQ','上挑')}
        ${choice('stomp',second?'↓6':'SQ','重踏')}`}
        <button data-rate aria-pressed="${speed!==1}">慢动作</button>
        <button data-run></button>
      </nav>`,'gallery demo')
    const cv=overlay.querySelector('.demo-frame canvas')
    const c=cv.getContext('2d'),bar=overlay.querySelector('.demo-time')
    const run=overlay.querySelector('[data-run]'),rate=overlay.querySelector('[data-rate]')
    const score=overlay.querySelector('output'),choices=overlay.querySelectorAll('[data-sample]')
    const script=overlay.querySelector('.combo-script'),call=overlay.querySelector('.combo-call')
    let prompts
    let g,fx,prev=0,frame=0,acc=0,stop=0,hits=0,paused=false,started=false,duration
    function label(){
      run.innerHTML=paused?ic('play')+(frame?'继续':'播放'):ic('pause')+'暂停'
    }
    function reset(autoplay=true){
      g=B.createGame({stage,training:true,itemsEnabled:false,roster:[ch,other],seed:549})
      const [a,b]=g.fighters
      const big=kind==='ult'
      const distance=branch?kind==='counter'?drill.gap:91:big?(i===0?315:i===2?132:196):kind==='special'?gap[i]:kind==='rise'?86:116
      a.x=780-distance/2;b.x=780+distance/2
      a.energy=big?100:0
      fx=B.createFX()
      frame=prev=stop=acc=hits=0
      duration=big?Math.ceil(60*ch.finisher.duration)+71:kind==='special'?116:kind==='counter'?154:130
      if(branch){
        const move=branches.find(m=>m.id===kind)
        overlay.querySelector('.drill-now').dataset.route=kind
        call.innerHTML='<b>'+move.name+'</b><span>'+move.desc+'</span>'
        script.innerHTML=[...keys(move)].map(k=>'<kbd>'+k+'</kbd>').join(' → ')+
          (kind==='counter'?'<b>等对手出拳</b>空手近身':'<b>普攻命中后衔接</b>'+(kind==='break'?'不消耗技能':'共用技能冷却'))
        prompts=script.querySelectorAll('kbd')
      }
      paused=!autoplay
      score.hidden=true
      for(const button of choices)button.setAttribute('aria-pressed',String(button.dataset.sample===kind))
      label()
      if(started)draw(0)
    }
    function draw(dt){
      const [a,b]=g.fighters,floor=g.stage.platforms[0].y
      // A closer view than a match. Leave headroom for rising attacks.
      const z=Math.min(branch?2.56:kind==='ult'?1.92:2.25,1210/Math.max(1,Math.abs(b.x-a.x)),565/(203+floor-Math.min(a.y,b.y)))
      const center=780+Math.min(165,Math.max(-165,(a.x+b.x)/2-780))
      c.save()
      c.translate(800-z*center,651-z*floor)
      c.scale(z,z)
      B.drawStage(c,g.stage,g.elapsed,B.images.city)
      fx.draw(c,g,dt,options.live)
      B.drawForeground?.(c,g.stage,g.elapsed)
      c.restore()
      bar.style.transform='scaleX('+frame/duration+')'
    }
    function play(now){
      if(!cv.isConnected)return
      const delta=Math.min(.06,(now-(prev||now))/1000)
      prev=now
      if(!paused&&!document.hidden){
        if(frame>=duration){
          if(reduced.matches){paused=true;label()}
          else reset()
        }else if(stop>0)stop-=delta
        else{
          acc+=delta*speed
          let elapsed=0
          while(acc>=tick&&frame<duration){
            // Use the same held inputs and release edge as the live game.
            let cast={},reply={}
            if(kind==='counter'){
              cast=drill.sample(frame)
              reply=drill.opponent(frame)
              if(cast.dodge||cast.attack)prompts[cast.dodge?0:1].classList.add('lit')
              const cue=script.querySelector('b')
              if(frame===drill.opening-12)cue.textContent='准备闪避'
              if(cast.dodge)cue.textContent='现在闪避'
              if(cast.attack)cue.textContent='转身反击'
            }else if(branch){
              cast=B.chains.demo(kind,frame-22)
              const next=Array.from(prompts).find(k=>!k.classList.contains('lit'))
              if(next&&(cast.attack||cast.special||cast.heavy))next.classList.add('lit')
            }else if(kind==='heavy'||kind==='rise'){
              if(frame>=12&&frame<54)cast={heavy:true,up:kind==='rise'}
            }else if(kind==='stomp'){
              if(frame===12)cast={up:true}
              if(frame===33)cast={heavy:true,down:true}
            }else if(frame===23)cast={[kind]:true}
            B.step(g,[cast,reply],tick)
            fx.push(g.events,g)
            if(g.events.length)audio?.events(g.events,g.fighters)
            elapsed+=tick;acc-=tick;frame++
            for(const e of g.events)if(e.type==='perfect'){
              script.querySelector('b').textContent='精准闪避！点按普攻'
              if(!reduced.matches)stop=.30
            }else if(e.type==='hit'&&e.index===0){
              hits++
              score.hidden=false
              score.textContent=hits+' 次命中　+'+Math.round(g.fighters[1].damage)+'%'
              if(!reduced.matches)stop=branch?(e.strong?.22:.125):e.strong?.07:.035
            }
            if(stop>0)break
          }
          if(elapsed)draw(elapsed)
        }
      }
      requestAnimationFrame(play)
    }
    overlay.querySelector('[data-restart]').onclick=()=>reset()
    for(const button of choices)button.onclick=()=>{
      kind=button.dataset.sample
      if(branch)route=kind
      else ordinary=kind
      reset()
    }
    run.onclick=()=>{
      if(frame>=duration)return reset()
      paused=!paused;label()
    }
    rate.onclick=()=>{
      speed=speed===1?.4:1
      rate.setAttribute('aria-pressed',String(speed!==1))
    }
    reset(!reduced.matches)
    loaded.then(()=>{
      if(!cv.isConnected)return
      started=true
      draw(0)
      requestAnimationFrame(play)
    })
  }
})()
