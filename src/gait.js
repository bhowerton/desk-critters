import { V, angles, rotated, between, clamp, mix, smooth, tau, toward } from './math.js'
import { feet, footRest } from './legs.js'
import { recorded, blendMarkers, follow } from './motion.js'

// Frame of the torso on a path. Place contacts in world space, then solve
// backwards into the moving frame. Thus the paw can stay put through a turn.
export const frame=(x,z=0,yaw=0)=>({origin:V(x,0,z),yaw})
export const atWorld=(f,p)=>rotated(p,angles(f.yaw)).add(f.origin)
export const atLocal=(f,p)=>rotated(p.clone().sub(f.origin),angles(-f.yaw))

function cycle(phase,trot){
  // One complete stride between right fore contacts. Crossfade adjacent
  // passes through mid-stance so the walk can loop without snapping.
  const period=trot?.46:.723
  const lead=trot?.18:.394
  const time=phase-Math.floor(phase)
  const at=u=>recorded(trot?'trot':'walk',lead+period*u)
  return time<.68?at(time):blendMarkers(at(time),at(time-1),smooth(.68,1,time))
}

// Alter swing and stance independently of cadence. Lady keeps her pads
// loaded longer, Molly runs narrow, Dutch picks up his feet and Ziggy
// patters along on quick, light steps.
const footing={
  stella:{load:-.011,lift:.91,width:.16},
  molly:{load:-.033,lift:1.08,width:-.33},
  lady:{load:.031,lift:.89,width:.92},
  dutch:{load:-.016,lift:1.27,width:.51},
  ziggy:{load:-.042,lift:1.19,width:-.14}
}
// Distance per stride at the same cadence, shared by live travel and Studio.
export function dogStrideLength(id,trot){
  if(id==='dutch')return trot?1.23:1.08
  return {molly:1.115,stella:.96,lady:1.04,ziggy:trot?.71:.64}[id]??1
}

export function stride(p, route, cycles, options={}) {
  const style=footing[options.id]
  const {trot=false,plant=(trot?.44:.608)+(style?.load??0),stepHeight=5.7,amplitude=1,turning=0,scale=1}=options
  const running=options.id==='dutch'&&trot&&!options.backing
  const now=route(cycles)
  const track=cycle(cycles,trot)
  const lift=p.neckLift, yaw=p.neckYaw, pitch=p.headPitch
  follow(p,track,.86*amplitude)
  p.headPitch=pitch+(p.headPitch-pitch+10*amplitude)*.22
  p.neckLift=lift+(p.neckLift-lift+16*amplitude)*.31
  p.neckYaw=yaw
  p.headYaw=0
  const h=amplitude*(trot?1.4:.83)
  p.earR+=h*2.27*Math.sin(cycles*2*tau-1.1)
  p.earL+=h*2.53*Math.sin(cycles*2*tau-.92)
  // Support windows change discretely at touchdown. Use a sliding time
  // window for the motion blend so an elbow cannot pop on the last step.
  const behind=route(cycles-.5),ahead=route(cycles+.5)
  const influence=smooth(12,52,behind.origin.distanceTo(ahead.origin))
    *smooth(90,25,Math.abs(ahead.yaw-behind.yaw))
  // Dutch drives through the opposite hind paw with each forefoot. Keep
  // both pads together through takeoff, including on short approaches.
  const drive=running?amplitude*influence:0
  const hindPhase=running?.5:trot?.49:.695
  const pawLift=running?.77:style?.lift??1
  for(let i=0;i<4;i++) {
    const def=feet[i],g=p.legs[i]
    const phase=(def.s>0?0:.5)+(def.front?0:hindPhase)
    const center=Math.floor(cycles-phase+plant*.5)+phase
    const u=clamp((cycles-center-plant*.5)/(1-plant))
    const before=route(center),after=route(center+1)
    const anchor=footRest(def)
    const contact=(f,body)=>{
      // If this pad will still be down at the stop, land at its final
      // resting place so the chest can settle over a stationary foot.
      if(running&&f+plant*.5>=options.endCycle)
        return atWorld(route(options.endCycle),anchor.clone().multiplyScalar(scale))
      const pace=smooth(4,42,route(f+.5).origin.distanceTo(route(f-.5).origin))
      const reach=running?(def.front?21.7:-22.8):(def.front?19.8:-22.3)
      const width=(def.front?-1.35:-1.06)+(style?.width??0)
      const pad=anchor.clone().add(V((reach-anchor.x)*pace,0,def.s*width*pace))
      return atWorld(body,pad.multiplyScalar(scale))
    }
    const a=contact(center,before), b=contact(center+1,after)
    const w=smooth(0,1,u)
    const swing=Math.sin(u*Math.PI)
    const effort=swing*smooth(0,18,a.distanceTo(b))
    const source=track.points[9+i*4]
    g.foot=atLocal(now,between(a,b,w)).divideScalar(scale)
    g.foot.y+=effort*(stepHeight*pawLift*(def.front?.84:.69)+.28*Math.max(0,source.y-2.6))
    const reach=g.foot.x-anchor.x
    g.yaw=(mix(before.yaw,after.yaw,w)-now.yaw)*.61
    g.turn=def.s*3+g.yaw*.6
    g.angle+=clamp(reach*(def.front?1.17:.83),-15,23)-effort*(def.front?21:17)
    g.toe=effort*mix(-60,10,smooth(.17,.92,u))
    g.shift.x+=clamp(reach*.13,-2.9,2.9)
    g.shift.z+=clamp((g.foot.z-anchor.z)*.155,-2.5,2.5)
    if(turning){
      // Step away from the centre line on the inside of a tight turn.
      const f=turning*amplitude
      g.foot.z+=Math.abs(f)*def.s*effort*3.7
      g.shift.y-=Math.abs(f)*1.6
    }
    // Retarget the recorded carpus and hock relative to the new contact.
    // Weight the geometric solve more strongly for pivots and short steps.
    const delta=toward(source,g.foot)
    const marker=g.markers,fore=def.front
    // The recorded forward track puts a hock on the wrong side of a
    // backwards step. Use the planted paw and joint lengths for a retreat.
    marker.weight*=options.backing?0:influence
    if(drive){
      // Fold the front pastern early, then reach forward for contact.
      // Solve from the planted paw so the longer stride doesn't stretch
      // the forearm or shorten the shin as the paw passes under the body.
      const fold=effort*smooth(.77,.32,u)
      const ankle=fore?5+1.18*reach-64*fold:10+1.55*(g.foot.x+22)-16*fold
      if(fore){
        g.shift.x+=drive*clamp(reach*.11,-2.1,2.1)
        g.shift.y-=drive*smooth(9,18,Math.abs(reach))*1.25
      }else g.shift.x+=drive*clamp((g.foot.x+22)*.09,-1.8,1)
      g.angle=mix(g.angle,ankle,drive)
      g.toe=mix(g.toe,effort*mix(fore?-53:-36,6,smooth(.26,.83,u)),drive)
      marker.weight*=1-drive
    }
    marker.knee.addScaledVector(delta,.39)
    marker.wrist.add(delta)
    const heel=toward(g.foot,marker.wrist)
    heel.x*=fore?.74:.96
    heel.y=Math.max(fore?3.1:4,heel.y)
    heel.setLength(clamp(heel.length(),fore?4.7:9.2,fore?6.3:11.9))
    marker.wrist.copy(g.foot).add(heel)
  }
  return now
}

export function blinkAt(time,...centers) {
  return centers.reduce((v,c)=>Math.max(v,smooth(c-.07,c,time)*smooth(c+.14,c+.022,time)),0)
}

export function settle(p,t){
  if(t<=-.4)return
  const seat=smooth(.04,.96,t)
  const weight=smooth(-.38,.43,t)
  const track=recorded('sit',2.44+1.09*t)
  const pitch=p.headPitch
  follow(p,track,weight)
  p.headPitch=pitch
  p.neckLift=53+17*seat
  for(const [i,g] of p.legs.entries()){
    const {s,front}=feet[i]
    const foot=footRest(feet[i])
    const pad=between(track.points[9+i*4],g.foot,weight)
    if(front){
      foot.x-=s*1.7*seat
      g.foot.copy(foot)
      const delta=toward(pad,foot)
      g.markers.wrist.add(delta)
      g.markers.knee.addScaledVector(delta,.47)
      continue
    }
    const delay=.124*s
    const step=smooth(-.245+delay,.37+delay,t)
    const up=Math.sin(step*Math.PI)
    g.foot.copy(foot.lerp(V(1.62,2.6,s*11.95),step))
    g.foot.y+=up*2.84
    g.foot.z+=s*up*2.64
    g.angle+=71*seat
    g.spread+=s*.105*seat
    const reach=toward(pad,g.foot)
    g.markers.wrist.add(reach)
    g.markers.wrist.y=Math.max(2.71,g.markers.wrist.y)
    g.markers.knee.addScaledVector(reach,.44)
    g.markers.weight*=step
    g.yaw=s*5.3*seat
    g.turn+=s*9*seat
  }
}
