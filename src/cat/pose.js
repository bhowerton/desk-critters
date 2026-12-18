import { V, between, toward, mix, smooth, peak, rad, angles, rotated } from '../math.js'
import { feet } from '../legs.js'

export const scale=1.18
export const catScale=id=>id==='blueboy'?1.56:id==='clio'?1.04:scale
export const extraLength=id=>id==='blueboy'?3.8:0
export const lengths=front=>front?[8.65,9.72,3.15]:[11.1,10.85,7.28]
export const anchor=({front,s})=>V(front?12.9+s*.97:-14.32-s*1.13,1.49,s*(front?3.89:4.78))

// Fit a fresh pose before blending it or planting any feet. Keep the
// shoulders and reaching paws on their marks. In a tight curl some of
// the extra back length goes into the arc around the sleeping face.
export function fitCat(p,id){
  const length=extraLength(id)
  if(!length)return p
  const back=length*(1-.5*p.curl)
  p.hip.x-=back
  p.mid.x-=back/2
  p.mid.z-=length*.32*p.curl
  for(const [i,g] of p.legs.entries())if(!feet[i].front){
    g.foot.x-=back
    g.knee.x-=back
  }
  for(const v of p.tail)v.x-=back
  return p
}

// Steer from the sacrum, keeping the length of the tail constant as it
// counterbalances a turn or trails a jump. The tip can skim the floor.
export function balanceTail(p,elevation,side){
  const d=toward(p.hip,p.mid)
  const root=angles(Math.atan2(d.z,d.x)/rad,Math.atan2(d.y,Math.hypot(d.x,d.z))/rad)
  let tip=rotated(V(-6.56,3.77),root).add(p.hip)
  const length=38/p.tail.length
  for(const [i,v] of p.tail.entries()){
    const pitch=Math.max(elevation(i),Math.asin(Math.max(-1,(2.16-tip.y)/length))/rad)
    tip=v.copy(rotated(V(length),angles(180-side(i),pitch))).add(tip)
  }
}

// Spine, skull and paws are in body space. The tail follows six guides
// from the sacrum out to the tip, with finer joints added by the rig.
export function stand(t=0){
  const sway=Math.sin(t*1.7)
  return {
    hip:V(-12.2,22.34),mid:V(-.6,21.73),shoulder:V(11,21.46),head:V(19.68,31.36),
    headYaw:0,headPitch:1,roll:0,earL:0,earR:0,blink:0,pupil:.35,
    lookX:0,lookY:0,lick:0,breath:Math.sin(2.39*t),tag:0,curl:0,
    tail:[V(-24,28),V(-28.7,32.6,1),V(-31,38.2,2),V(-33,44.2,1+sway*2),
      V(-37,48.64,sway*4),V(-42.44,47.41,sway*6)],
    legs:feet.map(leg=>({
      foot:anchor(leg),yaw:0,turn:leg.s*4,angle:leg.front?7:17,
      toe:0,roll:0,shift:V(),knee:V(),fold:0
    }))
  }
}

// Sitting reverses the last few segments. Swing around the right hip
// through +Z so opposite directions never cancel halfway through a rise.
// On the way up, the tip uncoils a little later than the base.
export function wrapTail(u,v,w,i){
  const t=w+.17*(i-3)*w*(1-w)
  const yaw=mix(Math.atan2(u.x,u.z),Math.atan2(v.x,v.z),t)
  const pitch=mix(Math.atan2(u.y,Math.hypot(u.x,u.z)),Math.atan2(v.y,Math.hypot(v.x,v.z)),t)
  const r=Math.cos(pitch)
  return u.set(r*Math.sin(yaw),Math.sin(pitch),r*Math.cos(yaw))
}

function swingTail(u,v,w){
  const swing=1-u.normalize().dot(v.normalize())
  return u.lerp(v,w).addScaledVector(V(-.46,0,1),swing*2*w*(1-w))
}

// Interpolate directions while retaining each segment's length.
export function blendTail(a,b,w,arc=swingTail){
  if(!w)return a
  if(w===1)return b.map(v=>v.clone())
  const guides=[between(a[0],b[0],w)]
  for(let i=1;i<a.length;i++){
    const u=toward(a[i-1],a[i]), v=toward(b[i-1],b[i])
    const length=mix(u.length(),v.length(),w)
    const guide=arc(u,v,w,i).setLength(length).add(guides[i-1])
    guide.y=Math.max(2,guide.y)
    guides.push(guide)
  }
  return guides
}

export function blendCat(p,q,w,arc){
  if(!w)return p
  for(const key of ['hip','mid','shoulder','head'])p[key].lerp(q[key],w)
  for(const key of ['headYaw','headPitch','roll','earL','earR','blink','pupil',
    'lookX','lookY','breath','tag','lick','curl'])p[key]=mix(p[key],q[key],w)
  p.tail=blendTail(p.tail,q.tail,w,arc)
  for(const [i,g] of p.legs.entries()){
    const target=q.legs[i]
    g.foot.lerp(target.foot,w)
    g.shift.lerp(target.shift,w)
    const weight=mix(g.fold,target.fold,w)
    if(weight)g.knee.lerp(target.knee,w*target.fold/weight)
    g.fold=weight
    for(const k of ['yaw','angle','turn','toe','roll'])g[k]=mix(g[k],target[k],w)
  }
  return p
}

export function sit(t=0,id){
  const p=stand(t)
  const clio=id==='clio'
  p.hip.set(-9.84,8.32,0)
  p.mid.set(-3.86,15.86,0)
  p.shoulder.set(4.91,21.71,0)
  p.head.set(8.84,33.47,0)
  // Blue Boy lets the plume lie beside his haunch, clear of the forelegs.
  p.tail=id==='blueboy'?[
    V(-22.29,4.09,2.47),V(-25.72,3.51,7.62),V(-22.62,3.47,12.76),
    V(-16.47,3.72,13.68),V(-10.21,3.43,13.35+.46*Math.sin(1.7*t)),
    V(-4.12,2.96+1.26*peak((t%5.2-2.12)/.4),11.79+1.49*Math.sin(1.7*t))
  ]:[V(-19,5,3.2),V(-16.6,2.27,9.35),V(-10,2.26,12.29),
    V(-3.18,2.1,12.05),V(3.64,2.12,10.16),V(10.26,2+1.23*peak((t%4.13-2)/.33),8+2.23*Math.sin(2*t))]
  // Clio sits with her front paws touching and her hind paws tucked behind.
  const frontWidth=clio?2.26:3.03,hindWidth=clio?5.52:7.25
  for(const [i,g] of p.legs.entries()){
    const {s,front}=feet[i]
    g.foot.set(front?9.11:1.68,1.49,s*(front?frontWidth:hindWidth))
    if(clio&&!front)g.yaw=-9*s
    g.angle=front?12:83
    g.turn=s*(front?(clio?0:3):14)
  }
  return p
}

export function slowBlink(t,center,width=1){
  const u=(t-center)/width
  return smooth(-.37,0,u)*smooth(.69,.126,u)
}

// Blue Boy lifts his chin and cocks his head to get a better look.
export function lookUp(p,amount){
  p.headPitch+=9*amount
  p.roll+=16*amount
  p.pupil=mix(p.pupil,.81,amount)
}
