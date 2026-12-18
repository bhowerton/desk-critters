import { V, Joint, angles, peak, smooth, spot, spline } from '../math.js'
import { blend, color, shade } from '../sculpt.js'

const {abs,sin,cos,PI}=Math
const ink=color(0x211a19),leather=color(0x9b7064)

// Fine hairs curl across the inside of each ear in small fans.
export function earTufts(mesh,joint,section,s,coat){
  const ivory=color(0xf1dfc8)
  for(let i=0;i<22;i++){
    const root=section(.86+.11*mesh.random(),1.68*mesh.random()-.84,.1)
    const tip=root.clone().add(V(-.39,.21+.78*mesh.random(),s*(.1+mesh.random()*.51)))
    mesh.line([root,tip],u=>.021*(1-u),{joint,color:coat.ear(.68,s),rows:3,sides:4})
  }
  for(let i=0;i<11;i++){
    const t=.14+i*.055
    const direction=.38+1.17*mesh.random()
    const tint=mesh.random()*.69+.04
    for(let j=0;j<13;j++){
      const start=section(t+mesh.random()*.063,-.87+.14*mesh.random(),.62)
      const w=(1.05-t)*(.48+.66*mesh.random())
      const dz=w*(4.8+.63*mesh.random())
      const rise=w*(direction-.95+1.13*mesh.random())
      mesh.line([start,start.clone().add(V(.48,.83*w+.32*rise,s*dz*.26)),
        start.clone().add(V(.48,.76*w+.77*rise,s*dz*.67)),
        start.clone().add(V(.04,rise,s*dz))],u=>.054*(1-u)+.004,
        {joint,color:shade(coat.rim,ivory,tint+.22*mesh.random()),rows:8,sides:4})
    }
  }
}

// Blue Boy's forehead runs down to a long, warm bridge. Sculpt the
// whisker pads in the same surface so the tabby stripes run into them.
// Each row is the front, back and half-width at one height, chin first.
const profile=[
  [3.66,3.61,.05],[6.81,-2.27,3.78],[6.92,-4.52,5.48],[6.94,-5.64,6.41],
  [6.4,-6.21,7.02],[5.98,-6.57,7.15],[5.62,-6.68,7.04],[5.28,-6.51,6.78],
  [5.06,-6.23,6.42],[4.85,-5.9,6.08],[4.32,-5.25,5.49],[3.02,-4.1,4.17],[-.6,-.7,.06]
]
const section=y=>spline(profile,(y+6)/12)
function contour(y,z,front,[nose,back]){
  const u=abs(z)
  const bridge=1.54*spot(u/1.32,(y+1.73)/2.51)*smooth(-3.9,-2.09,y)
  const dip=.32*spot(u/2.03,(y-.93)/1.16)
  const pads=1.31*spot((u-1.58)/1.67,(y+3.33)/1.25)
  const chin=.88*spot(u/2.66,(y+5.14)/.71)+.57*spot(u/2.87,(y+4.54)/.92)
  const socket=spot((u-2.9)/1.53,(y-1.29)/1.06)
  const brow=spot((u-2.94)/1.91,(y-2.28-.25*(u-2.94))/.75)
  return .5*(nose+back+front*(nose-back))+smooth(0,.53,front)*(bridge-dip+pads+chin-.4*socket+.41*brow)
}

// Lids, whiskers and the lip all sit on this very same contour.
export function maineSkin(y,z){
  const ring=section(y)
  return contour(y,z,Math.sqrt(Math.max(0,1-(z/ring[2])**2)),ring)
}

function nose(mesh,joint){
  const shape=[
    [-3.52,.032,7.78,.09],[-3.29,.28,7.93,.37],[-2.83,.59,8.08,.72],
    [-2.62,1.02,8.14,.76],[-2.4,1.12,8.06,.61],[-2.21,.83,8.02,.38],[-2.14,.02,7.98,.12]
  ]
  const point=(t,a)=>{
    const [y,w,x,r]=spline(shape,t)
    return V(x+r*cos(a)-.29*sin(a)**2,y+.05*sin(a)**2,w*sin(a))
  }
  mesh.surface({joint,rows:28,sides:52,point,color:(p,n,t,a)=>{
    const border=smooth(.94,.65,abs(sin(a)))*smooth(.02,.25,t)*smooth(.97,.78,t)
    return shade(ink,leather,border*(1-.8*peak(p.z/.055)*smooth(-2.72,-3.34,p.y)))
  }})
  for(const s of [-1,1]){
    mesh.line([point(.48,s*1.24),point(.51,s*.69),point(.42,s*.61),point(.27,s*.72)],
      t=>.03+.077*sin(PI*t),{joint,color:ink})
  }
}

function whiskers(mesh,joint,coat,s){
  const at=(y,u,lift=0)=>V(maineSkin(y,u)+lift,y,s*u)
  for(let i=0;i<12;i++){
    const row=i%3,col=Math.floor(i/3)
    const y=-3.1-.24*row+.09*col+.08*sin(i*3+s)
    const u=1.38+.44*col+.12*row
    const root=at(y,u)
    mesh.oval(root,V(.036,.044,.071),{joint,color:color(0x5c514b),rows:4,sides:6})
    if(i===1||i===6||i===11)continue
    const length=9.45+1.29*sin(i*1.86)+.92*col
    const drop=1.83+3.47*row+.58*col+1.53*sin(i+s)
    const lift=.23*cos(i*2+.66*s)-.15*row
    const arc=.61+.29*row+.32*cos(i+s)
    mesh.line([root,V(root.x+.48*arc,y+.23*lift,s*(u+.69)),
      V(root.x+arc,y+lift-.143*drop,s*(u+.26*length)),
      V(root.x+.13*arc,y+lift-.48*drop,s*(u+.63*length)),
      V(root.x-2.8-.54*col,y-drop,s*(u+length))],t=>.036-.024*t,
      {joint,color:coat.whiskers,finish:3,rows:20,sides:4})
  }
  // The white lip is nearly straight under the nose, curving up at the ends.
  mesh.line([at(-4.04,0,.054),at(-4.18,.56,.041),at(-4.21,1.07,.031),at(-4.03,1.97)],
    t=>.037*(1-t*t),{joint,color:color(0x796963)})
}

export function maineHead(mesh,palette,joint,coat){
  const jaw=new Joint(palette,V(3,-3.28)),tongue=new Joint(palette,V(6.81,-4.21))
  mesh.surface({rows:110,sides:160,point:(t,a)=>{
    const y=-6*cos(PI*t),ring=section(y),z=ring[2]*sin(a)
    const jawline=.62*smooth(-4.47,-5.97,y)
    return V(contour(y,z,cos(a),ring),y-jawline,z)
  },color:coat.face,finish:-1,
    // Keep the chin attached to the cheeks when the jaw opens to lick.
    weights:({x,y})=>blend(joint,jaw,smooth(-4.12,-4.53,y)*smooth(2.35,5.3,x)),
    comb:({x,y,z})=>V(-1,.23*y-.33+.38*sin(.93*x+2.12*y),.29*z+.31*sin(2*y)),
    fur:({x,y,z})=>{
      const ruff=smooth(5.86,2.37,x)*smooth(3.36,-1.94,y)
      const beard=smooth(-3.38,-5.79,y)*smooth(7.83,5.39,x)
      const chin=smooth(-4.24,-5.08,y)*smooth(3.7,6.9,x)*peak(z/2.27)
      return .086+.57*smooth(4.4,1.42,x)+.42*smooth(1,4,y)+.42*chin+
        1.49*beard+ruff*(2.17+.52*sin(2.11*z+.48*x)+.47*cos(3.24*y+.53*x))
    },drape:V(-.17,-.71),density:32
  })
  mesh.oval(V(7.84,-4.21),V(1.69,.33,.91),{joint:tongue,color:color(0xd78080),finish:2})
  for(const s of [-1,1])whiskers(mesh,joint,coat,s)
  mesh.line([-3.43,-3.62,-3.87,-4.06].map(y=>V(maineSkin(y,0)+.063,y)),
    t=>.061-.027*t,{joint,color:ink})
  nose(mesh,joint)
  return (head,q,lick)=>{
    jaw.set(head.place(jaw.origin),q.clone().multiply(angles(0,-12*lick)))
    tongue.set(head.place(tongue.origin),q.clone().multiply(angles(0,-18*lick)),V(.03+.97*lick,.18+.82*lick,.8))
  }
}
