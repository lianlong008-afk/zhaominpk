// A hit-confirmed finisher replaces the remaining jab(s). The three routes
// share inputs, but not reach, movement, timing or launch across the roster.
(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const routes = [
    ['rush', 'JK', '滑步追击，向前击飞'],
    ['rise', 'JJK', '跃起追击，向上挑飞'],
    ['break', 'JQ', '原地横扫，收招较慢']
  ]
  // Name, damage, startup & total frames, forward/back, up/down, step,
  // jump speed, horizontal and vertical launch scale. All distances refer
  // to the attacker's current position, not the spot the first jab landed.
  const profiles = {
    tim:[
      ['追焦闪击',13,4,25,197,15,81,73,48,0,1.11,.80],
      ['升格快门',13,5,30,181,23,169,82,28,369,.57,1.36],
      ['摇臂横扫',12,9,34,188,42,85,93,0,0,1.20,.88]
    ],
    bao:[
      ['红莲冲拳',16,6,29,139,34,90,74,54,0,1.17,.91],
      ['崩山升龙',16,7,36,145,48,163,76,35,428,.62,1.52],
      ['裂地摆拳',14,11,39,161,94,72,109,0,0,1.29,.86]
    ],
    lin:[
      ['追涨突袭',13,4,24,137,45,79,78,91,0,1.06,.91],
      ['涨停飞踢',14,5,31,146,33,198,78,47,490,.44,1.68],
      ['金线回旋',11,9,33,191,77,91,87,0,0,1.15,.81]
    ],
    he:[
      ['磁轨突进',14,5,26,159,52,88,82,57,0,1.08,.89],
      ['反重力场',13,6,32,166,82,172,99,23,392,.40,1.58],
      ['电磁环爆',12,10,36,171,171,119,117,0,0,1.16,.96]
    ],
    tomato:[
      ['爆茄飞撞',14,4,26,151,39,77,85,74,0,1.16,.77],
      ['弹射番茄',14,5,31,162,28,185,91,32,413,.68,1.42],
      ['爆汁旋踢',12,9,35,176,85,89,96,0,0,1.23,.83]
    ],
    luo:[
      ['当庭驳回',15,6,30,169,28,83,71,40,0,1.22,.78],
      ['举证上诉',15,7,36,172,35,175,86,22,347,.49,1.63],
      ['休庭横槌',14,11,40,203,35,93,102,0,0,1.31,.79]
    ],
    tiger:[
      ['飞身肘击',15,5,26,141,42,80,76,88,0,1.14,.85],
      ['极限飞膝',15,5,32,145,33,183,71,51,478,.65,1.56],
      ['回身鞭腿',13,10,35,184,92,87,86,0,0,1.25,.87]
    ],
    bunny:[
      ['滑音突进',13,4,25,162,63,93,84,62,0,1.05,.96],
      ['八度高音',13,5,32,167,98,191,109,32,451,.48,1.66],
      ['环绕音浪',11,9,34,176,176,128,123,0,0,1.14,1.04]
    ],
    zhao:[
      ['踏浪冲掌',15,5,28,159,46,86,85,68,0,1.13,.93],
      ['逆潮升掌',15,6,34,173,67,179,94,40,436,.54,1.57],
      ['回澜扫浪',13,10,38,187,146,109,116,0,0,1.22,.97]
    ]
  }
  const byId = new Map()
  for (const [fighter, moves] of Object.entries(profiles)) {
    byId.set(fighter, Object.freeze(moves.map((values, i) => {
      const [id, keys, desc] = routes[i]
      const [name,damage,wind,frames,reach,back,up,down,travel,hop,horizontal,vertical] = values
      return Object.freeze({id,name,keys,desc,damage,wind:wind/60,duration:frames/60,
        active:5/60,reach,back,up,down,travel,hop,horizontal,vertical})
    })))
  }
  function list(char) {
    return byId.get(char?.id ?? char) || []
  }
  // A whiff or a stray projectile during the jab cannot unlock a branch.
  // Two jabs must connect with at least one common opponent to earn the lift.
  function ready(f) {
    if (!f.link?.hits || !f.stocks || f.respawn) return 0
    return f.link.hits & f.link.first ? 2 : 1
  }
  function demo(id, frame) {
    if (frame === 0 || (id === 'rise' && frame === 7)) return {attack:true}
    if (frame === (id === 'rise' ? 13 : 6))
      return id === 'break' ? {heavy:true} : {special:true}
    return {}
  }
  B.chains = Object.freeze({list, ready, demo})
})()
