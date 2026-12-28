import { V, angles, rotated, between, clamp } from './math.js'
import { headFrame } from './body.js'
import roster from '../desktop/roster.cjs'

// The same joint projection drives both renderers, including a tilted head,
// a moving shoulder and a reflected peek from the far side of a window.
export function targets(stage,pose,width,height,dog=stage.dog) {
  const project=point=>{
    const p=point.clone().applyMatrix4(dog.group.matrixWorld).project(stage.camera)
    return V((p.x+1)*width*.5,(1-p.y)*height*.5)
  }
  const cat=roster.isCat(dog.id)
  const {p,q}=cat?{p:pose.head,q:angles(pose.headYaw,pose.headPitch,pose.roll)}:headFrame(pose)
  const local=(x,y,z)=>project(p.clone().add(rotated(V(x,y,z),q)))
  const head=project(p)
  const scale=project(p.clone().add(rotated(V(0,10),angles(0,0,-(pose.bellyRoll||0))))).distanceTo(head)/10
  const earY=dog.id==='molly'?-2:dog.id==='lady'?4:9
  const ear=s=>cat?local(-.6,6.7,5.6*s):dog.id==='dutch'?local(-2,-3.2,11*s):dog.id==='ziggy'?local(-2.8,9.6,9.6*s):local(-5,earY,9*s)
  const earL=ear(-1),earR=ear(1)
  const shoulder=project(pose.shoulder),hip=project(pose.hip)
  const chest=project(pose.shoulder.clone().add(rotated(V(8,.5,0),pose.front)))
  const front=between(chest,head,.28)
  const spine=cat?project(pose.mid):between(shoulder,hip)
  return {
    chin:cat?local(5.6,-4.85,0):roster.isLargeDog(dog.id)?local(13.6,-10.4,0):dog.id==='ziggy'?local(12.4,-10.6,0):local(9.8,-9.08,0),head,scale,
    zone(x,y){
      const point=V(x,y)
      const d=p=>point.distanceTo(p)/scale
      if(Math.min(d(earL),d(earR))<(cat?4.4:9.5))return d(earL)<d(earR)?'left':'right'
      if(d(head)<(cat?7:10.5))return 'head'
      if(Math.min(d(chest),d(front))<(cat?7:12.5))return 'chest'
      if(Math.min(d(shoulder),d(spine),d(hip))<(cat?10:16))return 'back'
      return null
    }
  }
}

// Capture a drag until the button is released, even if Stella leans far
// enough to move away from a stationary hand. Never move the system cursor.
export function bindPetting(canvas,live,{locate,miss,hold,pickup}) {
  let drag
  function moving(e){
    // Screen coordinates stay fixed when the overlay moves beneath a click.
    // Small strokes and Shift-drags keep their original petting meaning.
    if(!drag.moving&&drag.canMove&&Math.hypot(e.screenX-drag.startX,e.screenY-drag.startY)>=10){
      drag.moving=true
      pickup()
    }
    return drag.moving
  }
  function release(e){
    if(!drag||e?.pointerId!=null&&drag.id!==e.pointerId)return
    if(e?.type==='pointerup')moving(e)
    const {id,moving:carried}=drag
    drag=null
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    if(!carried)live.release()
    hold?.(false,e,carried)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||drag)return
    const zone=locate(e.clientX,e.clientY)
    if(!zone){miss?.(e);return}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,
      startX:e.screenX,startY:e.screenY,canMove:!!pickup&&!e.shiftKey,moving:false}
    canvas.setPointerCapture(drag.id)
    hold?.(true,e)
    live.stroke(zone,0)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(!(e.buttons&1)){release(e);return}
    if(moving(e))return
    const zone=locate(e.clientX,e.clientY)
    const distance=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)
    const speed=clamp(distance*6/Math.max(10,e.timeStamp-drag.at))
    drag.x=e.clientX
    drag.y=e.clientY
    drag.at=e.timeStamp
    if(zone)live.stroke(zone,speed)
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release)
  window.addEventListener('blur',()=>release())
  return release
}
