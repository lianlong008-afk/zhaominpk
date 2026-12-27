const assert=require('node:assert/strict')
const {test}=require('node:test')
for(const name of ['roster','showposes'])require('../public/up-brawl/'+name+'.js')
const B=globalThis.Brawl
const plays=['select','victory']
const rig={pair(){},step(){}}
function sample(i,show,t){
  return B.showPose({char:B.allFighters[i],show},t,rig)
}

test('all 18 performances are distinct, seekable and independent of match state',()=>{
  const names=new Set(),tracks=new Set()
  for(const show of plays)for(const char of B.allFighters){
    const f={show,char},before=structuredClone(f)
    const pose=B.showPose(f,.66,rig)
    const later=B.showPose(f,5,rig)
    assert.deepEqual(f,before)
    assert.deepEqual(pose,B.showPose(f,.66,rig))
    assert.notDeepEqual(later,B.showPose(f,5.25,rig))
    names.add(B.showName(char.i,show))
    tracks.add(JSON.stringify([pose.left,pose.right,pose.feet]))
  }
  assert.equal(names.size,18)
  assert.equal(tracks.size,18)
})

test('feet stay planted outside steps and jumps, with reachable IK and space for heads',()=>{
  for(const show of plays)for(const char of B.allFighters){
    const f={show,char}
    let prev
    for(let frame=0;frame<=600;frame++){
      const p=B.showPose(f,frame/60,rig)
      for(const v of Object.values(p).flat(2))assert.ok(v===null||Number.isFinite(v))
      assert.ok(p.hip+p.hop<=75&&p.hip>=40)
      assert.ok(p.hop>=0)
      assert.ok(Math.abs(p.turn)<.26&&Math.abs(p.nod)<.26)
      for(let j=0;j<2;j++){
        const [x,y]=p.feet[j],s=j?1:-1
        assert.ok(y>=7.599)
        const length=Math.hypot(x-p.shift-9*s,y-p.hip,5)
        assert.ok(length<=64.5&&length>=22)
        if(prev&&prev.feet[j][1]<7.6001&&y<7.6001)
          assert.ok(Math.abs(prev.feet[j][0]-x)<.01)
        if(!char.i)continue // The Tim rig derives both hands from its camera.
        const [gx,gy,gz]=j?p.right:p.left
        const dx=16*s*Math.cos(p.yaw),dz=-16*s*Math.sin(p.yaw)
        const dy=35*Math.cos(.025)-dz*Math.sin(.025)
        const sx=p.shift+dx*Math.cos(p.lean)-dy*Math.sin(p.lean)
        const sy=dx*Math.sin(p.lean)+dy*Math.cos(p.lean)
        const sz=35*Math.sin(.025)+dz*Math.cos(.025)
        assert.ok(Math.hypot(gx-sx,gy-sy,gz-sz)<57)
      }
      prev=p
    }
  }
})

test('selection and victory beats animate the signature props and gestures',()=>{
  assert.ok(sample(0,'victory',.66).cameraAim[2]<-.8)
  assert.ok(sample(0,'victory',1.23).cameraAim[2]>1)
  assert.ok(sample(1,'select',.35).right[0]>75)
  assert.ok(sample(1,'select',.72).left[0]>60)
  const crown=sample(1,'victory',1.34)
  assert.ok(crown.left[1]>77&&crown.right[1]>77)
  assert.ok(sample(2,'victory',2.02).right[1]>74)
  assert.ok(sample(3,'select',.68).propAngle<-1.4)
  assert.ok(sample(4,'victory',.63).forcePose>.7)
  assert.equal(sample(4,'victory',.9).forcePose,0)
  assert.ok(sample(4,'victory',1.4).forcePose>1.2)
  assert.ok(sample(5,'victory',.83).propAngle<-1.8)
  assert.ok(sample(6,'victory',1).hop>15)
  assert.ok(sample(7,'victory',.84).lean<-.3)
  assert.ok(sample(7,'victory',1.7).left[1]>76)
  for(const skin of B.outfits.keys()){
    let pair
    const feet=[]
    const p=B.showPose({show:'victory',char:B.bossLook(skin)},.95,{
      pair(l,r,w){pair=[l,r,w]},step(j,...args){feet[j]=args}
    })
    assert.deepEqual(pair,[p.left,p.right,1])
    assert.deepEqual(feet,p.feet.map(v=>[...v,1]))
    assert.ok(p.right[0]-p.left[0]<13&&p.nod>.14)
  }
})
