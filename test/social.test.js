import test from 'node:test'
import assert from 'node:assert/strict'
import { StudioDogs } from '../src/studio.js'
import { previewSocial,socialPose } from '../src/social.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'

test('social scenes keep both the gaze and feet finite through shared gestures',()=>{
  for(const [action,duration] of Object.entries(pairing.socialDurations)){
    for(const t of [0,duration/2,duration]){
      const states=previewSocial(action,t,{},roster.lineup)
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
