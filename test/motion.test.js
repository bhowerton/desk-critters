import test from 'node:test'
import assert from 'node:assert/strict'
import { sample,clips } from '../src/clips.js'
import { Companion } from '../src/live.js'
import { makeDog, makeStella } from '../src/body.js'
import { rollFrame } from '../src/belly.js'
import { makeCat } from '../src/cat/model.js'
import { Cat } from '../src/cat/live.js'
import { catClips, catScene, loafClip, loungeClip, passYarn } from '../src/cat/scenes.js'
import { passTime } from '../src/cat/actions.js'
import { catScale } from '../src/cat/pose.js'
import { atWorld, frame } from '../src/gait.js'
import { playClip, playPose } from '../src/play.js'
import { birdFlight, point } from '../src/field.js'
import { StudioDogs } from '../src/studio.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'

test('every scene stays continuous through turns, folded limbs and jumps',()=>{
  const models=Object.fromEntries(roster.ids.map(id=>[id,roster.isCat(id)?makeCat(0,id):makeDog(id,0)]))
  const match=pairing.formation(555,-62,62)
  const scenes=clips.map(clip=>({...clip,render:t=>sample(clip.id,t)}))
  scenes.push({dog:'lady',id:'Lady resting on her paws',duration:10.8,render:t=>sample('nap',t,false,'lady')})
  scenes.push({dog:'ziggy',id:'Ziggy curling up',duration:10.8,render:t=>sample('nap',t,false,'ziggy')})
  for(const dog of ['stella','molly'])scenes.push({...playClip,dog,render:t=>playPose(dog,match[dog],t)})
  for(const clip of catClips)scenes.push({...clip,dog:'clementine',render:t=>catScene(clip.id,t)})
  const wash=catClips.find(clip=>clip.id==='groom')
  for(const [dog,clip] of [['clio',loafClip],['blueboy',loungeClip],['blueboy',wash]]){
    scenes.push({...clip,dog,render:t=>catScene(clip.id,t,{id:dog})})
  }
  for(const {id,duration,dog='stella',render} of scenes){
    let last
    for(let n=0;n<=duration*60;n++){
      const {pose,root}=render(n/60)
      const {legs,head}=models[dog].pose(pose)
      const {turn,offset}=rollFrame(pose.bellyRoll||0)
      const world=p=>atWorld(root,p.clone().applyQuaternion(turn).add(offset))
      for(const {wrist,foot} of legs){
        assert.ok(world(foot).y>=(roster.isCat(dog)?1.48:2.55),id+' paw sank into the floor at frame '+n)
        assert.ok(wrist.distanceTo(foot)<14,id+' paw stretched away from its leg at frame '+n)
      }
      const points=[head,...legs.flatMap(({knee,foot,wrist})=>[knee,foot,wrist])]
        .map(world)
      if(last) points.forEach((point,i)=>{
        const delta=point.distanceTo(last[i])
        assert.ok(delta < 11, id+' frame '+n+' joint '+i+' moved '+delta+' cm')
      })
      last=points
    }
  }
})

for(const id of ['clementine','blueboy'])test(roster.names[id]+' keeps footing through a reversal, a stop and a front-paws-first landing',()=>{
  const cat=new Cat(id,14)
  const grounded=p=>p.y<1.491*cat.scale
  cat.root=frame(0,0,180)
  cat.wish={x:230,trot:true}
  let previous
  function planted({pose,root}){
    const paws=pose.legs.map(g=>atWorld(root,g.foot.clone().multiplyScalar(cat.scale)))
    paws.forEach((paw,i)=>{
      if(previous&&grounded(paw)&&grounded(previous[i]))assert.ok(paw.distanceTo(previous[i])<.03,'planted paw slid')
    })
    previous=paws
    return paws.map(grounded)
  }
  for(let n=0;n<370;n++){
    if(n===320)cat.pet()
    const state=cat.update(.01,650)
    planted(state)
    for(const [i,g] of state.pose.legs.entries())assert.ok((i%2?-1:1)*g.foot.z>0,'paws crossed')
  }
  previous=null
  const contacts=[]
  for(let n=0;n<620;n++)contacts.push(planted(catScene('pounce',n/100,{id})))
  assert.ok(contacts.some(paws=>paws.every(grounded=>!grounded)))
  assert.ok(contacts.some(([a,b,c,d])=>a&&b&&!c&&!d))
  assert.ok(contacts.at(-1).every(Boolean))
})

test('the yarn rolls continuously into reach of Clio’s smaller paws',()=>{
  const world=(cat,p)=>atWorld(cat.root,p.clone().multiplyScalar(catScale(cat.id)))
  const ball=cat=>world(cat,cat.cue.position)
  const [before]=passYarn(passTime-1/60,0)
  const [after]=passYarn(passTime+1/60,0)
  assert.ok(ball(before).distanceTo(ball(after))<.01,'yarn jumped at the handoff')
  assert.ok(Math.abs(before.cue.spin-after.cue.spin)<.01,'winding changed at the handoff')
  const [owner,,clio]=passYarn(passTime+4.94,0)
  assert.ok(world(clio,clio.pose.legs[0].foot).distanceTo(ball(owner))<6,'Clio missed the ball')
})

test('Clementine can ignore one approach and swat several times on the next while the dog backs away',()=>{
  const cat=new Cat('clementine',7),dog=new Companion('lady',7)
  const pets={clementine:cat,lady:dog}
  const rolls=[.95,.1,.85,.1]
  const pair=new pairing.Pair((id,cmd,data)=>pets[id].receive(cmd,data),()=>rolls.shift()??.1)
  pair.enable(0,Object.keys(pets))
  cat.root=frame(0,0,6)
  dog.root=frame(93,0,176)
  let hits=0,extended=false,first
  for(let i=1;i<=420;i++){
    if(i===25)dog.root=frame(144,0,176)
    if(i===35)dog.root=frame(93,0,176)
    for(const pet of [cat,dog]){
      pet.update(1/60,680)
      if(i%5===0)pair.report(pet.id,pet.report(1,680),i/60)
    }
    if(i<35)assert.ok(!pair.session,'hovering nearby should not keep rolling for a swat')
    const reaches=cat.lastFrame.pose.legs[0].foot.x>26
    if(reaches&&!extended){
      hits++
      first??={at:i,x:dog.root.origin.x}
    }
    extended=reaches
    if(i===first?.at+29)assert.ok(dog.root.origin.x>first.x+10,'dog should retreat during the flurry')
  }
  assert.equal(hits,3)
  assert.ok(dog.root.origin.x>140)
  assert.ok(!pair.session)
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

for(const group of ['both','all'])test(group+' in Studio have room to point and play',()=>{
  const pack=new StudioDogs(group,38)
  let pointed=false,requestedStare=false
  for(let i=0;i<45*30;i++){
    if(group==='all'&&pack.dogs[0].played&&!requestedStare){
      pack.dogs[0].act('stare')
      requestedStare=true
    }
    const states=pack.update(1/30,pack.width)
    const [stella,molly]=['stella','molly'].map(id=>states.find(p=>p.id===id))
    for(const cat of states.filter(p=>roster.isCat(p.id)))for(const dog of states.filter(p=>roster.isDog(p.id))){
      assert.ok(Math.abs(cat.root.origin.x-dog.root.origin.x)>80,'a dog ran into '+cat.id)
    }
    if(molly.cue?.name!=='bird')continue
    const {x,side,time}=molly.cue
    const bird=x+side*birdFlight(time).x
    assert.ok(Math.abs(bird)+10<=pack.width/2,'quail left the view')
    assert.ok(Math.abs(stella.root.origin.x-molly.root.origin.x)>100,'Molly ran into Stella')
    if(molly.pose.legs.some(g=>g.foot.y>14))pointed=true
  }
  assert.ok(pointed)
  const [stella]=pack.dogs
  assert.ok(stella.played&&pack.dogs.filter(d=>roster.isDog(d.id)).every(d=>d.played===stella.played),
    'the dogs did not finish the same game')
  if(group==='all')assert.ok(stella.staring,'Stella should settle beside Clementine')
})

test('after a shared game the dogs head off on their own schedules',()=>{
  const pack=new StudioDogs('dogs',38)
  const width=900
  // Isolate ordinary walks from Molly's separate bird routine.
  pack.dogs.find(d=>d.molly).nextPoint=Infinity
  pack.update(0,width)
  assert.ok(pack.pair.begin(0,true))
  const start=new Map(),departed=new Map()
  for(let i=0;i<60*30;i++){
    pack.update(1/30,width)
    for(const dog of pack.dogs){
      if(!dog.played||departed.has(dog))continue
      const x=dog.lastFrame.root.origin.x
      if(!start.has(dog))start.set(dog,x)
      if(Math.abs(x-start.get(dog))>4)departed.set(dog,pack.time)
    }
  }
  const times=[...departed.values()]
  assert.equal(times.length,pack.dogs.length)
  assert.ok(times.every((time,i)=>!i||time-times[i-1]>1),'the dogs set off together again')
})

test('returning to the desk wakes the pets gradually and preserves a requested nap',()=>{
  const pack=new StudioDogs('all',38)
  const molly=pack.dogs.find(d=>d.molly)
  molly.act('nap')
  function advance(seconds,active=false){
    for(let i=0;i<seconds*20;i++){
      if(active&&i%4===0)for(const pet of pack.dogs)pet.watch(-411,76)
      pack.update(.05,900)
    }
    return pack.dogs.filter(pet=>pet.sleep>0)
  }
  // A late encounter between Stella and Clementine resets their idle timers.
  assert.equal(advance(180).length,pack.dogs.length)
  assert.equal(advance(3,true).length,pack.dogs.length-1)
  // Blue Boy can take up to 17 seconds at his slower pace.
  assert.deepEqual(advance(20,true),[molly])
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
      const {legs}=model.pose(pose)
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

test('picking Dutch up mid-grin eases out of the wink',()=>{
  const dutch=new Companion('dutch',54)
  dutch.act('grin')
  let frame
  for(let i=0;i<600;i++){
    frame=dutch.update(1/60,680)
    if(frame.pose.wink>.8)break
  }
  assert.ok(frame.pose.wink>.8)
  dutch.relocate(frame.root.origin.x,0,true)
  const first=dutch.update(1/60,680)
  assert.ok(Math.abs(first.pose.wink-frame.pose.wink)<.05)
  for(let i=0;i<30;i++)frame=dutch.update(1/60,680)
  assert.ok(!frame.pose.wink&&dutch.held&&!dutch.scene)
})

test('petting Ziggy straightens his head tilt and keeps him close',()=>{
  const ziggy=new Companion('ziggy',54)
  ziggy.act('tilt')
  let frame,left,right
  for(let i=0;i<900;i++){
    frame=ziggy.update(1/60,680)
    if(ziggy.scene&&frame.pose.roll>20)right??=frame.pose
    if(ziggy.scene&&frame.pose.roll<-20)left??=frame.pose
    if(left)break
  }
  assert.ok(left&&right,'he should tilt both ways')
  assert.ok(left.earL-left.earR>15&&right.earR-right.earL>15,'the upper ear should stand')
  const x=frame.root.origin.x
  ziggy.pet()
  const first=ziggy.update(1/60,680)
  assert.ok(Math.abs(first.pose.roll-left.roll)<4)
  for(let i=0;i<50;i++)frame=ziggy.update(1/60,680)
  assert.ok(!ziggy.scene&&frame.pose.blink>.9)
  assert.ok(Math.abs(frame.root.origin.x-x)<1)
})

for(const id of ['stella','ziggy',...roster.ids.filter(roster.isCat)])test(id+' wakes up, crosses the screen when called, and relaxes when petted',()=>{
  const live=roster.isCat(id)?new Cat(id,3):new Companion(id,3)
  function advance(seconds){
    let frame
    for(let i=0;i<seconds*60;i++)frame=live.update(1/60,680)
    return frame
  }
  const nap=advance(112)
  assert.ok(nap.pose.blink>.95)
  const goal=nap.root.origin.x>0?-245:245
  live.call(goal)
  const end=advance(8)
  assert.ok(Math.abs(end.root.origin.x-goal)<55)
  live.pet()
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
