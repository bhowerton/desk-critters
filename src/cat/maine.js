import { V, peak, smooth, spot } from '../math.js'
import { color, shade } from '../sculpt.js'
import { ripple } from './markings.js'

const {sin,cos,abs,max}=Math
const soot=color(0x252427), slate=color(0x454448), smoke=color(0x787677)
export const silver=color(0xb5b1ac), frost=color(0xedece7)
const sand=color(0xb68b67), mink=color(0x8f8275)
const graphite=color(0x373538),biscuit=color(0xcbb695),pearl=color(0xdcd1c3)

// Vary both the colour and the lay of the hair across the long locks
// below his chin. The pale tips break up against a much darker chest.
function part(x,z){
  return 1.84*z+.36*sin(.53*x+.77*z)+.6*cos(.45*x-.48*z)
}
export function coatLength({x,y,z}){
  const bib=smooth(17,27,x)*smooth(34.4,30,x)*smooth(6,-4,y)
  const skirt=smooth(8,-6,y)*smooth(24,12,x)
  const nape=smooth(15,29,x)*smooth(35,32,x)*smooth(.1,6,y)
  return .46+smooth(34,28,x)*(2.11+1.82*skirt)+bib*(1.84+.86*cos(part(x,z)))+1.52*nape
}
export function comb({x,y,z}){
  const neck=smooth(15,26,x)
  const wave=sin(.83*x+.34*y+.29*z)
  return V(-1,-.93+.51*neck+.23*wave,.31*wave+neck*(.08*z-.44*sin(part(x,z))))
}
export function mantle({x,y,z},n,t,a){
  const top=cos(a),side=sin(a)
  const fleck=ripple(x+.35*z,y-.27*z)
  const wave=.71*sin(.61*y+.12*x)+.33*sin(.77*x+.67*y)+.32*fleck
  const hips=smooth(12,1,x)*smooth(.41,-.67,top+.16*wave)
  const ridge=sin(.72*x+.37*y+.47*side+.44*wave)
  const stripes=peak((ridge+.31*fleck)/.55)*smooth(-.81,.28,top)
  let c=shade(smoke,slate,smooth(-.68,.71,top+.19*wave))
  c=shade(c,soot,.76*stripes+.4*smooth(.68,1,top))
  c=shade(c,silver,.88*hips+.11*wave)
  const neck=smooth(14,24,x)*smooth(36,29,x)
  const bars=peak((sin(1.26*x+.41*y+.46*wave)+.22*fleck)/.61)
  c=shade(c,soot,neck*(.62*bars+.16))
  const lock=cos(part(x,z))+.54*sin(3.77*z+.4*x)+.23*fleck
  const bib=smooth(20,29,x+1.92*lock-.26*abs(z))*smooth(.46,-.61,top+.14*wave)
  const seam=peak((z+.25*sin(.52*x))/.72)
  const strands=shade(mink,pearl,smooth(22,33,x+3.62*lock))
  c=shade(c,strands,bib*(.87-.54*seam)*smooth(34.8,30.2,x))
  c=shade(c,graphite,.41*smooth(27.9,32,x)*(1-.69*bib)+.21*seam*bib)
  return c.multiplyScalar(1+.12*fleck+.075*wave+.065*lock*bib)
}

export function sleeve({x,y,z},a,front){
  const d=-y
  const fleck=ripple(x+.6*d,z)
  const stripe=sin(1.06*d+.82*cos(a)+.48*fleck+.35*sin(.98*d)+.27*z)
  const lower=smooth(3,16,d)
  let c=shade(smoke,silver,.09+.78*lower)
  c=shade(c,soot,peak(stripe/.76)*(.99-.12*lower))
  if(!front)c=shade(c,silver,.71*smooth(-3.7,6,d+2.07*fleck+.64*x)*smooth(19,10,d))
  return shade(c,graphite,smooth(front?16:25,front?22:30,d)).multiplyScalar(1+.125*fleck)
}

export function plume({x,y,z}){
  const fleck=ripple(x*.7+z,y)
  const cloud=sin(.33*x+.51*z+sin(.67*y)+.64*fleck)
  let c=shade(smoke,silver,.16+.24*cloud+.092*y+.11*fleck)
  c=shade(c,soot,.46*peak((cloud+.7)/.81)+.7*smooth(21,38,x-.81*y))
  return c.multiplyScalar(1+.1*fleck)
}

export function face({x,y,z}){
  const fleck=ripple(y,z+.28*x)
  const u=abs(z)+.093*fleck,h=y+.08*fleck
  const front=smooth(.24,4.1,x)
  const crown=smooth(1.14,2.48,h)*smooth(6.86,3.41,h)
  let c=shade(slate,smoke,.23+.34*smooth(3.7,-1.7,h))
  // Paired dark strokes inside two warm, light arches. The central
  // stripe splits just above the bridge, as in his straight-on portrait.
  const fork=peak((u-.27-.13*h+.083*sin(h*1.39))/.28)
  const arch=peak((u-1.72-.087*h+.12*sin(h*1.68))/.23)
  const pale=peak((u-1.02-.174*h)/.35)
  c=shade(c,mink,.92*spot((u-4)/1.84,(h-2.45)/1.65))
  c=shade(c,biscuit,front*crown*(.41*pale+.36*peak((u-2.71)/.39)))
  c=shade(c,soot,front*crown*max(.78*fork,arch))
  // Smoky mask, light lower rim and a dark line from the inside corner.
  const eye=u-2.87,v=h-1.29-.28*eye
  const lid=peak((v+1.18-.3*eye**2)/.23)*peak(eye/1.73)
  const corner=peak((u-1.51-.19*h)/.34)*smooth(1.74,.91,h)*smooth(-2.7,-.39,h)
  c=shade(c,graphite,front*.88*spot(eye/2.07,v/1.85))
  c=shade(c,silver,front*max(.93*lid,.54*peak((v-.71+.13*eye**2)/.26)*peak(eye/1.34)))
  c=shade(c,soot,front*max(corner,spot(eye/1.69,v/.84)))
  // Sweep the liner towards the ears, then break it into cheek bars.
  const stripe=h-1.25-.118*(x-1.18)**2+.17*fleck
  const sweep=max(peak(stripe/.31),.65*peak((stripe+2.74)/.54))
  c=shade(c,soot,.74*sweep*smooth(3.2,4.84,u)*smooth(-4.4,.26,x))
  const bridge=peak((u/1.02)**2)*smooth(1.48,-1.67,h)*smooth(-3.06,-2.35,h)
  c=shade(c,sand,.86*front*bridge)
  const cheek=smooth(.12,-3.7,h+.29*fleck+.51*cos(2.31*u))
  c=shade(c,silver,.69*cheek*smooth(2.94,5.71,u))
  const white=smooth(-2.38,-3.67,h+.21*u+.17*fleck)*smooth(4.41,1.68,u)
  const bib=smooth(-3.89,-6.06,h+.21*fleck)*smooth(-1.9,2.84,x)
  c=shade(c,biscuit,.42*bib)
  c=shade(c,frost,front*white*(1-.14*peak((h+4.39)/.19)))
  const lines=peak(sin(7.24*h-1.19*u)/.74)*smooth(1.05,2.04,u)
  return shade(c,graphite,.81*lines*smooth(-3.96,-3.16,h)*smooth(-2.15,-2.92,h)*front)
    .multiplyScalar(1+.084*fleck)
}
