(() => {
  const B = globalThis.Brawl ||= {}
  B.asset ||= file => 'art/'+file
  // Reach is measured from the caster's torso to the target's torso. Launch
  // values scale horizontal speed and lift independently on the final impact.
  const finishers = {
    tim: ['万帧追光','水平快门光束，远程击飞', {
      times:[.18,.36,.64], duration:.95, forward:820, back:25, up:68, down:68,
      damage:[5,6,18], launch:[1.20,.81]
    }],
    bao: ['红莲裂地','震裂脚下地面，掀飞两侧对手', {
      times:[.29,.53,.8], duration:1.14, forward:430, back:430, up:106, down:52,
      damage:[6,7,20], launch:[1.17,1.35]
    }],
    lin: ['涨停风暴','前方金线拔地而起，向上挑飞', {
      times:[.2,.46,.72], duration:1.03, forward:270, back:20, up:520, down:92,
      damage:[4,8,20], launch:[.80,1.99]
    }],
    he: ['量子磁场','磁场聚拢四周对手后引爆', {
      times:[.19,.51,.86], duration:1.12, forward:344, back:344, up:344, down:344,
      damage:[4,4,21], launch:[1.25,1.45], radii:[344,344,344], pull:310
    }],
    tomato: ['番茄轰炸','前方降下三轮爆裂番茄雨', {
      times:[.34,.59,.91], duration:1.23, forward:470, back:105, up:315, down:140,
      damage:[8,8,13], launch:[1.08,1.13]
    }],
    luo: ['终审落槌','巨槌砸落，重击前方对手', {
      times:[.31,.68,.94], duration:1.28, forward:340, back:15, up:268, down:207,
      damage:[3,6,25], launch:[1.32,1.13]
    }],
    tiger: ['极限穿梭','相机残影连拳，向前猛击', {
      times:[.14,.29,.55], duration:.91, forward:335, back:26, up:116, down:112,
      damage:[7,7,18], launch:[1.23,1.05]
    }],
    bunny: ['星海安可','三圈音浪逐渐扩散，震飞对手', {
      times:[.16,.47,.84], duration:1.17, forward:450, back:450, up:450, down:450,
      damage:[5,7,18], launch:[1.15,1.26], radii:[270,360,450]
    }]
  }
  B.inFinisher = (move, dx, dy, phase) => {
    if (move.radii) return dx*dx + dy*dy <= move.radii[phase] ** 2
    return dx >= -move.back && dx <= move.forward && dy >= -move.up && dy <= move.down
  }
  B.roster = [
    ['tim','Tim','影视飓风','极限摄影师','超频闪光','举起相机按下快门，用一道强光把对手击飞。','projectile','#229aff',3,4,3,2.7],
    ['bao','旭旭宝宝','游戏直播','电竞拳手','崩山重拳','腾空蓄力，一拳砸向台面，震飞附近的对手。','slam','#ff4045',5,2,2,3],
    ['lin','小Lin说','财经科普','财经主播','牛市突袭','手持金币直线突进，既能横扫对手，也能冲回台上。','dash','#ffb600',2,5,3,2.5],
    ['he','何同学','数码科技','数码发明家','全域脉冲','启动手机脉冲装置，向四周释放电磁波。','burst','#10d6a4',3,3,4,2.8],
    ['tomato','老番茄','游戏解说','实况解说员','三连茄击','接连抛出三颗番茄，最后一击威力最大。','projectile','#ff6246',3,4,3,3.2],
    ['luo','罗翔','法律科普','法律讲师','一锤定音','腾空跃起后落槌，震飞落点附近的对手。','slam','#a278ff',5,2,3,3.4],
    ['tiger','中国BOY','生活游戏','户外挑战者','冲刺升龙','打开运动相机，向前冲刺接上勾拳。','dash','#ff9625',4,4,2,2.8],
    ['bunny','冯提莫','音乐直播','舞台歌手','双重高音','对着麦克风唱出两道音浪，第二道将对手击飞。','burst','#ff71b1',2,4,5,3.1],
  ].map(([id,name,channel,alias,skill,desc,kind,color,power,speed,recovery,cooldown],i)=>{
    const [ultimate,ultDesc,finisher] = finishers[id]
    return {id,name,channel,alias,skill,desc,kind,color,power,speed,recovery,cooldown,i,ultimate,ultDesc,finisher}
  })
  // The original eight slots retain their IDs and 4 × 2 picker layout.
  // A costume belongs to a fighter, never to a shared roster entry.
  B.outfits=[
    {name:'云海练功服',color:'#294073',trim:'#fff5df'},
    {name:'青竹侠衣',color:'#126659',trim:'#ffda70'},
    {name:'深蓝战甲',color:'#1754be',trim:'#cde6ff'},
    {name:'赤霞棒球衫',color:'#882338',trim:'#ffe1c6'},
    {name:'白金长风衣',color:'#9a713d',trim:'#fff9e4'}
  ]
  B.boss={
    id:'zhao',i:8,skin:0,name:'赵敏',channel:'超级 BOSS',alias:'御水宗师',color:'#20d6ed',
    skill:'潮汐掌',kind:'burst',desc:'连续推出两道水浪，震开近身的对手。',cooldown:2.9,
    power:5,speed:3,recovery:4,ultimate:'泪流满面',ultDesc:'泪水汇成漩涡，聚拢对手后巨浪爆发。',
    finisher:{times:[.28,.61,.99],duration:1.36,forward:505,back:505,up:505,down:505,
      damage:[6,8,24],launch:[1.24,1.46],radii:[345,430,505],pull:355}
  }
  B.allFighters=[...B.roster,B.boss]
  B.bossLook=(skin=0)=>({...B.boss,skin:Number.isInteger(skin)&&B.outfits[skin]?skin:0})
})()
