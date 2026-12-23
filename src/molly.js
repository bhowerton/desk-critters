import { V, Joint, angles, between, mix, peak, rotated, smooth, spline, tau } from './math.js'
import { blend, color, jointsAt, shade } from './sculpt.js'

// A deeper brisket, high tuck and narrow loin under a very short coat.
export function pointerProfile(arch){
  return arch.map(([x,y,h,w,k])=>{
    const waist=peak((x+7.6)/9.1)
    const chest=peak((x-15.3)/8.7)
    return [x,y+.48*waist-.53*chest,h-.44*waist+.65*chest,w*(.97-.053*waist),k]
  })
}

// Molly's nose has a broad, nearly flat top. Each nostril curves out
// under a wing of the same surface, ending in a fine slit at the side.
export function pointerNose(mesh,head){
  const leather=color(0x1a1b20),shadow=color(0x06060a)
  const opening=(y,z)=>{
    const u=(z-1.53)/.78
    const slit=smooth(.05,1.17,u)
    const v=(y+.68+.37*u-.34*slit*u)/(.67-.51*slit)
    return Math.hypot(u,v)-1.14*smooth(.33,1.95,u)
  }
  mesh.loft([[16.52,-.49,.24,.36],[17.84,-.42,1.76,2.48],[19.35,-.36,2.08,3.14],
    [20.39,-.46,2.01,3.27],[21.03,-.62,1.76,2.93],[21.48,-.68,1.07,2.12],
    [21.61,-.69,.04,.05]],{
    joint:head,finish:2,sides:96,rows:60,
    color:(p,n,t)=>{
      const inset=smooth(.47,.69,t)*smooth(1.15,.58,opening(p.y,Math.abs(p.z)))
      return shade(leather,shadow,Math.max(inset,smooth(.21,0,Math.abs(p.z))*smooth(.4,-2,p.y)))
    }
  },(p,t)=>{
    p.z*=1+.112*Math.min(.22,p.y)
    const z=Math.abs(p.z)
    p.y-=.19*peak(z/1.73)*smooth(.13,1.8,p.y)
    p.x-=.81*smooth(.32,1.58,p.y)*smooth(.8,.32,t)
    const d=opening(p.y,z)
    const front=smooth(.43,.77,t)
    p.x+=front*(.068*peak((d-1.12)/.32)-.57*smooth(1.12,.42,d))
    p.x-=.24*peak(z/.18)*smooth(.39,-1.85,p.y)
    return p
  })
}

// Wrap the patterned webbing around the same sections as the neck. A rigid
// cylinder would cut through the nape when she drops her head to scent.
export function collar(mesh,palette,profile,chain,lady=false){
  const width=lady?.26:.85, clearance=lady?.09:.42
  const ring=(u,a,lift=0)=>{
    const [x,y,h,w,k]=spline(profile,(12.21+u*width)/(profile.length-1))
    const r=(h+clearance+lift)*Math.cos(a)
    return V(x-r*Math.sin(k),y+r*Math.cos(k),(w+clearance+lift)*Math.sin(a))
  }
  const bind=u=>jointsAt(chain,12.21+u*width)
  const band=color(lady?0x202027:0x8056b7), lilac=color(0xd9b5f5), trim=color(lady?0x11111a:0x573278)
  const charcoal=color(0x22202c), metal=color(lady?0xcaa976:0xb9b3ac)
  mesh.surface({
    sides:80,rows:14,flip:true,point:(t,a)=>ring(t,a),
    color:(p,n,t)=>t<.08||t>.92?trim:band,
    weights:(p,n,t)=>bind(t)
  })
  for(const edge of [0,1]){
    mesh.surface({sides:80,rows:2,flip:!edge,point:(t,a)=>ring(edge,a,-t*.55),
      color:trim,weights:()=>bind(edge)})
  }
  if(!lady)for(let i=0;i<16;i++){
    const path=[],u=[]
    for(let j=0;j<=20;j++){
      const a=j*.38, radius=.39-.015*j
      u.push(.5+radius*Math.sin(a))
      path.push(ring(u[j],tau*(i+.47+radius*Math.cos(a))/16,.018))
    }
    mesh.line(path,.103,{sides:5,weights:(p,n,t)=>bind(u[Math.round(t*20)]),color:lilac})
  }
  const buckle=new Joint(palette),tag=new Joint(palette)
  mesh.oval(V(),V(2.33,.82,3.24),{joint:buckle,color:charcoal})
  for(const x of [-1.51,1.51])mesh.oval(V(x,.51),V(.2,.36,2.49),{joint:buckle,color:color(0x45404f)})
  const radius=lady?1.35:1.13
  const loop=Array.from({length:25},(_,i)=>V(.28,.46+radius*(Math.cos(i*tau/24)-1),radius*.85*Math.sin(i*tau/24)))
  mesh.line(loop,.17,{joint:tag,color:metal,finish:2})
  if(lady){
    mesh.oval(V(.32,-3.26),V(.38,1.31,.61),{joint:tag,color:charcoal,finish:2})
  }else{
    mesh.oval(V(.37,-3.46),V(.68,2.17,2.17),{joint:tag,color:charcoal})
    mesh.oval(V(.77,-3.46),V(.34,1.76,1.76),{joint:tag,color:color(0xf78fb7)})
  }
  const [a,b,w]=bind(.5)
  const at=angle=>{
    const p=ring(.5,angle,.26)
    return between(p.clone().applyMatrix4(palette[a]),p.applyMatrix4(palette[b]),w)
  }
  return (pose,axis)=>{
    buckle.set(at(0),angles(Math.atan2(axis.z,axis.x)*360/tau,Math.asin(axis.y)*360/tau),lady?V(.34,.32,.37):undefined)
    const fall=smooth(0,-95,pose.bellyRoll||0)
    tag.set(at(Math.PI),angles(pose.neckYaw,mix(15+pose.neckLift*.32,90,fall),pose.wag*.23+.6*(pose.earSwing||0)))
  }
}

export function shortTail(mesh,palette,rump){
  const base=new Joint(palette),tip=new Joint(palette,V(9))
  mesh.loft([[-2,0,.15,.15],[0,0,2.38,2.34],[3,0,2.12,2.08],[8,0,1.6,1.52],
    [14,0,1.25,1.21],[17.8,0,1.03,.96],[18.7,0,.78,.75],[19.09,0,.05,.05]],{
    color:p=>V(75+182*smooth(8,18,p.x)),finish:-1,comb:V(1,-.2),fur:.43,
    weights:p=>blend(base,tip,smooth(4,14,p.x))
  })
  return pose=>{
    const {hip,back,wag}=pose
    const lying=smooth(31,15,hip.y)
    const start=rump.place(V(-27.56,51.63))
    const direction=rotated(V(-1),back)
    const yaw=Math.atan2(direction.z,direction.x)*360/tau
    const pitch=mix(pose.tail,-45,lying)
    const q=angles(yaw+wag*.86-17*lying,pitch)
    base.set(start,q)
    tip.set(base.place(tip.origin),q.clone().multiply(angles(wag*.15-29*lying,mix(-5,42,lying))))
  }
}
