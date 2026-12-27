// Real-time contact effects. Only the small core crosses a character's
// silhouette. The wake, shards, burn and pressure waves are behind the cast.
(() => {
  'use strict'
  const B=globalThis.Brawl ||= {}
  const {abs,min,max,cos,sin,PI}=Math
  const unit=t=>max(0,min(1,t))
  const ease=t=>1-(1-unit(t))**3
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const paper='#fffef0',dark='#101640'
  const accents=['#6df9ff','#ffb22a','#fff76a','#8effef','#ffbb39','#ffe29e','#ffef61','#ffc5ff','#a4ffff']
  const bright=f=>accents[f.char.i]||paper

  // Height and vertical sweep at contact correspond to the 3D jab, cross
  // and finisher poses. The curve trails the arm/knee, never the face.
  const swings=[
    [101,0,73,16,96,22],[105,5,98,17,72,39],[116,-24,36,-18,110,32],
    [90,27,76,-13,92,-21],[98,-26,92,13,87,16],[98,8,101,11,76,34],
    [71,-18,72,-13,122,-36],[116,22,96,15,87,-24],[104,-17,90,-11,111,26]
  ]
  // Taper both edges so short arcs remain legible at handheld resolution.
  function brush(c,color,x,y,mx,my,u,v,dx,dy){
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(mx+dx,my+dy,u,v)
    c.quadraticCurveTo(mx-dx,my-dy,x,y)
    c.fillStyle=color
    c.fill()
  }
  function swing(c,f){
    const t=f.actionTime,n=(f.combo-1)*2,row=swings[f.char.i]
    if(t<.027 || t>.25 || !row || !f.combo) return
    const power=f.combo===3,q=ease((t-.027)/(power?.075:.055))
    const lift=row[n],bend=row[n+1],tip=(power?131:112)*(.54+q*.46)
    const rise=unit((t-.05)/.13)
    const weight=q*(1-ease((t-(power?.142:.115))/.108))
    if(weight<=0) return
    c.save()
    c.translate(f.x,f.y-lift)
    c.scale(f.face,1)
    c.rotate((f.angle||0)*.41)
    c.globalAlpha=weight*.92
    // A long translucent sweep appears on the wind-up and is overtaken by
    // the much narrower edge as the blow enters its active frames.
    const tint=f.char.color,dy=bend*(rise-.52),tail=-1.84*bend
    const wash=c.createLinearGradient(-32,0,tip,0)
    wash.addColorStop(0,tint+'00')
    wash.addColorStop(.47,tint+'ad')
    wash.addColorStop(1,bright(f))
    for(const side of [-1,1]){
      const y=side*(power?27:19),wy=side*(power?40:28)
      brush(c,wash,-48,tail+wy,tip*.64,y+dy-bend*1.12,tip,dy+y*.49,0,power?23:15)
      brush(c,bright(f),-29,tail+wy*1.17,tip*.65,dy+wy*1.45-bend,tip-1,dy+y*.57,0,3.2)
      brush(c,paper,22,tail*.5+wy,tip*.72,dy+y-bend*.6,tip,dy+y*.47,0,4.3)
    }
    if(power){
      const sign=bend<0?-1:1
      const y=dy+sign*68
      brush(c,wash,4,-y,tip*1.86,-sign*37,tip*.46,y,31,3)
      brush(c,paper,14,-y,tip*1.96,-sign*30,tip*.46,y,10,1)
    }
    c.restore()
  }
  // Reconstruct the tail from the last fraction of free flight. Rewinding
  // gravity bends the path at the apex. A replay seek needs no trail history.
  function wake(c,f,game){
    const speed=Math.hypot(f.vx,f.vy)
    if(f.grounded || speed<365 || f.thrownTime>0 || f.actionTime<.028)return
    const w=unit((speed-365)/425)*unit(f.stun/.13)
    const back=min(.18,f.actionTime,248/speed)
    const x=-f.vx*back*(1+.28*back),y=-f.vy*back
    const sag=965*back*back
    const dx=-f.vy/speed,dy=f.vx/speed
    const tint=game.fighters[f.lastBy]?.char.color || f.char.color
    c.save()
    c.translate(f.x,f.y-79)
    c.globalAlpha=.82*w
    const wash=c.createLinearGradient(x,y+sag,0,0)
    wash.addColorStop(0,tint+'00')
    wash.addColorStop(.68,tint+'b8')
    wash.addColorStop(1,paper)
    brush(c,wash,x*1.13,(y+sag)*1.13,.41*x,.41*y,0,0,66*dx,66*dy)
    for(const side of [-1,1]){
      const r=side*(24+13*w)
      const k=side>0?.78:1
      brush(c,paper,k*x+r*dx*.35,k*(y+sag)+r*dy*.35,
        .38*x+1.62*r*dx,.38*y+1.62*r*dy,r*dx,r*dy,5*dx,5*dy)
      brush(c,tint,k*x+1.24*r*dx,k*(y+sag)+1.24*r*dy,
        .47*x+1.62*r*dx,.47*y+1.62*r*dy,.1*x+r*dx,.1*y+r*dy,2.8*dx,2.8*dy)
    }
    c.restore()
  }

  // Orient the entire fan in the direction of actual knockback. The first
  // two pulses of a pull instead burst out from below the victim.
  function burst(e,f,victim,game){
    const strong=e.strong,final=e.style==='ultimate',pull=e.style==='setup'
    const item=B.itemTypes?.[e.style]
    const tint=item?.tint||f.char.color,shine=item?'#fff99d':bright(f)
    const water=!item&&f.char.id==='zhao'
    const vx=pull?e.dir*.56:victim.vx,vy=pull?-1:victim.vy*(strong?1:.24)
    const angle=Math.atan2(vy,abs(vx))
    const seed=game.elapsed*9.7+f.index*2.68+victim.index*3.15
    const force=strong?unit((e.damage-10)/12):0
    const radius=final?136:strong?96+force*25:pull?61:71
    const count=strong?12:7, sparks=[]
    for(let i=0;i<count;i++){
      // A fan of long directional embers with a few shorter recoil flecks.
      const back=i>=count-3
      const a=(back?PI:0)+((i*2.37+seed)%2.8-1.4)*(back?1.14:.81)
      const r=.68+.3*sin(seed+i*2.61)
      const speed=(back?.81:1)*radius*(2.4+5.1*r)
      sparks.push({x:cos(a),y:sin(a),speed,len:(.12+.35*r)*radius,
        life:.17+r*.2,color:i%3===1?paper:shine})
    }
    // Jabs graze the near shoulder; the planted cross punches all the
    // way through. Leave the impact in place as the victim moves off it.
    const crush=e.style==='crush'
    const track=e.style==='counter'||e.style==='chain'||
      (f.action==='attack'&&['tap','heavy','upper','spike'].includes(e.style))||
      (f.action==='heavy'&&(crush||e.style==='launcher'))
    return {x:e.x-e.dir*min(crush?5:16,abs(e.x-f.x)*.18),y:e.y-(crush?28:strong?32:41),
      joint:track?{f,x:e.x,y:e.y+50,dir:e.dir,action:f.action}:null,
      born:game.elapsed,dir:Math.sign(vx)||e.dir,angle,tint,shine,water,strong,
      final,radius,sparks,spin:.16*sin(seed)}
  }
  function flare(c,color,r,flat){
    c.beginPath()
    // Irregular asymmetric impact silhouette, pointed along the launch.
    const points=[1.35,.38,.79,.33,1.06,.45,.81,.28,1.22,.34,.68,.3,1.15,.44,.82,.29]
    for(let i=0;i<points.length;i++){
      const a=PI*i/8
      c.lineTo(r*points[i]*cos(a),r*points[i]*sin(a)*flat)
    }
    c.closePath()
    c.fillStyle=color
    c.fill()
  }
  function pressure(c,h,s){
    const r=h.radius*(.96+.38*ease(s)),fade=1-s
    c.save()
    c.globalAlpha=.84*fade
    const glow=c.createRadialGradient(0,0,0,0,0,r)
    glow.addColorStop(0,paper)
    glow.addColorStop(.26,h.shine)
    glow.addColorStop(.62,h.tint+'95')
    glow.addColorStop(1,h.tint+'00')
    c.fillStyle=glow
    c.fillRect(-r,-r,r*2,r*2)
    flare(c,h.tint,r*fade,1.08)
    flare(c,h.shine,r*fade*.84,1.02)
    flare(c,paper,r*fade*.62,1)
    if(h.strong){
      // Overlapping, broken pressure arcs, thin on the exit side.
      for(const side of [-1,1]){
        c.save()
        c.scale(1,side)
        brush(c,h.tint,-.38*r,-1.14*r,1.15*r,-.56*r,.47*r,.51*r,13*fade,-10*fade)
        brush(c,paper,-.31*r,-1.11*r,1.12*r,-.5*r,.50*r,.45*r,5.8*fade,-4.7*fade)
        brush(c,h.shine,-.52*r,-1.24*r,.44*r,-.99*r,.64*r,-.53*r,0,5*fade)
        c.restore()
      }
    }
    c.restore()
  }
  function spray(c,h,t){
    for(const p of h.sparks){
      const s=t/p.life
      if(s>=1) continue
      const reach=.71*h.radius+p.speed*t*(1-.41*s)
      const x=reach*p.x,y=reach*p.y
      const lift=480*t*t
      const len=p.len*(1-s),r=(h.strong?4.3:3.1)*(1-s**2)
      c.save()
      c.globalAlpha=unit((1-s)*2.8)
      c.translate(x+lift*sin(h.angle),y+lift*cos(h.angle))
      c.rotate(Math.atan2(p.y,p.x))
      if(h.water){
        c.beginPath()
        c.ellipse(0,0,r*1.95,r,0,0,2*PI)
        c.fillStyle='#3edbff'
        c.fill()
        c.strokeStyle='#0c66b6'
        c.lineWidth=1.3
        c.stroke()
        brush(c,paper,-r,-r*.24,0,-r*.65,r,-r*.28,0,r*.59)
      }else{
        c.beginPath()
        c.moveTo(-len,0); c.lineTo(0,-r); c.lineTo(r*3,0); c.lineTo(-r,r)
        c.closePath()
        c.fillStyle=p.color
        c.fill()
        c.strokeStyle=h.tint
        c.lineWidth=r*.47
        c.stroke()
      }
      c.restore()
    }
  }
  function orient(c,h){
    c.translate(h.x,h.y)
    c.scale(h.dir,1)
    c.rotate(h.angle)
  }
  function contact(c,h,t,game){
    const s=t/(h.strong?.167:.123)
    if(s>=1)return
    const minimal=reduced?.matches
    const size=h.radius*(minimal?.3:.48-.25*s)
    c.save()
    orient(c,h)
    c.globalAlpha=unit((1-s)*2.8)
    // Constrain the core if anyone's head crosses this point during an
    // aerial hit or multi-target pull. Only the background plume expands.
    let r=size
    for(const f of game.fighters)if(f.stocks&&!f.respawn){
      r=min(r,max(8,(Math.hypot(f.x-h.x,f.y-144-h.y)-22)*.87))
    }
    c.rotate(h.spin)
    flare(c,dark,r,.85)
    flare(c,h.tint,r*.88,.85)
    flare(c,h.shine,r*.69,.82)
    flare(c,paper,r*.49,.85)
    if(!minimal){
      brush(c,paper,-r*1.25,0,0,0,r*1.4,0,0,2.7)
      brush(c,paper,0,-r*.72,0,0,0,r*.8,2,0)
    }
    c.restore()
  }
  B.createImpact=()=>{
    const hits=[]
    return {
      push(events,game){
        for(const e of events)if(e.type==='hit'){
          const f=game.fighters[e.index],victim=game.fighters[e.target]
          if(f&&victim) hits.push(burst(e,f,victim,game))
        }
      },
      behind(c,game,dt,live){
        // Use simulation time so impact freezes survive hit-stop, pause,
        // slow motion, and rendering multiple times within a single tick.
        let count=0
        for(const h of hits){
          const t=game.elapsed-h.born
          if(t<0||t>.38) continue
          hits[count++]=h
          if(h.joint){
            const {f,x,y,dir,action}=h.joint
            const tip=live&&t<.034&&f.action===action&&B.strikeAnchor?.(f)
            if(tip){
              // Pin the burst to the near surface even if the knuckles
              // overshoot on a close crossover or the target is airborne.
              h.x=x-dir*min(27,max(4,(x-tip.x)*dir))
              h.y=min(y-38,max(y-112,tip.y))
            }
            h.joint=null
          }
          if(reduced?.matches) continue
          c.save()
          orient(c,h)
          const s=t/(h.strong?.225:.155)
          if(s<1) pressure(c,h,s)
          spray(c,h,t)
          c.restore()
        }
        hits.length=count
        if(reduced?.matches)return
        for(const f of game.fighters)if(f.stocks&&!f.respawn){
          if(f.action==='attack') swing(c,f)
          else if(f.action==='hit') wake(c,f,game)
        }
      },
      front(c,game){
        for(const h of hits) contact(c,h,game.elapsed-h.born,game)
      }
    }
  }
})()
