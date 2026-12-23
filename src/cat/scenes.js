import { frame, atWorld, atLocal } from '../gait.js'
import { stand, scale, catScale, fitCat, extraLength } from './pose.js'
import { nap, stretch, knead, blink, groom, pounce, watch, lounge, passTime, yarnPath } from './actions.js'
import { V, smooth, peak, rad } from '../math.js'

export const catClips=[
  {id:'pounce',title:'Pounce',duration:7.5,heading:9},
  {id:'knead',title:'Make biscuits',duration:7.6,heading:34},
  {id:'nap',title:'Curl up',duration:10,heading:7},
  {id:'groom',title:'Wash up',duration:8.1,heading:57},
  {id:'stretch',title:'Big stretch',duration:7.2,heading:11},
  {id:'blink',title:'Slow blink',duration:6.5,heading:68}
]

export const loafClip={id:'loaf',title:'Loaf and watch',duration:8.8,heading:34}
export const loungeClip={id:'lounge',title:'Lounge',duration:10.4,heading:49}
const special={clio:[...catClips,loafClip],blueboy:[...catClips,loungeClip]}
export const clipsForCat=id=>special[id]??catClips
const actions={nap,stretch,knead,stand,blink,groom,loaf:watch,lounge}

export function catScene(scene,t,{id='clementine',view,portrait}={}){
  const size=catScale(id)
  const action=scene==='pounce'?pounce(t):null
  const clip=clipsForCat(id).find(c=>c.id===scene)
  const render=clip||scene==='stand'?actions[scene]:blink
  const pose=fitCat(action?.pose??render(t,id),id)
  const root=frame(0,0,clip?.heading??0)
  if(action)root.origin=atWorld(root,V(action.travel*size))
  if(view){
    Object.assign(view,{x:-6,y:25,z:0,height:72,width:115,elevation:8})
    if(scene==='stretch')Object.assign(view,{x:-3,y:31,height:79})
    if(scene==='nap'){
      const curl=smooth(.4,5.76,t)
      root.yaw+=(id==='clementine'?-41:24)*smooth(2.1,6.32,t)
      Object.assign(view,{x:-6+8*curl,y:25-16*curl+3*smooth(1.48,.25,t),z:4*curl,
        height:72-19*curl,width:115-45*curl,elevation:11+26*curl})
    }
    if(scene==='pounce'){
      const run=smooth(2.14,3.49,t)
      // Leave room above the tail before the crouch and when it rises again.
      const upright=smooth(1.52,.44,t)+smooth(6.01,7.13,t)
      Object.assign(view,{x:6+31*run,y:21+9.5*upright,z:5,height:71+8*upright,width:151-14*run,elevation:11})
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
    if(scene==='lounge'){
      const down=smooth(.3,2.64,t)
      Object.assign(view,{x:-7+10*down,y:29-13*down,z:8*down,height:91-30*down,width:117-28*down,elevation:12+3*down})
    }
    for(const k of ['x','y','z'])view[k]*=size/scale
    if(id==='blueboy'){
      view.height*=size/scale
      view.width*=size/scale
      const bias=scene==='pounce'||scene==='blink'?1:.5
      view.x-=extraLength(id)*size*bias*Math.cos(root.yaw*rad)
      if(scene==='groom'){
        // His seated tail sits to the side, away from the washing paw.
        view.x-=3.8*size
        view.width+=6*size
      }
      if(scene!=='lounge'){
        view.height*=1.09
        view.width*=1.09
        view.y+=scene==='nap'?3.5*smooth(1.48,.25,t):1.42
      }
    }
    if(portrait){
      const head=atWorld(root,pose.head.clone().multiplyScalar(size))
      const span=(id==='blueboy'?35:32)*size/scale
      Object.assign(view,{x:head.x,y:head.y,z:head.z,height:span,width:span*1.09,elevation:1})
    }
  }
  return {id,pose,root,cue:action?.ball}
}

// Place the two pounces end to end. The ball stays on one rig through
// the handoff so neither the winding nor the shadow flips at Clio's paws.
export const yarnGame={id:'play',title:'Play together',duration:passTime+catClips.find(c=>c.id==='pounce').duration}
const start=yarnPath(0),end=yarnPath(passTime)
const handoff=(end.x-start.x)*scale/2
const clioScale=catScale('clio')
export function passYarn(t,depth){
  const a=catScene('pounce',t)
  const b=catScene('pounce',t-passTime,{id:'clio'})
  a.root=frame(handoff-end.x*scale+a.root.origin.length(),depth-end.z*scale)
  b.root=frame(handoff+start.x*clioScale-b.root.origin.length(),depth+start.z*clioScale,180)
  if(t>=passTime){
    // Clio rolls the same ball a shorter distance. Preserve its radius
    // and bounce height, and turn the wool by the distance she covers.
    const world=atWorld(b.root,b.cue.position.clone().multiplyScalar(clioScale))
    a.cue.position=atLocal(a.root,world).divideScalar(scale)
    a.cue.position.y=b.cue.position.y
    a.cue.spin-=b.cue.spin*clioScale/scale
    a.cue.size=t<passTime+1?1:b.cue.size
  }
  b.cue=null
  const watching=t<passTime?b.pose:a.pose
  const wait=t<passTime?1-smooth(5.66,passTime,t):smooth(passTime,7.3,t)
  watching.headYaw-=wait*(13+7*Math.sin(1.4*t))
  watching.headPitch-=wait*(8+5*Math.sin(2.1*t))
  watching.earR+=wait*21*peak((t%5.7-2.54)/.16)
  watching.blink+=wait*peak((t%6.3-1.42)/.13)
  const ball=atWorld(a.root,a.cue.position.clone().multiplyScalar(scale))
  return [a,reachForYarn(t,depth,ball.x),b]
}

// From his spot behind the game Blue Boy can just reach the yarn.
// He leans on the paw opposite the ball and changes paws on its return.
function reachForYarn(t,depth,x){
  const cat=catScene('blink',.73*t+3.63,{id:'blueboy'})
  cat.root=frame(0,depth-48,90)
  const p=cat.pose
  const side=t<passTime?1:-1
  const u=t-5.18-(side<0?passTime:0)
  const reach=smooth(-1.1,-.03,u)*smooth(1.02,.17,u)
  const sweep=smooth(-.36,.36,u)
  const lift=Math.sin(Math.PI*reach)
  const paw=p.legs[side>0?0:1]
  p.mid.x+=2.18*reach
  p.shoulder.add(V(4.26,-5.78,-1.54*side).multiplyScalar(reach))
  p.head.add(V(5.91,-8.63,.98*side).multiplyScalar(reach))
  p.headYaw=-1.42*x
  p.headPitch=-36-9*reach
  p.roll=-.35*x+8*side*lift
  p.lookX=.009*x
  p.lookY=-.1
  p.pupil=.67+.22*lift
  p.earR+=19*peak((t-2.29)/.24)
  p.blink*=1-reach
  // Brush the back of the ball as it rolls past. The return pass runs
  // a little deeper, so his left paw reaches slightly farther forward.
  paw.foot.lerp(V(22.6-.45*side,4.51,(6.04-3.54*sweep)*side),reach)
  paw.foot.y+=5.04*lift
  paw.angle+=53*reach
  paw.toe-=22*lift
  return cat
}
