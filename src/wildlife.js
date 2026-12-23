import * as T from 'three'
import { peak, smooth } from './math.js'
import { quail } from './quail.js'

const {sin,cos,PI}=Math
const sphere=new T.SphereGeometry(1,16,10)
const materials=new Map()
const dark=0x291915,cream=0xffe6b9,chestnut=0x954225,copper=0xc76830
function oval(parent,color,x,y,z,w,h,d,tilt=0){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.86}))
  const part=new T.Mesh(sphere,materials.get(color))
  part.position.set(x,y,z)
  part.scale.set(w,h,d)
  part.rotation.z=tilt
  parent.add(part)
  return part
}
function joint(parent,x,y,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

// The acorn moves with the forepaws. A chain of overlapping tufts gives
// the brush a delayed flick that unfurls when the squirrel springs away.
function squirrel(parent){
  const group=joint(parent,0,0)
  const body=joint(group,0,4)
  const head=joint(body,1.9,8)
  const nut=joint(body,5,4)
  const brush=joint(group,-2.9,4)
  oval(body,copper,0,2,0,4.7,6.4,4,-.23)
  oval(body,cream,2.23,2.74,0,2.78,4.72,3.14,-.32)
  oval(head,copper,.72,0,0,4.6,4.21,4.07)
  oval(head,cream,3.43,-1.21,0,2.84,2.15,2.96)
  oval(head,dark,6.04,-.45,0,.79,.66,.78)
  oval(nut,0xb77432,.8,0,0,1.64,2.1,1.67)
  oval(nut,0x56321a,.8,1.16,0,1.97,1.04,1.99)
  oval(nut,0x56321a,.61,2.28,0,.22,.71,.22,.32)
  for(const s of [-1,1]){
    oval(body,chestnut,-.3,-.24,2.67*s,3.57,3.46,2.01)
    oval(group,chestnut,1.43,.84,s*3,3.35,.85,1.31)
    oval(head,chestnut,-.93,3.26,2.2*s,1.69,2.64,1.13,.4)
    oval(head,0xf7b997,-.31,3.68,2.46*s,1.13,1.71,.76,.41)
    oval(head,dark,2.84,.75,s*3.35,.98,1.17,.78)
    oval(head,0xffffff,3.21,1.21,s*3.89,.29,.31,.24)
    oval(nut,copper,-1.52,-.23,s*2.36,2.92,1.14,.95,-.1)
    oval(nut,chestnut,1,-.34,s*1.62,1.33,.91,.72)
  }
  let link=brush
  const curl=[1.31,-.48,-.59,-.37,-.29,-.32,-.26,-.22]
  const tail=[2.06,3.21,4.06,4.61,4.42,3.66,2.71,1.52].map((r,i)=>{
    link=joint(link,0,i?3.12:0)
    oval(link,i<2?chestnut:i===7?cream:copper,0,1.28,0,r,r*.38+1.86,r*.92)
    return link
  })
  return t=>{
    const nibble=smooth(1.32,1.68,t)*smooth(3.34,3.01,t)
    const alert=peak((t-3.61)/.27)
    const leap=smooth(4.12,4.47,t)*smooth(5.64,5.22,t)
    group.rotation.y=-PI*(1-smooth(3.69,4.11,t))
    body.rotation.z=-.22*nibble+.23*alert-.76*leap
    head.rotation.z=nibble*(-.32+.14*cos(19*t))-.16*alert+.52*leap
    nut.position.y=4+nibble*(.41+.29*cos(19*t))
    nut.rotation.z=-.36*alert
    brush.rotation.z=.16+.43*leap+.1*sin(t*3)
    tail.forEach((part,i)=>{
      const twitch=peak((t-3.56-i*.049)/.23)
      part.rotation.z=curl[i]*(1-.73*leap)
        +.046*sin(t*5-i*.47)+.22*twitch
    })
  }
}

function chick(group,i){
  const chick=joint(group,0,0)
  const breast=joint(chick,0,3.4)
  const head=joint(breast,1.61,1.6)
  const gold=0xe9ad53
  oval(breast,gold,0,0,0,3.76,2.71,2.59)
  oval(breast,cream,.71,-.81,0,2.78,2.02,2.3)
  oval(head,gold,0,0,0,2.49,2.33,2.32)
  oval(head,chestnut,-.56,1.68,0,1.91,.69,.76)
  oval(head,0x955522,2.32,-.29,0,1.22,.53,.79)
  const feet=[-1,1].map(s=>{
    oval(head,chestnut,-.27,.37,2.02*s,2.06,.49,.42,.17)
    oval(head,dark,1.01,.44,2.03*s,.49,.51,.48)
    oval(breast,0xaf6a31,-.87,.45,2.16*s,2.06,1.02,.72,.2)
    return oval(chick,0x925323,0,.78,s,.32,.89,.31)
  })
  return t=>{
    const k=t-.25*i
    const peck=peak((k-2.18)/.19)+.8*peak((k-2.73)/.19)
    const scurry=smooth(3.08,3.34,k)*smooth(5.67,5.23,k)
    const step=21*k
    chick.position.set(-12-i*9.4+3.6*smooth(3.1,5.47,k),0,7+5*(i%2))
    breast.position.y=3.4+.47*scurry*Math.abs(sin(step))
    breast.rotation.z=-.89*peck
    head.rotation.z=-.51*peck+.11*sin(7*k)
    for(const [j,foot] of feet.entries())foot.rotation.z=(j?1:-1)*scurry*sin(step)*.89
  }
}

export function wildlife(group,kind){
  if(kind==='squirrel')return squirrel(group)
  const hen=quail()
  group.add(hen.group)
  const chicks=[0,1,2].map(i=>chick(group,i))
  return t=>{
    // Keep the bobwhite on the ground. She checks behind her while
    // the last chick pecks, then leads them off in single file.
    const time=t<3.4?t:3.4+1.83*smooth(3.4,5.46,t)
    const bird=hen.move({time,x:0,side:1})
    hen.group.position.set(0,bird.y,0)
    hen.group.rotation.y=0
    for(const follow of chicks)follow(t)
  }
}
