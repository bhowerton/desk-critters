import { Companion } from './live.js'
import { restPose } from './body.js'
import { frame, blinkAt, settle } from './gait.js'
import { targets } from './interaction.js'
import { sample } from './clips.js'
import { point } from './field.js'
import { previewPlay } from './play.js'
import { smooth, peak } from './math.js'
import pairing from '../desktop/pair.cjs'

// Studio shares a single camera and clock. Use the same meeting and
// interruption protocol as the separate transparent desktop windows.
export class StudioDogs {
  constructor(selection){
    this.selection=selection
    const both=selection==='both'
    this.dogs=(both?['stella','molly']:[selection]).map(id=>new Companion(id))
    this.width=both?312:selection==='molly'?210:167
    this.hits=new Map()
    if(both){
      this.dogs[0].root=frame(-65,0,47)
      this.dogs[1].root=frame(65,0,132)
      this.pair=new pairing.Pair((id,name,data)=>this.dogs.find(d=>d.id===id).receive(name,data))
      this.pair.enable(0)
    }
  }
  get time(){return this.dogs[0].time}
  span(view){return Math.max(this.width,view.width/view.height*116)}
  update(dt,width){
    const states=this.dogs.map(d=>d.update(dt,width))
    if(this.pair)for(const dog of this.dogs)this.pair.report(dog.id,dog.report(1,width),this.time)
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
  const curl=smooth(4.91,8.94,t)
  Object.assign(view,{x:0,width:255-76*curl,height:124-50*curl})
  return ['stella','molly'].map((id,i)=>{
    const dog=sample('nap',t*(1-.099*i))
    dog.id=id
    dog.root.origin.x+=5+(i?1:-1)*(66-23*curl)
    dog.root.yaw+=(i?-16:13)*curl
    return dog
  })
}
