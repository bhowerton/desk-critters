import { V, angles, rotated, mix, peak, smooth, tau, clamp, rad } from '../math.js'
import { feet } from '../legs.js'
import { stand, sit, anchor, blendCat, blendTail, wrapTail, slowBlink, lookUp, balanceTail } from './pose.js'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)

export function loaf(t,id){
  const clio=id==='clio'
  const p=stand(t)
  p.hip.set(-11.65,8.24,0)
  p.mid.set(-.53,8.3,0)
  p.shoulder.set(10.64,8.53,0)
  p.head.set(19.48,16.47,0)
  p.headPitch=-6
  p.tail=[V(-21.45,6.53,2.9),V(-18.71,2.53,9.3),V(-12.37,2.28,12.17),
    V(-5.32,2.22,11.64),V(1.63,2.09,10.86),V(8.45,2.07,9.8+sin(2*t))]
  const hindKnee=clio?6.9:8.15
  for(const [i,g] of p.legs.entries()){
    const {front,s}=feet[i]
    g.foot.set(front?14.9:-2.41,1.49,s*(front?3.02:6.7))
    g.yaw=s*(front?-19:6)
    g.angle=front?77:85
    g.knee.set(front?4.04:-2.93,front?3.04:7.49,s*(front?5.82:hindKnee))
    g.fold=1
    if(front&&clio){
      g.foot.set(12.52,1.56,2.66*s)
      g.turn=-9*s
    }
  }
  return p
}

// She turns her nose back into the inside of the crescent. The outside
// foreleg comes around last and rests across the bridge of her nose.
export function curled(t){
  const p=loaf(t)
  const breath=sin(t*1.82)
  const flick=peak((t%14.8-10.51)/.136)+.66*peak((t%14.8-10.79)/.14)
  p.hip.set(-9.53,8.13,4.08)
  p.curl=1
  p.mid.set(-.79,8.47+.36*breath,-5.67)
  p.shoulder.set(10.17,7.99,-2.23)
  p.head.set(10.64,7.21+.1*breath,8.67)
  p.breath=breath
  p.headYaw=131
  p.headPitch=-22
  p.roll=-19
  p.earL=16+22*flick
  p.earR=19
  p.blink=1
  p.tail=[V(-16.92,6.31,9.6),V(-14.12,2.52,12.8),V(-9.12,2.23,14.49),
    V(-3.84,2.18,16.05),V(2.61,2.13,16.06),V(8.69,2.32+1.1*flick,15.18+1.34*flick)]
  const paw=(i,x,y,z,yaw,knee)=>{
    const g=p.legs[i]
    g.foot.set(x,y,z)
    g.yaw=yaw
    g.knee.copy(knee)
  }
  paw(0,3.43,2.23,9.86,158,V(4.61,3.28,1))
  paw(1,8.28,7.81,15.92,164,V(17.8,5.51,6.24))
  p.legs[1].roll=-19
  // As she rolls onto one side the upper leg folds across the lower
  // one. Let both haunches tuck in against the curved spine.
  p.legs[2].shift.set(-4.22,.37,.83)
  p.legs[3].shift.set(2.44,-.94,1.66)
  paw(2,2.42,2.02,11.91,16,V(-1.47,8.15,10.25))
  paw(3,-1.88,2.34,12.01,23,V(-7.91,6.04,10.12))
  return p
}

function settleLoaf(t,id){
  const down=smooth(.29,2.03,t)
  const folded=loaf(t,id)
  const p=blendCat(stand(t),folded,down,wrapTail)
  p.headYaw=22*down
  p.blink=.48*slowBlink(t,1.95,.94)
  for(const [i,g] of p.legs.entries()){
    const start=[.38,.99,1.29,.56][i]
    const u=smooth(start,start+(i<2?.51:.67),t)
    g.foot=anchor(feet[i]).lerp(folded.legs[i].foot,u)
    g.foot.y+=1.72*sin(u*PI)
  }
  return p
}

// A sound catches Clio's ear first. Her eyes follow it across the
// window, then her chin comes down and only the tail tip keeps moving.
export function watch(t){
  const p=settleLoaf(t,'clio')
  const down=smooth(.38,2.21,t)
  const alert=hold(t,2.42,3.13,5.15,6.49)
  const track=hold(t,3.7,4.88,5.61,6.91)
  const tip=peak((t-3.29)/.24)+.67*peak((t-3.68)/.28)+.52*peak((t-7.17)/.34)
  p.breath=sin(t*1.93)
  p.head.add(V(-.86*alert,1.69*alert+.24*p.breath,.74*track))
  p.headYaw=down*39-24*alert+43*track
  p.headPitch=-7*down+21*alert+2*track+.72*p.breath
  p.roll=-9*alert+15*track
  p.lookX=-.17*peak((t-2.48)/.29)+.17*peak((t-3.84)/.48)
  p.lookY=.12*peak((t-2.55)/.39)
  p.pupil=.34+.32*alert
  p.earL=11*down+29*peak((t-2.27)/.17)-8*alert
  p.earR=14*down+24*peak((t-4.16)/.19)+13*peak((t-7.93)/.14)
  p.blink=Math.max(p.blink,.58*slowBlink(t,1.77,.69),slowBlink(t,6.79,1.59),.33*smooth(7.67,8.62,t))
  p.tail.at(-1).add(V(-1.5*tip,1.66*tip,2.62*tip))
  return p
}

// Blue Boy shifts onto his left forearm, slides his right paw out in
// front and lets the tip of the tail settle a beat after his chest.
export function lounge(t){
  const p=settleLoaf(t,'blueboy')
  const down=smooth(.53,2.24,t)
  const reach=hold(t,1.41,2.98,8.72,10.16)
  const flex=peak((t-2.61)/.29)+.68*peak((t-8.04)/.43)
  const tip=peak((t-3.25)/.58)+.4*peak((t-7.16)/.92)
  const tilt=hold(t,3.64,4.58,5.41,6.74)
  const breathe=sin(1.65*t)
  const paw=p.legs[0]
  p.breath=breathe
  p.shoulder.add(V(1.11*reach,-.36*reach,-1.42*reach))
  p.mid.z-=.96*reach
  paw.foot.add(V(16.67*reach,1.14*sin(PI*reach),3.53*reach))
  paw.knee.add(V(14.78*reach,-.67*reach,-.5*reach))
  paw.yaw+=26*reach
  paw.turn+=11*reach
  paw.toe-=8*flex
  p.head.add(V(-1.31*down,.18*breathe+2.76*down+1.54*tilt,-.9*reach))
  p.headYaw=down*37+13*tilt+7*peak((t-7.51)/.91)
  p.headPitch=down*(1.2+9*tilt-7*peak((t-7.35)/.97))+.97*breathe
  p.roll=down*(-3+23*tilt)
  p.lookX=-.14*peak((t-3.71)/.33)
  p.earL=8*down+24*peak((t-3.51)/.18)
  p.earR=9*down+17*peak((t-6.84)/.23)
  p.pupil=.3+.34*tilt
  p.blink=Math.max(p.blink,slowBlink(t,6.42,1.45),.45*slowBlink(t,8.9,.85))
  p.tail.at(-2).z+=2.04*down
  p.tail.at(-1).add(V(-2*tip,2.24*tip,4.28*down+1.62*tip))
  return p
}

export function nap(t,id){
  const p=settleLoaf(t,id)
  // Blue Boy stretches one foreleg past his nose and sleeps lengthwise.
  // Clio disappears into her tucked paws with one ear left listening.
  if(id==='blueboy'||id==='clio'){
    const large=id==='blueboy'
    const reach=large?smooth(1.86,3.67,t):0
    const down=smooth(2.48,4.41,t)
    const dream=peak(((t%14.13)-8.06)/.18)+.52*peak(((t%14.13)-8.46)/.12)
    const paw=p.legs[0]
    paw.foot.add(V(15.6*reach,1.46*sin(PI*reach),3.7*reach))
    paw.knee.x+=14*reach
    paw.yaw+=27*reach
    paw.toe-=12*reach*dream
    p.shoulder.z-=reach
    p.head.add(V(large?2*down:-.82*down,-7.45*down+.21*down*p.breath,-2.1*reach))
    p.headYaw+=down*(large?-17:21)
    p.headPitch-=down*(large?9:18)
    p.roll-=down*(large?11:5)
    p.earR+=13*down+23*dream
    p.earL+=9*down
    p.blink=Math.max(p.blink,smooth(2.53,3.87,t))
    p.tail.at(-1).y+=1.61*dream
    return p
  }
  const turn=smooth(2.44,4.77,t)
  const bed=curled(t)
  const paw=bed.legs[1]
  const tuck=smooth(4.13,5.64,t)
  paw.foot.lerp(V(15.3,1.84,10.12),1-tuck)
  paw.foot.y+=3.52*sin(PI*tuck)
  paw.foot.z+=3.24*sin(PI*tuck)
  paw.yaw=mix(111,164,tuck)
  bed.headPitch-=6.2*peak((t-5.41)/.35)
  blendCat(p,bed,turn)
  p.head.y+=2.31*sin(PI*turn)
  p.head.z+=2.46*sin(PI*turn)
  p.blink=Math.max(p.blink,smooth(3.1,4.52,t))
  return p
}

export function knead(t,id){
  const p=stand(t)
  const w=smooth(.19,1.36,t)
  const press=hold(t,1.08,1.73,5.65,6.2)
  const phase=(t-1.36)*tau/1.18
  const rock=sin(phase)*press
  p.hip.y-=6.18*w
  p.mid.y-=5.16*w
  p.shoulder.add(V(-1.42*w,-7.45*w+.6*press*cos(phase*2),-1.02*rock))
  p.head.add(V(-.63*w,-9.22*w+.44*press*cos(phase*2-.46),-1.42*rock))
  p.headPitch=-21*w-3.21*rock
  p.headYaw=12+7*rock
  p.roll=7*rock
  p.blink=Math.max(slowBlink(t,2.6,1.65),.56*press,slowBlink(t,5.09,1.4))
  p.earL=10*w+14*peak((t-2.08)/.15)
  p.earR=14*w
  p.tail=blendTail(p.tail,[V(-24.37,22,0),V(-30.45,20.72,2.3),V(-35.91,16.51,4),
    V(-38.26,10.26,6),V(-38,4.28,8.7),V(-33.57+2.1*rock,2.51,13.4)],w)
  for(const [i,g] of p.legs.entries()){
    const {front,s}=feet[i]
    const lift=Math.max(0,s*sin(phase))**1.46*press
    if(front){
      g.foot.x+=5.2*w+2.35*press*s*cos(phase)
      g.foot.z+=s*1.11*w
      g.foot.y+=4.78*lift
      g.angle=24*w-31*lift
      g.toe=-36*lift
      g.shift.y+=1.72*lift
    }else{
      g.foot.x+=3.14*w
      g.angle+=26*w
    }
  }
  return blendCat(p,loaf(t,id),smooth(6.01,7.48,t))
}

export function stretch(t){
  const p=stand(t)
  const reach=hold(t,.36,1.81,2.71,3.97)
  const back=hold(t,3.27,4.31,4.87,5.94)
  const arch=hold(t,5.32,6.06,6.35,7.16)
  p.hip.add(V(-1.49*reach+3.6*back,1.5*reach-3.48*back+1.32*arch))
  p.shoulder.add(V(-3.43*reach+4.28*back-1.48*arch,-13.24*reach+1.33*arch))
  p.mid.add(V(-2*reach+4*back,-6.65*reach-2.63*back+5.49*arch))
  p.head.add(V(-.39*reach+4.38*back-4.31*arch,-21.35*reach+1.12*back-1.31*arch))
  p.headPitch=-18*reach+7.6*back-22*arch
  p.headYaw=8+13*back
  p.earL=p.earR=13*reach+5*arch
  p.blink=Math.max(slowBlink(t,2,1.58),slowBlink(t,4.6))
  p.tail.forEach((v,i)=>{
    v.x+=reach*(i+2)+4*back
    v.y+=(2.6+i*.55)*reach-back*(2+i*4)
  })
  for(const [i,g] of p.legs.entries()){
    const {front,s}=feet[i]
    const step=.24+(s===1?.55:0)
    const a=hold(t,step,step+.61,2.87+step*.84,3.38+step*.84)
    if(front){
      g.foot.x+=12.84*a+4.43*back
      g.foot.z+=s*1.44*a
      g.angle+=70*reach
      g.foot.y+=2.19*sin(PI*a)
      g.shift.x+=1.41*reach
    }else{
      const drag=hold(t,3.61+.14*s,4.49+.14*s,5.23+.265*s,5.81+.265*s)
      g.foot.x-=9.39*drag
      g.foot.y+=2.14*sin(PI*drag)
      g.angle-=49*drag
      g.toe-=11*drag
    }
  }
  return p
}

export function blink(t,id){
  const p=sit(t,id)
  const glance=hold(t,.06,.67,1.25,1.84)
  const lean=hold(t,1.94,2.67,3.33,4.21)
  p.headYaw=22-21*glance+6*lean
  p.headPitch=(id==='clio'?-5:1)+4*glance+11*lean+1.1*p.breath
  p.roll=8*glance-13*lean
  p.head.add(V(.45*lean,.24*p.breath+.57*lean,.53*lean))
  p.lookX=-.092*glance
  p.earL=19*peak((t-.47)/.21)+18*lean
  p.earR=24*peak((t-4.49)/.16)+9*lean
  p.blink=Math.max(slowBlink(t,2.65,1.68),.59*slowBlink(t,3.93,.9),slowBlink(t,5.81,.29))
  p.pupil=.41+.22*glance
  if(id==='blueboy')lookUp(p,glance)
  return p
}

export function groom(t,id){
  const p=sit(t,id)
  const maine=id==='blueboy'
  const wash=hold(t,.38,1.36,6.98,7.87)
  const cycle=(t-.94)%2.99
  const swipe=hold(cycle,1.43,2.04,2.34,2.92)*wash
  const strokes=peak((cycle-.48)/.162)+peak((cycle-1.15)/.183)
  const lick=strokes*wash
  const sweep=smooth(1.99,2.81,cycle)
  // He leans out over the longer ruff to reach the top of his larger paw.
  p.head.add(V(maine?3.94:1.85,-3.06-.66*lick,maine?2.1:1.17).multiplyScalar(wash))
  p.headPitch=1-(maine?29:37)*wash-7.6*lick+7.1*swipe
  p.headYaw=24-12*wash-15*swipe
  p.roll=-6*wash+24*swipe
  p.blink=Math.max(.38*wash,.81*lick,swipe,slowBlink(t,7.86,.38))
  p.earR=42*swipe
  p.earL=8*wash+9*lick
  p.lick=lick
  p.shoulder.z-=1.19*wash
  p.tag=4.23*lick+7*swipe
  const paw=p.legs[0]
  // Lift the paw to the tongue first. Then turn the pads inward and
  // wipe from the ear down over the cheek, following the tilted skull.
  const touch=maine?V(8.35,-9.37,1.06):V(9.04,-5.77,1.42)
  const mouth=rotated(touch,angles(12,maine?-28:-36,-6)).add(p.head)
  const cheek=rotated(V(1.48+5.32*sweep,3.41-4.76*sweep,7.13-1.64*sweep),
    angles(p.headYaw,p.headPitch,p.roll)).add(p.head)
  paw.foot.lerp(mouth.lerp(cheek,swipe),wash)
  paw.foot.x+=3.47*sin(PI*wash)+3.14*sin(PI*swipe)
  paw.foot.z+=1.71*sin(PI*swipe)
  paw.yaw=27*wash-58*swipe
  paw.angle=10+73*wash+61*swipe
  paw.toe=69*wash-12*swipe
  paw.roll=-44*wash
  paw.knee.set(7.62,13.57+5.24*swipe,6.51+swipe*1.52)
  paw.fold=wash
  return p
}

const push=2.31, liftOff=2.49, touch=2.75, stop=2.97
export const leapDistance=33

// Match vertical velocity on either side of the ballistic arc. The
// shoulders lead the spring and absorb the impact before the pelvis.
function springHeight(t,low,start,end,land,compress){
  const flight=touch-liftOff
  const v=(end-start)/flight+490*flight
  if(t<liftOff){
    const u=clamp((t-push)/(liftOff-push))
    return mix(low,start,smooth(0,1,u))-v*(liftOff-push)*u*u*(1-u)
  }
  if(t<touch){
    const dt=t-liftOff
    return start+(v-490*dt)*dt
  }
  const u=clamp((t-touch)/compress)
  return mix(end,land,smooth(0,1,u))+(v-980*flight)*compress*u*(1-u)**2
}

function leapTravel(t){
  const speed=leapDistance/((stop+touch-push-liftOff)*.5)
  if(t<liftOff)return speed*.5*Math.max(0,t-push)**2/(liftOff-push)
  if(t<touch)return speed*(t-(push+liftOff)*.5)
  return leapDistance-speed*.5*Math.max(0,stop-t)**2/(stop-touch)
}

export const passTime=6.24
export function yarnPath(t){
  const flick=smooth(2.77,3.06,t)
  const roll=1-(1-smooth(4.82,passTime,t))**2.35
  const hop=2.33*sin(PI*roll)+.68*sin(PI*flick)
  return V(62-6*smooth(.24,.98,t)+2.53*flick+22.3*roll,3.48+hop,4.32+3.67*roll)
}

export function pounce(t){
  const p=stand(t)
  const watch=hold(t,.21,.52,5.6,6.63)
  const crouch=smooth(.57,1.56,t)
  const low=crouch*smooth(liftOff,push,t)
  const air=hold(t,push,2.57,2.64,2.94)
  const land=hold(t,2.63,2.89,3.12,4.18)
  const rise=smooth(3.07,4.21,t)
  const bat=hold(t,4.04,4.59,4.94,5.55)
  const sweep=smooth(4.57,4.99,t)
  const wiggle=hold(t,1.37,1.75,2.22,2.38)*sin(18.9*t)
  const load=peak((t-2.28)/.11)
  const travel=leapTravel(t)
  const position=yarnPath(t)
  const x=position.x

  p.hip.x-=2.5*low+1.7*air-1.24*land
  p.hip.y=springHeight(t,22.34-6.1*crouch-1.44*load,24.5,25.1,11.76,.245)+10.58*rise
  p.hip.z=1.6*wiggle
  p.shoulder.x+=-1.49*low+1.61*air+1.67*bat
  p.shoulder.y=springHeight(t,21.46-10.38*crouch-.67*load,21.82,17.59,9.8,.126)+11.66*rise-4.68*bat
  p.shoulder.z=-1.55*bat-.33*wiggle
  p.mid.set(-.6-2.11*low+.75*bat,(p.hip.y+p.shoulder.y)*.5-.17-1.07*air+1.27*land,.79*wiggle-.95*bat)
  p.head.set(19.68+1.43*low+3.66*air+2.11*bat,
    p.shoulder.y+9.9-4*watch-3.58*low-2.33*land-1.78*air,1.13*watch+1.14*bat)
  p.headYaw=11-7*watch+14*land+12*bat
  const aim=Math.atan2(position.y-p.head.y,Math.max(5,x-travel-p.head.x))/rad
  p.headPitch=mix(1,aim*.69,watch)
  p.roll=11*peak((t-.57)/.31)-8*bat
  p.pupil=.34+.63*watch
  p.earL=17*peak((t-.26)/.148)+28*air+11*land
  p.earR=31*air+14*land
  p.blink=Math.max(slowBlink(t,2.83,.19),slowBlink(t,6.44,.54))
  p.tag=-8*low+24*air-16*land+12*bat
  const down=hold(t,.42,1.58,5.18,7.25)
  const high=[26,45,68,74,51,-12],trailing=[-26,-42,-44,-26,-11,5]
  balanceTail(p,i=>{
    const follow=hold(t,2.32+i*.031,2.7+i*.035,2.87+i*.035,3.28+i*.04)
    return mix(high[i],trailing[i],down)+follow*(25+1.81*i)+low*peak((i-5)/1.31)*10*sin(12*t)
  },i=>down*(i*3.3*sin(5.1*t-i*.54)+7*wiggle))
  for(const [i,g] of p.legs.entries()){
    const {front,s}=feet[i]
    // Work in floor coordinates. A planted foot stays on its print
    // until toe-off, even as the body moves over it during deceleration.
    const start=g.foot.x
    if(front){
      const near=s>0
      const phase=clamp((t-2.326-i*.022)/(touch-2.326+i*.005))
      const u=smooth(0,1,phase)
      const swing=sin(PI*phase*(.69+.31*phase))
      const print=near?50.11:51.59
      const step=near?smooth(5.01,5.54,t):smooth(3.57,3.95,t)
      const swipe=near?bat:0
      const reach=hold(t,2.39,2.69,2.87,3.86)
      g.foot.x=mix(mix(start,print,u),start+leapDistance,step)-travel+swipe*(-1.41+6.77*sweep)
      g.foot.y+=swing*(16.41+s*.29)+swipe*(9.85-7.24*sweep)+sin(PI*step)*2.83
      g.foot.z+=u*(1-step)*(near?.46:1.14)+swipe*1.25
      g.angle+=46*low+39*reach+27*land+37*swipe
      g.toe=-26*swing+11*reach*swing-16*swipe
      g.shift.x+=1.24*reach+1.35*swipe
      g.shift.z+=.62*swipe
    }else{
      const u=clamp((t-liftOff-(s>0?0:.018))/.407)
      const swing=sin(PI*u)
      g.foot.x+=leapDistance*smooth(.07,.98,u)-travel
      g.foot.y+=swing*(14.1-2*u)
      g.angle+=28*low-39*hold(t,2.31,2.51,2.59,2.79)+51*land
      g.toe=-39*swing
    }
  }
  position.x-=travel
  const ball={name:'yarn',position,spin:(62-x)/3.48,
    size:hold(t,.04,.39,6.26,6.94)}
  return {pose:p,travel,ball}
}
