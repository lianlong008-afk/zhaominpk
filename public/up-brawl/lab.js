(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const choices = {
    idle: ['静止','原地等你出招','target'],
    counter: ['反击','硬直结束立即出拳','bolt'],
    dodge: ['闪避','硬直结束向外闪避','right'],
    fight: ['还击','按所选难度自由对战','swords']
  }
  const keys = {left:'←',right:'→',up:'↑',down:'↓',attack:'J',special:'K',dodge:'L',interact:'U',ult:'I',heavy:'Q'}
  const frames = t => Math.max(0,Math.ceil(t*60-1e-6))
  const actions = {
    idle:'待机',run:'移动',jump:'跳跃',fall:'下落',hit:'受击',charge:'蓄力',stomp:'重踏',
    dodge:'闪避',pickup:'拾取',toss:'投掷',grab:'抓取',carry:'举起',caught:'被抓',throw:'投出',escape:'挣脱'
  }
  function move(f){
    if(f.respawn) return '返场'
    if(f.action==='special') return f.char.skill
    if(f.action==='chain') return f.branch.name
    if(f.action==='counter') return f.counter.name
    if(f.action==='ult') return f.char.ultimate
    if(f.action==='attack') return f.angle>0?'下击':f.angle<0?'上击':'普攻 ×'+f.combo
    if(f.action==='heavy') return f.angle<0?'上挑重击':'横向重击'
    return actions[f.action] || '待机'
  }

  B.createLab = game => {
    const [player,foe] = game.fighters
    let mode='idle',speed=1,visible=true,react=false
    let hits,damage,best,lastHit,held,history
    function reset(){
      mode='idle'
      react=false
      hits=damage=best=0
      lastHit=-Infinity
      held=0
      history=[]
    }
    reset()
    function setMode(next){
      if(!Object.hasOwn(choices,next))return
      mode=next
      react=!!foe.stun
    }
    function toggle(){
      setMode(mode==='idle'?'fight':'idle')
      return mode==='fight'
    }
    // The engine reduces locks before reading commands. Emit one input on
    // the first legal frame, never force the animation or bypass cooldowns.
    function bot(normal){
      if(mode==='fight')return normal()
      if(mode==='idle'||!react)return {}
      if(foe.respawn||player.respawn||foe.caughtBy>=0){react=false;return {}}
      if(frames(foe.lock)>1||frames(foe.stun)>1)return {}
      const dodge=mode==='dodge'
      if(dodge&&frames(foe.dodgeCd)>1)return {}
      react=false
      const toward=player.x<foe.x?'left':'right'
      return dodge?{[toward==='left'?'right':'left']:true,dodge:true}:{[toward]:true,attack:true}
    }
    function step(inputs){
      const state=inputs[0]||{}
      let bits=0,i=0,chord=''
      for(const key in keys){
        if(state[key]){bits|=1<<i;chord+=keys[key]}
        i++
      }
      // Count the press edge once, including any directions still held.
      if(bits&~held){
        history.push(chord)
        if(history.length>5)history.shift()
      }
      held=bits
      for(const e of game.events){
        if(e.type==='hit' && e.index===0 && e.target===1){
          if(game.elapsed-lastHit>=.58)hits=damage=0
          hits++
          best=Math.max(best,hits)
          damage+=e.damage
          lastHit=game.elapsed
          react=mode==='counter'||mode==='dodge'
        }
        if(e.type==='ko'||(e.type==='hit'&&e.target===0)){
          react=false
          lastHit=-Infinity
        }
      }
    }
    // Fit the readout into the gap between the on-screen buttons and
    // the clock; fade it when a high jump would put a face underneath.
    function draw(c,view){
      if(!visible)return
      const active=game.elapsed-lastHit<.58
      const overlap=game.fighters.some(f=>{
        const x=f.x*view.z+view.x,y=f.y*view.z+view.y
        return !f.respawn && x>1130 && y>85 && y<255+240*view.z
      })
      c.save()
      if(overlap)c.globalAlpha=.18
      c.translate(1210,106)
      function box(x,y,w,h,r,fill){
        c.fillStyle=fill
        c.beginPath()
        c.roundRect(x,y,w,h,r)
        c.fill()
      }
      function text(label,x,y,size,color,width,align='left'){
        c.font='900 '+size+'px "Microsoft YaHei","PingFang SC",sans-serif'
        c.textAlign=align
        c.textBaseline='middle'
        c.fillStyle=color
        c.fillText(label,x,y,width)
      }
      box(0,0,358,138,14,'#0b1335e8')
      c.lineWidth=2
      c.strokeStyle='#d6f8ffbb'
      c.stroke()
      const cyan='#6af7ff',gold='#ffde38',white='#fffef2'
      text((active?'连段':'上次')+'  '+hits+' 击',16,26,24,active?gold:white,132)
      text('+'+damage+'%',162,26,26,gold,98,'center')
      text((view.speed??speed)+'×',337,26,23,cyan,62,'right')
      box(15,47,328,2,1,'#667597')
      text('1P  '+move(player),16,71,21,white,152)
      text('陪练硬直  '+frames(foe.stun)+' 帧',340,71,21,foe.stun?gold:'#b5cbe9',162,'right')
      if(!history.length)text('等待输入',17,110,21,'#a4b4d2',105)
      for(let j=0;j<history.length;j++){
        const newest=j===history.length-1
        box(16+j*66,93,61,34,7,newest?cyan:'#314675')
        text(history[j],46+j*66,111,22,newest?'#0b1335':white,54,'center')
      }
      c.restore()
    }
    function panel(lessons=false){
      const ico=k=>B.icon(k)
      const choice=(v,caption,selected)=>'<button type="button" data-lab="'+v+'" aria-pressed="'+selected+'">'+caption+'</button>'
      const modes=Object.entries(choices).map(([key,[label,hint,icon]])=>
        choice(key,'<b>'+ico(icon)+label+'</b><small>'+hint+'</small>',mode===key)).join('')
      return `<div class="lab-stats">
        <div class="lab-profile"><img alt="" src="${B.asset(player.char.id+'-face.webp')}"><span>1P · ${player.char.name}<b>${move(player)}</b></span></div>
        <div>最近连段<b>${hits} 击</b></div><div>连段伤害<b>+${damage}%</b></div>
        <div>最高连段<b>${best} 击</b></div><div>陪练硬直<b>${frames(foe.stun)} 帧</b></div>
      </div>
      <div class="lab-config"><h3>陪练模式</h3><span>反击和闪避只在陪练受击后触发</span></div>
      <div class="lab-modes" role="group" aria-label="陪练模式">${modes}</div>
      <div class="lab-options">
        <h3>训练速度</h3><div role="group" aria-label="训练速度">${choice('normal','1× 正常',speed===1)}${choice('slow','0.5× 慢放',speed===.5)}</div>
        <h3>实时数据</h3><div role="group" aria-label="实时数据">${choice('show','显示',visible)}${choice('hide','隐藏',!visible)}</div>
      </div>
      <div class="lab-bottom">
        ${lessons?'<button type="button" data-act="lesson" class="dark">'+ico('guide')+'去练习</button>':''}
        <button type="button" class="white" data-lab="duel">${ico('retry')}贴身重置</button>
        <button type="button" class="gold primary" data-act="close">${ico('play')}继续训练</button>
      </div>`
    }
    function bind(element,close,duel){
      for(const button of element.querySelectorAll('[data-lab]')){
        button.onclick=()=>{
          const option=button.dataset.lab
          if(option==='duel'){
            const keep=mode
            duel()
            setMode(keep)
            close()
            return
          }
          if(option==='normal'||option==='slow')speed=option==='normal'?1:.5
          else if(option==='show'||option==='hide')visible=option==='show'
          else setMode(option)
          for(const other of button.parentElement.querySelectorAll('[data-lab]')){
            other.setAttribute('aria-pressed',String(button===other))
          }
        }
      }
    }
    return {
      bot,step,draw,reset,toggle,panel,bind,setMode,
      get speed(){return speed},get mode(){return mode},get label(){return choices[mode][0]},
      get stats(){return {hits,damage,best,history:history.slice(),stun:frames(foe.stun),move:move(player)}}
    }
  }
})()
