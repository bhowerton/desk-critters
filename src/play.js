import { V, angles, mix, peak, smooth, tau } from './math.js'
import { restPose } from './body.js'
import { frame, stride, blinkAt } from './gait.js'
import { wag } from './moments.js'
import { habits } from './rhythm.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'

const {sin,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
export const playClip={id:'play',title:'Play together',duration:pairing.playDuration}
const responseLag=mark=>mark.leader?0:[.43,.43,.94,1.32,1.63][mark.reply??1]
export const playEnd=mark=>playClip.duration-responseLag(mark)

function bow(p,t){
  // Step the two forefeet out separately. Load the elbows, leave the
  // rump high and push back through the pads to spring upright.
  const down=hold(t,.06,.49,1.11,1.63)
  const rock=peak((t-.83)/.19)
  p.hip.x-=down*1.98
  p.hip.y+=down*1.66
  p.shoulder.x-=down*7.85+rock*1.64
  p.shoulder.y-=down*22.74+rock*3.6
  p.back.multiply(angles(0,-18*down))
  p.front.multiply(angles(0,-32*down))
  p.arc.y+=1.42*down
  p.neckLift-=down*28
  p.headPitch+=down*13-5*rock
  p.earR+=12*down
  p.earL+=8*down
  for(let i=0;i<2;i++){
    const g=p.legs[i]
    const a=smooth(.01+i*.09,.36+i*.09,t)
    const b=smooth(1.22-i*.12,1.71-i*.12,t)
    const lift=sin(PI*a)+sin(PI*b)
    g.foot.lerp(V(39.26-i*2.6,2.6,i?-9.4:9.4),a-b)
    g.foot.y+=lift*5.3
    g.angle+=64*(a-b)
    g.toe-=lift*23
  }
}

// A play feint starts with bent elbows, then a staggered push and landing.
function prance(p,t,height){
  const spring=peak((t-.27)/.145)
  const load=peak(t/.089)+.84*peak((t-.53)/.1)
  p.shoulder.y+=height*spring-4.6*load
  p.hip.y+=height*.46*peak((t-.37)/.14)-2.7*load
  p.neckLift+=spring*3.2-5*load
  p.earL+=24*spring
  p.earR+=17*spring
  for(const [i,g] of p.legs.entries()){
    const fore=i<2
    const step=smooth(.013,.51,t-(i%2)*.045-(fore?0:.089))
    const airborne=sin(PI*step)
    g.foot.y+=airborne*(fore?height+6:height*.58)
    g.foot.x+=airborne*(fore?6:-5)
    g.angle-=airborne*(fore?37:6)
    g.toe-=airborne*41
  }
}

export function playPose(id,mark,t){
  const {x,yaw,run,leader}=mark
  const late=mark.reply>=2
  const wait=[0,0,0,.83,1.29][mark.reply??0]
  const pace=habits[id].pace
  const rate=2.17*pace
  const p=restPose()
  const spin=run&&leader?-180*Math.sign(run):0
  const start=leader?5.09:5.58
  const route=cycles=>{
    const time=cycles/rate
    const turn=hold(time,4.17,5.13,6.66,7.67)
    return frame(x+run*smooth(start,start+1.63,time),0,yaw+spin*turn)
  }
  const chase=run?(leader?hold(t,4.03,4.47,7.5,7.92):hold(t,5.42,5.78,7.03,7.51)):0
  const root=chase?stride(p,route,t*rate,{trot:true,amplitude:chase,stepHeight:8.3,scale:roster.dogScale(id)}):route(t*rate)
  const delay=responseLag(mark)
  const sniff=hold(t-delay,.04,.61,.93,1.46)+hold(t+delay,8.28,8.79,9.23,9.84)
  const answer=leader?hold(t,2.29,2.66,3.36,3.9):late?hold(t-wait,2.23,2.66,3.16,3.77):hold(t,1.15,1.62,2.02,2.44)
  const excited=hold(t,.37+delay,1.33+delay,8.91-delay,10.19-delay)
  const phase=t*pace+delay
  p.breath=sin(phase*2.72)
  p.shoulder.y+=.22*p.breath
  p.headYaw+=3.3*sniff*sin(phase*6.88)
  p.neckLift+=-27*sniff-17*answer+1.42*p.breath
  p.shoulder.x+=1.74*sniff
  p.headPitch+=-8+sniff*(2+1.8*sin(phase*12.11))-19*answer
  p.lookY-=.19*answer
  p.roll+=(leader?8:late?17:-14)*answer
  p.brow=.69*answer
  p.open=excited*(.67-.61*sniff)
  p.pant=sin(phase*15)
  p.blink=blinkAt(phase,1.13,3.53,5.22,8.24,9.81)
  p.tail=mix(-34,11,excited)
  wag(p,phase,excited*(1-.83*chase)*(.68+.22*sin(phase*tau)))
  bow(p,t-(leader?1.12:late?3.51+wait:2.18))
  prance(p,t-(leader?3.08:late?5.52+wait:4.28),(leader?7.3:5.8)*pace)
  if(!run){
    if(late){
      // The last dog watches the second invitation instead of mirroring it.
      const watch=hold(t-wait,5.99,6.41,7.05,7.75)
      p.headYaw+=watch*(yaw<90?17:-17)
      p.neckLift+=watch*8.6
      p.earR+=watch*11
    }else{
      bow(p,t-(leader?6.31:5.16))
      if(!leader)prance(p,t-7.17,6.7*pace)
    }
  }
  return {id,pose:p,root}
}

export function previewPlay(t){
  const setup=pairing.formation(555,-62,62)
  return ['stella','molly'].map(id=>playPose(id,setup[id],t))
}
