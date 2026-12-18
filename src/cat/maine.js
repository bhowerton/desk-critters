import { peak, smooth, spot } from '../math.js'
import { color, shade } from '../sculpt.js'
import { ripple } from './markings.js'

const {sin,cos,abs,max}=Math
const soot=color(0x292933), slate=color(0x53535e), smoke=color(0x85858a)
export const silver=color(0xbcbabb), frost=color(0xf1eee6)
const sand=color(0xb39074), mink=color(0x918780)

// The light undercoat comes through at the breeches, bib and cheeks.
// Break up the longer bands where they pass under the mantle.
export function mantle({x,y,z},n,t,a){
  const top=cos(a),side=sin(a)
  const fleck=ripple(x+.35*z,y-.27*z)
  const lock=cos(1.78*z+.13*x)+.46*cos(3.52*z-.22*x)
  const bib=smooth(19,34,x+.82*fleck+2.52*lock-.33*abs(z))*smooth(.62,-.73,top+.13*fleck)
  const hips=smooth(10,1,x)*smooth(.63,-.56,top)
  const ridge=sin(.72*x+.37*y+.47*side+.24*fleck)
  const stripes=peak(ridge/.41)*smooth(-.8,.33,top)
  const swirl=sin(.41*x+.97*side+.34*sin(y*.57))
  const bars=peak((sin(1.15*x+.57*y)+.18*fleck)/.42)
  let c=shade(smoke,slate,smooth(-.94,.85,top+.11*swirl))
  c=shade(c,soot,.61*stripes+.4*smooth(.83,1,top))
  c=shade(c,silver,.7*hips+.14*swirl)
  const strands=shade(mink,frost,smooth(23,37,x+2.7*lock))
  c=shade(c,strands,.91*bib)
  c=shade(c,soot,bars*.57*smooth(15,24,x)*smooth(33,26,x))
  return c.multiplyScalar(1+.087*fleck)
}

export function sleeve({x,y,z},a,front){
  const d=-y
  const fleck=ripple(x+.6*d,z)
  const stripe=sin(1.01*d+.49*cos(a)+.22*fleck+.27*sin(.79*d))
  const lower=smooth(5,19,d)
  let c=shade(slate,silver,.16+.49*lower)
  c=shade(c,soot,peak(stripe/.57)*(.98-.43*lower))
  if(!front)c=shade(c,silver,.59*smooth(-6,9,d+1.24*fleck)*smooth(20,9,d))
  return shade(c,slate,smooth(front?17:25,front?22:30,d)).multiplyScalar(1+.11*fleck)
}

export function plume({x,y,z}){
  const fleck=ripple(x*.7+z,y)
  const cloud=sin(.52*x+.34*z+sin(.47*y)+.23*fleck)
  let c=shade(smoke,silver,.31+.27*cloud+.13*y)
  c=shade(c,soot,.43*peak((cloud+.7)/.5)+.69*smooth(26,38,x-.81*y))
  return c.multiplyScalar(1+.1*fleck)
}

export function face({x,y,z}){
  const fleck=ripple(y,z+.28*x)
  const u=abs(z)+.054*fleck,h=y+.073*fleck
  const front=smooth(.86,4.63,x)
  const eye=u-2.83
  const arch=.59+.11*eye
  const crown=smooth(.39,4.17,h)
  let c=shade(smoke,slate,.49+.44*crown)
  c=shade(c,mink,.29*front)
  // The narrow M, pale brows and dark tear lines follow the eye sockets.
  const light=peak((u-.51-.25*h)/.62)*crown
  const fork=peak((u-.34-.1*h)/.34)*smooth(1.21,3.17,h)
  const stroke=peak((u-1.2-.35*h)/.38)*smooth(1.18,2.78,h)
  const lids=peak((h-arch-.93+.23*eye*eye)/.34)+peak((h-arch+1.18-.31*eye*eye)/.32)
  c=shade(c,silver,front*max(.92*light,.81*lids*peak(eye/1.66)))
  const tear=peak((u-1.18-.28*h)/.37)*smooth(2,.69,h)*smooth(-1.1,-.03,h)
  c=shade(c,soot,max(fork,stroke,tear)*front)
  const stripe=h-.12-.125*(x-1.12)**2
  const whisker=max(peak(stripe/.31),.68*peak((stripe+1.63)/.41))
  c=shade(c,soot,.72*whisker*smooth(3.15,5.24,u)*smooth(-4,.45,x))
  c=shade(c,sand,.95*spot(u/1.27,(h+1.15)/2.24)*front)
  c=shade(c,frost,smooth(-1.49,-4.06,h+.12*u)*front)
  const fringe=smooth(-.54,-3.87,h+.31*fleck+.36*cos(2.2*u))*smooth(2.87,6.4,u)
  return shade(c,silver,fringe).multiplyScalar(1+.06*fleck)
}

export function muzzle({x,y,z}){
  const u=abs(z)
  const lines=peak(sin(6.3*y-.9*u)/.49)*smooth(.45,2,u)
  const base=shade(mink,frost,smooth(-1.06,-2.32,y+.14*u))
  return shade(base,slate,.57*lines*smooth(-3,-2.3,y)*smooth(6,7.24,x))
}
