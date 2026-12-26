import { V, angles, rotated, mix, peak, smooth } from './math.js'
import { atWorld, frame, stride, blinkAt } from './gait.js'
import { headFrame, restPose } from './body.js'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
const pulse=(t,c,w)=>peak((t-c)/w)

export const moments=[
  {id:'stretch',title:'Stretch & yawn',duration:7.4,heading:20},
  {id:'wiggle',title:'Happy wiggle',duration:4.6,heading:39},
  {id:'care',title:'Ear scratches',duration:8.1,heading:54},
  {id:'leash',title:'Walk time',duration:7.7,heading:20},
  {id:'sniff',title:'New download',duration:5.9,heading:17},
  {id:'dream',title:'Dreaming',duration:7.2},
  {id:'peek',title:'Peekaboo',duration:6.1,heading:109},
  {id:'chin',title:'Chin rest',duration:7.2,heading:90}
]

// A beat starts at the pelvis. The short nub follows it, the rib cage
// counterbalances, and the planted paws stay fixed on the floor.
export function wag(p,t,weight) {
  const phase=13.68*t+.47*sin(t*4.42)+.16*sin(t*8)
  const sweep=sin(phase)*weight
  p.hip.z+=3.75*sweep
  p.hip.y-=weight*(.92+.87*cos(phase*2-.31))
  p.back.multiply(angles(-8*sweep,0,4.2*sweep))
  p.arc.z+=.78*sin(phase-.72)*weight
  p.shoulder.z-=.71*weight*sin(phase-.87)
  p.front.multiply(angles(1.6*sweep,0,-1.8*sweep))
  p.wag+=44*weight*sin(phase-.64)
  p.tail=Math.max(p.tail,-36+34*weight)
}

function stretch(p,t){
  // She steps forward one paw at a time, loads the hind feet, then lets
  // the wrists and elbows settle. The jaw opens late in the recovery.
  const down=hold(t,.64,1.96,3.14,4.48)
  const reach=hold(t,.32,1.58,3.5,4.58)
  const sink=hold(t,1.29,2.33,2.92,3.91)
  const head=hold(t,.34,2.18,2.95,4.42)
  const gather=pulse(t,3.96,.36)
  const inhale=hold(t,4.22,5.37,5.87,6.49)
  const yawn=hold(t,4.49,5.42,5.87,6.31)
  const close=pulse(t,6.37,.16)
  p.hip.x+=.63*reach-1.9*sink+2.7*gather
  p.hip.y+=1.95*down-.81*gather
  p.shoulder.x+=2.6*reach-12.47*down-1.47*sink+2.86*gather
  p.shoulder.y-=25.23*down+3.4*sink+1.26*reach
  p.back=angles(0,-22*down-3*sink)
  p.front=angles(0,-39*down+3*sink)
  p.arc.y=1.18*down-.35*sink
  for(let i=0;i<2;i++){
    const g=p.legs[i],s=i?-1:1
    const out=smooth(.33+i*.365,.89+i*.365,t)
    const back=smooth(3.58+(1-i)*.41,4.17+(1-i)*.41,t)
    const w=out-back
    const lift=sin(PI*out)+sin(PI*back)
    g.foot.lerp(V(39.8+s*1.63,2.6,s*8.48),w)
    g.foot.y+=lift*3.28
    g.toe=-lift*18
    g.angle+=w*21+down*43+sink*11
    g.shift.x+=1.7*reach
    g.shift.y+=1.36*down
    g.fold={point:V(14.2+.99*s,4.71+.36*s,s*8.64),weight:smooth(.61,1,down)}
  }
  p.neckLift-=51.5*head+7.2*sink+5.15*gather-9.7*inhale+5.9*close
  p.headPitch+=-8.1-9.15*reach+12.7*down-3.51*gather+14*inhale-6*close
  p.headYaw=8+4.57*sink+23*smooth(3.81,4.87,t)+11.6*smooth(6.21,6.78,t)
  p.neckYaw=p.headYaw*.33
  p.roll=2.1*down-5.04*inhale+4.3*close
  p.earL+=10*down+28*inhale+8*close
  p.earR+=14*down+23*inhale+13*pulse(t,6.52,.075)
  p.open=.10*inhale+1.13*yawn-.029*sin(9*t)*yawn
  p.yawn=yawn
  p.blink=Math.max(blinkAt(t,.54,3.68,6.93),.86*sink,hold(t,4.78,5.17,6.13,6.56))
  p.breath+=inhale*.69
  p.brow=-.23*down+.45*inhale
}

function wiggle(p,t) {
  const first=hold(t,.19,.71,1.97,2.53)
  const second=hold(t,2.47,2.85,3.9,4.56)
  const dip=pulse(t,.56,.19)+.73*pulse(t,2.77,.237)
  const happy=first+second
  p.shoulder.y-=3.38*dip
  p.shoulder.x+=2.21*dip
  p.headYaw+=43+8*happy+4*sin(t*3.58)
  p.neckYaw=15+4.1*happy
  p.roll=-3-9*pulse(t,2.39,.31)+2*sin(t*6.74)*happy
  p.neckLift+=5*happy-8*dip
  p.headPitch+=-10+4.46*happy-6*dip
  p.earL+=13*first+22*second+4*dip
  p.earR+=16*first+18*second
  p.blink=blinkAt(t,.54,2.73,4.25)
  p.open=.73*hold(t,.4,1.08,3.96,4.51)+.042*p.pant*happy
  // Two little forward steps, a pause, then she squares up again.
  // Keep the loaded paw still and shift the chest toward that side.
  for(let i=0;i<2;i++){
    const g=p.legs[i],side=i?-1:1
    const forward=smooth(.83+i*.33,1.12+i*.33,t)
    const back=smooth(2.85+i*.37,3.19+i*.37,t)
    const placed=forward-back
    const swing=sin(PI*forward)+sin(PI*back)
    g.foot.x+=placed*(4.85-i)
    g.foot.y+=swing*4.18
    g.angle+=placed*6.21-swing*12.97
    g.toe-=swing*22.61
    p.shoulder.z-=side*swing*1.42
    p.shoulder.x+=placed*.93
    p.shoulder.y-=placed*.52
    p.neckLift+=swing*1.34
    p.roll-=swing*side*1.3
  }
  wag(p,t,happy)
}

// Reuse the same response for a dragged hand and the review choreography.
// side is the touched ear, in Stella's local coordinates.
export function affection(p,{amount,side,chest,motion,nudge,aim=0},t) {
  const rub=amount*motion*sin(12.3*t+.47*sin(t*4.1))
  p.headPitch=mix(p.headPitch,-1.7+10*chest+.93*rub,amount)+4.2*nudge
  p.neckLift+=amount*(3.4+6*chest)+1.16*rub-9.4*nudge
  p.shoulder.x+=2.16*nudge
  p.headYaw+=side*(6.6*amount+1.56*rub)+nudge*aim
  p.neckYaw+=side*amount*8.4+nudge*aim*.59
  p.shoulder.z+=side*amount*1.14
  p.roll=mix(p.roll,side*(-19+2.61*rub)+(1-Math.abs(side))*5.9,amount)-5*nudge
  p.earL+=(23-14*side)*amount+3.61*rub-2.6*nudge
  p.earR+=(26+12*side)*amount+2.18*rub-5*nudge
  p.blink=Math.max(p.blink,smooth(.15,.72,amount))
  p.open*=1-amount
  p.brow+=.92*nudge
  p.lookY+=.094*nudge
}

// A quieter version of the same lean, with open eyes. It says where the
// scratch should go before a hand arrives.
export function offerSpot(p,zone,amount) {
  if(!zone||amount<.001)return
  const side=zone==='left'?-1:zone==='right'?1:0
  if(side){
    p.roll-=side*17*amount
    p.headYaw+=side*7*amount
    p.neckYaw+=side*8*amount
    p.shoulder.z+=side*1.2*amount
    p.neckLift-=2.4*amount
    p[side<0?'earL':'earR']+=17*amount
  }else if(zone==='chest'){
    p.neckLift+=11*amount
    p.headPitch+=21*amount
    p.shoulder.x+=2.6*amount
  }else if(zone==='back'){
    p.shoulder.y-=3*amount
    p.neckLift-=17*amount
    p.headPitch-=5*amount
    p.roll+=9*amount
  }else{
    p.neckLift-=15*amount
    p.headPitch-=17*amount
    p.roll+=5*amount
  }
  p.brow+=.5*amount
}

function care(p,t) {
  const ear=hold(t,.47,1.03,2.46,3.38)
  const chest=hold(t,3.03,3.82,5.16,5.68)
  const nudge=pulse(t,6.37,.28)+.48*pulse(t,6.85,.21)
  const amount=ear+chest
  p.headYaw=33
  p.neckYaw=10
  p.headPitch-=10
  p.neckLift+=2
  p.blink=blinkAt(t,2.98,7.33)
  p.lookX=-.14*hold(t,5.37,5.88,6.8,7.17)
  affection(p,{amount,side:ear,chest,motion:1,nudge,aim:-12},t)
  wag(p,t,.39*amount)
}

// The curled pose has explicit paw and joint markers. Keep the twitch small
// and carry it through the wrist so the paw never detaches from the leg.
export function dreaming(p,t) {
  const k=t%27.4
  const run=hold(k,1.69,2.28,3.89,4.84)
  const flinch=pulse(k,.81,.098)+.65*pulse(k,1.09,.08)+.87*pulse(k,5.92,.08)
  const phase=k*12.7+.56*sin(3*k)
  for(const [i,g] of p.legs.entries()) {
    const a=phase+[0,3.36,3.07,.26][i]
    const intensity=[1,.62,.85,.23][i]
    const lift=(.52+.48*cos(a))*run
    const kick=sin(a)*run
    const delta=V((i<2?-1:1)*(kick*2.17+flinch),lift*1.64+.63*flinch,kick*1.28)
      .multiplyScalar(intensity)
    g.foot.add(delta)
    g.markers.wrist.addScaledVector(delta,.83)
    g.markers.knee.addScaledVector(delta,.38)
    g.toe+=intensity*(9*kick+7*flinch)
    g.roll+=intensity*lift*5.83
  }
  p.earR+=22*flinch+7.1*run*sin(phase-.16)
  p.earL+=12*pulse(k,4.57,.11)+16*pulse(k,4.82,.063)
  p.neckLift+=1.7*flinch+run*(.99+.46*cos(phase))
  p.headYaw+=1.09*flinch+.71*run*sin(phase)
  p.wag+=13*run*sin(phase-.61)
  p.hip.z+=run*.42*sin(phase)
}

function investigate(p,t,carry) {
  const low=carry?hold(t,.38,1.41,1.71,2.7):hold(t,.54,1.76,3.64,4.72)
  const inhale=carry?0:(.66*pulse(t,2.12,.16)+pulse(t,2.44,.133)+1.3*pulse(t,3.19,.15))
  const dip=low-.042*inhale
  const curious=carry?0:hold(t,4.32,4.88,5.35,5.93)
  p.hip.y-=3.14*dip
  p.hip.x+=1.65*dip
  p.shoulder.y-=dip*(carry?12.15:8.45)
  p.shoulder.x+=2.32*dip
  p.front.multiply(angles(0,-13*dip))
  p.back.multiply(angles(0,-7.15*dip))
  p.arc.y+=1.14*dip
  p.neckLift-=(carry?108:99.4)*dip
  p.headPitch+=-8-(carry?51:47)*dip+1.4*inhale
  p.headYaw+=(1-low)*8+(carry?0:low*(3+13*sin(t*3.01)))+curious*43
  p.neckYaw+=(carry?0:low*8*sin(t*3.01))+curious*14
  p.roll+=curious*14.25
  p.lookY-=.09*hold(t,0,.28,.56,1.24)
  p.earL+=dip*14+9.5*curious
  p.earR+=dip*11-5*curious
  p.blink=Math.max(p.blink,blinkAt(t,.51,carry?2.4:3.97,5.51))
  p.brow+=curious*.95
}

const bringRoute=cycles=>{
  const u=smooth(0,3.12,cycles)
  return frame(57*u-12*u*u,29*u+28*u*u,20+50*u)
}
export const leashGrip=p=>{
  const head=headFrame(p)
  return head.p.add(rotated(V(11.04,-6.9),head.q))
}
const pickUp=restPose()
investigate(pickUp,1.53,true)
const leashOrigin=atWorld(bringRoute(0),leashGrip(pickUp))

function bring(p,t) {
  const step=(t-2.52)*1.47
  const moving=hold(t,2.43,2.81,4.35,4.79)
  const root=stride(p,bringRoute,step,{amplitude:moving,stepHeight:6.13})
  const carry=smooth(1.45,1.7,t)
  // Freeze the breathing offsets at the bite so the prop meets the jaw.
  const grip=hold(t,.93,1.39,1.73,2.23)
  p.neckLift=mix(p.neckLift,53.18,grip)
  p.headPitch*=1-grip
  p.shoulder.y=mix(p.shoulder.y,43.25,grip)
  p.hip.y=mix(p.hip.y,45.1,grip)
  investigate(p,t,true)
  const offer=hold(t,4.69,5.34,6.42,7.44)
  const lift=hold(t,2.09,2.69,6.72,7.55)
  p.headYaw+=smooth(2.61,4.9,t)*12+offer*3
  p.neckYaw+=6*smooth(2.59,4.73,t)
  p.neckLift+=4.51*lift-8.12*offer
  p.headPitch+=2.2*lift+3.4*offer
  p.roll-=10.72*offer
  p.open=.55*hold(t,1.02,1.37,1.44,1.68)+.178*carry+.25*pulse(t,7.05,.12)
  p.earL+=offer*5.8
  p.brow+=offer*.84
  p.blink=Math.max(p.blink,blinkAt(t,4.11,6.81))
  wag(p,t,.87*hold(t,4.37,4.89,6.5,7.51))
  return {root,cue:{name:'carry',time:t,grip:carry,origin:leashOrigin}}
}

function windowLook(p,t,chin) {
  const rest=hold(t,.62,1.76,5.99,6.92)
  const listen=hold(t,1.33,2.1,3.24,3.8)
  p.neckLift+=chin?4-23*rest:3.88*listen
  p.headPitch+=chin?-8+2*rest:-12+2*listen
  p.headYaw=chin?1.9*sin(t*1.61):-19+4.51*sin(t*2.3)
  if(!chin){
    p.neckYaw=52+3.21*listen
    p.neckLift-=16
    p.shoulder.z+=5.25
  }
  p.roll=chin?-5.1*rest:12*listen-7.7*hold(t,3.52,4.11,4.8,5.32)
  p.earL+=chin?16*rest:7*listen+8*pulse(t,4.42,.091)
  p.earR+=chin?19*rest:11*pulse(t,2.81,.072)
  p.blink=chin?Math.max(.95*hold(t,2.47,3.03,4.54,5.17),blinkAt(t,.93,5.75)):blinkAt(t,.85,3.31,4.83)
  p.brow=chin?-.32*rest:.77*listen
  p.lookY=chin?.12*rest:-.079
  p.lookX=chin?0:-.12*listen
}

export function windowReveal(id,t) {
  return id==='chin'?hold(t,0,.81,6.42,7.19):hold(t,.12,1.09,5,5.89)
}

export function moment(id,p,t) {
  const def=moments.find(c=>c.id===id)
  const root=frame(0,0,def.heading)
  if(id==='leash')return bring(p,t)
  let cue
  if(id==='stretch') stretch(p,t)
  if(id==='wiggle') wiggle(p,t)
  if(id==='care'){care(p,t);cue={name:'caress',time:t}}
  if(id==='sniff'){investigate(p,t,false);cue={name:'download',time:t}}
  if(id==='chin'||id==='peek'){
    windowLook(p,t,id==='chin')
    cue={name:id,time:t,reveal:windowReveal(id,t)}
  }
  return {root,cue}
}
