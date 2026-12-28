import { V, Joint, rad, angles, rotated, toward, between, unit, clamp, smooth } from './math.js'
import { color, shade, jointsAt } from './sculpt.js'
import { stocking, breeches, ladyPaw } from './lady.js'
import { cuffs } from './dutch.js'
import { feathers, fringe } from './ziggy.js'

const black=color(0x1b1a20), buff=color(0xe6ab76), white=color(0xf9edde)

export const feet = [
  {front:true,s:1},{front:true,s:-1},{front:false,s:1},{front:false,s:-1}
]
export const footRest = ({front,s}) => V(front?21.8+s*1.7:-31.1-s*1.82,2.6,s*(front?6.9:7.85))
export const attachment = ({front,s}) => front?V(3,.35,s*6.14):V(0,0,s*6.85)

// Solve in the leg plane with opposite poles for the stifle and the elbow.
// Compressing the pastern is separate from planting the paw.
export function solveLeg(root,foot,front,yaw,ankle,spread,lengths) {
  const [upper,lower,heel]=lengths??(front?[15.55,20.15,5.8]:[19.4,17.3,10.75])
  const q=angles(yaw)
  const wrist=foot.clone().add(rotated(V(-Math.sin(rad*ankle)*heel,Math.cos(rad*ankle)*heel),q))
  const reach=toward(root,wrist)
  const d=Math.max(.01,reach.length()), dir=unit(reach)
  const pole=rotated(V(front?-1:1,0,spread),q).projectOnPlane(dir).normalize()
  const along=clamp((d*d+upper*upper-lower*lower)/(2*d),-upper,upper)
  const height=Math.sqrt(Math.max(0,upper*upper-along*along))
  const knee=root.clone().addScaledVector(dir,along).addScaledVector(pole,height)
  return {knee,wrist}
}

export function segmentRotation(a,b,yaw){
  const basis=angles(yaw)
  const local=toward(a,b).applyQuaternion(basis.clone().invert())
  const pitch=Math.atan2(local.x,-local.y)/rad
  const roll=-Math.asin(clamp(local.z/Math.max(.001,local.length()),-1,1))/rad
  return basis.multiply(angles(0,pitch,roll))
}

function paw(mesh,joint,front,s,id) {
  const molly=id==='molly',lady=id==='lady',dutch=id==='dutch',ziggy=id==='ziggy'
  const width=(front?1:.95)*(dutch||ziggy?1.17:1)
  const style={joint,color:molly?color(0x9a9a9a):white,finish:molly?-1:0,fur:.28,comb:V(1,-1),density:11}
  if(lady)Object.assign(style,{color:p=>ladyPaw(p,front,s),fur:.72,comb:V(1,-.75),density:17})
  if(dutch)Object.assign(style,cuffs,{fur:1.27,comb:V(1,-1),density:10})
  if(ziggy)Object.assign(style,feathers,{fur:2,comb:V(1,-.9)})
  mesh.oval(V(.76,.09,0),V(dutch?4.1:3.51,dutch?3.23:2.68,2.99*width),style,angles(0,-14))
  mesh.oval(V(-.13,-1.94,0),V(2.03,.66,2.22),{joint,color:color(dutch||ziggy?0x261e22:0x563f40)})
  for(const k of [-1.5,-.5,.5,1.5]){
    const outer=Math.abs(k)>1
    const x=outer?2.73:3.69, z=k*1.47*width
    const pad=V(x,outer?-.93:-.8,z)
    const q=angles(k*6.4,-15)
    mesh.oval(pad,V(outer?1.97:2.19,outer?1.64:1.81,1.06),style,q)
    mesh.oval(V(x,-2.17,z),V(1.18,.43,.81),{joint,color:color(dutch||ziggy?0x241e23:0x463234)},q)
    mesh.oval(V(x+1.86,-1.79,z*1.09),V(.72,.34,.31),{joint,color:color(0x4a3831),finish:2},angles(k*5,-39))
  }
}

// Sections are measured from the shoulder/hip down a straight leg.
// distance, front-to-back radius, transverse radius, centre offsets.
const fore=[
  [-9,.04,.03,0,-2.4],[-7,4.8,2.85,-.9,-2.0],[-3,6.64,4.75,-.72,-1.13],
  [1,6.67,4.7,-.35,-.34],[6,5.58,4.12,0,0],
  [11,4.56,3.5,-.24,0],[14.6,3.49,2.97,-.52,0],[18,3.67,2.76,-.16,0],
  [22,3.31,2.55,-.13,0],[28,2.46,2.17,0,0],[33.2,2.12,1.87,0,0],
  [35.94,2.54,1.98,-.2,0],[38.4,2.11,1.89,.11,0],[41,2.38,2.11,.05,0],[43,.04,.04,0,0]
]
const hind=[
  [-9.6,.05,.03,0,-2.8],[-7.45,5.1,2.8,-.28,-2.52],[-4.3,8.2,4.38,-.34,-1.17],
  [.6,9.69,5.12,-.8,-.64],[6,9.1,5.05,-1.07,-.26],[11,8.12,4.14,-1.22,-.19],
  [16,6.87,3.8,-1.4,0],[18.35,5.37,3.3,-.58,0],[22,4.67,3.06,-.05,0],
  [28,3.9,2.83,.32,0],[33,2.89,2.15,.21,0],[37.9,2.79,1.87,-.48,0],
  [40,2.27,1.78,-.22,0],[44,1.97,1.73,0,0],[49,2.06,1.76,0,0],
  [51.85,2.45,2.21,.47,0],[53,.03,.04,.02,0]
]

export function makeLeg(mesh,palette,{front,s},id) {
  const molly=id==='molly',lady=id==='lady',dutch=id==='dutch',ziggy=id==='ziggy'
  const profile=front?fore:hind
  const l1=front?14.65:18.35,l2=front?35.95:38.15,l3=front?41.75:51.65
  const upper=new Joint(palette), lower=new Joint(palette,V(0,-l1))
  const cap=new Joint(palette)
  const thigh=front?null:new Joint(palette)
  const ankle=new Joint(palette,V(0,-l2)), pawBone=new Joint(palette)
  const knee=new Joint(palette,V(0,-l1)),wrist=new Joint(palette,V(0,-l2))
  const chain=[ [-6,cap],[5,upper],[l1-6,upper],[l1,knee],[l1+5,lower],[l2-4,lower],[l2,wrist],[l2+3,ankle] ]
  const pigment=(p,n)=>{
    const d=-p.y
    const stripe=(front?.54:-1.1)*p.x-s*1.36*p.z+Math.sin(p.x*3.8+d)*.9
    const tan=smooth(front?12:19,front?28:37,d+stripe)
    const sock=smooth(l3-14,l3-2,d+.51*stripe)
    const inside=smooth(-.2,-3.1,p.z*s)*smooth(7,26,d)
    const tint=shade(black,buff,Math.max(tan,inside*.95))
    return shade(tint,white,Math.max(sock,.33*inside))
  }
  // Turn the longitudinal sweep so +X in the profile points down the limb.
  const sections=profile.map(([d,h,w,x,z])=>{
    // The doodle clip leaves his ankles nearly as full as his forearms.
    const cuff=dutch||ziggy?smooth(3,l2-2,d)*smooth(l3+1.3,l3-1,d):0
    return [d,x,h+1.24*cuff,w+1.41*cuff,0,s*z]
  })
  mesh.loft(sections,{
    sides:lady?48:36,rows:lady?109:(profile.length-1)*4,
    color:lady?stocking(front,s):molly?p=>V(228-84*smooth(l2-5,l3,-p.y)):pigment,
    finish:molly?-2:0,weights:p=>jointsAt(chain,-p.y),
    fur:lady?p=>.49+smooth(l2,11,-p.y)*(.76+1.21*smooth(0,-3,p.x)):
      molly?.29:p=>.42+.79*smooth(l2,0,-p.y),comb:V(-.28,-1),density:10.3,
    ...dutch&&cuffs,
    ...ziggy&&feathers
  },p=>V(p.y*(molly?.91:1),-p.x,p.z*(molly?.94:1)))
  // Preserve the volume of the hamstrings through a deep stifle bend.
  if(thigh)mesh.oval(V(),lady?V(8.16,13.42,5.08):V(8.72,13.68,5.51),{
    joint:thigh,sides:40,rows:32,density:11,fur:lady?p=>.55+1.65*smooth(-2.6,.1,s*p.z):molly?.4:1.23,comb:V(-.6,-1),
    finish:molly?-2:0,color:lady?p=>breeches(p,s):molly?V(220):p=>shade(black,buff,smooth(6,12,-p.y*.74-s*p.z-p.x*.46)*.72),
    ...dutch&&cuffs,
    ...ziggy&&feathers
  })
  if(ziggy)fringe(mesh,chain,front,s,l3)
  paw(mesh,pawBone,front,s,id)

  return function moveLeg(root,goal) {
    const {foot,yaw,angle,spread,toe,turn,roll}=goal
    const {knee:k,wrist:w}=solveLeg(root,foot,front,yaw,angle,spread)
    if(goal.markers) {
      const {knee,wrist,weight}=goal.markers
      k.lerp(knee,weight)
      w.lerp(wrist,weight)
    }
    if(goal.fold) k.lerp(goal.fold.point,goal.fold.weight)
    const qa=segmentRotation(root,k,yaw)
    const qb=segmentRotation(k,w,yaw)
    const qc=segmentRotation(w,foot,yaw)
    const fold=smooth(front?21:23,front?11:9,root.y)
    cap.set(root.clone().add(V(0,0,-s*fold*2.85)),qa.clone().slerp(angles(yaw),.23+.48*fold))
    if(thigh){
      const seat=fold*smooth(9.6,5.5,Math.abs(k.z-root.z))
      const center=between(root,k,.27+.095*fold+.085*seat).add(V(-1.16,fold*.71,(-.77+1.48*fold+.72*seat)*s))
      const swing=qa.clone().slerp(angles(yaw),.21+.057*fold)
      thigh.set(center,swing,V(.96+.09*fold,.98+.08*fold+.155*seat,1+.12*fold+.025*seat))
    }
    upper.set(root,qa,V(1,root.distanceTo(k)/l1,1))
    lower.set(k,qb,V(1,k.distanceTo(w)/(l2-l1),1))
    ankle.set(w,qc,V(1,w.distanceTo(foot)/(l3-l2),1))
    knee.set(k,qa.clone().slerp(qb,.5))
    wrist.set(w,qb.clone().slerp(qc,.5))
    pawBone.set(foot,angles(yaw+turn,toe,roll))
    return {root,knee:k,wrist:w,foot}
  }
}
