import test from 'node:test'
import assert from 'node:assert/strict'
import { sample,clips } from '../src/clips.js'
import { Companion } from '../src/live.js'
import { makeDog, makeStella } from '../src/body.js'
import { atWorld } from '../src/gait.js'
import { playClip, playPose } from '../src/play.js'
import { birdFlight, point } from '../src/field.js'
import { StudioDogs } from '../src/studio.js'
import pairing from '../desktop/pair.cjs'

test('every scene stays continuous through turns, folded limbs and jumps',()=>{
  const models={stella:makeStella(0),molly:makeDog('molly',0)}
  const match=pairing.formation(555,-62,62)
  const scenes=clips.map(clip=>({...clip,render:t=>sample(clip.id,t)}))
  for(const dog of Object.keys(models))scenes.push({...playClip,dog,render:t=>playPose(dog,match[dog],t)})
  for(const {id,duration,dog='stella',render} of scenes){
    let last
    for(let n=0;n<=duration*60;n++){
      const {pose,root}=render(n/60)
      const {legs,head}=models[dog].poseDog(pose)
      for(const {wrist,foot} of legs){
        assert.ok(foot.y>=2.55,id+' paw sank into the floor at frame '+n)
        assert.ok(wrist.distanceTo(foot)<14,id+' paw stretched away from its leg at frame '+n)
      }
      const points=[head,...legs.flatMap(({knee,foot,wrist})=>[knee,foot,wrist])]
        .map(p=>atWorld(root,p))
      if(last) points.forEach((point,i)=>{
        const delta=point.distanceTo(last[i])
        assert.ok(delta < 11, id+' frame '+n+' joint '+i+' moved '+delta+' cm')
      })
      last=points
    }
  }
})

test('Molly braces on three paws and stays steady through the flush in either direction',()=>{
  for(const side of [-1,1]){
    const start=point(2.6,side)
    const lifted=side>0?0:1
    for(const t of [3.2,5.5,6.9]){
      const {root,pose}=point(t,side)
      assert.ok(pose.legs[lifted].foot.y>14&&pose.legs[lifted].toe< -55)
      for(const [i,leg] of pose.legs.entries()){
        if(i===lifted)continue
        const initial=atWorld(start.root,start.pose.legs[i].foot)
        assert.ok(initial.y<3&&initial.distanceTo(atWorld(root,leg.foot))<.01)
      }
    }
    assert.ok(point(7,side).pose.headPitch>17)
    assert.ok(point(8.8,side).pose.legs[lifted].foot.y<3)
  }
})

test('in a narrow live view Molly has room to point beside Stella before they play',()=>{
  const pack=new StudioDogs('both')
  let pointed=false
  for(let i=0;i<45*30;i++){
    const [stella,molly]=pack.update(1/30,pack.width)
    if(molly.cue?.name!=='bird')continue
    const {x,side,time}=molly.cue
    const bird=x+side*birdFlight(time).x
    assert.ok(Math.abs(bird)+10<=pack.width/2,'quail left the view')
    assert.ok(Math.abs(stella.root.origin.x-molly.root.origin.x)>100,'Molly ran into Stella')
    if(molly.pose.legs.some(g=>g.foot.y>14))pointed=true
  }
  assert.ok(pointed)
  const [a,b]=pack.dogs
  assert.ok(a.played&&a.played===b.played,'the dogs did not finish the same game')
})

test('Stella holds her ground and looks straight at the viewer before the tilt',()=>{
  const first=sample('stare',3.5)
  for(let t=4;t<8.55;t+=.1){
    const {pose,root}=sample('stare',t)
    assert.ok(Math.abs(root.yaw+pose.headYaw-90)<1)
    assert.ok(Math.abs(pose.roll)<1)
    pose.legs.forEach((leg,i)=>assert.ok(leg.foot.distanceTo(first.pose.legs[i].foot)<.01))
  }
  assert.ok(Math.abs(sample('stare',9.2).pose.roll)>10)
})

test('a drag lifts all four paws, swings behind a reversal and lands softly',()=>{
  const dog=new Companion(),model=makeStella(0)
  let previous,x=0
  const advance=(frames,step,held)=>{
    let feet
    for(let n=0;n<frames;n++){
      x+=step
      if(held||dog.held)dog.relocate(x,0,held)
      const {pose,root}=dog.update(1/60,1200)
      const {legs}=model.poseDog(pose)
      feet=legs.map(({foot,wrist},i)=>{
        assert.ok(wrist.distanceTo(foot)<14)
        const relative=atWorld(root,foot).sub(root.origin)
        if(previous)assert.ok(relative.distanceTo(previous[i])<8,'paw jumped at pickup or release')
        return relative
      })
      previous=feet
    }
    return feet
  }
  advance(1,0,false)
  const right=advance(36,5,true)
  const left=advance(24,-5,true)
  left.forEach((p,i)=>{
    assert.ok(p.y>7&&right[i].y>7)
    assert.ok(p.x>right[i].x+5,'legs should trail the change in direction')
  })
  for(const foot of advance(36,0,false))assert.ok(foot.y<3)
})

test('a sleeping companion wakes up, crosses the screen when called, and relaxes when petted',()=>{
  const stella=new Companion()
  function advance(seconds){
    let frame
    for(let i=0;i<seconds*60;i++)frame=stella.update(1/60,680)
    return frame
  }
  const nap=advance(112)
  assert.ok(nap.pose.blink>.95)
  const goal=nap.root.origin.x>0?-245:245
  stella.call(goal)
  const end=advance(8)
  assert.ok(Math.abs(end.root.origin.x-goal)<55)
  stella.pet()
  const pet=advance(.91)
  assert.ok(pet.pose.blink>.9&&pet.pose.earR>15)
})

test('petting interrupts a long walk and keeps the dog close',()=>{
  const dog=new Companion()
  dog.call(860)
  for(let i=0;i<215;i++) dog.update(1/60,1920)
  const before=dog.root.origin.x
  dog.pet()
  let after
  for(let i=0;i<60;i++) after=dog.update(1/60,1920)
  assert.ok(Math.abs(after.root.origin.x-before)<30)
  assert.ok(after.pose.blink>.95)
})

test('the live stare stays put until a scratch, then Stella relaxes and goes home',()=>{
  const dog=new Companion()
  dog.centerDepth=-260
  const advance=seconds=>{
    let frame
    for(let i=0;i<seconds*30;i++)frame=dog.update(1/30,920)
    return frame
  }
  dog.act('stare')
  advance(12)
  dog.watch(404,25)
  const gaze=advance(90)
  assert.equal(gaze.root.origin.z,-260)
  assert.equal(gaze.root.origin.x,0)
  assert.ok(Math.abs(gaze.root.yaw+gaze.pose.headYaw-90)<1)
  dog.stroke('right',.8)
  const ear=advance(1)
  assert.ok(ear.pose.roll<-14&&ear.pose.blink>.95)
  dog.stroke('chest',.6)
  const chest=advance(1)
  assert.ok(chest.pose.headPitch>ear.pose.headPitch+6)
  dog.release()
  const nudge=advance(1.08)
  assert.ok(nudge.pose.neckLift<chest.pose.neckLift-10)
  assert.equal(advance(12).root.origin.z,0)
})
