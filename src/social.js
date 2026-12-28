import { V, clamp, mix, peak, smooth, rotated, rad } from './math.js'
import { restPose, headFrame } from './body.js'
import { atWorld, frame, blinkAt, stride } from './gait.js'
import { sample } from './clips.js'
import { dogZoom } from './dog-style.js'
import { catZoom } from './cat/style.js'
import { catStride } from './cat/gait.js'
import { catScale, stand, fitCat, slowBlink } from './cat/pose.js'
import { catScene } from './cat/scenes.js'
import { playPose } from './play.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'

const {sin}=Math
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
export const socialDuration=mark=>pairing.socialDurations[mark.social]

function attention(p,cat,t,look,up,tilt){
  p.breath=sin(2.42*t)
  p.shoulder.y+=.25*p.breath
  p.headYaw+=look
  p.headPitch+=up+.6*p.breath
  p.roll+=tilt
  if(cat){
    p.blink=slowBlink(t,1.52,.4)+slowBlink(t,5.73,.49)
    p.earL+=16*peak((t-1)/.18)
    p.earR+=12*peak((t-2.3)/.21)
    p.head.y+=.24*p.breath
    p.tail.at(-1).z+=2.4*sin(t*3)
  }else{
    p.neckYaw+=look*.37
    p.neckLift+=up*.54
    p.headPitch-=7
    p.tail=-14+8*p.breath
    p.wag=13*sin(8*t)
    p.blink=blinkAt(t,1.34,4.97)
  }
}

function reach(p,side,w,height=9){
  const g=p.legs[side===1?0:1]
  g.foot.add(V(12*w,height*w,-side*3*w))
  g.angle+=38*w
  g.toe-=28*w
  p.shoulder.add(V(1.68*w,-1.8*w,-side*1.38*w))
  p.head.x+=1.4*w
  p.pupil+=.42*w
}

function flinch(p,cat,w,side){
  p.shoulder.add(V(-2.7*w,2.1*w))
  p.earL+=19*w
  p.earR+=25*w
  p.headPitch+=13*w
  p.roll+=side*9*w
  if(cat){
    p.mid.y+=3.8*w
    p.head.add(V(-3.8*w,3.6*w))
    p.pupil=mix(p.pupil,.91,w)
    for(const [i,v] of p.tail.entries())v.z+=side*i*1.36*w
  }else{
    p.hip.y-=3.4*w
    p.brow+=.78*w
    p.neckLift+=11*w
  }
}

// The leader carries the only ball. Attach its center to the jaw in
// rig space, then convert it to world space for the transparent strip.
function invite(state,mark,t){
  const {id,pose:p,root}=state
  const cat=roster.isCat(id),{side,leader,accepted}=mark
  const offer=hold(t,0,.83,4.37,6.38)
  if(leader){
    const nudge=peak((t-1.31)/.23)+peak((t-2.74)/.26)
    const slump=accepted?0:hold(t,3.91,4.88,6.23,7.74)
    p.shoulder.y-=3.8*nudge+4.4*slump
    p.headPitch-=14*slump+7*nudge
    p.roll+=side*(14*peak((t-2.05)/.48)-12*slump)
    if(cat){
      reach(p,side,nudge)
      p.head.y-=7.8*nudge+5*slump
      if(mark.toys)state.extra={kind:'yarn',scale:offer,position:V(mark.x+side*catScale(id)*(24+3*nudge),5,3)}
    }else{
      p.open=.56*offer
      p.neckLift-=23*offer+14*nudge+18*slump
      p.wag+=offer*21*sin(11*t)
      p.tail-=28*slump
      p.earL+=18*slump
      p.earR+=18*slump
    }
  }
  if(!accepted&&!leader){
    p.blink=Math.max(p.blink,slowBlink(t,2.35,1.76))
    p.headYaw+=side*59*hold(t,2.8,3.91,5.88,7.6)
    p.headPitch+=10*hold(t,1.11,2.19,4.39,6.1)
  }
  if(accepted){
    const answer=hold(t,2.61,3.14,3.66,4.18)
    const hop=peak((t-(leader?5.36:4.93))/.19)+peak((t-(leader?6.36:5.93))/.19)
    if(!leader){
      p.shoulder.y-=answer*(cat?5:13)
      p.headPitch-=7*answer
      if(cat){
        p.head.y-=7*answer
        reach(p,side,answer)
      }else p.neckLift-=16*answer
    }
    p.shoulder.y+=7*hop
    if(cat)p.head.y+=7*hop
    for(const leg of p.legs.slice(0,2)){
      leg.foot.y+=10*hop
      leg.toe-=30*hop
    }
  }
  if(leader&&!cat&&mark.toys){
    const head=headFrame(p)
    const jaw=head.p.add(rotated(V(14,-6),head.q)).multiplyScalar(roster.dogScale(id))
    state.extra={kind:'ball',scale:offer,position:atWorld(root,jaw)}
  }
}

function catGame(state,mark,t){
  const {pose:p}=state
  const {leader,side,center,social}=mark
  if(social==='groomPair'){
    const lean=hold(t,.31,1.28,4.33,5.02)
    const lick=lean*(.5+.5*sin(t*10))
    const disagree=peak((t-4.63)/.16)
    p.head.add(V(1.42*lean,leader?1.6*lick:-4.65*lean,0))
    p.headPitch-=leader?13*lick:23*lean
    p.blink=Math.max(p.blink,leader?.64*lick:lean)
    p.roll+=(leader?-9:18)*side*lean
    if(leader){
      p.lick=lick
      flinch(p,true,peak((t-4.83)/.27),side)
    }else reach(p,side,disagree,14)
  }else if(social==='stealPair'){
    const paw=leader?hold(t,1.88,2.52,3.51,4.6):peak((t-1.38)/.38)+peak((t-2.92)/.23)
    p.headPitch-=31*hold(t,0,1.18,4.6,5.83)
    reach(p,side,paw,3)
    if(leader){
      const pull=smooth(2.55,3.65,t)
      p.legs[side===1?0:1].foot.x-=13*pull*paw
      state.extra={kind:'yarn',scale:hold(t,0,.41,5.62,6.48),
        position:V(center+side*(8-9*smooth(1.21,2.31,t)-18*pull),5,4)}
    }else p.roll+=side*18*peak((t-4.31)/.57)
  }else if(leader){
    const crouch=hold(t,.16,1.53,2.86,3.29),spring=peak((t-3.45)/.24)
    p.hip.z+=1.8*crouch*sin(t*14)
    p.mid.y-=4*crouch
    p.shoulder.y-=8*crouch-4*spring
    p.head.y-=11*crouch-4*spring
    reach(p,side,spring,12)
    flinch(p,true,peak((t-4.51)/.23),side)
  }else{
    p.headYaw+=side*53*hold(t,.17,1.2,3.19,3.71)
    flinch(p,true,peak((t-3.72)/.26),side)
    reach(p,side,peak((t-4.25)/.16),11)
  }
}

// Both mouths tug the same rope. Apply the same pull phase with opposite
// signs in body space and let just one of the windows draw the prop.
function tug(state,mark,t){
  const {pose:p,id}=state
  const w=hold(t,.23,1.16,5.58,6.72)
  const pull=w*(4.7*sin(t*4.53)+1.2*sin(t*10))
  const scale=roster.dogScale(id)
  // Everyone brings the rope down to a small dog's level.
  const low=[id,mark.peer].some(key=>roster.dogScale(key)<1)
  const height=low?28:43
  p.shoulder.x+=mark.side*pull/scale
  p.hip.x-=2.1*w
  p.hip.y-=5*w
  p.neckLift=mix(p.neckLift,4,w)
  p.open=.45*w
  p.headPitch=mix(p.headPitch,-4,w)
  p.shoulder.y+=w*((height+5)/scale-51)
  p.wag+=w*18*sin(t*12)
  if(mark.leader)state.extra={kind:'rope',position:V(mark.center+mark.grip+pull,height,0),scale:hold(t,.51,1.2,5.63,6.36)}
}

function rollOver(id,mark,t){
  if(id==='lady'){
    // Hold the side-lying part of Lady's roll while her friend curls up.
    const k=1.37*smooth(0,2.18,t)+7.43*smooth(5.87,12.8,t)
    const p=sample('belly',k,false,id).pose
    p.bellyRoll*=mark.side
    p.open*=1-hold(t,1,2.23,8.76,10.45)
    p.blink=Math.max(p.blink,hold(t,.82,2.35,8.53,9.41))
    p.shoulder.y+=.27*sin(2.15*t)
    return p
  }
  const cat=roster.isCat(id)
  const wake=smooth(7.63,10.02,t)
  const clock=t*(1-wake)
  const p=cat?catScene('nap',clock,{id}).pose:sample('nap',3.8+clock,false,id).pose
  const jolt=peak((t-7.94)/.15)
  const glance=hold(t,9.21,10.29,11.82,12.71)
  p.blink*=1-smooth(7.67,7.93,t)
  p.earL+=19*jolt
  p.earR+=24*jolt
  p.shoulder.y+=1.29*jolt
  p.headYaw+=mark.side*57*glance
  p.roll-=mark.side*16*glance
  p.headPitch-=22*glance
  if(cat)p.head.y+=2.13*jolt
  else p.neckLift-=21*glance
  return p
}

function followFriend(state,mark,t){
  const {id,pose:p}=state
  const clio=id==='clio',side=mark.yaw===0?1:-1
  const time=t-(clio?1.36:.48)
  const run=mark.run*(clio?.71:1)
  const duration=clio?2.74:3.82
  const route=cycle=>frame(mark.x+side*run*smooth(0,duration,cycle/1.77),0,mark.yaw)
  if(run){
    state.root=catStride(p,route,time*1.77,{amplitude:hold(time,-.2,.24,duration-.26,duration+.26),
      trot:false,scale:catScale(id),id})
  }
  // The leader glances back. Clio's ear turns to a different sound,
  // followed by her eyes, then her shoulders, abandoning the pursuit.
  const notice=hold(t,clio?3.52:4.61,clio?4.24:5.25,6.37,7.38)
  const listen=peak((t-3.42)/.16)
  attention(p,true,t,side*(clio?59:74)*notice,(clio?19:-8)*notice,side*(clio?-13:8)*notice)
  if(clio){
    p.earL+=26*listen
    p.pupil+=.36*notice
    p.shoulder.z+=1.21*side*notice
    p.head.z+=2.24*side*notice
  }
}

export function socialPose(id,mark,t){
  const {social,leader,side,delay,slot,run,x,yaw}=mark
  const cat=roster.isCat(id)
  const k=Math.max(0,t-delay)
  const p=cat?fitCat(stand(t),id):restPose()
  const state={id,pose:p,root:frame(x,0,yaw)}
  if(mark.watch){
    const look=hold(t,.12,.76,socialDuration(mark)-1.18,socialDuration(mark))
    attention(p,cat,k,side*41*look,-9*look,side*11*look*sin(k*2.5))
  }else if(social==='rollPair'){
    state.pose=rollOver(id,mark,t)
  }else if(social==='followPair'){
    followFriend(state,mark,t)
  }else if(social==='cursorPair'){
    // All windows use one pointer sample, even if the nearest pet changes
    // while they assemble. Studio can scrub a take without a mouse present.
    const target=mark.pointer??{x:mark.center+93*sin(1.74*t),y:61+29*sin(2.42*t)}
    const notice=hold(t,.05+.125*delay,.73+.125*delay,4.19,5.33)
    const dx=target.x-x
    const look=clamp(Math.atan2(39,dx)/rad-yaw,-65,65)
    const pitch=clamp(Math.atan2(target.y-(cat?34:61),Math.hypot(39,dx))/rad,-29,25)
    attention(p,cat,t+slot*.15,notice*look,notice*pitch,side*13*peak((t-2.5-.25*delay)/.65))
    p.lookX=clamp(dx*.004,-.18,.18)*notice
    p.lookY=pitch*.005*notice
    if(cat)p.pupil+=.38*notice
  }else if(social==='groupZoom'){
    const zoom=cat?catZoom:dogZoom
    const result=zoom(Math.min(6.6,k),id,run,side)
    result.root.origin.x+=x
    if(!run)result.root.yaw+=yaw-(side===1?0:180)
    return {id,...result}
  }else if(social==='sharedNap'){
    const clock=Math.max(0,Math.min(k,(16-t)*1.64))
    // Skip the walking circle. The pets are already in formation.
    state.pose=cat?catScene('nap',clock,{id}).pose:sample('nap',3.8+clock,false,id).pose
  }else if(social==='herdPair'){
    const start=leader?1.58:1.73+delay
    const phase=t-start
    if(run){
      const scale=cat?catScale(id):roster.dogScale(id)
      const route=cycle=>frame(x+side*run*smooth(0,2.73,cycle/2.3),0,yaw)
      const walk=cat?catStride:stride
      state.root=walk(p,route,phase*2.3,{amplitude:hold(phase,-.2,.3,2.56,2.93),trot:true,scale,id})
    }
    const watch=hold(k,.11,.84,1.39,2.42)
    const check=hold(t,5.43,6.16,7.09,7.85)
    attention(p,cat,t,side*(leader?-38:43)*check,leader?-18*watch:8*watch,side*14*check)
    if(leader){
      p.shoulder.y-=8*watch
      p.neckLift-=13*watch
    }
  }else if(social==='watchTogether'){
    const watch=hold(t,.11,.83,5.84,6.85)
    // Keep the butterfly inside its owner's strip. Each pet aims at the
    // same point in world space, including those looking across the group.
    const sweep=sin(2.1*t),rise=sin(4.18*t)
    const target=V(mark.butterflyX+48*sweep,90+16*rise,12)
    const dx=target.x-x
    const look=clamp(Math.atan2(38,dx)/rad-yaw,-63,63)
    const pitch=clamp(Math.atan2(target.y-(cat?36:65),Math.hypot(38,dx))/rad,4,29)
    attention(p,cat,t,watch*look,watch*pitch,-13*sweep*watch)
    if(cat)p.pupil+=watch*.31
    if(leader)state.extra={kind:'butterfly',position:target,t,fade:watch}
  }else if(social==='wrestle'){
    const result=playPose(id,{...mark,run:0},t*1.36)
    const feint=peak((t-(leader?4.15:4.92))/.22)
    result.pose.shoulder.x+=3.26*feint
    result.pose.headPitch-=12*feint
    result.pose.headYaw+=side*17*feint
    return result
  }else{
    attention(p,cat,t+.29*slot,0,0,0)
    if(social==='invite')invite(state,mark,t)
    if(social==='tugPair')tug(state,mark,t)
    if(social==='stalkPair'||social==='groomPair'||social==='stealPair')catGame(state,mark,t)
    if(social==='sneezePair'){
      const sneeze=peak((t-1.52)/.11)
      if(leader){
        p.headPitch+=21*peak((t-1.1)/.34)-32*sneeze
        p.shoulder.y-=5*sneeze
        p.blink=Math.max(p.blink,sneeze)
        if(cat)p.head.y-=8*sneeze
        else p.open=.82*sneeze
      }else flinch(p,cat,peak((t-1.68-delay*.32)/.24),side)
    }
    if(social==='greetPair'){
      const test=hold(k,.13,1.02,2.68,3.61)
      const low=!cat&&roster.isCat(mark.peer)
      p.shoulder.x+=test*1.47
      p.roll+=test*side*9
      if(cat){
        p.head.x+=test*2.3
        p.headPitch+=test*(roster.isDog(mark.peer)?21:-6)
        p.blink=Math.max(p.blink,slowBlink(k,2.82))
      }else{
        p.neckLift-=test*((low?72:16)+3.6*sin(13*k))
        p.shoulder.y-=test*(low?5:1)
        p.wag+=test*17*sin(10*k)
      }
    }
    if(social==='standoff'){
      const yieldGaze=hold(t,4.07,4.54,5.71,6.76)
      p.blink=leader?slowBlink(t,4.27):blinkAt(t,5.36)
      p.headPitch+=hold(t,0,.62,4.14,5.52)*(cat?18:-17)
      p.headYaw+=leader?side*56*yieldGaze:0
      p.roll+=leader?0:side*17*yieldGaze
      if(!cat)p.wag*=yieldGaze
    }
  }
  return state
}

export function previewSocial(action,t,view,ids,leader=ids[0]){
  const group=pairing.socialGroups.includes(action)
  const eligible=id=>pairing.socialChoices(id,ids).includes(action)
  if(!eligible(leader))leader=ids.find(eligible)
  if(!leader)return []
  const peer=ids.find(id=>id!==leader&&pairing.socialChoices(leader,[leader,id]).includes(action))
  const cast=group?ids:[leader,peer]
  const width=(action==='groupZoom'?354:141)*cast.length+192
  const views=Object.fromEntries(cast.map((id,i)=>[id,{x:(i-(cast.length-1)/2)*140,width,display:1}]))
  const marks=pairing.socialMarks(cast,views,action,leader)
  Object.assign(view,{x:0,y:44,width:group?width:action==='followPair'?461:338,height:144,elevation:9})
  return cast.map(id=>socialPose(id,marks[id],t))
}
