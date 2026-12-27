(() => {
  'use strict'
  const B=globalThis.Brawl ||= {}
  const storageKey='up-brawl.lessons.v1'
  const branchKey='up-brawl.lessons.branches.v1'
  const counterKey='up-brawl.lessons.counter.v1'
  // One choreography for the theatre and the interactive drill. Only the
  // opponent is scripted in the drill. All hit tests go through B.step.
  const release=72
  const contact=release+Math.round(B.powerHit?.active*60||6)
  const opening=contact-Math.round(B.evasion?.perfect*60||6)+1
  const drill=B.counterDrill={
    gap:94,opening,contact,
    opponent:frame=>({heavy:frame>=27&&frame<release}),
    sample:frame=>({dodge:frame===opening+1,attack:frame===contact+12})
  }
  const basics=[
    ['跑跳起步','移动后跳起来','A / D → W','方向 → 跳跃','移动一小段，再跳起来'],
    ['三连追击','连续命中三拳','长按 J','长按攻击','贴近陪练，连续打中三招'],
    ['蓄力击飞','蓄满重击后命中','按住 Q','按住重击','等脚下蓄力条变金，再松开'],
    ['空中重踏','从半空极速落地','W → S + Q','跳跃 → ↓ + 重击','起跳后同时按下落和重击'],
    ['贴身抓投','举起并扔出陪练','U → U','抓投 → 抓投','空手抓住陪练，再按一次投出'],
    ['道具投掷','用手套击中陪练','U → J','抓投 → 攻击','拾起脚边的重拳手套，向前投出'],
    ['专属一击','用角色技能命中','K','技能','面朝陪练，打出专属技'],
    ['觉醒收尾','打中大招最后一段','I','大招','能量已满，面朝陪练释放大招']
  ]
  const branchCards=[
    ['追击','J → K','攻 → 技','普攻命中后，马上按技能'],
    ['上挑','J → J → K','攻 → 攻 → 技','普攻连中两次，再按技能'],
    ['横扫','J → Q','攻 → 重击','第一拳命中后，轻点重击']
  ]
  function read(key,max){
    try{
      const value=Number(globalThis.localStorage.getItem(key))
      if(Number.isInteger(value)&&value>0&&value<=max)return value
    }catch{}
    return 0
  }
  // Keep the original byte intact so switching back to an earlier release
  // never discards medals already earned on the eight basic lessons.
  const baseMask=(1<<basics.length)-1
  let medals=read(storageKey,baseMask)|(read(branchKey,7)<<basics.length)|(read(counterKey,1)<<11)
  function complete(i){
    medals|=1<<i
    try{
      if(i<basics.length)globalThis.localStorage.setItem(storageKey,String(medals&baseMask))
      else if(i===11)globalThis.localStorage.setItem(counterKey,'1')
      else globalThis.localStorage.setItem(branchKey,String((medals>>basics.length)&7))
    }catch{}
  }
  const cleared=i=>!!(medals&(1<<i))
  const number=n=>String(n).padStart(2,'0')
  const mobile=()=>globalThis.document?.getElementById('touch')?.hidden===false
  // Use the very same projected bounds for drawing and HUD label placement.
  // The lower lane fits between the touch controls and above the scorecards.
  B.lessonHintBox=(game,v)=>{
    const top={l:434,t:102,r:1166,b:192}
    const bottom={l:504,t:618,r:1096,b:708}
    function coversHead(box){
      return game.fighters.some(f=>{
        if(!f.stocks||f.respawn)return false
        const x=f.x*v.z+v.x,y=f.y*v.z+v.y
        return x+82*v.z>box.l&&x-82*v.z<box.r&&y-209*v.z<box.b&&y-77*v.z>box.t
      })
    }
    if(!coversHead(top))return top
    return coversHead(bottom)?null:bottom
  }
  B.createLessons=(game,lab,duel)=>{
    const [hero,foe]=game.fighters
    const branches=game.rules>=5&&B.chains?B.chains.list(hero.char):[]
    const courses=basics.concat(branches.map((move,i)=>[move.name,...branchCards[i]]))
    const counter=game.rules>=6&&branches.length===3&&B.evasion?.move(hero.char)
    if(counter)courses.push([counter.name,'精准闪避后反击','L → J','闪避 → 反击','等进度条进入金色区域，再闪避'])
    const count=()=>courses.filter((_,i)=>cleared(i)).length
    let id=-1,progress=0,success=0,resetAt=0,reason='',startX=0,dropSetting,originalMode
    let attempted=false,frame=0
    const drilling=()=>id===11&&!success&&!resetAt
    function bot(){if(id===11)return drilling()?drill.opponent(frame):{}}
    function tempo(){
      if(!drilling())return 1
      if(progress===1)return .5
      if(frame>=opening-7&&frame<=contact)return .25
      return 1
    }
    function start(n){
      if(!game.training||!Number.isInteger(n)||n<0||n>=courses.length)return
      if(id<0){
        dropSetting=game.itemsEnabled
        originalMode=lab.mode
      }
      id=n
      frame=0
      game.inLesson=true
      progress=success=resetAt=0
      attempted=false
      reason=''
      duel()
      // A queued strike from the previous drill must not start a cut-in
      // after the next drill has already reset the stage.
      game.events.length=0
      lab.setMode('idle')
      // Only the exercise prop should be grabbable during a lesson.
      game.itemsEnabled=false
      const gap=id===11?drill.gap:[390,62,91,120,72,208,87,139][id]??72
      startX=hero.x=800-gap/2
      foe.x=800+gap/2
      if(id===5)B.trainingDrop(game,'glove')
      hero.energy=id===7?100:0
    }
    function stop(){
      if(id<0)return
      // Letting go of a scripted charge would hit a player exiting class.
      if(id===11&&!success)duel()
      id=-1
      game.inLesson=false
      game.itemsEnabled=dropSetting
      lab.setMode(originalMode)
    }
    function retry(text){
      if(!resetAt){reason=text;resetAt=game.elapsed+.88}
    }
    function pass(){
      complete(id)
      success=game.elapsed+(id===courses.length-1?2.5:1.2)
      resetAt=0
    }
    function practiceBranch(move,events,hit,input){
      const depth=move.id==='rise'?2:1
      for(const e of events){
        if(e.type==='attack'){
          attempted=true
          if(e.combo!==progress+1||e.combo>depth)
            return retry(depth===1?'只打一拳就接下一招':'打中两拳后立刻按技能')
        }else if(e.type==='chain'){
          if(e.branch!==move.id||e.depth!==depth||progress!==depth){
            if(move.id==='rise'&&e.depth===1)return retry('少了一拳，连中两次再按技能')
            return retry(move.id==='break'?'第一拳命中后按重击':'命中后接技能')
          }
          progress++
        }else if(['jump','dodge','charge','special','grab','ult','stomp','heavy'].includes(e.type)){
          return retry(progress?'接招慢了，命中后立刻接招':'先用普通攻击打中陪练')
        }
      }
      if(hit){
        if(hit.style==='chain'&&hit.branch===move.id&&progress===depth+1)return pass()
        if(hit.style!=='tap'||hero.action!=='attack'||hero.combo!==progress+1)
          return retry('按照提示重新连招')
        progress++
      }
      if(progress>depth){
        if(hero.action!=='chain'||hero.actionTime>move.wind+move.active)
          retry('没有打中，站在原地再试')
      }else if(progress){
        const nextJab=hero.action==='attack'&&hero.combo===progress+1
        if(!nextJab&&!B.chains.ready(hero))retry('连招中断，命中后马上接招')
      }else if((attempted&&hero.action!=='attack')||Math.abs(hero.x-startX)>48||input?.ult){
        retry('站在原地，先用普通攻击')
      }
    }
    function step(inputs){
      if(id<0)return
      if(success){
        if(game.elapsed>=success){
          if(id===courses.length-1)stop()
          else start(id+1)
        }
        return
      }
      if(resetAt){
        if(game.elapsed>=resetAt)start(id)
        return
      }
      if(hero.respawn||foe.respawn)return retry('出界了，回到起点再试')
      if(id===0&&(inputs[0]?.left||inputs[0]?.right)&&Math.abs(hero.x-startX)>28)progress=1
      const events=game.events.filter(e=>e.index===0)
      const has=type=>events.some(e=>e.type===type)
      const hit=events.find(e=>e.type==='hit'&&e.target===1)
      if(id===11){
        if(has('perfect'))progress=1
        if(progress===1&&has('counter'))progress=2
        if(progress===2&&hit?.style==='counter')return pass()
        if(has('dodge')&&frame<opening)return retry('闪早了，等进度条进入金色区域')
        if(hero.stun||game.events.some(e=>e.type==='hit'&&e.target===0))return retry('闪晚了，金色亮起就按闪避')
        if(progress===1&&!hero.counterTime)return retry('闪避成功后，松开再点一次攻击')
        if(progress===2&&hero.action!=='counter')return retry('反击落空，原地再试一次')
        if(!progress&&(frame>contact||(Math.abs(hero.x-startX)>28&&hero.action!=='dodge')||has('attack')||has('jump')))
          return retry('先站稳，看到金色提示再闪避')
        frame++
        return
      }
      if(id>=basics.length)return practiceBranch(branches[id-basics.length],events,hit,inputs[0])
      switch(id){
        case 0:
          if(progress&&has('jump'))return pass()
          break
        case 1:
          if(hit&&hero.action==='attack'){
            progress=hero.combo===progress+1?hero.combo:hero.combo===1?1:0
            if(progress===3)return pass()
          }
          if(progress&&!hero.comboTime)retry('这次断招了，试试按住不放')
          break
        case 2:
          if(has('heavy'))progress=hero.charge>=.999?1:0
          if(hit&&['crush','launcher'].includes(hit.style)){
            if(progress)return pass()
            return retry('松得太早，等蓄力条变金')
          }
          break
        case 3:
          if(has('stompLand'))return pass()
          progress=hero.grounded?0:1
          break
        case 4:
          if(has('catch'))progress=1
          if(progress&&has('throw'))return pass()
          break
        case 5:
          if(has('pickup'))progress=1
          if(progress&&hit?.style==='glove')return pass()
          if(!hero.item&&!game.items.length)retry('手套已补给，重新瞄准')
          break
        case 6:
          if(has('special'))progress=1
          if(progress&&hit&&(hero.action==='special'||hit.style==='shot'))return pass()
          if(progress&&hero.action!=='special'&&!game.shots.length)retry('靠近陪练，再打一次技能')
          break
        case 7:
          if(has('ult'))progress=1
          if(hit?.style==='ultimate')return pass()
          if(progress&&hero.action!=='ult')retry('重新补满能量，瞄准陪练')
      }
      if(id!==0&&id!==3&&Math.abs(hero.x-foe.x)>500)retry('离得太远了，重新站位')
      if(hit&&id!==0&&id!==3&&id!==1&&id!==7)retry('试试提示里的招式')
      if(id===1&&hit&&hero.action!=='attack')retry('三连击要用普通攻击')
      if(id===7&&hit&&!progress)retry('能量已满，直接开大')
    }
    function panel(){
      const active=id>=0
      const first=Math.max(0,courses.findIndex((_,i)=>!cleared(i)))
      const score=count()
      return `<div class="lesson-layout">
        <aside style="--tint:${hero.char.color}">
          ${hero.char.id==='zhao'?'<canvas width="630" height="630" aria-label="赵敏"></canvas>':'<img src="'+B.asset(hero.char.id+'-awake.webp')+'" alt="">'}
          <div><small>${hero.char.name} · ${score===courses.length?'全课通关':'实战进度'}</small>
          <strong>${score} <i>/ ${courses.length}</i></strong>
          <div class="lesson-track">${courses.map((_,i)=>'<i class="'+(cleared(i)?'passed':'')+'"></i>').join('')}</div></div>
        </aside>
        <div class="lesson-grid${branches.length?' advanced':''}">${courses.map(([title,hint,keys],i)=>
          `<button type="button" class="${i>=basics.length?'branch':''} ${cleared(i)?'passed':''} ${i===id?'current':''}" data-course="${i}">
            <em>${number(i+1)}</em><span>${title}<small>${i>=basics.length?keys+'　'+hint:hint}</small></span>${B.icon(cleared(i)?'check':'next')}</button>`).join('')}</div>
      </div>
      <div class="lesson-footer"><strong>任选一课开始，完成后自动进入下一课。</strong>
        ${active?'<button type="button" class="white" data-course="exit">退出课堂</button>':''}
        <button type="button" class="gold primary" data-course="${active?id:first}">${B.icon(active?'retry':'play')}${active?'重练本课':score===0?'开始练习':score===courses.length?'从头练习':'继续练习'}</button>
      </div>`
    }
    function bind(el,close){
      const portrait=el.querySelector?.('.lesson-layout canvas')
      if(portrait){
        const skin=hero.char.skin||0
        const paint=()=>{
          if(!portrait.isConnected)return
          const c=portrait.getContext('2d')
          c.clearRect(0,0,630,630)
          B.drawZhaoPortrait(c,skin,.42)
        }
        for(const name of ['zhao-head-awake','zhao-awake'+(skin?'-'+skin:'')]){
          const img=B.images[name]
          if(img&&!img.complete)img.addEventListener('load',paint,{once:true})
        }
        paint()
      }
      for(const button of el.querySelectorAll('[data-course]')){
        button.onclick=()=>{
          const s=button.dataset.course
          if(s==='exit')stop()
          else start(Number(s))
          close()
        }
      }
    }
    function draw(c,view){
      if(id<0||view.notice)return
      const [name,,keyboard,touch,tip]=courses[id]
      let main=success?'完成！':resetAt?'再试一次':mobile()?touch:keyboard
      const branch=branches[id-basics.length]
      let hint=tip
      if(success)hint=id<courses.length-1?'下一课  '+courses[id+1][0]:count()===courses.length?'全部课程完成！回到自由训练':'本次练习结束，回到自由训练'
      else if(resetAt)hint=reason
      else if(id===0&&progress)hint='现在跳起来！'
      else if(id===1)hint='连续命中  '+progress+' / 3　按住不放'
      else if(id===2&&hero.action==='charge')hint=hero.charge>=.999?'蓄满！松开重击':'蓄力  '+Math.round(hero.charge*100)+'%'
      else if(id===3&&progress)hint='空中同时按下落和重击'
      else if(id===4&&progress)hint='再按一次抓投，把陪练扔出去'
      else if(id===5&&progress)hint='按普通攻击，把手套投出去'
      else if(id===6)hint='命中陪练  ·  '+hero.char.skill
      else if(id===7)hint='使出  ·  '+hero.char.ultimate
      else if(id===11){
        if(progress===2){main='反击！';hint='瞄准对手  ·  '+name}
        else if(progress===1){main=mobile()?'点反击':'按 J';hint=mobile()?'精准闪避！点亮起的反击键':'精准闪避！现在点按普攻反击'}
        else if(frame>=opening){main=mobile()?'点闪避':'按 L';hint='现在闪避！'}
        else if(frame>=opening-7)hint='对手即将出拳，准备闪避'
      }
      else if(branch&&hero.action==='chain')hint=branch.desc
      else if(branch&&progress)hint=branch.id==='rise'&&progress===1?'再打一次普攻':branch.id==='break'?'现在按重击':'现在按技能'
      // Keep the actual impact and follow-through visible before showing
      // the result across the lower hint lane.
      if(id===11&&success&&success-game.elapsed>2.05)return
      const lane=B.lessonHintBox(game,view)
      if(!lane)return
      const ink='#0b1232',accent=success?'#53ffbc':resetAt?'#ff9997':id===11&&(progress||frame<opening)?'#6ff6ff':'#ffde24'
      c.save()
      c.translate(800,(lane.t+lane.b)/2)
      const half=(lane.r-lane.l)/2-2
      function text(value,x,y,size,color,width){
        c.font='900 '+size+'px "Microsoft YaHei","PingFang SC",sans-serif'
        c.textAlign='center'
        c.textBaseline='middle'
        c.fillStyle=color
        c.fillText(value,x,y,width)
      }
      c.beginPath()
      c.roundRect(-half,-43,2*half,86,14)
      c.fillStyle=ink+'f2'
      c.fill()
      c.strokeStyle='#fffde4'
      c.lineWidth=3
      c.stroke()
      c.beginPath()
      c.roundRect(10-half,-33,166,66,9)
      c.fillStyle=accent
      c.fill()
      text(main,93-half,0,27,ink,150)
      text(number(id+1)+' / '+number(courses.length)+'   '+name,83,-17,24,accent,2*half-208)
      text(hint,83,15,24,'#ffffff',2*half-208)
      if(drilling()&&progress<2){
        const l=194-half,w=2*half-218
        c.fillStyle='#3b476b'
        c.fillRect(l,31,w,7)
        if(progress===0){
          const cursor=l+w*Math.min(frame/(contact+1),1)
          c.fillStyle='#ffcc16'
          c.fillRect(l+w*opening/(contact+1),31,w*(1-opening/(contact+1)),7)
          c.fillStyle=accent
          c.fillRect(l,31,cursor-l,7)
          c.fillStyle='#fff'
          c.fillRect(cursor-3,27,6,15)
        }else{
          c.fillStyle=accent
          c.fillRect(l,31,w*hero.counterTime/B.evasion.window,7)
        }
      }
      if(branch&&!resetAt&&!success&&B.chains.ready(hero)){
        c.fillStyle='#53ffbc'
        c.fillRect(194-half,32,(2*half-218)*hero.link.grace/.32,5)
      }
      c.restore()
    }
    return {panel,bind,step,draw,start,stop,bot,get tempo(){return tempo()},get active(){return id>=0},get current(){return id}}
  }
})()
