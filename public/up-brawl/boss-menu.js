(() => {
  'use strict'
  const B=globalThis.Brawl
  // The two original sheets use different scales and row spacing. Keep
  // each front view and its matching profile in the same coordinate system.
  const rows=[
    [1,186,2,315,510],[1,186,516,315,508],[1,186,1029,315,506],
    [2,130,5,380,635],[2,130,650,380,653]
  ]
  B.zhaoArt=(skin,cls='',both=false)=>{
    const [sheet,left,top,w,h]=rows[skin],width=both?(sheet===1?816:1024):w
    const [sw,sh]=sheet===1?[1024,1536]:[1199,1312]
    return `<div class="zhao-art ${cls} sheet${sheet}" role="img" aria-label="赵敏 · ${B.outfits[skin].name}${both?'正侧面设定':'立绘'}">
      <svg viewBox="${both?(sheet===1?142:117):left} ${top} ${width} ${h}" preserveAspectRatio="xMidYMid meet">
        <svg x="0" y="${top}" width="${sw}" height="${h}" viewBox="0 ${top} ${sw} ${h}" overflow="hidden">
        <image width="${sw}" height="${sh}" href="${B.asset('zhao-sheet'+sheet+'.webp')}"/>
        </svg>
      </svg></div>`
  }
  B.bossMenu=({config,options,scene,loaded,show,head,btn,image,ic,editing})=>{
    const i=config.skin, look=B.outfits[i],ch=B.bossLook(i)
    const choices=B.outfits.map((o,n)=>btn('skin',
      B.zhaoArt(n,'skin-ref')+`<i>0${n+1}</i><b>${o.name}</b>`+(i===n?`<span>${ic('check')}</span>`:''),
      'outfit'+(i===n?' selected':''),`data-i="${n}" aria-label="${o.name}" aria-pressed="${i===n}" style="--swatch:${o.color}"`)).join('')
    show('boss',`
      ${head('超级 BOSS',editing?'confirmSkin':'home')}
      <div class="boss-stage${config.closeup?' closeup':''}" aria-label="赵敏的角色预览">
        ${image('zhao-'+i,'boss-fallback')}<canvas width="752" height="700" role="img" aria-label="${look.name}战斗造型" hidden></canvas>
      </div>
      <nav class="model-tools">
        ${btn('zoomBoss',ic('target')+(config.closeup?'全身':'半身'),'dark','aria-pressed="'+!!config.closeup+'"')}
        ${btn('references',ic('gallery')+'设定图','dark')}
        ${btn('combos',ic('swords')+'连招','dark', 'data-i="8" hidden')}
        ${btn('moods','表情','dark','data-i="8" hidden')}
        ${btn('moves',ic('play')+'招式','dark demo-trigger','data-i="8"')}
      </nav>
      <article class="boss-info">
        <div class="boss-name"><h2>赵敏</h2><strong>御水宗师</strong><span>专属技 · 潮汐掌</span></div>
        ${btn('cinema','<canvas class="boss-impact" width="630" height="630" aria-hidden="true"></canvas>'+
          '<span class="ult-word">'+image('zhao-title')+'<b>聚拢对手，掀起三重巨浪</b></span>'+
          '<span class="ult-watch">'+ic('play')+'预览特写</span>','boss-skill','data-i="8" aria-label="泪流满面 · 预览特写"')}
        <div class="wear-title"><b>选择战衣</b><span>0${i+1} / 05</span></div>
        <div class="outfits" aria-label="五套战衣">${choices}</div>
        <p class="boss-note">${ic('bolt')}${editing?'战衣只改变外观，选定后会保留到下次对战。':'挑战时赵敏开局满能量，受到的击飞速度降低 25%。'}</p>
        <nav class="boss-nav">${editing?btn('confirmSkin',ic('check')+'确认换装','gold'):btn('bossPlay',ic('target')+'用赵敏训练','white')+btn('challenge',ic('swords')+'挑战赵敏'+ic('right'),'gold')}</nav>
      </article>`)
    scene.style.backgroundImage='url("'+B.asset('zhao-sea.webp')+'")'
    const cv=scene.querySelector('.boss-stage canvas'),fallback=scene.querySelector('.boss-fallback')
    const banner=scene.querySelector('.boss-impact')
    loaded.then(()=>{
      if(banner.isConnected)B.drawZhaoPortrait(banner.getContext('2d'),i,.4)
    })
    if(!options.live)return
    loaded.then(()=>{
      if(!cv.isConnected)return
      const reduced=matchMedia('(prefers-reduced-motion: reduce)')
      const f={char:ch,index:0,stocks:3,x:0,y:0,face:1,grounded:true,vx:0,vy:0,
        action:'idle',actionTime:0,damage:0,angle:0,lock:0,combo:0,pulse:0,carry:-1,caughtBy:-1}
      const ctx=cv.getContext('2d')
      let last=-Infinity
      function draw(now){
        if(!cv.isConnected)return
        if(!scene.inert && now-last>=40){
          last=now
          f.actionTime=now/1000
          const render=B.renderActors?.({fighters:[f],elapsed:f.actionTime},true)
          if(!render){cv.hidden=true;fallback.hidden=false;return}
          ctx.setTransform(1,0,0,1,0,0)
          ctx.clearRect(0,0,cv.width,cv.height)
          if(config.closeup){
            ctx.translate(360,1049)
            ctx.scale(5.38,5.38)
          }else{
            ctx.translate(365,671)
            ctx.scale(3.05,3.05)
          }
          render(ctx,f)
          if(cv.hidden){
            fallback.hidden=true
            cv.hidden=false
            for(const el of scene.querySelectorAll('.model-tools [hidden]'))el.hidden=false
          }
        }
        if(!reduced.matches || cv.hidden)requestAnimationFrame(draw)
      }
      draw(performance.now())
    })
  }
})()
