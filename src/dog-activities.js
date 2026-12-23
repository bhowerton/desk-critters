import { V, angles, clamp, mix, peak, smooth, tau } from './math.js'
import { restPose } from './body.js'
import { frame, blinkAt, settle, stride } from './gait.js'
import { leashGrip, wag } from './moments.js'
import { airScent } from './field.js'
import roster from '../desktop/roster.cjs'

const {sin,cos,PI}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
const pulse=(t,c,w)=>peak((t-c)/w)
const flutter=t=>V(68+13*cos(t*3.4),71+19*sin(2.4*t)+6*sin(8*t),16*sin(2.81*t))
const trail=t=>V(43+5*sin(t*3),1,16*sin(t*2.92))

function wildlifeTarget(action,t){
  if(action==='quailFamily')return V(64+19*smooth(3.08,5.55,t),0,1)
  const jump=smooth(4.11,5.34,t)
  const arc=sin(PI*jump)
  return V(72-13*smooth(.25,1.24,t)+19*smooth(3.94,5.14,t),arc*17,1-11*arc)
}

function encounter(p,t,action){
  const birds=action==='quailFamily'
  const target=wildlifeTarget(action,t)
  const notice=hold(t,.17,.68,5.68,6.45)
  const lean=hold(t,.51,1.38,3.53,4.37)
  const wait=hold(t,.87,1.42,4.61,5.42)
  const check=hold(t,5.29,5.77,6.03,6.57)
  const leap=target.y/17
  // Transfer the weight before folding the wrist. Follow the last chick
  // or rock back as the squirrel springs up, keeping the other feet still.
  const paw=p.legs[0]
  p.shoulder.add(V(3.6*lean-3*leap,-5*lean,-2.9*wait))
  p.hip.x+=1.71*lean-1.8*leap
  p.front.multiply(angles(0,-7*lean,4*wait))
  paw.foot.lerp(V(31,17,7),wait)
  paw.angle-=57*wait
  paw.toe-=67*wait
  p.neckLift-=45*notice+12*lean-19*leap
  p.headPitch-=notice*(birds?41:31)-14*leap
  p.neckYaw+=notice*target.z*.82+21*check
  p.headYaw+=notice*target.z*1.14+57*check
  p.lookY-=notice*.17-.15*leap
  p.earSwing=12*leap-10*check
  p.roll+=birds?8*wait*sin(3*t):13*peak((t-3.63)/.21)
  p.tail+=39*notice
  p.wag+=3*notice*sin(t*11)+27*check*sin(t*9)
  p.brow+=.69*notice
  p.open=.55*check
}

// The legs bend under the chest before the nose reaches the ground.
function lower(p,w){
  p.hip.y-=3*w
  p.shoulder.y-=11.5*w
  p.shoulder.x+=2.3*w
  p.front.multiply(angles(0,-15*w))
  p.back.multiply(angles(0,-7*w))
  p.arc.y+=2*w
  p.neckLift-=107*w
  p.headPitch-=59*w
  p.earL+=12*w
  p.earR+=14*w
  p.lookY-=.11*w
}

// Forepaws leave first, tuck, then reach to absorb the landing before the
// rear feet. A low bounce only lifts the front pair.
function spring(p,t,high){
  const load=pulse(t,-.49,.145)
  const land=pulse(t,.46,.12)
  const up=hold(t,-.48,-.075,.045,.41)
  const rear=hold(t,-.32,.03,.13,.53)
  p.shoulder.y+=(high?21:11)*up-10*load-8*land
  p.hip.y+=(high?18:1.2)*rear-7*load-5*pulse(t,.56,.117)
  p.front.multiply(angles(0,20*up-19*rear-6*load-7*land))
  p.back.multiply(angles(0,16*up-15*rear))
  p.arc.y+=3*(load+land)
  p.earSwing=13*(up-rear)+9*land
  for(const [i,g] of p.legs.entries()){
    const fore=i<2
    const k=t+.036*(i%2)
    const lift=fore?hold(k,-.46,-.12,.05,.36):high?hold(k,-.3,.06,.15,.5):0
    g.foot.y+=lift*(high?29:22)
    g.foot.x+=lift*mix(fore?-5:-11,fore?13:6,smooth(-.2,.28,k))
    g.angle-=lift*(fore?42:12)
    g.toe-=lift*(fore?59:29)
  }
}

function retrieve(p,t,action){
  const ready=hold(t,.13,.5,1,1.53)
  const grip=hold(t,1.58,1.73,5.5,5.77)
  const offer=hold(t,3.34,4.18,5.5,6.36)
  const treat=action==='catch'
  const snap=pulse(t,1.55,.137)
  spring(p,t-1.65,action==='frisbee')
  p.headPitch+=19*ready+24*snap-12*offer
  p.neckLift+=10*ready+12*snap-21*offer
  p.open=.83*snap+(treat?.12:.55)*grip+.58*pulse(t,5.59,.115)
  if(treat){
    p.open+=.19*hold(t,1.8,2.2,3.2,3.58)*(1+sin(16*t))
    p.headPitch+=11*pulse(t,3.6,.18)
  }
  p.headYaw+=36*offer
  p.neckYaw+=16*offer
  p.roll-=12*offer
  p.brow+=.78*ready+.6*offer
  p.lookY+=.19*ready
  wag(p,t,.66*offer+.36*ready)
}

function carry(p,t,action){
  const down=hold(t,.26,1.25,1.55,2.37)+hold(t,4.72,5.41,5.67,6.48)
  const grip=hold(t,1.24,1.52,5.48,5.84)
  const chew=action==='chew'
  const bed=action==='toybed'
  const shred=action==='destroy'
  const proud=hold(t,2.16,2.73,5.2,6.2)*(1-down)
  const shake=shred?hold(t,2.26,2.52,3.23,3.58)+hold(t,3.78,4.14,4.55,4.86):0
  const bite=chew?proud*(.5+.5*sin(11*t)):0
  // Stop lowering the muzzle as soon as the dangling edge of the toy
  // touches the floor, before releasing the grip.
  lower(p,down*(chew?1:action==='sock'?.75:.84))
  p.neckLift+=(chew?-38:bed?-17:8)*proud+4*bite
  p.headPitch+=(chew?-29:bed?-13:5)*proud-4*bite
  p.headYaw+=proud*15+shake*30*sin(21*t)
  p.neckYaw+=proud*7+shake*17*sin(21*t-.4)
  p.roll+=shake*14*sin(21*t+.31)-7*bite
  p.earSwing=shake*16*sin(21*t-1.4)
  p.open=.46*grip+.51*pulse(t,1.21,.14)+.42*pulse(t,5.64,.13)-.27*bite
  if(!chew&&!shred){
    for(const [i,g] of p.legs.entries()){
      const hop=proud*Math.max(0,sin(9*t+(i===1||i===2?PI:0)))
      g.foot.y+=hop*(bed?4:9)
      g.foot.x+=hop*5
      g.toe-=hop*26
    }
  }
  wag(p,t,(chew?.15:.54)*proud)
}

function tug(p,t){
  const grip=hold(t,.47,.94,5.42,5.94)
  const pull=hold(t,1.05,1.61,5.17,5.72)
  const yank=pull*(.71+.29*cos(7.8*t))
  const recoil=pulse(t,5.65,.19)
  p.hip.x-=6*yank
  p.hip.y-=8*yank
  p.shoulder.x-=9*yank
  p.shoulder.y-=13*pull
  p.front.multiply(angles(0,-15*pull))
  p.neckLift-=42*grip-17*recoil
  p.headPitch-=12*grip
  p.headYaw+=pull*16*sin(5*t)
  p.roll+=13*pull*sin(6*t)
  p.earSwing=12*pull*cos(6*t)
  p.open=.44*grip+.5*pulse(t,.77,.14)+.56*recoil
  p.tail+=34*pull
  p.wag+=18*pull*sin(8*t)
}

function paws(p,t,dig){
  const down=hold(t,.4,1.15,4.87,5.85)
  const active=hold(t,1.04,1.46,4.56,5.04)
  const beat=t*(dig?14:8)
  p.shoulder.y-=down*(dig?15:7)
  p.shoulder.z-=2.76*active*sin(beat)
  p.front.multiply(angles(0,-16*down,active*5*sin(beat)))
  p.hip.y-=2*down
  p.neckLift-=down*(dig?76:35)
  p.headPitch-=down*(dig?41:21)+3*active*cos(beat)
  p.open=down*(dig?.16:.68)
  p.earSwing=10*active*cos(beat)
  for(let i=0;i<2;i++){
    const phase=beat+PI*i
    const g=p.legs[i]
    const air=active*(.5+.5*sin(phase))
    g.foot.x+=active*(5-(dig?14:7)*cos(phase))
    g.foot.y+=air*(dig?10:16)
    g.toe-=47*air
    g.angle+=19*down-36*air
  }
  wag(p,t,.53*down)
}

function potty(p,t){
  const find=hold(t,.08,.62,1.2,1.91)
  const squat=hold(t,1.61,2.39,3.68,4.37)
  lower(p,.93*find)
  p.headYaw+=find*23*sin(5*t)+48*squat
  p.neckYaw+=16*squat
  p.hip.y-=21*squat
  p.hip.x+=7*squat
  p.shoulder.y-=5*squat
  p.arc.y+=6*squat
  p.back.multiply(angles(0,31*squat))
  p.front.multiply(angles(0,9*squat))
  p.tail+=64*squat
  for(let i=2;i<4;i++){
    const g=p.legs[i]
    const step=hold(t,1.48+.21*(i-2),1.99+.21*(i-2),3.91+.23*(i-2),4.42+.23*(i-2))
    const kick=pulse(t,4.68+.41*(i-2),.124)+pulse(t,5.53+.41*(i-2),.132)
    g.foot.x+=23*step-16*kick
    g.foot.y+=4*sin(step*PI)+12*kick
    g.angle+=38*step-33*kick
    g.toe-=38*kick
  }
  wag(p,t,.52*hold(t,4.63,5.38,6.05,6.58))
}

function rest(p,t,action){
  const down=hold(t,.37,1.58,5.04,6.28)
  const soft=hold(t,1.62,2.77,4.67,5.25)
  if(action==='blanket'){
    p.hip.y-=27*down
    p.shoulder.y-=24*down
    p.neckLift-=61*soft
    p.headPitch-=15*soft
    p.blink=Math.max(p.blink,soft)
    for(const [i,g] of p.legs.entries()){
      const fore=i<2
      const step=hold(t,.56+.15*i,1.45+.15*i,4.96+.15*i,5.66+.15*i)
      g.foot.x+=(fore?20:23)*step
      g.foot.y+=3*sin(step*PI)
      g.foot.z+=(i%2?-1:1)*step*(fore?1:5)
      g.angle+=72*step
    }
    return
  }
  settle(p,Math.min(t-.62,5.97-t))
  if(action==='itch'){
    const kick=hold(t,1.63,2.33,4.12,4.83)
    const scratch=kick*cos(23*t)
    p.shoulder.x-=3*kick
    p.shoulder.y-=3*kick
    p.shoulder.z-=2*kick
    p.headYaw+=56*kick
    p.neckYaw+=52*kick
    p.roll-=30*kick+3*scratch
    p.neckLift-=78*kick
    p.earR+=18*scratch
    p.blink=Math.max(p.blink,.9*kick)
    const g=p.legs[2]
    // Open the thigh outwards and fold the hock beneath the raised paw.
    // The knee travels outside the ribcage all the way up to the ear.
    const delta=V(19+scratch,35+3*scratch,14+3*(1-kick)).sub(g.foot).multiplyScalar(kick)
    g.foot.add(delta)
    g.angle+=43*kick
    g.spread+=3*kick
    g.toe+=52*kick
    if(g.markers){
      g.markers.wrist.add(delta)
      g.markers.weight*=1-kick
    }
  }else{
    const beg=action==='beg'
    p.headYaw+=(beg?52:29)*down
    p.neckYaw+=17*down
    p.roll+=soft*(beg?14:5)
    p.blink=Math.max(p.blink,.46*pulse(t,3.33,.36))
    if(beg){
      const lift=hold(t,1.75,2.26,4.33,4.91)
      p.shoulder.z-=3*lift
      p.lookY+=.14*lift
      p.brow+=.84*lift
      const g=p.legs[0]
      const delta=V(13,22+4*sin(8*t),11).multiplyScalar(lift)
      g.foot.add(delta)
      g.angle-=54*lift
      g.toe-=59*lift
      if(g.markers){
        g.markers.wrist.add(delta)
        g.markers.weight*=1-lift
      }
    }
  }
}

function explore(p,t,action,id){
  const spin=action==='tailspin'
  const route=cycles=>{
    const k=cycles/2.34
    if(spin)return frame(0,0,12+720*smooth(.55,5.79,k))
    return frame(24*(smooth(.32,2.16,k)-smooth(3.49,5.51,k)),0,12+156*hold(k,2.14,3.49,5.34,6.29))
  }
  const motion=hold(t,.13,.75,5.74,6.4)
  const root=stride(p,route,t*2.34,{id,trot:true,amplitude:motion,scale:roster.dogScale(id)})
  if(spin){
    p.headYaw+=86*motion
    p.neckYaw+=44*motion
    p.front.multiply(angles(25*motion))
    p.back.multiply(angles(-18*motion))
    p.neckLift-=27*motion
    p.arc.z-=motion*6
    p.wag-=42*motion
    p.open=.74*motion
  }else{
    const low=action==='herd'?1:.25
    p.headYaw+=motion*(27*sin(4*t)+23*sin(1.11*t))
    p.neckYaw+=motion*16*sin(4*t-.39)
    p.shoulder.y-=low*7*motion
    p.neckLift-=low*26*motion
    p.brow=.7*motion
    p.earR+=12*pulse(t,2.13,.17)
  }
  return root
}

function gesture(p,t,action){
  const w=hold(t,.43,1.47,4.92,6.07)
  const up=pulse(t,2.35,.44)+pulse(t,4.21,.42)
  switch(action){
    case 'shake': {
      const shake=hold(t,.68,1.31,3.41,4.71)
      const beat=26*t+1.8*sin(4*t)
      p.roll+=32*shake*sin(beat)
      p.headYaw+=21*shake*cos(beat)
      p.earSwing=-27*shake*sin(beat-.71)
      p.front.multiply(angles(0,0,13*shake*sin(beat-1.41)))
      p.back.multiply(angles(0,0,9*shake*sin(beat-2.43)))
      p.blink=Math.max(p.blink,shake)
      p.wag=21*shake*sin(beat-3.18)
      break
    }
    case 'sneeze': {
      const sneeze=pulse(t,2.53,.102)+.78*pulse(t,3.48,.116)
      p.neckLift+=10*up-53*sneeze
      p.headPitch+=13*up-35*sneeze
      p.shoulder.y-=9*sneeze
      p.open=.77*sneeze
      p.earL+=22*sneeze
      p.earR+=26*sneeze
      p.blink=Math.max(p.blink,clamp(1.6*sneeze))
      break
    }
    case 'howl':
      p.neckLift+=25*w
      p.headPitch+=w*(58+4*sin(6*t))
      p.open=w*(.63+.24*up)
      p.breath+=w*sin(t*2.1)
      p.blink=Math.max(p.blink,.94*w)
      break
    case 'lookdown':
      p.shoulder.x+=4*w
      p.neckLift-=66*w
      p.headPitch-=55*w
      p.headYaw+=w*13*sin(3*t)
      p.lookY-=.21*w
      break
    case 'track':
      lower(p,w*.89)
      p.headYaw+=w*27*sin(2.92*t)
      p.neckYaw+=w*18*sin(2.92*t-.24)
      airScent(p,t,hold(t,.08,.21,.35,1.19)+hold(t,5.31,6.01,6.1,6.56))
      break
    case 'butterfly':
    case 'party': {
      const target=action==='party'?V(56,92,4):flutter(t)
      p.headYaw+=w*target.z*1.72
      p.neckYaw+=w*target.z*.66
      p.headPitch+=w*(target.y-63)
      p.neckLift+=w*(target.y-63)*.4
      p.roll+=w*10*sin(3*t)
      p.open=.42*w
      wag(p,t,.53*w)
      if(action==='butterfly')spring(p,t-3.42,false)
      break
    }
    case 'surprise':
      p.headYaw+=w*(11+47*sin(1.83*t))
      p.neckYaw+=w*27*sin(1.83*t-.27)
      p.earR+=16*up
      p.brow=.93*w
      p.roll+=up*13
      p.shoulder.x-=3*w
      break
  }
}

export function dogActivity(action,t,id='stella'){
  const p=restPose()
  let root=frame(0,0,12)
  p.breath=sin(1.75*t)
  p.pant=sin(14*t)
  p.blink=blinkAt(t,.35,2.92,5.97)
  switch(action){
    case 'squirrel': case 'quailFamily': encounter(p,t,action);break
    case 'catch': case 'frisbee': case 'fetch': retrieve(p,t,action);break
    case 'tug': case 'cursortug': tug(p,t);break
    case 'sock': case 'stick': case 'toybed': case 'chew': case 'destroy': carry(p,t,action);break
    case 'dig': case 'pool': paws(p,t,action==='dig');break
    case 'eat': case 'drink': {
      const down=hold(t,.31,1.41,4.88,5.87)
      const bite=.5+.5*sin(t*(action==='eat'?8:17))
      lower(p,down*(.93+.038*bite))
      p.open=down*(.12+.35*bite)
      p.pant=2*bite-1
      p.headPitch+=5*pulse(t,5.76,.18)
      break
    }
    case 'obstacle': spring(p,t-3.3,true);break
    case 'potty': potty(p,t);break
    case 'blanket': case 'beg': case 'itch': case 'focus':rest(p,t,action);break
    case 'patrol': case 'herd': case 'tailspin':root=explore(p,t,action,id);break
    default:gesture(p,t,action)
  }
  return {pose:p,root}
}

// Keep target positions in the dog's local, unscaled rig. Sample the same
// muzzle at each end of the throw, even if the frame lands between ticks.
export function dogTarget(action,t,id,pose){
  const mouth=k=>leashGrip(k===t&&pose?pose:dogActivity(action,k,id).pose)
  switch(action){
    case 'squirrel': case 'quailFamily': return wildlifeTarget(action,t)
    case 'dig': return V(31,0)
    case 'eat': case 'drink': return V(39,0)
    case 'potty': return V(-35,0)
    case 'track': return trail(t)
    case 'butterfly': return flutter(t)
    case 'obstacle': return V(76-152*smooth(2.49,4.11,t))
    case 'catch': case 'fetch': case 'frisbee': {
      if(t<1.65){
        const u=clamp((t-.55)/1.1)
        const v=V(81,6).lerp(mouth(1.65),u)
        v.y+=44*sin(PI*u)
        return v
      }
      if(t>5.55){
        const v=mouth(5.55)
        const drop=clamp((t-5.55)/.55)
        v.y=mix(v.y,action==='frisbee'?1.2:5,drop*drop)
        v.x+=14*drop
        return v
      }
      return mouth(t)
    }
    case 'tug': case 'cursortug': return mouth(clamp(t,.85,5.55))
    default:return mouth(clamp(t,1.35,5.54))
  }
}
