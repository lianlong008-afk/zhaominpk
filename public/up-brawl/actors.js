// The orthographic character renderer draws a separate slot per fighter. The
// game composites those slots with foreground hits, particles and the HUD.
(() => {
  'use strict'
  const B=globalThis.Brawl, T=globalThis.Brawl3D
  if(!T) return
  const {sin,cos,PI,abs,min,max}=Math, tau=PI*2
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const up=V(0,1,0), black=0x121322, white=0xfff9ed, gold=0xffb30d
  const materials=new Map(), geometry=new Map()
  function mat(col,gloss=0){
    const key=col+'-'+gloss
    if(!materials.has(key)) materials.set(key,new T.MeshPhongMaterial({
      color:col,shininess:gloss?46:16,specular:gloss?0x656065:0x151217
    }))
    return materials.get(key)
  }
  function geom(key,make) {
    if(!geometry.has(key)) geometry.set(key,make())
    return geometry.get(key)
  }
  function add(o,m,x=0,y=0,z=0){
    o.add(m)
    m.position.set(x,y,z)
    return m
  }
  const group=(o,...p)=>add(o,new T.Group(),...p)
  const mesh=(o,g,col,x,y,z,sh)=>add(o,new T.Mesh(g,mat(col,sh)),x,y,z)
  function ball(o,col,x,y,z,w,h=w,d=w,sh=0){
    const m=mesh(o,geom('sphere',()=>new T.SphereGeometry(24,24,17)),col,x,y,z,sh)
    m.scale.set(w/24,h/24,d/24)
    return m
  }
  function box(o,col,x,y,z,w,h,d,r=1,sh=0){
    return mesh(o,geom([w,h,d,r].join('/'),()=>new T.RoundedBoxGeometry(w,h,d,2,r)),col,x,y,z,sh)
  }
  function cyl(o,col,x,y,z,a,b,h,sh=0){
    return mesh(o,geom('c'+[a,b,h],()=>new T.CylinderGeometry(a,b,h,22)),col,x,y,z,sh)
  }
  function ring(o,col,x,y,z,r,t,sh=0){
    return mesh(o,geom('r'+r+'/'+t,()=>new T.TorusGeometry(r,t,8,28)),col,x,y,z,sh)
  }
  function curve(o,col,r,points,sh=0){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    return mesh(o,new T.TubeGeometry(path,14,r,7,false),col,0,0,0,sh)
  }
  // Bake small, rigid details once in the coordinates of the joint they
  // follow. A shoe or an accessory then costs at most two draw calls.
  const batches=[0,1].map(gloss=>{
    const material=mat(0xffffff,gloss).clone()
    material.vertexColors=true
    return material
  })
  function batchRigid(node){
    for(const child of node.children)if(child.isGroup)batchRigid(child)
    for(const material of batches){
      const parts=node.children.filter(p=>p.isMesh&&p.material.shininess===material.shininess)
      if(parts.length<2)continue
      const size=parts.reduce((n,p)=>n+p.geometry.attributes.position.count,0)
      const pos=new Float32Array(3*size),norm=new Float32Array(3*size),colors=new Float32Array(3*size)
      const indices=[]
      let offset=0
      for(const part of parts){
        part.updateMatrix()
        const g=part.geometry.clone().applyMatrix4(part.matrix)
        const count=g.attributes.position.count
        pos.set(g.attributes.position.array,3*offset)
        norm.set(g.attributes.normal.array,3*offset)
        for(let j=0;j<count;j++)part.material.color.toArray(colors,3*(offset+j))
        if(g.index)for(const j of g.index.array)indices.push(offset+j)
        else for(let j=0;j<count;j++)indices.push(offset+j)
        node.remove(part)
        offset+=count
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.setIndex(indices)
      node.add(new T.Mesh(g,material))
    }
  }
  // Curved, tapering elliptical locks. A different width and thickness at
  // every cross section keeps the ends pointed without triangular seams.
  function lock(o,col,points,width,depth){
    const p=new T.CatmullRomCurve3(points.map(v=>V(...v)))
    const verts=[],idx=[],steps=13,sides=11
    let cross=V(0,0,1)
    if(abs(p.getTangent(0).z)>.83) cross=V(0,1,0)
    for(let i=0;i<=steps;i++){
      const t=i/steps,at=p.getPoint(t),along=p.getTangent(t)
      const x=cross.clone().cross(along).normalize()
      cross=along.clone().cross(x).normalize()
      const size=.012+Math.pow(sin(PI*(.16+.84*t)),.78)*(1.25-.63*t)
      for(let j=0;j<sides;j++){
        const a=tau*j/sides,q=at.clone().addScaledVector(x,width*cos(a)*size).addScaledVector(cross,depth*sin(a)*size)
        verts.push(q.x,q.y,q.z)
        const u=i*sides+j,v=i*sides+(j+1)%sides
        if(i<steps)idx.push(u,v,u+sides,v,v+sides,u+sides)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setIndex(idx);g.computeVertexNormals()
    return mesh(o,g,col,0,0,0)
  }
  const looks=[
    // jacket, hair, streak, pants, skin
    [0x115cd9,0x17192c,0x268bff,0x252640,0xf1a16b],
    [0xd41621,0x58172b,0xe22428,0x242337,0xcd7847],
    [0xffad0c,0x522132,0x963e27,0x262441,0xffb987],
    [0x00bd85,0x122b36,0xb7ece1,0x293343,0xf0a577],
    [0xe31c28,0x461220,0x942334,0x475d88,0xf3ad7b],
    [0x2a2853,0x453f57,0xc9c4ce,0x272445,0xdb905f],
    [0xff6a08,0x331728,0x83412c,0x4b3b38,0xeb9662],
    [0xf0478c,0x311126,0xf24292,0x292132,0xffbc98],
    [0x174e51,0x2e1b19,0x53312a,0x272b38,0xf8ae84]
  ]
  function headset(o,col){
    curve(o,black,2.6,[[-29,-1,0],[-27,21,0],[-14,32,0],[0,34,0],[14,32,0],[27,21,0],[29,-1,0]])
    for(const s of [-1,1]){
      ball(o,black,s*28,-2,0,6,12,11)
      ball(o,col,s*32,-2,0,5.7,11,10,1)
      ball(o,black,s*35,-2,0,3.5,8.5,8,1)
      ring(o,col,s*38,-2,0,5,.9,1).rotation.y=PI/2
    }
  }
  function hair(h,i,col,hair,tip){
    const girl=i===2||i===7||i===8
    const base=group(h)
    ball(base,hair,0,9,-5,27,23,24)
    if(girl){
      ball(base,hair,0,-4,-15,28,i===2?22:33,19)
      for(const s of [-1,1]){
        lock(base,hair,[[s*4,24,11],[s*21,16,14],[s*25,0,8],[s*27,-15,2],[s*22,-23,6]],7,8)
      }
      for(let j=0;j<5;j++){
        lock(base,j===2?tip:hair,[[-10+j*2,20,12],[-3+j,24-j*1.5,22],[14,20-j*.9,21],[26,5-j*1.6,15],[26,-10-j*1.7,13]],6-j*.42,3.6)
      }
      lock(base,hair,[[-2,26,17],[-14,20,21],[-23,10,18],[-25,-13,15]],6,4)
      if(i===2){
        const pony=group(base,0,23,-21)
        ball(pony,gold,0,0,0,10,8,8,1)
        for(let j=-2;j<=2;j++)
          lock(pony,j===2?tip:hair,[[j*2,1,-2],[j*4,2,-17],[j*5,-18,-27],[j*4,-45,-30],[j*5,-59+abs(j)*7,-48]],8,9)
        return pony
      }
    }else if(i===3 || i===4){
      for(let j=0;j<16;j++) {
        const a=tau*j/16
        ball(base,hair,sin(a)*22,16+3*sin(a*5),cos(a)*19,8.3,8.5,8)
      }
      for(let j=0;j<9;j++) ball(base,hair,sin(j*4)*16,26+sin(j)*2,cos(j*4)*14,9)
      if(i===3)lock(base,tip,[[-9,30,12],[-6,24,25],[5,20,25],[12,28,22]],5,4)
      else{
        ball(base,col,0,24,-2,29,15,26)
        ball(base,col,0,21,-30,24,3,14)
        ball(base,col,0,39,-1,3.3,2,3)
        box(base,0x7a1120,0,21,24,22,5,2.5,1.2)
        for(let j=0;j<4;j++)ball(base,gold,-6+j*4,21,25.4,1)
      }
    }else if(i===1){
      ball(base,0x251629,0,8,-4,27,21,24)
      for(let j=-3;j<=3;j++)
        lock(base,abs(j)<2?tip:hair,[[j*4,15,16],[j*4,23,17],[j*5,34-abs(j)*3,6],[j*6-4,40-abs(j)*3,-13]],6,7)
      curve(base,black,1.2,[[-32,-5,6],[-29,-13,17],[-16,-15,26],[-10,-15,27]])
      ball(base,black,-10,-15,27,3,2,2)
    }else{
      const silver=i===5
      for(let s of [-1,1]) {
        for(let j=0;j<4;j++)
          lock(base,hair,[[18*s,12-j*5,9],[23*s,11-j*4,3],[27*s,15-j*6,-10],[(i===6?35:29)*s,15-j*7,-23]],5,6)
      }
      for(let j=0;j<8;j++){
        const c=silver?(j%3?tip:0x938c9d):j===1?tip:hair
        lock(base,c,[[21-j*3,16,12],[15-j*3,21+j,20-j*1.5],[-2-j*3,17+j*2.5,24-j*2.8],[-24-j,7+j*4.5,(i===0?13:17)-j*3]],7,5)
      }
      if(i===6) {
        for(const s of [-1,1]){
          const a=group(base,s*11,20,22);a.rotation.y=s*.32
          box(a,black,0,0,0,22,14,6,5)
          box(a,0xff8b00,0,0,3,18,10,3,4,1)
        }
      }
    }
    if(i===1||i===7)headset(base,col)
  }
  function face(root,i,palette){
    const [col,hairCol,tip,,skin]=palette,girl=i===2||i===7||i===8
    const head=group(root),h=group(head),eyes=[]
    h.scale.set(i===1?1.07:i===5?.94:1,i===5?1.045:1,1)
    // Slightly tapered lower jaw, wider at the temples.
    const skull=geom('skull'+i,()=>{
      const g=new T.SphereGeometry(1,40,30)
      const p=g.attributes.position
      for(let j=0;j<p.count;j++){
        const y=p.getY(j),fac=1-min(0,y)**2*(girl?.34:i===1?.07:.21)
        p.setXYZ(j,p.getX(j)*26*fac,y*27,p.getZ(j)*23*(1-.08*y*y)+max(0,-y)*3)
      }
      g.computeVertexNormals();return g
    })
    mesh(h,skull,skin)
    for(const s of [-1,1]){
      ball(h,skin,s*24,-3,0,4.8,7.5,4.1)
      ball(h,0xc87555,s*26,-3,2.5,2.7,4.6,1.7)
      if(girl)ball(h,gold,s*25,-10,4,2.6,3.1,2.5,1)
      const eye=group(h,s*10,-2,20.8)
      eye.rotation.y=s*.33
      const lid=group(eye),wince=group(eye),flare=group(lid)
      const size=i===5?.81:girl?1.09:1
      eye.scale.y=size
      ball(lid,white,0,0,.1,6.6,4.9,2.2)
      const iris=i===3?0x046371:0x522111
      ball(lid,iris,.95,-.1,1.7,4,4.35,1.6)
      ball(lid,0x160e1b,1.1,.3,2.3,3.1,3.6,1.2)
      ball(lid,0xffffff,.05,2.1,3.4,1.18,1.2,.5)
      curve(lid,0x291322,girl?.95:.75,[[-6*s,1,2],[-3*s,3.6,2],[2*s,4.4,2],[s*(girl?8:6),2.7,1.8]])
      curve(wince,0x331421,1.08,[[6*s,2.9,1.4],[-4.7*s,0,2.5],[6*s,-2.4,1.4]])
      ball(flare,gold,1,0,3.4,3.3,3.8,.35,1)
      ball(flare,0x441926,1,0,3.7,1.55,2.25,.22)
      ball(flare,white,0,1.25,3.9,1,1,.3)
      const b=group(eye,0,7,0)
      b.rotation.z=s*(girl?.13:i===1?.43:.25)
      eyes.push({lid,wince,flare,b,s,neutral:b.rotation.z})
      lock(b,hairCol,[[-6.6*s,0,1],[0,1,2],[5*s,1,1],[9*s,-1,0]],girl?1.4:2.25,1.45)
      if([0,2,3,5].includes(i)){
        const frame=i===2?0xbb6710:i===3?0x144454:i===5?0x332e36:black
        if(i===3||i===2) ring(eye,frame,0,.1,4,8.9,i===2?.66:1.15,1)
        else curve(eye,frame,i===0?1.45:.79,[[-8.9,5,4],[-8.9,-4.5,4],[-6,-6.5,4],[6,-6.5,4],[8.9,-4,4],[8.9,5.5,4],[6,6.4,4],[-6,6.4,4],[-8.9,5,4]])
        curve(h,frame,.93,[[s*19,1,21],[s*24,2,10],[s*25,2,2]])
        if(s===1)curve(h,frame,1,[[-3,0,26],[0,1,27],[3,0,26]])
      }
    }
    ball(h,skin,0,-7,22.1,3.2,2.9,3.5)
    const smile=curve(h,girl?0x982337:0x65252a,.85,[[-6,-13,19.9],[-2,-14.3,20],[3,-14.1,20],[7,-12,19.8]])
    const grin=group(h,0,-13,19.7)
    ball(grin,0x682526,0,-.3,.1,6.7,3.1,1.2)
    ball(grin,white,0,.95,1,5.9,1.4,.5)
    const pain=group(h,0,-13.6,20.2)
    ball(pain,0x561729,0,-1,0,6,4.3,1.9)
    ball(pain,white,0,1.4,1.4,5.3,1.6,.55)
    ball(pain,0xed5961,0,-3.2,1.3,3.9,1.5,.54)
    const weary=group(h)
    ball(weary,0x672238,0,-14.4,19.8,3.5,2.9,1.6)
    curve(weary,0x65252a,.72,[[-5,-14,19.8],[0,-12.3,21.7],[5,-14,19.8]])
    ball(weary,0x51bdff,-20,-6,15.4,1.9,3.7,1.8,1)
    ball(weary,white,-20.6,-4.8,16.9,.64,1,.43)
    const pony=hair(h,i,col,hairCol,tip)
    return {head,eyes,pony,smile,grin,pain,weary}
  }
  function expression(m,mood,smiling,now){
    const hurt=mood==='-hit',tired=mood==='-danger',awake=mood==='-awake'
    const blink=1-.94*(max(0,cos(now*2+m.i))**250)
    for(const {lid,wince,flare,b,s,neutral} of m.eyes){
      lid.visible=!hurt
      lid.scale.y=tired?.48*(.93+.07*sin(now*8)):awake?.82:blink
      wince.visible=hurt
      flare.visible=awake
      b.position.y=tired?5:awake?5.5:7
      b.rotation.z=hurt?-.46*s:tired?-.3*s:awake?.56*s:neutral
    }
    m.pain.visible=hurt
    m.weary.visible=tired
    m.grin.visible=!hurt&&!tired&&(awake||smiling)
    m.grin.rotation.z=awake?.19:0
    m.smile.visible=!hurt&&!tired&&!m.grin.visible
  }
  const textures=new WeakMap()
  function texture(img){
    if(!img?.naturalWidth||img.complete===false||img.src?.startsWith('file:'))return
    if(!textures.has(img)){
      const map=new T.Texture(img)
      map.colorSpace=T.SRGBColorSpace
      map.needsUpdate=true
      textures.set(img,map)
    }
    return textures.get(img)
  }
  // Heads supplied in the player artwork use a curved, UV-mapped facial
  // surface. Retain the reference silhouette, including glasses and headset.
  function portraitDepth(x,y,center){
    const xx=x-center
    const nose=3.6*Math.exp(-(xx*xx*28+(y+.25)**2*15))
    return 18*Math.sqrt(max(.01,1-.78*x*x-.49*y*y))+nose-6+5*max(0,-y-.44)
  }
  // Landmarks on a 400 × 440 grid, ordered in texture space. The socket
  // lies under the jaw, between the two ears.
  const zMarks={
    '':{socket:[237,400],eyes:[[209,208],[314,208]]},
    '-hit':{socket:[247,404],eyes:[[222,226],[329,224]]},
    '-danger':{socket:[248,405],eyes:[[236,213],[328,209]]},
    '-awake':{socket:[237,400],eyes:[[209,208],[314,208]]}
  }
  function portrait(root,i,normal){
    const head=group(root)
    const g=new T.PlaneGeometry(1,1,42,42),pos=g.attributes.position
    const dimensions=[[36,43],[40,43],[42,50],[35,44],[36,46.5],[33.2,46.8],[36,46],[44.4,49.5],[39.4,44.4]][i]
    const center=[.26,.47,.26,-.25,-.08,.21,-.08,-.24,.33][i]
    const tint=[]
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j)*2,y=pos.getY(j)*2
      const jaw=max(0,-y-.44)
      const z=portraitDepth(x,y,center)
      pos.setXYZ(j,x*dimensions[0]/2,y*dimensions[1]/2,z)
      const shade=1-.17*x*x-(i===8?.39:.62)*jaw*jaw
      tint.push(shade,shade,shade)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.computeVertexNormals()
    const material=new T.MeshBasicMaterial({
      map:normal,vertexColors:true,transparent:true,alphaTest:.04,side:T.DoubleSide,forceSinglePass:true
    })
    head.add(new T.Mesh(g,material))
    // The cranium sits inside the cutout, just behind the ears.
    ball(head,0x241b1b,0,3,-6,dimensions[0]*.35,dimensions[1]*.34,8.4)
    const locks=group(head)
    if(i===2){
      for(const s of [-1,1]){
        ball(locks,0x25161b,11*s,-11,-7,8.1,18,6)
        lock(locks,0x2f1918,[[12*s,3,-4],[14*s,-11,-6],[17*s,-24,-3],[13*s,-35,2]],6.3,5.6)
        for(let n=0;n<4;n++){
          const end=s<0?37:31
          lock(locks,[0x25191b,0x4f2920,0x331c17,0x693b27][n],
            [[13*s,-5,-2],[(13+n)*s,-18,1],[(12+n*1.4)*s,-25,10],[(8+n)*s,-end+n,15]],2.35-n*.34,2.35)
        }
      }
      // Split the lower fringe into curved strands over the left shoulder.
      for(let n=0;n<5;n++){
        lock(locks,n%2?0x3b2520:0x241717,
          [[-11+n,-14,4],[-10+n,-22,8],[-7+n,-25,11],[-8+n*1.32,-31+n*.9,13]],2.45,1.5)
      }
    }else if(i===7){
      for(const s of [-1,1]){
        ball(locks,0x301a18,10*s,-11,-9,8,18,6)
        for(let n=0;n<4;n++){
          lock(locks,[0x221218,0x361c1d,0x643523,0x47211a][n],
            [[12*s,-4,-6],[(12+n)*s,-16,-2],[(12+n)*s,-23,s>0?-4:4],[(8+2*n)*s,(s>0?-29:-33)+n*1.2,s>0?-5:11]],3.3,2.6)
        }
      }
      batchRigid(locks)
    }else if(i===8){
      // The bun sits behind the ear. Keep the photographed earring, whose
      // position shifts with the cheek in each of the expression maps.
      ball(locks,0x291817,-15.8,-5.3,-8,5.96,6.15,6.2)
      for(let n=0;n<5;n++)lock(locks,n%2?0x472b22:0x221718,
        [[-13,-.6,-6],[-18.4,-2+n*.66,-5],[-20.6,-7+n*.46,-3],[-15-n*.68,-11-.73*n,-2]],1.14,1.25)
      batchRigid(locks)
    }
    let marks
    if(i===8){
      const point=([u,v])=>{
        const x=u/200-1,y=1-v/220
        return V(x*dimensions[0]/2,y*dimensions[1]/2,portraitDepth(x,y,center))
      }
      marks={}
      for(const [state,m] of Object.entries(zMarks))marks[state]={socket:point(m.socket),eyes:m.eyes.map(point)}
    }
    return {head,material,normal,locks,marks,photo:true}
  }
  function jacket(torso,i,top,pants){
    // The shirt, open front panels and two folds at the waist sit on
    // different surfaces to keep their edges visible in profile.
    const suit=i===5,satin=i===7
    const inner=suit?0xd7dcff:satin?0xfff5f0:0x201b24
    const piping=suit?0x16172d:satin?0xffd1df:0xfff9ed
    const hem=suit?-6:satin?13:4
    const shirt=geom('inner'+i,()=>{
      const g=new T.CylinderGeometry(1,1,1,32,24)
      const pos=g.attributes.position
      for(let j=0;j<pos.count;j++){
        const t=pos.getY(j)+.5,x=pos.getX(j),z=pos.getZ(j)
        const fold=.35*sin(27*t+3*x)*Math.exp(-4*t)
        const depth=9.6+.6*sin(PI*t)+fold
        pos.setXYZ(j,x*(12-2.2*t),7+t*34,5+depth*z)
      }
      g.computeVertexNormals()
      return g
    })
    mesh(torso,shirt,inner)
    if(suit||satin)ball(torso,suit?0xca8257:0xf7ac84,0,40,10,6.8,suit?5:6.3,5.5)
    for(const s of [-1,1]){
      ball(torso,top,s*13,(42+hem)/2,6,6.4,(44-hem)/2,8,satin?1:0).rotation.z=suit?.045*s:-.11*s
      if(suit){
        lock(torso,0xf2efff,[[7*s,44,7],[6*s,41,11],[4*s,38,14],[6*s,34,16]],3.4,1.9)
        lock(torso,0x45416d,[[11*s,44,4],[10*s,40,10],[8*s,35,14],[2*s,23,15]],4,2)
        lock(torso,0x373462,[[10*s,37,11],[9*s,33,14],[7*s,27,15],[1*s,14,15]],4.5,1.9)
        curve(torso,piping,.58,[[s*12,40,10],[s*7,36,15],[s*9,34,16],[s*2,19,16]])
        box(torso,0x36355b,s*13,8,14,10,3,2,1).rotation.z=s*.14
        box(torso,top,s*15,1,8,11,16,10,3).rotation.z=s*.17
      }else{
        const edge=satin?0xcc2766:0xae101b
        curve(torso,edge,2.3,[[11*s,44,-3],[11*s,44,5],[9*s,40,10],[7*s,34,13]])
        curve(torso,piping,.76,[[s*11,44,5],[s*8,39,12],[s*7,31,15],[s*10,hem+2,14]])
        curve(torso,edge,.94,[[s*17,28,10],[s*15,hem+10,14],[s*13,hem+6,14]])
        if(satin){
          box(torso,0xd23575,s*13,hem+1,9,9,4.4,10,2)
          curve(torso,0xff8cbb,1.1,[[s*17,38,10],[s*14,33,14],[s*16,27,13]])
          curve(torso,0xffc7da,.46,[[s*17,16,12.4],[s*13,16,14.2],[s*9,16,14]])
          box(torso,0xffcee4,s*13,21,14.2,6.8,1.35,1,.6,1).rotation.z=.55*s
        }else{
          curve(torso,white,1.4,[[s*17,39,8],[s*16,27,13],[s*11,15,14],[s*10,4,13]])
          // Ribbed sports hem and zipper tape continue to the hips.
          box(torso,0xaa0d22,13*s,6,8,10.4,5.2,12,2)
          curve(torso,white,.68,[[17*s,6,13],[14*s,6,14.4],[9*s,6,14.5]])
          curve(torso,0x720d1d,.72,[[12*s,13,14.5],[15*s,17,14.6],[17*s,20,13.2]])
        }
      }
    }
    if(suit){
      curve(torso,0x9b97c2,.45,[[0,34,14.9],[0,25,15],[0,11,14.7]])
      for(const y of [32,27,22,17])ball(torso,0x757593,0,y,15.2,.71)
      for(const y of [20,13])ball(torso,0xb6ac96,-5,y,16.4,1.1,1.1,.65,1)
      box(torso,0xc6d6ff,-13,29.5,13.8,6,2.4,1,.6).rotation.z=.23
      box(torso,0x36355b,-13,28,14,7,1.5,1.6,.5)
      ball(torso,0xd4ad62,-9,36,15,1.2,1.2,.6,1)
    }else curve(torso,satin?0xdfc7c8:0x100e18,1.1,[[-9,42,9],[-6,39,14],[0,satin?34:38,15.5],[6,39,14],[9,42,9]])
    cyl(torso,pants,0,3,0,15,15.3,12).scale.z=.85
    if(suit||satin){
      cyl(torso,0x1c1722,0,7.5,0,15.4,15.7,4.3).scale.z=.9
      box(torso,0xdec8a4,0,7.5,14.7,8.4,5.2,1.6,1,1)
      box(torso,0x211b27,0,7.5,15.6,5.9,3,1,.6)
      for(const s of [-1,1])box(torso,pants,s*8,7.5,12,1.65,6,2,.6)
      if(satin){
        curve(torso,0xffdfdf,.48,[[13,42,9],[11,28,15],[8,10,16],[13,1,15],[16,14,12]])
        const pendant=group(torso,0,32,16.1)
        curve(pendant,0xffcf84,.39,[[-5,8,-4],[0,1,0],[5,8,-4]],1)
        box(pendant,0xffc35c,0,0,0,2.7,2.7,1,.6,1).rotation.z=.785
      }
    }else{
      cyl(torso,inner,0,7,1.5,15,15.5,4.6).scale.z=.9
      curve(torso,0x2c3f63,.55,[[-11,4,9],[0,3,13],[11,4,9]])
    }
  }
  function harness(torso){
    // Shoulder webbing and horizontal chest strap meet the camera mount.
    for(const s of [-1,1]){
      curve(torso,0x211923,2.2,[[s*12,42,-9],[s*13,44,5],[s*10,37,13],[s*7,25,15]])
      box(torso,0x49414a,s*10,35,14,5.7,4.1,2,1,1).rotation.z=-s*.27
      box(torso,0x211922,s*10,35,15,4.2,1.9,1,.5)
      curve(torso,0x211922,2.5,[[s*6,25,15],[s*12,23,12],[s*17,21,5],[s*16,20,-7]])
      curve(torso,0x15111e,.68,[[s*6,44,7],[s*4,39,14],[s*5,31,15]])
    }
    box(torso,black,0,26,14,18,12,4,2)
    for(const s of [-1,1]){
      box(torso,0x493d43,s*12,23,12,4.8,6,2,1).rotation.z=-s*.25
      box(torso,0x19171e,s*12,23,13,2.6,3.6,1.2,.55)
    }
  }
  function body(o,i,palette){
    const [col,,,pants,skin]=palette
    const chest=group(o),woman=i===2||i===7
    const top=[0x224a8f,0x1c1e29,0xffedd8,0xefece5,col,col,col,col][i]
    const shirt=[black,white,0xffedd8][i]
    const size=i===1?1.16:woman?.89:1
    ball(chest,pants,0,0,0,15*size,10,11)
    const neck=[0xc47b59,0x975236,0xe29872,0xc67e61,0xbd724a,0x9f6246,0xba6b48,0xe79d79][i]
    cyl(chest,neck,0,46.5,2,6,8.2,15)
    ball(chest,neck,0,43.3,2,9.5,5.4,8.2)
    const torso=group(chest)
    torso.scale.x=size
    cyl(torso,top,0,21,0,18,14,38).scale.z=.74
    ball(torso,top,0,36,0,18,9,13.4)
    const trim=[0x14264a,0x10101c,0xf6dfc8,0xb6a9a0,0x201b24,0x211f41,0xe95604,0xffcadb][i]
    for(const s of [-1,1]){
      ball(torso,trim,s*10,41.2,-2,9,4.1,10).rotation.z=-s*.3
      curve(torso,i===0?black:trim,1.8,[[s*11,43,-5],[s*10,44,4],[s*7,42,9],[0,39.5,12]])
    }
    ball(torso,i===7?pants:top,0,6,0,14.9,7,11.5)
    if(i<3) ball(torso,shirt,0,24,3,10,21,11)
    if(i===1){
      for(let k=0;k<5;k++)for(const s of [-1,1])
        ball(torso,top,s*(11-k*.55),39-k*8.5,3,8,7.6,12,1)
      for(const s of [-1,1]){
        curve(torso,top,3.4,[[s*10,44,-3],[s*12,45,3],[s*9,42,10],[s*7,38,13]])
        curve(torso,0x393946,.62,[[s*13,47,3],[s*10,45,9],[s*7.6,41,13],[s*7,37,15]])
      }
      curve(torso,0xf42a24,.65,[[8,42,13],[6,26,14],[3,11,15],[-1,4,16],[-5,1,14],[-6,-4,13]])
      cyl(torso,0x30273a,-6,-5.4,13,1.1,.92,3.7)
      cyl(torso,0xe2be92,-6,-8,13,.52,.52,2,1)
      for(const s of [-1,1])curve(torso,0x61606b,.59,[[s*8,42,12],[s*6,30,14],[s*6,20,14],[s*8,4,13]])
      for(const s of [-1,1]){
        curve(torso,0x555464,.48,[[16*s,21,12.5],[13*s,16,14.7],[10*s,12,15]])
        box(torso,0x9b9ba5,13*s,17,15.3,1.3,3.8,.88,.4,1).rotation.z=-s*.45
      }
      for(let n=0;n<3;n++)box(torso,white,-13+n*1.55,31+n*.6,15,1,2.2+n*.95,1,.32).rotation.z=-.38
    } else if(i===3||i===6){
      ball(torso,top,0,39,-10,20,11,12)
      for(const s of [-1,1]){
        if(i===3){
          curve(torso,0xeae6de,3.1,[[s*14,45,-7],[s*12,45,3],[s*8,41,9],[s*1,37,12]])
          curve(torso,0xc6bcb4,.78,[[s*15,45,-5],[s*12,45,8],[s*8,40,13],[s*1,36,15]])
          ring(torso,0x988679,s*5,38,15,1.3,.42,1)
          cyl(torso,0x85828a,s*5,21+s,15,.83,.77,2.9,1)
          curve(torso,white,.72,[[s*7,43,8],[s*5,38,15],[s*4.6,30,15.7],[s*5,22+s,15]])
        }else curve(torso,0xda4c07,2.8,[[s*14,45,-9],[s*10,45,4],[s*7,42,10],[s*1,39,12]])
      }
      if(i===6)harness(torso)
      // A curved pouch sewn directly around the body. Sample its edge for
      // the diagonal stitches, so no seam hangs in front of the fabric.
      const pouch=(u,v)=>{
        const a=u*(1.1-.59*v),y=6.35+12*v,r=14+(y-2)*4/38
        const fold=1.1*(1-u*u)*sin(PI*v)
        return [(r+.37)*sin(a),y,(r*.74+.62+fold)*cos(a)]
      }
      const pocket=geom('pouch',()=>{
        const g=new T.PlaneGeometry(2,1,20,9),p=g.attributes.position
        for(let j=0;j<p.count;j++)p.setXYZ(j,...pouch(p.getX(j),p.getY(j)+.5))
        g.computeVertexNormals()
        return g
      })
      mesh(torso,pocket,top)
      const stitch=i===3?0xcabcb3:0xfd9c59
      curve(torso,stitch,.38,[-1,-.5,0,.5,1].map(u=>pouch(u,0)))
      for(const s of [-1,1])curve(torso,stitch,.72,[.16,.35,.56,.78,1].map(v=>pouch(s,v)))
      cyl(torso,i===3?0xd3cbc1:0xcf5404,0,4.5,0,15.1,15,3.9).scale.z=.83
    } else if(i===2){
      for(const s of [-1,1]){
        lock(torso,0xfff6e7,[[10*s,43,5],[8*s,40,10],[7*s,37,14],[9*s,32,15]],4,1.9)
        curve(torso,0xe7c6ad,.55,[[9*s,42,10],[6*s,38,14],[0,34,15]])
      }
      for(let j=0;j<4;j++){
        for(const s of [-1,1])ball(torso,0xfff7ed,2*s,33-4.4*j,12.8,4.4,3.1,2.4).rotation.z=.62*s
        ball(torso,0xba8c57,0,32-4.4*j,15.2,.81,.81,.55,1)
      }
      cyl(torso,pants,0,5,0,14.8,15.3,12).scale.z=.85
      box(torso,gold,0,10,13,9,5,1.2,1,1)
      box(torso,pants,0,10,13.6,6,2.8,1)
      for(const s of [-1,1]){
        // Wrap the sash around the sides of the blouse, below its ruffles.
        curve(torso,0x221c25,2,[[s*3,10,12],[s*9,10,9.6],[s*14,10,4],[s*14,10,-2]])
        curve(torso,0xe8c9a8,.5,[[s*13,37,10],[s*11,29,10],[s*9,18,10],[s*8,12,10]])
      }
      ball(torso,gold,0,36,15.6,1.9,1.9,.94,1)
      ball(torso,0xfff4db,0,36,16.2,1.15,1.15,.65,1)
    } else if(i===0){
      for(const s of [-1,1]){
        const side=ball(torso,top,12*s,23,6,6.8,22,8)
        side.rotation.z=-.06*s
        box(torso,0x1e458a,12*s,12,14,10,10,3,1)
        box(torso,0x3862a3,12*s,15,16,10,2,1,1)
        box(torso,0x172a4e,14*s,30,13,8,5,3,1)
        ball(torso,gold,13*s,30,14.6,1)
        curve(torso,gold,1.5,[[s*11,43,5],[s*9,36,14],[s*6,19,15]])
        box(torso,0x172134,s*13,39,12,6,3.7,2.9,.75).rotation.z=-s*.31
        box(torso,0x8d9bac,s*13,39,13.6,4.3,1,1,.25,1).rotation.z=-s*.31
        box(torso,0xf5b437,s*9,32,15.1,3.4,4,2,.7)
      }
    }else jacket(torso,i,top,pants)
    const camera=group(chest)
    if(i===0){
      box(camera,black,0,0,0,23,15,10,2)
      box(camera,0x39394a,0,8,0,10,4,6)
      box(camera,black,-11,9,0,9,6,7,1)
      box(camera,0x353c48,-12,0,1,4,13,10,1)
      ball(camera,0xff3014,-9,5,5,1.3)
      cyl(camera,black,0,0,9,8.4,7.7,12).rotation.x=PI/2
      for(const z of [7,9,11,13,15])ring(camera,z===13?0xb13021:0x494957,0,0,z,8,.58,1)
      cyl(camera,0x080f22,0,0,15,7.9,7.9,1.6).rotation.x=PI/2
      ring(camera,0x137292,0,0,16,5.4,.69,1)
      ball(camera,0x014861,0,0,16,4.7,4.7,1.3,1)
      ball(camera,0x04d7f4,.6,-.35,17.2,2.6,2.6,.66,1)
      ball(camera,0xd4ffff,-1.6,1.9,17.5,1.3,.68,.62,1).rotation.z=.48
      box(camera,black,-4,11,0,2.6,4.6,3)
      const monitor=group(camera,-4,14,0)
      monitor.rotation.x=-.16
      box(monitor,0x1c2233,0,0,0,14,7.5,3,.9)
      box(monitor,0x363c45,0,0,1.5,11.6,5.5,1,.45)
      box(monitor,0xff4730,-4.7,-1.7,2,1.4,.86,.5,.22)
      camera.scale.setScalar(1.17)
    }else if(i===6){
      box(camera,0x33303b,0,0,0,16,12,7,1.7,1)
      box(camera,0x19151d,0,0,3,15,11,2,1)
      box(camera,0x45434b,-4.5,1,4,4.1,4.5,1,.7)
      box(camera,0xa2bcc1,-4.5,1,4.6,2.7,3,1,.4)
      ball(camera,0xff251a,-5,-3.1,4,.86)
      cyl(camera,black,3,1,4.1,4.5,4.6,2.3).rotation.x=PI/2
      ring(camera,0x858692,3,1,5.4,3.6,.52,1)
      ball(camera,0x123653,3,1,5.6,2.8,2.8,.97,1)
      ball(camera,0x8cdeff,2.6,2,6.5,.96,.96,.32)
      box(camera,black,0,-6,0,10,2,6,1)
    }
    const prop=group(o),book=i===5?group(o):null
    if(i===2){
      cyl(prop,gold,0,0,0,10,10,2.5,1).rotation.x=PI/2
      ring(prop,0xffeb68,0,0,1.3,8,1,1)
      ring(prop,0xd67a08,0,0,1.31,6.85,.42,1)
      for(let j=0;j<3;j++) box(prop,0xffec75,-3+j*3,-2.2+j*.8,1.5,2,3.1+j*1.6,1)
      curve(prop,0xffffb6,.48,[[-5,1.5,2],[-2,3,2],[1,3.3,2],[4,5.3,2]],1)
      for(let j=0;j<16;j++){
        const a=tau*j/16
        box(prop,0xffe35b,9.46*cos(a),9.46*sin(a),1.3,.67,1.24,.6,.2,1).rotation.z=a
      }
    }else if(i===3){
      box(prop,0xa8b2c1,0,0,0,12.7,23,2.8,1.4,1)
      box(prop,0x424c61,0,0,1,12,22.2,2,1)
      box(prop,0x596476,-1.4,5.8,2,8.7,8.9,1.1,.55,1)
      for(const [x,y] of [[-3.2,7.8],[-3.2,3.7],[.55,5.8]]){
        ring(prop,0xb0b8cb,x,y,2.75,1.69,.25,1)
        ball(prop,0x060919,x,y,2.86,1.59,1.59,.73,1)
        ball(prop,0x8ec6ff,x-.45,y+.5,3.51,.48,.47,.2)
      }
      ball(prop,0xffedbf,.78,8.7,2.75,.84,.84,.31)
    }else if(i===4){
      ball(prop,0xe31c09,0,0,0,10.4,9.8,10,1)
      for(let k=0;k<5;k++){
        const x=cos(k*tau/5),z=sin(k*tau/5)
        ball(prop,0xf01e0a,3.9*x,3.1,3.9*z,6.6,6.6,6.6,1)
        lock(prop,0x33762c,[[0,9,0],[2*x,10,2*z],[5*x,10,5*z],[8*x,7.2,8*z]],1.6,1.3)
      }
      curve(prop,0x347526,1.1,[[0,9,0],[-.62,12,0],[1,14,-1]])
      for(const s of [-1,1])lock(prop,0x57a53a,[[0,10,0],[s*2,11.3,2],[s*6,11,4],[s*8,9.5,5]],1.9,.85)
      ball(prop,0xffcf9a,-4.7,5.4,8.4,1.8,.74,.46,1).rotation.z=.63
    }else if(i===5){
      const walnut=0x4d180e,brass=0xf4bf63
      cyl(prop,walnut,0,7,0,1.8,2.7,33,1)
      cyl(prop,0x301112,0,-9,0,3,2.4,3,1)
      cyl(prop,0x36110c,0,21,0,7.4,7.4,24,1).rotation.z=PI/2
      cyl(prop,brass,0,21,0,7.9,7.9,11,1).rotation.z=PI/2
      for(const s of [-1,1]){
        cyl(prop,walnut,11*s,21,0,9,9,4,1).rotation.z=PI/2
        ring(prop,0x2a0f12,9*s,21,0,8.2,1.25,1).rotation.y=PI/2
        ring(prop,brass,6.8*s,21,0,7.45,.53,1).rotation.y=PI/2
      }
      cyl(prop,brass,0,10,0,2.5,2.3,2,1)
      for(const s of [-1,1]){
        ring(prop,0x69261a,3.9*s,21,0,7.92,.36).rotation.y=PI/2
        ball(prop,walnut,13*s,21,0,1.1,7.7,7.7,1)
      }
      box(book,0xffdea0,0,0,0,17.8,23.2,5.2,.6)
      for(const s of [-1,1])box(book,0x59231b,0,0,s*3,19,25,1.3,.6)
      box(book,0x411914,-9,0,0,3,25,7.5,1.2)
      for(const y of [-10,10])box(book,brass,-9,y,0,3.2,1.1,7.7,.42,1)
      for(const s of [-1,1]){
        box(book,brass,.5,11*s,3.75,15.35,.43,.5,.16,1)
        box(book,brass,8*s,0,3.75,.43,22,.5,.16,1)
      }
      box(book,brass,0,1,3.8,.9,12,.72,.3)
      box(book,brass,0,5,3.8,12,1,.72,.25)
      box(book,brass,0,-5,3.8,7,1,.72,.25)
      for(const s of [-1,1]){
        const x=s*4.5
        curve(book,brass,.35,[[x-2,0,4],[x,4.7,4],[x+2,0,4]])
        ball(book,brass,x,0,4,2.8,1,.54)
      }
    }else if(i===7){
      cyl(prop,0x191621,0,1,0,3.6,2.6,24,1)
      cyl(prop,0x3a3544,0,-11,0,2.65,2.2,2.5,1)
      cyl(prop,0xbeb9be,0,11,0,4.3,3.6,2.8,1)
      cyl(prop,0xf55d97,0,8.7,0,3.7,3.6,1.4,1)
      cyl(prop,0xe8d8b6,0,-7,0,3.2,3.05,1,1)
      box(prop,0x6f636e,0,5,3.28,2.1,4,.92,.41,1)
      ball(prop,0x6dfed7,0,6,3.87,.67,.67,.22)
      ball(prop,0xaaa5ad,0,17,0,5.85,6.75,5.85,1)
      for(let j=-3;j<=3;j++)
        ring(prop,j===0?0xece9e1:0x6a616f,0,17+j*1.5,0,5.85*Math.sqrt(1-(j*1.5/6.75)**2),j===0?.68:.27,1).rotation.x=PI/2
      prop.rotation.z=.67
    }
    batchRigid(chest)
    batchRigid(prop)
    if(book)batchRigid(book)
    return {chest,camera,prop,top,book}
  }
  // Upper and lower segments are driven independently by a two-bone solve.
  function limb(o,i,side,leg,palette,coat){
    const [col,,,pants,skin]=palette
    const trouser=leg?pants:i===0?black:coat
    const fore=leg?pants:i===4?0xfff0e5:i===0||i===2||i===6?skin:trouser
    const width=leg?(i===2?8.35:i===5?9.6:i===7?10.9:10.4):i===1?10.1:i===2||i===7?7:7.9
    const upper=group(o),lower=group(o),end=group(o)
    function section(node,color,a,b){
      // Tailored cloth around the thigh, calf and elbow. The ripples converge
      // toward the cuff. Smooth uncovered arms have an anatomical taper.
      const bare=color===skin, puff=i===1&&!leg, shin=leg&&node===lower
      const profile=geom('fabric/'+[a,b,bare,puff,shin,i],()=>{
        const g=new T.CylinderGeometry(b,a,1,22,23)
        const p=g.attributes.position
        for(let j=0;j<p.count;j++){
          const u=p.getY(j)+.5,x=p.getX(j),z=p.getZ(j),v=Math.atan2(z,x)
          const crease=.6*sin(v*3+u*6)+sin(u*21+sin(v)*3+u*v*.2)
          let q=1+sin(PI*u)*.102
          if(bare)q+=.095*sin(tau*u)
          else if(puff)q+=.087*cos(4*PI*u+.51*sin(v))
          else if(i!==2||!leg)q+=.031*crease+.012*cos(u*28-v)
          if(shin)q+=i===2?.19*u:i===7?.22*u:.08*sin(u*4)
          p.setXYZ(j,x*q,u,z*q)
        }
        g.computeVertexNormals()
        return g
      })
      mesh(node,profile,color,0,0,0)
      if(!leg&&node===upper&&(i===4||i===7)){
        // Copy two thin columns of the sleeve's actual surface. This keeps
        // the piping continuous through the elbow and all the cloth folds.
        const stripe=geom('stripe'+i,()=>{
          const g=profile.clone(),idx=g.index.array,column=23*6
          g.setIndex([...idx.slice(0,column),...idx.slice(21*column,22*column)])
          const pos=g.attributes.position
          for(let j=0;j<pos.count;j++){
            const x=pos.getX(j),z=pos.getZ(j),t=pos.getY(j),r=Math.hypot(x,z)
            if(!r)continue
            const outer=max(r,a*Math.sqrt(max(0,1-(t/.265)**2)),t>.81?b*1.17:0)
            pos.setXYZ(j,x*(outer+.24)/r,t,z*(outer+.24)/r)
          }
          g.computeVertexNormals()
          return g
        })
        mesh(node,stripe,i===4?white:0xffb9d6)
      }
      ball(node,color,0,0,0,a,.265,a)
      ball(node,color,0,1,0,b,shin&&i===7?.11:.204,b)
      if(!bare)cyl(node,color,0,.92,0,b*1.05,b*1.13,.115)
    }
    section(upper,trouser,width,width*.86)
    section(lower,fore,width*.87,width*(leg&&(i===7||i===2)?.88:.68))
    if(leg){
      const shoe=i===0||i===2?black:i===5?0x15101b:i===4?0xc81c20:i===6?0xb7adb0:white
      if(i===0){
        box(upper,0x30344d,-side*4,.5,10,10,.4,3.8,.16)
        box(upper,0x48506a,-side*4,.38,11.8,10.6,.13,2,.06)
        box(upper,0x9aa3aa,-side*4,.42,12.9,1.8,.065,.7,.03,1)
      }else if(i===6){
        box(upper,0x44332e,-side*4,.5,10.1,11,.46,4.1,.18)
        box(upper,0x614b46,-side*4,.34,12.1,11,.15,2,.07)
        box(upper,0xc79264,-side*4,.39,13.3,1.9,.055,.8,.02)
        cyl(lower,0x35292a,0,.92,0,7.8,8.1,.18)
      }
      if(i===2){
        cyl(end,black,0,-2,-4,2.2,1.1,11)
        ball(end,skin,0,1.6,4,5.8,5.2,9.3).rotation.x=.42
        ball(end,black,0,.5,-1.9,6.2,4.6,5.4,1)
        ball(end,0xd59d5a,0,-6.7,-4,1.6,.7,1.55,1)
        ball(end,black,0,-2.4,7,6.5,3.5,13,1).rotation.x=.19
      }else if(i===5){
        box(end,0x18121b,0,-5,4,15.7,3.2,27,1.4)
        box(end,0x211623,0,-6,-4,15,3,10,1)
        ball(end,shoe,0,-1.7,5,7.95,5.3,14.1,1)
        ball(end,shoe,0,1,-.7,8.2,7.2,9.7,1)
        curve(end,0x403545,.55,[[-7,-1,11],[-3,2.4,12],[3,2.4,12],[7,-1,11]])
      }else{
        box(end,0xf0ece2,0,-5,4,16,4.5,28,2)
        ball(end,shoe,0,-1,4,8.3,6.4,14.5)
        ball(end,shoe,0,3,0,8.5,7.7,10)
        const tongue=i===0?0x34384a:i===6?0x493f46:white
        ball(end,tongue,0,4.4,8,5.6,3.1,6.9).rotation.x=.56
        if(i===4){
          ball(end,white,0,1,10,7,3.8,7.1)
          ball(end,white,0,6,4,6.6,4.7,5.5)
          for(const s of [-1,1])ball(end,white,7.5*s,.75,1,1.15,3.4,7.4)
        }else if(i===6){
          ball(end,0x3a343a,0,-1.4,11,6.9,4.5,7.6)
          for(const s of [-1,1])ball(end,0x383035,7*s,1,-1,1.75,4.25,6.8).rotation.x=.4
        }
      }
      if(i!==2&&i!==5){
        const lace=i===7?0xc7c2b8:i===1||i===3?0xbfb4a9:white
        for(let k=0;k<3;k++){
          const y=9-k*1.58,z=6.4+k*2.45
          curve(end,lace,.6,[[-4.7,y-1.8,z],[0,y,z],[4.7,y-1.8,z]])
        }
        for(const s of [-1,1]){
          curve(end,i===4?0xa81919:0x938c8c,.5,[[s*7.9,-4.2,-7],[s*8,-4.2,7],[s*7,-4.2,17]])
          curve(end,i===6?white:0xddd3cb,.67,[[7*s,4,-3],[8*s,.2,2],[7*s,1.5,10]])
        }
        if(i===1||i===3)for(const s of [-1,1]){
          const heel=i===1?0x181b26:0xc5b8ae
          ball(end,heel,7.7*s,.35,-2,1.2,2.45,6.4).rotation.x=.35
        }
        if(i===4||i===7||i===0)box(end,i===4?0x901421:i===7?0xe6ced3:0x222737,0,-6.5,4,15.7,1.55,27.8,.75)
      }
    }else{
      if(i===0||i===1||i===4||i===6||i===7)cyl(lower,i===7?0xba295d:black,0,.84,0,width*.79,width*.84,.16)
      if(i===2||i===6){
        cyl(upper,i===2?0xfff6e7:0xe15c0b,0,.88,0,width*1.01,width*1.11,.23)
        cyl(upper,i===2?0xe6d4bd:0x99451e,0,.98,0,width*1.03,width*1.01,.048)
      }
      if(i===2&&side===1)cyl(lower,gold,0,.81,0,5.5,5.8,.077,1)
      if(i===1||i===3)cyl(lower,i===1?0x272735:0xd5cabc,0,.91,0,width*.72,width*.78,.145)
      if(i===0&&side===-1)box(lower,0x0773a7,0,.83,5.8,6,.21,2,.1)
      if(i===4){
        cyl(upper,0x9e101c,0,.91,0,7.4,7.9,.12)
      }else if(i===5){
        cyl(lower,0xd0d2ff,0,.94,0,5.8,6,.15)
        box(lower,0xb39c70,0,.75,6.5,1.9,.074,1.6,.03,1)
      }else if(i===6){
        cyl(lower,0x36303d,0,.82,0,6.5,6.7,.18)
      }else if(i===7){
        cyl(lower,0xed6b9a,0,.8,0,6,6.1,.06)
      }
      const glove=i===6?0x231c29:skin
      const r=i===1||i===6?7.6:i===7?5.85:6.6
      ball(end,glove,0,0,0,r,r*.99,r*.91)
      for(let j=0;j<4;j++){
        ball(end,glove,-4.5+3*j,.5,3.8,2.1,4.5,3.1)
        if(i===6){
          ball(end,skin,-4.5+3*j,-2.3,5.4,1.72,2.1,1.96)
          ball(end,0x453f49,-4.5+3*j,2.4,5.4,1.58,2.35,1.65,1)
        }
      }
      ball(end,glove,-side*4.7,2,3,3.1,4.5,3.1)
    }
    for(const node of [upper,lower,end])batchRigid(node)
    return {upper,lower,end,side,leg,facing:leg&&(i===0||i===6)}
  }
  function placeSegment(node,p,q){
    const d=q.clone().sub(p)
    node.position.copy(p)
    node.scale.y=max(.01,d.length())
    node.quaternion.setFromUnitVectors(up,d.normalize())
  }
  function solve(part,start,goal,knee=0,elbow=0){
    const {upper,lower,end,leg,side}=part
    const reach=leg?32:25, delta=goal.clone().sub(start)
    const distance=delta.length()
    const axis=delta.normalize()
    // Lift the knee in front of the hip as the ankle rises. A fixed +X
    // pole would flip through the leg when a high kick crosses horizontal.
    const kneeUp=leg&&side===1?smooth((goal.y-start.y+43)/39):0
    // A folded elbow strike turns the pole forward even though the wrist
    // remains close to the chest. Keep the two bone lengths unchanged.
    const bend=leg?V(.85,.95*kneeUp,.28-.4*side):V(-.42+1.82*elbow,-1+.95*elbow,-.25-side*.7)
    bend.addScaledVector(axis,-axis.dot(bend)).normalize()
    const joint=goal.clone().add(start).multiplyScalar(.5)
    const extended=leg&&side===1?smooth((goal.x-start.x-24)/22)*kneeUp:0
    joint.addScaledVector(bend,(1-.72*extended)*Math.sqrt(max(.9,reach*reach-.25*distance*distance)))
    if(knee)joint.lerp(V(start.x+27,start.y+16,start.z-2),knee)
    placeSegment(upper,start,joint)
    placeSegment(lower,joint,goal)
    if(part.facing){
      // Fix the twist around the bone after the two-bone solve. Otherwise
      // turning past vertical can send a kneepad to the back of the leg.
      for(const node of [upper,lower]){
        const {x,y,z,w}=node.quaternion
        node.rotateY(Math.atan2(2*(x*z-y*w),1-2*(x*x+y*y)))
      }
    }
    end.position.copy(goal)
  }
  // Zhao's wardrobe uses a common skeleton. The pieces are cut around each
  // joint instead of stretching a rigid accessory across a bend.
  const zSkin=0xf8af85,zGold=0xe2ae55,zSilk=0xfff0d7,zSteel=0xb6c9e1
  const zPalette=[
    {top:0x232e4c,legs:0xf3e4d2,trim:0xfff3df,edge:0x344469,shoe:0x2e426d},
    {top:0x184d49,legs:0x203c39,trim:zGold,edge:0x132827,shoe:0x332627},
    {top:0x172644,legs:0x1b2744,trim:zSteel,edge:0x2556ad,shoe:0x1f335c},
    {top:0x742237,legs:0x26232c,trim:0xffe1c9,edge:0x411627,shoe:0x702d32},
    {top:0xffefdb,legs:0x29232a,trim:0xd4a259,edge:0x403030,shoe:0x896953}
  ]
  // A ring profile describes a fitted sleeve or tunic. Angular strips on
  // the same profile put piping directly on top of the folds.
  function tailored(o,color,rows,start=-PI,end=PI,offset=0,gloss=0){
    const v=[],idx=[],n=max(3,Math.ceil((end-start)*4))
    const reverse=rows[1][0]>rows[0][0]
    for(let k=0;k<rows.length;k++){
      const [y,w,d=w,z=0,bias=0]=rows[k]
      for(let j=0;j<=n;j++){
        const u=start+(end-start)*j/n+bias
        v.push((w+offset)*sin(u),y,z+(d+offset)*cos(u))
        if(k&&j){
          const e=k*(n+1)+j,a=e-n-2,b=a+n+1
          if(reverse)idx.push(a,a+1,b,b,a+1,e)
          else idx.push(a,b,a+1,b,e,a+1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setIndex(idx);g.computeVertexNormals()
    return mesh(o,g,color,0,0,0,gloss)
  }
  function zDiamond(o,x,y,z,size,color=zGold){
    const rim=box(o,color,x,y,z,size,size,.52,.19,1)
    rim.rotation.z=PI/4
    return rim
  }
  // A single continuous surface from the sternum to the underside of the
  // jaw. Its upper rings turn towards the mastoid just behind each ear.
  // Match the portrait's baked lighting instead of relighting its seam.
  const throatMat=new T.MeshBasicMaterial({vertexColors:true})
  function zThroat(chest){
    const g=geom('zhao-throat',()=>{
      const profiles=[
        [38,13.2,10,1,0x9d5542],[41,10.2,8.1,1.2,0xb36a52],
        [43.1,8.2,7.1,1.3,0xe6a07a],[45,7.3,6.4,1.1,0xd58f70],
        [46.9,7.05,6.1,.9,0xbd7558],[48.1,7.18,6.4,.8,0x97503d],
        [50.4,7.9,6.8,.45,0x804033],[53.6,9.35,7.3,0,0x99553d],
        [56.5,9.7,7.5,-.4,0x8f4c37]
      ]
      const n=40,v=[],colors=[],idx=[]
      for(const [k,[y,w,d,z,tone]] of profiles.entries()){
        const base=mat(tone).color
        for(let j=0;j<=n;j++){
          const a=j*tau/n-PI,s=sin(a),f=cos(a)
          const tendon=Math.exp(-((abs(s)-.63)**2)*40)*max(0,f)
          const light=.76+.21*f-.06*s+.052*tendon
          v.push(w*s,y-.65*s*s*min(1,max(0,(y-44)/4)),z+f*d+.25*tendon)
          colors.push(base.r*light,base.g*light,base.b*light)
          if(j&&k){
            const i=k*(n+1)+j
            idx.push(i-n-2,i-n-1,i-1,i-1,i-n-1,i)
          }
        }
      }
      const surface=new T.BufferGeometry()
      surface.setAttribute('position',new T.Float32BufferAttribute(v,3))
      surface.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      surface.setIndex(idx)
      return surface
    })
    chest.add(new T.Mesh(g,throatMat))
  }
  // Tailor each neckline in 3D. The back rises behind the jaw, the front
  // dips towards the zipper or lapel, and the lining rolls into the neck.
  function zCollar(chest,skin){
    const {top,trim,edge}=zPalette[skin]
    const dark=[0x141f36,0x102e28,0x131d37,0x341622,0x856749][skin]
    const [peak,dip,seam,fall]=[
      [47.7,6.05,0,1.54],[47.55,4.1,.31,1.45],[47.55,3.2,0,1.25],
      [46.6,3.75,0,1.14],[48.4,6.4,-.15,1.63]
    ][skin]
    const n=48
    const rim=a=>{
      const u=abs(a-seam),t=min(1,u*fall)
      return peak-dip*(skin===3?cos(min(PI/2,u*1.12))**2:(1-t)**1.4)-.74*cos(a)
    }
    function strip(col,rows,gloss=0){
      const v=[],idx=[]
      for(let k=0;k<rows.length;k++){
        const [r,d,drop,z,under]=rows[k]
        for(let j=0;j<=n;j++){
          const a=(j/n-.5)*tau
          v.push(r*sin(a),under?drop:rim(a)+drop,z+d*cos(a))
          if(k&&j){
            const i=k*(n+1)+j
            idx.push(i-n-2,i-n-1,i-1,i-1,i-n-1,i)
          }
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(v,3))
      g.setIndex(idx)
      g.computeVertexNormals()
      mesh(chest,g,col,0,0,0,gloss)
    }
    const outside=[9.15,8.36,-.72,1.06],lip=[9.05,8.25,0,1.08]
    strip(skin===2?edge:top,[[13.7,11.15,36.3,.25,1],[11.85,10.65,38.45,.53,1],
      [9.95,9.44,-2.1,.9],outside])
    strip(skin===2?0x6689ba:trim,[outside,lip,[8.76,8.05,.1,1.1]],skin===1||skin===4?1:0)
    strip(dark,[[8.76,8.05,.1,1.1],[7.66,7.14,-.35,1.04],[6.65,6.1,-2,.98]])
    if(skin===3)strip(trim,[[9.91,9.36,-1.93,.98],[9.62,9.04,-1.38,1.05]])
    if(skin===2)strip(trim,[[10.09,9.58,-2.17,.9],[9.77,9.15,-1.53,1]])
  }
  function zJacket(o,skin){
    const {top,legs,trim,edge}=zPalette[skin]
    const chest=group(o)
    const loose=skin===0||skin===3
    const shell=loose?
      [[2,14,11],[7,15,12],[9,16,12],[11,15,11],[14,16.3,12],[22,15,12],[32,17,13],[37,17,11.5],[42,11,9],[44,8,7]]:
      [[0,15,10],[7,14,11],[15,12.3,10],[21,12.7,10.3],[30,15.7,13],[36,16,11.6],[42,10,8.5],[44,7,7]]
    ball(chest,legs,0,1,0,14.3,10,10.3)
    shell.splice(-2,2,[39,15.3,10.85],[41,12.65,9.55],[42.65,10.3,8.7],[43.5,8.9,7.6])
    tailored(chest,top,shell)
    zCollar(chest,skin)
    for(const s of [-1,1]){
      ball(chest,top,s*12.35,36.9,0,7.7,5.53,8.8).rotation.z=-.32*s
    }
    const belt=(y,col,h,r=14.7)=>{
      const part=cyl(chest,col,0,y,0,r,r+.45,h)
      part.scale.z=.845
      return part
    }
    if(skin===0){
      curve(chest,trim,.64,[[0,8,12.1],[0,20,12.6],[0,31,13.35],[0,39,11.2],[0,40.92,9.8]])
      for(const s of [-1,1]){
        curve(chest,trim,.48,[[s*7,43,5.9],[s*11,41.5,4.5],[s*15,40.8,3.2],[s*18,38,3]])
        curve(chest,trim,.92,[[s*11,13,8.9],[s*9.4,16,10.4],[s*8,20,10.8]])
        box(chest,edge,s*13,0,12,7.2,14,5,1.4).rotation.z=.23*s
        box(chest,trim,s*13,0,14.6,4.3,11,.7,.2).rotation.z=.23*s
      }
      box(chest,zSteel,0,38.3,11.8,1.5,3.25,1,.35,1).rotation.x=-.27
      for(const s of [-1,1])ball(chest,trim,6.7+s*1.35,32,12.6,1.7,.61,.4).rotation.z=s*.31
      belt(6,top,6.5,16)
      belt(8,edge,1,16)
      curve(chest,edge,.88,[[-11,6,10],[-5,5,13],[3,6,13],[9,7,12]])
      ball(chest,edge,8,7,11,3.6,3.1,2.7)
    }else if(skin===1){
      const lapel=[[9,14.5,11.7,0,-.4],[16,13,10.8,0,-.31],[24,14.8,12.7,0,-.08],[31,16,13.5,0,.17],[38,15,11.9,0,.43],[41.2,12.4,11.1,0,.46],[43,10.4,10.1,0,.32]]
      tailored(chest,trim,lapel,-.12,.12,.06,1)
      tailored(chest,zSilk,lapel,-.07,.05,.21)
      for(const y of [34,38]){
        curve(chest,trim,.5,[[-6,y,12.5],[-3,y-.2,13.5],[2,y,13.2]])
        ball(chest,trim,-3,y,13.7,.85,.84,.74,1)
      }
      curve(chest,trim,.32,[[5,17,10.4],[8,26,11],[9,33,11.5],[13,39,8]])
      for(let k=0;k<5;k++){
        const s=k%2?-1:1
        const leaf=ball(chest,trim,7.6+.53*k+s*1.5,25+2.6*k,11.5-.41*k,.43,2.65,.39,1)
        leaf.rotation.z=-s*.75
      }
      belt(10,edge,7.2)
      for(const y of [6.9,10.3,13.2])belt(y,trim,.83,15.2)
      for(let k=0;k<4;k++){
        const a=k*PI/2
        ring(chest,trim,7+1.7*cos(a),10+1.7*sin(a),11.5,1.75,.53,1)
      }
      ball(chest,zGold,7,10,12,1.42,1.42,1,1)
    }else if(skin===2){
      for(const s of [-1,1]){
        const plate=[[11,13,10.8,0,s*.66],[21,13.5,11,0,s*.69],[29,16.3,13.8,0,s*.37],[36,16.9,12.6,0,s*.5],[41,11,10,0,s*.65]]
        tailored(chest,edge,plate,-.37,.37,.1,1)
        tailored(chest,trim,plate,s*.38-.062,s*.38+.062,.45,1)
        box(chest,edge,s*11,7,8,7.6,5.6,4,1.3,1)
      }
      curve(chest,0x111930,.62,[[0,10,11],[0,23,12],[0,30,14.5],[0,40,11],[0,45,8]])
      belt(7,trim,4.5)
      box(chest,0x32436c,0,7,12.3,8.5,5.2,2,1.1,1)
      box(chest,zSteel,0,7,13.5,4,2.7,.82,.4,1)
    }else if(skin===3){
      tailored(chest,0x18171e,shell.slice(0,-2),-.47,.47,.39)
      belt(6,edge,6,15.6)
      for(const y of [4.4,7.3])belt(y,trim,.87,16.1)
      for(const s of [-1,1]){
        curve(chest,edge,1,[[s*7,3,12],[s*6,22,12.4],[s*6,35,12.3],[s*5,42,8]])
        for(let j=0;j<5;j++)ball(chest,0xc19789,s*6.25,8+6.7*j,13.53,.77,.77,.6,1)
        curve(chest,0x241d26,.45,[[s*1.4,7,14],[s*2,3,13],[s*2.6,-4,12]])
      }
      box(chest,black,0,6,13.4,9,6,1.2,.5)
    }else{
      tailored(chest,edge,shell.slice(0,-2),-.51,.48,.45)
      const lapel=[[7,14.7,12,0,-.53],[15,13,11.6,0,-.33],[22,14,12,0,-.08],[30,16.5,14.2,0,.21],[37,15.7,12.6,0,-.24],[43,10,9,0,-.52]]
      tailored(chest,top,lapel,-1.04,0,.14)
      tailored(chest,trim,lapel,-.092,.017,.34,1)
      curve(chest,trim,.7,[[7,10,10.8],[6,21,11.4],[6,31,13.6],[6,41,9.2]])
      belt(9,edge,4.8)
      for(const y of [7.1,10.9])belt(y,trim,.71,15.1)
      curve(chest,trim,.75,[[-9,8,11],[-4,11,12.4],[4,15,11.5],[7,17,10]])
      zDiamond(chest,-6,9,12.5,4.6)
      zDiamond(chest,-6,9,13,3.3,edge)
      for(const s of [-1,1])curve(chest,trim,.45,[[s*7,41,8],[s*13,36,9],[s*14,31,7]])
    }
    batchRigid(chest)
    zThroat(chest)
    return {chest,camera:group(chest),prop:group(o),top}
  }
  function zLimb(o,k,side,leg){
    const {top,legs,trim,edge,shoe}=zPalette[k]
    const upper=group(o),lower=group(o),end=group(o)
    const armor=k===2,runner=k===0,jade=k===1,red=k===3,ivory=k===4
    const cuff=red?edge:runner?top:trim
    const band=(part,c,y,r,width,shine=0)=>cyl(part,c,0,y,0,r,r,width,shine)
    let fingers,tips
    if(leg){
      const wide=runner||jade||red
      const r=runner?11.15:wide?10.7:8.65
      const thigh=[[0,r*.92],[.15,r],[.37,r*1.02],[.67,r*.95],[.78,r*.96],[.95,r*.87],[1,r*.85]]
      const shin=jade?
        [[0,9.18],[.12,10],[.27,10.2],[.38,10.7],[.45,10.2],[.5,7.8],[.56,6.7],[1,5.7]]:wide?
        [[0,9.2],[.12,9.6],[.36,10.05],[.59,10.24],[.68,9.95],[.74,10.87],[.83,10.4],[.89,10.85],[.935,9.2],[1,6.7]]:
        [[0,7.3],[.15,7.4],[.38,7.66],[.67,6.3],[.87,5.6],[1,5.6]]
      tailored(upper,legs,thigh)
      tailored(lower,legs,shin)
      ball(upper,legs,0,0,0,r*.94,.27,r*.95)
      ball(lower,legs,0,0,0,r*.89,.25,r*.9)
      if(runner){
        for(const [node,rows] of [[upper,thigh],[lower,shin]]){
          const stripe=-.74*side
          tailored(node,edge,rows,stripe-.19,stripe+.19,.32)
          tailored(node,trim,rows,stripe+.13,stripe+.18,.45)
        }
      }
      if(red){
        box(upper,0x37313d,-side*4,.56,10.2,10.3,.42,4.4,.18)
        box(upper,0x211d28,-side*4,.43,12.4,10.5,.15,2,.072)
        box(upper,0xc9ad99,-side*4,.47,13.48,1.35,.045,.84,.02)
        band(lower,0x191621,.93,7.7,.17)
      }
      if(armor){
        const panel=thigh.map(([y,r])=>[y,r,r,0,-side*(.96-.81*y)])
        tailored(upper,edge,panel,-.41,.41,.28,1)
        tailored(upper,trim,panel,.34,.46,.55,1)
        tailored(lower,edge,shin,-.58,.65,.3,1)
        band(lower,trim,.88,6.48,.09,1)
        ball(lower,trim,0,.058,6.7,6.48,.225,3.1,1)
        ball(lower,0x485983,0,.058,7.8,5.16,.173,2.47,1)
        box(lower,0x647797,0,.052,10,5.75,.22,.95,.11,1)
      }
      if(jade||ivory){
        const boot=jade?0x37262a:0x896d58
        const shaft=[[.48,8.6],[.54,8.85],[.64,8.18],[.77,8],[.82,8.35],[.89,7.45],[1,7]]
        tailored(lower,boot,shaft, -PI,PI,.3)
        band(lower,jade?trim:0xab8f78,.55,9.45,.074,1)
        band(lower,jade?0x201a21:0x765845,.94,7.8,.06)
        if(jade){
          for(const s of [-1,1]){
            const strap=[[.6,9.3,9.3,0,s*1.2],[.71,9.1,9.1,0,s*.4],[.82,9.13,9.13,0,-s*.4],[.91,8.62,8.62,0,-s*1.2]]
            tailored(lower,trim,strap,-.095,.095,.14,1)
          }
        }
      }
      const boot=jade||ivory
      box(end,boot?0x30242a:0xfff4df,0,-5,4,14.7,4.5,25.5,1.85)
      ball(end,shoe,0,-.64,4,7.65,5.8,13.25,armor?1:0)
      ball(end,shoe,0,3,0,7.7,7.8,9.3)
      if(!boot){
        ball(end,runner?zSilk:shoe,0,1,10,7.1,3.65,6.8)
        for(let j=0;j<3;j++)box(end,trim,0,8-1.45*j,6+2.2*j,8.4,.9,1.3,.4)
        for(const s of [-1,1])curve(end,trim,.87,[[s*7,5,-4],[s*7.6,1,2],[s*6,1.8,10]])
      }else curve(end,ivory?0xb99d81:0x7e5333,.52,[[-6,-1,11],[0,3.8,12],[6,-1,11]])
    }else{
      const upperColor=runner||jade?zSilk:top
      const lowerColor=jade?0x40302e:armor?edge:ivory?top:zSkin
      const sleeve=runner||jade||red?
        [[0,7.26],[.21,7.75],[.48,7.28],[.66,8.06],[.74,7.41],[.87,8.11],[.94,7.3],[1,6.35]]:
        [[0,6.9],[.2,7.2],[.46,6.39],[.68,6.1],[.81,6.37],[1,5.96]]
      const forearm=ivory?
        [[0,6.16],[.25,6.6],[.55,7.12],[.79,8.69],[.875,9.2]]:
        [[0,5.7],[.28,5.94],[.54,5.41],[.83,4.67],[1,4.2]]
      tailored(upper,upperColor,sleeve)
      ball(upper,upperColor,0,0,0,7.32,.26,7.38)
      ball(lower,upperColor,0,.02,0,6.7,.26,6.69)
      tailored(lower,lowerColor,forearm)
      if(runner||red){
        tailored(upper,runner?edge:trim,sleeve,-.27,.27,.16)
        band(lower,cuff,.169,6.74,.158)
        ball(lower,upperColor,0,.01,0,7.04,.155,7.02)
        if(red){
          for(const y of [.126,.205])band(lower,trim,y,6.84,.035)
        }
        band(lower,runner?edge:0x2b2530,.8,5.25,.35)
        for(const y of [.69,.79,.89])band(lower,runner?top:0x15141a,y,5.4,.026)
      }else if(armor||jade){
        ball(upper,trim,0,.042,1.1,8.5,.297,8.2,1)
        ball(upper,top,0,.038,1.3,8.66,.25,8.27,1)
        box(upper,armor?0x3e5178:top,0,.09,8.65,9,.22,2.3,.1,1)
        band(lower,trim,.15,6.25,.066,1)
        band(lower,trim,.875,5.41,.11,1)
        tailored(lower,trim,forearm,-.099,.099,.18,1)
        if(jade)for(const y of [.42,.63])band(lower,zGold,y,5.83,.045,1)
      }else{
        tailored(upper,trim,sleeve,-.071,.071,.15,1)
        tailored(lower,trim,forearm,-.086,.086,.18,1)
        band(lower,trim,.862,9.44,.063,1)
        band(lower,0x9b6337,.897,8.36,.024)
        band(lower,zSkin,.91,4.3,.32)
        for(const part of [upper,lower]){
          const hem=part===upper?.15:.59
          for(const s of [-1,1]){
            const patch=[[hem,7.6,7.6,0,0],[hem+.126,7.76,7.76,0,s*.39],[hem+.249,9,9,0,0]]
            tailored(part,trim,patch,-.067,.067,.2,1)
          }
        }
      }
      const glove=armor?0x33486b:runner?edge:jade||red?0x271f28:zSkin
      ball(end,glove,0,0,0,5.36,5.9,3.75)
      ball(end,glove,-side*4.35,2,1,1.85,4.05,1.88).rotation.z=side*.41
      fingers=group(end,0,3,1.2)
      tips=group(fingers,0,3.9,0)
      for(let n=0;n<4;n++){
        const x=-3.4+2.26*n
        ball(fingers,glove,x,2,0,1.31,2.8,1.38)
        ball(tips,armor?0x354764:zSkin,x,1.51-abs(n-1.4)*.56,0,1.16,2.65,1.19)
      }
      if(armor)box(end,trim,0,0,3.12,7,4,1.5,.75,1)
    }
    for(const node of [upper,lower,end])batchRigid(node)
    return {upper,lower,end,side,leg,fingers,tips,facing:true}
  }
  const brocade=batches.map(base=>{
    const m=base.clone()
    m.side=T.DoubleSide
    return m
  })
  function zDrape(root,skin){
    const mantle=group(root),pieces=[]
    const jade=skin===1,ivory=skin===4
    function panel(side,length,base,front,color,edge,pattern){
      const node=group(mantle)
      function at(u,v){
        let x,y,z
        if(front){
          x=side*(base+11.5*u+v*(7+10*u))
          y=-v*length*(.69+.31*u)
          z=14.8-4.8*u*u+v*(side<0?10:5)+1.16*v*sin(u*9+.6)+(pattern?0:2.6)
        }else{
          x=side*(u*(15+22*v)-.18)
          y=-length*v*(.77+.23*u)
          z=-10-8*v+6*u*u+2*v*sin(u*10)
        }
        return [x,y,z]
      }
      const xyz=[],idx=[]
      for(let j=0;j<=18;j++)for(let n=0;n<=16;n++){
        const k=xyz.length/3
        xyz.push(...at(n/16,j/18))
        if(j&&n){
          if(side===1)idx.push(k-18,k-1,k,k-18,k,k-17)
          else idx.push(k-18,k,k-1,k-18,k-17,k)
        }
      }
      const cloth=new T.BufferGeometry()
      cloth.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      cloth.setIndex(idx);cloth.computeVertexNormals()
      mesh(node,cloth,color)
      function seam(path,radius=.5,thread=edge){
        curve(node,thread,radius,path.map(([u,v])=>{
          const p=at(u,v)
          p[2]+=.18
          return p
        }))
      }
      for(const u of [0,1])seam([[u,0],[u,.28],[u,.71],[u,1]],.66)
      seam([[0,1],[.33,1],[.75,1],[1,1]],.74)
      if(pattern){
        seam([[.08,.04],[.08,.48],[.08,.88],[.14,.94],[.5,.94],[.91,.94]],.25)
        if(jade)seam([[.14,.80],[.47,.69],[.82,.75],[.58,.85],[.44,.78],[.61,.77]],.44)
        else for(const v of [.44,.72]){
          seam([[.38,v-.09],[.63,v],[.38,v+.09],[.13,v],[.38,v-.09]],.42)
          seam([[.37,v-.04],[.48,v],[.37,v+.04],[.26,v],[.37,v-.04]],.32)
        }
      }
      batchRigid(node)
      for(const m of node.children){
        m.material=brocade[m.material.shininess>20?1:0]
        m.geometry.attributes.position.setUsage(35048)
        m.frustumCulled=false
        pieces.push({mesh:m,bind:m.geometry.attributes.position.array.slice(),side,front})
      }
    }
    if(jade||ivory){
      for(const s of [-1,1]){
        panel(s,jade?51:57,0,false,jade?0x133f3c:0xe2c498,zGold,false)
        panel(s,jade?(s===1?46:41):(s===1?34:47),.4,true,jade?(s===1?0x1a514e:0xffefd1):0xfff0dc,zGold,true)
        if(jade)panel(s,25,3,true,0x245951,zGold,false)
      }
    }
    const charm=group(mantle,8,0,13.2)
    if(skin===0){
      for(const s of [-1,1]){
        const tail=box(charm,0x26324f,2*s,s<0?-12:-17,0,4.5,s<0?23:34,1.6,.65)
        tail.rotation.z=.12*s
      }
    }
    if(jade){
      cyl(charm,zGold,0,-4,0,.61,.59,8,1)
      ball(charm,zGold,0,-9,0,1.58,1.8,1.7,1)
      cyl(charm,0xffbd46,0,-14.2,0,1.07,2.06,8,1)
      for(let n=0;n<4;n++)cyl(charm,0x98642d,n-1.5,-15,1.55,.15,.18,6)
    }
    batchRigid(charm)
    return (pose,now)=>{
      const {shift,hip,lean,yaw,stride,dodge,strike,pulse,air,kick,roll}=pose
      mantle.position.set(shift,hip+8,0)
      mantle.rotation.set(.04,max(-.42,min(.42,.38*yaw)),.19*lean+.03*roll)
      charm.rotation.z=.2+.13*sin(now*4)+.29*stride-.44*dodge-.78*strike
      charm.rotation.x=-.18-.29*abs(stride)-.35*strike
      if(!pieces.length)return
      // The upper edge stays sewn to the belt. The hem bends farther out
      // than the middle folds and follows the leading leg through a kick.
      const gust=abs(stride)*.62+dodge+.56*strike+.42*pulse+(air?.37:0)
      const sway=sin(4.2*now+.65)*1.55
      for(const {mesh:m,bind,side,front} of pieces){
        const p=m.geometry.attributes.position
        const outer=side===1&&front?kick:0
        const trail=side*gust*5-10*gust+sway
        const clearance=min(1,(hip+4)/56)
        for(let n=0;n<p.count;n++){
          const v=clip(-bind[n*3+1]/51),amount=v*v
          const lift=outer*v*7
          p.setXYZ(n,
            bind[n*3]+amount*trail+lift*1.14,
            bind[n*3+1]*clearance+lift+amount*gust*6,
            bind[n*3+2]+amount*(front?6:-9)*gust+v*(sway+2*stride))
        }
        p.needsUpdate=true
      }
    }
  }
  function zhaoModel(root,skin){
    const parts=zJacket(root,skin)
    const arms=[],legs=[]
    for(const s of [-1,1]){
      arms.push(zLimb(root,skin,s,false))
      legs.push(zLimb(root,skin,s,true))
    }
    return {...parts,arms,legs,drape:zDrape(root,skin)}
  }
  function equipHead(root,i,normal){
    const rig=normal?portrait(root,i,normal):face(root,i,looks[i])
    const size=normal?(i===8?1.16:1.22):.82
    const flip=normal&&(i===3||i===4||i===6||i===7)
    rig.head.scale.set(flip?-size:size,size,size)
    rig.i=i
    return rig
  }
  function build(scene,i,normal,skin=0){
    const origin=group(scene),root=group(origin)
    if(i===8)return {origin,root,...zhaoModel(root,skin),rig:equipHead(root,i,normal),i,skin}
    const colors=looks[i],parts=body(root,i,colors)
    const rig=equipHead(root,i,normal)
    const arms=[],legs=[]
    for(const s of [-1,1]){
      arms.push(limb(root,i,s,false,colors,parts.top))
      legs.push(limb(root,i,s,true,colors,parts.top))
    }
    return {origin,root,...parts,rig,arms,legs,i}
  }
  const clip=t=>min(1,max(0,t))
  const smooth=t=>clip(t)**2*(3-2*clip(t))
  const arc=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))
  const mix=(a,b,t)=>a+(b-a)*t
  const SCALE=1.125
  const hands=new WeakMap()
  // The impact overlay samples the solved joints at the instant of contact.
  // Keep this presentation data out of the fighter and the input recording.
  const strikes=new WeakMap()
  B.strikeAnchor=f=>{
    const p=strikes.get(f)
    if(p&&p.a===f.action&&p.t===f.actionTime)return {x:f.x+f.face*p.x,y:f.y-p.y}
  }
  const eyePositions=new WeakMap()
  B.bossEyes=f=>{
    const p=eyePositions.get(f)
    if(!p||p.action!==f.action||p.t!==f.actionTime)return
    const points=p.points.map(point=>({x:f.x+f.face*point.x,y:f.y-point.y}))
    return {points,x:(points[0].x+points[1].x)*.5,y:(points[0].y+points[1].y)*.5,wipe:p.wipe}
  }
  B.itemAnchor=f=>{
    const p=hands.get(f)
    return p&&p.action===f.action&&p.t===f.actionTime
      ?{x:f.x+p.x*f.face,y:f.y-p.y}
      :{x:f.x+48*f.face,y:f.y-103}
  }
  // Coordinates are in the fighter's local plane, facing right. Hand heights
  // are relative to the pelvis. Feet are measured from the floor.
  const styles=[
    {hip:63,width:26,yaw:.55,lean:-.07,breath:3.8,rate:16.4,step:33,lift:24,pitch:-.22,
      guard:[[-3,17,25],[26,16,13]],leap:[[-28,19],[24,43],[-3,17],[29,21]],slip:[-17,-.52,-.08]},
    {hip:57,width:32,yaw:.66,lean:-.12,breath:5.1,rate:15.7,step:32,lift:22,pitch:-.34,
      guard:[[-1,34,26],[41,40,10]],leap:[[-30,31],[28,35],[-32,52],[37,61]],slip:[-23,-.33,.3]},
    {hip:65,width:22,yaw:.51,lean:.014,breath:3.2,rate:17.9,step:33,lift:31,pitch:-.16,
      guard:[[-9,12,22],[39,30,7]],leap:[[-37,35],[35,18],[-42,21],[43,53]],slip:[-21,.18,-.26]},
    {hip:63,width:28,yaw:.48,lean:-.028,breath:4.2,rate:18.1,step:32,lift:29,pitch:-.23,
      guard:[[-5,19,23],[43,35,9]],leap:[[-21,34],[23,48],[-35,32],[45,59]],slip:[-12,-.46,.46]},
    {hip:61,width:26,yaw:.6,lean:.015,breath:4.8,rate:17.3,step:35,lift:32,pitch:-.28,
      guard:[[-31,42,21],[37,28,6]],leap:[[-33,48],[30,24],[-34,65],[46,16]],slip:[-25,-.28,-.49]},
    {hip:65,width:25,yaw:.52,lean:.008,breath:3.1,rate:16.8,step:29,lift:19,pitch:-.13,
      guard:[[-6,14,26],[45,33,7]],leap:[[-17,18],[32,38],[-5,16],[47,56]],slip:[-13,.24,.16]},
    {hip:57,width:32,yaw:.53,lean:-.13,breath:5.3,rate:16.5,step:37,lift:35,pitch:-.39,
      guard:[[-16,39,24],[40,34,9]],leap:[[-32,22],[26,53],[-36,14],[40,77]],slip:[-22,-.67,-.53]},
    {hip:63,width:23,yaw:.58,lean:.032,breath:4.4,rate:19,step:30,lift:36,pitch:-.18,
      guard:[[-17,15,20],[45,36,10]],leap:[[-41,45],[16,21],[-43,60],[40,38]],slip:[-15,.34,-.32]},
    {hip:63,width:28,yaw:.34,lean:-.014,breath:2.86,rate:16.7,step:34,lift:29,pitch:-.19,
      guard:[[-1,18,27],[44,31,11]],leap:[[-35,31],[23,45],[-49,30],[42,62]],slip:[-19,.21,-.32]}
  ]
  // Contact poses for the three attacks. Their timing is shared with the
  // engine's active frames. Sweeps pass through the contact pose in an arc.
  const combos=[
    [ // Tim: lens drive, low free-hand check, then a high boot.
      {lean:-.29,yaw:.73,x:14,dip:6,l:[38,26,24],r:[58,26,8],camera:[52,26,1.16],sweep:0},
      {lean:-.37,yaw:.22,x:13,dip:16,l:[-4,14,24],r:[84,17,6],sweep:16},
      {lean:.21,yaw:.44,x:13,dip:1,l:[-10,23,23],r:[27,20,16],kick:[71,96,.58],sweep:22}
    ],
    [ // Bao: jab, looping cross, two-fist hammer blow.
      {lean:-.3,yaw:.18,x:12,dip:2,l:[-3,37,25],r:[79,38,0],sweep:5},
      {lean:-.38,yaw:1.5,x:18,dip:7,l:[74,34,20],r:[29,29,-12],rear:true,sweep:17},
      {lean:-.64,yaw:.98,x:17,dip:18,l:[77,15,19],r:[88,10,-3],sweep:39}
    ],
    [ // Lin: present the coin edge, low heel sweep, spinning high kick.
      {lean:-.08,yaw:.39,x:9,dip:1,l:[-24,9,18],r:[66,47,6],sweep:-24,angle:-.56},
      {lean:.1,yaw:.15,x:11,dip:19,l:[-37,14,23],r:[34,32,9],kick:[71,23,-.39],sweep:-18},
      {lean:.41,yaw:.78,x:12,dip:2,l:[-44,25,21],r:[31,42,7],kick:[64,111,.78],sweep:32}
    ],
    [ // He: device feint, reverse palm, braced two-handed pulse.
      {lean:-.27,yaw:.33,x:9,dip:9,l:[-17,17,21],r:[72,24,10],angle:-1.38,sweep:27},
      {lean:-.33,yaw:1.63,x:17,dip:11,l:[74,21,18],r:[38,9,-13],rear:true,sweep:-13},
      {lean:-.29,yaw:.44,x:18,dip:14,l:[56,22,19],r:[76,39,7],angle:-.58,sweep:-21}
    ],
    [ // Tomato: guard the fruit, scoop it upward, then spring off the back leg.
      {lean:-.18,yaw:1.42,x:15,dip:7,l:[71,40,18],r:[22,15,-14],rear:true,sweep:-26},
      {lean:-.29,yaw:.37,x:9,dip:3,l:[-27,54,23],r:[82,26,6],sweep:13},
      {lean:.26,yaw:.27,x:17,dip:-11,l:[-39,43,20],r:[36,21,2],kick:[77,77,.11],hop:22,sweep:16}
    ],
    [ // Luo: a book check followed by horizontal and vertical gavel swings.
      {lean:-.19,yaw:1.26,x:16,dip:3,l:[62,24,21],r:[53,40,-10],rear:true,sweep:8,angle:-.53},
      {lean:-.27,yaw:.28,x:13,dip:6,l:[-4,15,23],r:[64,33,4],angle:-1.47,sweep:11},
      {lean:-.56,yaw:.4,x:17,dip:15,l:[-18,15,24],r:[69,13,6],angle:-1.96,sweep:34}
    ],
    [ // BOY: shovel punch, rising knee, leaping uppercut.
      {lean:-.41,yaw:1.42,x:17,dip:13,l:[78,14,18],r:[48,35,6],rear:true,sweep:-18},
      {lean:.14,yaw:.39,x:14,dip:1,l:[-16,41,22],r:[38,33,2],kick:[37,42,-.8],sweep:-13},
      {lean:-.12,yaw:.2,x:17,dip:-9,l:[-20,16,18],r:[72,67,8],hop:14,sweep:-36}
    ],
    [ // Timo: microphone flourish, spreading palm, dancer's side kick.
      {lean:.03,yaw:.31,x:9,dip:3,l:[-31,53,19],r:[58,47,8],angle:-1.23,sweep:22},
      {lean:-.28,yaw:1.34,x:18,dip:6,l:[72,32,21],r:[39,41,2],rear:true,sweep:15,angle:.32},
      {lean:.35,yaw:.13,x:13,dip:1,l:[-33,64,21],r:[31,36,14],kick:[76,83,.21],sweep:-24,angle:.42}
    ],
    [ // Zhao: cloud hands, a rising knee and a turning heel.
      {lean:-.106,yaw:.18,x:9,dip:7,l:[-6,24,25],r:[75,34,7],sweep:-17},
      {lean:.13,yaw:.34,x:17,dip:0,l:[-27,28,24],r:[45,43,9],kick:[39,47,-.78],sweep:-11},
      {lean:.27,yaw:1.22,x:14,dip:-1,l:[-34,18,21],r:[24,38,-2],kick:[77,99,.61],sweep:26}
    ]
  ]
  const moveTimes=[[.15],[],[.11],[.18],[.1,.25,.4],[],[.16],[.13,.36],[.18,.41]]
  // Secondary gestures start from the neutral pose and relax to it before
  // each loop. Only an uninterrupted idle triggers a gesture.
  const idleLengths=[3.7,2.85,4.1,3.55,3.14,4.4,2.73,3.3,3.95]
  // Backward load, shoulder roll, heel drive, follow-through and wrist turn.
  const accents=[
    [4,.08,.12,3,.11],[7,.16,.24,6,.21],[3,.07,.13,4,.3],
    [5,.10,.09,3,.32],[6,.12,.19,6,.16],[4,.15,.14,4,.42],
    [8,.18,.26,8,.24],[4,.08,.17,5,.33],[5,.092,.13,5,.24]
  ]
  const looseHands=new Set(['pickup','toss','grab','carry','caught','throw','escape'])
  // The power stance loads the outside leg. The sweep and launcher share
  // the same chamber, so the direction can change right up to release.
  const powerForms=[
    // Tim braces the camera against his ribs, then drives the lens forward.
    {load:[-9,11,.08,.26],guard:[[-4,14,22],[19,18,8]],
      drive:[17,9,-.31,.84],end:[[36,23,22],[68,25,6]],dive:[[-4,31,25],[41,40,8]],base:29},
    // Bao commits his weight to an overhand right or a short uppercut.
    {load:[-14,15,.21,.91],guard:[[4,44,29],[11,14,12]],
      drive:[22,11,-.46,.08],end:[[-6,36,24],[97,25,8]],dive:[[-26,63,17],[42,72,9]],base:42},
    // Lin throws a heel through the target, keeping the coin up for balance.
    {load:[-7,9,-.11,.88],guard:[[-13,24,26],[39,38,7]],
      drive:[8,0,.33,.18],end:[[-37,20,19],[34,47,3]],dive:[[-40,32,21],[45,58,6]],base:24,kick:[79,89,.24]},
    // He snaps the device out of a two-handed guard.
    {load:[-11,13,-.14,.68],guard:[[11,18,26],[20,28,22]],
      drive:[18,12,-.34,.43],end:[[54,22,21],[85,37,6]],dive:[[-27,15,19],[42,44,12]],base:33},
    // Tomato leads with the elbow of his throwing arm.
    {load:[-12,11,.14,.24],guard:[[-38,42,18],[33,21,10]],
      drive:[20,6,-.36,1.53],end:[[80,26,16],[22,14,-9]],dive:[[-43,48,16],[37,18,5]],base:32,rear:true},
    // Luo's gavel starts high. For a launcher, first lower it past the knee.
    {load:[-8,8,.08,.57],guard:[[-11,16,24],[46,63,6]],
      drive:[15,14,-.5,.22],end:[[-13,12,24],[75,22,6]],dive:[[-7,17,25],[46,74,5]],base:36},
    // BOY pivots onto the front foot for a long rear cross.
    {load:[-17,14,-.22,.1],guard:[[-34,15,25],[39,42,8]],
      drive:[24,8,-.43,1.42],end:[[91,31,17],[24,39,-8]],dive:[[-39,59,15],[43,32,4]],base:44,rear:true},
    // Timo fans her free arm out and whips the boot up in a dancer's arc.
    {load:[-5,6,.04,.21],guard:[[-35,43,17],[28,33,16]],
      drive:[11,-2,.24,.82],end:[[-32,66,19],[34,36,10]],dive:[[-46,63,17],[34,37,17]],base:26,kick:[83,73,.04]},
    // Zhao gathers with crossed palms, then pushes through both wrists.
    {load:[-13,13,.04,1.02],guard:[[15,30,28],[29,12,16]],
      drive:[16,11,-.16,.27],end:[[57,20,22],[81,39,7]],dive:[[-48,39,16],[55,41,8]],base:38}
  ]
  // The two release poses share the same cast but not the same weight.
  // Light props leave one hand free. A fighter's weight carries both arms
  // through the release and takes an extra step to arrest the momentum.
  const releases=[
    // Tim braces his off hand below the throwing wrist, then folds it back.
    {wind:[23,22],toss:[[35,17,23],[80,31,8]],fling:[[63,25,19],[80,21,5]],
      hip:8,shift:16,lean:-.29,yaw:.36,plant:43,heel:4,step:9,delay:0},
    // Bao drives down through a wide stance and finishes with both fists low.
    {wind:[26,6],toss:[[-17,37,24],[78,12,7]],fling:[[69,-4,21],[78,-9,4]],
      hip:17,shift:19,lean:-.51,yaw:.74,plant:47,heel:1,step:-6,delay:.018},
    // Lin opens the palm upward, trailing the opposite leg.
    {wind:[30,7],toss:[[-34,24,20],[64,57,7]],fling:[[43,53,18],[69,60,3]],
      hip:-1,shift:8,lean:-.08,yaw:.24,plant:33,heel:19,step:-9,delay:.008},
    // He winds across the body, then opens both arms to brake the turn.
    {wind:[17,22],toss:[[-36,36,18],[71,41,11]],fling:[[-11,29,21],[76,36,7]],
      hip:7,shift:12,lean:-.2,yaw:-.08,plant:41,heel:7,step:15,delay:.006},
    // Tomato pitches over the front foot and lets the back leg kick up.
    {wind:[34,32],toss:[[-22,8,15],[60,4,23]],fling:[[33,11,23],[70,1,12]],
      hip:9,shift:21,lean:-.58,yaw:1.02,plant:45,heel:25,step:7,delay:.018},
    // Luo plants deliberately and brings the throwing arm down like a gavel.
    {wind:[27,28],toss:[[0,16,25],[60,18,10]],fling:[[54,31,20],[70,11,7]],
      hip:5,shift:10,lean:-.21,yaw:.64,plant:36,heel:2,step:4,delay:.023},
    // BOY steps through the motion, turning the rear shoulder to the front.
    {wind:[16,11],toss:[[13,38,22],[81,24,4]],fling:[[73,35,19],[52,17,1]],
      hip:12,shift:20,lean:-.38,yaw:1.19,plant:50,heel:14,step:27,delay:0},
    // Timo's high arc ends in an open arm flourish and raised heel.
    {wind:[31,14],toss:[[-34,55,18],[58,61,10]],fling:[[-32,62,20],[56,73,5]],
      hip:-2,shift:6,lean:.13,yaw:.31,plant:31,heel:16,step:13,delay:.012},
    {wind:[19,14],toss:[[-29,22,16],[69,51,8]],fling:[[37,28,24],[71,56,4]],
      hip:6,shift:14,lean:-.19,yaw:.17,plant:44,heel:9,step:15,delay:.008}
  ]
  function animate(m,f,now,game){
    const {root,rig,chest,arms,legs,prop,camera,book,i}=m
    const {head,photo}=rig
    const a=f.action,t=f.actionTime,air=!f.grounded,style=styles[i]
    const ult=a==='ult',casting=a==='special'||ult,attack=a==='attack'
    const hurt=a==='hit'||a==='down',run=a==='run',heavy=attack&&f.combo===3
    const counter=a==='counter'&&f.counter
    const holding=Boolean(f.item)&&!casting&&a!=='dodge'&&!counter
    const busy=looseHands.has(a)||holding
    const mood=B.faceState?.(f)??(hurt?'-hit':'')
    const winding=a==='charge',power=winding||a==='heavy',stomp=a==='stomp'
    const tired=mood==='-danger'&&!casting&&!attack&&!hurt&&!busy&&!power&&!stomp&&!f.branch&&!counter
    const breath=sin(now*style.breath*(tired?1.65:1)+f.index)
    const sway=sin(now*style.breath*.58+i)
    const settle=!f.show&&!air&&(run||a==='idle')&&f.footwork&&t<.255
    const takeoff=a==='jump'&&f.jumps===1&&t<.12
    const braking=(settle||takeoff)&&f.footwork?.from==='run'&&B.recoverStride(f)
    const pace=(braking?braking.age:t)*style.rate
    const runMix=run?smooth(t/.095):braking?braking.weight:0
    const stride=runMix*sin(pace)
    const dodge=a==='dodge'?arc(t,0,.064,.12,.2):0
    // The first hurt frame is held on contact. Resist the blow immediately
    // then carry the reaction through the shoulders after the freeze.
    const recoil=hurt?(.66+.34*smooth(t/.042))*smooth((f.lock||f.stun||0)/.09):0
    const strike=attack?arc(t,.024,heavy?.111:.084,heavy?.163:.12,heavy?.421:.27):0
    const wind=attack?arc(t,0,.03,.036,heavy?.1:.078):0
    const times=ult?f.char.finisher.times:moveTimes[i]
    let pulse=0,phase=0,ready=0
    if(casting){
      for(let n=0;n<times.length;n++){
        const at=times[n],speed=ult?.125:i===4?.075:.1
        const w=arc(t,max(0,at-speed),at,at+.023,at+speed+.032)
        if(w>pulse){pulse=w;phase=n}
        ready=max(ready,arc(t,max(0,at-speed-.073),max(.023,at-speed*.53),at-speed*.46,at))
      }
    }
    const cast=casting?smooth(t/(ult?.12:.072))*smooth(f.lock/.135):0
    const slam=casting&&f.char.kind==='slam'
    const impact=slam?(ult?pulse:f.grounded?cast:0):0
    const rise=clip(-(f.vy||0)/850),fall=clip((f.vy||0)/820)
    const jump=air&&!hurt&&!busy?1:0
    let hip=style.hip+breath*(i===6?2:1.15)
    let shift=sway*(i===7?3.3:i===5?.65:1.55)
    let lean=style.lean+.022*breath,yaw=style.yaw+.061*sway
    let twist=0,tilt=0,nod=0,turn=0,hop=0,wipe=0
    let propAngle=i===5?-.19:i===7?.67:0
    let propScale=i===2?.84:1
    let cameraAim=null
    const foot=[V(-style.width+4,7.6,10),V(style.width+4,7.6,-10)],roll=[0,0]
    const hand=style.guard.map(p=>V(...p))
    const [left,right]=hand
    const pair=(l,r,w)=>{left.lerp(V(...l),w);right.lerp(V(...r),w)}
    const aim=(h,x,y,z,w=1)=>h.lerp(V(x,y,z),w)
    const step=(j,x,y,spin,w=1)=>{
      foot[j].x=mix(foot[j].x,x,w)
      foot[j].y=mix(foot[j].y,y,w)
      roll[j]=mix(roll[j],spin,w)
    }
    // Rest poses: keep the wrists alive without sliding the planted soles.
    if(i===0){left.y+=1.2*breath;right.y+=1.2*breath;nod=.033*sway}
    if(i===1){left.y+=2.5*breath;right.x+=2*breath;right.y-=2*sway}
    if(i===2){right.y+=3*sway;propAngle=.19*breath;tilt=.032*breath}
    if(i===3){right.y+=2.7*breath;propAngle=-.13+.17*sway;nod=.064+.034*breath}
    if(i===4){left.x+=2*sway;left.y+=3*breath;right.y-=2*breath}
    if(i===5){propAngle+=sway*.19;right.y+=2.6*sway;left.y-=breath}
    if(i===6){left.y-=2.5*breath;right.y+=2.7*breath;shift+=2*breath}
    if(i===7){tilt=.056*breath;hip+=1.4*breath;right.x+=sway*2.2;right.y+=breath*3}
    if(i===8){
      left.x+=3.8*sway;left.y-=2.4*breath
      right.x+=3.1*breath;right.y+=2.6*sway
      yaw+=.047*breath
    }
    if(a==='idle'&&!air&&!busy&&!tired){
      const u=t%idleLengths[i]
      const draw=arc(u,.27,.67,.76,1.22)
      const show=arc(u,.65,1.04,1.27,1.8)
      const settle=arc(u,1.16,1.52,1.62,2.02)
      if(i===0){
        // Scan for a subject, crouch to frame the shot, then turn back.
        yaw+=.39*draw-.29*show
        shift+=4*draw-4*show
        hip-=7*show-1.3*settle
        lean-=.16*show
        turn+=.145*draw-.12*show
        nod+=.09*draw-.056*show
      }else if(i===1){
        // Boxing slip left, checking jab and double guard.
        hip-=6*draw+3*settle
        lean+=.17*draw-.13*show
        shift+=6*show-5*draw
        yaw+=.32*draw-.29*show
        pair([6,40,29],[32,46,12],draw)
        aim(right,39+23*arc(u,.86,1,1.022,1.27),39,9,show)
        aim(left,-6,44,25,settle)
      }else if(i===2){
        // Lift and roll the coin in the light.
        aim(right,29,23,18,draw)
        aim(right,48,51,16,show)
        aim(left,-15,9,16,show)
        propAngle+=.64*draw-.48*show+.36*settle
        shift-=4*show
        lean+=.1*show
        turn+=.11*show
      }else if(i===3){
        // Check the display, tap the lower edge, present the phone.
        aim(right,31,25,23,draw)
        aim(left,24,27,29,arc(u,.37,.63,.68,.93))
        aim(right,58,43,5,show)
        propAngle+=.33*draw-.28*show
        nod+=.13*draw
        tilt+=.07*show
        yaw-=.18*show
      }else if(i===4){
        // Match the fruit's toss with an open palm and spring on the catch.
        const toss=max(0,cos(now*3))**5
        const catchBeat=max(0,cos(now*3-.62))**7
        left.x-=6*toss
        left.y+=5*toss-10*catchBeat
        right.y+=10*draw-8*show
        hip-=5*catchBeat
        turn-=.16*toss
        yaw+=.24*draw-.24*show
      }else if(i===5){
        // Tuck the book in close, then lower the gavel with a small nod.
        aim(left,-11,19,26,draw)
        aim(right,45,50,8,draw)
        aim(right,52,16,10,show)
        nod+=.106*show
        propAngle+=.42*draw-.91*show+.16*settle
        lean-=.081*show
        shift+=3*show
      }else if(i===6){
        // Touch gloves over the chest camera before opening the guard.
        const bump=arc(u,.48,.62,.7,.88)+arc(u,.91,1.01,1.07,1.29)
        pair([5,32,30],[20,32,28],bump)
        pair([-28,30,23],[46,40,7],settle)
        hip-=7*bump
        lean-=.11*bump
        shift+=5*draw-4*show
      }else if(i===7){
        // Bring the mic up; the free arm marks a two-beat count-in.
        aim(right,34,39,26,show)
        propAngle+=.1*show-.41*draw
        aim(left,-38,20,22,draw)
        aim(left,-40,57+7*sin(u*13),20,show)
        lean+=.077*show-.06*draw
        shift+=5*draw-4*show
        hip-=3*draw+2*settle
      }else{
        // Alternating cloud hands: the lower hand rises as the other sinks.
        // Weight moves between planted feet instead of rocking the head.
        const flow=arc(u,.26,.85,1.38,2.39)
        const open=arc(u,.93,1.58,1.79,2.51)
        pair([17,34,27],[31,11,15],flow)
        pair([-20,23,23],[54,35,9],open)
        yaw+=.36*flow-.46*open
        hip-=5.7*flow-2*open
        shift+=6*open-5*flow
        lean+=.045*flow-.078*open
      }
    }
    if(runMix){
      // The support foot travels backwards at a nearly constant speed. The
      // returning foot swings clear of the ground before the next footfall.
      const load=.5+.5*cos(2*pace)
      hip-=runMix*(3.5+5.6*load)
      yaw+=stride*(i===5?.14:.31)
      lean=mix(lean,style.pitch+.025*cos(2*pace),runMix)
      shift+=2*stride
      for(let j=0;j<2;j++){
        const s=j?1:-1
        const phase=(pace/tau+.25+(j?.5:0))%1
        const swing=clip((phase-.45)/.55)
        const travel=phase<.45?1-2*phase/.45:2*smooth(swing)-1
        const lift=sin(PI*swing)
        step(j,travel*style.step+2,7.6+lift*style.lift,-lift*(.95-.96*swing),runMix)
        const arc=-sin(pace)*s
        const x=8+arc*28
        aim(hand[j],x,28+arc*14,-s*19,runMix)
      }
      if(i===1)pair([6+stride*19,33+stride*7,26],[37-stride*11,32-stride*9,10],runMix)
      if(i===2)pair([1+stride*36,18+stride*11,17],[42-stride*12,27-stride*11,2],runMix)
      if(i===3)aim(right,49+3*stride,34+5*stride,6,runMix)
      if(i===4)aim(left,1+stride*28,24+stride*7,19,runMix)
      if(i===5)pair([1,14,25],[52+4*stride,24-6*stride,3],runMix)
      if(i===6)pair([10+stride*40,18+stride*22,22],[22-stride*31,22-stride*16,-14],runMix)
      if(i===7)aim(right,47-4*stride,31+6*stride,12,runMix)
      if(i===8)pair([-6+28*stride,28+12*stride,20],[33-21*stride,26-17*stride,5],runMix)
      propAngle+=(i===5?-.23:i===7?.16:0)*stride
    }
    if(air){
      const lift=style.leap
      // Let the heels leave the deck before the knees tuck on the first
      // jump. A double jump retains the airborne silhouette.
      const toeOff=a==='jump'&&f.jumps===1?smooth((t+.019)/.122):1
      const float=1-abs(2*clip(.5+((f.vy||0)/1600))-1)
      hip=mix(hip,61+3*rise-3*fall,.95*toeOff)
      tilt=-clip(abs(f.vx||0)/900)*.08*f.face*Math.sign(f.vx||0)
      lean+=jump*toeOff*(rise*.09-fall*.14)
      for(let j=0;j<2;j++){
        const [x,y]=lift[j]
        const swing=i===4||i===7?9:5
        step(j,x+(j?1:-1)*swing*float,8+(y-8)*(1-.65*fall),j?-.25+.3*fall:-.78+.38*fall,toeOff)
        aim(hand[j],lift[j+2][0],lift[j+2][1]-7*fall,j?5:21,toeOff)
      }
      if(i===7)propAngle=.27
      if(i===5)propAngle=-.31
      if(i===4)roll[1]=.07
      if(a==='fall')B.prepareFootfall(f,game?.stage?.platforms,style,step)
    }
    if(settle){
      ({hip,shift,lean,yaw,nod,propAngle}=B.settlePose(f,{
        hip,shift,lean,yaw,nod,propAngle,left,right,step,pair,style
      }))
    }
    if(tired){
      const w=run?.53:1
      const sag=[.85,1.2,.74,.98,.87,.66,1.18,.8,.76][i]*w
      hip-=sag*(6+1.8*breath)
      lean-=sag*(.17+.045*breath)
      nod+=.074*sag
      tilt-=.032*sag
      if(!air&&!run){
        const rest=[
          [[-3,14,21],[27,12,12]],[[-12,-1,17],[31,18,12]],
          [[5,22,24],[33,6,6]],[[-12,-2,14],[37,9,8]],
          [[-16,6,22],[19,21,17]],[[-4,12,26],[41,8,3]],
          [[-17,5,18],[23,17,22]],[[4,20,23],[33,12,9]],[[7,24,23],[34,9,10]]
        ][i]
        pair(...rest,.85)
        propAngle+=i===7?-.78:i===5?-.56:0
      }
    }
    if(dodge){
      const [dip,angle,spin]=style.slip
      hip+=dip*dodge
      shift+=dodge*(i===2||i===7?7:13)
      lean=mix(lean,angle,dodge)
      yaw+=spin*dodge
      tilt+=dodge*(i===6?.16:-.09)
      const spread=[8,10,17,4,13,4,15,8,15][i]
      step(0,-style.width-spread,7.6,0,dodge)
      step(1,style.width+spread+6,7.6,0,dodge)
      const slip=[
        [[11,16,24],[36,17,8]],[[-8,29,21],[44,26,8]],
        [[-34,13,17],[42,16,9]],[[-24,31,21],[49,12,7]],
        [[-31,19,15],[35,5,12]],[[5,15,20],[36,19,7]],
        [[-18,6,17],[43,1,7]],[[-30,35,18],[32,23,5]],[[2,31,24],[51,8,4]]
      ][i]
      pair(...slip,dodge)
      propAngle+=dodge*(i===5?-1.05:i===7?-.52:.33)
    }
    if(attack){
      const pose=combos[i][(f.combo||1)-1]
      const phase=clip((t-.031)/(heavy?.193:.136))
      const sweep=pose.sweep*strike*(.48-phase)*2
      const vertical=air?-(f.angle||0):0
      const [sink,coil,heel,travel,rollOut]=accents[i]
      const follow=heavy?arc(t,.155,.222,.241,.374):arc(t,.116,.156,.181,.251)
      const check=heavy?arc(t,.25,.348,.362,.449):arc(t,.168,.221,.232,.279)
      const sense=pose.rear?1:-1
      shift+=pose.x*strike-wind*(heavy?8:4)
      hip+=-pose.dip*strike-wind*(heavy?8:4)
      lean=mix(lean,pose.lean+.1*vertical,strike)+wind*.11
      yaw=mix(yaw,pose.yaw,strike)-wind*(pose.rear?.37:-.23)
      nod+=.028*strike-.12*vertical*strike
      turn=.105*strike
      const active=pose.rear?left:right
      active.x-=wind*10
      active.y+=wind*pose.sweep*.47
      pair(pose.l,pose.r,strike)
      if(pose.kick){
        const [x,y,angle]=pose.kick
        step(1,x-3*abs(vertical),max(-5,y+vertical*35+sweep),angle+.35*vertical,strike)
        step(0,-style.width+10,7.6+(pose.hop||0),pose.hop?-.84:0,strike)
      }else{
        active.y+=sweep+vertical*29*strike
        if(pose.hop){
          step(0,-20,8+pose.hop,-.8,strike)
          step(1,34,42,-.21,strike)
        }else if(!air){
          step(0,-style.width+7,7.6,0,strike)
          step(1,style.width+16,7.6,0,strike)
        }
      }
      if(pose.angle!=null)propAngle=mix(propAngle,pose.angle+.037*sweep,strike)
      if(pose.camera)cameraAim=pose.camera
      // Send the weight through the hit before retracting the striking limb.
      // The counter-arm brakes the rotation; the heel settles on recovery.
      yaw+=sense*(coil*follow-.42*coil*check)
      lean+=coil*(.52*wind-.45*follow+.43*check)
      shift+=travel*(follow-.35*check)
      hip-=sink*(.55*wind+.69*check)
      const brace=pose.rear?right:left
      brace.x-=travel*1.4*follow
      brace.y+=sink*(wind+check)
      propAngle+=rollOut*(wind-.68*follow+.22*check)
      if(pose.kick){
        // Fold the knee back down before planting. The heel no longer
        // retraces the same straight line used on the way up.
        const chamber=arc(t,.001,.038,.046,heavy?.107:.078)
        const fold=heavy?arc(t,.194,.281,.306,.41):arc(t,.119,.179,.194,.258)
        foot[1].x-=11*chamber+12*fold
        foot[1].y+=16*chamber+(pose.hop?4:13)*fold
        roll[1]-=.34*chamber+.49*fold
      }else if(!air&&!pose.hop){
        const push=arc(t,.03,.087,heavy?.18:.111,heavy?.347:.226)
        roll[0]-=heel*push
        foot[0].y+=heel*push*11.2
        foot[1].y+=4*(wind+check)
      }
      if(i===8){
        if(f.combo===1){
          const circle=sin(PI*clip(t/.268))
          left.x+=12*circle;left.y+=10*circle*cos(PI*phase)
          right.y-=7*wind
        }
        if(heavy){
          const pivot=arc(t,.028,.088,.115,.305)
          yaw+=pivot*.64
          turn+=.08*pivot
          if(!air)step(0,-6,8.5,.08,pivot)
        }
      }
    }
    if(casting){
      const force=pulse*(ult&&phase===2?1.13:1)
      const energy=cast*(ult?1:.72)
      hip-=ready*(ult?8:5)
      shift+=4*cast-5*ready
      lean+=.13*ready
      yaw-=.19*ready
      if(!air){
        step(0,-style.width-4,7.6,0,cast)
        step(1,style.width+10,7.6,0,cast)
      }
      if(i===0){
        // Brace the viewfinder and let each shutter impulse push the
        // shoulders back. Both hands are constrained to the camera below.
        shift+=5*cast-6*force
        lean+=-.22*cast+.13*force
        hip-=7*cast+2*force
        yaw=mix(yaw,.74,cast)
        nod+=.06*cast
        cameraAim=[34-6*force,26+3*force,.93+.12*force]
      }else if(i===1){
        const dive=air&&t>.115?smooth((t-.115)/.062):0
        const drive=max(impact,dive)
        shift+=9*drive
        hip-=22*impact
        lean=mix(lean,.09-.83*drive,cast)
        yaw=mix(yaw,.82,cast)
        pair([-29,58,12],[36,76,4],cast)
        pair([-39,42,17],[53,-23,4],drive)
        step(1,42,7.6,0,impact)
        tilt+=.13*drive
      }else if(i===2){
        const rush=ult?pulse:arc(t,0,.051,.238,.391)
        lean+=-.45*rush+.12*energy
        yaw=mix(yaw,.29,cast)
        hip-=ult?3*force:12*rush
        shift+=11*rush
        pair([-22,23,19],[38,18,11],cast)
        pair([-31,33,13],[73,ult?49:25,7],rush)
        propAngle=mix(propAngle,ult?-.23:-1.09,rush)
        propScale+=cast*.38+force*(ult?.54:.24)
        if(!ult)step(0,-43,13,-.4,rush)
      }else if(i===3){
        hip-=8*cast
        shift+=4*force
        lean-=.17*force
        pair([15,23,24],[27,30,22],cast)
        pair([-42,34+phase*7,12],[61,42+phase*4,7],pulse)
        propAngle+=-.21*cast-.29*force
        propScale+=.12*force
      }else if(i===4){
        const launch=force
        yaw=mix(yaw,.27+1.24*launch,cast)
        shift+=11*launch
        lean+=.13*cast-.44*launch
        hip-=6*launch
        pair([-32,53,18],[47,24,3],cast)
        pair([68,ult?42:25+4*phase,16],[21,12,-9],pulse)
        left.y-=22*sin(PI*pulse)
        propScale+=.21*ready+.12*launch
      }else if(i===5){
        const dive=air?smooth((t-.19)/.078):0
        const drive=max(impact,dive)
        shift+=11*drive
        hip-=15*impact
        lean=mix(lean,.07-.63*drive,cast)
        yaw=mix(yaw,.38,cast)
        pair([-8,16,26],[43,67,8],cast)
        pair([-9,20,22],[62,-16,3],drive)
        propAngle=mix(propAngle,.17-2.06*drive,cast)
        propScale+=.21*cast+.18*drive
        if(air)step(1,37,37,-.17,cast)
      }else if(i===6){
        if(ult){
          const rear=phase===1
          yaw=mix(yaw,rear?1.52:.24,pulse)
          shift+=14*force
          lean-=.21*force
          aim(rear?left:right,76,phase===2?55:29,rear?18:5,pulse)
          aim(rear?right:left,rear?28:-11,34,rear?0:23,pulse)
          hip+=phase===2?7*force:-4*force
        }else{
          const dash=arc(t,0,.055,.111,.255)
          const upper=arc(t,.068,.159,.242,.49)
          shift+=10*dash+7*upper
          hip-=16*dash-4*upper
          lean+=-.38*dash+.23*upper
          yaw=mix(yaw,.22,cast)
          pair([-24,27,19],[54,7,11],dash)
          pair([-23,14,15],[67,74,12],upper)
          step(1,47,38,-.56,upper)
        }
      }else if(i===8){
        if(ult){
          // Wipe inwards on each intake, then cast an increasingly wide
          // wave on the actual three damage pulses.
          for(const at of times)wipe=max(wipe,arc(t,at-.269,at-.163,at-.107,at-.012))
          const rollIn=arc(t,.282,.398,.451,.607)
          const finish=arc(t,.671,.83,.917,1.09)
          const release=arc(t,1.027,1.133,1.149,1.326)
          lean=mix(lean,.093*pulse-.091*wipe-.077*release,cast)
          yaw=mix(yaw,.098+.15*rollIn-.14*finish,cast)
          hip+=4*force-1.5*wipe-4*finish-6*release
          shift+=3*rollIn-3*finish
          nod+=.135*wipe-.085*pulse
          pair([0,33,24],[18,35,22],cast)
          pair([-37,16,22],[46,16,17],release)
          pair([-55-3*phase,28+12*phase,13],[62+3*phase,29+12*phase,10],pulse)
          if(!air){
            step(0,-33,7.6,0,cast)
            step(1,34,7.6,0,cast)
          }
        }else{
          const second=phase===1
          const load=arc(t,0,.074,.092,.18)
          const circle=arc(t,.198,.286,.307,.408)
          const settle=arc(t,.433,.519,.537,.684)
          const plant=arc(t,.05,.18,.46,.657)
          yaw=mix(yaw,second?1.31:.22,pulse)
          yaw+=.28*load+.37*circle+.29*settle
          shift+=(second?10:4)*force-3.2*load+3.6*settle
          hip-=6*force+3.5*load+4*settle
          lean-=(second?.13:.06)*force+.08*settle
          pair([2,25,25],[26,29,17],cast)
          pair([-15,12,26],[33,38,14],load)
          pair([18,10,27],[38,41,13],circle)
          pair([26,17,28],[41,20,9],settle)
          pair(second?[70,35,15]:[-18,26,23],second?[43,24,-2]:[75,34,6],pulse)
          if(!air){
            step(1,43,7.6,0,plant)
            foot[1].y+=4.2*load
            roll[0]-=.19*circle
            foot[0].y+=2.15*circle
          }
        }
      }else{
        lean+=-.09*cast+.26*force
        hip+=3*force
        tilt-=.07*force
        yaw+=.29*force
        pair([2,24,23],[37,36,13],cast)
        aim(left,-49,phase===1?34:67,12,pulse)
        propAngle=mix(propAngle,.83,cast)
        shift+=4*cast
      }
    }
    if(hurt){
      const blow=clip(abs(f.vx||0)/565)
      const dir=Math.sign((f.vx||0)*f.face)||-1
      const collapse=f.grounded?arc(t,.085,.22,.31,.54)*recoil:0
      const force=(.64+.36*blow)*recoil
      tilt-=dir*(.12*blow+.47*collapse)*force
      lean-=dir*force*[.26,.33,.27,.22,.36,.24,.31,.29,.27][i]
      hip-=force*(air?3:11)
      turn+=dir*(i%2?.16:-.12)*force
      nod-=.17*force
      shift+=5*dir*force
      hop+=12*collapse
      const knocked=[
        [[-40,20,21],[34,54,9]],[[-41,50,17],[31,45,11]],
        [[-34,58,14],[28,28,19]],[[-32,39,12],[33,64,4]],
        [[-42,49,13],[34,27,7]],[[-27,20,21],[35,50,5]],
        [[-45,56,17],[32,47,4]],[[-36,62,14],[28,29,8]],[[-43,36,16],[23,55,9]]
      ][i]
      pair(...knocked,force)
      if(air){
        step(0,-24-dir*17,12+13*force,-.66,force)
        step(1,23-dir*14,18+8*blow,-.28,force)
        if(f.thrownTime>0){
          // Complete the rotation within the guaranteed throw stun.
          const spin=smooth(t/.35)*tau
          twist=-dir*spin
          }else{
            // Let the body follow the launch vector. A rising hit trails
            // the hands down, a sweep snaps the feet forward, a spike folds.
            const upper=clip((-f.vy-abs(f.vx)*1.15-130)/420)*force
            const sideways=clip((abs(f.vx)+f.vy*.75-155)/380)*force
            const spike=clip((f.vy-370)/400)*force
            lean+=dir*(.27*spike-.09*upper)
            nod+=.29*spike-.08*upper
            yaw+=dir*(.28*sideways-.15*upper)
            tilt-=.16*dir*sideways
            step(0,-27,8,-1.05,upper)
            step(1,28,16,-.92,upper)
            step(1,39,42,-.59,sideways)
            pair([-44,5,19],[36,12,22],upper)
            pair([-29,36,18],[39,44,23],spike)
        }
      }
      propAngle+=.3*force
    }
    if(a==='pickup'){
      const scoop=arc(t,0,.056,.085,.21)
      hip-=27*scoop
      shift+=9*scoop
      lean-=.61*scoop
      nod+=.14*scoop
      aim(left,-19,28,22,scoop)
      aim(right,43,92-hip,9)
      aim(right,38,13-hip,12,scoop)
      step(1,38,7.6,0,scoop)
    }else if(a==='toss'){
      const load=arc(t,0,.041,.05,.104)
      const release=arc(t,.046,.103,.106,.145)
      const launch=arc(t,.105,.144,.175,.337)
      const after=arc(t,.145,.2,.23,.337)
      hip-=6*load+7*after
      shift+=15*launch-6*load
      lean+=.19*load-.28*launch
      yaw+=.35*load-.26*launch
      aim(right,43,92-hip,8,1-smooth(t/.139))
      const windup=releases[i].wind
      aim(right,windup[0],windup[1],14,load)
      // The item icon is six units ahead of the palm and ten above it.
      // Its centre meets the engine's launch point at (42,97).
      aim(right,36/SCALE,87/SCALE-hip,8,release)
      aim(right,79,44-(f.angle||0)*26-21*after,6,launch)
      aim(left,-30,12,20,launch)
      step(1,46,7.6,0,launch)
    }else if(a==='grab'){
      const grab=arc(t,.01,.084,.117,.294)
      hip-=13*grab
      shift+=15*grab
      lean-=.35*grab
      yaw+=.3*grab
      pair([57,23,17],[70,35,-4],grab)
      step(1,41,7.6,0,grab)
    }else if(a==='carry'||a==='throw'){
      const release=a==='throw'?arc(t,.027,.121,.166,.418):0
      const lift=a==='throw'?1:smooth(t/.23)
      const hold=a==='throw'?1-smooth(t/.149):1
      const shuffle=a==='carry'?clip(abs(f.vx||0)/130):0
      hip-=hold*(14-16*lift+2*sin(t*13))+release*7
      shift-=hold*(7-6*lift)-release*15
      lean+=hold*(.15+.03*lift)-release*.43
      yaw-=.31*hold
      const target=game?.fighters?.[f.carry]
      const x=target?(target.x-f.x)*f.face/SCALE:53-37*lift
      const y=target?(f.y-target.y)/SCALE:16+104*lift
      const support=min(91,max(15,y+43-15*lift-hip))
      pair([x-18-20*lift,support,9],[x+8+16*lift,support+3,-3],hold)
      pair([58,40-29*(f.angle||0),19],[75,42-29*(f.angle||0),2],release)
      for(let j=0;j<2;j++){
        const s=j?1:-1
        step(j,s*(27+13*release)+shuffle*s*15*sin(t*14),7.6+shuffle*max(0,s*cos(t*14))*13,0,clip(hold+release*.75))
      }
    }else if(a==='caught'){
      const flail=sin(t*16+i)
      const carrier=game?.fighters?.[f.caughtBy]
      const load=smooth(t/.23)
      const shove=carrier?.action==='throw'?smooth(carrier.actionTime/.12):0
      hip=52-9*load
      lean=.18+.07*flail
      twist=.07+1.19*load-.39*shove
      step(0,-18+31*load,9-16*load+4*flail,-.86)
      step(1,29+15*load,18-7*flail,-.51)
      pair([-31,57+10*flail,19],[39,42-12*flail,2],1)
    }else if(a==='escape'){
      const free=arc(t,0,.055,.106,.23)
      lean+=.28*free
      tilt+=.15*free
      hip+=5*free
      pair([-42,63,17],[46,42,8],free)
      step(0,-35,22,-.85,free)
      step(1,41,35,-.36,free)
    }else if(holding&&!power&&!stomp){
      // Standard grip gives the item renderer a stable point at (48,103).
      aim(right,(48+14*runMix)/SCALE,(103-13*runMix)/SCALE-hip+1.1*breath,14,1-strike)
    }
    let wrist=0,elbow=0
    let forcePose=0,braceCamera=0
    if(power){
      const form=powerForms[i],up=f.angle===-1
      const q=clip(f.charge||0),raw=winding?0:t
      // Keep a visible wind-up on a one-frame tap. The foot starts first,
      // followed by the pelvis, chest and finally the hand on frame six.
      const anticipation=smooth(((winding?t:q*.65)+raw)/.073)
      const coil=anticipation*(1-smooth(raw/.1))*(.74+.26*q)
      const plant=arc(raw,0,.068,.196,.432)
      const drive=arc(raw,.009,.086,.155,.408)
      const snap=arc(raw,.026,.102,.17,.384)
      const brake=arc(raw,.155,.248,.275,.468)
      const [x,dip,angle,y]=form.load,[dx,dd,ddLean,ddYaw]=form.drive
      const lift=up?1:0
      forcePose=snap
      shift+=x*coil+(dx-5*lift)*drive+3*brake
      hip-=(dip+5*lift)*coil+(up?-3:dd)*drive+6*brake
      lean=mix(mix(lean,angle-.11*lift,coil),up?(form.kick?.34:.04):ddLean,snap)
      lean+=.074*coil*q-.102*brake
      yaw=mix(mix(yaw,y,coil),ddYaw,drive)+(form.rear?.25:-.18)*brake
      nod+=.075*coil-.13*lift*snap+.066*brake
      turn+=.12*drive
      pair(...form.guard,coil)
      const active=form.rear?left:right
      if(!form.kick)active.y-=(i===5?48:11)*lift*coil
      pair(...form.end,snap)
      if(!air){
        step(0,-style.width-5,7.6,0,coil)
        step(1,style.width+9,7.6,0,coil)
        step(0,-style.width+12,7.6+(form.kick?0:6+5*lift),form.kick?0:-.44,plant)
        step(1,style.width+17,7.6,0,plant)
      }
      if(form.kick){
        const [x,y,r]=form.kick
        step(1,24,37,-.69,coil)
        step(1,x-23*lift,y+(126-y)*lift,r+lift*.86,snap)
        foot[1].y+=brake*18
        foot[1].x-=brake*16
        roll[1]-=.45*brake
      }else{
        if(up){
          active.x=mix(active.x,48,snap)
          active.y=mix(active.y,83,snap)
          if(i===8||i===3)aim(left,35,54,22,snap)
        }
        active.y+=brake*(up?9:i===5?-23:-9)
        wrist=snap*(up?.22:.58)
      }
      if(i===0){
        cameraAim=[13-7*coil+snap*(up?27:46),14+snap*(up?42:11),.86+.45*snap]
        braceCamera=anticipation*(1-smooth((raw-.17)/.21))
      }
      if(i===5)propAngle+=coil*(up?-1.72:.52)-snap*(up?.49:1.57)-.48*brake
      if(i===3)propAngle-=snap*(up?.16:1.23)
      if(i===8){left.y+=9*coil*sin(2.6*q);right.y-=6*coil*sin(2.6*q)}
      propScale+=(.11+.14*q)*snap
    }else if(stomp){
      const form=powerForms[i],land=!!f.pulse
      const tuck=land?0:arc(t,0,.062,.092,.166)
      const plunge=land?1-smooth(t/.115):smooth((t-.083)/.075)
      const sink=land?arc(t,-.041,.059,.093,.307):0
      const brace=land?1-smooth(t/.276):smooth(t/.086)
      const double=i===1||i===5||i===8
      hip+=5*plunge-14*tuck-(12+.21*form.base)*sink
      lean+=.09*plunge-.17*tuck-(form.kick?.17:.36)*sink
      yaw+=brace*(form.rear?.4:-.14)
      nod+=.14*brace
      pair(...form.dive,brace)
      pair(...form.guard,sink)
      if(i===5)propAngle-=sink*1.82
      if(i===0)cameraAim=[28,18+12*plunge,.93]
      if(!land){
        step(0,-9,40,-.91,tuck)
        step(1,29,38,-.6,tuck)
        step(0,-form.base*.56,double?8:26,-.44,plunge)
        step(1,form.base*.69,7.6,0,plunge)
      }else{
        step(0,-form.base,7.6,0,brace)
        step(1,form.base+6,7.6,0,brace)
      }
      forcePose=brace
    }
    if(a==='toss'||a==='throw'){
      const big=a==='throw',r=releases[i]
      const start=big?.12:.105,end=big?.42:.34
      const beat=start+(big?.087:.056)+r.delay
      // Hips lead shoulders, then the wrist snaps and the trailing foot
      // catches up. Nothing here moves the palm before the release frame.
      const drive=arc(t,start,beat-.022,beat+.012,end-.04)
      const shoulders=arc(t,start+.005,beat-.006,beat+.026,end-.019)
      const reach=arc(t,start+.009,beat+.006,beat+.039,end-.006)
      const brake=arc(t,beat-.008,beat+.055,end-.061,end)
      const weight=big?1.15:.88,angle=f.angle||0
      const [back,front]=big?r.fling:r.toss
      hip=mix(hip,style.hip-r.hip*weight,drive)-brake*(big?4:2)
      shift=mix(shift,r.shift*weight,drive)+brake*2
      lean=mix(lean,r.lean*weight-.13*angle,shoulders)
      yaw=mix(yaw,r.yaw+(big?.16:0),shoulders)
      turn+=.14*shoulders-.1*brake
      nod+=.08*shoulders+.12*angle*reach
      pair(back,front,reach)
      right.y+=reach*(-23*angle-10*brake)
      if(big)left.y+=reach*(-21*angle-7*brake)
      wrist=(.66-.19*r.yaw)*reach
      if(!air){
        const footfall=arc(t,start,beat-.012,beat+.046,end-.012)
        const trail=arc(t,start+.016,beat+.016,beat+.035,end-.031)
        step(1,r.plant,7.6,0,footfall)
        step(0,-style.width+4+r.step,7.6+r.heel*weight,-.038*r.heel,trail)
        foot[0].x+=brake*min(10,r.step*.56)
        roll[1]+=.055*brake
      }
    }
    if(!air&&!hurt&&a!=='caught'){
      lean+=.3*tilt
      turn+=.45*tilt
      tilt=0
    }
    if(f.show){
      ({hip,shift,lean,yaw,nod,turn,hop,propAngle,propScale,cameraAim,wrist,forcePose}=B.showPose(f,now,{pair,step}))
    }else if(counter){
      ({hip,shift,lean,yaw,nod,turn,propAngle,cameraAim,wrist,forcePose,elbow}=B.counterPose(f,{
        hip,shift,lean,yaw,nod,turn,propAngle,cameraAim,wrist,forcePose,elbow,pair,step,left,right
      }))
    }else if(f.branch){
      ({hip,shift,lean,yaw,nod,turn,propAngle,propScale,cameraAim,wrist,forcePose}=B.chainPose(f,{
        hip,shift,lean,yaw,nod,turn,propAngle,propScale,cameraAim,wrist,forcePose,pair,step,left,right
      }))
    }
    const pivot=f.thrownTime>0?82:hip
    root.position.set(pivot*sin(twist),pivot*(1-cos(twist))+hop,0)
    root.rotation.z=tilt+twist
    chest.position.set(shift,hip,0)
    chest.rotation.set(.025,yaw,lean,'ZXY')
    const local=(x,y,z)=>V(x,y,z).applyQuaternion(chest.quaternion).add(chest.position)
    const headRoll=.52*lean+.031*breath+.045*sway*(i===7?1:.34)
    head.rotation.set(.025+nod-(mood==='-awake'?.055:0),(photo?.055:.48)+.064*sin(now*2)+turn,headRoll,'ZXY')
    const expressionMap=photo&&mood&&texture(B.images[f.char.id+'-head'+mood])
    const marks=rig.marks?.[expressionMap?mood:'']
    const rotatePoint=p=>p.clone().multiply(head.scale).applyQuaternion(head.quaternion)
    if(marks){
      // The printed face is off-centre within its silhouette. Rotate the
      // jaw socket with the head, then place it on the collar's centreline.
      // Keep the cheek in front of the collar, even when the torso twists.
      const socket=rotatePoint(marks.socket)
      head.position.copy(local(0,48.1,.78))
      head.position.x-=socket.x
      head.position.y-=socket.y
      head.position.z+=4.6
    }else{
      const neck=photo?(i===2||i===7?21:22.4):18.7
      head.position.copy(local(.2,46,1.4))
      head.position.x+=1.8-neck*sin(headRoll)
      head.position.y+=neck*cos(headRoll)
      head.position.z+=photo?4.6:1.2
    }
    if(i===8){
      const eyes=(marks?.eyes||[V(-10,-2,21),V(10,-2,21)]).map(p=>rotatePoint(p).add(head.position))
      if(wipe){
        const beat=times.find(at=>t<at)
        const sweep=beat===undefined?0:smooth((t-beat+.179)/.095)
        for(let j=0;j<2;j++){
          const eye=eyes[j],s=j?1:-1
          aim(hand[j],eye.x+s*(2.9+2.6*sweep),eye.y-hip-10.4,eye.z+6,wipe)
        }
      }
      for(const point of eyes)point.applyQuaternion(root.quaternion).add(root.position).multiplyScalar(SCALE)
      eyePositions.set(f,{points:eyes,wipe,action:a,t})
      m.drape({shift,hip,lean,yaw,stride,dodge,strike:strike+forcePose,pulse,air,kick:attack&&f.combo!==1?strike:0,roll:tilt},now)
    }
    if(photo){
      rig.material.map=expressionMap||rig.normal
      rig.locks.rotation.z=-.24*headRoll+.093*stride+.12*dodge+.075*rise
      rig.locks.rotation.x=.045*sin(5*now)+.08*abs(stride)+.14*fall
    }else expression(rig,mood,attack||casting||i===4||i===6,now)
    if(rig.pony)rig.pony.rotation.x=.18*sin(6*now)+.55*abs(stride)+.55*cast
    if(i===6){
      camera.position.set(0,26,17)
      camera.rotation.set(-.04,-.17,0)
    }else if(i===0){
      const grip=f.show&&cameraAim?1:power?braceCamera:stomp||f.branch||counter?forcePose:casting?cast:cameraAim?strike:0
      const rest=V(0,busy?11:tired?13:16+1.5*breath+1.8*abs(stride),19)
      if(cameraAim&&!busy){
        const p=V(cameraAim[0],hip+cameraAim[1],24).sub(chest.position).applyQuaternion(chest.quaternion.clone().invert())
        rest.lerp(p,grip)
      }
      camera.position.copy(rest)
      camera.rotation.set(-.06,.15+grip*(cameraAim?cameraAim[2]-yaw-.15:0),.05*breath+(power&&f.angle===-1?.85*forcePose:0))
      if(!busy&&!hurt){
        for(let j=0;j<2;j++){
          const p=V(j?15:-15,0,4).applyQuaternion(camera.quaternion).add(rest)
          const gripPoint=local(p.x,p.y,p.z)
          gripPoint.y-=hip
          hand[j].lerp(gripPoint,1-(j&&attack&&!cameraAim?strike:0))
        }
      }
    }
    camera.visible=i===6||i===0&&!busy
    for(let j=0;j<2;j++){
      const s=j?1:-1,front=j===1
      const leg=legs[j]
      leg.end.rotation.set(0,front?1.14:.32,roll[j],'ZXY')
      const knee=(i===6||i===8)&&front&&attack&&f.combo===2?strike:0
      solve(leg,V(shift+s*9,hip,-s*5),foot[j],knee)
      const arm=arms[j],goal=hand[j],shoulder=local(s*16,35,0)
      goal.y+=hip
      // Protract the shoulder before extending the elbow. Limit excessive
      // reaches in diagonal strikes, keeping the bend plane stable.
      const delta=goal.clone().sub(shoulder)
      const distance=delta.length()
      if(distance>50){
        const stretch=min(7,(distance-50)*.48)
        shoulder.addScaledVector(delta,stretch/distance)
        if(distance>61+stretch)goal.copy(shoulder).addScaledVector(delta,(61+stretch)/distance)
      }
      const follow=front?wrist:a==='throw'?wrist*.8:0
      arm.end.rotation.set(-.16-.47*follow,.38+.52*follow,s*(.21+.5*strike)-follow,'ZXY')
      if(i===8){
        const curl=busy||hurt?1:run?.85:tired?.44:.06
        arm.fingers.rotation.x=curl*1.45
        arm.tips.rotation.x=curl*1.54
        const palm=front?-.16:mix(-.81,-.09,a==='special'&&phase===1?pulse:0)
        const fan=ult?pulse*-.74*s:counter?forcePose*-.56*s:power||f.branch?forcePose*(f.angle===-1||f.branch?.id==='rise'?.6:-.49):0
        arm.end.rotation.set(-.17+wipe*.32,-s*.38,
          mix(palm+fan+.17*breath-.39*strike,s*.31,wipe),'ZXY')
      }
      solve(arm,shoulder,goal,0,front?elbow:0)
      if(front){
        const p=goal.clone().applyQuaternion(root.quaternion).add(root.position)
        hands.set(f,{x:p.x*SCALE,y:p.y*SCALE,action:a,t})
      }
      if(book&&!front){
        book.visible=!busy&&!hurt
        book.position.copy(goal).add(V(3.4,9,-5))
        book.rotation.set(-.09,.18,-.15+strike*.26)
      }
      if(front===(i!==4)){
        prop.position.copy(goal)
        prop.rotation.z=propAngle
        prop.scale.setScalar(propScale)
        if(i===4){
          prop.position.y+=7.4+(f.show?forcePose*25:a==='idle'&&!tired?11*max(0,cos(now*3))**5:0)
          prop.position.z-=2.3
        }
        if(i===2||i===3){
          const offset=i===2?9:7
          prop.position.y+=offset*cos(propAngle)
          prop.position.x-=offset*sin(propAngle)
        }
        prop.visible=!busy&&[2,3,4,5,7].includes(i)
      }
    }
    if(counter||attack||f.branch||a==='heavy'){
      // The hand carrying a prop isn't necessarily the striking hand. Use
      // the leading limb, with an explicit high heel and folded elbow.
      let point=arms[1].end.position
      for(const p of [arms[0].end.position,legs[0].end.position,legs[1].end.position])
        if(p.x>point.x&&p.y>29)point=p
      if(counter&&i===6)point=arms[1].lower.position
      if(counter&&i===2)point=legs[1].end.position
      const tip=point.clone().applyQuaternion(root.quaternion).add(root.position)
      strikes.set(f,{a,t,x:tip.x*SCALE,y:tip.y*SCALE})
    }
  }
  // A single context and atlas keep the GPU cost independent of the number
  // of active UI panels. Every pose is evaluated at the simulation clock.
  const W=288,H=244,DX=132,DY=212
  let state,unavailable=false
  function create(){
    const canvas=document.createElement('canvas')
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
    if(!gl) return
    const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
    renderer.setSize(W*4,H,false)
    renderer.setPixelRatio(1.5)
    renderer.setClearColor(0,0)
    const camera=new T.OrthographicCamera(0,W*4,DY,DY-H,.1,2000)
    camera.position.z=650
    const scene=new T.Scene()
    scene.add(new T.HemisphereLight(0xfffaff,0xc5b2c9,1.61))
    const sun=new T.DirectionalLight(0xffeddb,2.08)
    sun.position.set(-.45,1,.8);scene.add(sun)
    const edge=new T.DirectionalLight(0xb7e8ff,2.85)
    edge.position.set(1,.6,-.7);scene.add(edge)
    return {canvas,renderer,camera,scene,gl,models:[],preview:false}
  }
  B.renderActors=(game,preview=false)=>{
    if(unavailable || game.fighters.some(f=>f.char.i<4 && !texture(B.images[f.char.id+'-head'])))return
    try{
      if(!state)state=create()
      if(!state){unavailable=true;return}
      const {models,gl,scene,camera,renderer}=state
      if(gl.isContextLost())return
      // A menu uses just one atlas slot. Spend the other three slots' pixel
      // budget on that fighter to keep the enlarged portrait sharp.
      const density=preview?3:game.fighters.length===2?2.25:1.5
      const slots=preview?1:game.fighters.length===2?2:4
      if(state.slots!==slots){
        camera.right=W*slots
        camera.updateProjectionMatrix()
        renderer.setDrawingBufferSize(camera.right,H,density)
        state.slots=slots
      }
      for(const model of models)if(model)model.origin.visible=false
      for(const f of game.fighters){
        if(f.respawn||!f.stocks)continue
        const i=f.char.i
        const normal=texture(B.images[f.char.id+'-head'])
        const skin=i===8&&Number.isInteger(f.char.skin)&&f.char.skin>=0&&f.char.skin<5?f.char.skin:0
        let key=i+skin
        // Pool one rig per look. Only a mirror match needs another instance.
        while(i===8&&models[key]?.origin.visible)key+=5
        const m=models[key] ||=build(scene,i,normal,skin)
        // A legacy asset pack can still use a geometric face. If the
        // portrait finishes loading later, replace only the head.
        if(normal&&!m.rig.photo){
          m.root.remove(m.rig.head)
          m.rig=equipHead(m.root,i,normal)
        }
        m.origin.visible=true
        m.origin.position.set(f.index*W+DX,0,0)
        m.origin.scale.setScalar(SCALE)
        animate(m,f,game.elapsed,game)
      }
      renderer.render(scene,camera)
      B.live3D=true
      return (c,f,alpha=1)=>{
        c.save()
        c.translate(f.x,f.y)
        c.scale(f.face,1)
        c.globalAlpha*=alpha
        c.drawImage(renderer.domElement,density*f.index*W,0,density*W,density*H,-DX,-DY,W,H)
        c.restore()
      }
    }catch(e){
      unavailable=true
      B.live3D=false
      console.warn('3D renderer unavailable. Using pre-rendered poses.',e)
    }
  }
  // The picker samples the same rig, lighting, expressions and action poses as
  // a match. No live fighter or replay inputs are touched by the preview.
  let sample
  B.modelPreview=(canvas,char,pose)=>{
    const f={
      char,index:0,stocks:1,x:0,y:0,face:1,grounded:true,vx:0,vy:0,
      action:'idle',actionTime:.1,damage:0,angle:0,lock:.32,combo:1,pulse:0
    }
    if(pose==='-danger') f.damage=B.dangerAt
    if(pose==='-hit') f.action='hit'
    if(pose==='-awake'){
      f.action='ult'
      f.actionTime=char.finisher.times[0]-(char.kind==='slam'?.135:0)
    }
    if(pose==='-punch' || pose==='-kick'){
      f.action='attack'
      if(pose==='-kick'){f.combo=3;f.actionTime=.135}
    }
    if(pose==='-special'){
      f.action='special'
      f.actionTime=[.15,.22,.16,.18,.25,.37,.16,.36,.18][char.i]
      if(char.i===6){f.grounded=false;f.vy=-420}
    }
    const draw=B.renderActors({fighters:[f],elapsed:.26},true)
    if(!draw) return false
    const c=canvas.getContext('2d')
    // Measure the actual silhouette once for a static picker pose. The live
    // fight never reads back GPU pixels or changes scale between frames.
    if(!sample){
      const plane=document.createElement('canvas')
      plane.width=W;plane.height=H
      sample=plane.getContext('2d',{willReadFrequently:true})
      sample.translate(DX,DY)
    }
    sample.clearRect(-DX,-DY,W,H)
    draw(sample,f)
    const pixels=sample.getImageData(0,0,W,H).data
    let left=W,right=0,top=H,bottom=0
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      if(pixels[(y*W+x)*4+3]<48)continue
      left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y)
    }
    const zoom=min(canvas.height/199,canvas.width*.9/(right-left+1),canvas.height*.92/(bottom-top+1))
    c.clearRect(0,0,canvas.width,canvas.height)
    c.save()
    c.translate(canvas.width*.5-(.5*(left+right)-DX)*zoom,canvas.height*.959-(bottom-DY)*zoom)
    c.scale(zoom,zoom)
    draw(c,f)
    c.restore()
    return true
  }
})()
