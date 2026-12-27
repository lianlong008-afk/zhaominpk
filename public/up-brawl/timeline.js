(() => {
  'use strict'
  const B=globalThis.Brawl
  const hz=60
  const clamp=(x,max)=>Math.max(0,Math.min(x,max))
  function clock(frame){
    const s=Math.floor(frame/hz)
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  }

  // The cursor and the reconstructed arena always come from the same tape.
  // No input, bots, audio, score writers or effects run during this pass.
  B.seekReplay=(record,seconds)=>{
    const tape=B.playMatch(record)
    if(!tape)return null
    const stop=clamp(Math.round((Number(seconds)||0)*hz),record.frames)
    for(let frame=0;frame<stop;frame++){
      const inputs=tape.next()
      if(!inputs)return null
      B.step(tape.game,inputs,1/hz)
    }
    return tape
  }
  B.replayMoments=record=>{
    const tape=B.playMatch(record)
    const marks=[]
    if(!tape)return marks
    const g=tape.game
    for(let frame=1;frame<=record.frames;frame++){
      const inputs=tape.next()
      if(!inputs)break
      B.step(g,inputs,1/hz)
      for(const e of g.events){
        const reply=e.type==='hit'&&e.style==='counter'
        if(e.type!=='ko'&&e.type!=='ult'&&!reply)continue
        // Jump *before* the action, leaving enough time for a full cut-in.
        const ko=e.type==='ko'
        const start=Math.max(0,frame-(ko?96:reply?82:34))
        const name=g.fighters[ko&&e.killer>=0?e.killer:e.index].char.name
        const label=name+(ko?e.killer>=0?' · 击飞':' · 出局':reply?' · 反击':' · 觉醒')
        marks.push({frame,start,ko,label,...(reply?{reply}:{})})
      }
    }
    return marks
  }

  B.createTimeline=(record,host,seek)=>{
    const total=record.frames
    const marks=B.replayMoments(record)
    const stops=[...new Set(marks.map(m=>m.start))].sort((a,b)=>a-b)
    const pct=frame=>(100*frame/total)+'%'
    const jumpButton=(dir,name,icon)=>`<button type="button" data-jump="${dir}" title="${name}" aria-label="${name}">${B.icon(icon)}</button>`
    host.innerHTML=`
      ${jumpButton(-1,marks.length?'上个精彩片段':'后退 5 秒','left')}
      <div role="slider" tabindex="0" aria-label="回放进度" aria-valuemin="0" aria-valuemax="${total}" class="tape-scrub">
        <b></b><span></span>
        <div class="tape-line">${marks.map(m=>`<i class="${m.ko?'ko':m.reply?'reply':'ult'}" style="left:${pct(m.frame)}"></i>`).join('')}</div>
      </div>
      ${jumpButton(1,marks.length?'下个精彩片段':'前进 5 秒','next')}`
    const rail=host.querySelector('.tape-scrub')
    const label=rail.querySelector('span'),time=rail.querySelector('b')
    let current=0,drag=null,alive=true,position=-1
    function display(frame){
      if(frame===position)return
      position=frame
      const mark=marks.find(m=>m.frame>=frame)
      const info=mark?mark.label:marks.length?'尾声':'自由拖动'
      const readout=clock(frame)+' / '+clock(total)
      rail.style.setProperty('--played',pct(frame))
      rail.setAttribute('aria-valuenow',String(frame))
      rail.setAttribute('aria-valuetext',readout+'　'+info)
      if(time.textContent!==readout)time.textContent=readout
      if(label.textContent!==info)label.textContent=info
      label.classList.toggle('ko',!!mark?.ko)
      label.classList.toggle('reply',!!mark?.reply)
    }
    function update(seconds){
      if(!alive)return
      current=clamp(Math.round(seconds*hz),total)
      if(drag===null)display(current)
    }
    function jump(frame){
      if(!alive)return
      const target=clamp(frame,total-1)
      display(current=target)
      seek(target/hz)
    }
    function visit(dir){
      if(!stops.length)return jump(current+dir*hz*5)
      // Skip the lead-in we are already watching; wrap at either end.
      const dest=dir>0?stops.find(f=>f>current+2):stops.findLast(f=>f<current-12)
      jump(dest??(dir>0?stops[0]:stops.at(-1)))
    }
    for(const button of host.querySelectorAll('[data-jump]')){
      button.onclick=()=>visit(Number(button.dataset.jump))
    }
    function scrub(e){
      if(e.pointerId!==drag)return
      const r=rail.getBoundingClientRect()
      // The whole game rotates clockwise in portrait orientation.
      const ratio=r.width>r.height?(e.clientX-r.left)/r.width:(e.clientY-r.top)/r.height
      display(clamp(Math.round(ratio*total),total-1))
    }
    rail.onpointerdown=e=>{
      if(drag!==null||e.button!==0)return
      drag=e.pointerId
      rail.setPointerCapture(drag)
      scrub(e)
    }
    rail.onpointermove=scrub
    rail.onpointerup=e=>{
      if(e.pointerId!==drag)return
      scrub(e)
      drag=null
      jump(position)
    }
    rail.onlostpointercapture=rail.onpointercancel=e=>{
      if(drag===e.pointerId){drag=null;display(current)}
    }
    rail.onkeydown=e=>{
      const move={ArrowRight:hz,ArrowLeft:-hz,Home:-total,End:total}
      if(Object.hasOwn(move,e.code))jump(current+move[e.code])
      else if(e.code==='ArrowUp'||e.code==='ArrowDown')visit(e.code==='ArrowUp'?-1:1)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    update(0)
    return {update,destroy(){
      alive=false
      if(rail.parentElement===host)host.replaceChildren()
    }}
  }
})()
