import { V, angles, mix, peak, rad, smooth } from './math.js'
import { blinkAt, frame, stride } from './gait.js'
import { restPose } from './body.js'
import { stand, balanceTail, blendTail, lengths } from './cat/pose.js'
import roster from '../desktop/roster.cjs'

const {sin,cos}=Math
const first=.62
const beats=[first,.947,1.318]
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)

// A planted tripod supports a quick series of strikes with the near
// forepaw. Cock the wrist on the return, then lead with the soft pads.
function warning(t,{swats,yaw}){
  const p=stand(t)
  const side=yaw<90?1:-1
  const last=beats[swats-1]
  const tense=hold(t,0,.35,last+.26,2.72)
  const lift=hold(t,.19,.53,last+.145,last+.61)
  const arch=hold(t,.38,.56,last+.19,last+.72)
  let reach=0,wind=0,follow=0
  for(let i=0;i<swats;i++){
    const dt=t-beats[i]
    const force=1-.082*i
    reach+=force*peak(dt/.082)
    wind+=force*peak((dt+.069)/.087)
    follow+=force*peak((dt-.059)/.073)
  }
  p.hip.add(V(-1.49*lift,-3.16*lift,-side*.81*lift))
  p.mid.add(V(-.98*lift,.81*tense,-side*1.03*lift))
  p.shoulder.add(V(-1.33*lift+.87*reach,-.74*lift+.46*wind,-side*1.63*lift))
  p.head.add(V(-2.86*lift+1.36*reach,.63*lift-1.25*follow,-side*1.6*lift))
  p.headPitch=1+tense*(5.3-9.1*arch+9*smooth(first,first+.5,t))
  p.headYaw=-side*tense*(5-3.2*reach)
  p.roll=-side*(5*wind-4.3*follow)
  p.pupil+=.41*tense
  p.blink=blinkAt(t,first+.043,2.28)
  p.earL=tense*38+9*wind
  p.earR=tense*31+11*follow
  p.tag=8.5*follow-6*wind
  const paw=p.legs[side>0?0:1]
  const [arm,forearm,heel]=lengths(true)
  paw.shift.add(V(1.26*lift+.73*reach,1.27*lift+1.32*reach,-side*.23*lift))
  const root=p.shoulder.clone().add(V(1.25,.38,side*4.61)).add(paw.shift)
  const elbow=(-94+50*reach+6*wind)*rad
  const wrist=(48-3.8*reach+12*wind-6*follow)*rad
  paw.fold=lift
  paw.knee.copy(root).add(V(arm*cos(elbow),arm*sin(elbow),side*.92))
  const aim=mix(29,18,reach)+18*wind-17*follow
  const end=paw.knee.clone().add(V(forearm*cos(wrist),forearm*sin(wrist),-side*1.04*reach))
  end.add(V(heel*cos(aim*rad),heel*sin(aim*rad)))
  paw.foot.lerp(end,lift)
  paw.angle=mix(paw.angle,90+aim,lift)
  paw.toe=lift*(-44+42*reach+18*wind-21*follow)
  paw.roll=side*lift*(27-20*reach)
  const idle=p.tail
  p.tail=idle.map(()=>V())
  balanceTail(p,i=>[12,13,26,44,28,-16][i]+i*2.2*sin(10*t-i*.67),
    i=>side*(3+3.6*i)*sin(8.12*t-i*.62))
  p.tail=blendTail(idle,p.tail,tense)
  return p
}

// The dog ducks to sniff, flinches at the first tap and backs up while
// watching her. The retreat is shorter at a screen edge or near a third pet.
function retreat(id,t,mark){
  const p=restPose()
  const {x,depth,yaw,delay,retreat:distance}=mark
  const reaction=first+delay
  const step=t-reaction
  const route=cycle=>frame(x+distance*smooth(0,1.09,cycle/2.34),depth,yaw)
  const move=hold(step,-.15,.14,.93,1.42)
  const root=stride(p,route,step*2.34,{amplitude:.46*move,trot:true,stepHeight:6.2,backing:true,
    scale:roster.dogScale(id)})
  const sniff=hold(t,0,first-.05,reaction,reaction+.29)
  const recoil=peak((step-.175)/.139)
  const look=hold(step,.06,.49,1.51,2.14)
  const side=Math.sign(distance)
  p.shoulder.add(V(1.21*sniff-3.27*recoil,-5.32*sniff+1.9*recoil))
  p.hip.y-=2.35*recoil
  p.front.multiply(angles(0,-6*sniff+4*recoil))
  p.neckLift=mix(p.neckLift,roster.isLargeDog(id)?-23.7:-21.5,sniff)+9*recoil
  p.headPitch=-8-2.37*sniff+18*recoil-13*look
  p.headYaw=side*(2.51*sniff-16*recoil+6*look)
  p.roll=side*(4*sniff+11*look)
  p.earL+=17*recoil+11*look
  p.earR+=23*recoil+9*look
  p.blink=blinkAt(t,first+.078,first+.373,2.39)
  p.tail=-33+19*sniff-17*look
  p.wag=9*sniff*sin(t*9.6)+6*move*sin(t*8.4)
  return {id,pose:p,root}
}

export function swatPose(id,mark,t){
  if(id!=='clementine')return retreat(id,t,mark)
  return {id,pose:warning(t,mark),root:frame(mark.x,mark.depth,mark.yaw)}
}
