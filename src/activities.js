import { V,clamp,smooth } from './math.js'
import { atWorld } from './gait.js'
import { catScale } from './cat/pose.js'
import { catActivity,catTarget,catZoom } from './cat/style.js'
import { dogZoom } from './dog-style.js'
import { leashGrip } from './moments.js'
import { dogActivity,dogTarget } from './dog-activities.js'
import roster from '../desktop/roster.cjs'
import catalog from '../desktop/behavior.cjs'

export function activityPlan(p,id,edge){
  const here=p.root.origin.x
  const lo=Math.max(-edge,p.territory?.lo??(p.neighbor?.left?-64:-edge))
  const hi=Math.min(edge,p.territory?.hi??(p.neighbor&&!p.neighbor.left?64:edge))
  if(hi<lo)return {x:clamp(here,-edge,edge),yaw:id==='zoom'?0:12,side:1,run:0}
  const x=clamp(here,lo,hi)
  const side=x<(lo+hi)/2?1:-1
  const run=Math.max(0,Math.min(390,side>0?hi-x:x-lo))
  if(id==='zoom'||id==='fetch'&&run>=112)return {x,yaw:side>0?0:180,run,side}
  if(id==='lookdown')return {x:side>0?lo:hi,yaw:side>0?168:12,side:side>0?-1:1}
  return {x:clamp(x,lo,Math.max(lo,Math.min(hi,p.halfWidth-112))),yaw:12}
}
const catFixed={scratchpost:[25],catnip:[25,0,3],drink:[25,0,3],eat:[25,0,3],faucet:[25,0,3],mirror:[34]}
const catMoving=['laser','feather','paper','moth','birdwatch','push','ball','party','obstacle','hunt']
const dogMoving=['fetch','tug','frisbee','dig','chew','drink','catch','destroy','toybed','sock','stick','eat','potty','obstacle','butterfly','cursortug','track','squirrel','quailFamily']
export function activityFrame(id,s,b=catalog.behavior(),pointer){
  const {side=1,run=0,x=0,z=0}=s
  const t=clamp(s.t,0,6.6)
  const cat=roster.isCat(id),scale=cat?catScale(id):roster.dogScale(id)
  const action=s.id==='season'?cat?'ball':'fetch':s.id
  const zoom=action==='zoom',fetch=s.id==='fetch'&&run>=112
  const distance=fetch?clamp(s.distance??run,112,run):run
  const target=cat&&pointer&&['laser','feather'].includes(action)?
    V(clamp((pointer.x-x)/scale,13,48),action==='laser'?.32:clamp(pointer.y/scale,7,48),4):undefined
  const state=zoom||fetch?(cat?catZoom:dogZoom)(t,id,distance,side):
    cat?catActivity(action,t,id,target):dogActivity(action,t,id)
  state.id=id
  const {root,pose}=state
  root.origin.add(V(x,0,z))
  if(action==='lookdown'&&side<0)root.yaw=168
  if(zoom)return state
  if(fetch){
    // Anchor the catch to the actual muzzle, including at the pivot.
    const grip=atWorld(root,leashGrip(pose).multiplyScalar(scale))
    const u=clamp((t-.55)/1.79)
    const position=V(x+side*76,8,z+4)
    if(s.throw)position.set(s.throw.x,s.throw.y,z)
    if(u<1){
      const goal=dogZoom(2.34,id,distance,side)
      const target=atWorld(goal.root,leashGrip(goal.pose).multiplyScalar(scale)).add(V(x,0,z))
      position.lerp(target,u)
      position.y+=53*Math.sin(Math.PI*u)
    }else{
      position.copy(grip)
      position.y+=(5-grip.y)*smooth(5.86,6.37,t)**2
      pose.open=Math.max(pose.open,.55*smooth(6.14,5.84,t))
    }
    state.extra={kind:'fetch',position,scale,t,fade:smooth(0,.24,t)*smooth(6.6,6.38,t)}
    return state
  }
  const at=cat?catMoving.includes(action)?catTarget(action,t):V(...(catFixed[action]??[])):
    dogMoving.includes(action)?dogTarget(action,t,id,pose):action==='party'?V(56,92,4):V()
  const position=atWorld(root,(target??at??V()).clone().multiplyScalar(scale))
  pointer=s.throw??pointer
  if(pointer&&['herd','cursortug','tug','fetch','catch','frisbee'].includes(action)){
    const dx=clamp(pointer.x-x,12,86)
    const weight=['fetch','catch','frisbee'].includes(action)?smooth(1.65,.55,t):.18
    const height=clamp(pointer.y,5,87)
    if(!['tug','cursortug'].includes(action))position.lerp(V(x+dx,height,z+4),weight)
    pose.headPitch+=clamp((height-34)*.24,-8,9)*weight
    pose.headYaw+=clamp((pointer.x-x-40)*.3,-26,20)*weight
  }
  state.extra={kind:s.id,position,scale,yaw:root.yaw,t,cat,b,
    pull:pointer?clamp((pointer.y-position.y)/48,-.8,.8):0,
    fade:smooth(0,.32,t)*(action==='catch'?smooth(1.98,1.66,t):smooth(6.6,6.26,t))}
  if(['windowwalk','focus','ambush'].includes(action))state.ledge={action,t}
  return state
}
