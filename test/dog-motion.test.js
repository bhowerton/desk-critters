import test from 'node:test'
import assert from 'node:assert/strict'
import { dogZoom } from '../src/dog-style.js'
import { atWorld, frame } from '../src/gait.js'
import { Companion } from '../src/live.js'
import { sample } from '../src/clips.js'
import roster from '../desktop/roster.cjs'

test('Dutch trots in diagonal pairs and keeps his paws planted through the stop',()=>{
  const dog=new Companion('dutch',92)
  dog.root=frame(-400,0,9)
  dog.seat=-.4
  dog.wish={x:400,trot:true}
  const down=p=>p.y<=2.601*dog.scale
  const contacts=new Set()
  let last
  for(let i=0;i<700;i++){
    const {pose,root}=dog.update(.01,1200)
    const paws=pose.legs.map(g=>atWorld(root,g.foot.clone().multiplyScalar(dog.scale)))
    if(Math.abs(root.origin.x)<250)contacts.add(paws.map(p=>Number(down(p))).join(''))
    paws.forEach((paw,j)=>{
      if(last&&down(last[j])&&down(paw))assert.ok(paw.distanceTo(last[j])<.03,'paw slid at '+i)
    })
    last=paws
    if(!dog.motion)break
  }
  assert.equal(dog.root.origin.x,400)
  assert.deepEqual(contacts,new Set(['1001','0110','0000']))
})

test('galloping dogs have a flight phase, brace through the pivot and stay in bounds',()=>{
  for(const [id,run,side] of [['stella',0,-1],['lady',104,1],['molly',390,-1],['dutch',200,1],['ziggy',240,-1]]){
    const scale=roster.dogScale(id)
    let last,flight=false
    for(let i=0;i<=660;i++){
      const {root,pose}=dogZoom(i/100,id,run,side)
      const x=side*root.origin.x
      assert.ok(x>=0&&x<=run)
      const paws=pose.legs.map(g=>atWorld(root,g.foot.clone().multiplyScalar(scale)))
      if(i===660)assert.equal(root.origin.length(),0)
      if(paws.every(v=>v.y>3*scale))flight=true
      paws.forEach((paw,j)=>{
        const previous=last?.[j]
        if(previous&&Math.max(previous.y,paw.y)<2.601*scale){
          assert.ok(paw.distanceTo(previous)<.03,id+' paw '+j+' slid at '+i)
        }
      })
      last=paws
    }
    if(run)assert.ok(flight)
  }
})

test('a small dog keeps his paws planted on walks and while he brings the leash',()=>{
  const check=(frames,scale)=>{
    let last
    for(const [i,{pose,root}] of frames.entries()){
      const paws=pose.legs.map(g=>atWorld(root,g.foot.clone().multiplyScalar(scale)))
      paws.forEach((paw,j)=>{
        if(last&&Math.max(last[j].y,paw.y)<=2.601*scale)assert.ok(paw.distanceTo(last[j])<.03,'paw slid at '+i)
      })
      last=paws
    }
  }
  const ziggy=new Companion('ziggy',92)
  ziggy.root=frame(-300,0,9)
  ziggy.seat=-.4
  ziggy.wish={x:300,trot:true}
  const walk=[]
  for(let i=0;i<900&&(!i||ziggy.motion);i++){
    const {pose,root}=ziggy.update(.01,1200)
    walk.push({pose,root:frame(root.origin.x,root.origin.z,root.yaw)})
  }
  assert.equal(ziggy.root.origin.x,300)
  check(walk,ziggy.scale)
  check(Array.from({length:770},(_,i)=>sample('leash',i/100,false,'ziggy')),ziggy.scale)
})
