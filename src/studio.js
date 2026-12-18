import { Companion } from './live.js'
import { Clementine } from './cat/live.js'
import { catScene } from './cat/scenes.js'
import { restPose } from './body.js'
import { frame, atWorld, blinkAt, settle } from './gait.js'
import { targets } from './interaction.js'
import { sample } from './clips.js'
import { point } from './field.js'
import { playPose, previewPlay } from './play.js'
import { randomFor } from './rhythm.js'
import { smooth, peak } from './math.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'

// Studio shares a single camera and clock. Use the same meeting and
// interruption protocol as the separate transparent desktop windows.
export class StudioDogs {
  constructor(selection,seed){
    this.selection=selection
    const all=selection==='all'
    const ids=roster.selection(selection)
    this.dogs=ids.map(id=>id==='clementine'?new Clementine(seed):new Companion(id,seed))
    this.width=all?566:selection==='dogs'?464:selection==='both'?312:selection==='clementine'?170:selection==='lady'?217:selection==='molly'?210:167
    this.height=selection==='clementine'?74:116
    this.center=selection==='clementine'?26:39
    this.hits=new Map()
    if(ids.length>1){
      const order=['stella','clementine','lady','molly'].filter(id=>ids.includes(id))
      for(const d of this.dogs){
        const x=(order.indexOf(d.id)-(order.length-1)/2)*(all?120:130)
        d.root=frame(x,0,x<0?47:x>0?132:73)
        d.gaze=90-d.root.yaw
      }
      this.pair=new pairing.Pair((id,name,data)=>this.dogs.find(d=>d.id===id).receive(name,data),randomFor('play',seed))
      this.pair.enable(0,ids)
    }
  }
  get time(){return this.dogs[0].time}
  span(view){return Math.max(this.width,view.width/view.height*this.height)}
  update(dt,width){
    const states=this.dogs.map(d=>d.update(dt,width))
    if(this.pair){
      for(const dog of this.dogs)this.pair.report(dog.id,dog.report(1,width),this.time)
    }
    return states
  }
  project(stage){
    for(const dog of this.dogs){
      this.hits.set(dog,targets(stage,dog.lastFrame.pose,innerWidth,innerHeight,stage.model(dog.id)))
    }
  }
  locate(x,y){
    return this.dogs.find(d=>this.hits.get(d)?.zone(x,y))
  }
  nearest(x){
    const distance=d=>Math.abs(d.lastFrame.root.origin.x-x)
    return this.dogs.reduce((a,b)=>distance(a)<=distance(b)?a:b)
  }
  interrupt(){
    if(this.pair?.session)this.pair.stop(this.time)
  }
}

export const portraitClip={id:'together',title:'Family portrait',duration:8}

// In the shared nap, Stella has already picked a spot. Lady checks it
// out and Molly waits a little longer before turning her own circle.
// Move the camera in as they settle, keeping each bed fixed on the floor.
function settleIn(id,t,x){
  const delay=id==='molly'?2.35:id==='lady'?.51:-.93
  const time=Math.max(0,t-delay)*(id==='molly'?1.04:id==='lady'?.94:1)
  const dog=sample('nap',time,false,id)
  const yaw=id==='molly'?-16:13
  dog.id=id
  dog.root.origin.x+=5
  dog.root.origin=atWorld(frame(x,0,yaw),dog.root.origin)
  dog.root.yaw+=yaw
  if(delay>0&&time<.48){
    const watching=smooth(.48,0,time)
    dog.pose.headYaw+=watching*(42+14*Math.sin(t*2.61))
    dog.pose.neckYaw+=watching*18
    dog.pose.roll+=watching*9*peak((t-1.36)/.51)
    dog.pose.blink=Math.max(dog.pose.blink,blinkAt(t,delay*.67))
  }
  return dog
}

export function family(scene,t,view,withCat=true){
  const ids=['stella','lady','molly']
  if(scene==='nap'){
    const curl=smooth(5.6,9.53,t)
    const spots=withCat?[-153,41,153]:[-115,0,115]
    const dogs=ids.map((id,i)=>settleIn(id,t,spots[i]))
    Object.assign(view,{x:0,y:37-23*curl,width:(withCat?456:381)-45*curl,height:121-38*curl,elevation:11+18*curl})
    if(!withCat)return dogs
    const cat=catScene('nap',Math.max(0,t-1.14))
    cat.root.origin.x=-57
    cat.root.origin.z=23
    return [...dogs,cat]
  }
  if(scene==='play'){
    const dogs=ids.map((id,i)=>{
      const x=(i-1)*(withCat?166:119)+(withCat&&i===1?54:0)
      const yaw=[37,withCat?111:88,148][i]
      const dog=playPose(id,{x,yaw,run:0,leader:i===2,reply:i+1},t)
      dog.pose.headPitch-=withCat?10:3
      dog.pose.headYaw+=(i?-1:1)*9*peak((t-3.4)/.87)
      return dog
    })
    Object.assign(view,{x:0,y:36,z:0,width:withCat?449:361,height:129,elevation:11})
    if(!withCat)return dogs
    const cat=catScene('pounce',Math.min(7.5,t*.87))
    cat.root.origin.x-=66
    cat.root.origin.z+=23
    return [...dogs,cat]
  }
  if(scene==='point'){
    const [stella,molly]=duet(scene,t,view)
    const lady=restPose()
    settle(lady,1)
    const watch=smooth(6.38,7.27,t)*smooth(8.35,7.69,t)
    lady.headPitch=-17+38*watch
    lady.neckLift=59+17*watch
    lady.neckYaw=-9
    lady.headYaw=-27+18*watch
    lady.blink=blinkAt(t,1.23,5.3,8.67)
    lady.roll=9*peak((t-3.77)/.94)
    stella.root.origin.x-=67
    Object.assign(view,{x:-28,width:413})
    return [stella,{id:'lady',pose:lady,root:frame(-95,0,39)},molly]
  }
  const cat=catScene('blink',t)
  cat.root.origin.x=-33
  cat.root.origin.z=17
  const dogs=ids.map((id,i)=>{
    const pose=restPose()
    const side=i?-1:1
    const yaw=[64,100,116][i]
    const notice=t-[.62,0,1.26][i]
    const glance=smooth(.12,.87,notice)*smooth(2.48,1.45,notice)
    const tilt=peak((t-4.2-i*.45)/1.05)
    settle(pose,1)
    pose.headYaw=[79,94,101][i]-yaw-side*glance*32
    pose.neckYaw=pose.headYaw*.49
    pose.neckLift=63
    pose.headPitch=-8-16*glance+2*Math.sin(t*1.58+i)
    pose.breath=Math.sin(t*[1.79,1.57,2.02][i]+i)
    pose.roll=(i===1?-9:side*14)*tilt
    pose.blink=blinkAt(t+i*.53,1.18,3.14,6.5)
    pose.open=(i===1?.08:.46)+.21*tilt
    pose.pant=Math.sin(t*[13,11.3,15][i]+i)
    return {id,pose,root:frame([-97,31,96][i],0,yaw)}
  })
  Object.assign(view,{x:0,y:41,z:14,width:266,height:118,elevation:7.4})
  return [...dogs,cat]
}

export function duet(scene,t,view){
  if(scene==='play'){
    const pair=previewPlay(t)
    const [a,b]=pair.map(s=>s.root.origin.x)
    view.x=(a+b)/2
    return pair
  }
  if(scene==='point'){
    const molly=point(t,1,57)
    molly.root.origin.x+=64
    molly.cue.x=64
    const pose=restPose()
    settle(pose,1)
    const up=smooth(6.25,7.1,t)*smooth(8.1,7.52,t)
    pose.neckLift=56+18*up
    pose.headYaw=-23-14*up
    pose.neckYaw=-11
    pose.headPitch=-19+34*up+1.25*Math.sin(2*t)
    pose.roll=-12*peak((t-3.3)/.91)
    pose.earR+=16*peak((t-6.31)/.14)
    pose.blink=blinkAt(t,.38,3.19,8.11)
    pose.breath=Math.sin(t*1.75)
    Object.assign(view,{x:6,y:45+11*up,width:341,height:156})
    return [{id:'stella',pose,root:frame(-102,0,25)},molly]
  }
  const curl=smooth(5.6,9.53,t)
  Object.assign(view,{x:0,y:37-23*curl,width:255-46*curl,height:124-50*curl})
  return [settleIn('stella',t,-58),settleIn('molly',t,58)]
}
