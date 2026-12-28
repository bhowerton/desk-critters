import { frame, stride, settle, blinkAt } from './gait.js'
import { mix, peak, smooth, tau } from './math.js'
import roster from '../desktop/roster.cjs'

export const tiltClip={id:'tilt',title:'Head tilt',duration:7.6,heading:78,dog:'ziggy'}

const {sin}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)

// Quick little steps up to the viewer and a sit. He tips his head one way,
// thinks about it, then tries the other. One ear always beats the head.
export function headTilt(p,t){
  const scale=roster.dogScale('ziggy')
  const route=u=>{
    const left=1-smooth(0,3.08,u)
    return frame(scale*12*(1-left*left),-scale*84*left,88-14*left)
  }
  const cycles=(t-.21)*2.26
  const moving=smooth(.04,.38,t)*smooth(1.71,1.2,t)
  const f=stride(p,route,cycles,{id:'ziggy',trot:true,amplitude:moving,stepHeight:9.1,scale})
  const seat=Math.min(t-1.79,7.18-t)
  if(seat>-.4)settle(p,seat)
  const first=hold(t,2.33,2.71,3.52,3.87)
  const second=hold(t,3.69,4.06,5.13,5.57)
  const smile=hold(t,5.21,5.72,6.48,7.02)
  const tip=first-second
  const bounce=sin(2*tau*cycles-.71)*moving
  const wag=smooth(.02,.37,t)*smooth(7.5,6.69,t)
  p.shoulder.y+=1.1*bounce
  p.neckLift+=8*moving+3.6*(first+second)
  p.neckYaw=4*tip
  p.headYaw=(90-f.yaw)*.74+3.1*tip
  p.headPitch=-3+7*moving+1.8*bounce-2.2*(first+second)+3.4*smile
  p.roll=23*tip-3.7*peak((t-6.09)/.36)
  p.brow=.79*Math.max(first,second)
  // The upper ear stands tall while the lower one swings out sideways.
  const lead=hold(t,2.19,2.4,3.38,3.61)-hold(t,3.56,3.78,4.99,5.24)
  p.earL+=mix(6,0,moving)+26*Math.max(0,-lead)-8*Math.max(0,lead)+13*peak((t-4.71)/.1)+8*bounce
  p.earR+=mix(6,0,moving)+26*Math.max(0,lead)-8*Math.max(0,-lead)+15*peak((t-3.11)/.11)+7*bounce
  p.earSwing=5*sin(tau*cycles-.83)*moving-7*tip
  p.lookY=.06+.05*moving
  p.lookX=-.07*tip
  p.blink=blinkAt(t,.31,2.02,3.63,5.3,7.21)
  p.open=.42*moving+smile*(.5+.06*p.pant)
  p.tail=-30+49*wag
  p.wag=wag*(17+9*smile+8*moving)*sin(11.3*t)
  return f
}
