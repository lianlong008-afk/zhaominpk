// Perfect evasion and its follow-up use simulation time, never render time.
(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const profiles = {
    // Name, damage, wind-up & total frames, reach, stride, launch scales.
    tim:    ['逆光回闪',14,5,26,153,108,1.11,.89],
    bao:    ['龙拳反轰',17,8,36,123,109,1.21,1.06],
    lin:    ['回调飞踢',14,5,27,127,130,.92,1.31],
    he:     ['反相脉冲',15,6,30,149,106,.97,1.19],
    tomato: ['爆茄回旋',15,6,29,133,120,1.15,.91],
    luo:    ['驳回重槌',17,8,35,146,102,1.24,.84],
    tiger:  ['极限反肘',16,6,31,115,130,1.16,1.05],
    bunny:  ['返场高音',14,5,28,151,111,.82,1.36],
    zhao:   ['回潮推掌',16,7,32,144,113,1.11,1.15]
  }
  const byId = new Map()
  for(const [id,[name,damage,wind,frames,reach,travel,horizontal,vertical]] of Object.entries(profiles)){
    byId.set(id,Object.freeze({id,name,damage,wind:wind/60,active:5/60,duration:frames/60,
      reach,travel,horizontal,vertical}))
  }
  B.evasion = Object.freeze({
    perfect:6/60, window:27/60,
    move:char=>byId.get(char?.id ?? char)
  })
})()
