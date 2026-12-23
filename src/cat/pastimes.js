import { V, clamp, mix, peak, smooth, rad, tau } from '../math.js'
import { frame } from '../gait.js'
import { stand, sit, fitCat, blendTail, slowBlink, balanceTail, catScale } from './pose.js'
import { catStride, changeStance } from './gait.js'
import { loaf } from './actions.js'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
const hit=(t,center,width)=>peak((t-center)/width)

// A single path drives the prop, gaze and reaching paw. Coordinates are
// local to the model, including for the longer, larger Maine Coon.
export function catTarget(action,t){
  switch(action){
    case 'laser': {
      const a=smooth(.75,1.45,t),b=smooth(2.02,2.47,t),c=smooth(3.17,3.84,t)
      return V(44-20*a+11*b-9*c+23*smooth(4.53,5.24,t),.28,12-8*a-14*b+16*c)
    }
    case 'paper':
    case 'ball': {
      const roll=1-(1-smooth(2.17,3.45,t))**2
      const bounce=action==='paper'?1.2:4
      return V(40-16*smooth(.22,1.73,t)+19*roll,2.87+bounce*sin(PI*roll),5-6*roll)
    }
    case 'push': {
      const drop=smooth(4.1,4.91,t)
      return V(23+3*smooth(1.81,2.18,t)+9*smooth(3.74,4.3,t)+4*drop,
        3.5-17*drop*drop,4)
    }
    case 'feather':
      return V(26+6*cos(3*t),29+11*sin(3*t),6+6*sin(2.8*t))
    case 'moth':
    case 'hunt': {
      const beat=action==='hunt'?6.8:3.9
      return V(26+7*sin(beat*t),34+12*cos(beat*.76*t),6+9*sin(beat*.68*t))
    }
    case 'birdwatch':return V(39+3*sin(4*t),35+11*sin(2.7*t),17*cos(1.4*t))
    case 'party':return V(31+4*sin(1.94*t),34+7*cos(2.16*t),3)
    case 'obstacle':return V(22-52*clamp((t-2.35)/.4),0,0)
    default:return V(25,0,3)
  }
}

function watch(p,target,w){
  const d=target.clone().sub(p.head)
  p.headYaw=mix(p.headYaw,clamp(Math.atan2(d.z,Math.max(4,d.x))/rad,-62,62),w)
  p.headPitch=mix(p.headPitch,clamp(.72*Math.atan2(d.y,Math.hypot(d.x,d.z))/rad,-43,41),w)
  p.lookX=clamp(.015*d.z,-.14,.14)*w
  p.lookY=clamp(.01*d.y,-.13,.14)*w
  p.pupil=mix(p.pupil,.9,w)
}

function reach(p,i,target,w,arc=4.7){
  const paw=p.legs[i],side=i===0?1:-1
  const lift=sin(PI*w)
  const delta=target.clone().sub(p.shoulder).sub(V(1,0,side*4.6))
  delta.clampLength(0,20.6)
  paw.foot.lerp(delta.add(p.shoulder).add(V(1,0,side*4.6)),w)
  paw.foot.y=Math.max(1.49,paw.foot.y+arc*lift)
  paw.angle+=w*61
  paw.toe+=-34*lift+22*w
  paw.shift.x+=w*1.4
  paw.shift.y+=w*1.2
  // As the wrist crosses shoulder height the ordinary downward elbow
  // pole becomes ambiguous. Guide it below the wrist through that arc.
  const fore=p.shoulder.clone().add(V(1,0,side*4.6)).add(paw.shift)
  const d=paw.foot.clone().sub(fore)
  const raised=smooth(-8,-3,d.y)
  const slope=Math.atan2(d.y,Math.max(3,d.x))
  const bend=Math.acos(clamp((d.length()-2.5)/18.37,.02,1))
  paw.knee.set(8.65*cos(slope-bend),8.65*sin(slope-bend),d.z*.32).add(fore)
  paw.fold=raised
}

function tail(p,w,pitch,sweep){
  if(!w)return
  const guides=p.tail
  p.tail=guides.map(()=>V())
  balanceTail(p,pitch,sweep)
  p.tail=blendTail(guides,p.tail,w)
}

// Press into the shoulder opposite the striking paw. Clementine crouches
// twice before springing, Blue Boy bats the toy from a much lower rest.
function groundGame(p,action,t,id,w,target){
  const push=action==='push', laser=action==='laser'
  const mark=target?.clone()??catTarget(action,t)
  const bat=laser?hold(t,.88,1.46,1.71,2.18)+hold(t,3.16,3.88,4.15,4.71):
    push?hold(t,1.04,1.89,2.24,2.73)+hold(t,3,3.78,4.15,4.72):hold(t,1.55,2.16,2.36,2.92)
  const sink=w*(id==='blueboy'?12.15:push?5.6:10.8)
  const shimmy=sin(16*t)*hold(t,.47,.93,1.36,1.59)*(id==='clementine'?1.46:.49)
  p.hip.add(V(-1.27*w,-sink*(id==='blueboy'?.96:.42),shimmy))
  p.mid.add(V(.6*bat,-sink*.76,-1.35*bat))
  p.shoulder.add(V(1.9*bat,-sink,-1.72*bat))
  p.head.add(V(2.27*bat,-sink-2.1*w,2.2*w))
  watch(p,mark,w)
  p.roll+=push?13*hit(t,2.87,.46)-15*hit(t,4.97,.51):-7*bat
  p.earR+=21*hit(t,push?4.4:2.26,.2)
  tail(p,w,i=>-21+3.7*i,i=>3.8*i*sin(6*t-.48*i))
  mark.x-=laser?0:3
  mark.y=clamp(mark.y,1.6,5)
  reach(p,0,mark,bat,push?3.5:6)
}

function skyGame(p,action,t,id,w,target=catTarget(action,t)){
  const still=action==='birdwatch'
  const alert=hold(t,.41,1.18,4.55,5.73)
  const bat=still?0:hit(t,1.79,.33)+hit(t,3.72,.39)
  if(still)changeStance(p,sit(t,id),alert)
  const rise=still?0:alert*(id==='clio'?.95:.53)
  p.hip.add(V(0,1.86*rise))
  p.mid.add(V(-3*rise,8*rise))
  p.shoulder.add(V(-6.2*rise,12.68*rise,-1.11*bat))
  p.head.add(V(-8.49*rise,13.93*rise))
  watch(p,target,w)
  p.earL+=28*hit(t,.53,.17)
  p.earR+=16*hit(t,3.13,.12)
  p.roll+=w*11*sin(2.7*t)
  p.tag+=5.4*bat
  if(!still){
    for(let i=0;i<2;i++){
      const paw=V(15,18.46+3.15*sin(6*t+i*PI),i?-4:4)
      const strike=i===0?hit(t,1.79,.33):hit(t,3.72,.39)
      reach(p,i,paw.lerp(target,strike),alert,2)
    }
    tail(p,w,i=>-37+i*3,i=>9*sin(3*t-i*.63))
  }
}

function scratch(p,t,w){
  const rhythm=tau*t/.79
  const rub=hold(t,1.08,1.43,4.77,5.15)
  p.hip.x-=1.87*w
  p.mid.y+=2.37*w
  p.shoulder.add(V(-1.42*w,5.9*w+.8*rub*cos(2*rhythm),-1.24*rub*sin(rhythm)))
  p.head.add(V(-6.8*w,5.14*w,-3.21*w))
  p.headYaw+=23*w
  p.headPitch+=8*w
  p.blink=Math.max(p.blink,.76*rub)
  p.earL+=14*rub
  for(let i=0;i<2;i++){
    const u=rhythm+i*PI
    const drag=sin(u)*rub
    const retract=Math.max(0,cos(u))*rub
    const lift=hold(t,.39+.28*i,1.05+.17*i,5.07+.27*i,5.69+.32*i)
    reach(p,i,V(19.82-3.72*retract,26.22+6.7*drag,i?-2.85:2.85),lift)
    p.legs[i].toe+=29*lift
  }
}

function refresh(p,action,t,id,w){
  const pawFirst=action==='drink'&&id==='blueboy'
  const dip=pawFirst?hold(t,.4,1.12,1.93,2.31):0
  const nip=action==='catnip'
  const down=hold(t,pawFirst?1.89:.41,pawFirst?2.86:1.51,4.95,5.89)
  const cycle=action==='eat'?9.34:16.41
  const lick=down*Math.max(0,sin(cycle*t))**1.24
  const rub=nip?hold(t,1.81,2.39,4.81,5.53):0
  const flow=action==='faucet'
  p.hip.y-=3.8*down
  p.mid.y-=6.18*down
  p.shoulder.add(V(2.28*down,-10.85*down-5.3*dip,-1.55*dip))
  p.head.add(V(2.1*down+1.43*rub*sin(5*t),(flow?-15:-19.7)*down-.68*lick-5*dip,3.27*down+2.44*rub*cos(5*t)))
  p.headPitch-=down*(flow?22:42)+5*lick+19*dip
  p.headYaw+=8*down
  p.blink=Math.max(p.blink,.38*down,.91*rub)
  p.roll+=37*rub*sin(5*t)-7.4*dip
  p.lick=nip?0:lick
  p.earR+=9*down+23*hit(t,4.17,.18)
  reach(p,0,V(24,4.3+1.1*cos(11*t),4),dip)
  tail(p,w,i=>-16+i*3,i=>(2.4+rub*6)*i*sin(4*t-.44*i))
}

function potty(p,t){
  const down=hold(t,1.55,2.27,3.92,4.49)
  const dig=hold(t,.36,.68,1.39,1.75)+hold(t,4.32,4.67,5.57,5.96)
  p.hip.add(V(2.14*down,-10.17*down))
  p.mid.y-=6.64*down+2.9*dig
  p.shoulder.y-=2.34*down+6.98*dig
  p.head.y-=6.34*down+13.2*dig
  p.headPitch-=34*dig
  p.headYaw+=44*down
  p.roll-=13*down
  p.earL+=18*down
  for(let i=0;i<2;i++){
    const u=10*t+i*PI
    const g=p.legs[i]
    g.foot.x+=dig*(3.1+4.67*sin(u))
    g.foot.y+=dig*(2.53+2.5*cos(u))
    g.angle+=26*dig
    p.legs[i+2].angle+=43*down
  }
  tail(p,down,i=>39+4*i,i=>12+3*i)
}

// Compression and a hind-foot push precede the ballistic flight. The
// front paws absorb the impact while the hind legs are still tucked.
function jump(p,t,action,w){
  const small=action==='surprise'||action==='ambush'
  const flight=small?.28:.4
  const start=2.55-flight/2
  const u=clamp((t-start)/flight)
  const air=sin(PI*u)
  const height=490*flight**2*u*(1-u)
  const low=hold(t,1.06,1.78,start-.14,start)
  const land=hold(t,start+flight-.06,start+flight+.1,3.02,3.72)
  const arch=action==='surprise'?hold(t,1.87,2.34,3.47,4.25):0
  const stare=hold(t,.39,.87,3.63,4.53)
  const stalk=action==='ambush'?1:0
  const see=action==='jump'?1:0
  p.hip.add(V(-1.71*low,height-5.86*low-7.73*land,stalk*low*sin(t*19)))
  p.shoulder.add(V(3.76*air,height-10.75*low-10.28*land+3*air))
  p.mid.add(V(1.07*air,height-8.43*low-8.32*land+5.91*arch))
  p.head.add(V(4.27*air,height-12*low-11.3*land+6*air-3*arch))
  p.headYaw+=stare*(27*arch+13*stalk)
  p.headPitch+=stare*(23*see-17*arch-18*land)
  p.pupil+=.58*stare
  p.blink=Math.max(p.blink,slowBlink(t,start+flight+.09,.17))
  p.earL+=31*arch+14*air
  p.earR+=39*arch+21*air
  p.tag+=19*air-9*land
  for(const [i,g] of p.legs.entries()){
    const fore=i<2
    const s=clamp((t-start+(fore?.11:0))/(flight+(fore?.11:.13)))
    const lift=sin(PI*s)
    g.foot.add(V((fore?8.1:-5.44)*lift,height+lift*(fore?9:8.3)))
    g.angle+=41*low+38*land-24*lift
    g.toe-=29*lift
  }
  tail(p,w,i=>-12-4*i+61*arch+air*11,i=>8*sin(7*t-.61*i))
}

function retreat(p,action,t,id,w){
  const down=hold(t,.47,1.88,4.75,6.16)
  const bag=action==='bag', box=action==='box'
  const cuddle=action==='cuddle'
  const sprawl=action==='sprawl'
  const blanket=action==='blanket'
  const peek=hit(t,2.73,.37)+hit(t,4.21,.46)
  const rest=loaf(t,id)
  changeStance(p,rest,down)
  const nap=hold(t,1.83,2.51,4.3,5.17)
  p.headYaw+=down*(box?44:bag?9:24)
  p.headPitch+=down*(box?13:bag?-17:3)
  p.roll+=down*(cuddle?18:box?13*sin(3*t):4)
  if(sprawl){
    const slide=hold(t,1.53,2.58,4.14,5.04)
    for(let i=0;i<2;i++){
      const paw=p.legs[i]
      paw.foot.x+=(i?10:15)*slide
      paw.foot.y+=sin(PI*slide)
      paw.knee.x+=(i?10:14)*slide
      paw.yaw+=19*slide
    }
    p.head.y-=6.7*nap
    p.head.x+=1.45*nap
  }
  if(bag||box){
    // Lead the plume over the back rim before the haunches settle, then
    // drape its tip down the outside. Keep both front paws in the box.
    const drape=hold(t,.27,1.11,5.4,6.32)
    tail(p,drape,i=>[77,38,-22,-52,-57,-23][i],
      i=>4+i*5+8*sin(3.17*t-.44*i))
    for(let i=0;i<2;i++)p.legs[i].foot.x-=down*3.12
    p.head.y+=down*(bag?-4+7*peek:3*peek)
    p.earL+=23*peek
    p.pupil+=.54*down
    p.head.x-=down*(box?4:6)
    if(bag)p.head.y+=down*6.7
    p.headYaw+=down*14*sin(3*t)
  }else{
    p.blink=Math.max(p.blink,nap*(sprawl||blanket?1:.78))
    p.head.y-=(blanket?4:0)*nap
    p.head.z+=cuddle?4.3*nap:0
    p.head.x+=cuddle?nap*2.14*sin(4*t):0
    p.shoulder.z+=cuddle?2.4*nap:0
    p.earR+=17*hit(t,3.87,.14)
  }
  p.tail.at(-1).y+=w*1.6*peek
}

function watchDesk(p,action,t,id,w){
  const beg=action==='beg',peer=action==='lookdown'
  const mirror=action==='mirror',focus=action==='focus'
  const lift=hold(t,1.88,2.46,3.7,4.63)
  if(!peer&&!mirror)changeStance(p,sit(t,id),w)
  p.headYaw+=w*(focus?53:beg?49:peer?19:mirror?0:45+27*cos(t*1.11))
  p.headPitch+=w*(peer?-49:beg?18:focus?7:mirror?-2:13)
  p.head.x+=w*(peer?2.73:mirror?2:0)
  p.head.y-=w*(peer?12:mirror?4:0)
  p.shoulder.y-=w*(peer?4.17:mirror?3:0)
  p.mid.y-=w*(peer?2:mirror?1.62:0)
  p.roll+=w*(beg?13:mirror?18*sin(3*t):6)
  p.earL+=31*hit(t,1.45,.2)
  p.blink=Math.max(p.blink,slowBlink(t,4.58,1.22))
  if(beg||mirror){
    p.shoulder.z-=1.23*lift
    reach(p,0,beg?V(19,19+3*sin(8*t),5):V(28.5,12,4),lift)
  }
}

function shake(p,action,t,w){
  const splash=action==='pool'
  const spin=hold(t,splash?3.93:1.11,splash?4.36:1.46,4.86,5.39)
  const wave=22*t
  p.roll+=33*spin*sin(wave)
  p.headYaw+=18*spin*cos(wave)
  p.head.z+=2.12*spin*sin(wave)
  p.shoulder.z+=2.17*spin*sin(wave-.77)
  p.hip.z+=1.12*spin*sin(wave-2.9)
  p.mid.z+=1.48*spin*sin(wave-1.68)
  p.blink=Math.max(p.blink,.94*spin)
  p.earL+=spin*(13+17*cos(wave-.93))
  p.earR+=spin*(13-17*cos(wave-1.3))
  p.tag+=spin*19*cos(wave-1.1)
  if(splash){
    const dip=hold(t,.74,1.33,3.36,3.92)
    p.head.y-=10*dip
    p.shoulder.y-=6*dip
    p.mid.y-=3*dip
    p.headPitch-=34*dip
    reach(p,0,V(23,6+4*cos(11*t),6),dip)
  }
  tail(p,w,i=>12+4*i,i=>spin*18*sin(wave-.47*i-3.2))
}

export function catActivity(action,t,id,target){
  const p=stand(t)
  const w=hold(t,.17,1.18,5.16,6.36)
  p.blink=slowBlink(t,.31,.36)
  let root=frame(0,0,12)
  if(action==='tailspin'||action==='windowwalk'){
    const spin=action==='tailspin'
    const route=c=>frame(0,0,12+(spin?360*smooth(0,11,c):0))
    const phase=(t-.7)*(spin?2.27:1.58)
    root=catStride(p,route,phase,{scale:catScale(id),amplitude:w,trot:spin,id})
    if(spin){
      p.headYaw+=66*w
      p.headPitch-=14*w
      p.pupil+=.53*w
      tail(p,w,i=>-16+4*i,i=>58+21*i+13*sin(9*t-.57*i))
    }else{
      // Clear the sill, unfold the paws, then take the first step.
      if(t<1.25)jump(p,1.32+1.83*t,'jump',smooth(0,.46,t)*smooth(1.25,.94,t))
      p.headPitch-=w*(21+12*sin(2*t))
      p.headYaw+=w*29*cos(1.3*t)
      p.head.y-=3.72*w
      for(const [i,g] of p.legs.entries()){
        const lift=w*smooth(.9,1.34,t)*Math.max(0,sin(tau*(phase+[0,.5,.75,.25][i])))
        g.foot.add(V(2.4*lift,3.5*lift))
        g.toe-=31*lift
      }
    }
  }else if(['ball','paper','laser','push'].includes(action))groundGame(p,action,t,id,w,target)
  else if(['moth','hunt','feather','party','birdwatch'].includes(action))skyGame(p,action,t,id,w,target)
  else if(['eat','catnip','drink','faucet'].includes(action))refresh(p,action,t,id,w)
  else if(['jump','surprise','obstacle','ambush'].includes(action))jump(p,t,action,w)
  else if(['box','bag','cuddle','sprawl','blanket'].includes(action))retreat(p,action,t,id,w)
  else if(action==='scratchpost')scratch(p,t,w)
  else if(action==='potty')potty(p,t)
  else if(action==='shake'||action==='pool')shake(p,action,t,w)
  else watchDesk(p,action,t,id,w)
  return {pose:fitCat(p,id),root}
}
