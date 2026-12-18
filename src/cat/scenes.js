import { frame, atWorld } from '../gait.js'
import { stand, scale } from './pose.js'
import { nap, stretch, knead, blink, groom, pounce } from './actions.js'
import { V, smooth } from '../math.js'

export const catClips=[
  {id:'pounce',title:'Pounce',duration:7.5,heading:9},
  {id:'knead',title:'Make biscuits',duration:7.6,heading:34},
  {id:'nap',title:'Curl up',duration:10,heading:7},
  {id:'groom',title:'Wash up',duration:8.1,heading:57},
  {id:'stretch',title:'Big stretch',duration:7.2,heading:11},
  {id:'blink',title:'Slow blink',duration:6.5,heading:68}
]

const actions={nap,stretch,knead,stand,blink,groom}

export function catScene(scene,t,view,portrait=false){
  const action=scene==='pounce'?pounce(t):null
  const pose=action?.pose??(actions[scene]||blink)(t)
  const root=frame(0,0,catClips.find(c=>c.id===scene)?.heading??0)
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
    if(scene==='knead'){
      const down=smooth(.79,1.75,t)
      Object.assign(view,{x:-10+9*down,y:28-11*down,height:80-25*down,width:121-17*down,elevation:10})
    }
    if(portrait){
      const head=atWorld(root,pose.head.clone().multiplyScalar(scale))
      Object.assign(view,{x:head.x,y:head.y,z:head.z,height:32,width:35,elevation:1})
    }
  }
  return {id:'clementine',pose,root,cue:action?.ball}
}
