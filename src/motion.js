// Reduced world-space marker tracks from Han et al. (CC BY 4.0).
// The body and feet are driven separately from the eyes, jaw and ears.
import tracks from '../assets/motion.json' with {type:'json'}
import { V, angles, between, clamp, mix, rad, rotated, smooth, spline, toward } from './math.js'
import { feet, attachment } from './legs.js'

const yawOf=v=>Math.atan2(v.z,v.x)/rad
const pitchOf=v=>Math.atan2(v.y,Math.hypot(v.x,v.z))/rad

export function recorded(name,time){
  const rows=tracks[name]
  const data=spline(rows,time*tracks.fps/(rows.length-1)).map(v=>v*.01)
  const points=[]
  for(let i=3;i<data.length;i+=3)points.push(V(data[i],data[i+1],data[i+2]))
  return {origin:V(data[0],0,data[1]),yaw:data[2],points}
}

export function blendMarkers(a,b,t) {
  return {origin:between(a.origin,b.origin,t),yaw:mix(a.yaw,b.yaw,t),
    points:a.points.map((p,i)=>between(p,b.points[i],t))}
}

// Build a local rib cage and pelvis around the recorded spine. The captured
// dog is taller and has a longer lower leg. Preserve paw positions in the
// support phase, moving the elbow and pastern to fit Stella's proportions.
export function follow(p,track,weight=1) {
  const [hip,chest,spine,withers,skull,nose]=track.points
  const low=smooth(37,12,hip.y)
  const mid=between(hip,chest,.375)
  const rear=toward(hip,spine),fore=toward(spine,withers)
  const angle=pitchOf(toward(hip,chest))
  const back=angles(yawOf(rear)*.88,mix(pitchOf(rear),angle,.3)+low*8)
  const front=angles(yawOf(fore)*.85,mix(pitchOf(fore),angle,.36)-low*11)
  const shoulder=chest.clone()
  shoulder.y+=1.5+2.1*low
  const diff=toward(mid,spine)
  p.arc.lerp(V(0,diff.y*.9,diff.z*.93),weight)
  p.back.slerp(back,weight)
  p.front.slerp(front,weight)
  p.hip.lerp(hip,weight)
  p.shoulder.lerp(shoulder,weight)
  const stem=toward(withers,skull),muzzle=toward(skull,nose)
  p.neckLift=mix(p.neckLift,clamp(14+pitchOf(stem),-57,89),weight)
  p.neckYaw=mix(p.neckYaw,clamp(.85*yawOf(stem),-56,56),weight)
  p.headYaw=mix(p.headYaw,clamp(yawOf(muzzle),-93,93),weight)
  p.headPitch=mix(p.headPitch,clamp(pitchOf(muzzle)*.64-7,-58,29),weight)

  for(let i=0;i<4;i++) {
    const leg=p.legs[i],def=feet[i],{front:f,s}=def
    const [top,joint,heel,pad]=track.points.slice(6+4*i,10+4*i)
    const root=rotated(attachment(def),f?front:back).add(f?shoulder:hip)
    const shift=toward(root,top)
    shift.x*=.67
    shift.z*=.45
    shift.y*=.62
    const upper=root.add(shift)
    const paw=pad.clone()
    const knee=between(upper,joint,f?.89:.95)
    const wrist=heel.clone()
    // A small, symmetric adjustment on the last weight shift straightens
    // the seated pose and keeps the folded hocks above the floor.
    if(low) {
      if(f) {
        paw.lerp(V(21.25+s*.62,2.6,6.63*s),.91*low)
        knee.lerp(V(17,22,7.65*s),.77*low)
        wrist.lerp(V(20.6,7.78,6.65*s),.91*low)
      } else {
        paw.lerp(V(2.34,2.6,12.3*s),.9*low)
        knee.lerp(V(1.75,14,11.95*s),.83*low)
        wrist.lerp(V(-9.6,2.85,11.16*s),low)
      }
    }
    wrist.y=Math.max(f?3.7:2.63,wrist.y)
    paw.y=Math.max(2.6,paw.y)
    const bend=toward(wrist,paw)
    const folded=clamp(Math.atan2(bend.x,-bend.y)/rad,-110,90)
    const airborne=smooth(2.7,6.1,paw.y)
    const toe=airborne*clamp(folded*(f?.77:.58)-(f?14:17),-70,13)
    const turn=clamp((paw.z-upper.z)*1.9,-22,22)
    leg.foot.lerp(paw,weight)
    leg.shift.lerp(shift,weight)
    leg.yaw=mix(leg.yaw,turn*.62,weight)
    leg.turn=mix(leg.turn,turn*.41+3*s,weight)
    leg.toe=mix(leg.toe,toe,weight)
    leg.markers={knee,wrist,weight}
  }
  return {origin:track.origin,yaw:track.yaw}
}
