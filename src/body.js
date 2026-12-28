import * as THREE from 'three'
import roster from '../desktop/roster.cjs'
import { V, Joint, angles, rotated, toward, between, smooth, peak, spot } from './math.js'
import { color, shade, jointsAt, Sculpt } from './sculpt.js'
import { coat } from './coat.js'
import { makeEyes } from './eyes.js'
import { sculptHead } from './head.js'
import { feet, footRest, attachment, makeLeg } from './legs.js'
import { collar, pointerProfile, shortTail } from './molly.js'
import { ladyProfile, ladyCoat, layCoat, feathering, plume } from './lady.js'
import { doodleProfile, fleece, chainCollar, flagTail } from './dutch.js'
import { doodleHead } from './dutch-head.js'
import { brush, shaggy, shaggyProfile, silverTag, skirt } from './ziggy.js'
import { ziggyHead } from './ziggy-head.js'

const black = color(0x1a191d), bisque=color(0xe6b282), ivory=color(0xffedcf)
const pelvis=V(-21,45.1), ribs=V(19,43.25), neck=V(22,47.4)
const skull=V(37.7,66.1)
const arch=[
  [-32.4,42,.05,.05,0],[-31.34,42.7,5.7,4.1,0],[-28,43.65,9.76,7.55,0],
  [-22.7,44.3,11.54,9.36,0],[-16,45.2,11.18,9.63,0],
  [-10,45.48,10.67,9.34,0],[-4.1,44.63,11.36,9.28,0],
  [6.26,43.04,12.94,10.71,0],[12.8,42.52,13.86,11.35,.096],
  [18.89,42.99,14.52,11.35,.337],[23.15,45.19,14.02,10.64,.55],
  [26.04,49.6,12.27,9.4,.704],[28.1,54.82,10.38,8.51,.84],
  [31,59.9,9.09,7.64,.97],[34.6,63.47,7.79,7.21,.95],
  [37.23,65.91,6.29,5.99,.87],[39.27,67.55,.08,.05,.88]
]
function torso(mesh,palette,id){
  const molly=id==='molly',lady=id==='lady',dutch=id==='dutch',ziggy=id==='ziggy'
  const rump=new Joint(palette,pelvis), chest=new Joint(palette,ribs)
  const spine=new Joint(palette,between(pelvis,ribs))
  const throat=new Joint(palette,neck), poll=new Joint(palette,skull)
  const chain=[[3,rump],[6.23,spine],[8.34,chest],[9.15,chest],[12.59,throat],[15.5,poll]]
  const profile=dutch?doodleProfile(arch):ziggy?shaggyProfile(arch):molly?pointerProfile(arch):lady?ladyProfile(arch):arch
  mesh.loft(profile,{
    sides:lady?92:60,rows:lady?98:(arch.length-1)*4,
    weights:(p,n,t)=>jointsAt(chain,t*(arch.length-1)),
    finish:molly?-1:0,
    color:lady?ladyCoat:molly?(p,n,t,a)=>V((183+46*smooth(-2,19,p.x)-77*smooth(.45,1,Math.cos(a)))*smooth(.975,.813,t)):(p,n,t,a)=>{
      const z=Math.abs(p.z)
      const under=smooth(-.54,-.95,Math.cos(a))*(.25+.045*Math.sin(z*5))
      const mottling=Math.sin(p.y*4+Math.sin(p.z*5))*Math.sin(p.z*11)
      const stripe=spot((p.y-35.45-.45*z-.45*mottling)/1.72,(p.x-32)/4.8)*smooth(-1,4,z)*1.4
      const collar=smooth(.626,.772,t)*smooth(-.69,-.965,Math.cos(a)+.066*mottling+.18*peak((t-.69)/.07))
      const lower=under*smooth(7,-9,p.x)
      const c=shade(black,bisque,Math.max(stripe,collar,lower))
      return shade(c,ivory,collar*.92)
    },
    density:11.8,comb:lady?layCoat:(p,n,t)=>V(-1,-.4-smooth(.38,.8,t)*1.45,.036*p.z),
    fur:lady?feathering:molly?.42:(p,n,t)=>1.45+1.28*peak((t-.715)/.128),
    ...dutch&&fleece,
    ...ziggy&&shaggy
  })
  if(dutch)chainCollar(mesh,profile,chain)
  if(ziggy)skirt(mesh,profile,chain)
  const band=ziggy?silverTag(mesh,palette,profile,chain):(molly||lady)&&collar(mesh,palette,profile,chain,lady)
  let tail
  if(dutch||ziggy)tail=flagTail(mesh,palette,rump,ziggy?brush:undefined)
  else if(lady)tail=plume(mesh,palette,rump)
  else if(molly)tail=shortTail(mesh,palette,rump)
  else {
    const nub=new Joint(palette,V(-29.54,51))
    mesh.loft([[-32.95,47.83,.04,.05],[-32.46,48.43,1.28,1.18],
      [-31.25,49.55,1.66,1.67],[-29.4,50.83,1.46,1.51],[-27.88,51.6,.14,.21]],
      {joint:nub,color:black,comb:V(-1,-1),fur:.58})
    tail=({back,wag})=>nub.set(rump.place(nub.origin),back.clone().multiply(angles(wag,-3)))
  }
  return (pose,p,q)=>{
    const {hip,shoulder,back,front,breath,arc}=pose
    rump.set(hip,back)
    const mid=between(hip,shoulder).add(arc)
    const dq=back.clone().slerp(front,.5)
    spine.set(mid,dq,V(1,1+breath*.018,1+breath*.027))
    chest.set(shoulder,front,V(1,1+breath*.026,1+breath*.033))
    const root=chest.place(neck)
    const axis=toward(root,p)
    const tilt=new THREE.Quaternion().setFromUnitVectors(toward(neck,skull).normalize(),axis.normalize())
    throat.set(root,tilt)
    poll.set(p,q)
    if(band)band(pose,axis)
    return {mid,contacts:tail(pose)}
  }
}

export function restPose(){
  return {
    hip:pelvis.clone(),shoulder:ribs.clone(),arc:V(),
    back:angles(),front:angles(),roll:0,headPitch:0,headYaw:0,
    neckLift:53.18,neckYaw:0,neckTuck:0,earL:0,earR:0,lookX:0,lookY:0,brow:0,
    blink:0,open:0,pant:0,breath:0,wag:0,tail:-36,
    legs:feet.map(leg=>({
      foot:footRest(leg),yaw:0,angle:leg.front?9:12,toe:0,turn:leg.s*3,spread:leg.s*.035,roll:0,
      shift:V()
    }))
  }
}

export function headFrame(pose){
  const {shoulder,front,neckLift,neckYaw,headYaw,headPitch,roll}=pose
  const origin=shoulder.clone().add(rotated(toward(ribs,neck),front))
  const q=angles(headYaw,headPitch,roll)
  const stem=rotated(V(19.7-(pose.neckTuck||0)),angles(neckYaw,neckLift))
  const p=origin.add(stem).add(rotated(V(3.3,2.08),q))
  return {p,q}
}

export function makeStella(density=1){
  return makeDog('stella',density)
}

export function makeDog(id,density=1){
  const molly=id==='molly',dutch=id==='dutch',ziggy=id==='ziggy'
  const scale=roster.dogScale(id)
  const palette=[]
  const volumes=Array.from({length:12},()=>new THREE.Vector4())
  const sculpt=new Sculpt(density,dutch?.42:1)
  const trunk=torso(sculpt,palette,id)
  const legs=feet.map(def=>makeLeg(sculpt,palette,def,id))
  const head=dutch?doodleHead(sculpt,palette):ziggy?ziggyHead(sculpt,palette):sculptHead(sculpt,palette,id)
  const skin=sculpt.build(coat(palette,volumes,{molly,curly:dutch,shaggy:ziggy}))
  const eyes=makeEyes(id)
  const group=new THREE.Group()
  group.scale.setScalar(scale)
  group.add(skin,eyes.group)
  function poseDog(pose){
    const {hip,shoulder,back,front}=pose
    if(dutch)skin.material.uniforms.flutter.value=.029*(pose.earSwing||0)
    const {p,q}=headFrame(pose)
    const {mid,contacts}=trunk(pose,p,q)
    head(p,q,pose)
    eyes.update(p,q,pose)
    const legFrames=legs.map((solve,i)=>{
      const {front:f}=feet[i]
      const root=(f?shoulder:hip).clone()
      const offset=attachment(feet[i])
      root.add(rotated(offset,f?front:back)).add(pose.legs[i].shift)
      return solve(root,pose.legs[i])
    })
    group.updateMatrixWorld(true)
    const sphere=(index,center,r)=>volumes[index].set(...center.clone().applyMatrix4(group.matrixWorld),r*scale)
    sphere(0,hip,9); sphere(1,mid,10); sphere(2,shoulder,11)
    sphere(3,between(shoulder,p,.51),8); sphere(4,p,7)
    sphere(5,p.clone().add(rotated(V(11,-2),q)),3.7)
    legFrames.forEach(({knee},i)=>sphere(6+i,knee,i<2?3.3:5))
    sphere(10,legFrames[0].foot,3)
    sphere(11,legFrames[1].foot,3)
    return {hip,shoulder,head:p,legs:legFrames,contacts}
  }
  return {id,group,pose:poseDog}
}
