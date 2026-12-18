import { V, angles, clamp, mix, peak, smooth, tau } from './math.js'
import { restPose } from './body.js'
import { blinkAt, frame, stride } from './gait.js'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
export const fieldClip={id:'point',title:'On point',duration:10.6,heading:8,dog:'molly'}
export const flushAt=6.17

// Leave space for the bird as well as the dog. On narrow screens a cast
// becomes a standstill scent check, with the bird on the open side.
export function fieldPass(here,halfWidth,peer,territory){
  const edge=Math.max(0,halfWidth-98)
  const limit=Math.max(0,halfWidth-68)
  if(territory){
    const {lo,hi}=territory
    const side=lo+hi<0?-1:1
    const start=side>0?lo:hi
    return {side,start,run:clamp(Math.min(hi-lo,edge-side*start),0,108)}
  }
  let side=here<=0?1:-1
  let start=Math.max(-limit,Math.min(-42,side*here))
  if(peer){
    side=peer.left?-1:1
    const from=side*here, other=side*peer.x
    const inside=Math.max(58,other+166)
    if(from>edge-86&&from-inside>72){
      return {side:-side,start:here,run:Math.min(108,from-inside)}
    }
    const clear=Math.min(edge,Math.max(50,other+112))
    start=clamp(from,clear,Math.max(clear,edge-42))
  }
  return {side,start:side*start,run:clamp(edge-start,0,108)}
}

// The nose changes direction a beat before the neck. Two short inspirations
// interrupt each longer sweep. Use this gait on ordinary walks, too.
export function airScent(p,time,weight){
  const sweep=k=>sin(3.18*k)+.28*sin(5.37*k+.21)
  const phase=(time+20)%1.68
  const test=peak((phase-.41)/.082)+.76*peak((phase-.65)/.088)
  p.headYaw=mix(p.headYaw,17*sweep(time),weight)
  p.neckYaw=mix(p.neckYaw,9*sweep(time-.13),weight)
  p.neckLift=mix(p.neckLift,37+6*cos(time*2.7)+1.86*test,weight)
  p.headPitch=mix(p.headPitch,-4.8+5.15*sin(time*2.7)+2.57*test,weight)
  p.lookX=mix(p.lookX,.15*sweep(time+.13),weight)
  p.open*=1-.96*weight
  p.tail=mix(p.tail,2.4+2.8*sin(time*3.44),weight)
  p.wag+=weight*8.7*sin(time*10.18)
  p.earL+=weight*(3.9+4.1*sin(time*13.83))
  p.earR+=weight*(4.1+3.9*sin(time*13.83-.57))
}

// The far foreleg braces before the near wrist folds. Keep the feet in
// contact through the weight transfer, with a small tremor in the flank
// only. The dog stays put while the bird flushes.
export function point(t,side=1,run=108){
  const p=restPose()
  const rate=1.89
  const search=hold(t,0,.37,1.58,2.16)
  const span=smooth(0,73,run)
  const facing=side>0?8:172
  const course=cycles=>{
    const u=smooth(.1,2.02,cycles/rate)
    return frame(-side*run*(1-u),-7.5*span*sin(tau*u),facing-side*20*span*cos(tau*u)*sin(PI*u))
  }
  const root=stride(p,course,t*rate,{trot:true,amplitude:search*smooth(0,35,run),stepHeight:7})
  const freeze=hold(t,1.67,2.34,6.78,7.9)
  const still=hold(t,2.12,2.5,6.13,6.39)
  const lean=hold(t,1.68,2.46,6.26,7.12)
  const change=smooth(4.71,5.29,t)
  const rise=hold(t,6.31,7.02,7.45,8.44)
  const check=hold(t,7.96,8.65,9.65,10.58)
  const tremor=still*(.27+peak((t-4.09)/.51))*sin(49*t)
  const breathe=sin(tau*t/3.19)*(1-.86*still)
  p.breath=breathe
  p.neckLift+=.71*breathe
  p.headPitch=-8+.61*breathe
  p.blink=blinkAt(t,.32,1.47,7.63,9.96)
  p.open=.41*search+.39*hold(t,9.29,9.67,9.94,10.48)
  p.pant=sin(15*t)
  airScent(p,t,search)
  p.hip.add(V(1.72*lean,.61*lean+.064*tremor,-side*.84*freeze))
  p.shoulder.add(V(3.75*lean,-2.42*lean+.23*breathe,-side*2.33*freeze))
  p.back.multiply(angles(-side*2.4*lean,-2*lean,.21*tremor))
  p.front.multiply(angles(-side*2*lean,-5*lean,side*4.13*freeze))
  p.arc.y+=.68*lean
  const brace=side===1?1:0
  const paw=p.legs[1-brace]
  // Only the final step changes the support polygon.
  for(const i of [brace,2,3]){
    const leg=p.legs[i]
    const delay=i===brace?0:i===2?.17:.36
    const a=smooth(1.75+delay,2.07+delay,t)
    const b=smooth(7.69+delay,8.03+delay,t)
    const lift=sin(PI*a)+sin(PI*b)
    leg.foot.x+=(a-b)*(i===brace?2.18:i===brace+2?5.21:-6.74)
    leg.foot.y+=lift*2.72
    leg.toe-=lift*18
    leg.angle+=(a-b)*(i===brace?4:-7)
  }
  const lifted=hold(t,1.97,2.48,7.12,7.64)
  paw.foot.lerp(V(32.32,18.28,side*6.37),lifted)
  paw.angle=mix(paw.angle,-48,lifted)
  paw.toe=mix(paw.toe,-74,lifted)
  paw.turn+=side*6*lifted
  if(lifted>0){
    paw.markers={knee:V(18.27,28.42,side*6.64),wrist:V(36.43,22.41,side*6.18),weight:lifted}
  }
  p.neckLift+=-34*lean+15*rise+3*check
  p.headPitch+=lean*(6.75-2*change)+42*rise+.17*tremor
  p.headYaw+=side*((-4+5*change)*lean-27*rise+75*check)
  p.neckYaw+=side*(-3*lean-11*rise+25*check)
  p.roll+=side*(1.73*change*lean-9.37*check)
  p.lookX+=side*(.13*peak((t-4.64)/.16)-.17*rise+.19*peak((t-8.09)/.18))
  p.lookY=-.16*lean+.23*rise
  p.brow=.57*freeze+.48*rise
  p.earR+=-5*still+10*rise+8*peak((t-6.23)/.086)
  p.earL+=-6*still+9*rise+9*peak((t-8.55)/.11)
  // The soft ears trail the head and swing back as she stops turning.
  p.earSwing=side*(-13*peak((t-8.36)/.19)+5*peak((t-8.75)/.15)+
    10*peak((t-10.12)/.24)-3*peak((t-10.47)/.11))
  p.tail=mix(p.tail,13,smooth(1.55,2.08,t)*smooth(8.04,7.04,t))
  p.tail+=23*check
  p.wag+=.37*tremor+check*26*sin(12*t)
  return {id:'molly',pose:p,root,cue:{name:'bird',time:t,side,x:0}}
}

// Anchor the bird to the ground, independently of the moving dog's root.
export function birdFlight(t){
  const scurry=smooth(4.67,5.22,t)
  const wing=clamp(t-flushAt,0,1.4)
  const airborne=smooth(0,.22,wing)
  const bank=smooth(.51,1.48,wing)
  return {
    x:74+8*scurry+4*airborne-51*bank,
    y:6+.54*peak((t-4.91)/.12)+wing*(127-17*wing),
    z:9-3*scurry-91*bank,
    yaw:2-24*scurry-97*bank,
    pitch:-9*peak((t-6.07)/.08)+41*airborne-19*bank,
    wings:airborne,flap:sin(wing*54-.56),
    visible:smooth(7.54,7.18,t)
  }
}
