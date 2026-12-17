// Importer for the 120 Hz BVHs from Han et al., doi:10.6084/m9.figshare.24968946.
// These files supply *absolute local translations*, even on non-root joints.
// Adding BVH OFFSET to them would double bone lengths.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { readdirSync } from 'node:fs'
import { Euler, Quaternion } from 'three'
import { V, rad, angles, rotated, toward, between } from '../src/math.js'

export const rate=120
export const heading=v=>Math.atan2(v.z,v.x)/rad
export const lift=v=>Math.atan2(v.y,Math.hypot(v.x,v.z))/rad
export function load(file) {
  const [skeleton, motion]=readFileSync(file,'utf8').split(/MOTION\s*Frames:\s*/)
  const bones=[],stack=[]
  let name
  for(const line of skeleton.split(/\r?\n/)) {
    const [cmd,tag]=line.trim().split(/\s+/)
    if(cmd==='ROOT')name='Root'
    if(cmd==='JOINT')name=tag.replace(/^b_+|^Bip01_/,'')
    if(cmd==='End')name=null
    if(cmd==='{'){
      const parent=stack.at(-1)
      if(name)bones.push({name,parent})
      stack.push(name)
    }
    if(cmd==='}')stack.pop()
    if(cmd==='CHANNELS'&&tag!=='6')throw new Error('Unexpected BVH layout')
  }
  const [size,timing,...data]=motion.trim().split(/\r?\n/)
  if(Math.abs(Number(timing.split(':')[1])*rate-1)>.001||+size!==data.length) throw new Error('Unexpected sample count')
  const pose=id=>{
    const values=data[id].trim().split(/\s+/).map(Number)
    const positions={},rotations={}
    let i=0
    for(const {name,parent} of bones){
      const p=V(values[i],values[i+1],values[i+2])
      const q=new Quaternion().setFromEuler(new Euler(values[i+4]*rad,values[i+5]*rad,values[i+3]*rad,'ZXY'))
      if(parent){
        q.premultiply(rotations[parent])
        p.applyQuaternion(rotations[parent]).add(positions[parent])
      }
      positions[name]=p
      rotations[name]=q
      i+=6
    }
    return positions
  }
  return {size:data.length,pose}
}
export function relative(p){
  const center=between(p.Hips,p.Spine3)
  const yaw=heading(toward(p.Hips,p.Spine3))
  const q=angles(-yaw)
  const local={}
  for(const [key,point] of Object.entries(p))local[key]=rotated(toward(center,point),q)
  return {center,yaw,local}
}
const number=x=>x.toFixed(1).padStart(6)
export function inspect(file,from=0,to,every=12) {
  const {size,pose}=load(file)
  console.log(file,size)
  if(!(to>from)){
    const p=pose(from)
    const {local}=relative(p)
    for(const key in p) {
      if(key.includes('Tail')||key.includes('Armor'))continue
      console.log(key.padEnd(17),...p[key].toArray().map(number),' | ',...local[key].toArray().map(number))
    }
    return
  }
  console.log('frame | trajectory x z yaw | hip spine arm head heights | RH LF LH RF paw heights | right X front/hind')
  for(let i=from;i<Math.min(to,size);i+=every){
    const p=pose(i)
    const {center,yaw,local:l}=relative(p)
    console.log(String(i).padStart(5),...[center.x,center.z,yaw,p.Hips.y,p.Spine3.y,p.RightArm.y,p.Head.y,
      p.RightToe.y,p.LeftFinger.y,p.LeftToe.y,p.RightFinger.y,l.RightFinger.x,l.RightToe.x].map(number))
  }
}
function survey(dir) {
  for(const file of readdirSync(dir).filter(name=>name.endsWith('.bvh'))){
    const {pose,size}=load(dir+'/'+file)
    let hip=Infinity, snout=Infinity, maximum=0, turn=0, speed=0, skip=0
    let atHip,atHead,atHigh,atTurn,atSkip
    let prior
    for(let i=0;i<size;i+=6){
      const p=pose(i)
      if(p.Hips.y<hip){hip=p.Hips.y;atHip=i}
      if(p.HeadNub.y<snout){snout=p.HeadNub.y;atHead=i}
      if(p.Head.y>maximum){maximum=p.Head.y;atHigh=i}
      const air=Math.min(p.LeftToe.y,p.RightToe.y,p.LeftFinger.y,p.RightFinger.y)
      if(air>skip){skip=air;atSkip=i}
      const f=relative(p)
      if(prior) {
        const d=Math.abs(((f.yaw-prior.yaw+540)%360)-180)*20
        if(d>turn){turn=d;atTurn=i}
        speed=Math.max(speed,prior.center.distanceTo(f.center)*20)
      }
      prior=f
    }
    const at=(v,i)=>Math.round(v)+'@'+i
    console.log(file.slice(4,-4),size,'low',at(hip,atHip),'sniff',at(snout,atHead),'up',at(maximum,atHigh),'air',at(skip,atSkip),'turn',at(turn,atTurn),'max',Math.round(speed))
  }
}
// Locate stationary beats and measure how much ground (or turning) is
// covered in the two seconds beforehand.
function stops(dir,filter='') {
  for(const file of readdirSync(dir).filter(name=>name.endsWith('.bvh')&&name.includes(filter))){
    const {pose,size}=load(dir+'/'+file)
    const path=[]
    let last=-300
    for(let i=0;i<size;i+=12) {
      const p=pose(i)
      const f=relative(p)
      const prior=path.at(-1)
      const d=prior?prior.center.distanceTo(f.center):0
      const turn=prior?(f.yaw-prior.yaw+540)%360-180:0
      path.push({i,hip:p.Hips.y,head:p.Head.y,center:f.center,yaw:f.yaw,d,turn})
      if(path.length<26)continue
      const end=path.at(-6)
      if(end.i<last+240||path.slice(-5).some(a=>a.d>1.6))continue
      const segment=path.slice(-26,-5)
      const start=segment[0]
      const distance=start.center.distanceTo(end.center)
      if(distance<40)continue
      const arc=segment.reduce((sum,a)=>sum+Math.abs(a.turn),0)
      console.log(file.slice(4,-4),start.i,end.i,'travel',Math.round(distance),'turn',Math.round(arc),'speed',Math.round(start.d*10),'hip',Math.round(end.hip),'head',Math.round(end.head))
      last=end.i
    }
  }
}
function turns(dir) {
  for(const file of readdirSync(dir).filter(name=>name.endsWith('.bvh'))){
    const {pose,size}=load(dir+'/'+file)
    const path=[]
    let total=0
    for(let i=0;i<size;i+=6){
      const {center,yaw}=relative(pose(i))
      if(i>0)total+=(yaw-path.at(-1).yaw+540)%360-180
      path.push({center,yaw,total,i})
    }
    let best=Infinity,choice
    for(let i=0;i<path.length;i++) {
      const start=path[i]
      let far=0
      for(let j=i+1;j<Math.min(i+100,path.length);j++){
        const end=path[j], delta=end.total-start.total
        const movement=start.center.distanceTo(end.center)
        far=Math.max(far,movement)
        if(Math.abs(delta)<335)continue
        const score=far+movement
        if(score<best){ best=score;choice=[start.i,end.i,delta,far,movement].map(Math.round) }
        break
      }
    }
    if(choice)console.log(file.slice(4,-4),...choice)
  }
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
  if(process.argv[2]==='survey') survey(process.argv[3])
  else if(process.argv[2]==='stops') stops(process.argv[3],process.argv[4])
  else if(process.argv[2]==='turns') turns(process.argv[3])
  else inspect(process.argv[2],...process.argv.slice(3).map(Number))
}
