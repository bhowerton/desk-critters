import { V, between, clamp, mix, peak, rad, smooth, tau } from '../math.js'
import { atLocal, atWorld } from '../gait.js'
import { feet } from '../legs.js'
import { Carry } from '../carry.js'
import { anchor, stand, blendCat, balanceTail, blendTail, wrapTail, lengths, fitCat } from './pose.js'

const {sin,cos}=Math

// Rise onto the forepaws, then unfold each hock separately. Reversing
// the weight transfer lets her sit back down without skating backwards.
export function changeStance(p,rest,amount){
  if(amount===1)return blendCat(p,rest,1)
  const up=1-amount
  const load=sin(Math.PI*up)
  const standing=p.legs.map(g=>g.foot.clone())
  blendCat(p,rest,smooth(0,1,amount),wrapTail)
  p.head.add(V(3.52*load,-2.8*load,0))
  p.shoulder.x+=1.81*load
  p.mid.y+=.81*load
  p.hip.z+=.82*load*sin(2*Math.PI*up)
  const phases=[[.02,.31],[.34,.65],[.17,.59],[.51,.96]]
  for(const [i,g] of p.legs.entries()){
    const u=smooth(...phases[i],up)
    const lift=sin(Math.PI*u)
    g.foot.copy(rest.legs[i].foot).lerp(standing[i],u)
    g.foot.y+=lift*(i<2?1.77:3.62)
    g.foot.z+=lift*feet[i].s*(i<2?.41:1.57)
    g.toe-=lift*(i<2?12:19)
    g.angle=mix(rest.legs[i].angle,i<2?7:17,u)
  }
}

// Hold each footprint in world space, including the angle of the pads.
// Hind feet register in the print of the forepaw on the same side at a
// walk. The diagonal pairs move almost together when she trots.
export function catStride(p,route,cycles,{amplitude:w,trot,scale,id}){
  const now=route(cycles)
  const heavy=id==='blueboy',delicate=id==='clio'
  const phase=tau*cycles
  const behind=route(cycles-.46),ahead=route(cycles+.46)
  const bend=clamp((ahead.yaw-behind.yaw)/63,-1,1)*w
  const speed=smooth(.1,trot?46:34,behind.origin.distanceTo(ahead.origin))*w
  const effort=Math.max(speed,Math.abs(bend)*.76)
  const hindPhase=trot?.53:.752
  const bounce=effort*(heavy?1.24:delicate?.77:1)
  const frontBob=cos(2*phase-.38)*(trot?-.77:.46)*bounce
  const rearBob=cos(2*(phase-tau*hindPhase)-.55)*(trot?-.68:.36)*bounce
  const sway=cos(phase-.14)*bounce
  const hipSway=cos(phase-tau*hindPhase-.17)*bounce
  // Shoulders lead a bend, the pelvis follows, and the tail lags.
  p.hip.add(V(.32*speed,rearBob+.41*speed,.59*hipSway+.85*bend))
  p.mid.add(V(0,.44*(frontBob+rearBob)+.43*effort,-1.22*bend))
  p.shoulder.add(V(.45*speed,-.87*effort+frontBob,.57*sway+.91*bend))
  p.head.add(V(2.55*speed-1.47*Math.abs(bend),-4.6*speed-1.54*Math.abs(bend)+.23*frontBob,.32*sway+3.25*bend))
  p.headYaw=clamp((ahead.yaw-now.yaw)*1.31,-45,45)
  p.tag=effort*(4.7*sin(phase*2-.96)-3.1*speed)
  const high=[26,45,68,74,51,-12],moving=trot?[5,1,6,12,15,-3]:[18,39,55,60,41,-6]
  const trail=clamp((now.yaw-behind.yaw)*1.11,-52,52)
  const arc=smooth(0,1,speed)
  const idle=p.tail
  p.tail=idle.map(()=>V())
  // A Maine Coon carries more weight along the plume, so the wave
  // reaches its tip a little later. Clio carries a high hooked tip.
  balanceTail(p,i=>mix(high[i],moving[i],arc)+effort*((2+i)*sin(phase-.52*i)
    +(heavy?-11:delicate?(i===5?-23:13):0)),
    i=>trail*(.24+.19*i)+(3+1.36*i)*sin(phase*.48-i*(heavy?.71:.53)))
  p.tail=blendTail(idle,p.tail,w)
  const stance=(trot?.455:.614)+(heavy?.031:delicate?-.024:0)
  function footprint(def,home,cycle,f){
    const last=route(cycle-.12),next=route(cycle+.12)
    const pace=smooth(.47,7.44,next.origin.distanceTo(last.origin))
    const arc=clamp((next.yaw-last.yaw)/11.52,-1,1)
    const a=home.clone()
    a.x+=pace*((def.front?12.22:-12.16)-anchor(def).x)
    a.z-=def.s*pace*((def.front?.82:.93)+(delicate?.43:heavy?-.39:0))
    // The inside paw takes the shorter radius. Leave a lane for the
    // outside paw to swing around it during an about-face.
    a.x+=(def.front?1:-1)*(-2*arc*def.s-1.15*Math.abs(arc))
    a.z+=def.s*2.16*Math.abs(arc)
    return atWorld(f,a.multiplyScalar(scale))
  }
  for(const [i,g] of p.legs.entries()){
    const def=feet[i],{front,s}=def
    const offset=(s>0?0:.5)+(front?0:hindPhase)
    const center=Math.floor(cycles-offset+stance*.5)+offset
    const u=clamp((cycles-center-stance*.5)/(1-stance))
    const before=route(center),after=route(center+1)
    const home=g.foot
    const a=footprint(def,home,center,before),b=footprint(def,home,center+1,after)
    const swing=sin(u*Math.PI)*Math.min(1,a.distanceTo(b)/12)
    const fraction=smooth(0,1,u)
    g.foot=atLocal(now,between(a,b,fraction)).divideScalar(scale)
    g.foot.y+=swing*(trot?4.64:2.68)*(1.21-.42*u)*(delicate?1.25:heavy?.91:1)
    g.foot.z+=s*swing*(front?.44:1.27)
    const dx=g.foot.x-home.x
    const yaw=mix(before.yaw,after.yaw,fraction)-now.yaw
    g.yaw=yaw*.55
    g.turn+=yaw-g.yaw
    g.toe=swing*mix(front?-45:-34,9,smooth(.21,.85,u))
    g.angle+=clamp(dx*(front?2.05:1.62),-26,26)-swing*(front?23:14)
    const glide=clamp(dx*(front?.27:.14),-2.76,2.76)
    g.shift.add(V(glide,(heavy&&front?2.04:1.11)*swing-.041*Math.abs(dx),
      clamp((g.foot.z-home.z)*.29,-1.56,1.56)))
  }
  return now
}

export class CatCarry extends Carry {
  update(base,dt,held){
    const {from,duration,pickup,land,t,fore,hind,bob,bearing,yaw,lateral}=this.motion(base,dt,held)
    const p=stand(t)
    p.hip.set(-11.73,29.66+bob,0).addScaledVector(lateral,hind*.14)
    p.mid.set(0,33.27+bob,0)
    p.shoulder.set(10.19,34.46+bob,0).addScaledVector(lateral,fore*.12)
    p.head.set(17.24,43.55+bob,0)
    p.headYaw=clamp(90-bearing+360*Math.round((bearing-90)/360),-47,47)
    p.headPitch=-9+sin(t*2.63)
    p.roll=6+fore*.73
    p.earL=19+4*cos(3.81*t)
    p.earR=14+6*sin(3.27*t)
    p.pupil=.65
    p.blink=base.pose.blink
    p.tail=[V(-22.45,29),V(-25.92,23),V(-27.85,16.6),V(-29.81,10.46),
      V(-33.21,5.57),V(-38.86,6.83)]
    for(const [i,v] of p.tail.entries())v.addScaledVector(lateral,(i+1)*(.1*hind+.41*sin(2*t-.4*i)))
    for(const [i,g] of p.legs.entries()){
      const {front,s}=feet[i]
      const [upper,lower,heel]=lengths(front)
      const wave=sin(t*3.7+i*1.8)
      const trail=(front?fore:hind)*.69+wave
      const flex=peak((t-duration+i*.035)/.197)+peak(((t+i*1.5)%5.1-2.4)/.26)
      const wrist=V(front?1.61:-4.78,0,s*.66).addScaledVector(lateral,trail)
      const reach=upper+lower-1.33-2.39*flex
      wrist.y=-Math.sqrt(reach*reach-wrist.lengthSq())
      g.angle=(front?-25:13)+4.4*wave-13*flex
      g.foot.copy(front?p.shoulder:p.hip).add(V(front?1:0,0,s*(front?4.61:5.39)))
        .add(wrist).add(V(heel*sin(rad*g.angle),-heel*cos(rad*g.angle)))
      g.toe=-52+6*wave-11*flex
      g.roll=-3*s+trail*lateral.z*2
    }
    if(from.id==='clio'){
      p.roll-=17*pickup
      p.earR+=23*pickup
      p.blink=Math.max(p.blink,.46*pickup)
      p.lookX=-.14*pickup
    }else if(from.id==='blueboy'){
      p.headPitch+=15*pickup
      p.roll*=.37
      p.pupil=.43
      p.tail.at(-1).z+=4*sin(1.58*t)
    }else{
      p.legs[0].foot.x+=3.2*pickup*sin(6.8*t)
      p.tail.at(-1).x+=2.3*sin(5.1*t)
    }
    fitCat(p,from.id)
    blendCat(p,from.pose,1-pickup)
    blendCat(p,base.pose,land)
    const settle=pickup*smooth(.7,1,land)*peak((this.fall-duration*.91)/.076)
    p.shoulder.y-=1.82*settle
    p.hip.y-=1.4*settle
    p.lift=mix(from.pose.lift||0,1,pickup)*(1-land)
    return {pose:p,root:{origin:base.root.origin,yaw}}
  }
}
