import * as THREE from 'three'
import { angles, V, mix, smooth, peak } from './math.js'
import { birdFlight } from './field.js'

// A compact bobwhite. The head bobs independently of the breast, the
// feet tuck and the overlapping primaries fan out from the shoulder.
export function quail(){
  const group=new THREE.Group(),head=new THREE.Group()
  const cream=0xf8dfae,black=0x292025,buff=0xb77a49,umber=0x704634
  const geo=new THREE.SphereGeometry(1,20,14)
  const materials=new Map()
  function shape(parent,color,p,size,q=angles()){
    if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.78}))
    const m=new THREE.Mesh(geo,materials.get(color))
    m.position.copy(p)
    m.scale.copy(size)
    m.quaternion.copy(q)
    parent.add(m)
    return m
  }
  group.add(head)
  head.position.set(4.34,3.56,0)
  shape(group,buff,V(),V(7.21,4.47,4.28),angles(0,14))
  shape(group,cream,V(1.43,-1.09),V(5.77,3.57,3.82),angles(0,17))
  shape(group,umber,V(-6.63,.37),V(4.42,1.26,2.45),angles(0,-13))
  shape(head,umber,V(),V(3.12,3.21,2.86))
  shape(head,cream,V(1.46,-1.18),V(2.26,1.59,2.36),angles(0,23))
  shape(head,black,V(3.11,.03),V(1.69,.83,1.08),angles(0,-12))
  const wings=[]
  for(const s of [-1,1]){
    shape(head,black,V(.28,.34,2.31*s),V(2.75,.82,.67),angles(0,12))
    shape(head,cream,V(.41,1.33,2.21*s),V(2.33,.51,.58),angles(0,9))
    shape(head,0x120e13,V(1.18,.58,2.89*s),V(.56,.53,.36))
    shape(head,0xffffff,V(1.32,.77,3.17*s),V(.14,.14,.12))
    const wing=new THREE.Group()
    wing.position.set(2.16,1.91,2.6*s)
    group.add(wing)
    shape(wing,umber,V(-3.49,-1.15,1.43*s),V(5.14,2.92,.96),angles(0,9))
    const feathers=[]
    for(let j=0;j<6;j++){
      feathers.push(shape(wing,j%2?0x87553e:0x563932,V(),V(5.34-j*.31,.78,.46)))
      shape(wing,j%2?buff:cream,V(-5.15+j*.83,-.57-j%2*.89,2.39*s),
        V(.81,.26,.17),angles(0,24))
    }
    const leg=new THREE.Group()
    group.add(leg)
    leg.position.set(-.85,-2.48,1.19*s)
    shape(leg,umber,V(0,-1.65),V(.29,1.88,.29),angles(0,-7))
    shape(leg,umber,V(.68,-3.36),V(1.47,.2,.45))
    wings.push({wing,feathers,leg,s})
  }
  function move({time,side,x}){
    const f=birdFlight(time)
    group.position.set(x+side*f.x,f.y,f.z)
    group.quaternion.copy(angles(side===1?f.yaw:180-f.yaw,f.pitch))
    group.scale.setScalar(Math.max(.001,f.visible))
    head.rotation.z=-.49*peak((time-1.7)/.16)-.44*peak((time-2.16)/.16)+.12*f.wings
    head.rotation.y=-.72*smooth(2.38,2.74,time)*smooth(4.72,4.36,time)
    for(const {wing,feathers,leg,s} of wings){
      const run=smooth(4.67,4.86,time)*smooth(5.26,5.1,time)
      leg.rotation.z=s*.62*run*Math.sin(27*time)-1.05*f.wings
      leg.position.y=-2.48+run*Math.max(0,s*.95*Math.sin(27*time))
      wing.rotation.x=-s*f.wings*(1.51+1.15*f.flap)
      feathers.forEach((feather,i)=>{
        const pitch=mix(.23-.079*i,1.67-.181*i,f.wings)
        const reach=mix(3.3,5.23-i*.25,f.wings)
        feather.rotation.z=pitch
        feather.position.set(mix(-5.56,-1.88-i*.46,f.wings)-reach*Math.cos(pitch),
          mix(-.74-i*.39,-3.04,f.wings)-reach*Math.sin(pitch),s*1.65)
      })
    }
    return f
  }
  return {group,move}
}
