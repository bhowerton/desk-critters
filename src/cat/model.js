import * as THREE from 'three'
import { V, X, Joint, tau, angles, rad, between, toward, unit, smooth } from '../math.js'
import { Sculpt, color, jointsAt } from '../sculpt.js'
import { coat } from '../coat.js'
import { feet } from '../legs.js'
import { catHead } from './head.js'
import { catLeg } from './legs.js'
import { coats } from './coats.js'
import { catScale } from './pose.js'

const {cos,sin,atan2,hypot}=Math
const silver=color(0xd9d5d1)
const blue=color(0x1177cd)

function collar(mesh,palette,chain,longhair){
  const at=x=>jointsAt(chain,x)
  mesh.loft([[30.26,0,6.21,5.94],[30.36,0,6.32,6],[30.89,0,6.28,5.97],
    [31.51,0,6.21,5.88],[31.57,0,6.11,5.8]],{
    weights:p=>at(p.x),sides:56,color:(p,n,t)=>color(longhair?0x264665:t<.15||t>.85?0x77518c:0xb797d9)
  })
  const tag=new Joint(palette)
  // The strap emerges through the mane. Shorten it as he tucks in his chin.
  const strap=longhair?new Joint(palette):null
  if(strap)mesh.oval(V(0,1.57),V(.24,1.94,.49),{joint:strap,color:color(0x254365)})
  const ring=Array.from({length:21},(_,i)=>V(.17,-.58+.87*cos(tau*i/20),.63*sin(tau*i/20)))
  mesh.line(ring,.115,{joint:tag,color:silver,finish:2})
  if(longhair)starTag(mesh,tag)
  else pawTag(mesh,tag)
  const [a,b,w]=at(30.84)
  return (p,yaw,slope)=>{
    const atNeck=m=>V(30.84,longhair?-9.34+3.38*p.curl:-6.4,0).applyMatrix4(m)
    const hook=between(atNeck(palette[a]),atNeck(palette[b]),w)
    strap?.set(hook,angles(yaw,slope),V(1,1-.82*p.curl,1))
    tag.set(hook,angles(yaw+6,Math.max(7,85-slope)*(longhair?.62:.94)+p.tag,p.tag*.65))
  }
}

function starTag(mesh,tag){
  mesh.loft([[0,-3,.03,.03],[.08,-3,1.55,1.55],[.3,-3,1.58,1.58],
    [.39,-3,1.42,1.42],[.42,-3,.03,.03]],{
    joint:tag,sides:70,finish:2,color:(p,n,t)=>t>.53?color(0x15558c):silver
  },(p,t,a)=>{
    const r=.84+.26*cos(a*5)
    return V(p.x,(p.y+3)*r-3,p.z*r)
  })
}

function pawTag(mesh,tag){
  mesh.loft([[-.1,-3,.1,.1],[0,-3,1.85,1.85],[.15,-3,1.99,1.99],[.31,-3,1.93,1.93],
    [.39,-3,1.76,1.76],[.45,-3,.02,.02]],{joint:tag,color:silver,sides:56,finish:2})
  const enamel={joint:tag,color:blue,finish:2}
  mesh.oval(V(.45,-3.42),V(.125,.72,.82),enamel)
  for(const s of [-1,1]){
    mesh.oval(V(.437,-3.72,.53*s),V(.133,.48,.53),enamel)
    mesh.oval(V(.425,-2.04,s*.43),V(.132,.51,.345),enamel,angles(0,0,s*13))
    mesh.oval(V(.41,-2.59,s*1.19),V(.121,.45,.318),enamel,angles(0,0,s*29))
  }
}

function tail(mesh,palette,{tail:paint,longhair}){
  const count=16, length=38
  const chain=Array.from({length:count+1},(_,i)=>{
    const d=length*i/count
    return [d,new Joint(palette,V(d))]
  })
  mesh.loft([[0,0,1.29,1.25],[2,0,2.13,2.12],[6,0,2.36,2.36],
    [13,0,2.34,2.34],[20,0,2.29,2.29],[28,0,2.2,2.2],
    [34,0,2.04,2.04],[36.66,0,1.76,1.76],[37.66,0,1.14,1.14],[38,0,.07,.07]],{
    rows:104,sides:28,color:paint,weights:p=>jointsAt(chain,p.x),
    fur:longhair?p=>2.94+3.19*smooth(0,16,p.x):.78,comb:V(1),drape:longhair&&V(.32),density:longhair?14:20
  },longhair?p=>{
    const depth=1.19+.68*smooth(0,14,p.x)-.47*smooth(28,38,p.x)
    return V(p.x,p.y*depth,p.z*depth)
  }:undefined)
  return (p,base)=>{
    const curve=new THREE.CatmullRomCurve3([base,...p.tail])
    curve.arcLengthDivisions=64
    const points=curve.getSpacedPoints(count)
    // Transport the cross-section along the curve. Rebuilding every
    // section from world up would flip a vertical, question-mark tail.
    const q=new THREE.Quaternion()
    let previous=X
    for(let i=0;i<=count;i++){
      const tangent=unit(toward(points[Math.max(0,i-1)],points[Math.min(count,i+1)]))
      q.premultiply(new THREE.Quaternion().setFromUnitVectors(previous,tangent))
      chain[i][1].set(points[i],q)
      previous=tangent
    }
  }
}

// Distances along the spine with vertical and lateral radii. The long
// section under the ribs stays soft as she flexes into a crescent.
const outline=[
  [-8.67,.04,.04],[-7.84,4.05,3.32],[-5.56,6.92,6.01],[-2,8.42,7.16],
  [2,8.89,7.59],[6,8.71,7.65],[10,8.86,7.67],[15,9.04,7.79],
  [19,9.14,7.87],[22,8.81,7.52],[24,8.46,7.08],[26,7.99,6.59],
  [28.51,6.73,6.02],[31.56,5.87,5.71],[34.8,5.31,5.36],[37,4.37,4.36],[39,.05,.05]
]
function spine(mesh,palette,style){
  const {longhair,calico}=style
  const chain=[0,6,12,18,24,27.3,30.6,34,37].map(d=>[d,new Joint(palette,V(d))])
  const profile=outline.map(([d,h,w])=>{
    if(calico){
      // Clio is widest at the haunches, with a slight tuck behind the ribs.
      const hips=smooth(-8,2,d)*smooth(21,8,d)
      const waist=smooth(2,10,d)*smooth(20,10,d)
      const ribs=smooth(9,19,d)*smooth(31,24,d)
      return [d,.1*hips+.24*waist,h+.21*hips-.48*waist-.53*ribs,w+hips-.34*ribs]
    }
    const undercoat=longhair?smooth(-8,1,d)*smooth(30,21,d):0
    const ruff=longhair?smooth(19,28,d)*smooth(36,31,d):0
    return [d,-.42*ruff,h+.54*undercoat+1.49*ruff,w+.76*undercoat+2.93*ruff]
  })
  mesh.loft(profile,{
    rows:93,sides:68,color:style.body,weights:p=>jointsAt(chain,p.x),
    // Longer, parted locks at the bib taper off under the turning head.
    fur:longhair?({x,y,z})=>{
      const skirt=smooth(6,-5,y)
      const bib=smooth(18,28,x)*(2.06+.94*cos(1.78*z+.13*x))
      return .56+smooth(34,29,x)*(2.52+1.54*skirt+bib)
    }:p=>.94+.39*smooth(-1,-6,p.y),
    comb:longhair?({x,z})=>V(-1,-.72+.43*smooth(13,28,x),
      .24*sin(x*1.4+z)+smooth(20,29,x)*(.14*z-.54*sin(1.78*z+.13*x))):V(-1,-.5),
    drape:longhair&&V(-.56,-.29),density:longhair?16:21
  })
  const necklace=calico?null:collar(mesh,palette,chain,longhair)
  const moveTail=tail(mesh,palette,style)
  return p=>{
    const {hip,mid,shoulder,head}=p
    const midpoint=(a,b,c)=>between(a,b).addScaledVector(toward(c,b),.07)
    const points=[hip,midpoint(hip,mid,between(hip,shoulder)),mid,midpoint(shoulder,mid,between(hip,shoulder)),
      shoulder,between(shoulder,head,.24),between(shoulder,head,.5),between(shoulder,head,.77),head]
    points[1].addScaledVector(V(-2.37,0,-1.31),p.curl)
    points[3].addScaledVector(V(1.15,0,-1.51),p.curl)
    const rotations=[]
    for(const [i,[d,joint]] of chain.entries()){
      const dir=toward(points[Math.max(i-1,0)],points[Math.min(i+1,points.length-1)])
      const yaw=atan2(dir.z,dir.x)/rad
      const slope=atan2(dir.y,hypot(dir.x,dir.z))/rad
      const rotation=angles(yaw,slope)
      const breath=p.breath*.026*smooth(0,15,d)*smooth(34,21,d)
      joint.set(points[i],rotation,V(1,1+breath,1+breath))
      rotations.push(rotation)
      if(i===chain.length-1)necklace?.(p,yaw,slope)
    }
    moveTail(p,chain[0][1].place(V(-6.56,3.77)))
    p.back=rotations[0]
    p.front=rotations[4]
  }
}

export function makeCat(density,id='clementine'){
  const style=coats[id]
  const scale=catScale(id)
  const palette=[],volumes=Array.from({length:12},()=>new THREE.Vector4())
  const mesh=new Sculpt(density,style.contrast)
  const moveBody=spine(mesh,palette,style)
  const legs=feet.map(leg=>catLeg(mesh,palette,leg,style))
  const head=catHead(mesh,palette,style)
  const group=new THREE.Group()
  group.scale.setScalar(scale)
  group.add(mesh.build(coat(palette,volumes,false,!style.calico)),head.eyes)
  function pose(p){
    moveBody(p)
    head.update(p)
    const frames=legs.map((move,i)=>move(p,feet[i].front?p.front:p.back))
    group.updateMatrixWorld(true)
    const sphere=(i,point,r)=>volumes[i].set(...point.clone().applyMatrix4(group.matrixWorld),r*scale)
    sphere(0,p.hip,6.7)
    sphere(1,p.mid,7)
    sphere(2,p.shoulder,6.1)
    sphere(3,between(p.shoulder,p.head),4.6)
    sphere(4,p.head,4.74)
    sphere(5,p.tail[3],2.1)
    frames.forEach(({knee},i)=>sphere(6+i,knee,i<2?1.97:3.29))
    sphere(10,frames[0].foot,1.95)
    sphere(11,frames[1].foot,1.95)
    const contacts=style.longhair?[p.tail[2],p.tail[4]]:undefined
    return {hip:p.hip,shoulder:p.shoulder,head:p.head,legs:frames,contacts}
  }
  return {id,group,pose}
}
