import { smooth, peak, spot, mix } from '../math.js'
import { color, shade } from '../sculpt.js'
import { ripple } from './markings.js'

const {sin,cos,max,abs}=Math
export const white=color(0xeeeae3),ginger=color(0xd98b3a),black=color(0x14151a)
const honey=color(0xf5bc75),rust=color(0xb36532)
const patch=(u,v)=>smooth(1.14,.89,u*u+v*v)

// Clio's patches cross the spine but drop to different depths on each side.
// Draw them in the unposed coat so they stay put as she tucks into a loaf.
export function saddle({x,y,z}){
  const grain=ripple(x+.28*z,y)
  const right=smooth(-4,4,z)
  const u=x+.36*sin(.83*y+.23*z)+.32*grain
  const v=y+.32*cos(1.3*x)+.25*grain
  const shoulder=patch((u-18-.13*v)/mix(5.6,3.9,right),(v-8)/mix(11.4,9,right))
  const back=patch((u-7)/9.7,(v-9)/6.1)
  const ribbon=patch((u-11+.26*v)/1.8,(v-1.3)/7.5)
  const hip=patch((u+4-.19*v)/6.1,(v-5.4)/7.1)
  const orange=max(shoulder,back,right*ribbon,hip)
  const shoulderSpot=patch((u-25)/3.15,(v-7.8)/mix(4,1.5,right))
  const flank=patch((u-9-mix(.21,.49,right)*v)/mix(3.84,2.52,right),(v-8.7)/mix(14.2,4.6,right))
  const rump=patch((u+2.4-.29*v)/3.26,(v-7)/3.98)
  const ink=max(shoulderSpot,flank,rump)
  const c=shade(white,shade(ginger,honey,.49-.055*v),orange)
  return shade(c,black,ink).multiplyScalar(1+.058*grain)
}

export function stockings(p,front,s){
  if(front)return white
  const {x,y,z}=p
  const grain=ripple(y,z+x)
  const haunch=patch((x+2.29-.11*y)/4.7,(y-5+.34*grain)/6.5)
  const ankle=s<0?patch((x+.44*z)/2.1,(y+24.37+.39*grain)/3.31):0
  return shade(white,ginger,max(haunch,ankle)).multiplyScalar(1+.046*grain)
}

export function bands({x,y,z}){
  const fleck=ripple(x+z,y)
  const d=x+.42*y+.3*z+.37*fleck
  const ink=max(smooth(5,6,d)*smooth(13,11.6,d),smooth(16.7,18,d)*smooth(22,20,d),
    smooth(26.8,28,d)*smooth(36,34.3,d))
  const tip=smooth(34,37,x+.4*z)
  const base=shade(ginger,honey,.33+.22*sin(.69*d)+.17*y)
  return shade(shade(base,black,ink),white,.63*tip).multiplyScalar(1+.1*fleck)
}

// +Z is her right. The black patch climbs from that eye to the part
// in the orange crown. The other eye has a thin stripe out to the temple.
export function blaze({x,y,z}){
  const f=ripple(y,z+x*.2)
  const h=y+.11*f, u=z+.085*f
  const front=smooth(-.8,3.4,x)
  const divide=1.89-.45*h+.21*sin(1.83*h)
  const cap=smooth(-.22,.58,h+.16*cos(u))*smooth(.93,1.83,x+h-1.9)
  const orange=max(cap*smooth(divide-.25,divide+.14,abs(u)),smooth(3.2,4.36,h))
  const temple=peak((h-.64-.12*(-u-3))/.23)*smooth(-3.8,-5.51,u)
  const stripe=peak(sin(2.9*u+.6*h+.2*f)/.4)*smooth(2.2,4.3,h)
  const coat=shade(ginger,honey,.76*front*smooth(4.2,.45,h))
  let c=shade(white,shade(coat,rust,.74*temple+.27*stripe),orange)
  const edge=.31+.33*(3.7-h)
  const mask=smooth(edge-.32,edge+.04,u)*smooth(-.92,-.46,h-.17*(u-2.5))*
    smooth(4.23,3.91,h+.47*(u-1))*smooth(1.72,2.78,x)*smooth(6.13,5.65,u+.14*(h-1.3)**2)
  const brow=patch((u+2.72+.28*(h-4))/1.61,(h-4.28)/2.12)*smooth(-.89,1.27,x)
  const notch=.99*peak((u+2.36+.44*(h-4))/.35)*smooth(3.36,4.88,h)
  c=shade(c,black,max(mask,brow*(1-notch)))
  return c.multiplyScalar(1+.04*f)
}

export const chin=p=>shade(white,rust,.79*spot(p.z/1.13,(p.y+4.18)/.42))
export const muzzle=p=>shade(white,rust,1.25*spot((p.z-.76)/.54,(p.y+2.07)/.38))
