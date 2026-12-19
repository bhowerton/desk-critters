import { smooth, peak, spot, clamp, mix } from '../math.js'
import { color, shade } from '../sculpt.js'

const {sin,cos,abs}=Math
export const charcoal=color(0x292020), chocolate=color(0x44332b)
export const fawn=color(0xcba47a), cream=color(0xffe6c3), ash=color(0x897562)
const sable=color(0x57473b), honey=color(0xcc894b), toast=color(0xaa8867)

// Break up the mackerel stripes in the skin's rest coordinates. A few
// ginger patches show through the grey ticked coat on the neck and flanks.
export function ripple(x,y){
  return .51*sin(3*x+sin(6*y))+.31*cos(4.7*y-1.7*x)+.18*sin(11*y+7*x)
}
export function tabby({x,y,z},n,t,a){
  const top=cos(a), side=sin(a)
  const fleck=ripple(x+.8*z,y-.17*z)
  const under=smooth(-.33,-.94,top+.065*fleck)
  const patches=sin(.49*x+.4*y+side)+.51*sin(.77*y-.48*x+.2*z)+.32*fleck
  const orange=smooth(.67,1.6,patches)*(.31+.55*abs(side))
  let c=shade(shade(ash,sable,smooth(-.63,.97,top)),honey,orange)
  c=shade(c,fawn,under*(.78+.08*fleck))
  const path=x+.45*y*sin(.19*x-1.4)+1.29*side*side*cos(.4*x)+.26*fleck
  const stripe=peak(sin(path*.83+.38*sin(1.8*path+.37*y))/.36)
  const bars=stripe*smooth(-.63,-.19,top+.22*sin(.87*x+.41*z)+.1*fleck)
  const back=smooth(.84,.999,top)*(.39+.57*peak(z/1.38))
  const bib=smooth(24,34,x)*under
  const ruff=peak(sin(.98*x+.76*top+.18*fleck)/.36)
  c=shade(c,charcoal,Math.max(back,bars*(.88-.22*orange),ruff*smooth(18,29,x)*.71))
  return shade(c,cream,bib*.92).multiplyScalar(.99+.095*fleck)
}

export function legPaint(p,a,front){
  const d=-p.y
  const fleck=ripple(p.z,d+cos(a))
  const bar=sin(1.08*d-.41*cos(a)+.24*sin(.68*d)+.15*fleck)
  const haunch=front?0:smooth(14,7,d)
  const bands=peak(bar/(.46+.12*haunch))*smooth(-.44,.5,abs(sin(a))-.25*cos(a))
  // Bring both sides of each stripe toward the surrounding ticked brown.
  const ink=mix(bands,.18+.33*bands,haunch)
  const toes=smooth(14,22,d)
  return shade(shade(ash,fawn,.2+.66*toes),charcoal,(.89-.71*toes)*ink)
    .multiplyScalar(1+.074*fleck)
}

export function rings(p,n,t,a){
  const j=ripple(p.x,p.y+p.z)
  const w=cos(1.236*p.x+.43*cos(a)+.132*j)
  const band=smooth(-.82,1.08,w+.185*j)
  const gray=shade(ash,color(0xa89886),.83*t)
  // The rings are faint by the rump and deepen toward the charcoal tip.
  const ink=.18+.1*t+band*(.27+.34*t)
  return shade(gray,charcoal,mix(ink,1,smooth(.78,.925,t)))
    .multiplyScalar(.98+.085*j)
}

export function mask({x,y,z}){
  const f=ripple(y,z+x*.22)
  const cheek=abs(z)
  const u=cheek+.086*f
  const h=y+.061*f
  const front=smooth(1.5,5,x)
  let c=shade(ash,toast,.75*front)
  const crown=smooth(.75,4.4,h)
  const cheekbone=smooth(-2.9,.35,h)*smooth(3.9,1.4,h)
  c=shade(c,sable,.38*crown)
  // Cream arcs following the upper lids and a warm bridge between the eyes.
  const arch=1.25+.91*clamp(1-((u-2.74)/2.1)**2)
  c=shade(c,cream,front*(.8*peak((h-arch)/.52)+.57*peak((h+.63-.08*(u-3))/.36)))
  c=shade(c,honey,.67*smooth(4.1,6.5,x)*spot(u/1.27,(h+1)/2.5))
  c=shade(c,cream,smooth(-1.66,-4.1,h+.13*u)*smooth(2,5.4,x))
  // Two long cheek stripes sweep back toward the ears.
  const temple=smooth(3.48,5.45,u)*smooth(-4.41,-1,x)
  const swoop=.097*(x-1.41)**2
  const bars=Math.max(peak((h+.13-swoop)/.34),.84*peak((h+1.78-swoop*1.03)/.39))
  c=shade(c,charcoal,temple*bars)
  const inner=.13+.73*smooth(1.2,5,h)
  const fork=1.49+.65*smooth(1.68,4.9,h)
  // Keep the tabby M clear of the inner lids instead of joining the two.
  const v=2.32+1.49*abs(u-1.52)
  const m=Math.max(
    peak((u-inner)/.39)*smooth(1.98,3.1,h),
    peak((u-fork)/.43)*smooth(2.51,4.16,h),
    .82*peak((h-v)/.48)*smooth(3.24,2.45,u)*smooth(.23,.93,u),
    peak((u-3.16-.55*smooth(2.4,4.8,h))/.48)*smooth(2.18,3.83,h)
  )
  c=shade(c,color(0x181416),m*1.23)
  const tear=peak((u-1.18-.35*(h-.31))/.33)*smooth(1.33,.6,h)*smooth(-1.27,-.44,h)
  const line=peak((Math.hypot((u-2.75)/1.69,(h-.63-.044*(u-2.7))/1.16)-1)/.28)
  c=shade(c,charcoal,front*cheekbone*Math.max(.62*tear,.76*line))
  return c.multiplyScalar(1+.056*f)
}
