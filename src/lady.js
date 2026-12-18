import { V, Joint, angles, mix, peak, rad, rotated, smooth, spline, spot } from './math.js'
import { color, shade, blend, jointsAt } from './sculpt.js'

// Irregular warm guard hairs break through Lady's dark coat. Broader
// waves run down from her spine, with finer ticking on the legs.
const coal=color(0x131317), sable=color(0x896140), gold=color(0xc38b57)
const milk=color(0xfff7e9), ink=color(0x22212a)
const {sin,cos,abs}=Math
function brindle(p,strength){
  const {x,y,z}=p
  const grain=x+.43*y+1.7*sin(.37*y+.25*z)+.55*sin(z*2.46-x)
  const streak=sin(grain*1.32+.94*sin(x*.21))+.57*sin(.89*y+z*.91)+.48*cos(x*3.29+y*1.7)
  const cloud=.55+.25*cos(.42*y+.67*z)+.2*sin(.87*x+.24*y)
  return shade(coal,sable,strength*cloud*(.08+.85*smooth(.17,1.79,streak)))
}

export function ladyProfile(arch){
  return arch.map(([x,y,h,w,k],i)=>{
    const ruff=peak((i-11.4)/2.2)
    const ribs=peak((i-7.4)/2.21)
    const waist=peak((i-5)/1.92)
    // Take depth out below the ribs, keeping the topline and leg reach.
    const tuck=.84*waist
    return [x,y+tuck,h*(1+.073*ruff+.014*ribs)-tuck,
      w*(1+.13*ruff+.016*ribs-.045*waist),k]
  })
}

function underside(t,a){
  const ripple=sin(8*a+46*t)*.032+sin(81*a-129*t)*.026
  const bottom=-cos(a)+ripple
  // The white fades out low on her brisket, leaving a solid dark ruff.
  const bib=smooth(.35,.47,t)*smooth(.696,.64,t+.026*sin(4*a)-.023*sin(9*a))
  const edge=.978-.279*peak((t-.553)/.095)
  const white=bib*smooth(edge-.056,edge+.027,bottom)
  const belly=smooth(.178,.255,t)*smooth(.407,.314,t)*smooth(.915,.997,bottom)
  return {white,belly}
}

export function ladyCoat(p,n,t,a){
  const {x,y,z}=p
  const top=smooth(.05,.88,cos(a))
  const grain=x+.58*y+1.79*sin(.34*z+.22*x)+1.4*cos(.14*y+.39*z)
  const wave=sin(.61*grain+1.25*sin(.27*x-.29*y))+.55*sin(1.28*grain+.33*z)+.42*cos(1.76*z-.43*x)
  const patchy=.58+.25*sin(.34*x-.17*y)+.17*cos(.94*z+.13*x)
  const saddle=smooth(-.07,1.68,wave)*patchy*(.25+.57*top)
  const dark=shade(brindle(p,.23),sable,saddle*smooth(.868,.578,t))
  const {white,belly}=underside(t,a)
  const mottled=sin(x*.7+sin(z*.68))+.81*cos(z*1.14+x*.11)+.54*sin(2.29*x-1.34*z)
  const patch=smooth(-.26,.28,mottled+.27)*smooth(.18,1.42,abs(z+.53*sin(x*.63)))
  const skin=shade(color(0xedc1ac),color(0x906d63),patch)
  return shade(shade(dark,skin,belly*.82),milk,white)
}
export function feathering(p,n,t,a){
  const {white,belly}=underside(t,a)
  return (1.86+2.12*peak((t-.7)/.124)+.82*white+.76*smooth(.33,.94,cos(a)))*(1-belly)
}

export function layCoat(p,n,t,a){
  const wave=sin(.35*p.x-.23*p.y)+.5*cos(.56*p.z-.13*p.x)
  return V(-1,-.51-smooth(.35,.78,t)*1.51,.051*p.z+.49*wave*smooth(.16,.79,cos(a)))
}

// Each mark sits at an angle around the leg and a distance below its
// attachment. The inner face of each wrist has more freckles than the top.
const freckles=[
  [[-1.41,25.6,1.38],[-1.49,27.3,.88],[-2.51,28.7,.52],[.73,29.3,.78],
    [-.51,31,.62],[2.7,32.9,.56],[-1.87,33.42,.86],[.94,34.2,.78],
    [1.49,35,.53],[-1.6,36,1.11],[-.12,37.3,.48],[2.41,39.4,.91]],
  [[-1.7,26,1.19],[-1.57,28.43,1.55],[-2.41,30.1,.62],[-.33,31.27,.4],
    [1.18,31.9,.45],[-.82,32.7,.77],[1.58,34.5,.43],[-1.68,35.8,.85],
    [2.76,36.9,.93],[.19,37.45,.81],[.82,38.22,.91],[1.42,38.64,.46]]
]
const hindFreckles=[
  [[1.36,46.14,.78],[-.64,47.9,.55],[2.34,48.52,.84],[-1.7,50.3,.71]],
  [[-.42,46.7,.49],[.67,48.63,.46],[1.95,49.56,.84]]
]
export function stocking(front,s){
  const marks=(front?freckles:hindFreckles)[Number(s>0)]
  return (p,n,t,a)=>{
    const d=-p.y
    const inside=smooth(-.6,-4,s*p.z)
    const ripple=.47*sin(a*5+d)+.26*cos(8*a-d*2.7)
    const start=front?28.4+.85*s+1.12*sin(s*a)-.94*cos(a):45.9-.87*s+.96*sin(s*a)-1.75*cos(a)
    const white=smooth(start-.91,start+.47,d+ripple+inside*(front?6.8:1.2))
    if(!white)return brindle(p,.52)
    let dark=0
    for(const [angle,y,r] of marks){
      const along=abs(y-d)
      if(along>2.3)continue
      const across=sin((s*a-angle)/2)*(d>28?4.16:5.12)
      const dist=Math.hypot(across,along*.88)+ripple*.34
      dark=Math.max(dark,smooth(r+.28,r-.2,dist))
    }
    return shade(brindle(p,.6),shade(milk,ink,dark),white)
  }
}
export function breeches(p,s){
  // A narrow cream streak follows the inside of the thigh toward the
  // belly. Keep the exposed back of the leg brindled when she stands.
  const edge=-s*p.z+.25*sin(1.3*p.x+.5*p.y)+.16*sin(1.7*p.y)
  const white=smooth(3.18,4.65,edge)*smooth(-8.4,-1.1,p.y+.24*p.x)
  return shade(brindle(p,.86),milk,white)
}
export function ladyPaw(p,front,s){
  const z=p.z*s
  const dot=front?spot((p.x-1.21)/.64,(z-1.42)/.77):spot((p.x-.67)/.41,(z-.68)/.52)
  const toes=p.x+.51*sin(4*z+s)+.29*cos(3.7*p.x+5*z)+.27*z
  return shade(milk,ink,smooth(.16,.7,dot)+smooth(4.47,5.63,toes)*.84)
}

export function ladyMask(p){
  const {x,y,z}=p
  const cheek=spot((x-.48)/3.6,(y+1.45)/2.21)*smooth(4.9,7,abs(z))
  const brow=spot((x-3.78)/1.65,(y-3.16)/.76)*smooth(1.97,4.18,abs(z))
  const side=shade(brindle(p,.08+.82*cheek+.29*brow),sable,.22*cheek)
  return shade(side,color(0x101015),smooth(5.3,13,x)*.62)
}

// The top of each ear rolls outward. The thin triangular tip hangs
// forward, with a longer fringe trailing the back edge of the fold.
export function foldedEar(mesh,palette,head,s){
  const pivot=new Joint(palette,V(-4.4,5.9,s*5.92))
  const profile=[
    [-5,2.1,3.1,1.61,1.32],[-4.71,4.67,4.53,3.54,2.67],
    [-4.56,6.45,5.77,3.91,2.02],[-4.18,6.52,7.21,4.45,1.75],
    [-3.51,5.21,8.41,4.88,1.54],[-3.21,3.86,9.18,4.92,1.33],
    [-2.74,2.41,9.65,4.67,1.16],[-2.01,.82,9.55,4.11,1.03],
    [-1.06,-1.14,9.03,3.32,.93],[-.18,-3.15,8.53,2.36,.69],
    [.57,-4.11,8.12,1.17,.42],[.85,-4.39,7.92,.04,.03]
  ]
  mesh.surface({rows:44,sides:48,flip:s>0,
    point:(t,a)=>{
      const [x,y,z,w,h]=spline(profile,t)
      const u=cos(a),v=sin(a)
      const bend=smooth(.17,.52,t)
      const turn=smooth(.14,.5,t)*smooth(1,.74,t)
      const fold=turn*(.58*sin(5.1*u)-1.38*u+.61*peak((t-.5)/.084)*smooth(.39,-.35,u))
      return V(x+w*u,y+h*v*(1-bend)-.62*u*turn,
        s*(z+h*v*bend+fold))
    },
    weights:(p,n,t)=>blend(head,pivot,smooth(.1,.6,t)),
    color:(p,n,t,a)=>{
      const caramel=peak((cos(a)+.68)/.37)*peak((t-.38)/.16)
      return shade(brindle(p,.15),gold,caramel*(.27+.16*sin(26*a+12*t)))
    },
    comb:(p,n,t)=>V(-.57,1.04-2.87*t,s*.63),
    density:26,fur:(p,n,t,a)=>.59+1.94*peak((t-.43)/.19)*smooth(.43,-.78,cos(a))
      +1.19*peak((t-.23)/.09)
  })
  return pivot
}

// An articulated, feathered brush. The root follows the pelvis while
// the last joints curl up in motion and sweep sideways on the floor.
export function plume(mesh,palette,rump){
  const bones=Array.from({length:9},(_,i)=>[i*5.4,new Joint(palette,V(i*5.4))])
  mesh.loft([[-3,0,.1,.1],[0,0,2.91,2.7],[5,-.24,3.41,3.14],
    [11,-.76,3.92,3.36],[18,-1.05,4.75,3.81],[25,-1.3,5.11,3.97],
    [31,-1.25,4.47,3.56],[37,-.78,3.18,2.74],[41,-.24,1.87,1.55],[44,0,.08,.07]],{
    rows:60,sides:40,weights:p=>jointsAt(bones,p.x),
    comb:p=>V(1,-.49+.014*p.x,.05*p.z),
    fur:p=>1.58+3.39*peak((p.x-28)/13.2),density:15,
    color:p=>shade(brindle(p,.24),milk,.74*smooth(40.7,44,p.x+.57*p.y+.39*sin(p.z*4)))
  })
  return p=>{
    const {hip,back,wag,tail,bellyRoll=0,tailBeat=0}=p
    const low=smooth(33,15,hip.y)
    const origin=rump.place(V(-27.7,51.7))
    const direction=rotated(V(-1),back)
    const base=Math.atan2(-direction.z,-direction.x)/rad
    const floor=angles(0,0,bellyRoll)
    const undo=floor.clone().invert()
    let joint=origin
    const contacts=[]
    for(const [i,[,bone]] of bones.entries()){
      const u=i/(bones.length-1)
      const turn=base*(1-low*.66)-low*(36+109*u)
      const sweep=wag*(.65+u*.36)+tailBeat*(.55-u)
      const yaw=180+turn+sweep*(1-low*.65)
      const arch=-17-21*sin(Math.PI*u)+55*u**3+tail*.7+34*smooth(-27,4,tail)
      const y=rotated(joint.clone().sub(V(0,13)),floor).y+13
      const drape=mix(-44,0,smooth(0,.7,u))
      const min=Math.asin(Math.min(.58,Math.max(-1,(4.3-y)/5.4)))/rad
      const pitch=Math.max(min,mix(arch,drape,low))
      const q=undo.clone().multiply(angles(yaw,pitch))
      bone.set(joint,q)
      if(i===4||i===7)contacts.push(joint)
      joint=bone.place(V((i+1)*5.4))
    }
    return contacts
  }
}
