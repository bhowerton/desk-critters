import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { smooth,rad } from './math.js'
import { wildlife } from './wildlife.js'

// Shared low-poly geometry, with a lazy prop cache for each performer.
// Coordinates are local to the prop, so the rig can drive a held toy.
const sphere=new T.SphereGeometry(1,20,12),cube=new T.BoxGeometry()
const ring=new T.TorusGeometry(1,.105,8,40)
const drum=new T.CylinderGeometry(.88,1,1,28)
const paper=new T.IcosahedronGeometry(1,1)
const colors=new Map()
const red=0xed5048,blue=0x398ec4,cream=0xfff6dd,gold=0xffb841,teal=0x29ac9d,brown=0x935230
function build({kind,cat,b}){
  const group=new T.Group()
  const animate=[]
  function part(shape,color,x,y,z,w,h,d){
    if(!colors.has(color))colors.set(color,new T.MeshStandardMaterial({color,roughness:.74}))
    const mesh=new T.Mesh(shape,colors.get(color))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    group.add(mesh)
    return mesh
  }
  const orb=(...a)=>part(sphere,...a)
  const block=(...a)=>part(cube,...a)
  const hoop=(c,x,y,z,r)=>{
    const m=part(ring,c,x,y,z,r,r,r)
    m.rotation.x=Math.PI/2
    return m
  }
  const wings=(c,span)=>{
    for(const side of [-1,1]){
      const m=orb(c,side*span*.62,0,0,span*.69,span*.49,.48)
      animate.push(t=>{
        m.rotation.y=side*(.7+.64*Math.sin(26*t))
        m.position.x=side*span*.62*Math.cos(m.rotation.y)
      })
    }
  }
  function scatter(color,start,count,fall){
    for(let i=0;i<count;i++){
      const bit=orb(color,0,0,0,.9+i%3,.85+.2*(i%3),1)
      animate.push(t=>{
        const f=(t-start-i*.066)/.75
        const q=Math.min(1,Math.max(0,f))
        bit.visible=f>0&&(fall||f<1)
        bit.position.set((i%2?1:-1)*(6+i*1.57)*q,1+Math.sin(q*Math.PI)*(9+i%5*3)-fall*q,5+q*(i%5)*2)
      })
    }
  }
  switch(kind){
    case 'squirrel':case 'quailFamily':
      animate.push(wildlife(group,kind))
      break
    case 'fetch': case 'ball': case 'yarn': {
      const r=cat?2.9:5
      orb(kind==='yarn'?red:0xb5d838,0,0,0,r,r,r)
      for(const s of [-1,1]){
        const m=hoop(cream,0,s*.42*r,0,r*.91)
        m.rotation.x+=.25
        m.rotation.z=.34
      }
      break
    }
    case 'season':{
      const season=Math.floor(((new Date().getMonth()+1)%12)/3)
      const r=cat?3:5
      orb([red,teal,blue,0xe78730][season],0,0,0,r,r,r)
      if(season===3)block(0x608757,0,r,0,1.4,3,1.4).rotation.z=-.33
      else if(season===1){
        for(let i=0;i<5;i++)orb(cream,r*.48*Math.sin(i*1.257),r*.48*Math.cos(i*1.257),r*.88,r*.28,r*.28,.42)
        orb(gold,0,0,r,r*.28,r*.28,.52)
      }else{
        for(const s of [-1,1])hoop(season?gold:cream,0,r*s*.42,0,r*.93)
        if(!season)part(ring,gold,0,r+.85,0,1.3,1.3,1.3)
      }
      break
    }
    case 'laser': {
      const dot=orb(0xff142a,0,0,0,1.75,.78,1.75)
      dot.material.emissive.set(0xfe1537)
      break
    }
    case 'feather':
      block(brown,2,12,0,.35,23,.35).rotation.z=-.19
      for(const s of [-1,1])orb(s>0?red:teal,s*1.4,-2,0,1.4,4.1,.8).rotation.z=s*.43
      break
    case 'butterfly': case 'moth': case 'hunt':case 'birdwatch':
      if(kind==='birdwatch'){
        orb(blue,0,0,0,4,2.8,2.7)
        orb(blue,-2.3,2.5,0,2.34,2.33,2.34)
        orb(gold,-4.4,2,0,1.63,.65,.85)
        orb(0x251a17,-3,3,2,.58,.58,.58)
      }else orb(0x483328,0,0,0,.67,2,.69)
      wings(kind==='birdwatch'?0x104782:kind==='hunt'?0xbfdfe2:gold,kind==='hunt'?1.7:4.1)
      break
    case 'paper':part(paper,cream,0,0,0,3,2.8,3.6);break
    case 'push':
      part(drum,blue,0,0,0,3.2,6,3.2)
      hoop(cream,0,3,0,2.92)
      part(ring,blue,3.2,.2,0,1.68,1.86,2)
      animate.push(t=>group.rotation.z=-3*smooth(4,4.9,t))
      break
    case 'box':case 'bag':case 'potty': {
      if(kind==='potty'&&b.visible){
        const pile=new T.Group()
        group.add(pile)
        for(let i=0;i<3;i++){
          const m=orb(0x885134,.51*i,1.45+1.85*i,0,4-i,1.63,3.68-i)
          pile.add(m)
        }
        pile.position.set(cat?-14:0,cat&&b.litter?1:0,cat?7:0)
        animate.push(t=>pile.scale.setScalar(smooth(3.28,3.62,t)*(cat&&b.litter?smooth(5.52,4.34,t):1)))
      }
      if(kind==='potty'&&(!cat||!b.litter))break
      const tray=kind==='potty',bag=kind==='bag'
      const c=tray?teal:bag?0xc69861:0xe2ab68
      const a=tray?23:bag?19:17,h=tray?3.7:bag?17:11
      block(tray?0xd9c7ae:c,0,.4,0,2*a,1,25)
      for(const s of [-1,1]){
        block(c,0,h/2,s*12.5,2*a,h,.83)
        block(c,s*a,h/2,0,.84,h,25)
        if(bag)part(ring,brown,0,h,s*12.5,6,6,5)
        else if(!tray)block(0xedc58a,s*(a+3),h,0,7,.6,25).rotation.z=-s*.35
      }
      if(!tray){
        block(cream,-7,h*.6,13,8,4,.2)
        for(let i=0;i<6;i++)block(brown,-9+i*.76,h*.6,13.2,.26,2,.1)
      }
      break
    }
    case 'scratchpost':
      part(drum,teal,0,1,0,9,2,9)
      part(drum,0xc68d58,0,18,0,4,34,4)
      for(let i=0;i<15;i++)hoop(0xe5bd7c,0,3+2.1*i,0,3.95-.026*i)
      orb(teal,0,35,0,4.7,1.7,4.7)
      break
    case 'mirror':{
      block(gold,0,18,0,2,36,23)
      const glass=new Reflector(new T.PlaneGeometry(20,32),{
        textureWidth:256,textureHeight:256,color:0xadc7db,multisample:0
      })
      glass.position.set(-1.18,18,0)
      glass.rotation.y=-Math.PI/2
      group.add(glass)
      for(const s of [-1,1])block(brown,0,1,s*8,10,2,3)
      break
    }
    case 'catnip':
      for(let i=0;i<7;i++)orb(i%2?0x6a994a:0x457936,i-3,1.2+i%2,2*Math.sin(i),1,2,1).rotation.z=i
      break
    case 'drink':case 'eat':case 'faucet':{
      const r=cat?7:11
      part(drum,kind==='eat'?red:blue,0,2,0,r,4,r)
      hoop(cream,0,4,0,r*.91)
      orb(kind==='eat'?brown:0x83e2ee,0,4,0,r*.89,.6,r*.89)
      if(kind==='eat')for(let i=0;i<12;i++)orb(i%2?brown:0xc1844e,Math.cos(i*4)*r*.57,4.6,Math.sin(i*4)*r*.55,1.4,1.35,1.35)
      if(kind==='faucet'){
        for(const x of [0,10])part(drum,0xb0b9ca,x,x?13:24,0,1.4,x?26:5,1.4)
        block(0xb0b9ca,5,26,0,11,2.5,2.5)
        part(drum,0x7bd9fb,0,13,0,.6,18,.6)
      }
      break
    }
    case 'blanket':case 'pool':{
      const pool=kind==='pool',r=cat?29:56
      orb(pool?0x80ddf2:0x4988a8,0,.1,0,r,1.25,r*.58)
      const rim=hoop(pool?gold:teal,0,pool?3:1,0,r)
      rim.scale.y*=.58
      if(pool)scatter(0x78dfee,3.6,16,0)
      else for(const s of [-1,1])orb(cream,s*r*.76,2,0,r*.16,3,r*.36)
      break
    }
    case 'sock':
      block(red,0,-6,0,6,15,3)
      block(cream,0,.5,0,7,3,3.4)
      orb(red,3,-13,0,6.4,3.1,2)
      orb(cream,8,-13,0,2.4,2.95,2)
      break
    case 'chew':case 'catch':
      block(0xd79350,0,0,0,kind==='catch'?5:14,3.6,3.5)
      if(kind==='chew')for(const s of [-1,1])for(const a of [-1,1])orb(cream,s*7,a*1.8,0,2.7,2.4,2.2)
      break
    case 'tug':case 'rope':
      for(let i=0;i<22;i++)orb(i%2?cream:red,i*1.24-(kind==='rope'?13:0),Math.sin(i*1.8),0,1.56,1.49,1.7)
      for(const i of [0,1])orb(red,i*26-(kind==='rope'?13:0),0,0,3,3,3)
      break
    case 'cursortug':
      block(cream,5,-4,0,3,19,1.4).rotation.z=.64
      for(const s of [0,1])block(cream,3+s*3,-6+s*3,0,2,12,1).rotation.z=.12+s*1.06
      break
    case 'frisbee':
      orb(red,6,0,0,10,1.2,10)
      hoop(cream,6,0,0,9.6)
      break
    case 'stick':
      block(brown,0,0,0,89,3,4).rotation.z=.23
      block(brown,29,12,0,18,2.2,2).rotation.z=.91
      break
    case 'toybed':case 'destroy':
      orb(gold,0,-4,0,5,7,5)
      orb(gold,1,2,0,5,5,5)
      for(const s of [-1,1]){
        orb(brown,s*3,6,0,2.1,2.1,2.1)
        orb(0x271713,s*2,3,4,.76,.8,.9)
      }
      if(kind==='destroy')scatter(cream,2.58,16,0)
      break
    case 'dig':case 'track':
      orb(kind==='dig'?brown:0x99ac61,0,.3,0,10,.9,5)
      if(kind==='dig')scatter(0xa36236,1.21,23,0)
      break
    case 'party':
      orb(red,0,0,0,7,9,7)
      block(cream,0,-18,0,.32,22,.32)
      orb(cream,-2,4,5.6,1,1.7,.4)
      break
    case 'obstacle':
      for(const s of [-1,1]){
        part(drum,red,0,6,s*17,1.5,12,1.5)
        block(blue,0,1,s*17,8,2,5)
      }
      for(let i=-3;i<=3;i++)block(i%2?cream:red,0,11,i*5,2.4,2.4,5)
      break
  }
  return {group,animate}
}

export function toyShelf(parent){
  const cache=new Map()
  let current
  return extra=>{
    if(current)current.group.visible=false
    if(!extra)return
    const {kind,cat,position,t=0,scale=1,yaw=0,fade=1}=extra
    const key=kind+':'+!!cat+(kind==='potty'?':'+extra.b.litter+':'+extra.b.visible:'')
    if(!cache.has(key)){
      const prop=build(extra)
      parent.add(prop.group)
      cache.set(key,prop)
    }
    current=cache.get(key)
    const {group,animate}=current
    group.visible=fade>.001
    group.position.copy(position)
    group.scale.setScalar(scale*fade)
    group.rotation.y=-yaw*rad+(kind==='mirror'?.85:kind==='stick'||kind==='chew'?1.23:0)
    if(kind==='tug'||kind==='cursortug')group.rotation.z=extra.pull
    for(const tick of animate)tick(t)
  }
}
