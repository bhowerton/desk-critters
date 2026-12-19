import { frame, stride, settle, blinkAt } from './gait.js'
import { peak, smooth, tau } from './math.js'
import roster from '../desktop/roster.cjs'

export const grinClip={id:'grin',title:'Big grin',duration:8.1,heading:66,dog:'dutch'}

// A few high steps up to the viewer, a questioning tilt, then the big
// open-mouthed smile. The ears land a fraction after the front paws.
export function bigGrin(p,t){
  const route=u=>{
    const left=1-smooth(0,2.44,u)
    return frame(18*(1-left*left),-84*left,86-20*left)
  }
  const cycles=(t-.28)*1.76
  const moving=smooth(.08,.49,t)*smooth(2.07,1.4,t)
  const f=stride(p,route,cycles,{trot:true,amplitude:moving,stepHeight:10.4,scale:roster.dogScale('dutch')})
  const seat=Math.min(t-2.41,7.59-t)
  if(seat>-.4)settle(p,seat)
  const tilt=peak((t-3.36)/.53)
  const smile=smooth(3.57,4.12,t)*smooth(6.86,6.24,t)
  const bounce=Math.sin(2*tau*cycles-.71)*moving
  const listen=peak((t-.44)/.32)+tilt
  const wag=smooth(.06,.54,t)*smooth(8,6.89,t)
  p.shoulder.y+=1.38*bounce
  p.neckLift+=6.7*moving+4.3*tilt-2.15*smile
  p.headYaw=(90-f.yaw)*.78+3.4*tilt-1.19*smile
  p.headPitch=-3.8+9.6*moving+2.1*bounce+2.53*tilt+3.85*smile+.61*smile*p.pant
  p.roll=4.5*peak((t-.57)/.35)-11.6*tilt+4.6*peak((t-4.83)/.48)
  p.brow=.68*listen
  p.earL+=11*listen+7.4*bounce
  p.earR+=5*listen+6.8*bounce
  p.earSwing=5.4*Math.sin(tau*cycles-.83)*moving-6*tilt
  p.blink=blinkAt(t,.37,2.31,6.42,7.99)
  p.wink=.91*peak((t-4.79)/.112)
  p.open=.53*moving+smile*(.87+.057*p.pant)
  p.tail=-36+46*wag
  p.wag=wag*(23+14*moving)*Math.sin(8.57*t)
  p.lookY=.05+.07*moving
  return f
}
