import {V, angles, smooth, peak, mix, between, tau, rotated, toward} from './math.js'
import {restPose} from './body.js'
import {atLocal,frame,stride,blinkAt} from './gait.js'
import {blendMarkers,follow,recorded} from './motion.js'
import {feet,footRest} from './legs.js'
import {dreaming, moment, moments} from './moments.js'
import {fieldClip, point} from './field.js'
import {bellyClip, bellyRub} from './belly.js'
import {grinClip, bigGrin} from './grin.js'
import {tiltClip, headTilt} from './tilt.js'
import roster from '../desktop/roster.cjs'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)

export const clips=[
  {id:'welcome',title:'Welcome home',duration:6.6},
  {id:'stare',title:'The stare',duration:10.6,dog:'stella'},
  {id:'nap',title:'Afternoon nap',duration:10.8},
  {id:'outside',title:'The outside dance',duration:6},
  ...moments,fieldClip,bellyClip,grinClip,tiltClip
]

function alive(p,t) {
  const breath=sin(tau*t/3.27-.3)
  p.breath=breath
  p.shoulder.y+=.26*breath
  p.hip.y+=.14*breath
  p.neckLift+=.56*sin(tau*t/3.27-.6)
  p.headPitch+=.54*sin(tau*t/3.27+.34)
  p.earR+=1.58*sin(2.8*t)
  p.earL+=1.03*sin(3.16*t-.54)
  p.pant=sin(14*t)
}

function placePaw(leg,root,world,weight=1) {
  const delta=toward(leg.foot,atLocal(root,world)).multiplyScalar(weight)
  leg.foot.add(delta)
  leg.markers.wrist.add(delta)
  leg.markers.knee.addScaledVector(delta,.41)
}

function stare(p,t) {
  const f=follow(p,recorded('sit',t*1.07))
  f.origin.z-=7
  // Redirect the last few footfalls onto the marks for the head-on sit.
  // The right forepaw makes one short backward step as the hips descend.
  f.origin.x-=5.6*hold(t,0,1.67,2.37,3.32)
  const backstep=smooth(2.38,2.76,t)
  const landing=[
    [1.59,1.78,V(-6.4,2.6+3.69*sin(PI*backstep),mix(23.1,15.46,backstep))],
    [1.23,1.57,V(7.21,2.6,14.05)],
    [2.05,2.29,V(-11.41,2.6,-4.5)],
    [1.66,1.93,V(12.46,2.6,-4.9)]
  ]
  p.legs.forEach((leg,i)=>{
    const [a,b,goal]=landing[i]
    placePaw(leg,f,goal,smooth(a,b,t))
    if(i===0)leg.toe-=23*sin(PI*backstep)
  })
  const seated=smooth(2.07,3.29,t)
  const glance=hold(t,0,.13,.25,.46)
  const tilt=smooth(8.55,9.07,t)-.13*smooth(9.09,9.39,t)
  p.neckLift=mix(52+19*seated,p.neckLift,.12)+.39*p.breath
  p.neckYaw=mix(p.neckYaw*.22,0,seated)
  p.headYaw=90-f.yaw-8*glance
  p.lookX=-.09*glance
  p.headPitch=-13.5+.33*p.breath+3.1*seatDip(t)+tilt*1.6
  p.lookY=.035
  p.roll=-13.8*tilt+1.15*sin(t*3)*(1-seated)
  p.shoulder.y+=.24*p.breath
  p.brow=tilt*.87
  p.earL+=9*peak((t-5.18)/.085)+tilt*5
  p.earR-=4*peak((t-8.7)/.135)
  p.blink=blinkAt(t,.35,2.21,6.74,9.93)
  return f
}
const seatDip=t=>sin(PI*smooth(2.15,3.25,t))

function welcome(p,t) {
  const f=follow(p,recorded('greet',t*1.18))
  const perk=hold(t,.17,.44,1.94,2.59)
  const lean=hold(t,2.55,3.09,4.2,4.98)
  const rub=lean*sin(6.89*t+.4)
  const turn=smooth(4.73,5.41,t)
  const wag=hold(t,.26,.79,4.36,5.91)
  const beat=14.7*t-.65*sin(3.2*t)
  const gather=peak((t-1.634)/.214)
  p.hip.y+=5.3*gather
  p.shoulder.y+=2.4*gather
  for(const i of [2,3]){
    const leg=p.legs[i]
    const first=i===2?smooth(.492,.396,t):smooth(.96,.769,t)
    const last=i===2?smooth(1.51,1.59,t):smooth(1.41,1.58,t)
    const direction=i===2?7:8+25*smooth(2.12,2.26,t)
    const offset=rotated(V(-6.65*first-6*last),angles(direction-f.yaw))
    leg.foot.add(offset)
    leg.markers.wrist.add(offset)
    leg.markers.knee.addScaledVector(offset,.56)
    leg.markers.wrist.y+=2.21*(first+last)
    leg.markers.knee.y+=3.36*gather
  }
  p.hip.z+=wag*1.61*sin(beat)
  p.wag=wag*sin(beat-.8)*31
  p.tail+=39*wag
  p.neckLift=mix(50,p.neckLift,.52)+3*perk+8*lean+2.2*rub+.68*p.breath
  p.neckYaw=p.neckYaw*.32+7*lean+17*turn
  p.headPitch=mix(-7,p.headPitch,.29)+2.6*perk+10*lean+2.4*rub-1.6*turn+.5*p.breath
  p.headYaw=mix(9-f.yaw,p.headYaw,.23)+19*lean+2*rub
  p.headYaw=mix(p.headYaw,90-f.yaw,turn)
  p.lookX=.19*peak((t-4.81)/.22)
  p.lookY=.081*perk+.045*turn
  p.roll=-15*lean+4*rub+7.6*turn+1.9*perk*sin(7.11*t)
  p.earL+=10*(1-perk)+lean*23-8*turn+6*peak((t-1.84)/.11)
  p.earR+=9*(1-perk)+lean*16-4*turn+6*peak((t-1.91)/.12)
  p.open=.72*hold(t,.54,1.05,2.3,2.94)+.43*turn
  p.blink=Math.max(hold(t,2.7,2.93,4.42,4.75),blinkAt(t,.53,2.13,5.78))
  p.shoulder.x+=lean*1.8
  p.shoulder.y+=.25*p.breath
  p.shoulder.z+=lean*1.54
  return f
}

function nap(p,t,waking,id) {
  const large=roster.isLargeDog(id)
  const active=hold(t,.28,1.07,3.01,4.01)
  const circle=u=>{
    const theta=smooth(0,5.12,u)
    const turn=large?58*smooth(2.61,5.12,u):0
    return frame(-5+23*sin(tau*theta),18*(1-cos(tau*theta)),360*theta+turn)
  }
  const f=stride(p,circle,(t-.52)*1.54,{id,turning:1,amplitude:active,plant:.51,stepHeight:5.3,scale:roster.dogScale(id)})
  // Shift onto the far hip and let the forelegs take the weight.
  // The head follows the chest down.
  const sink=smooth(3.82,5.14,t)
  const fold=smooth(4.68,6.19,t)
  const curl=smooth(5.79,7.42,t)
  const rest=smooth(6.38,7.61,t)
  const interest=hold(t,.19,.9,3.16,4.69)
  const sniff=interest*(1-.17*peak((t-1.65)/.31)-.095*peak((t-2.75)/.25))
  const low=(1-waking)*sniff
  const check=(1-waking)*hold(t,3.53,4.64,5.23,6.34)
  const period={stella:4.14,molly:3.63,lady:4.74,dutch:4.28,ziggy:3.12}[id]??4.14
  const breath=cos(tau*(t-7.37)/period)
  p.breath=mix(p.breath,breath,fold)
  p.shoulder.y-=6.4*low
  p.hip.lerp(large?V(-19.65,11.15,-.83):V(-15.7,10.62,.41),sink)
  p.shoulder.lerp(large?V(18.7,14.48,.13):V(16.1,13.02,.42),fold)
  p.hip.y+=fold*.18*breath
  p.shoulder.y+=fold*.26*breath
  p.front=angles(17*active+29*fold+17*curl,21*(sink-fold)-4*fold-6*low,9*fold)
  p.back=angles(-14*active-22*sink-14*curl,26*(sink-fold)+4*curl,-17*sink)
  p.arc=V(0,2*(sink-fold),-4.2*active-6.41*fold)
  p.neckLift+=-111*low-23*check-36*fold-28*curl+1.4*active*sin(13*t)
  p.neckYaw=29*active+7*check+49*fold+44*curl
  p.headYaw=46*active+12*check+59*fold+93*curl
  p.headPitch+=-8-54*low-21*check-14*fold+12*curl
  p.roll=3*active+6*fold+7*curl
  p.earL+=10*low+26*curl+13*peak((t-9.35)/.098)
  p.earR+=8*low+13*fold+22*curl
  p.blink=Math.max(blinkAt(t,.34,2.58,4.23,5.8),smooth(6.42,7.02,t))
  p.brow=-.35*rest
  if(large){
    // Lady and Dutch pause to look around, then lower their chins
    // between outstretched paws.
    p.front=angles(17*active,21*(sink-fold)-3*fold-6*low,2*fold)
    p.back=angles(-14*active-18*sink,26*(sink-fold),-31*sink)
    p.arc.z=-4.2*active-1.26*fold
    p.neckTuck=8.11*curl
    p.neckLift=mix(p.neckLift,47-59.6*curl-1.29*breath,fold)
    p.neckYaw=mix(p.neckYaw,5-5*curl,fold)
    p.headYaw=mix(p.headYaw,23*(1-curl),fold)
    p.headPitch=mix(p.headPitch,-9-4.7*curl,fold)
    p.roll=mix(p.roll,-8.4+6.6*curl,fold)
    p.lookY=.14*curl
    p.blink=Math.max(blinkAt(t,.34,2.58,4.23,5.76,7.21),smooth(7.9,8.73,t))
  }
  if(id==='stella'){
    const listen=hold(t%18.1,10.7,10.91,11.68,12.13)*curl
    p.earR-=26*listen
    p.earL-=8*listen
    p.blink*=1-.27*listen
    p.neckLift+=4*listen
  }else if(id==='molly'){
    // Leave a gap in the curl. Catch a scent in her sleep.
    const twitch=rest*(peak((t%13.8-9.9)/.13)+.8*peak((t%13.8-10.22)/.11))
    p.neckYaw-=11*curl
    p.headYaw-=21*curl
    p.headPitch+=4*twitch
    p.earSwing=6*twitch
  }else if(id==='lady'){
    const sigh=hold(t%21.7,7.37,8.31,8.63,10.17)
    p.breath+=.82*sigh
    p.shoulder.y+=.87*sigh
    p.roll-=9*curl
    p.headYaw+=13*curl
  }else if(id==='dutch'){
    p.headYaw-=17*curl
    p.neckYaw-=9*curl
    p.roll+=14*curl
    p.open=.21*curl
    p.pant=breath
  }else if(id==='ziggy'){
    // He tucks into a tight ball, but one ear stays on duty.
    const listen=hold(t%15.7,9.96,10.13,11.21,11.62)*curl
    p.neckYaw+=6*curl
    p.earR+=9*curl-31*listen
    p.earL+=12*curl+11*peak((t%15.7-12.4)/.09)*curl
    p.blink*=1-.34*listen
    p.shoulder.y+=.19*fold*breath
  }

  // Folded joints need explicit bend planes. A standing pole vector becomes
  // ambiguous once the hocks and wrists are lying across the floor.
  const target=large?[
    [V(45.54,2.63,4.81),-8,4,V(20.2,4.16,10.43),V(39.87,3.18,5.63)],
    [V(46.41,2.61,-4.79),8,-5,V(21.02,4.09,-10.52),V(40.72,3.24,-5.72)],
    [V(-12.3,2.7,29.8),47,19,V(-6.88,10.78,17.15),V(-20.58,3.1,23.17)],
    [V(-8.72,2.64,1.93),26,7,V(-2.33,5.38,-7.81),V(-18.29,2.98,-2.91)]
  ]:[
    [V(4.1,2.65,27.6),157,8,V(5.2,4.25,9.37),V(9.88,3.02,24.7)],
    [V(10.5,2.62,21.7),119,-6,V(18.65,3.78,.2),V(13.35,3.27,16.21)],
    [V(-7.6,2.69,24.96),18,12,V(-3.22,11.02,18.99),V(-18.56,2.91,20.52)],
    [V(2.6,2.64,-4.4),5,7,V(-1.4,7,-6.8),V(-9.3,2.78,-6.18)]
  ]
  if(id==='lady'){
    target[0][0].add(V(3.3,0,3.9))
    target[2][0].add(V(-5,0,5))
  }else if(id==='dutch'){
    target[1][0].add(V(-6.3,0,-4.6))
    target[0][0].add(V(1.5,0,-2.4))
  }
  p.legs.forEach((g,i)=>{
    const [goal,yaw,roll,knee,wrist]=target[i]
    const {front,s}=feet[i]
    const turn=front?fold:sink
    const u=front?(large?smooth(4.67,6.26,t+s*.144):smooth(4.96,6.42,t+s*.155)):smooth(3.74,5.18,t+s*.138)
    const lift=sin(PI*u)
    if(u>0) {
      const pivot=front?V((large?31:39)+s,3.12,s*9.5):V(-2.86,2.75,s*12.4)
      const forward=smooth(0,.38,u)
      const side=smooth(.38,1,u)
      g.foot.lerp(pivot,forward).lerp(goal,side)
      g.foot.y+=Math.max(0,sin(forward*PI))*(front?2.63:3.4)+sin(side*PI)*1.54
      g.foot.z+=s*lift*2.38+(front&&!large?4.76:0)*sin(side*PI)
      g.foot.x+=(front&&!large?9.77:0)*sin(side*PI)
      g.yaw=mix(g.yaw,yaw,side)
      g.angle=mix(g.angle,front?85:87,turn)
      g.toe=-lift*9
      g.roll=side*roll
      g.spread+=s*.41*turn
      if(front)g.shift.y+=turn*(large?4.12:2)
      if(i===2)g.shift.addScaledVector(V(-4.27,-.26,1.22),sink)
      const pastern=rotated(toward(goal,wrist),angles(g.yaw-yaw))
      const folded=g.foot.clone().add(pastern)
      g.markers={knee,wrist:folded,weight:large&&front?smooth(.7,1,fold):smooth(.47,1,u)}
    }
  })
  return f
}

// Keep the shoulder-to-pelvis rotation through takeoff and landing. The
// approach is shorter than in the capture to fit a desktop at pet scale.
function outside(p,t) {
  const alert=smooth(.06,.39,t)
  const ready=peak((t-.49)/.127)
  const launch=smooth(.39,.77,t)
  const spin=recorded('spin',(t-.6)*1.065)
  spin.origin.x+=15
  spin.yaw=mix(11,spin.yaw,launch)
  const leap=recorded('leap',(t-1.9)*1.18)
  leap.origin.x+=152.67
  leap.origin.z-=6
  leap.yaw-=360
  const join=smooth(2.04,2.29,t)
  const track=blendMarkers(spin,leap,join)
  const stop=smooth(3.98,5.08,t)
  const f=follow(p,track,launch*(1-stop))
  const flight=hold(t,2.62,2.96,3.16,3.51)
  const attention=hold(t,.04,.31,.42,.88)+hold(t,1.66,2.12,3.56,3.98)
  const look=smooth(3.5,4.14,t)
  const wag=hold(t,.29,.54,5.35,5.96)
  const high=peak((t-3.015)/.163)
  const impact=peak((t-3.43)/.095)
  p.hip.z+=wag*(1-.87*flight)*1.4*sin(16.81*t)
  p.wag=wag*32*sin(16.81*t-.54)
  p.tail+=41*wag
  p.shoulder.y-=5.2*ready
  p.hip.y-=3.45*ready
  for(const [i,g] of p.legs.entries()){
    const {s,front}=feet[i]
    const tuck=hold(t,2.69,2.91+.025*s,3.016+.032*s,3.32)
    // The inside forepaw supports her while the outside foot sweeps past.
    // Stagger the two steps that join the turn to the run-up.
    if(i===1&&t<.81) {
      const u=smooth(.356,.538,t)
      const mark=between(V(16.1,2.6,-52.9),V(11.1,2.6,-49.1),u)
      mark.y+=sin(PI*u)*2.8
      placePaw(g,f,mark,smooth(.81,.762,t))
    }
    if(i===0&&t>1.97&&t<2.29){
      const u=smooth(2.124,2.255,t)
      const mark=between(V(21,2.6,11.1),V(40.6,2.6,6.1),u)
      mark.y+=sin(PI*u)*4.05
      placePaw(g,f,mark,hold(t,1.97,2.02,2.245,2.29))
    }
    if(i===3&&t>1.97&&t<2.29){
      const u=smooth(2.01,2.122,t)
      const mark=between(V(1.1,2.6,-29.3),V(-9,2.6,-6.1),u)
      mark.y+=sin(PI*u)*3.81
      placePaw(g,f,mark,hold(t,1.97,2.01,2.235,2.29))
    }
    const step=(i===1?0:3.71*sin(PI*launch))+((i===0||i===3)?0:3.3*sin(PI*join))
    g.foot.y+=step
    g.markers.wrist.y+=step
    g.markers.knee.y+=step*.45
    g.toe-=step*4
    if(front){
      g.markers.knee.addScaledVector(V(-4,3),tuck)
      g.markers.wrist.addScaledVector(V(-3,11+s*1.76),tuck)
      g.foot.copy(between(g.foot,g.markers.wrist.clone().add(V(-2,-5.1)),tuck))
      g.toe=mix(g.toe,-58-8*s,tuck)
    } else {
      const kick=tuck*smooth(3,11,g.foot.y)
      g.foot.addScaledVector(V(-5.6,-2.9),kick)
      g.markers.wrist.x-=3.2*kick
      g.toe=mix(g.toe,-49-8*s,kick)
    }
    // Set each paw down on its own beat as she squares up again.
    const placed=smooth(3.89+i*.23,4.19+i*.23,t)
    if(placed>0||stop>0) {
      g.foot.copy(between(track.points[9+i*4],footRest(feet[i]),placed))
      g.foot.y+=Math.sin(placed*PI)*2.45
    }
  }
  p.neckLift=mix(p.neckLift,56+7.5*alert,attention*.55)-12*ready-8*impact-12*flight
  p.neckLift=mix(p.neckLift,53,look)+.58*p.breath
  p.neckYaw=mix(p.neckYaw,-3,attention*.84)
  p.neckYaw=mix(p.neckYaw,10,look)
  p.headYaw=mix(p.headYaw,3+3*flight,attention*.78)
  p.headYaw=mix(p.headYaw,-270-f.yaw,look)
  p.headPitch=mix(-8,p.headPitch,launch)
  p.headPitch=mix(p.headPitch,7+4*high,attention)-6*ready
  p.headPitch=mix(p.headPitch,-7+1.31*sin(8*t),look)
  p.roll=2-12*smooth(4.43,4.87,t)-6*flight
  p.brow=attention*.55
  p.earL+=11-13*attention+9*flight+19*impact
  p.earR+=8-11*attention+14*flight+13*impact
  p.open=hold(t,.5,.87,5.49,6)*(.71+.072*p.pant)
  p.blink=blinkAt(t,.54,1.65,3.43,5.48)
  return f
}

// The recorded clips and window scenes travel at the original dogs' size.
// Shorten the path with a small dog so his paws still grip the floor.
const travels=['welcome','outside','stare','leash']
export function sample(scene,t,waking=false,id='stella'){
  const state=take(scene,t,waking,id),scale=roster.dogScale(id)
  if(scale<1&&travels.includes(scene)){
    state.root.origin.multiplyScalar(scale)
    if(state.cue?.origin)state.cue.origin=state.cue.origin.clone().multiplyScalar(scale)
  }
  return state
}

function take(scene,t,waking,id){
  const p=restPose()
  alive(p,t)
  let f
  switch(scene) {
    case 'point': return point(t)
    case 'belly': f=bellyRub(p,t); break
    case 'grin': f=bigGrin(p,t); break
    case 'tilt': f=headTilt(p,t); break
    case 'stare': f=stare(p,t); break
    case 'welcome': f=welcome(p,t); break
    case 'nap':
    case 'dream': {
      const k=scene==='dream'?7.63+t:t
      f=nap(p,k,waking,id)
      if(k>7.63&&!waking)dreaming(p,k-7.63)
      break
    }
    case 'outside': f=outside(p,t); break
    default: return {pose:p,...moment(scene,p,t)}
  }
  const cue=scene==='welcome'?{name:'stroke',time:t}:scene==='outside'?{name:'leash',time:t}:null
  return {pose:p,root:f,cue}
}
