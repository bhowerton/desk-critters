import { V, angles, rotated, rad, clamp, mix, smooth, peak } from './math.js'
import { restPose } from './body.js'
import { feet, attachment } from './legs.js'

const {sin,cos}=Math
const near=(a,b)=>b+360*Math.round((a-b)/360)

// Blend the actual pose at pickup, including a tucked hock or a half step.
// The recorded wrist must follow the paw as the live leg solver takes over.
export function blendPose(p,other,k){
  if(k<=0)return
  for(const key of ['bellyRoll','earSwing','wink']){
    if(p[key]||other[key])p[key]=mix(p[key]||0,other[key]||0,k)
  }
  for(const key of ['hip','shoulder','arc'])p[key].lerp(other[key],k)
  for(const key of ['back','front'])p[key].slerp(other[key],k)
  for(const key of ['headYaw','neckYaw','roll','headPitch','neckLift','neckTuck','earL','earR',
    'blink','lookX','lookY','open','pant','brow','breath','wag','tail']){
    p[key]=mix(p[key],near(p[key],other[key]),k)
  }
  for(const [i,g] of p.legs.entries()){
    const goal=other.legs[i]
    g.foot.lerp(goal.foot,k)
    g.shift.lerp(goal.shift,k)
    for(const key of ['angle','turn','toe','yaw','roll','spread'])g[key]=mix(g[key],goal[key],k)
    const m=goal.markers
    if(m&&k>.45){
      const shift=g.foot.clone().sub(goal.foot)
      g.markers={weight:m.weight*smooth(.45,1,k),knee:m.knee.clone().addScaledVector(shift,.5),
        wrist:m.wrist.clone().add(shift)}
    }
  }
}

// The legs trail changes of direction. Each pair has its own period and
// damping. Bound the driving speed across display seams and dropped frames.
function swing(){
  let x=0,v=0
  return (target,rate,dt)=>{
    const n=Math.max(1,Math.ceil(dt*120)),step=dt/n
    for(let i=0;i<n;i++){
      v+=((target-x)*rate*rate-1.18*rate*v)*step
      x+=v*step
    }
    return x
  }
}

export class Carry {
  constructor(from){
    this.from=from
    this.time=this.fall=this.dx=this.dy=0
    this.fore=swing()
    this.hind=swing()
    this.bob=swing()
  }
  move(x,y){
    if(this.x!=null){
      this.dx+=x-this.x
      this.dy+=y-this.y
    }
    this.x=x
    this.y=y
  }
  motion(base,dt,held){
    const from=this.from||base
    this.time+=dt
    if(!held)this.fall+=dt
    const duration=from.pose.shoulder.y<25?.49:.31
    const pickup=smooth(0,duration,this.time-this.fall)
    const land=smooth(0,duration*.91,this.fall)
    this.done=this.fall>duration*.91+.18
    const t=this.time
    const speed=clamp(-this.dx/Math.max(dt,.008)*.029,-10,10)
    const fore=this.fore(speed,12.6,dt)
    const hind=this.hind(speed,9.2,dt)
    const bob=this.bob(clamp(this.dy/Math.max(dt,.008)*.006,-2.1,2.1),14,dt)
    this.dx=this.dy=0

    // Turn slightly in the hand so the back paws clear the front ones.
    const start=from.root.yaw
    const side=cos(start*rad)>=0?1:-1
    const turn=clamp(near(start,90-43*side)-start,-33,33)
    const bearing=start+turn
    const yaw=mix(start+turn*pickup,near(start,base.root.yaw),land)
    const lateral=rotated(V(1),angles(-bearing))
    return {from,duration,pickup,land,t,fore,hind,bob,side,bearing,yaw,lateral}
  }
  update(base,dt,held){
    const {from,duration,pickup,land,t,fore,hind,bob,side,bearing,yaw,lateral}=this.motion(base,dt,held)
    const p=restPose()
    p.breath=sin(t*1.84)
    const rise=bob+.32*p.breath+.86*peak((t-duration)/.135)
    p.hip.set(-20.8,55.8+rise,0).addScaledVector(lateral,hind*.23)
    p.shoulder.set(18.65,57.2+rise,0).addScaledVector(lateral,fore*.08)
    p.arc.y=1.28
    p.back=angles(0,7,-hind*.44)
    p.front=angles(0,3.6,-fore*.32)
    p.headYaw=clamp(near(bearing,90)-bearing,-64,64)
    p.neckYaw=.38*p.headYaw
    p.neckLift=52+.62*p.breath
    p.headPitch=-12-.66*bob+.8*sin(t*3)
    p.roll=5.2+fore*.34+1.45*sin(t*2.83)
    p.earL=14+1.2*bob+3*sin(3.8*t)+9*peak((t-duration)/.125)
    p.earR=11+1.6*bob-2*sin(3.06*t)+7*peak((t-duration-.045)/.13)
    p.blink=base.pose.blink
    p.brow=.45
    p.lookX=fore*.015
    p.lookY=.08

    for(const [i,g] of p.legs.entries()){
      const leg=feet[i],{front,s}=leg
      const root=rotated(attachment(leg),front?p.front:p.back).add(front?p.shoulder:p.hip)
      const phase=t*(front?4.17:3.64)+i*1.87
      // A brief tuck on pickup releases into a small, staggered swing.
      const elapsed=t-duration+(front?.08:0)+s*.04
      const flex=peak(elapsed/.17)+peak(((t+i*1.4)%5.6-2.2)/.29)
      const kick=sin(elapsed*11)*Math.exp(-3*Math.max(0,elapsed))
      const trail=(front?fore:hind)*(1+s*.08)+1.09*sin(phase)
      // Swing the wrist on a sphere about the shoulder (or hip). Let the
      // pastern hang below it, keeping a soft bend at the elbow and stifle.
      const reach=(front?33.8:34.25)+s*.56-.5*sin(phase)-3.15*flex
      const wrist=V((front?1.7+4*kick:-7.4-3.4*kick)-s*side,0,s*.52).addScaledVector(lateral,trail)
      wrist.y=-Math.sqrt(reach*reach-wrist.lengthSq())
      g.angle=(front?-24:13)+trail*lateral.x*.93+4*sin(phase-.73)-flex*13
      const heel=front?5.8:10.75
      g.foot.copy(root).add(wrist).add(V(heel*sin(g.angle*rad),-heel*cos(g.angle*rad)))
      g.toe=(front?-56:-46)+4.8*sin(phase-.95)-flex*11+trail*lateral.x*.75
      g.roll=trail*lateral.z*1.1-s*3
    }
    blendPose(p,from.pose,1-pickup)
    blendPose(p,base.pose,land)
    // Pads touch first. Flex through the shoulders as they take the weight.
    const absorb=pickup*smooth(.7,1,land)*peak((this.fall-duration*.91)/.076)
    p.shoulder.y-=1.95*absorb
    p.hip.y-=1.07*absorb
    p.headPitch-=2.2*absorb
    p.lift=mix(from.pose.lift||0,1,pickup)*(1-land)
    return {pose:p,root:{origin:base.root.origin,yaw}}
  }
}
