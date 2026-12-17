import { V, Joint, angles, rotated, smooth, peak, spot, spline, step } from './math.js'
import { color, shade, blend } from './sculpt.js'

const black=color(0x19191d), cream=color(0xf2d4ac), honey=color(0xc58d56)
const silver=color(0xe1d5c4), lip=color(0x17111a), nose=color(0x19161b)
const skull=[
  [-10,-.3,.04,.04],[-9,-.2,4.6,4.7],[-7,-.1,7.1,7],
  [-4,-.1,8.27,8.3],[-1,-.3,8.15,8.45],[1.5,-.55,7.42,7.68],
  [3,-.77,6.52,6.81],[4.5,-1,5.65,5.87],[6,-1.45,4.15,4.72],
  [7.7,-1.48,3.35,4.42],[10.6,-1.57,3.23,4.14],[14,-1.63,3.26,3.85],
  [16.9,-1.66,3.20,3.65],[18.9,-1.72,2.88,2.96],[19.65,-1.93,2.09,2.29],[20.24,-2.06,.035,.03]
]

function mask(p,n) {
  const {x,y}=p, z=Math.abs(p.z)
  const fleck=Math.sin(13*y+Math.cos(7*x))*Math.cos(5*z+12*x)
  const side=smooth(-6,5,x)*smooth(.8,4,z)
  const patch=smooth(1.97,-1.64,y-.052*x+fleck*.61)*side
  let col=shade(black,honey,patch*1.05)
  const cheek=smooth(-5.5,2,x)*smooth(-1.3,-4.4,y+fleck*.66)
  const grizzle=smooth(-1,10,x)*smooth(.61,-1.5,y+.62*fleck)
  col=shade(col,silver,Math.max(grizzle,cheek))
  const bridge=smooth(6,15,x)*smooth(2.5,3.55,z-.26*fleck)
  col=shade(col,honey,bridge*smooth(-3,-1.2,y))
  col=shade(col,black,smooth(3,6.5,x)*smooth(4.6,2.25,z)*smooth(-2,.21,y+fleck*.38))
  col=shade(col,silver,smooth(16,19,x)*smooth(1.05,-.9,y+fleck*.25))
  const socket=spot((x-5.2)/3.15,(y-1.24)/2.18)
  col=shade(col,lip,socket*1.24)
  const gray=spot((x-4.1)/3.72,(y+.67)/1.28)*smooth(3.8,5,z)
  col=shade(col,silver,gray*(.35+.23*fleck))
  const brow=spot((x-3.9)/1.6,(y-3.89-.15*(x-3.7))/1.08)*smooth(2.2,4.2,z)
  col=shade(col,honey,smooth(.01,.55,brow))
  col=shade(col,cream,smooth(.12,.76,brow+.075*fleck))
  if (x>6 && n.y<-.55) col=shade(col,lip,smooth(-.55,-.98,n.y)*smooth(6,9,x))
  return col
}

// Leave a narrow bridge above the two fuller planes of the upper lip.
function pointerMuzzle(p){
  const {x,y}=p,z=Math.abs(p.z)
  const front=smooth(7.3,14.9,x)*smooth(20.3,18.6,x)
  const lip=front*smooth(-.93,-4.33,y)
  p.z*=1+front*(.096*smooth(.3,-2.45,y)-.123*smooth(-1.18,.79,y))+.181*lip
  p.y+=.38*lip*peak(z/.76)-lip*(.36+2.03*peak((z-2.35)/1.52))
  p.x+=.52*lip*smooth(13.4,18.2,x)
  // Keep the brow plane broad, with a visible stop above the muzzle.
  p.y-=1.12*smooth(3.6,8.3,y)
  p.z*=1-.058*smooth(-.7,-5,y)*smooth(6,1,x)
}

function pointerMask(p,n){
  const lipLine=smooth(-2.5,-5.45,p.y)*smooth(6,11,p.x)
  const chin=smooth(-4.05,-6.38,p.y)*smooth(10,18,p.x)
  const fleck=.5+.5*Math.sin(17*p.y+Math.sin(5*p.x))*Math.cos(9*p.z+11*p.x)
  const fur=shade(color(0x17191f),lip,lipLine)
  return shade(fur,silver,chin*(.035+.205*fleck)*smooth(.32,-.35,n.y))
}

function ear(mesh,palette,head,s) {
  const root=V(-5,4,5.75*s)
  const bone=new Joint(palette,root)
  // Curved concha, thick rolled helix, tapered and slightly backswept apex.
  const shape=[
    [-5.7,1,6.2,2.45,1.93],[-5.5,4.6,7,3.95,2.58],[-5.25,7.4,8.35,4.01,2.06],
    [-5.75,10.15,9.88,3.36,1.62],[-6.5,12.6,11.04,2.53,1.13],
    [-7.22,14.8,12.32,1.53,.75],[-7.78,16.27,13.09,.71,.46],[-8.16,16.8,13.3,.03,.02]
  ]
  const bowl=(t,a)=>smooth(.06,.42,t)*smooth(1,.74,t)*smooth(.16,.94,Math.cos(a))
  mesh.surface({rows:36,sides:44,flip:s<0,
    point:(t,a)=>{
      const [x,y,z,w,h]=spline(shape,t)
      const u=w*Math.sin(a)
      const v=h*Math.cos(a)-bowl(t,a)*1.48
      return V(x+v*.9-u*.56,y-u*.31-.79*t,s*(z+u*.87+v*.49-1.75*t))
    },
    weights:(p,n,t)=>blend(head,bone,smooth(0,.32,t)),
    color:(p,n,t,a)=>{
      const inner = smooth(.22,.62,Math.cos(a))*smooth(.15,.31,t)*smooth(.97,.69,t)
      const pink = shade(color(0x382529),color(0x996963),smooth(.2,.75,t))
      let c=shade(black,pink,inner)
      const light=smooth(.17,.29,t)*smooth(.9,.52,t)*
        (peak((Math.cos(a)-.6)/.195)+.68*peak((t-.31)/.09)*Math.max(0,Math.cos(a)))
      return shade(c,cream,light*(.74+.28*Math.sin(a*8+12*t)))
    },
    comb:(p,n,t,a)=>V(-.32,1,s*(.35-Math.sin(a)*.98)),
    density:21,fur:(p,n,t,a)=>.45+1.72*peak((Math.cos(a)-.52)/.31)*smooth(.8,.36,t)
  })
  return bone
}

// Molly's pinnae roll out from a high set, then the leather folds back over
// her cheeks. Keep the root on the skull when the free end swings.
function dropEar(mesh,palette,head,s) {
  const bone=new Joint(palette,V(-4.6,5.64,s*5.9))
  const shape=[
    [4.3,-4.6,3.47,1.38,1.7],[5.86,-4.65,5.34,2.85,2.46],
    [5.53,-4.65,6.71,3.75,2.22],[4.37,-4.76,7.99,4.43,1.91],
    [2.42,-4.83,8.94,4.94,1.66],[-.69,-4.58,10.34,4.99,1.32],
    [-3.75,-3.84,10.28,4.39,.91],[-6.16,-2.71,9.43,3.52,.74],
    [-8.15,-1.97,9.43,2.54,.78],[-8.96,-1.69,9.61,1.45,.66],
    [-9.46,-1.65,9.62,.04,.04]
  ]
  mesh.surface({rows:46,sides:48,flip:s>0,
    point:(t,a)=>{
      const [y,x,z,w,h]=spline(shape,t)
      const u=Math.cos(a)
      const fold=(.78*peak((u-.34)/.24)-1.56*u*u-1.33*u)*smooth(.13,.45,t)*smooth(1,.71,t)
      const flare=2.09*peak((t-.52)/.137)*smooth(.16,-.82,u)
      return V(x+w*u,y+.52*u*flare,s*(z+h*Math.sin(a)+fold+flare))
    },
    weights:(p,n,t)=>blend(head,bone,smooth(.09,.52,t)),
    color:color(0x13141a),comb:V(.24,-1),fur:.22,density:10
  })
  return bone
}

function mouth(mesh,head,jaw,tongue,molly) {
  const chin=[
    [1.2,-5.15,.31,1.4],[4,-5.5,1.91,3.91],[7.6,-5.3,1.49,3.08],
    [11,-5.51,1.34,3.26],[14.7,-5.51,1.26,3.04],[17.38,molly?-5.83:-5.32,1.13,2.81],
    [18.57,-5.03,.92,1.9],[19.32,-4.76,.05,.04]
  ]
  mesh.loft(chin,{joint:jaw,fur:.32,comb:V(-1,-.5),
    color:(p,n)=>molly
      ? shade(black,silver,smooth(10,17,p.x)*smooth(.05,-.72,n.y)*(.23+.19*Math.cos(9*p.x+6*p.z)))
      : shade(silver,lip,smooth(.07,.57,n.y))})
  mesh.oval(V(10,-4.44),V(7.5,.63,3.16),{joint:jaw,color:color(0x321928),finish:3})
  mesh.oval(V(11,-4.22),V(6.6,.47,3.26),{joint:head,color:lip,finish:3})
  // A stretchy lip web keeps the corners together as the jaw hinges.
  for(const s of [-1,1]){
    const smile=[V(4.9,-3.96,4.02*s),V(5.8,-4.26,3.58*s),V(9.5,-4.41,2.79*s),
      V(13.8,-4.39,2.59*s),V(17.1,-4.02,1.83*s),V(18.72,-3.31,1.02*s),V(19.12,-3.13,0)]
    mesh.line(smile,t=>.03+.091*Math.sin(t*Math.PI),{joint:head,color:lip,finish:3})
    mesh.surface({rows:10,sides:18,closed:false,
      point:(t,a)=>{
        const f=a/(Math.PI*2)
        return V(2+f*9,-3.5-f-.96*t,s*(4.65-f*2.45-.18*t))
      },weights:(p,n,t)=>blend(head,jaw,t),color:color(0x301826),finish:3})
    mesh.oval(V(14,-4.3,s*2.07),V(.32,.52,.26),{joint:head,color:cream})
  }
  mesh.loft([[7,-4.1,.07,.4],[11.3,-4.21,.79,2.45],[15,-4.19,.78,2.44],
    [17,-4.39,.68,2.21],[18.7,-4.89,.64,1.76],[19.48,-5.2,.48,1.09],[19.86,-5.39,.01,.03]],{
    weights:(p,n,t)=>blend(jaw,tongue,smooth(.1,.8,t)),
    color:p=>shade(color(0x9c4650),color(0xed8588),smooth(7,18,p.x)).multiplyScalar(1-.15*peak(p.z/.15))
  })
}

// Tighten the profile in the bridge only. The nose leather, teeth, whisker
// roots and the hinge of the tongue follow the same change in rest space.
const profileX=(x,length)=>x-length*smooth(5.85,18.8,x)
function shapeBridge(mesh,start,bridgeLength,molly) {
  for(let i=start;i<mesh.positions.length;i+=3) {
    const x=mesh.positions[i]
    const t=step(5.85,18.8,x)
    if(t===0)continue
    mesh.positions[i]=profileX(x,bridgeLength)
    // Narrow the whole assembly, including the nares and lower jaw. Hold
    // the top line steady so the chin tapers up to the end of the muzzle.
    if(molly){
      const u=smooth(6.4,21,x)
      const height=1-.211*u,width=1-.162*u
      mesh.positions[i+1]=(mesh.positions[i+1]+1.04)*height-1.04
      mesh.positions[i+2]*=width
      mesh.normals[i+1]/=height
      mesh.normals[i+2]/=width
    }
    mesh.positions[i+1]-=(molly?1.87:1.46)*t
    mesh.normals[i]/=1-bridgeLength*6*t*(1-t)/(18.8-5.85)
  }
}

export function sculptHead(mesh,palette,molly=false) {
  const bridgeLength=molly?2.82:5.36
  const start=mesh.positions.length
  const head=new Joint(palette)
  const jaw=new Joint(palette,V(2,-4.2)),tongue=new Joint(palette,V(profileX(13,bridgeLength),-4.87))
  const ears=[],brows=[]
  for(const s of [-1,1]){
    ears.push((molly?dropEar:ear)(mesh,palette,head,s))
    brows.push(new Joint(palette,V(3,4,5*s)))
  }
  mesh.loft(skull,{sides:96,rows:110,fur:molly?.28:p=>.29+.86*smooth(9,-6,p.x),density:molly?13:28,
    color:molly?pointerMask:mask,comb:(p,n)=>V(-1,.03+.25*p.y,.15*p.z),
    weights:p=>blend(head,brows[Number(p.z>0)],spot((p.x-3)/2.5,(p.y-4)/1.5)*smooth(2,5,Math.abs(p.z)))
  },p=>{
    const z=Math.abs(p.z)
    // Model eye sockets and the planes leading down from brow to cheekbone.
    p.z*=1+.029*spot((p.x-2)/2.4,(p.y-3.95)/1.21)
         -.055*spot((p.x-5.1)/2.2,(p.y-1.1)/1.4)
         +.052*spot((p.x-1.5)/3.7,(p.y+1.94)/2.05)
    p.z*=1-.043*smooth(-1.22,-8,p.y)*smooth(9,3,p.x)
    p.y-=.68*smooth(-1,-7,p.y)*smooth(8.4,2.5,p.x)
    p.z*=1+.16*smooth(4,13,p.x)*smooth(.6,-2.6,p.y)
    if(molly)pointerMuzzle(p)
    p.y -= smooth(6,11,p.x)*.23*peak((z-2.2)/.91)
    return p
  })
  mouth(mesh,head,jaw,tongue,molly)
  // The nose leather has a flat brow, central groove and two inset nares.
  mesh.loft([[17.15,-.52,.45,.12],[17.88,-.49,1.55,2.25],[19.47,-.5,1.86,3.03],
    [20.43,-.62,2,2.84],[21.01,-.76,1.43,1.88],[21.26,-.83,.04,.05]],
    {joint:head,color:nose,finish:2,sides:60,rows:36},p=>{
      p.x-=.24*peak(p.z/.167)*smooth(.04,-1.5,p.y)
      p.x-=.34*spot((Math.abs(p.z)-1.74)/.75,(p.y+.67)/.6)*smooth(19.6,20.7,p.x)
      p.z*=1+.107*p.y
      return p
    })
  if(molly)mesh.line([V(20.9,-1.53),V(20.42,-2.37),V(20.05,-3.11),V(19.88,-3.91)],
    t=>.105-.04*t,{joint:head,color:lip,finish:3})
  for(const s of [-1,1]) {
    mesh.oval(molly?V(20.79,-.62,1.47*s):V(20.7,-.59,1.72*s),molly?V(.35,.59,.78):V(.27,.52,.72),{
      color:color(0x08060c),joint:head,finish:3},angles(26*s,9,-s*24))
    for(let i=0;i<8;i++){
      const x=12.1+(i%4)*1.48+.48*Math.floor(i/4)
      const y=-1.85+.29*(i%4)-.94*Math.floor(i/4)
      const z=s*(4.48-.073*(x-12)-.16*(i%4===3?1:0)-.16*Math.floor(i/4)+(molly?.39:0))
      mesh.oval(V(x,y,z),V(.129,.1,.104),{joint:head,color:color(0x624f4b),sides:7,rows:4})
      if(i%2===0) mesh.line([V(x,y,z),V(x-.91,y-.21,z+s*1.76),V(x-3,y-.85,z+s*3.2),
        V(x-5.72,y-1.51,z+s*4.1)],t=>.031*(1.02-t),{joint:head,color:silver,sides:4})
    }
  }
  shapeBridge(mesh,start,bridgeLength,molly)
  return function moveHead(position,q,pose) {
    const {open,pant,blink,earR,earL,brow}=pose
    const scale=molly?V(1,1.085,1.04):V(.97,1.124,1.12)
    head.set(position,q,scale)
    const yawn=pose.yawn||0
    const jawQ=q.clone().multiply(angles(0,2.3-open*29-yawn*6))
    jaw.set(head.place(jaw.origin),jawQ,scale)
    tongue.set(jaw.place(tongue.origin).add(rotated(V(-2.9+open*4.32-yawn*2.83,open*(1.57+pant*.28)),jawQ)),
      jawQ.clone().multiply(angles(0,open*(11.3+2.7*pant)+yawn*8)),scale)
    ears.forEach((ear,i)=>{
      const s=2*i-1, tilt=i?earR:earL
      const earQ=q.clone().multiply(molly
        ? angles(s*tilt*.25+(pose.earSwing||0),-pose.headPitch*.48-tilt*.47,-s*tilt*.5-pose.roll*.44)
        : angles(s*tilt*.6,tilt*.66,s*tilt))
      ear.set(head.place(ear.origin),earQ,scale)
      const b=brows[i]
      b.set(head.place(b.origin).add(rotated(V(0,brow*(i?.68:.37)-blink*.26),q)),q,scale)
    })
  }
}
