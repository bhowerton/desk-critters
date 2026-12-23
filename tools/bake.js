// Rebuild the pets' marker tracks from the original CC BY 4.0 BVHs.
// See desktop/credits.txt for attribution and CONTRIBUTING.md for the import command.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { load, heading, rate } from './motion.js'
import { V, angles, between, toward, smooth, clamp } from '../src/math.js'

const source=process.argv[2]||'review/capture/raw_bvh_data'
const scale=.78
const skip=3
const selections={
  // name: [recording, first frame, last frame, world rotation]
  greet:['play_002',3594,3978,177],
  sit:['star_walk_001',7224,7656,-15],
  spin:['play_001',1398,1602,-101],
  leap:['play_002',2892,3177,-47],
  walk:['zig_walk_001',204,330,83],
  trot:['quad_run_001',279,384,-110],
  gallop:['fast_run_02_005',2220,2292,79]
}
const legs=['Right','Left','Right','Left'].map((side,i)=>(
  i<2?['Arm','ForeArm','Hand','Finger']:['LegUpper','Leg','Leg1','Ankle']
).map(j=>side+j))

function extract(p) {
  const hip=p.Hips
  const chest=between(p.LeftClav,p.RightClav)
  return [hip,chest,p.Spine1,p.Spine3,p.Head,p.HeadNub,
    ...legs.flatMap((keys,i)=>{
      const [root,joint,wrist,paw]=keys.map(k=>p[k])
      // The rear ankle is the heel of the paw. Move toward the pad, staying
      // clear of the end effectors that can point up as the hock folds.
      const pad=i<2?paw:between(paw,i===2?p.RightToe:p.LeftToe,.22)
      return [root,joint,wrist,pad]
    })]
}

function pin(track,index,fore) {
  // Mark stationary intervals before changing the trajectory. Lock each
  // support to one world point and ease into the lock at the contact edges.
  const feet=track.map(row=>row[index])
  const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  const speed=feet.map((p,i)=>horizontal(feet[Math.max(i-1,0)],feet[Math.min(i+1,feet.length-1)])*rate/(2*skip))
  const grounded=feet.map((p,i)=>p.y<5.2&&speed[i]<23)
  for(let i=0;i<feet.length;i++){
    if(!grounded[i])continue
    const first=i
    while(grounded[i+1]&&horizontal(feet[first],feet[i+1])<3.4)i++
    if(i-first<2)continue
    const anchor=V()
    for(let k=first;k<=i;k++)anchor.add(feet[k])
    anchor.multiplyScalar(1/(i-first+1))
    anchor.y=2.6
    for(let k=Math.max(first-2,0);k<=Math.min(i+2,feet.length-1);k++){
      const weight=smooth(first-3,first,k)*smooth(i+3,i,k)
      feet[k].lerp(anchor,weight)
    }
  }
  for(let i=0;i<feet.length;i++) {
    const p=feet[i]
    const lift=smooth(23,98,speed[i])*smooth(1.9,4.89,p.y)
    // Paw height is the centre of Stella's pads above the ground. Keep the
    // curl visible when a fast toe would otherwise graze the floor.
    p.y=Math.max(2.6+(fore?3.2:2.5)*lift,2.6+Math.max(0,p.y-2.6)*smooth(3.18,5.77,p.y))
  }
}

function bake([file,from,to,rotation]) {
  const capture=load(join(source,'dog_'+file+'.bvh'))
  const origin=extract(capture.pose(to))
  const zero=between(origin[0],origin[1])
  zero.y=0
  const q=angles(rotation)
  const frames=[]
  for(let i=from;i<=to;i+=skip){
    // Filter marker jitter before decimating 120 Hz to 40 Hz.
    const weights=[1,4,7,10,7,4,1]
    const row=[]
    for(const [j,w] of weights.entries()){
      const points=extract(capture.pose(clamp(i+j-3,0,capture.size-1)))
      points.forEach((p,k)=>(row[k]??=V()).addScaledVector(p,w/34))
    }
    for(const p of row)p.sub(zero).applyQuaternion(q).multiplyScalar(scale)
    frames.push(row)
  }
  for(const index of [9,13,17,21])pin(frames,index,index<14)
  if(file==='play_002'){
    const end=frames.at(-1)
    for(const index of [9,13,17,21]){
      if(end[index].y>5)throw new Error('Clip ends mid-step at frame '+to)
      for(let i=frames.length-9;i<frames.length;i++){
        const p=frames[i][index]
        p.y+=(2.6-p.y)*smooth(frames.length-9,frames.length-1,i)
      }
    }
  }

  let yaw=0
  return frames.map(points=>{
    const root=between(points[0],points[1])
    root.y=0
    const direction=heading(toward(points[0],points[3]))
    yaw+=((direction-yaw)%360+540)%360-180
    const inverse=angles(-yaw)
    const coords=points.flatMap(p=>p.sub(root).applyQuaternion(inverse).toArray())
    return [root.x,root.z,yaw,...coords].map(v=>Math.round(v*100))
  })
}

const data={fps:rate/skip,source:'Han et al. CC BY 4.0, doi:10.6084/m9.figshare.24968946.v1. Retargeted excerpts.'}
for(const [name,selection] of Object.entries(selections))data[name]=bake(selection)
writeFileSync(new URL('../assets/motion.json',import.meta.url),JSON.stringify(data)+'\n')
