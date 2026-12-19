import { Companion } from './live.js'
import { Cat } from './cat/live.js'
import { catScene, passYarn } from './cat/scenes.js'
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

const widths={all:952,dogs:594,both:312,cats:425,lady:217,dutch:217,molly:210,blueboy:288}

// Studio shares a single camera and clock. Use the same meeting and
// interruption protocol as the separate transparent desktop windows.
export class StudioDogs {
  constructor(selection,seed){
    this.selection=selection
    const all=selection==='all'
    const ids=roster.selection(selection)
    this.dogs=ids.map(id=>roster.isCat(id)?new Cat(id,seed):new Companion(id,seed))
    const cats=ids.every(roster.isCat)
    this.width=widths[selection]??(cats?170:167)
    const large=cats&&ids.includes('blueboy')
    this.height=large?103:cats?74:116
    this.center=large?36:cats?26:39
    this.hits=new Map()
    if(ids.length>1){
      const order=roster.lineup.filter(id=>ids.includes(id))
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

// In the shared nap, Stella has already picked a spot. Lady and Dutch
// check it out and Molly waits a little longer before turning her circle.
// Move the camera in as they settle, keeping each bed fixed on the floor.
function settleIn(id,t,x){
  const delay=id==='molly'?2.35:id==='dutch'?1.43:id==='lady'?.51:-.93
  const time=Math.max(0,t-delay)*(id==='molly'?1.04:id==='dutch'?1.02:id==='lady'?.94:1)
  const dog=sample('nap',time,false,id)
  const yaw=id==='molly'?-16:id==='dutch'?39:13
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

function cats(scene,t,view,solo){
  if(scene==='nap'){
    const curl=smooth(3.37,8.36,t)
    if(solo)Object.assign(view,{x:-11+11*curl,y:27-9*curl,z:8,width:309-44*curl,height:94-23*curl,elevation:13+22*curl})
    const left=catScene('nap',Math.max(0,t-1.14))
    const right=catScene('nap',t*.86+.36,{id:'clio'})
    const middle=catScene('nap',t*.76+1.26,{id:'blueboy'})
    left.root=frame(solo?-98:-209,solo?0:23,-28)
    middle.root=frame(0,solo?-17:16,-14)
    right.root=frame(solo?98:211,solo?9:23,11)
    return [left,middle,right]
  }
  if(scene==='play'){
    const left=smooth(2.41,4.31,t),right=smooth(8.65,10.73,t)
    if(solo)Object.assign(view,{x:19*(left-right),y:33,z:-13,width:328-39*(left+right),height:102,elevation:13})
    return passYarn(t,solo?0:91)
  }
  const left=catScene('blink',t)
  const right=catScene('blink',t*.81+1.46,{id:'clio'})
  const middle=catScene('blink',t*.74+3.58,{id:'blueboy'})
  left.root.origin.set(solo?-48:-124,0,solo?0:17)
  middle.root=frame(solo?5:4,solo?-6:8,73)
  middle.pose.headYaw-=5
  middle.pose.headPitch-=3
  middle.pose.roll+=17*peak((t-4.36)/.73)
  right.root=frame(solo?48:126,solo?0:17,109)
  right.pose.headYaw=-right.pose.headYaw+3
  right.pose.roll*=-1
  if(solo)Object.assign(view,{x:0,y:33,z:8,width:161,height:89,elevation:7})
  return [left,middle,right]
}

export function family(scene,t,view,selection='all'){
  if(selection==='cats')return cats(scene,t,view,true)
  const all=selection==='all'
  const ids=roster.lineup.filter(roster.isDog)
  if(scene==='nap'){
    const curl=smooth(5.6,9.53,t)
    const spots=all?[-311,-106,106,311]:[-174,-58,58,174]
    const dogs=ids.map((id,i)=>settleIn(id,t,spots[i]))
    Object.assign(view,{x:0,y:37-23*curl,width:(all?773:506)-45*curl,height:121-38*curl,elevation:11+18*curl})
    return all?dogs.concat(cats(scene,t,view,false)):dogs
  }
  if(scene==='play'){
    const dogs=ids.map((id,i)=>{
      const x=(i-1.5)*(all?128:110)
      const yaw=[37,79,106,148][i]
      const dog=playPose(id,{x,yaw,run:0,leader:id==='molly',reply:id==='molly'?0:i+1},t)
      if(all)dog.root.origin.z-=54
      dog.pose.headPitch-=all?10:3
      dog.pose.headYaw+=(i<2?1:-1)*9*peak((t-3.4)/.87)
      return dog
    })
    Object.assign(view,{x:0,y:36,z:all?22:0,width:all?535:475,height:all?186:129,elevation:all?20:11})
    return all?dogs.concat(cats(scene,t,view,false)):dogs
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
    const dutch=restPose()
    settle(dutch,1)
    dutch.neckLift=62+11*watch
    dutch.headPitch=-12+32*watch
    dutch.headYaw=-33+15*watch
    dutch.neckYaw=-16
    dutch.open=.51*(1-watch)
    dutch.roll=-12*peak((t-4.3)/.73)
    dutch.blink=blinkAt(t,1.81,4.6,7.12)
    stella.root.origin.x-=129
    Object.assign(view,{x:-58,width:481})
    return [stella,{id:'lady',pose:lady,root:frame(-166,0,39)},
      {id:'dutch',pose:dutch,root:frame(-92,0,42)},molly]
  }
  const dogs=ids.map((id,i)=>{
    const pose=restPose()
    const side=i<2?1:-1
    const yaw=[64,82,98,116][i]
    const notice=t-[.62,0,1.86,1.26][i]
    const glance=smooth(.12,.87,notice)*smooth(2.48,1.45,notice)
    const tilt=peak((t-4.2-i*.45)/1.05)
    settle(pose,1)
    pose.headYaw=[79,86,95,101][i]-yaw-side*glance*32
    pose.neckYaw=pose.headYaw*.49
    pose.neckLift=63
    pose.headPitch=-8-16*glance+2*Math.sin(t*1.58+i)
    pose.breath=Math.sin(t*[1.79,1.57,1.86,2.02][i]+i)
    pose.roll=(i===1?-9:side*14)*tilt
    pose.blink=blinkAt(t+i*.53,1.18,3.14,6.5)
    pose.open=(id==='lady'?.08:id==='dutch'?.68:.46)+.21*tilt
    pose.pant=Math.sin(t*[13,11.3,13.9,15][i]+i)
    return {id,pose,root:frame(all?[-183,-65,65,183][i]:(i-1.5)*61,0,yaw)}
  })
  Object.assign(view,{x:0,y:41,z:14,width:all?450:267,height:118,elevation:7.4})
  return all?dogs.concat(cats(scene,t,view,false)):dogs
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
