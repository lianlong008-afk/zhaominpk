(() => {
  'use strict'
  const B = globalThis.Brawl
  const tick = 1 / 60
  const canvas = document.getElementById('arena')
  const ctx = canvas.getContext('2d', {alpha:false})
  const clamp = (n,low,high) => Math.max(low,Math.min(high,n))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  // World physics and replay inputs stay in the original 1600 x 900 arena.
  // Anchor the deck rather than tracking jumps with a vertical camera bob.
  function arenaCamera(game,options){
    const floor = game.stage.platforms[0].y
    let zoom, focus=800, lift=0
    return (dt,shake) => {
      let left=1600, right=0, top=floor, active=0
      let minX=1600, maxX=0, head=floor, feet=floor
      for(const f of game.fighters){
        if(!f.stocks || f.respawn) continue
        active++
        minX = Math.min(minX,f.x)
        maxX = Math.max(maxX,f.x)
        head = Math.min(head,f.y-187)
        feet = Math.max(feet,Math.min(900,f.y+clamp(f.vy*.085,0,72)))
        // Look ahead only in the outbound direction. This buys time to widen
        // the frame on a launch without chasing small reversals of direction.
        const lead = clamp(f.vx*.115,-135,135)
        left = Math.min(left,f.x+Math.min(lead,0))
        right = Math.max(right,f.x+Math.max(lead,0))
        top = Math.min(top,f.y-187+clamp(f.vy*.10,-86,0))
      }
      const still = reduced.matches
      if(active && !game.over) {
        const spread = right-left
        const dynamic=options.zoom!==false&&!still
        const close = active===1 ? (zoom ?? 1) : dynamic ?
          (active===2?1.47:1.25)+.35*clamp((640-spread)/420,0,1) : still?1.21:active===2?1.4:1.21
        const maxZoom = Math.min(close,1330/Math.max(1,spread),
          526/Math.max(1,floor-top),620/Math.max(1,feet-top))
        const edge = clamp(Math.min(left,1600-right)/280,0,1)
        const target = 1+Math.max(0,maxZoom-1)*edge
        const delta = (left+right)/2-800
        // Within the central dead zone, hold the skyline completely still.
        const aim = still || active===1 ? 800 : 800+Math.sign(delta)*Math.max(0,Math.abs(delta)-75)*.75
        if(zoom===undefined) zoom=target
        const rate = target<zoom ? 6.5 : still ? 1.4 : dynamic ? 4.2 : 2.35
        zoom += (target-zoom)*(1-Math.exp(-rate*dt))
        focus += (aim-focus)*(1-Math.exp(-3.75*dt))
      }
      // Protect the frame even when a launch outruns the smoothing. The
      // clamp still permits a true ring-out at the original world boundary.
      const z = Math.min(zoom ?? 1,1600/clamp(maxX-minX+100,1,1600),
        900/clamp(feet-head+50,1,900))
      const kick = !still && shake>.6 ? shake : 0
      const low = clamp(42-minX*z,1600*(1-z),0)
      const high = clamp(1558-maxX*z,low,0)
      const ceiling = clamp(12-head*z,900*(1-z),0)
      const base = clamp(652-z*floor,900*(1-z),0)
      lift = Math.max(ceiling-base,lift*Math.exp(-7*dt))
      const x = clamp(800-z*focus+(kick ? (Math.random()-.5)*kick*1.4 : 0),low,high)
      const bottom = clamp(743-feet*z,ceiling,0)
      const y = clamp(base+lift+(kick ? (Math.random()-.5)*kick*.9 : 0),ceiling,bottom)
      return {x,y,z}
    }
  }
  // The simulation and the input tape always advance at 60 Hz. Effects run at display rate.
  B.startMatch = ({config, record, options, input, audio, onEnd, onError}) => {
    let playback = record && B.playMatch(record)
    if(record && !playback) { onError(); return null }
    const mode = record?.mode || config.mode
    const training = mode === 'training'
    let game = playback?.game || B.createGame({
      mode, stage:B.stages[config.map],
      roster:(mode === 'boss' ? [config.picks[0], B.boss.i] : config.picks.slice(0, config.size))
        .map(i => i === B.boss.i ? B.bossLook(config.skin ?? 0) : B.allFighters[i]),
      stocks:config.stocks, seconds:config.seconds, training, itemsEnabled:options.drops!==false
    })
    const writer = !playback && !training && B.recordMatch(game,mode)
    const bots = game.fighters.map((_,i) => B.createBot(i, config.difficulty))
    let fx = B.createFX(), hud = B.createHUD(game,mode)
    let camera=arenaCamera(game,options), lens=B.createLens(game,mode)
    const closeups=()=>options.zoom!==false&&!reduced.matches
    let intro = training || playback ? 0 : 1.95
    let paused = false, stopped = false, hold = 0, shake = 0, elapsed = 0, ending = 0, speed = 1
    let last = performance.now(), raf
    let counter = -1
    const lab=training && B.createLab?.(game)
    const lessons=lab && B.createLessons?.(game,lab,duel)
    const root = document.getElementById('game')
    const dummy=lessons&&root.querySelector('[data-act=dummy]')
    const climax=!playback&&!training?B.createClimax?.(game,options,mode):null
    const timeline=playback?B.createTimeline(record,document.getElementById('timeline'),seek):null
    let awakening = null, still
    // Recreate the exact recorded state at the tape cursor. Clear only
    // presentation state and preserve play speed and user preferences.
    function seek(seconds){
      if(stopped||!playback||paused)return
      const moved=B.seekReplay(record,seconds)
      if(!moved){onError();return}
      playback=moved
      game=moved.game
      camera=arenaCamera(game,options)
      lens=B.createLens(game,mode)
      fx=B.createFX()
      hud=B.createHUD(game,mode)
      elapsed=hold=ending=shake=0
      awakening=still=null
      root.classList.remove('awakening')
      timeline.update(game.elapsed)
      paint(0)
      last=performance.now()
    }
    function skip(){
      if(!climax?.active)return
      climax.skip()
      root.classList.remove('spotlight')
    }
    function cast(events){
      const fighters=events.map(e=>game.fighters[e.index])
      const duration=reduced.matches ? .65 : 1.08
      awakening={fighters,events,age:0,duration}
      root.classList.add('awakening')
      document.getElementById('notice').classList.remove('visible')
      audio.awaken(fighters,duration/speed)
    }
    input.setActive(!playback)
    canvas.hidden = false
    audio.scene('fight')
    function step(){
      const inputs = playback ? playback.next() : game.fighters.map((_,i) => {
        if(!i || (mode === 'local' && i===1)) return input.read(i)
        if(training) return lessons?.bot?.() ?? lab?.bot?.(()=>bots[i](game,tick)) ?? {}
        if(!training && game.elapsed < [1.45,.70,.15][config.difficulty]) return {}
        return bots[i](game,tick)
      })
      if(!inputs){ stopped=true; onError(); return }
      writer && writer.add(inputs)
      B.step(game, inputs, tick)
      if(lab)lab.step(inputs)
      if(lessons?.active){
        lessons.step(inputs)
        if(dummy){
          const caption='陪练 · '+(lessons.current===11?'出拳':lab.label)
          if(dummy.textContent!==caption)dummy.textContent=caption
        }
      }
      const ev = game.events
      if(ev.length){
        climax?.push(ev)
        hud.push(ev)
        const ult=options.cutins!==false && !game.over ? ev.filter(e=>e.type==='ult') : []
        if(ult.length) cast(ult)
        hold=Math.max(hold,lens.push(ev,closeups()))
        audio.events(awakening?ev.filter(e=>e.type!=='ult'):ev,game.fighters)
        for(const e of ev){
          if(e.type === 'hit'){
            hold = Math.max(hold,e.strong ? .047 : .016)
            shake = Math.max(shake, e.strong ? 10 : 3)
          } else if(e.type==='perfect'&&(e.index===0||e.target===0||mode==='local'&&(e.index===1||e.target===1))){
            hold=Math.max(hold,.084)
          } else if(e.type === 'ko' || (e.type === 'ult' && !awakening)){
            shake = 15
            hold = Math.max(hold,.058)
          }
        }
      }
      fx.push(ev,game)
    }
    function splash(text,alpha,scale){
      ctx.save()
      ctx.translate(800,game.over ? 384 : mode==='local' ? 281 : 264)
      if(!game.over) scale*=.82
      ctx.transform(scale,0,-.14,scale,0,0)
      ctx.globalAlpha = alpha
      ctx.lineJoin = 'round'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '1000 162px "Arial Black", "Microsoft YaHei", sans-serif'
      ctx.strokeStyle = '#fff9e5'
      ctx.lineWidth = 35
      ctx.strokeText(text,0,6)
      ctx.strokeStyle = '#080d30'
      ctx.lineWidth = 23
      ctx.strokeText(text,0,10)
      ctx.strokeText(text,0,0)
      const grad = ctx.createLinearGradient(0,-46,0,64)
      grad.addColorStop(0,'#ffff50')
      grad.addColorStop(1,'#ffa000')
      ctx.fillStyle = grad
      ctx.fillText(text,0,0)
      ctx.restore()
    }
    function paint(dt){
      const view = lens.frame(camera(dt,options.shake ? shake : 0),dt*speed,closeups())
      ctx.save()
      ctx.transform(view.z,0,0,view.z,view.x,view.y)
      shake *= Math.exp(-17*dt)
      B.drawStage(ctx,game.stage,game.elapsed,B.images.city,game)
      lens.shade(ctx,view)
      // Let the sparks bloom through hit-stop without losing the contact frame.
      fx.draw(ctx,game,dt*speed*(hold>0&&view.power?.38:1),options.live)
      B.drawForeground?.(ctx,game.stage,game.elapsed,game)
      ctx.restore()
      if(climax?.active)return view
      const hints = !playback && !lessons?.active && document.getElementById('touch').hidden && game.elapsed < (training ? 14 : 5)
      view.notice = training && document.getElementById('notice')?.classList.contains('visible')
      view.hints = hints && !view.notice && !view.power && !game.fighters.some(f=>f.stocks && !f.respawn &&
        Math.abs(f.x*view.z+view.x-800)<460 && (f.y-187)*view.z+view.y<(mode==='local'?197:150))
      view.lab=!!lab
      view.speed=speed
      view.lesson=!!lessons?.active
      if(!playback)input.feedback?.(game.fighters[0])
      if(!playback)B.honors?.draw(ctx,game,view)
      hud.draw(ctx,dt,options,view)
      if(lab) lab.draw(ctx,view)
      if(lessons) lessons.draw(ctx,view)
      if(view.hints){
        ctx.save()
        ctx.globalAlpha = Math.min(1, (training ? 14 : 5)-game.elapsed)
        ctx.textAlign = 'center'
        ctx.font = 'bold 23px "Microsoft YaHei", sans-serif'
        const keys=['1P　AD 移动　W 跳　S 落　J 连击　Q 重击　K 技能　L 闪避　U 抓投　I 大招']
        if(mode==='local') keys.push('2P　← → 移动　↑ 跳　↓ 落　1 连击　6 重击　2 技能　3 闪避　4 抓投　5 大招')
        for(let j=0;j<keys.length;j++){
          const y=101+j*47
          ctx.fillStyle='#090f2ed4'
          ctx.beginPath()
          ctx.roundRect(420,y,760,42,10)
          ctx.fill()
          ctx.fillStyle=j?'#ffb1ba':'#fffceb'
          ctx.fillText(keys[j],800,y+29,730)
        }
        ctx.restore()
      }
      if(intro>0){
        const n = Math.ceil(intro/.65)
        if(n!==counter){ counter=n; audio.play('count') }
        splash(n,1,.9+.42*(intro%.65/.65)**6)
      } else if(counter>=0 && game.elapsed<.46) {
        if(counter!==0){counter=0;audio.play('go')}
        splash('开战!',Math.min(1,(.46-game.elapsed)*6),1+.3*game.elapsed)
      }
      if(game.over) splash('结束!',1,.9 + .18*Math.min(1,ending*6))
    }
    function loop(now){
      if(stopped || paused) return
      let dt=Math.min(.075,Math.max(0,(now-last)/1000))
      last=now
      if(lab)speed=lab.speed*Math.max(.25,lessons?.tempo??1)
      if(climax?.active&&options.cinema===false)skip()
      if(climax?.active){
        // Opening and ring-out inserts hold the arena and the replay writer.
      } else if(awakening){
        // No simulation, input tape, camera, particles or HUD ticking during the insert.
        awakening.age+=dt*speed
        if(awakening.age>=awakening.duration || options.cutins===false){
          audio.events(awakening.events,game.fighters)
          awakening=null
          shake=15
          root.classList.remove('awakening')
        }
      } else if(intro>0){
        intro=Math.max(0,intro-dt)
      } else if(game.over){
        ending+=dt
        if(ending>=.85){
          input.setActive(false)
          stopped=true
          onEnd(game,writer ? writer.finish(game) : record)
          return
        }
      } else {
        // Consume only the frozen part of the frame. A sub-frame pause
        // must not cost a whole extra frame on a 30 Hz display.
        const frozen=Math.min(hold,dt*speed)
        hold-=frozen
        elapsed+=dt*speed-frozen
        while(!hold && elapsed>=tick && !game.over){
          elapsed-=tick
          step()
          if(stopped) return
          if(hold>0 || awakening) break
        }
      }
      timeline?.update(game.elapsed)
      if(climax?.active){
        if(!root.classList.contains('spotlight')){
          root.classList.add('spotlight')
          audio.play(game.over?'finalStamp':'versus')
        }
        climax.draw(ctx,dt,paint(0))
        if(!climax.active)root.classList.remove('spotlight')
      }else if(awakening){
        if(awakening.age===0){
          if(!still){
            still=document.createElement('canvas')
            still.width=canvas.width
            still.height=canvas.height
          }
          paint(0)
          still.getContext('2d').drawImage(canvas,0,0)
        } else ctx.drawImage(still,0,0)
        B.drawAwakening(ctx,awakening.fighters,awakening.age/awakening.duration,{reduced:reduced.matches})
      } else paint(dt)
      raf=requestAnimationFrame(loop)
    }
    function duel(){
      if(!training)return
      lab?.reset()
      awakening=null
      root.classList.remove('awakening')
      B.trainingDuel(game)
      lens.reset()
      camera=arenaCamera(game,options)
      fx=B.createFX()
      hud=B.createHUD(game,mode)
      hold=shake=elapsed=0
    }
    raf=requestAnimationFrame(loop)
    return {
      get game(){return game},mode,skip,
      pause(){
        if(stopped || paused) return
        paused=true
        input.setActive(false)
        cancelAnimationFrame(raf)
        audio.scene('pause')
      },
      resume(){
        if(stopped || !paused) return
        paused=false
        last=performance.now()
        input.setActive(!playback)
        audio.scene('fight')
        raf=requestAnimationFrame(loop)
      },
      stop(){
        stopped=true
        timeline?.destroy()
        root.classList.remove('awakening','spotlight')
        cancelAnimationFrame(raf)
        input.setActive(false)
        canvas.hidden=true
      },
      lab,lessons,duel,
      toggleBot(){ return lab.toggle() },
      trainingDrop(id){ return B.trainingDrop(game,id) },
      trainingDamage(){
        if(!training || awakening) return
        const damage=game.fighters.some(f=>f.damage>=B.dangerAt) ? 0 : B.dangerAt
        for(const f of game.fighters) if(!f.respawn) f.damage=damage
        return damage
      },
      speed(){return speed=speed===1?2:speed===2 ? .5 : 1},
      refill(){game.fighters[0].energy=100}
    }
  }
})()
