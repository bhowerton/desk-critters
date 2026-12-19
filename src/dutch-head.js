import { V, Joint, angles, mix, peak, rotated, smooth, spline, spot, tau } from './math.js'
import { blend, color, shade } from './sculpt.js'
import { cream, milk } from './dutch.js'

const {sin,cos,abs,PI}=Math
const ink=color(0x18141a),lip=color(0x241b21),biscuit=color(0xdec5a8)
const socket=color(0xa58068),enamel=color(0xfff6e8)

// Sections two centimetres apart, from the throat up to the crown.
// Reuse the actual cheek surface for the domed irises and eyelids.
const section=y=>spline([
  [-1,-1,.05],[5.46,-6.98,5.96],[8.4,-8.8,7.84],[8.89,-9.6,8.52],
  [8.39,-9.87,8.78],[7.89,-9.54,8.61],[7.22,-8.85,8.23],
  [6.21,-7.69,7.54],[4.02,-5.32,5.51],[-.49,-.57,.06]
],(y+8)/18)
const eye=(y,z)=>spot((abs(z)-4.39)/1.64,(y-1.46)/1.34)
function cheek(y,z,front,[nose,back]){
  const bridge=peak(z/2.21)*peak((y+.47)/3.1)
  return mix(back,nose,.5+.5*front)+smooth(0,.61,front)*(1.71*bridge-.49*eye(y,z))
}
export function doodleEye(u,v,s){
  const y=1.46+v*1.5-.16*u,z=s*(4.39+u*1.4)
  const ring=section(y)
  const x=cheek(y,z,Math.sqrt(1-(z/ring[2])**2),ring)
  return V(x+.077+.41*Math.max(0,1-u*u-v*v),y,z)
}

function crown(mesh,head,brows){
  const brow=({x,y,z})=>spot((abs(z)-4.1)/2.67,(y-3.53)/1.59)*smooth(1,5,x)
  mesh.surface({rows:83,sides:118,finish:-1,
    point:(t,a)=>{
      const y=18*t-8,ring=section(y),z=ring[2]*sin(a)
      const tufts=.36*sin(6.1*a+sin(15*t))+.16*cos(11*a+14*t)
      return V(cheek(y,z,cos(a),ring),y+smooth(5,9,y)*(tufts-.57),z)
    },
    weights:p=>blend(head,brows[Number(p.z>0)],brow(p)),
    color:({x,y,z})=>{
      const front=smooth(2,6,x)
      const tear=spot((abs(z)-4.97+.36*y)/2.21,(y-.52)/2.56)
      const base=shade(milk,biscuit,front*tear+.4*smooth(-2,-8,y))
      return shade(base,socket,front*smooth(.19,.73,eye(y,z)))
    },
    fur:p=>{
      const orbit=eye(p.y,p.z)*smooth(2,6,p.x)
      return (1.87+.39*smooth(2,8,p.y)+.92*brow(p))*(1-smooth(.13,.55,orbit))
    },
    comb:p=>{
      const part=spot(p.z/2.86,(p.y-2.16)/2.07)
      return V(-.65+1.21*smooth(3,7,p.x),.74-1.43*smooth(4,0,p.y)-.67*brow(p)+1.72*part,
        (1.14+.18*sin(p.y*2)-.91*part)*Math.tanh(p.z*.55))
    },
    density:19,curl:.49
  })
}

// A broad fold at the root and long waves on the hanging leather. The
// lower half swings freely while the top stays tucked under the crown.
function ear(mesh,palette,head,s){
  const pivot=new Joint(palette,V(-2.35,3.26,s*7.54))
  const shape=[
    [6.64,-2.54,5.07,.12,.1],[5.71,-2.52,6.42,3.75,1.59],
    [3.99,-2.6,7.75,4.53,1.89],[1.32,-2.93,8.85,4.7,1.91],
    [-1.98,-2.81,9.97,4.91,2.18],[-4.61,-2.39,10.09,5.04,2.27],
    [-7.18,-1.63,10.23,4.61,2.11],[-8.71,-1.44,10.21,3.16,1.59],
    [-9.3,-1.21,10.1,.1,.06]
  ]
  mesh.surface({rows:62,sides:54,flip:s>0,
    point:(t,a)=>{
      const [y,x,z,w,h]=spline(shape,t)
      const wave=sin(PI*t)*(.41*sin(6*a+12*t)+.25*cos(9*a-14*t))
      const fold=1.17*peak((cos(a)-.71)/.26)*sin(PI*t)
      return V(x+(w+wave)*cos(a),y,s*(z+(h+wave)*sin(a)-.67*cos(a)-fold+.39*sin(21*t)))
    },
    weights:(p,n,t)=>blend(head,pivot,smooth(.046,.4,t)),
    color:(p,n,t,a)=>shade(milk,biscuit,.24+.26*sin(t*PI)+.29*peak((cos(a)-.74)/.23)+.12*sin(9*a+4*t)),
    comb:(p,n,t,a)=>V(.19+.61*sin(28*t+2*a),-1,s*.64*sin(25*t+2*a)),
    fur:(p,n,t)=>1.39+1.54*sin(PI*.85*t),drape:V(0,-.81),curl:.54,density:14.4
  })
  return pivot
}

function muzzle(mesh,head){
  // The curls on the bridge part at the nose and fall in two soft fans.
  mesh.loft([[4.1,-2.66,2.4,3.7],[6.69,-2.83,3.68,5.98],[9.07,-2.93,3.08,5.36],
    [11.6,-3.14,3.1,5.22],[14.75,-3.74,3.15,5.26],[16.85,-4.19,2.85,4.73],
    [18,-4.64,2.22,3.56],[18.31,-4.4,.05,.05]],{
    joint:head,rows:70,sides:84,density:24,drape:V(0,-.81),curl:.36,
    color:p=>{
      const warm=smooth(-1.5,-6.12,p.y)*smooth(6,15,p.x)
      const root=spot((p.x-17.51)/2,p.z/1.36)*smooth(.67,-2.4,p.y)
      return shade(shade(milk,biscuit,.56*warm),lip,.74*root)
    },
    fur:({x,y,z})=>(1.65+1.32*smooth(.35,3.83,abs(z))+.37*sin(2*y+.94*x))
      *smooth(4.51,7.39,x)*(.38+.62*smooth(-7.1,-5.4,y)),
    comb:({x,y,z})=>V(-1.08+1.29*smooth(9,15,x),.48-1.49*smooth(.51,-4.82,y),1.3*Math.tanh(z))
  },p=>{
    const split=peak(p.z/1.09)*smooth(12,17,p.x)
    p.y+=.22*split*smooth(-4,-6.51,p.y)+1.67*spot((p.x-8.15)/2.45,p.z/2.09)*smooth(-2,.2,p.y)
    p.x-=.23*split
    return p
  })
  mesh.loft([[16.47,-3.61,.06,.04],[17.28,-3.59,1.86,2.54],[18.36,-3.81,2.33,3.02],
    [19.48,-3.98,2.22,2.94],[20.29,-4.15,1.73,2.39],[20.61,-4.2,.04,.03]],{
    joint:head,color:color(0x1c1b21),finish:2,sides:76,rows:52
  },p=>{
    p.z*=1+.065*(p.y+4.2)
    p.x-=.43*spot((abs(p.z)-1.57)/.76,(p.y+4.39)/.68)*smooth(18.4,19.83,p.x)
    p.x-=.17*peak(p.z/.12)*smooth(-4,-6,p.y)
    return p
  })
  for(const s of [-1,1]){
    mesh.oval(V(20.09,-4.47,s*1.58),V(.21,.48,.69),
      {joint:head,color:color(0x0e0c10),finish:3},angles(20*s,3,-19*s))
    mesh.line([V(19.81,-4.52,s*2.25),V(20.02,-4.28,s*1.91),
      V(20.16,-4.21,s*1.54),V(20.27,-4.51,s*1.11)],
      t=>.104+.16*sin(PI*t),{joint:head,color:color(0x09080d),finish:3,sides:10})
  }
}

function smile(mesh,head,jaw,tongue){
  mesh.loft([[1.46,-5.3,.1,.2],[4.5,-6.18,1.91,4.16],[8,-6.7,1.74,3.63],
    [12.7,-7.3,1.38,3.07],[15.43,-7.45,1.18,2.81],[16.96,-7.32,1.15,2.54],
    [17.73,-7.17,.84,1.82],[18.08,-6.94,.06,.05]],{
    joint:jaw,rows:42,sides:50,
    color:(p,n)=>shade(cream,lip,smooth(-.65,.12,n.y)*smooth(5.3,10,p.x)),
    fur:(p,n)=>1.04*smooth(.1,-.51,n.y),density:14,comb:V(-.62,-1)
  },p=>{
    p.y+=.163*p.z*p.z*smooth(10,17,p.x)
    return p
  })
  mesh.oval(V(11.44,-6.37),V(6.18,.58,2.91),{joint:jaw,color:lip,finish:3})
  mesh.oval(V(15.08,-6.2),V(2.61,.39,2.31),{joint:jaw,color:color(0x763948)})
  mesh.oval(V(11.24,-5.73),V(6.38,.78,3.25),{joint:head,color:ink,finish:3})
  for(const s of [-1,1]){
    mesh.surface({rows:16,sides:23,closed:false,
      point:(t,a)=>{
        const f=a/tau,fold=sin(PI*t)
        return V(4.5+f*(9.57-2.2*fold),-4.32-f*1.74-1.24*t,s*(4.41-f*1.57-.53*fold))
      },weights:(p,n,t)=>blend(head,jaw,t),color:color(0x301922),finish:3})
    const tooth={joint:jaw,color:enamel,rows:8,sides:11}
    for(let i=0;i<3;i++){
      mesh.oval(V(17.42-.097*i*i,-6.35,s*(.29+i*.54)),V(.26,.34,.284),tooth)
    }
    mesh.oval(V(16.44,-5.87,s*2.18),V(.34,.83,.31),tooth,angles(0,-13,8*s))
    mesh.oval(V(15.03,-6.49,s*2.61),V(.41,.81,.34),{...tooth,joint:head},angles(0,-8,-8*s))
  }
  mesh.loft([[6,-5.58,.17,.63],[8.6,-5.61,.8,2.49],[11.7,-5.6,.81,2.66],
    [14.5,-5.54,.76,2.14],[16.51,-5.81,.67,2.03],[17.5,-6.07,.57,1.76],
    [18.14,-6.29,.46,1.21],[18.45,-6.23,.04,.03]],{
    weights:(p,n,t)=>blend(jaw,tongue,smooth(.08,.77,t)),sides:42,rows:38,
    color:p=>shade(color(0x843447),color(0xed92a6),smooth(8.8,17.3,p.x))
      .multiplyScalar(1-.14*peak(p.z/.113))
  },p=>{
    p.y+=.076*p.z*p.z-.074*peak(p.z/.24)*smooth(18.4,17.2,p.x)
    return p
  })
}

export function doodleHead(mesh,palette){
  const head=new Joint(palette),jaw=new Joint(palette,V(2.47,-4.8))
  const tongue=new Joint(palette,V(12,-5.7))
  const brows=[-1,1].map(s=>new Joint(palette,V(6.9,3.78,s*4.18)))
  const ears=[-1,1].map(s=>ear(mesh,palette,head,s))
  crown(mesh,head,brows)
  muzzle(mesh,head)
  smile(mesh,head,jaw,tongue)
  const scale=V(.97,1.124,1.12)
  return (position,q,pose)=>{
    const {open,pant,brow,blink,headPitch,roll,yawn=0}=pose
    head.set(position,q,scale)
    const jawQ=q.clone().multiply(angles(0,1.4-open*31-yawn*4))
    jaw.set(head.place(jaw.origin),jawQ,scale)
    const reach=smooth(.06,.88,open)
    tongue.set(jaw.place(tongue.origin).add(rotated(V(-3.65+4.68*reach-2.5*yawn,open*(1.57+.18*pant)),jawQ)),
      jawQ.clone().multiply(angles(0,open*(7.4+2.33*pant)+yawn*6)),scale)
    ears.forEach((ear,i)=>{
      const s=2*i-1,tilt=i?pose.earR:pose.earL
      const swing=angles(s*tilt*.17+(pose.earSwing||0),-headPitch*.49-.49*tilt,-s*tilt*.38-roll*.44)
      ear.set(head.place(ear.origin),q.clone().multiply(swing),scale)
      const closed=i?blink:Math.max(blink,pose.wink||0)
      const b=brows[i],lift=brow*(i?.68:.48)-closed*.32
      b.set(head.place(b.origin).add(rotated(V(0,lift),q)),q,scale)
    })
  }
}
