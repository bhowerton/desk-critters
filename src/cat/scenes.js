import { frame, atWorld, atLocal } from '../gait.js'
import { stand, scale } from './pose.js'
import { nap, stretch, knead, blink, groom, pounce, watch, passTime, yarnPath } from './actions.js'
import { V, smooth, peak } from '../math.js'

export const catClips=[
  {id:'pounce',title:'Pounce',duration:7.5,heading:9},
  {id:'knead',title:'Make biscuits',duration:7.6,heading:34},
  {id:'nap',title:'Curl up',duration:10,heading:7},
  {id:'groom',title:'Wash up',duration:8.1,heading:57},
  {id:'stretch',title:'Big stretch',duration:7.2,heading:11},
  {id:'blink',title:'Slow blink',duration:6.5,heading:68}
]

export const loafClip={id:'loaf',title:'Loaf and watch',duration:8.8,heading:34}
const clioClips=[...catClips,loafClip]
export const clipsForCat=id=>id==='clio'?clioClips:catClips
const actions={nap,stretch,knead,stand,blink,groom,loaf:watch}

export function catScene(scene,t,{id='clementine',view,portrait}={}){
  const clio=id==='clio'
  const action=scene==='pounce'?pounce(t):null
  const clip=clipsForCat(id).find(c=>c.id===scene)
  const pose=action?.pose??(clip||scene==='stand'?actions[scene]:blink)(t,clio)
  const root=frame(0,0,clip?.heading??0)
  if(action)root.origin=atWorld(root,V(action.travel*scale))
  if(view){
    Object.assign(view,{x:-6,y:25,z:0,height:72,width:115,elevation:8})
    if(scene==='stretch')Object.assign(view,{x:-3,y:29,height:79})
    if(scene==='nap'){
      const curl=smooth(.4,5.76,t)
      root.yaw-=41*smooth(2.1,6.32,t)
      Object.assign(view,{x:-6+8*curl,y:25-16*curl,z:4*curl,
        height:72-19*curl,width:115-45*curl,elevation:11+26*curl})
    }
    if(scene==='pounce'){
      const run=smooth(2.14,3.49,t)
      Object.assign(view,{x:6+31*run,y:21,z:5,height:71,width:151-14*run,elevation:11})
    }
    if(scene==='groom')Object.assign(view,{x:0,y:24,height:64,width:69})
    if(scene==='blink')Object.assign(view,{x:3,y:34,height:44,width:52,elevation:4})
    if(scene==='loaf'){
      const down=smooth(.37,2.62,t)
      Object.assign(view,{x:-7+9*down,y:28-11*down,height:77-30*down,width:104-26*down,elevation:10+4*down})
    }
    if(scene==='knead'){
      const down=smooth(.79,1.75,t)
      Object.assign(view,{x:-10+9*down,y:28-11*down,height:80-25*down,width:121-17*down,elevation:10})
    }
    if(portrait){
      const head=atWorld(root,pose.head.clone().multiplyScalar(scale))
      Object.assign(view,{x:head.x,y:head.y,z:head.z,height:32,width:35,elevation:1})
    }
  }
  return {id,pose,root,cue:action?.ball}
}

// Place the two pounces end to end. The ball stays on one rig through
// the handoff so neither the winding nor the shadow flips at Clio's paws.
export const yarnGame={id:'play',title:'Play together',duration:passTime+catClips.find(c=>c.id==='pounce').duration}
const start=yarnPath(0),end=yarnPath(passTime)
const spacing=(start.x+end.x)*scale/2
export function passYarn(t,depth){
  const a=catScene('pounce',t)
  const b=catScene('pounce',t-passTime,{id:'clio'})
  a.root=frame(-spacing+a.root.origin.length(),depth-end.z*scale)
  b.root=frame(spacing-b.root.origin.length(),depth+start.z*scale,180)
  if(t>=passTime){
    const world=atWorld(b.root,b.cue.position.multiplyScalar(scale))
    a.cue.position=atLocal(a.root,world).divideScalar(scale)
    a.cue.spin-=b.cue.spin
    a.cue.size=t<passTime+1?1:b.cue.size
  }
  b.cue=null
  const watching=t<passTime?b.pose:a.pose
  const wait=t<passTime?1-smooth(5.66,passTime,t):smooth(passTime,7.3,t)
  watching.headYaw-=wait*(13+7*Math.sin(1.4*t))
  watching.headPitch-=wait*(8+5*Math.sin(2.1*t))
  watching.earR+=wait*21*peak((t%5.7-2.54)/.16)
  watching.blink+=wait*peak((t%6.3-1.42)/.13)
  return [a,b]
}
