import { angles, clamp, mix, peak, smooth, tau } from './math.js'
import { restPose } from './body.js'
import { feet, footRest } from './legs.js'
import { frame, blinkAt, atLocal, atWorld } from './gait.js'
import { recorded, blendMarkers, follow } from './motion.js'
import roster from '../desktop/roster.cjs'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
const pulse=(t,c,w)=>peak((t-c)/w)

// Offset the shoulder girdle over planted paws. Synchronize floppy ears to
// footfalls and let each pet respond differently to the same attention.
export function styleDog(p,id,t,{moving=0,sitting=0,affection=0,quiet,tracking,trot,phase=0,energy=.6}={}){
  const k=tau*phase
  const step=moving*(trot?1:.71)
  const rest=(1-moving)*(1-affection)
  const awake=rest*(quiet?.15:.6+.4*energy)
  const idle=awake*(tracking?.18:1)
  const lean=sin(t*1.19+.63*sin(.58*t))*rest
  const beat=step*sin(2*k-.84)
  const side=step*sin(k-.41)
  const touch=affection*(1-moving)
  p.shoulder.z+=.69*lean
  p.hip.z-=.51*lean*(1-sitting)
  p.neckLift-=rest*(1-energy)*4.3
  if(id==='stella'){
    // One ear leads the glance. Keep low while following a moving target.
    const scan=idle*(pulse(t%9.3,2.4,.55)-pulse(t%9.3,4,.79))
    const stalk=step+(tracking?awake*(1-sitting):0)
    p.earL+=13*idle*pulse(t%9.3,2.03,.19)-3*stalk
    p.earR+=15*idle*pulse(t%9.3,3.52,.21)-4*stalk
    p.headYaw+=23*scan
    p.neckYaw+=9*scan
    p.brow+=.65*Math.abs(scan)
    p.shoulder.y-=3.4*stalk
    p.shoulder.x+=1.7*stalk
    p.front.multiply(angles(0,-4*stalk))
    p.neckLift+=3*sitting-8*stalk+5*touch
    p.lookY+=.056*stalk
    p.open*=1-.55*stalk
    p.hip.z+=1.28*touch*sin(14*t)*(1-sitting)
  }else if(id==='molly'){
    const sample=idle*hold(t%8,.82,1.28,2.65,3.14)
    const sniff=sample*(pulse(t%8,1.6,.09)+pulse(t%8,1.85,.12))
    p.neckLift+=9*sample+3*sniff-3*step
    p.headPitch+=12*sample+4*sniff+6*touch
    p.open*=1-sample
    p.tail+=19*sample
    p.shoulder.y+=.93*beat
    p.earSwing=step*9*sin(k-.98)
    p.earR+=step*7*sin(2*k-1.64)
    p.earL+=step*8*sin(2*k-1.37)
    p.wag+=17*touch*sin(t*15)
  }else if(id==='lady'){
    const sigh=idle*hold(t%11,3.1,4,4.61,6.28)
    p.shoulder.z+=1.45*side+1.7*touch
    p.hip.z+=1.61*moving*sin(k-1.42)
    p.shoulder.y-=1.21*moving+.69*beat+1.67*sigh
    p.front.multiply(angles(0,-2*moving,2.6*side+5*touch))
    p.neckLift-=5*rest+3*moving+9*sigh
    p.headPitch+=7*touch-3*sigh
    p.roll-=10*touch+5*sigh
    p.blink=Math.max(p.blink,.71*sigh)
    p.breath+=.74*sigh
    p.earSwing=5*side
  }else if(id==='dutch'){
    const tilt=idle*(pulse(t%8.8,2.3,.46)-.87*pulse(t%8.8,3.24,.56))
    p.roll+=15*tilt+(trot?1.2:4)*side
    p.brow+=.72*Math.abs(tilt)
    if(trot){
      // Load the diagonal pair at mid-stance. The neck counterbalances
      // the rising chest and the loose ears trail each landing.
      const lift=-step*cos(2*k)
      p.shoulder.y+=1.16*lift
      p.hip.y-=.82*step*cos(2*k-.31)
      p.neckLift-=9*step+3.2*lift
      p.headPitch+=.98*beat
      p.earSwing=4*side
      p.earL+=step*(14+12*cos(2*k-.64))
      p.earR+=step*(14+12*cos(2*k-.81))
    }else{
      p.neckLift+=6*step
      p.headPitch+=3.8*beat
      p.shoulder.y+=1.67*beat
      p.hip.y+=step*1.17*sin(2*k-1.61)
      p.earSwing=11*step*sin(k-1.38)-6*tilt
      p.earL+=10*step*sin(2*k-1.52)
      p.earR+=9*step*sin(2*k-1.91)
    }
    p.neckLift+=4*touch
    p.headPitch+=4*touch
    p.hip.z+=(1-sitting)*touch*2.6*sin(10*t)
    p.open=Math.max(p.open,.6*touch)
  }else if(id==='ziggy'){
    // His ears search separately, then his head tips toward whichever
    // one found something. A quick trot sets the long fringe bouncing.
    const u=t%7.1
    const left=idle*hold(u,1.33,1.52,2.67,2.94),right=idle*hold(u,3.71,3.88,4.86,5.13)
    const tilt=idle*(hold(u,1.61,1.97,2.72,3.09)-hold(u,3.97,4.32,4.94,5.33))
    p.earL+=24*left-7*right+step*7*sin(2*k-1.21)
    p.earR+=24*right-7*left+step*7*sin(2*k-1.56)
    p.roll+=17*tilt+1.7*side
    p.headYaw-=6*tilt
    p.brow+=.81*Math.abs(tilt)
    p.neckLift+=5*step+3*Math.abs(tilt)
    p.shoulder.y+=(trot?1.5:.8)*beat
    p.hip.y+=.9*step*sin(2*k-1.7)
    p.headPitch+=1.6*beat
    p.earSwing=(trot?12:7)*step*sin(2*k-1.44)-5*tilt
    p.shoulder.z+=1.2*touch
    p.earR+=9*touch
    p.earL-=4*touch
    p.wag+=14*touch*sin(16*t)
  }
}

// Measured between two right fore contacts in fast_run_02_005. Preserve
// the flexion of the captured back, but resample the four footfalls onto
// the available strip so launch and braking can have shorter strides.
function gallop(p,id,x,side,distance,u){
  const scale=roster.dogScale(id)
  const length=id==='ziggy'?119:id==='molly'?126:id==='stella'?101:112
  const count=Math.max(1.85,distance/(length*scale)+.68)
  const cycles=mix(-.78,count+.78,u)
  const yaw=side===1?0:180
  const course=c=>{
    const v=clamp(c/count)
    const edge=Math.min(v,1-v)
    const ramp=Math.min(.31,.72/count)
    const d=(edge<ramp?edge*edge/(2*ramp):edge-ramp/2)/(1-ramp)
    return frame(x+side*distance*(v<.5?d:1-d),0,yaw)
  }
  const root=course(cycles)
  const w=hold(cycles,-.75,.43,count-.43,count+.75)
  const phase=cycles-Math.floor(cycles)
  const take=k=>recorded('gallop',.175+.3625*k)
  const track=phase<.62?take(phase):blendMarkers(take(phase),take(phase-1),smooth(.62,1,phase))
  follow(p,track,w)
  const bound=id==='dutch'?3.8:id==='ziggy'?3.3:id==='lady'?2.8:id==='stella'?-.9:1.5
  const lift=sin(tau*(phase-.13))
  p.shoulder.y+=w*(bound*lift-1.25)
  p.hip.y+=w*bound*sin(tau*(phase-.58))
  p.neckLift=mix(p.neckLift,id==='stella'?21:30+6*lift,.73*w)
  p.headPitch=mix(p.headPitch,-4+3*lift,.81*w)
  p.headYaw*=1-w
  p.neckYaw*=1-w
  p.earSwing=12*w*sin(tau*phase-1.3)
  p.earL+=w*(11+9*sin(tau*phase-2.31))
  p.earR+=w*(10+10*sin(tau*phase-2.47))
  for(const [i,g] of p.legs.entries()){
    const def=feet[i]
    const offset=[0,-.22,.47,.34][i]
    const plant=def.front?.222:.204
    const center=Math.floor(cycles-offset+plant*.5)+offset
    const swing=clamp((cycles-center-plant*.5)/(1-plant))
    const anchor=c=>{
      const home=footRest(def)
      const speed=smooth(0,90,course(c-.5).origin.distanceTo(course(c+.5).origin)/scale)
      home.x=mix(home.x,def.front?24:-17,speed)
      home.z+=def.s*(def.front?-1:1)*speed
      return atWorld(course(c),home.multiplyScalar(scale))
    }
    const a=anchor(center),b=anchor(center+1)
    const air=sin(PI*swing)*smooth(0,34,a.distanceTo(b))
    const edge=Math.min(swing,1-swing)
    const step=(edge<.16?edge*edge/.32:edge-.08)/.84
    g.foot=atLocal(root,a.lerp(b,swing<.5?step:1-step)).divideScalar(scale)
    g.foot.y+=air*((def.front?14:11)+bound)
    g.angle+=clamp((g.foot.x-footRest(def).x)*.94,-41,39)-air*(def.front?43:12)
    g.toe=air*mix(-61,12,smooth(.23,.86,swing))
    g.shift.x+=clamp((g.foot.x-(def.front?22:-22))*.12,-3,3)
    g.markers.weight=0
  }
  return root
}

// Each paw plants three times during a reversal. The gaze anticipates
// the arc and the hindquarters trail it, then compress for the push-off.
function pivot(p,x,side,u){
  const yaw=v=>90-side*90*cos(PI*clamp(v))
  const facing=yaw(u)
  const load=sin(PI*u)
  p.hip.y-=9*load
  p.shoulder.y-=5*load
  p.front=angles(side*13*load,5*load,side*8*load)
  p.back=angles(-side*12*load,4*load)
  p.headYaw+=side*43*load
  p.neckYaw+=side*21*load
  p.neckLift-=16*load
  p.earSwing=side*14*load
  for(const [i,g] of p.legs.entries()){
    const c=3*clamp((u-(i===0||i===3?0:.1))/.9)
    const start=Math.floor(c)
    const step=smooth(.05,.95,c-start)
    const delta=mix(yaw(start/3),yaw((start+1)/3),step)-facing
    g.foot.applyQuaternion(angles(delta))
    const up=sin(PI*step)
    g.foot.y+=up*7
    g.yaw=delta*.76
    g.turn+=delta*.24
    g.toe-=up*26
  }
  return frame(x,0,facing)
}

export function dogZoom(t,id,run=260,side=1){
  const p=restPose()
  const sprint=hold(t,.49,.8,5.56,5.91)
  const load=pulse(t,.52,.133)
  const settle=pulse(t,5.74,.205)
  const pant=hold(t,5.22,5.72,6.24,6.6)
  let root=frame(0,0,side===1?0:180)
  if(run>=100){
    const half=t<3.13?0:1
    const start=half?side*run:0
    const direction=half?-side:side
    const k=t-.63-2.5*half
    if(k>=0&&k<=1.71)root=gallop(p,id,start,direction,run,k/1.71)
    else if(k>1.71&&k<=2.5)root=pivot(p,start+direction*run,direction,(k-1.71)/.79)
  }else{
    // In a crowd, bounce twice, wait for a reply, then bounce again.
    const k=t<3.13?t-.63:t-3.13
    const bounce=hold(k,0,.24,1.46,1.7)
    const phase=k*1.74
    const hop=(v)=>bounce*Math.max(0,sin(tau*v))
    const height=id==='dutch'?14:id==='ziggy'?16:id==='lady'?7:10
    p.shoulder.y+=hop(phase)*height-bounce*4
    p.hip.y+=hop(phase-.17)*height*.62-bounce*2
    for(const [i,g] of p.legs.entries()){
      const air=hop(phase-(i<2?0:.17)-(i%2)*.08)
      g.foot.y+=air*(i<2?height+5:height*.68)
      g.foot.x+=air*(i<2?4:-4)
      g.toe-=air*41
    }
    p.earSwing=10*bounce*sin(tau*phase-1.2)
    p.roll=side*14*pulse(k,2.13,.25)
  }
  p.breath=sin(t*5.1)
  p.shoulder.y-=12*load+(id==='lady'?8:3)*settle
  p.hip.y-=5*load+4*settle
  p.neckLift-=18*load+(id==='lady'?21:10)*pant
  p.headYaw+=side*(29*pulse(t,.17,.091)-14*pulse(t,.38,.087)+38*pant)
  p.neckYaw+=side*13*pant
  p.headPitch-=4*load+10*pant
  p.open=.66*sprint+.8*pant*(1-sprint)
  p.pant=sin(t*21)
  p.blink=blinkAt(t,.47,2.53,5.55,6.18)
  p.tail+=42*sprint+29*pant*(1-sprint)
  p.wag+=(15*sprint+24*pant)*sin(9.71*t)
  return {pose:p,root}
}
