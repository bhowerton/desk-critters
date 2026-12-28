import { V, Joint, angles, mix, peak, rotated, smooth, spline, spot, tau, toward, unit } from './math.js'
import { blend, color, shade } from './sculpt.js'
import { ash, lock, shag, soot, umber } from './ziggy.js'

const {sin,cos,abs,sqrt,PI}=Math
const lip=color(0x19151a),enamel=color(0xe9e0cf),leather=color(0x17161b)
const concha=color(0x5b4d55),shadow=color(0x231d22)

// A big head on a small dog. The eyelids and irises use the same scale.
export const ziggyScale=V(1.2,1.39,1.42)

// Cross-sections from the throat to the crown: front, back, half width.
const section=y=>spline([
  [-1,-1,.05],[4.7,-6.2,5.5],[6.6,-7.9,7.3],[7.2,-8.6,8.1],
  [7.2,-8.9,8.4],[6.9,-8.7,8.3],[6.3,-8,7.8],
  [5.1,-6.7,6.8],[2.9,-4.4,4.8],[-.5,-.6,.06]
],(y+8)/17)
const eye=(y,z)=>spot((abs(z)-3.98)/2,(y-1.16)/1.8)
function cheek(y,z,front,[nose,back]){
  const stop=peak(z/2)*peak((y+1.1)/2.6)
  return mix(back,nose,.5+.5*front)+smooth(0,.61,front)*(1.2*stop-.62*eye(y,z))
}
export function ziggyEye(u,v,s){
  const y=1.16+v*1.93-.1*u,z=s*(3.98+u*1.89)
  const ring=section(y)
  const x=cheek(y,z,sqrt(1-(z/ring[2])**2),ring)
  return V(x+.12+.56*Math.max(0,1-u*u-v*v),y,z)
}

function crown(mesh,head,brows){
  const brow=({x,y,z})=>spot((abs(z)-3.8)/2.4,(y-3.5)/1.3)*smooth(1,5,x)
  mesh.surface({rows:76,sides:104,
    point:(t,a)=>{
      const y=17*t-8,ring=section(y),z=ring[2]*sin(a)
      return V(cheek(y,z,cos(a),ring),y+smooth(5,9,y)*.32*sin(5*a+9*t),z)
    },
    weights:p=>blend(head,brows[Number(p.z>0)],brow(p)),
    color:p=>{
      const {x,y,z}=p,front=smooth(1,5,x)
      // Silver hairs fan back from between his eyes. His cheeks are warmer.
      const silver=front*peak(z/2.6)*smooth(.4,4,y)*(.42+.2*sin(4.3*z))
      const warm=.16+.5*smooth(0,-5,y)+.36*brow(p)
      return shade(shade(shag(p,warm),ash,silver),lip,front*smooth(.25,.8,eye(y,z)))
    },
    fur:p=>(2.1+.9*smooth(3,8,p.y)+1.1*smooth(1,-5,p.y))*(1-smooth(.16,.6,eye(p.y,p.z)*smooth(2,5,p.x))),
    comb:({x,y,z})=>V(-.72+.5*smooth(3,7,x)*smooth(4,1,y),.9-1.9*smooth(2.4,-2,y),1.25*Math.tanh(z*.5)),
    drape:V(0,-.62),density:17
  })
  // Wispy eyebrows arch over the lids and lift with his expression. The
  // longer hair above them parts down the middle and falls to each side.
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const u=i/8,p=V(6.7-1.1*u,3.7+.55*sin(PI*u),s*(2.1+4*u))
      lock(mesh,p,V(.66-.3*u,.62-.25*u,s*(.24+.72*u)),3.7+.9*sin(i*2.1),
        {width:.32,hairs:3,drop:.74,color:shade(soot,ash,.25+.3*(i%3)),joint:brows[Number(s>0)]})
    }
    for(let i=0;i<34;i++){
      const u=(i%17)/16,row=Math.floor(i/17),y=4.6+3.5*u,ring=section(y)
      const z=s*(.4+ring[2]*(.12+.36*row)),x=cheek(y,z,.9,ring)-.3-1.4*row
      lock(mesh,V(x,y,z),V(.22-.5*u,.5,s*(.52+.3*row)),5+1.1*sin(i*1.9),
        {width:.7,drop:.7,facing:V(.7,.3,s*.4),color:shade(soot,ash,.12+.42*(i%4===0)),joint:head})
    }
    // Loose hair in front of each ear softens the back of his cheeks.
    for(let i=0;i<30;i++){
      const u=(i%15)/14,row=Math.floor(i/15),y=2.7-8*u,ring=section(y)
      const z=s*ring[2]*(.93-.2*row),x=cheek(y,z,sqrt(1-(z/ring[2])**2),ring)
      lock(mesh,V(x,y,z),V(-.3,-.52,s*.62),5+1.2*sin(i*2.3),
        {width:.9,drop:.5,facing:V(.45,0,s*.75),color:shag(V(x,y,z),.12+.3*u),joint:head})
    }
  }
}

// Tapered ears set wide on the skull, about half as long as his head is
// broad. Hair spills over the bowl and hangs from the outer edge.
function ear(mesh,palette,head,s){
  const pivot=new Joint(palette,V(-2.2,4.7,s*6.1))
  const tip=new Joint(palette,V(-2.7,8.4,s*8.6))
  const shape=[
    [-1.9,3.2,4.9,2.2,1.3],[-2.1,4.8,6,3.1,1.7],[-2.4,6.6,7.3,3.3,1.6],
    [-2.7,8.4,8.6,3,1.3],[-3,10.1,9.8,2.35,1],
    [-3.3,11.6,10.9,1.5,.7],[-3.5,12.7,11.8,.68,.38],[-3.6,13.1,12.1,.03,.02]
  ]
  const face=unit(V(.9,-.12,.36))
  const at=t=>V(...spline(shape,t).slice(0,3))
  const frameAt=t=>{
    const along=unit(toward(at(Math.max(0,t-.02)),at(Math.min(1,t+.02))))
    return unit(along.clone().cross(face))
  }
  const point=(t,a)=>{
    const [,,,w,h]=spline(shape,t),front=cos(a)
    const bowl=smooth(.05,.34,t)*smooth(1,.72,t)*smooth(.05,.9,front)
    const curl=.45*sin(a)**2*smooth(.15,.6,t)
    const p=at(t).addScaledVector(frameAt(t),w*sin(a)).addScaledVector(face,h*front-bowl*1.8+curl)
    p.z*=s
    return p
  }
  const weights=(p,n,t)=>blend(head,pivot,smooth(0,.3,t))
  mesh.surface({rows:44,sides:48,flip:s<0,point,weights,
    color:(p,n,t,a)=>{
      const inner=smooth(.2,.66,cos(a))*smooth(.08,.28,t)*smooth(.99,.74,t)
      const deep=shade(concha,shadow,.75*smooth(.5,.08,t))
      return shade(shag(p,.18+.3*peak((cos(a)-.25)/.3)),deep,inner)
    },
    comb:(p,n,t,a)=>V(-.3,.62-1.2*t,s*(.8+.3*sin(a))),
    fur:(p,n,t,a)=>(.6+1.5*smooth(.4,-.5,cos(a)))*(1-.55*smooth(.3,.7,cos(a))),
    drape:V(0,-.7),density:16
  })
  // sin(a) = ±1 on the two edges. Find the lower, outer one.
  const outer=point(.5,PI/2).y<point(.5,-PI/2).y?1:-1
  for(let i=0;i<46;i++){
    const u=i/45,back=i%2
    const t=.27+.7*u
    const a=outer*(PI/2+(back?.36:-.12))
    const root=point(t,a)
    const wave=sin(i*2.7)
    lock(mesh,root,V(-.12-.16*back+.1*wave,.16+.24*u,s*(.62+.12*wave)),
      4.7+2.5*sin(PI*(.18+.72*u))+.8*wave,
      {width:.62,drop:1.02,facing:V(.8,-.1,s*.35),color:shade(soot,umber,.1+.45*(i%4===0)),
        weights:(p,n,v)=>blend(pivot,tip,smooth(0,.75,v)*smooth(.27,.6,t))})
  }
  // A shorter row on the inner edge softens the outline at the top.
  for(let i=0;i<30;i++){
    const t=.2+.76*i/29,root=point(t,-outer*PI/2)
    lock(mesh,root,V(.1-.3*(i%2),.7,s*(.5+.3*t)),2.5+.5*sin(i*2.2),
      {width:.6,drop:.9,hairs:4,facing:V(.8,.1,s*.2),color:shag(root,.1),weights:blend(pivot,tip,.4*t)})
  }
  // Fine hair grows across the opening from its inner edge.
  for(let i=0;i<22;i++){
    const u=i/21,root=point(.12+.5*u,-outer*(PI/2-.3))
    lock(mesh,root,V(.34,.3-.5*u,s*(.62+.1*sin(i*1.7))),2.9+.7*sin(i*2.6),
      {width:.4,drop:.55,hairs:3,facing:V(.9,0,s*.3),color:shag(root,.16),joint:pivot})
  }
  return {pivot,tip}
}

function muzzle(mesh,head){
  mesh.loft([[3.6,-3,2.2,3.6],[5.8,-3.05,3.4,5.35],[7.8,-3.2,3.2,5.25],
    [9.6,-3.4,2.9,4.75],[11.3,-3.7,2.5,4.05],[12.4,-4,1.95,3.15],[12.85,-4,.05,.05]],{
    joint:head,rows:58,sides:72,density:22,drape:V(0,-.92),
    color:p=>shade(shag(p,.32+.4*smooth(-2,-6,p.y)),lip,.8*spot((p.x-12.3)/1.7,p.z/1.7)),
    fur:({x,y,z})=>(1.2+1.2*smooth(.6,3.6,abs(z)))*smooth(3.4,6,x)*(.35+.65*smooth(-7,-5,y)),
    comb:({x,y,z})=>V(-.7,.5-1.5*smooth(-1,-4,y),1.5*Math.tanh(z))
  },p=>{
    p.y+=.24*peak(p.z/.9)*smooth(10,12.4,p.x)*smooth(-4,-6,p.y)
    return p
  })
  // The moustache starts beside his nose and fans out over the whole
  // muzzle, then falls past the corners of his mouth into the beard.
  for(const s of [-1,1])for(let i=0;i<72;i++){
    const u=(i%12)/11,row=Math.floor(i/12),a=.35+row*.36
    const [,y,h,w]=spline([[12.1,-4,1.95,3.1],[9.6,-3.4,2.9,4.75],[6.5,-3.2,3.3,5.3]],u)
    const p=V(12.1-5.6*u,y+h*cos(a),s*w*sin(a)),wave=sin(i*2.3+s)
    lock(mesh,p,V(-.12-.3*u+.1*wave,.42-.24*row,s*(.72+.12*wave)),3+.62*row+1.3*u+.7*wave,
      {width:.72,hairs:5,drop:.62,facing:V(.62,.12,s*.55),
        color:shade(soot,umber,.14+.13*row+.3*(i%3===0)),joint:head})
  }
  // A small, blunt nose with a pair of open nostrils.
  mesh.loft([[11.2,-2.5,.06,.04],[11.8,-2.45,1.35,1.75],[12.9,-2.6,1.72,2.28],
    [13.85,-2.72,1.6,2.18],[14.45,-2.85,1.15,1.6],[14.7,-2.9,.04,.03]],{
    joint:head,color:leather,finish:2,sides:64,rows:44
  },p=>{
    p.z*=1+.09*(p.y+2.7)
    p.x-=.34*spot((abs(p.z)-1.15)/.6,(p.y+3)/.5)*smooth(13,14.2,p.x)
    p.x-=.15*peak(p.z/.12)*smooth(-2.6,-4.2,p.y)
    return p
  })
  for(const s of [-1,1])mesh.oval(V(14.28,-3.02,s*1.14),V(.2,.4,.52),
    {joint:head,color:color(0x0a080b),finish:3},angles(19*s,3,-17*s))
}

// His lower jaw is a touch longer than the upper one, so a crooked row of
// small teeth shows even when his mouth is shut.
function underbite(mesh,head,jaw,tongue){
  mesh.loft([[1.4,-5.4,.1,.2],[4,-6.2,1.7,3.8],[7,-6.7,1.6,3.6],
    [10,-7,1.35,3.15],[12,-7,1.2,2.75],[13.2,-6.9,.95,2.05],[13.75,-6.7,.05,.05]],{
    joint:jaw,rows:40,sides:48,density:15,drape:V(0,-.8),comb:V(-.3,-1),
    color:(p,n)=>shade(shag(p,.5),lip,smooth(-.5,.3,n.y)),
    fur:(p,n)=>2.1*smooth(.1,-.55,n.y)
  },p=>{p.y+=.1*p.z*p.z*smooth(8,13,p.x);return p})
  mesh.oval(V(8.9,-6.05),V(4.7,.52,2.7),{joint:jaw,color:lip,finish:3})
  mesh.oval(V(8.7,-5.6),V(4.6,.66,2.9),{joint:head,color:lip,finish:3})
  // A narrow dark lip rolls outward just under the teeth.
  mesh.line([-1,-.6,0,.6,1].map(u=>V(13.7-.85*u*u,-6.42+.3*u*u,1.95*u)),
    t=>.08+.23*sin(PI*t),{joint:jaw,color:color(0x3c3036),finish:2,sides:9,rows:20})
  const crooked=[.02,.1,-.05,.07,-.02,.11]
  for(let i=0;i<6;i++){
    const u=(i-2.5)/2.5
    mesh.oval(V(13.5-.72*u*u,-5.98+crooked[i],1.24*u),V(.18,.37+crooked[i]*.35,.27),
      {joint:jaw,color:enamel,finish:3,rows:9,sides:12},angles(-15*u,-6,7*crooked[i]*u))
  }
  for(const s of [-1,1]){
    mesh.surface({rows:12,sides:20,closed:false,
      point:(t,a)=>{
        const f=a/tau
        return V(3.6+f*(7.2-1.5*sin(PI*t)),-4.6-f*.95-1.2*t,s*(3.9-f*1.25-.4*sin(PI*t)))
      },weights:(p,n,t)=>blend(head,jaw,t),color:color(0x2c1a20),finish:3})
  }
  for(let i=0;i<33;i++){
    const u=(i%11)/5-1,row=Math.floor(i/11)
    const p=V(12.8-1.9*u*u-2.6*row,-7.7,2.3*u)
    lock(mesh,p,V(.13-.22*row,-.7,.34*u),5.1+1.2*sin(i*2.7)-.8*abs(u),
      {width:.75,drop:.4,facing:V(.8,-.1,.4*u),color:shade(soot,umber,.25+.4*(i%2)),joint:jaw})
  }
  mesh.loft([[5,-5.5,.1,.5],[7.2,-5.55,.62,2.1],[9.6,-5.55,.66,2.2],
    [11.6,-5.6,.6,1.8],[13,-5.85,.48,1.4],[13.7,-6.02,.32,.9],[13.95,-6,.03,.03]],{
    weights:(p,n,t)=>blend(jaw,tongue,smooth(.08,.77,t)),sides:36,rows:32,
    color:p=>shade(color(0x843447),color(0xec8fa3),smooth(7,12.5,p.x)).multiplyScalar(1-.14*peak(p.z/.12))
  })
}

export function ziggyHead(mesh,palette){
  const head=new Joint(palette),jaw=new Joint(palette,V(2.2,-4.9))
  const tongue=new Joint(palette,V(8.6,-5.6))
  const brows=[-1,1].map(s=>new Joint(palette,V(6.2,3.4,s*3.9)))
  const ears=[-1,1].map(s=>ear(mesh,palette,head,s))
  crown(mesh,head,brows)
  muzzle(mesh,head)
  underbite(mesh,head,jaw,tongue)
  const scale=ziggyScale
  return (position,q,pose)=>{
    const {open,pant,brow,blink,headPitch,roll,yawn=0,earSwing=0}=pose
    head.set(position,q,scale)
    const jawQ=q.clone().multiply(angles(0,-open*27-yawn*5))
    jaw.set(head.place(jaw.origin),jawQ,scale)
    // Tuck the tongue behind the teeth until he starts to pant.
    const reach=smooth(.08,.8,open)
    tongue.set(jaw.place(tongue.origin).add(rotated(V(-3.1+4.7*reach-2.2*yawn,open*(1.5+.2*pant)),jawQ)),
      jawQ.clone().multiply(angles(0,open*(9+2.4*pant)+yawn*6)),scale)
    ears.forEach(({pivot,tip},i)=>{
      const s=2*i-1,tilt=i?pose.earR:pose.earL
      const earQ=q.clone().multiply(angles(s*tilt*.5,tilt*.5-headPitch*.05,s*tilt*1.02))
      pivot.set(head.place(pivot.origin),earQ,scale)
      // The fringe stays closer to vertical than the leather does.
      tip.set(pivot.place(tip.origin),earQ.multiply(angles(0,-headPitch*.18,-s*tilt*.4-roll*.42+earSwing*.9)),scale)
      const b=brows[i],lift=brow*(i?.95:.6)-blink*.42
      b.set(head.place(b.origin).add(rotated(V(0,lift),q)),q.clone().multiply(angles(0,8*brow-11*blink)),scale)
    })
  }
}
