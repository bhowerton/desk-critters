import test from 'node:test'
import assert from 'node:assert/strict'
import { StudioDogs } from '../src/studio.js'
import { previewSocial,socialPose } from '../src/social.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'
import { headFrame } from '../src/body.js'
import { atWorld } from '../src/gait.js'
import { V, rotated } from '../src/math.js'

test('social scenes keep both the gaze and feet finite through shared gestures',()=>{
  for(const [action,duration] of Object.entries(pairing.socialDurations)){
    for(const t of [0,duration/2,duration]){
      const states=previewSocial(action,t,{},roster.ids)
      assert.ok(states.length>=2,action)
      for(const {id,pose,root} of states){
        const points=[root.origin,pose.shoulder,...pose.legs.map(g=>g.foot)]
        const values=[pose.headPitch,pose.headYaw,root.yaw,...points.flatMap(p=>p.toArray())]
        assert.ok(values.every(Number.isFinite),action+' '+id+' at '+t)
      }
    }
  }
})

test('a declined invitation uses one decision and stops for both pets on a scratch',()=>{
  const pack=new StudioDogs(['dutch','blueboy'],27)
  pack.update(0,680)
  const [cat,dog]=pack.dogs
  pack.pair.random=()=>.95
  assert.ok(pack.pair.beginSocial(0,'invite','dutch'))
  assert.equal(dog.match.accepted,false)
  assert.equal(cat.match.accepted,false)
  for(let i=0;i<360&&!pack.pair.session?.started;i++)pack.update(1/30,680)
  assert.ok(pack.pair.session?.started)
  for(let i=0;i<120;i++)pack.update(1/30,680)
  assert.ok(Math.abs(cat.lastFrame.pose.headYaw)>50)
  assert.equal(dog.lastFrame.extra.kind,'ball')
  cat.stroke('back',.8)
  pack.update(1/30,680)
  assert.ok(!pack.pair.session&&!dog.match&&!cat.match)
})

test('a spontaneous group sprint respects individual settings and keeps the two runs apart',()=>{
  const pack=new StudioDogs(['molly','clio'],31)
  const width=960
  for(let i=0;i<76;i++)pack.update(1/30,width)
  const {pair}=pack
  pair.views.clio.behavior.zoomies='off'
  assert.ok(!pair.beginSocial(pack.time,'groupZoom','molly',false))
  pair.views.clio.behavior.zoomies='often'
  assert.ok(pair.beginSocial(pack.time,'groupZoom','molly',false))
  const order=pack.dogs.sort((a,b)=>a.match.x-b.match.x)
  let ran=false
  for(let i=0;i<=252;i++){
    const [left,right]=order.map(p=>socialPose(p.id,p.match,i/30).root.origin.x)
    assert.ok(left>-width/2&&right<width/2&&right-left>100)
    if(right-left<width*.35)ran=true
  }
  assert.ok(ran)
})

test('Ziggy and a much larger dog can both reach the tug rope',()=>{
  const mouth=(id,{pose,root})=>{
    const {p,q}=headFrame(pose)
    return atWorld(root,p.add(rotated(V(14,-6),q)).multiplyScalar(roster.dogScale(id)))
  }
  for(const peer of ['dutch','stella'])for(const ids of [['ziggy',peer],[peer,'ziggy']]){
    const views=Object.fromEntries(ids.map((id,i)=>[id,{x:i?60:-60,width:900,display:1}]))
    const marks=pairing.socialMarks(ids,views,'tugPair',ids[0])
    for(let t=1.5;t<5.5;t+=.25){
      const [a,b]=ids.map(id=>socialPose(id,marks[id],t))
      const rope=a.extra.position,left=mouth(ids[0],a),right=mouth(ids[1],b)
      assert.ok(left.x<rope.x&&right.x>rope.x,'the rope should hang between them')
      for(const jaw of [left,right]){
        assert.ok(Math.abs(jaw.x-rope.x)<21,'the rope is out of reach')
        assert.ok(Math.abs(jaw.y-rope.y)<9,'the rope is at the wrong height')
      }
    }
  }
})
