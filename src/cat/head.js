import { V, Joint, angles, peak, smooth, spot, spline } from '../math.js'
import { color, shade } from '../sculpt.js'
import { cream, fawn, chocolate } from './markings.js'
import { catEyes } from './eyes.js'

const {sin,cos,abs,PI}=Math
const ink=color(0x251819), pale=color(0xfff2db)
// Horizontal slices at 1 cm intervals from chin to crown.
// Bridge, occiput, half-width. Match the eye surfaces to these same sections.
const skull=[
  [2.92,2.83,.05],[5.74,-2.15,4.23],[6.42,-4.5,5.85],[6.53,-5.57,6.64],
  [6.17,-6.09,6.98],[5.76,-6.37,6.85],[5.4,-6.44,6.57],[5.14,-6.17,6.32],
  [4.81,-5.86,5.93],[4.29,-5.24,5.33],[3.1,-4.12,4.25],[-.6,-.7,.07]
]
const cross=y=>spline(skull,(y+5)/11)
function surfaceX(y,z,front,[nose,back]){
  const bridge=.92*spot(z/1.18,(y+1.34)/1.71)
  const pad=.41*spot((abs(z)-3.89)/1.66,(y+1.73)/1.9)
  const socket=.2*spot((abs(z)-2.78)/1.78,(y-.97)/1.3)
  return .5*(nose+back+front*(nose-back))+(bridge+pad-socket)*smooth(0,.53,front)
}
function skin(y,z){
  const ring=cross(y)
  return surfaceX(y,z,Math.sqrt(Math.max(0,1-(z/ring[2])**2)),ring)
}

function ear(mesh,palette,s,coat){
  const {longhair,calico}=coat
  const pivot=V(-.3,3.02,s*4.15)
  const joint=new Joint(palette,pivot)
  const conch=color(calico?0xf3b6a7:longhair?0xb89085:0xcc8d82)
  function section(t,k,width){
    const [y,x,z,w]=spline([
      [1.46,.06,4.04,2.52],[3.74,-.2,4.32,2.84],[5.82,-.61,5.01,2.38],
      [7.69,-.9,5.85,1.62],[9.23,-1.04,6.53,.79],[9.84,-1.18,6.83,.025]
    ],t)
    const lobe=sin(PI*t)**.72
    const recess=(1-k*k)*lobe
    const d=width<0?width*(1.39+.55*recess):width*(.8-1.96*recess)
    if(longhair)return V(x-k*w*.56+d*(1-t**5),y+.53*k*(1-t)+1.1*t,s*(z+k*w*1.11-.24*t))
    const tip=calico?smooth(.37,1,t):0
    return V(x-k*w*.58+d*(1-t**5),y+.53*k*(1-t)-.68*tip,s*(z+k*w+.39*tip))
  }
  mesh.surface({rows:30,sides:48,joint,flip:s<0,
    point:(t,a)=>section(t,sin(a),cos(a)),
    color:(p,n,t,a)=>{
      const inside=cos(a), edge=abs(sin(a))
      if(inside<0)return coat.ear(t,s)
      const pink=shade(calico?color(0x97605d):ink,conch,smooth(.29,.71,t)+.22*sin(a))
      return shade(shade(pink,longhair?coat.rim:fawn,smooth(.66,.97,edge)),cream,.56*smooth(.92,1,edge))
    },
    fur:(p,n,t,a)=>cos(a)<0?.49:.02+1.03*peak((sin(a)+.86)/.23)*smooth(.91,.31,t),
    comb:V(-.5,1,1.4*s),density:17
  })
  for(const side of [-1,1]){
    const rim=Array.from({length:12},(_,i)=>section(i/11,side*.989,.15))
    mesh.line(rim,t=>.032+.097*(1-t),{joint,color:coat.rim,fur:longhair?.8:.22})
  }
  // Pale furnishings fan across the conch. The tips turn with the ears.
  if(longhair)for(let i=0;i<22;i++){
    const root=section(.76+.2*mesh.random(),1.81*mesh.random()-.9,.1)
    const tip=root.clone().add(V(-.32,.27+1.38*mesh.random(),s*(.19+mesh.random()*.83)))
    mesh.line([root,tip],u=>.043*(1-u),{joint,color:coat.ear(.68,s),rows:3,sides:4})
  }
  for(let i=0;i<(longhair?102:49);i++){
    const t=(longhair?.17:.23)+.46*mesh.random()
    const root=section(t,-.86+.1*mesh.random(),.38)
    const len=(.67+.84*mesh.random())*(1.24-t)*(longhair?1.66:1)
    const fan=longhair?1.21*mesh.random()-.78:0
    mesh.line([root,root.clone().addScaledVector(V(longhair?.7:.39,.59+fan*.64,s*.89),len),
      root.clone().addScaledVector(V(.56,.94+fan,s*2.13),len)],u=>(longhair?.052:.039)*(1-u)+.003,
      {joint,color:shade(longhair?coat.rim:fawn,pale,mesh.random()*(longhair?.74:1)),rows:5,sides:4})
  }
  return (head,q,turn)=>joint.set(head.place(pivot),q.clone().multiply(angles(turn*s,0,turn*.68*s)))
}

function muzzle(mesh,palette,joint,coat){
  const {longhair,calico}=coat
  const jaw=new Joint(palette,V(3,-2.71)), tongue=new Joint(palette,V(6.66,-3.6))
  mesh.oval(V(5.65,-3.87),V(1.91,1.23,longhair?2.61:2.27),{
    joint:jaw,color:coat.chin,density:26,comb:V(-1,-1),
    fur:longhair?p=>.81+1.38*smooth(-4,-4.95,p.y):.3,drape:longhair&&V(0,-.93)
  })
  mesh.oval(V(5.97,-3.49),V(1.22,.28,1.62),{joint,color:ink})
  mesh.oval(V(7.87,-3.52),V(1.61,.31,.92),{joint:tongue,color:color(0xe67f88),finish:2})
  for(const s of [-1,1]){
    // The vibrissae emerge in staggered rows from dark follicles.
    const width=longhair?2.1:1.77
    mesh.oval(V(6.03,-2.47,1.16*s),V(1.72,1.41,width),{
      joint,rows:28,sides:38,density:33,fur:.194,comb:V(-.4,-.37,s),
      color:coat.muzzle
    })
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const y=-2.14-i*.35+j*.059
      const z=1.09+j*.419+i*.115
      const x=6.03+1.72*Math.sqrt(1-((z-1.16)/width)**2-((y+2.47)/1.41)**2)
      const root=V(x,y,s*z)
      mesh.oval(root,V(.042,.073,.097),{joint,color:chocolate,rows:5,sides:7})
      if((i+j)%2)continue
      const tip=V(6.08-j*.7-i*.52,y+2.36-i*2.05-j*.54,s*(10.8+j*.88+.65*sin(i+2*j)))
      if(longhair)tip.add(V(.23,-2.67-i*.86,2.03*s))
      mesh.line([root,V(x+.44,y+.21-i*.18,s*(z+1.6)),
        V(x-.18-j*.27,y+1.41-i*1.36-(longhair?1.18:0),s*7.48),tip],
        t=>(.049-.04*t)*(longhair?1.22:1),{joint,color:coat.whiskers,finish:3,sides:5,rows:14})
    }
    const start=V(7.64,-3.14,0)
    mesh.line([start,V(7.55,-3.34,.46*s),V(7.21,-3.56,1.19*s),V(6.62,-3.46,2.33*s)],
      t=>.054+.03*sin(PI*t),{joint,color:ink})
    for(let i=0;i<3;i++){
      const y=2.5+i*.24,z=s*(3.4+i*.35),x=skin(y,z)
      mesh.line([V(x,y,z),V(x+.42,3.99,z+s),V(x+.32,5.24+i*.51,z+2.9*s)],
        t=>.034-.031*t,{joint,color:cream,sides:4})
    }
  }
  mesh.line([V(7.64,-3.16),V(7.73,-2.43),V(7.84,-1.83)],.064,{joint,color:ink})
  // A soft triangular leather with a dark lip and two swept nostrils.
  const nose=color(calico?0xf0a6a0:0xbf7a67)
  const edge=calico?color(0x914d42):longhair?ink:chocolate
  mesh.surface({joint,rows:22,sides:36,point:(t,a)=>{
    const [x,y,w,r]=spline([[7.69,-2.34,.045,.028],[7.79,-2.16,.32,.19],
      [7.77,-1.65,.91,.43],[7.47,-1.3,1.01,.61],[7.28,-1.19,.55,.48],[7.19,-1.17,.05,.02]],t)
    return V(x+r*cos(a),y+.065*sin(a)**2,w*sin(a))
  },color:(p,n,t,a)=>shade(edge,nose,smooth(.92,.63,abs(sin(a)))*smooth(.09,.47,t)),finish:2})
  for(const s of [-1,1]){
    mesh.line([V(8.02,-1.64,s*.65),V(8.096,-1.61,s*.57),V(8.063,-1.79,s*.47),V(7.86,-1.99,s*.32)],
      t=>.027+.099*sin(PI*t),{joint,color:ink})
  }
  return (head,q,lick)=>{
    jaw.set(head.place(jaw.origin),q.clone().multiply(angles(0,-13*lick)))
    tongue.set(head.place(tongue.origin),q.clone().multiply(angles(0,-22*lick)),V(.03+.97*lick,.18+.82*lick,.8))
  }
}

export function catHead(mesh,palette,coat){
  const joint=new Joint(palette)
  const sideburn=y=>peak((y+.85)/3.39)
  mesh.surface({joint,rows:75,sides:116,point:(t,a)=>{
    const y=.5-5.5*cos(PI*t),ring=cross(y),z=ring[2]*sin(a)
    // The cheek ruff fans out below the ears, clear of the eye sockets.
    const ruff=coat.longhair?sideburn(y)*smooth(4.7,6.7,abs(z)):0
    return V(surfaceX(y,z,cos(a),ring),y-.25*ruff,z+.87*ruff*sin(a))
  },color:coat.face,
    comb:({y,z})=>coat.longhair?V(-1,.08*y-1.04,z*.18+.19*sin(2.57*y)):V(-1,.25*y-.49,z*.23),
    fur:({x,y})=>{
      const cheeks=peak((y+2)/1.55)
      const fluff=coat.longhair?(.83+2.94*sideburn(y)+1.82*smooth(-2.5,-4.7,y))*smooth(4.83,1.85,x):0
      return .64+.57*cheeks-.59*smooth(2.69,5.24,x)+fluff
    },drape:coat.longhair&&V(-.25,-1.03),density:25
  })
  const left=ear(mesh,palette,-1,coat),right=ear(mesh,palette,1,coat)
  const mouth=muzzle(mesh,palette,joint,coat)
  const eyes=catEyes(skin,coat)
  return {eyes:eyes.group,update(pose){
    const q=angles(pose.headYaw,pose.headPitch,pose.roll)
    joint.set(pose.head,q)
    left(joint,q,pose.earL)
    right(joint,q,pose.earR)
    mouth(joint,q,pose.lick)
    eyes.update(pose,q)
  }}
}
