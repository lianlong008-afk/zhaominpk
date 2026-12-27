// Counterattacks, landing and braking share the live IK. Presentation reads
// simulation time only, so a freeze, a replay seek and a slow display agree.
(() => {
  'use strict'
  const B=globalThis.Brawl ||= {}
  const {min,max,sin,PI}=Math
  const clamp=x=>min(1,max(0,x))
  const smooth=x=>(x=clamp(x),x*x*(3-2*x))
  const mix=(a,b,t)=>a+(b-a)*t
  const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))

  // Height, lateral shift, side bend, shoulder yaw. The wrist goals use
  // pelvis height, but kicks and the planted foot use the ground plane.
  const forms=[
    { // Tim turns his whole torso to brace the camera against the shoulder.
      wind:[52,-6,.11,.13],pose:[56,12,-.24,.72],
      hands:[[-8,13,22],[22,15,9]],hit:[[33,32,21],[60,29,10]],
      trail:[4,-6,-.12,.24],plant:42
    },
    { // Bao sinks below the line of attack and uncoils a rising rear cross.
      wind:[39,-9,-.19,.03],pose:[58,16,-.29,1.37],
      hands:[[-29,5,15],[41,41,12]],hit:[[74,41,23],[22,19,-9]],
      trail:[1,2,.19,.26],plant:47
    },
    { // Lin raises a bent knee, then leads a high arc with the heel.
      wind:[54,-6,-.18,.16],pose:[60,6,.38,.85],
      hands:[[-12,26,21],[38,19,13]],hit:[[-48,27,13],[28,48,19]],
      trail:[-3,3,.09,.29],plant:33
    },
    { // He rolls the phone out of a two-hand grip and fans the rear palm.
      wind:[54,-5,.06,.69],pose:[53,13,-.22,.02],
      hands:[[9,32,30],[20,29,24]],hit:[[-30,23,19],[76,29,13]],
      trail:[3,-6,-.12,-.15],plant:46
    },
    { // Tomato shields the fruit, pivots and drives it around in a backfist.
      wind:[51,-4,.08,-.35],pose:[52,15,-.28,1.41],
      hands:[[-38,38,13],[33,18,12]],hit:[[71,28,23],[18,25,-13]],
      trail:[3,-5,-.14,.29],plant:44
    },
    { // Luo shelters the book and lets the gavel head trail the wrist.
      wind:[64,-6,.14,.51],pose:[50,14,-.35,.1],
      hands:[[-12,20,25],[43,66,7]],hit:[[-7,12,25],[68,24,11]],
      trail:[2,-3,-.13,-.12],plant:44
    },
    { // BOY rotates into a folded forearm with the elbow as the contact.
      wind:[43,-8,-.12,1.09],pose:[51,18,-.44,.04],
      hands:[[-12,11,23],[12,37,25]],hit:[[5,18,24],[43,43,23]],
      trail:[3,-1,-.04,-.22],plant:48
    },
    { // Timo raises the microphone and sweeps her free arm from hip to sky.
      wind:[55,-6,.09,.11],pose:[62,13,-.13,1.28],
      hands:[[-34,8,18],[24,33,24]],hit:[[63,49,19],[38,38,23]],
      trail:[-4,2,.18,.17],plant:36
    },
    { // Zhao draws the wrists in close, then fans both palms from the waist.
      wind:[49,-7,.06,.96],pose:[53,12,-.13,.19],
      hands:[[10,35,26],[27,9,14]],hit:[[43,18,24],[76,40,10]],
      trail:[3,-3,-.05,-.17],plant:42
    }
  ]
  B.counterPose=(f,p)=>{
    const i=f.char.i,m=f.counter,t=f.actionTime,k=forms[i]
    const {wind,active,duration}=m
    // The hips start first. At the exact contact tick the wrist, boot or
    // elbow is fully extended, then turns across the five active frames.
    const load=pulse(t,0,.32*wind,.34*wind,.87*wind)
    const drive=pulse(t,.13*wind,.91*wind,wind+.73*active,duration-.032)
    const reach=pulse(t,.28*wind,wind,wind+active,duration-.066)
    const trail=pulse(t,wind,wind+active,wind+active+.02,duration-.048)
    const plant=pulse(t,0,.84*wind,wind+active,duration)
    const catchStep=pulse(t,wind+active,wind+.39*(duration-wind),wind+.48*(duration-wind),duration)
    const sweep=sin(PI*clamp((t-.27*wind)/(.73*wind+active)))
    const body=(name,v)=>mix(mix(p[name],k.wind[v],load),k.pose[v],drive)
    p.hip=body('hip',0)+k.trail[1]*trail-4*catchStep
    p.shift=body('shift',1)+k.trail[0]*trail
    p.lean=body('lean',2)+k.trail[2]*trail
    p.yaw=body('yaw',3)+k.trail[3]*trail
    p.nod+=.11*load-.064*drive+.09*trail
    p.turn+=-.17*load+.14*drive-.06*catchStep
    p.forcePose=reach
    p.pair(...k.hands,load)
    p.pair(...k.hit,reach)
    if(f.grounded){
      p.step(0,-26,7.6,0,load)
      p.step(1,18,16,-.48,load)
      const rearLift=i===2||i===8?0:i===7?18:7
      p.step(0,i===2?-13:-18,7.6+rearLift,-.046*rearLift,drive)
      p.step(1,k.plant,7.6,0,plant)
    }else{
      p.step(0,-21,36,-.93,drive)
      p.step(1,45,22,-.27,drive)
    }
    switch(i){
      case 0:
        p.cameraAim=[50-5*trail,30+3*sweep-7*trail,1.29+.21*trail]
        break
      case 1:
        p.left.y+=reach*(18*trail-14*load)
        p.left.z+=6*sweep
        break
      case 2:{
        const chamber=pulse(t,0,.43*wind,.53*wind,.95*wind)
        const fold=pulse(t,wind+active,wind+.5*(duration-wind),wind+.56*(duration-wind),duration)
        p.step(1,24,43,-.81,chamber)
        p.step(1,74-14*trail,87+12*trail,.27+.5*trail,reach)
        p.step(1,30,32,-.57,fold)
        p.propAngle+=.61*load-.38*drive
        break
      }
      case 3:
        p.propAngle+=.36*load-1.23*reach-.32*trail
        p.wrist=.52*reach
        p.right.z+=9*sweep
        p.left.y-=16*trail
        break
      case 4:
        p.left.y+=16*sweep-12*trail
        p.left.z+=10*sweep
        p.propAngle-=.57*reach+.35*trail
        break
      case 5:
        p.propAngle=mix(mix(p.propAngle,.17,load),-1.69,reach)-.46*trail
        p.wrist=.67*reach
        p.right.y+=13*load-9*trail
        break
      case 6:
        p.elbow=reach
        p.right.y+=7*trail
        p.wrist=-.44*reach
        break
      case 7:
        p.left.y+=17*trail
        p.left.z+=8*sweep
        p.propAngle=mix(p.propAngle,.95,reach)
        break
      case 8:
        p.left.y+=13*load+10*trail
        p.right.y-=13*trail
        break
    }
    return p
  }

  // From the fall pose, extend the lower ankle just before the deck meets
  // it. Projection is visual only. No collision or jump state is changed.
  B.prepareFootfall=(f,platforms,style,step)=>{
    if(!(f.vy>0)||!platforms)return
    let eta=.103
    for(const deck of platforms){
      const time=(deck.y-f.y)/f.vy
      if(time<0||time>=eta)continue
      const x=f.x+time*f.vx
      if(x>=deck.x-14&&x<=deck.x+deck.w+14)eta=time
    }
    if(eta>=.103)return
    const w=1-smooth(eta/.103)
    const lead=style.leap[0][1]<style.leap[1][1]?0:1
    for(let j=0;j<2;j++)
      step(j,(j?1:-1)*style.width+4,j===lead?7.6:12,j===lead?0:-.28,w)
  }

  // Keep part of the last stride during the stop. Never infer a footfall
  // merely from an idle timestamp (match start, replay seek, pose viewer).
  B.recoverStride=f=>{
    const t=f.actionTime,prior=f.footwork.t
    return {
      age:prior+t*.68*(1-.5*clamp(t/.15)),
      weight:smooth(prior/.095)*(1-smooth(t/.153))
    }
  }
  const depth=[12,17,10,13,15,11,17,12,13]
  B.settlePose=(f,p)=>{
    const i=f.char.i,t=f.actionTime,m=f.footwork
    const landing=m.from==='fall',run=f.action==='run'
    const strength=landing?.24+.76*clamp(m.speed/900):.58*smooth(m.t/.14)
    const bend=strength*pulse(t,-.018,.058,.069,.156)*(run?.7:1)
    const rebound=strength*pulse(t,.109,.164,.174,.254)*(run?.55:1)
    if(landing){
      const fall=clamp(m.speed/820),fade=1-smooth(t/(run?.111:.143))
      const [l,r,left,right]=p.style.leap
      p.hip=mix(p.hip,61-3*fall,fade)
      p.lean=mix(p.lean,p.style.lean-.14*fall,fade)
      p.pair([left[0],left[1]-7*fall,21],[right[0],right[1]-7*fall,5],fade)
      const trailing=l[1]<r[1]?1:0
      p.step(trailing,(trailing?1:-1)*p.style.width+4,12,-.28,1-smooth(t/.054))
      if(i===5||i===7)p.propAngle=mix(p.propAngle,i===5?-.31:.27,fade)
      p.shift+=2.3*bend
      p.lean-=.12*bend-.05*rebound
    }else{
      // The trunk checks over the planted heel and returns above the hips.
      p.shift+=8*bend-3*rebound
      p.lean+=.21*bend-.046*rebound
      p.yaw-=.16*bend
    }
    p.hip+=-depth[i]*bend+2.9*rebound
    p.nod+=.114*bend-.052*rebound
    p.left.y+=6*bend-3*rebound
    p.right.y+=3.6*bend-2.2*rebound
    p.propAngle+=(i===5?-.28:.13)*bend
    return p
  }
})()
