import { V, Joint, angles, between, rotated, smooth } from '../math.js'
import { color, shade, jointsAt } from '../sculpt.js'
import { solveLeg, segmentRotation } from '../legs.js'
import { lengths } from './pose.js'

const pads=color(0x523b37),pink=color(0xea9c9e)
function paw(mesh,joint,coat,front,s){
  const clio=coat.calico
  const style={joint,color:coat.paw,fur:coat.longhair?.72:.27,comb:V(1,-.66),density:18}
  mesh.oval(V(.46,.18),V(2.14,1.51,1.91),style,angles(0,-12))
  mesh.oval(V(.17,-1.15),V(1.3,.38,1.24),{joint,color:clio?p=>shade(pink,pads,smooth(-.32,.18,s*p.z-p.x)):pads})
  for(const i of [-1.5,-.5,.5,1.5]){
    const outer=Math.abs(i)>1
    const x=outer?1.56:2.18, z=i*1.02
    mesh.oval(V(x,-.3,z),V(outer?1.14:1.32,1.12,.75),style,angles(9*i,-13))
    const bean=clio&&(front?i*s<1:i*s<0)?pink:pads
    mesh.oval(V(x,-1.24,z),V(.58,.26,.48),{joint,color:bean,rows:6,sides:10})
  }
}

// A fuller shoulder, narrower carpus and four soft toes. The long hind
// metatarsals fold flat along the floor under the haunches when sitting.
const fore=[
  [-6,.06,.05,0],[-4,3.28,2.31,-.75],[0,4.19,3.01,-.35],[4.1,3.51,2.64,-.17],
  [8.4,2.44,2.02,-.18],[10.5,2.38,1.89,0],[14,1.83,1.62,0],[17.1,1.62,1.38,0],
  [18.53,1.69,1.44,-.09],[20.3,1.43,1.39,0],[21.65,1.51,1.49,.03],[22.64,.04,.04,0]
]
const hind=[
  [-6,.06,.06,0],[-4,4.18,2.47,-.45],[0,5.71,3.78,-.62],[4.1,5.78,3.62,-.78],
  [8,4.85,3.12,-.54],[11.2,3.46,2.74,-.43],[14.55,3.15,2.36,-.54],[18.7,2.01,1.82,0],
  [21.96,1.95,1.54,-.23],[23.32,1.66,1.43,-.09],[26.85,1.43,1.34,0],
  [29.3,1.61,1.56,.08],[30.3,.045,.045,.15]
]

export function catLeg(mesh,palette,{front,s},coat){
  const paint=(p,a)=>coat.leg(p,a,front,s)
  const {longhair}=coat
  const spans=lengths(front)
  const [arm,shin,heel]=spans
  const elbow=arm,ankle=elbow+shin
  const upper=new Joint(palette),cap=new Joint(palette)
  const knee=new Joint(palette,V(0,-elbow)),lower=new Joint(palette,knee.origin)
  const wrist=new Joint(palette,V(0,-ankle)),pastern=new Joint(palette,wrist.origin)
  const sole=new Joint(palette)
  const chain=[[-4,cap],[3,upper],[elbow-3,upper],[elbow,knee],[elbow+3,lower],
    [ankle-2.25,lower],[ankle,wrist],[ankle+2,pastern]]
  mesh.loft((front?fore:hind).map(([d,h,w,x])=>[d,x,h,w,0,-s*smooth(4,-5,d)]),{
    rows:60,sides:30,weights:p=>jointsAt(chain,-p.y),color:(p,n,t,a)=>paint(p,a),
    density:14,comb:V(-.35,-1),drape:longhair&&V(0,-.55),
    fur:p=>{
      if(!longhair)return .35+.59*smooth(16,0,-p.y)
      // Feather the back of the elbow but leave the stripes on the
      // reaching foreleg visible right down to the dark paw.
      if(front)return 1.01+smooth(18,5,-p.y)*(1.93+1.56*smooth(1,-1,p.x))
      return 1.49+2.95*smooth(20,7,-p.y)
    }
  },p=>V(p.y,-p.x,p.z*(front&&longhair?1+.12*smooth(4,12,p.x):1)))
  const thigh=front?null:new Joint(palette)
  if(thigh)mesh.oval(V(),V(5.81,8.81,4.26),{joint:thigh,rows:28,sides:35,
    color:p=>paint(p,Math.atan2(p.z,p.x)),comb:V(-.54,-1),fur:longhair?5.44:.79,drape:longhair&&V(0,-.61),density:17})
  paw(mesh,sole,coat,front,s)
  return (pose,body)=>{
    const g=pose.legs[front?(s>0?0:1):(s>0?2:3)]
    const {foot,yaw}=g
    const anchor=front?pose.shoulder:pose.hip
    const root=rotated(V(front?1.25:0,0,s*(front?4.61:5.39)),body).add(anchor).add(g.shift)
    const {knee:k,wrist:w}=solveLeg(root,foot,front,yaw,g.angle,s*(front?.06:.14),spans)
    k.lerp(g.knee,g.fold)
    const qa=segmentRotation(root,k,yaw),qb=segmentRotation(k,w,yaw),qc=segmentRotation(w,foot,yaw)
    const down=smooth(17,8,root.y)
    cap.set(root.clone().add(V(0,0,-s*down)),qa.clone().slerp(body,.38+.45*down))
    upper.set(root,qa,V(1,root.distanceTo(k)/arm,1))
    lower.set(k,qb,V(1,k.distanceTo(w)/shin,1))
    pastern.set(w,qc,V(1,w.distanceTo(foot)/heel,1))
    knee.set(k,qa.clone().slerp(qb,.5))
    wrist.set(w,qb.clone().slerp(qc,.5))
    sole.set(foot,angles(yaw+g.turn,g.toe,g.roll),longhair?V(1.15,1.06,1.18):undefined)
    if(thigh){
      const center=between(root,k,.29+.09*down).add(V(-.37,.05,s*(.44*down-.76)))
      thigh.set(center,qa.clone().slerp(angles(yaw),.22),V(.94,.96+.08*down,.94+.05*down))
    }
    return {root,knee:k,wrist:w,foot}
  }
}
