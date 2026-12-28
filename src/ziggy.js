import { V, X, Y, Joint, angles, between, mix, peak, smooth, spline, tau, toward, unit } from './math.js'
import { color, shade, solid, jointsAt } from './sculpt.js'

const {sin,cos,abs,PI}=Math
export const soot=color(0x17161b),umber=color(0x4a3024),ash=color(0x5a5a64)

// Coarse black guard hairs over a warm undercoat. The brown only shows
// where light gets through the thinner ends, mostly low on the body.
export function shag(p,warm=0){
  const {x,y,z}=p
  const strand=.5+.5*sin(1.9*z+1.31*x+1.2*sin(.8*y-.57*z))
  const patch=.5+.5*sin(.31*x-.42*y+.7*sin(.53*z+.2*x))
  return shade(shade(soot,umber,warm*(.35+.65*strand)),ash,.13*strand*patch)
}

// Fine hairs share a root and separate toward the ends. Each one hangs
// from its base and swings out a little before gravity pulls the end down.
// Draw them as ribbons so they survive the thinner desktop coat.
export function lock(mesh,root,dir,length,{drop=.4,width=.4,hairs=5,facing=X,...style}){
  const across=unit(dir.clone().cross(abs(dir.y)>.94?X:Y))
  const out=unit(across.clone().cross(dir))
  const segments=5
  for(let i=0;i<hairs;i++){
    const spread=i-(hairs-1)/2,vary=mesh.random()-.5
    const long=length*(1-.24*abs(spread)/hairs+.31*vary),thin=(.13+.07*mesh.random())*(.7+width)
    const start=root.clone().addScaledVector(across,spread*width*.37).addScaledVector(out,vary*width*.8)
    const heading=dir.clone().addScaledVector(across,.075*spread+.13*vary).addScaledVector(out,.24*(mesh.random()-.5))
    const curl=.055*long*sin(i*2.1+root.z+root.x)
    const at=u=>start.clone().addScaledVector(heading,long*u*(1-.3*u)).add(V(0,-long*drop*u*u))
      .addScaledVector(across,curl*sin(u*4.4))
    const tint=style.color.clone().multiplyScalar(.78+.5*mesh.random()).addScaledVector(V(19,18,19),mesh.random()**4)
    let last
    for(let j=0;j<=segments;j++){
      const u=j/segments,p=at(u),side=unit(toward(p,at(u+.03)).cross(out))
      const n=unit(facing.clone().addScaledVector(side,.65*vary).add(V(0,.24*(1-2*u))))
      const weights=typeof style.weights==='function'?style.weights(p,n,u):style.weights||solid(style.joint)
      const r=thin*(1-.93*u**1.6),c=tint.clone().multiplyScalar(.82+.28*u)
      const id=mesh.vertex(p.clone().addScaledVector(side,r),n,c,weights,1)
      mesh.vertex(p.addScaledVector(side,-r),n,c,weights,1)
      if(j)mesh.indices.push(last,last+1,id,id,last+1,id+1)
      last=id
    }
  }
}

// A short, level back over a round barrel. Most of his outline is hair,
// so carry the underline lower and leave the neck thick with ruff.
export function shaggyProfile(arch){
  return arch.map(([x,y,h,w,k],i)=>{
    const barrel=peak((i-5.7)/3.6),ruff=peak((i-11.6)/2.5)
    return [x,y-1.28*barrel,h*(1.02+.11*ruff)+1.21*barrel,w*(1.05+.17*ruff+.06*barrel),k]
  })
}
export const shaggy={
  sides:76,rows:92,density:11,
  color:(p,n)=>shag(p,.1+.47*smooth(.1,-.92,n.y)),
  fur:(p,n,t)=>2.55+1.5*smooth(.3,-.75,n.y)+1.75*peak((t-.71)/.16),
  comb:(p,n,t)=>V(-.83,-.72-1.1*smooth(.36,.8,t),.1*p.z+.3*sin(.9*p.x)),
  drape:V(0,-.83)
}

// The skirt along his ribs and a bib below the throat stay visible in the
// small desktop windows, where most of the fine hair is thinned out.
export function skirt(mesh,profile,chain){
  for(let i=0;i<108;i++){
    const section=1.7+(i%27)*.41,row=Math.floor(i/27)
    const [x,y,h,w,k]=spline(profile,section/(profile.length-1))
    for(const s of [-1,1]){
      const a=PI-s*(.28+.52*row+.17*sin(i*2.4))
      const p=V(x-h*cos(a)*sin(k),y+h*cos(a)*cos(k),w*sin(a))
      lock(mesh,p,V(-.42+.2*sin(i*1.7),-.72,s*(.2+.13*sin(i))),6.7+1.8*sin(i*3.1+s)+smooth(8,10,section),
        {width:1.2,hairs:5,drop:.3,facing:unit(V(.35*smooth(8,11,section),-.25+.3*row,s*(.3+.45*row))),color:shag(p,.42),weights:jointsAt(chain,section)})
    }
  }
}

export const feathers={
  color:p=>shag(p,.31+.38*smooth(-6,-27,p.y)),fur:2.6,comb:V(-.34,-1),drape:V(-.2,-.78),density:10,finish:0
}
// Loose hair down the back of each leg and out over the toes.
export function fringe(mesh,chain,front,s,length){
  for(let i=0;i<56;i++){
    const d=(front?4:7)+i*(length-(front?8:11))/55
    const a=3.1*sin(i*2.39)
    const r=mix(front?3.4:5.2,2.3,smooth(6,length*.72,d))
    const back=-cos(a*.8),side=sin(a*.8)
    const p=V(r*back,-d,1.1*r*side)
    lock(mesh,p,V(.6*back,-.82,.6*side),6.1+1.4*sin(i*1.7)-1.6*smooth(-.2,.8,back),
      {width:1,facing:V(back,0,side),drop:.34,color:shag(p,.55),weights:jointsAt(chain,d)})
  }
}

export const brush={
  profile:[[-3,0,.1,.1],[0,0,2.1,2],[6,-.1,2.3,2.2],[14,-.4,2.6,2.4],
    [23,-.6,2.8,2.5],[29,-.6,2.4,2.1],[35,-.4,1.7,1.5],[39,-.2,.9,.8],[42,0,.06,.05]],
  color:p=>shag(p,.22+.42*smooth(14,38,p.x)),drape:V(0,-.95),density:12,
  comb:p=>V(1,-.62+.02*p.y,.09*p.z),fur:p=>2.4+3.3*peak((p.x-24)/14),
  // Long feathers fall from the underside, fullest halfway along.
  feather(mesh,bones){
    for(let i=0;i<78;i++){
      const u=(i+.5)/78,x=4+36*u,a=2.6*sin(i*2.39),r=2.1*(1-.6*u)
      const p=V(x,-.5-r*cos(a*.6),r*sin(a*.6))
      lock(mesh,p,V(.72,-.62*cos(a*.6),.45*sin(a*.6)),5.4+5*sin(PI*Math.min(1,.12+u))+sin(i*1.9),
        {width:1,drop:.48,facing:V(0,-.3,Math.sign(a)||1),color:shag(p,.2+.5*u),weights:q=>jointsAt(bones,Math.min(q.x,x+5))})
    }
  }
}

// A narrow band disappears into the ruff, leaving the round silver tag
// from the photos showing under his beard.
export function silverTag(mesh,palette,profile,chain){
  const section=12.02
  const [x,y,h,w,k]=spline(profile,section/(profile.length-1))
  const at=(a,lift)=>V(x-(h+lift)*cos(a)*sin(k),y+(h+lift)*cos(a)*cos(k),(w+lift)*sin(a))
  const bind=jointsAt(chain,section)
  mesh.line(Array.from({length:33},(_,i)=>at(tau*i/32,.1)),.5,
    {rows:64,sides:8,color:color(0x2b2a33),weights:bind})
  const tag=new Joint(palette)
  const ring=Array.from({length:17},(_,i)=>V(.4,.84*cos(i*tau/16)-.8,.84*sin(i*tau/16)))
  mesh.line(ring,.18,{joint:tag,color:color(0x8b8d96),finish:2})
  mesh.oval(V(.72,-3.6),V(.4,2.2,2.2),{joint:tag,color:color(0x6d6f78),finish:2,sides:32})
  mesh.oval(V(1,-3.6),V(.25,1.76,1.76),{joint:tag,color:color(0x878993),finish:2,sides:32})
  const [a,b,blend]=bind
  return pose=>{
    const p=at(PI,3.1)
    const place=between(p.clone().applyMatrix4(palette[a]),p.applyMatrix4(palette[b]),blend)
    tag.set(place,angles(pose.neckYaw,12+pose.neckLift*.2,pose.wag*.2+.7*(pose.earSwing||0)))
  }
}
