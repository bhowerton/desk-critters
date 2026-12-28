import { V, Joint, angles, mix, peak, rad, rotated, smooth, spline, tau } from './math.js'
import { color, shade, jointsAt } from './sculpt.js'

const {sin,cos,PI}=Math
export const milk=color(0xf8f6f0),cream=color(0xeadcc8)

// Dutch has a deep chest, a small tuck behind the ribs, and a fairly
// uniform clip over the body. Leave the cuffs and the bib a little longer.
export function doodleProfile(arch){
  return arch.map(([x,y,h,w,k],i)=>{
    const neck=peak((i-11.4)/2.46),tuck=peak((i-5)/1.74)
    return [x,y+.84*tuck,h*(1.04+.055*neck)-.81*tuck,w*(1.03+.096*neck-.061*tuck),k]
  })
}

export const fleece={
  sides:88,rows:101,finish:-1,curl:1,density:5,
  color:(p,n)=>shade(milk,cream,.12+.19*smooth(.15,-.83,n.y)),
  fur:(p,n,t)=>1.87+.83*peak((t-.7)/.14),
  comb:(p,n,t)=>V(-1,-.47-1.4*smooth(.36,.82,t),.06*p.z)
}

export const cuffs={
  color:milk,fur:1.71,comb:V(-.12,-1),density:5.7,curl:.81,finish:-1
}

// Narrow alternating links sit in the coat, bound to the same neck
// sections as the wool. A few catch the light when he lifts his chin.
export function chainCollar(mesh,profile,chain){
  const silver=color(0xa3a3ad)
  const count=42
  for(let i=0;i<count;i++){
    const section=12.14+.3*cos(tau*i/count)
    const [x,y,h,w,k]=spline(profile,section/(profile.length-1))
    const link=Array.from({length:15},(_,j)=>{
      const u=tau*j/14,a=tau*(i+.74*cos(u))/count
      const rise=.51*sin(u),lift=.49+(i%2?rise:.13*rise)
      const offset=i%2?.19*rise:rise
      const r=(h+lift)*cos(a)
      return V(x-r*sin(k)+offset*cos(k),y+r*cos(k)+offset*sin(k),(w+lift)*sin(a))
    })
    mesh.line(link,.132,{rows:14,sides:5,color:silver,finish:2,weights:jointsAt(chain,section)})
  }
}

const plume=[[-3,0,.1,.1],[0,0,2.83,2.6],[6,-.11,3.1,2.98],[14,-.43,3.8,3.5],
  [23,-.7,4.75,4.23],[29,-.81,4.28,3.88],[35,-.6,3.39,2.8],[39,-.32,1.8,1.49],[42,0,.08,.07]]
// A high tail folds forward at the tip. For a sit or a nap, unroll it
// joint by joint into a soft sweep along the ground beside his haunch.
export function flagTail(mesh,palette,rump,{profile=plume,feather,...style}={}){
  const bones=Array.from({length:10},(_,i)=>[i*4.6,new Joint(palette,V(i*4.6))])
  mesh.loft(profile,{
    rows:58,sides:36,weights:p=>jointsAt(bones,p.x),
    color:p=>shade(cream,milk,.58+.42*smooth(1,33,p.x)),
    comb:p=>V(1,-.32+.025*p.y,.044*p.z),drape:V(0,-.65),curl:.41,
    fur:p=>1.75+3.73*peak((p.x-28)/12.4),density:8.1,
    ...style
  })
  feather?.(mesh,bones)
  return ({hip,back,wag,tail,tailBeat=0})=>{
    const low=smooth(33,16,hip.y)
    const lift=smooth(-55,6,tail)
    const direction=rotated(V(-1),back)
    const base=Math.atan2(-direction.z,-direction.x)/rad
    const contacts=[]
    let joint=rump.place(V(-28.2,51.81))
    for(const [i,[,bone]] of bones.entries()){
      const u=i/(bones.length-1)
      const sweep=wag*(.61+.52*u)+tailBeat*(.63-u)
      const yaw=180+base*(1-.62*low)-low*(31+119*u)+sweep*(1-.7*low)
      const arch=mix(-52+33*u,35+147*u+6*sin(PI*u),lift)
      const pitch=mix(arch,-46*smooth(.72,0,u),low)
      const limit=Math.asin(Math.min(.62,Math.max(-1,(4.4-joint.y)/4.6)))/rad
      bone.set(joint,angles(yaw,Math.max(limit,pitch)))
      if(i===4||i===7)contacts.push(joint)
      joint=bone.place(V((i+1)*4.6))
    }
    return contacts
  }
}
