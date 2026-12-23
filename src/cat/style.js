import { V, Y, mix, peak, smooth, tau, clamp } from '../math.js'
import { frame } from '../gait.js'
import { catStride } from './gait.js'
import { stand, fitCat, catScale, balanceTail, blendTail, slowBlink } from './pose.js'

export { catActivity, catTarget } from './pastimes.js'

const {sin,cos,PI}=Math
const windowed=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)

// Layer expression on top of the live gaze and petting response. Feet stay
// in the gait solver's contact positions through every change of mood.
export function styleCat(p,id,t,{moving=0,sitting=0,affection=0,quiet,tracking,
  trot=false,phase=0,energy=.5}={}){
  const step=tau*phase
  const standstill=1-moving
  const alert=standstill*(1-affection)*(quiet?.21:1)*(.61+.39*energy)
  const sway=sin(.9*t+.42*sin(t*.37))*standstill
  const rub=affection*standstill
  const side=p.headYaw<0?-1:1
  const upright=1-clamp(sitting)
  const watch=alert*(tracking?.33:1)
  if(id==='blueboy'){
    // The shoulders rise alternately under the ruff. His heavy plume
    // takes another beat to follow the shift in his seat.
    p.shoulder.z+=.96*sway+.45*moving*cos(step)
    p.hip.z-=.47*sway*upright
    p.head.x-=.85*standstill
    p.head.y+=.8*standstill-.39*moving*cos(2*step-.9)
    p.headPitch+=3.5*standstill+7.1*rub
    p.roll+=3.3*sway+6.6*rub*sin(1.88*t)
    p.blink=Math.max(p.blink,alert*.78*slowBlink(t%13.8,7.2,1.64))
    p.tail.forEach((v,i)=>v.z+=.126*i*i*sin(1.18*t-.39*i)*standstill)
    p.tag-=moving*4.1*sin(2*step-1.69)
  }else if(id==='clio'){
    // A faint movement above her catches one ear, then her gaze, then
    // the tip of her tail. She leans sideways into a scratch.
    const u=t%12.6
    const listen=windowed(u,1.34,1.86,3.8,4.67)*watch
    const scan=windowed(u,2.37,3.19,3.59,4.74)*watch
    p.earR+=32*peak((u-1.25)/.16)*alert
    p.earL+=18*peak((u-2.29)/.19)*alert
    p.headPitch+=18*listen+moving*3
    p.head.y+=listen+.68*moving
    p.roll+=13*scan-7*listen+6*affection*sin(2.4*t)
    p.headYaw+=13*listen-27*scan
    p.lookY+=.08*listen
    p.shoulder.z+=.46*sway+rub*1.24*sin(3*t)
    p.tail.at(-1).y+=scan*(1.9+.96*sin(9*t))
    p.pupil=mix(p.pupil,.72,listen)
  }else{
    // Clementine loads her forequarters before testing the air. Her
    // eyes stay on the pointer even as her tail starts to twitch.
    const sneak=windowed(t%8.9,1.1,2.27,3.31,4.08)*alert*upright
    const low=sneak+moving*(trot?.34:.61)
    p.shoulder.y-=3.8*low
    p.mid.y-=1.8*low
    p.head.add(V(1.42*low+1.6*rub, -5.7*low, .49*sway))
    p.hip.z+=1.14*sneak*sin(13.8*t)
    p.pupil=mix(p.pupil,.92,sneak)
    p.earL+=13*sneak
    p.earR+=17*sneak
    p.tag+=4.7*moving*sin(step*2)
    const tip=p.tail.at(-2)
    p.tail.at(-1).sub(tip).applyAxisAngle(Y,
      .73*sin(12.2*t)*sneak+.38*sin(7.8*t)*rub).add(tip)
  }
  p.mid.z+=.24*sway
  p.head.z+=.69*rub*side
  return p
}

// A gathered gallop has two pairs of closely spaced contacts, separated
// by suspension. Keep each footprint fixed from landing to toe-off,
// extending the stride only when there is enough clear floor.
function sprint(p,progress,run,size,id){
  const length=run/size
  const strides=clamp(Math.ceil(length/53),2,6)
  const cycles=progress*(strides+1.42)-.71
  const ramp=.36
  const distance=c=>{
    const u=clamp(c,0,strides)
    const edge=Math.min(u,strides-u)
    const x=length*(edge<ramp?.5*edge*edge/ramp:edge-.5*ramp)/(strides-ramp)
    return u>strides*.5?length-x:x
  }
  const x=distance(cycles)
  const power=windowed(cycles,0,.46,strides-.48,strides)
  const drive=power*smooth(0,42,length)
  const spring=power*(id==='clio'?2.31:id==='blueboy'?4.17:3.08)
  const front=cos(tau*(cycles-.17)),rear=cos(tau*(cycles-.59))
  const extend=sin(tau*(cycles-.31))*drive
  p.shoulder.add(V(1.95*extend,-3.84*power-spring*front))
  p.hip.add(V(-1.95*extend,-1.76*power-spring*rear))
  p.mid.y+=-1.31*power-3.1*extend
  p.head.add(V(3.73*drive+extend,-7*power-.54*spring*front))
  p.tag+=10*drive*sin(2*tau*cycles-.81)
  p.earL+=23*power
  p.earR+=27*power
  for(const [i,g] of p.legs.entries()){
    const fore=i<2, offset=(fore?.11:.54)+(i%2)*.093
    const stance=.27
    const center=Math.floor(cycles-offset+.5*stance)+offset
    const u=clamp((cycles-center-.5*stance)/(1-stance))
    const a=distance(center), b=distance(center+1)
    const lift=sin(PI*u)*windowed(cycles,-.71,.24,strides-.21,strides+.71)
    // Quicken toe-off, then glide through the middle of a long reach.
    // Keep the velocity continuous where the toe meets the floor.
    const edge=Math.min(u,1-u)
    const swing=(edge<.18?edge*edge/.36:edge-.09)/.82
    const reach=mix(a,b,u<.5?swing:1-swing)-x
    g.foot.x+=reach
    g.foot.y+=lift*((fore?9.7:11.1)-2.6*u)
    g.shift.x+=clamp(reach*.24,-3.38,3.38)
    g.shift.y+=1.42*lift
    g.angle+=clamp(2.1*reach,-34,41)-24*lift
    g.toe=lift*mix(-52,13,smooth(.24,.91,u))
  }
  return x*size
}

// Both pivots step around the same planted point. Keeping a continuous
// heading here also lets a grab interrupt a dash on either side.
export function catZoom(t,id,run=190,side=1){
  const size=catScale(id)
  const p=fitCat(stand(t),id)
  const home=side<0?180:0,away=180-home
  const outward=t<2.22
  const pivot=t>=2.22&&t<3.28||t>=4.7&&t<5.76
  let root=frame(0,0,home)
  if(pivot){
    const first=t<3.28
    const u=(t-(first?2.22:4.7))/1.06
    const route=c=>frame(first?side*run:0,0,mix(home,away,first?smooth(0,5,c):smooth(5,0,c)))
    root=catStride(p,route,u*6.78-.89,{amplitude:windowed(u,0,.13,.87,1),trot:true,scale:size,id})
    const bank=sin(PI*u)
    p.shoulder.y-=4.4*bank
    p.head.y-=5*bank
    p.mid.y+=bank
    p.headYaw+=side*(first?1:-1)*14*bank
  }else if(t>.8&&t<4.7){
    const distance=sprint(p,(t-(outward?.8:3.28))/1.42,run,size,id)
    root=frame(side*(outward?distance:run-distance),0,outward?home:away)
  }
  const charge=windowed(t,.25,.57,.72,.8)
  const look=windowed(t,.07,.28,.47,.69)
  const chase=windowed(t,.2,.73,5.45,6.18)
  const settle=windowed(t,5.76,5.96,6.17,6.6)
  const arch=id==='clementine'?windowed(t,.05,.21,.26,.53):0
  p.shoulder.y-=8.28*charge+2.76*settle
  p.hip.y-=4.27*charge+3.65*settle
  p.hip.z+=2.17*charge*sin(22*t)
  p.mid.y+=5.77*arch-5.48*charge-2.2*settle
  p.head.y-=10.66*charge+2.73*settle+1.81*arch
  p.headYaw+=34*look+settle*(id==='clio'?43:id==='blueboy'?21:62)
  p.headPitch+=-8*charge+settle*(id==='blueboy'?16:-6)
  p.roll+=look*13-9*settle
  p.pupil+=.6*windowed(t,.02,.24,5.78,6.53)
  p.blink=slowBlink(t,6.12,id==='blueboy'?.58:.23)
  const guides=p.tail
  p.tail=guides.map(()=>V())
  balanceTail(p,i=>-12+2.4*i+7*sin(8.3*t-.56*i),
    i=>16*sin(4.83*t-.51*i)+i*charge*4.1*sin(18*t))
  p.tail=blendTail(guides,p.tail,chase*(pivot?.54+.46*cos(PI*((t-(t<3.28?2.22:4.7))/1.06))**2:1))
  return {pose:p,root}
}
