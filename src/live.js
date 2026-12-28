import { V, tau, clamp, mix, rad, smooth, peak } from './math.js'
import { restPose } from './body.js'
import { atWorld, blinkAt, dogStrideLength, frame, settle, stride } from './gait.js'
import { clips, sample } from './clips.js'
import { affection, offerSpot, wag } from './moments.js'
import { Carry, blendPose } from './carry.js'
import { airScent, fieldPass, point } from './field.js'
import { playEnd, playPose } from './play.js'
import { habits, Idle, randomFor } from './rhythm.js'
import { swatPose } from './swat.js'
import pairing from '../desktop/pair.cjs'
import roster from '../desktop/roster.cjs'
import catalog from '../desktop/behavior.cjs'
import { Routine,activityRate,napRate } from './routine.js'
import { activityFrame,activityPlan } from './activities.js'
import { styleDog } from './dog-style.js'
import { socialPose,socialDuration } from './social.js'

const {abs,sin,cos}=Math
const damp=(v,target,k,dt)=>mix(v,target,1-Math.exp(-k*dt))

// A live action can be requested with her head turned all the way toward
// the pointer. Carry that look into the new action and let it trail off.
function blendLook(p,prior,elapsed) {
  if(!prior||elapsed>=.44)return
  const u=smooth(0,.44,elapsed)
  for(const key of ['headYaw','headPitch','neckYaw','neckLift','roll','earR','earL','open','lookX','lookY','blink','brow','tail','wag']){
    p[key]=mix(prior[key],p[key],u)
  }
}

// Constant speed between short acceleration and braking ramps.
function progress(t,duration,rampSeconds){
  const time=clamp(t/duration)
  const ramp=Math.min(.28,rampSeconds/duration)
  const edge=Math.min(time,1-time)
  const eased=(edge<ramp?.5*edge*edge/ramp:edge-ramp*.5)/(1-ramp)
  return time>.5?1-eased:eased
}

export function plan(start,end,direction,trot,{depth=0,cast=0,cat=false,backing=false,pace=1,strideLength=1}={}) {
  const dx=end-start.origin.x,dz=depth-start.origin.z
  const distance=Math.hypot(dx,dz)
  const target=distance<12||backing?direction:cat||abs(dz)>4?Math.atan2(dz,dx)/rad:dx>0?9:171
  // Use the shortest turn, including when walking away from the viewer.
  const near=(from,to)=>to+360*Math.round((from-to)/360)
  const heading=near(start.yaw,target)
  const facing=near(heading,direction)
  const turn=abs(start.yaw-heading)
  const rate=cat?(trot?2.16:1.64):(trot?1.98:1.41)
  // A cat's paws pass much closer together. Limit the angle covered
  // per step so the inside and outside paws never trade places.
  const pivot=turn/(cat?56*rate:169)
  const speed=(cat?(trot?95:61):(trot?144:73))*strideLength
  const travel=distance<1?.17:Math.max(.67,distance/speed+.28)
  const finish=abs(heading-facing)/(cat?56*rate:163)
  const duration=pivot+travel+finish
  const route=cycle=>{
    const t=cycle/rate
    const a=cat?progress(t,pivot+.2,.2):smooth(0,pivot+.29,t)
    const u=progress(t-pivot,travel,.26)
    const b=cat?progress(t-(pivot+travel-.17),finish+.17,.17):smooth(pivot+travel-.17,duration,t)
    // Quarter across the available strip, turning the nose into the
    // next cast. Both ends of the pass are tangent to the original route.
    const turn=cast?Math.atan(-cast*tau*sin(2*tau*u)/dx)/rad:0
    return frame(mix(start.origin.x,end,u),mix(start.origin.z,depth,u)-cast*sin(tau*u)**2,
      mix(mix(start.yaw,heading+turn,a),facing,b))
  }
  // Retime the whole path once per walk. The distance between contacts
  // and the feet's world-space anchors stay identical at every cadence.
  return {route,rate:rate*pace,duration:duration/pace,trot,end:frame(end,depth,direction)}
}

export class Companion {
  constructor(id='stella',seed) {
    this.id=id
    this.molly=id==='molly'
    this.lady=id==='lady'
    this.dutch=id==='dutch'
    this.large=roster.isLargeDog(id)
    this.scale=roster.dogScale(id)
    this.ziggy=id==='ziggy'
    // Eye level for pointers. The larger dogs share the original height.
    this.eyes=Math.min(1,this.scale)
    this.cat=roster.isCat(id)
    this.habits=habits[id]
    this.behavior=catalog.behavior()
    this.routine=new Routine(id,seed)
    const roll=this.random=randomFor(id,seed)
    this.idle=new Idle(this.habits,roll)
    this.pace=this.habits.pace*roll(.97,1.03)
    this.attention=roll(2.1,5.7)/this.pace
    this.napFactor=roll(.87,1.14)
    this.napRate=1
    this.time=0
    this.root=this.ziggy?frame(0,0,74):this.dutch?frame(0,0,99):this.lady?frame(0,0,61):this.molly?frame(5,0,113):frame(-5,0,67)
    this.motion=null
    this.wish=null
    this.scene=null
    this.sinceTouch=0
    this.lastInput=0
    this.absence=0
    this.nextWalk=this.firstWalk=roll(...this.habits.first)
    this.sitAt=Infinity
    this.nextPoint=this.molly?roll(9.3,13.5):Infinity
    this.gaze=this.ziggy?13:this.dutch?-9:this.lady?29:this.molly?-20:20
    this.pitch=-9
    this.affection=0
    this.curiosity=1
    this.pointer=null
    this.visit=0
    this.halfWidth=110
    this.sleep=0
    this.rising=0
    this.stare=-Infinity
    this.wake=false
    this.autoNap=false
    this.hand=false
    this.touchZone='head'
    this.rub=0
    this.side=0
    this.chest=0
    this.nudgeAt=-Infinity
    this.greeting=-Infinity
    // Where this person usually scratches, as learned over several visits.
    this.favoriteSpot=null
    this.touches={}
    this.lastVisit=-Infinity
    this.offer=this.offerUntil=this.offerAfter=this.handSpeed=0
    this.dodgeUntil=0
    // Where to wait while someone types, and where to go afterwards.
    this.room=null
    this.chaseAfter=roll(32,51)
    this.chaseUntil=0
    this.boredUntil=0
    this.stareAfter=roll(172,242)
    this.windowAfter=(this.lady?251:this.molly?196:137)*roll(.89,1.11)
    this.windows=false
    this.centerDepth=0
    this.roamDepth=0
    this.explore=false
    this.held=false
    this.settleUntil=0
    this.carry=null
    this.autoStare=true
    this.autoAttention=false
    this.hour=12
    this.walkHour=18
    this.quiet=false
    this.stretched=false
    this.stretchAt=Infinity
    this.nextLook='peek'
    this.seat=roll()<this.habits.sit?1:this.cat?0:-.4
  }

  get staring(){return this.stare!==-Infinity}
  get walkEdge(){return Math.max(this.halfWidth-(this.large?84:68),8)}
  get canReact(){
    const m=this.motion
    return !this.quiet&&!this.room&&!this.hand&&!this.held&&!this.carry&&!this.wish&&!this.sleep&&!this.staring&&
      !this.scene&&!this.match&&!m?.trip&&!m?.greet&&!m?.chase&&!m?.action&&!m?.clip&&!m?.dodge&&!m?.stop&&
      this.visit<this.time&&this.greeting+2.49<this.time
  }
  get free(){return !this.room&&this.settled}
  get settled(){
    return !this.match&&!this.scene&&!this.motion&&!this.wish&&!this.sleep&&!this.staring&&
      !this.hand&&!this.held&&this.time>=this.settleUntil&&
      this.visit+1.15<this.time&&this.greeting+2.49<this.time
  }
  get morning(){return this.hour>=5&&this.hour<11}
  get walkSoon(){return this.walkHour!=null&&this.hour>=this.walkHour-.32&&this.hour<=this.walkHour+.17}
  get sleepy(){return this.hour>=13&&this.hour<16.5||this.hour<5||this.hour>=21.5}
  get restInterval(){return this.quiet?22:(this.walkSoon?4.5:this.morning?6:this.sleepy?14:9)*this.habits.rest/activityRate(this.behavior)}
  // Typing counts as company. It keeps the pets from dozing off without
  // prompting the extra play and attention that pointer movement does.
  get offering(){return this.time<this.offerUntil}
  get alone(){return Math.min(this.sinceTouch,this.time-this.lastInput)}
  get napDelay(){return napRate(this.behavior)*this.napFactor*(1+Math.min(0,this.routine.energy-.36))}
  style(moving,sitting){
    const m=this.motion
    return {moving,sitting,affection:this.affection,quiet:this.quiet||this.behavior.reduced,
      tracking:this.pointer?.until>this.time,trot:!!m?.trot,phase:m?m.t*m.rate:0,energy:this.routine.energy}
  }
  configure(b){
    this.behavior=b
    if(b.follow==='off')this.pointer=null
    const allowed=id=>!Object.hasOwn(catalog.byId,id)||catalog.choices(this.id,b,!this.windows).some(c=>c.id===id)
    if(!allowed(this.scene?.id)||this.quiet&&this.scene?.spontaneous){
      this.easeOut()
      this.scene=null
      this.rest()
    }
    if(!allowed(this.wish?.action)||this.quiet&&this.wish?.spontaneous)this.wish=null
    if(!allowed(this.motion?.activity?.id)||this.quiet&&this.motion?.activity?.spontaneous){
      this.motion.stop=true
      this.motion.activity=null
    }
  }
  prepareActivity(wish,edge){
    const id=wish.action
    const mark=activityPlan(this,id,edge)
    const pace=this.walkPace()
    const z=['windowwalk','focus','potty','ambush'].includes(id)?0:this.root.origin.z
    const path=plan(this.root,mark.x,mark.yaw,false,{depth:z,cat:this.cat,pace})
    this.motion={...path,t:-.17,activity:{id,...mark,z,t:0,spontaneous:wish.spontaneous}}
    this.wish=null
  }
  performActivity(dt){
    const s=this.scene
    if(!s.aiming)s.t+=dt
    const state=activityFrame(this.id,s,this.behavior,this.pointer?.until>this.time?this.pointer:null)
    this.root=state.root
    if(s.t>=6.6){
      this.scene=null
      this.finish(state.pose)
      this.rest()
      if(this.cat)this.nextTrick=this.time+this.random(12,32)
      if(s.id==='potty')this.onMess?.(state)
      if(s.id==='potty'&&this.cat)this.routine.zoomAfter=this.time
    }
    return state
  }
  rest(seconds=this.restInterval*this.random(.61,1.47)){
    this.deferred=false
    this.nextWalk=this.time+seconds
    const sit=seconds>3.7&&(this.quiet||this.random()<this.habits.sit)
    this.sitAt=this.room?this.time+this.random(.4,1.5):sit?this.time+seconds*this.random(.18,.54):Infinity
  }
  walkPace(){return this.pace*this.random(.91,1.09)*(this.behavior.reduced?.78:1)}
  report(display,width){
    const {x,z}=this.lastFrame?.root.origin??this.root.origin
    const goal=this.motion?.end.origin.x??this.wish?.x??x
    const leaving=!!this.wish||!!this.motion&&this.motion.t<.9
    return {display,width,x,depth:z,free:this.free&&!this.carry,canReact:this.canReact,
      goal,leaving,behavior:this.behavior,energy:this.routine.energy,sociability:this.routine.sociability,
      pointer:this.pointer?.until>this.time?{x:this.pointer.x,y:this.pointer.y}:null,
      waiting:this.match?.waiting?this.match.token:null,
      done:this.completed,interrupted:this.interrupted}
  }
  receive(name,data){
    if(this.molly&&(name==='territory'||name==='neighbor')&&data?.leaving&&!this[name]?.leaving){
      const places=data.others??[data.x]
      if(places.length){
        const x=places.reduce((a,b)=>abs(a-this.root.origin.x)<abs(b-this.root.origin.x)?a:b)
        this.trail={x,until:this.time+32}
      }
    }
    if(name==='territory')this.territory=data
    else if(name==='neighbor')this.neighbor=data
    else if(name==='meet')this.meet(data)
    else if(name==='play')this.startPlay(data)
    else if(name==='stop-play')this.stopPlay(data)
  }
  meet(mark){
    if(this.held||this.hand||mark.swats&&!this.canReact){this.interrupted=mark.token;return}
    this.acknowledge()
    this.match={...mark}
    this.wish={x:mark.x,facing:mark.yaw,depth:mark.depth,trot:true,meeting:true,
      after:this.time+(mark.joinAfter||0)}
  }
  startPlay({at,token}){
    if(this.match?.token===token&&this.match.waiting)this.match.at=at
  }
  stopPlay(token){
    if(!this.match||token!==this.match.token)return
    this.interrupted=token
    if(this.motion?.meeting)this.motion.stop=true
    if(this.wish?.meeting)this.wish=null
    if(this.match.waiting)this.easeOut()
    this.match=null
    this.rest()
  }
  easeOut(){
    if(!this.lastFrame)return
    this.previousPose=this.lastFrame.pose
    this.blendFrom=this.time
    this.root=this.lastFrame.root
    this.finish(this.previousPose)
  }
  together(now){
    const {at,token}=this.match
    if(this.match.swats||this.match.social){
      const duration=this.match.social?socialDuration(this.match):pairing.swatDuration
      const t=at==null?0:clamp(now-at,0,duration)
      const state=(this.match.social?socialPose:swatPose)(this.id,this.match,t)
      this.root=state.root
      if(!this.cat)blendLook(state.pose,this.entry,this.time-this.match.arrived)
      if(t===duration){
        this.match=null
        this.completed=token
        this.finish(state.pose)
        this.sinceTouch=0
        this.rest()
      }
      return state
    }
    if(at==null||now<at){
      const p=restPose()
      const idle=this.idle.sample(this.time)
      p.breath=idle.breath
      p.neckLift+=.84*p.breath
      p.headPitch=-8
      p.wag=19*sin(12.7*idle.time)
      p.tail=-10
      p.blink=blinkAt(this.time,idle.blink)
      blendLook(p,this.entry,this.time-this.match.arrived)
      this.match.ready=p
      return {pose:p,root:this.root}
    }
    const end=playEnd(this.match)
    const t=Math.min(end,now-at)
    const state=playPose(this.id,this.match,t)
    blendLook(state.pose,this.match.ready??this.entry,t)
    this.root=state.root
    if(t>=end){
      // On a crowded floor, let the leader head off first. Space the
      // replies far enough apart for a seated dog to get up and turn.
      const pause=!this.match.run&&this.territory?
        this.restInterval*.4+3.1*(this.match.reply||0)+this.random(0,.88):undefined
      this.match=null
      this.completed=this.played=token
      this.finish(state.pose)
      this.sinceTouch=0
      this.rest(pause)
    }
    return state
  }
  setClock(hour,walkHour=18) {
    const wasMorning=this.morning
    if(hour<this.hour-2)this.stretched=false
    this.hour=hour
    this.walkHour=walkHour
    if(this.morning&&!wasMorning&&this.habits.stretch)this.stretchAt=this.time+this.random(...this.habits.stretch)
  }
  // The desktop reports how long the whole system has been idle. Keep the
  // length of a real break until the pointer returns, even if typing comes first.
  present(idle){
    const at=this.time-Math.max(0,idle)
    if(at<=this.lastInput)return
    this.absence=Math.max(this.absence,at-this.lastInput)
    this.lastInput=at
  }
  watch(x,y,interactive=true){
    const prev=this.pointer
    const away=Math.min(this.sinceTouch,Math.max(this.absence,this.time-this.lastInput))
    const gap=x-this.root.origin.x
    const nearest=this.territory?this.territory.others.every(pos=>abs(gap)<=abs(x-pos)):
      !this.neighbor||abs(gap)<=abs(x-this.neighbor.x)
    if(this.sleep>0&&!this.wake&&interactive&&!this.quiet){
      if(nearest&&away>80&&this.behavior.follow!=='off'&&!this.behavior.reduced&&this.autoNap){
        this.call(x)
        this.routine.excitement=clamp(away/300)
        if(away>240)this.welcomeBack=true
      }
      else if(this.autoNap){
        // The nearest pet notices a return first. Let the others stir
        // in place, without restarting their timers on every mousemove.
        if(nearest&&this.sinceTouch>24)this.wake=true
        else this.wakeAt??=this.time+this.random(3,17)/this.pace
      }
    }
    // Desk activity keeps the household awake, but only the nearest pet
    // follows it. Everyone else can finish a look at their own pace.
    if(interactive){
      this.sinceTouch=this.absence=0
      this.lastInput=this.time
    }
    if(!nearest||this.behavior.follow==='off')return
    if(prev&&interactive)this.noticeHand(x,y,prev)
    if(this.behavior.follow==='less'&&prev&&this.time-prev.at<.8)return
    if(interactive&&prev&&!this.quiet&&!this.behavior.reduced&&this.behavior.follow==='normal'&&this.free&&this.time>this.chaseAfter){
      const dx=x-prev.x,dt=this.time-prev.at
      if(dt<.19&&y>-10&&y<133&&abs(dx)>Math.max(5,dt*160)&&abs(gap)>58&&abs(gap)<227&&gap*dx>0){
        this.chase(x)
      }
    }
    // Give her one more chance to catch a moving pointer. After that
    // she looks away for a few seconds, even if it keeps moving.
    if(interactive&&this.motion?.chase&&!this.wish&&!this.hand&&this.motion.t>.56&&
      this.chaseUntil>this.time&&abs(x-this.motion.end.origin.x)>104){
      const here=this.root.origin.x
      this.wish={x:here+clamp(x-here,-178,178),trot:true,chase:true}
      this.chaseUntil=0
    }
    this.pointer={x,y,at:this.time,until:this.time+this.attention}
  }
  // Lean toward an unhurried hand. A quick pass is usually on its way to
  // something else, so let it go by.
  noticeHand(x,y,prev){
    const here=this.root.origin.x
    const gap=abs(x-here)
    const speed=Math.hypot(x-prev.x,y-prev.y)/Math.max(.02,this.time-prev.at)
    this.handSpeed=mix(this.handSpeed,speed,.4)
    const reach=96*this.scale
    if(gap>reach*1.5||y<-12||y>135){
      this.offerUntil=0
      return
    }
    if(this.handSpeed>520){
      this.offerUntil=0
      this.offerAfter=Math.max(this.offerAfter,this.time+1.6)
      return
    }
    const closer=gap<abs(prev.x-here)||gap<40
    if(!this.favoriteSpot||!this.free||this.offering||this.time<this.offerAfter||
      gap>reach||!closer||this.handSpeed>270)return
    this.offerUntil=this.time+this.random(3.4,4.8)
    this.offerAfter=this.offerUntil+this.random(9,22)
  }
  updateOffer(dt){
    if(this.hand)this.touches[this.touchZone]=(this.touches[this.touchZone]??0)+dt
    if(this.offering&&!this.free)this.offerUntil=0
    this.offer=damp(this.offer,Number(this.offering),this.offering?3.4:4.6,dt)
  }
  // One proper scratch counts once. Coming back a minute later is a new visit.
  countVisit(){
    const [zone,seconds]=Object.entries(this.touches).sort((a,b)=>b[1]-a[1])[0]??[]
    if(!(seconds>=.6)||this.time-this.lastVisit<45)return
    this.lastVisit=this.time
    this.onTouch?.(zone)
  }
  acknowledge(){
    this.welcomeBack=false
    if(this.match)this.stopPlay(this.match.token)
    if(['point','grin','tilt'].includes(this.scene?.id)||this.scene?.activity){
      this.easeOut()
      this.scene=null
    }
    this.sinceTouch=0
    this.wake=this.sleep>0
    this.stare=-Infinity
    this.autoAttention=false
    this.stareAfter=Math.max(this.stareAfter,this.time+105)
    this.visit=0
    this.nudgeAt=-Infinity
    this.chaseUntil=0
    this.boredUntil=0
    this.nextWalk=Infinity
  }
  pet(zone='head'){
    this.acknowledge()
    this.autoNap=false
    this.wish=null
    if(this.motion)this.motion.stop=true
    this.touchZone=zone
    this.visit=this.time+1.31
    this.nudgeAt=this.visit+.65
    this.rest(this.root.origin.z<-1?this.random(3.3,4.6):undefined)
    this.greeting=this.time-.23
  }
  stroke(zone,speed){
    if(!this.hand){
      this.pet(zone)
      this.touchedAt=this.time
      this.touches={}
    }
    this.hand=true
    this.touchZone=zone
    this.rub=Math.max(this.rub,speed)
    this.visit=Infinity
    this.nudgeAt=-Infinity
    this.nextWalk=Infinity
    this.sinceTouch=0
  }
  release(){
    if(!this.hand)return
    this.hand=false
    this.countVisit()
    this.visit=this.time+(this.time-this.touchedAt<.28?1.19:.46)
    this.nudgeAt=this.visit+.62
    this.rest(this.root.origin.z<-1?this.random(2.9,4.1):undefined)
    if(this.lady&&this.touchZone==='chest'&&this.time-this.touchedAt>1.5&&!this.scene&&!this.quiet&&!this.behavior.reduced)
      this.wish={action:'belly',after:this.time+1.22,spontaneous:true}
    this.sinceTouch=0
  }
  // Picking her up interrupts the current route, including window gestures.
  // Keep the same swing through the entire drag, including display changes.
  makeCarry(){return new Carry(this.lastFrame)}
  relocate(x,depth,held=false,hand){
    this.welcomeBack=false
    if(this.match)this.stopPlay(this.match.token)
    this.previousPose=null
    if(held&&!this.held)this.carry=this.makeCarry()
    if(held||this.held)this.carry.move(hand?.x??x,hand?.y??depth)
    this.root=frame(x,depth,this.root.yaw)
    if(!held)this.favorite=x
    this.held=held
    this.motion=this.wish=this.scene=null
    this.hand=this.wake=this.autoAttention=false
    this.rising=this.visit=this.rub=this.dodgeUntil=this.sinceTouch=0
    this.nudgeAt=this.greeting=this.stare=-Infinity
    this.chaseUntil=0
    this.explore=false
    this.settleUntil=this.time+26
    this.sitAt=this.nextWalk=Infinity
    if(!held)this.rest(26+this.random(0,5))
    this.pointer=null
    this.trail=null
    this.room=null
  }
  call(x){
    this.acknowledge()
    this.wish={x,trot:true,greet:true}
  }
  chase(x){
    this.acknowledge()
    const here=this.root.origin.x
    const gap=x-here
    this.wish={x:here+clamp(gap,-197,197),trot:true,chase:true}
    this.chaseUntil=this.time+3.8
    this.chaseAfter=this.time+(this.walkSoon?this.random(32,55):this.random(65,116))
  }
  scoot(x){
    if(this.hand||this.sleep||this.scene||this.staring||this.match)return false
    const here=this.root.origin.x
    const edge=this.walkEdge
    const {lo,hi}=this.territory??{lo:-edge,hi:edge}
    let sign=here>x?1:-1
    if(here+sign*110<lo||here+sign*110>hi)sign=here>(lo+hi)/2?-1:1
    this.acknowledge()
    this.wish={x:clamp(here+sign*114,lo,hi),trot:true,dodge:true}
    this.dodgeUntil=this.time+4
    return true
  }
  // Wait at `x` until told otherwise, then go back to the earlier spot.
  makeRoom(x){
    if(x!=null){
      if(!this.room){
        const here=this.root.origin.x
        this.room={home:this.motion?.home??this.wish?.home??here}
        if(this.settled)this.sitAt=Math.min(this.sitAt,this.time+this.random(.4,1.5))
      }
      this.room.x=x
      return
    }
    if(!this.room)return
    const {home}=this.room
    this.room=null
    if(this.held||this.hand||this.carry)return
    if(this.wish?.room)this.wish=null
    // Leave one at a time instead of all jumping up together.
    const after=this.time+this.random(.2,2.4)
    if(!this.wish&&abs(home-(this.motion?.end.origin.x??this.root.origin.x))>30)
      this.wish={x:home,depth:this.root.origin.z,home,facing:this.facingIn(home),after}
    else if(!this.motion)this.rest()
  }
  // Turn a little towards the viewer on arrival.
  facingIn(x){return x>this.root.origin.x?this.random(38,64):this.random(116,142)}
  keepClear(edge){
    if(!this.room||this.held||this.hand||this.carry||this.wish?.room||this.motion?.room||this.motion?.trip||this.scene?.window)return
    const x=clamp(this.room.x,-edge,edge)
    if(abs(x-this.root.origin.x)<15&&!this.match)return
    // Nobody touched the pet, so this mustn't count as attention.
    const {sinceTouch}=this
    this.acknowledge()
    this.sinceTouch=sinceTouch
    if(this.scene&&!this.sleep&&!this.scene.interrupted){
      this.easeOut()
      this.scene=null
    }
    this.wish={x,depth:this.root.origin.z,facing:this.facingIn(x),trot:!this.behavior.reduced,room:true}
  }
  act(action){
    if(Object.hasOwn(catalog.byId,action)){
      if(!catalog.choices(this.id,this.behavior,!this.windows).some(c=>c.id===action))return
      this.acknowledge()
      this.wish={action}
      return
    }
    const clip=clips.find(c=>c.id===action)
    if(!clip||action==='welcome'||clip.dog&&clip.dog!==this.id)return
    if(action==='dream'&&this.sleep>=7.55&&!this.wake){
      this.sleep=7.64
      this.sinceTouch=0
      return
    }
    if(action==='nap'&&this.sleep&&!this.wake)return
    this.acknowledge()
    this.wish={action:action==='dream'?'nap':action}
    if(action==='point')this.nextPoint=this.time+this.random(78,150)
    if(action==='stretch')this.stretched=true
    if(action==='peek'||action==='chin'){
      this.nextLook=action==='peek'?'chin':'peek'
      this.windowAfter=this.time+this.random(193,271)
    }
  }
  wander(edge){
    const trip=!this.quiet&&this.nextTrip?.()
    if(trip)return {x:trip.x,depth:trip.depth,trot:true,trip}
    const {x:here,z}=this.root.origin
    const {cat}=this
    const roll=this.random
    // Sometimes watch a companion setting off before choosing a route.
    // Only defer once, and never delay a call or a deliberate excursion.
    if(!this.deferred&&!this.explore&&(this.territory??this.neighbor)?.leaving&&roll()<.81){
      this.nextWalk=this.time+roll(1.35,3.61)
      this.deferred=true
      return null
    }
    // Return to the taskbar between excursions, even when the last
    // walk ended early. Occasionally take just a few steps along it.
    const roam=!this.quiet&&this.roamDepth>0&&z>=-1&&(this.explore||roll()<(cat?.36:.67))
    this.explore=false
    const depth=roam?-this.roamDepth*roll(.17,.86):0
    let {lo,hi}=this.territory??{lo:-edge,hi:edge}
    if(this.neighbor&&!this.territory){
      const inner=Math.min(64,edge)
      if(this.neighbor.left)hi=-inner
      else lo=inner
    }
    const sign=here>(lo+hi)/2?-1:1
    const inset=roll(.035,.39)
    let x=mix(lo,hi,sign<0?inset:1-inset)
    const neighbor=this.territory?.cat
    if(!cat&&neighbor&&!depth&&!this.quiet&&!this.walkSoon&&
      abs(neighbor.depth)<10&&abs(neighbor.x-here)<238&&roll()<.32){
      // Only leave the lane to investigate an adjacent resting cat.
      x=neighbor.x+Math.sign(here-neighbor.x)*(this.large?100:94)
      return {x,depth,trot:false,approach:true,after:this.time+.48}
    }else if(abs(x-here)>143&&roll()<.28){
      x=clamp(here+sign*roll(44,119),lo,hi)
    }
    // After a short-lane pounce the cat can be outside her usual lane.
    // Don't step back into it through a dog who came over to visit.
    if(cat&&this.territory){
      const {clearLo,clearHi}=this.territory
      x=clearLo<=clearHi?clamp(x,clearLo,clearHi):here
    }
    if(!roam&&this.favorite!=null&&this.sleepy&&roll()<.52)x=clamp(this.favorite,lo,hi)
    if(this.trail?.until>this.time&&!roam&&!this.quiet){
      const spot=clamp(this.trail.x,lo,hi)
      if(abs(spot-this.trail.x)<125){
        this.trail=null
        return {x:spot,depth:0,facing:spot>here?12:168,scent:true}
      }
    }
    const distance=Math.hypot(x-here,depth-z)
    // A crowded shelf may offer only a paw's width. Don't keep
    // spinning in place just because a timer went off.
    if(distance<1||distance<16&&here>=lo&&here<=hi&&roll()<.59){
      this.rest()
      return null
    }
    const greet=this.walkSoon&&!this.quiet
    const angle=roll(9,distance<35?78:46)
    const trot=!this.quiet&&!this.behavior.reduced&&(greet||distance>48&&(z<-1||roll()<this.habits.trot+(this.morning&&!cat?.21:0)))
    return {x,depth,trot,greet,facing:greet?undefined:x>here?angle:180-angle}
  }
  moveTo(wish) {
    const {x,trot,greet,chase,dodge,trip}=wish
    const edge=this.walkEdge
    const here=this.root.origin.x
    const right=x>here
    const offset=greet?31:chase?41:0
    let target=trip?x:clamp(right?Math.max(here,x-offset):Math.min(here,x+offset),-edge,edge)
    // She may have left to chase yarn while we were still standing up.
    if(wish.approach&&!this.territory?.cat){
      this.wish=null
      this.rest()
      return
    }
    if(this.territory&&chase)target=clamp(target,this.territory.lo,this.territory.hi)
    const facing=wish.facing??(trip?.axis==='z'?74:greet?(right?48:132):(right?11:169))
    const depth=wish.depth??(chase||dodge?this.root.origin.z:0)
    const field=this.molly&&!this.quiet&&!greet&&!chase&&!dodge&&!trip&&!wish.meeting&&!wish.room
    const cast=field&&abs(target-here)>183&&!depth&&!this.root.origin.z?
      Math.min(this.roamDepth,abs(target-here)*.068,49):0
    const backing=!!this.match?.swats
    const strideLength=dogStrideLength(this.id,trot)
    this.motion={...plan(this.root,target,facing,!!trot,{depth,cast,backing,pace:this.walkPace(),strideLength}),
      t:-.27,greet,chase,dodge,trip,field,scent:wish.scent,meeting:wish.meeting,backing,
      room:wish.room,home:wish.home}
    this.wish=null
  }
  begin(action,actionEdge){
    if(Object.hasOwn(catalog.byId,action))return this.prepareActivity(this.wish,actionEdge)
    const clip=clips.find(item=>item.id===action)
    if(action==='point'){
      const {side,start,run}=fieldPass(this.root.origin.x,this.halfWidth,this.neighbor,this.territory)
      this.motion={...plan(this.root,start,side>0?8:172,false,{pace:this.walkPace()}),t:-.17,action,side,run}
      this.wish=null
      return
    }
    const target=clip?.heading??(action==='outside'?11:action==='stare'?90:0)
    const room=action==='outside'?226:action==='leash'?119:action==='grin'?105:action==='tilt'?74:87
    const limit=Math.max(-actionEdge,this.halfWidth-room)
    // The center may be occupied by a sleeping cat. Come as close as
    // possible without stepping into her path.
    const center=this.territory?clamp(0,this.territory.lo,this.territory.hi):0
    const x=action==='stare'?center:clamp(this.root.origin.x,-actionEdge,limit)
    const depth=action==='stare'?this.centerDepth:
      ['nap','wiggle','stretch','sniff','belly'].includes(action)?this.root.origin.z:0
    this.motion={...plan(this.root,x,target,false,{depth,pace:this.walkPace()}),t:-.17,action}
    this.wish=null
  }
  // On the desktop the renderer masks a peek or chin rest against the
  // current window. Give it time to duck below the work area at both ends.
  cinematic(dt,edge){
    const action=this.scene
    const {id,home,duration,window}=action
    // Linger belly-up under a hand. Keep breathing and wriggling while
    // the clock for the rise is held back.
    const linger=id==='belly'&&this.hand&&action.t>=3.52&&action.t<5.43
    if(!linger)action.t+=dt
    const k=clamp(action.t,0,duration)
    const moment=id==='point'?point(k,action.side,action.run):sample(id,k,false,this.id)
    const {pose,root,cue}=moment
    const shift=home+(id==='outside'?5:0)
    root.origin.x+=shift
    root.origin.z=0
    if(id==='point')cue.x=shift
    if(id==='outside')cue.offset=shift
    if(id==='leash')cue.origin=cue.origin.clone().add(V(shift))
    if(window){cue.clock=action.t;cue.duration=duration}
    blendLook(pose,this.entry,k)
    // Do not pull her head off the leash mid-bite. Fade touches in and
    // out of a low pose and keep the ears responsive throughout.
    if(this.hand||this.visit>this.time||this.affection>.0001||this.time<this.nudgeAt+1.2){
      const weight=smooth(-27,30,pose.neckLift)*smooth(16,34,pose.shoulder.y)
      this.respond(pose,dt,0,0,weight)
      if(id==='belly'){
        const happy=this.affection*smooth(-45,-110,pose.bellyRoll)
        pose.blink=Math.max(pose.blink,.92*happy)
        pose.bellyRoll+=happy*(3+2*this.rub)*sin(5.63*this.time)
        pose.roll+=happy*7.43*cos(3.8*this.time)
        pose.wag+=happy*17*sin(8.2*this.time)
        pose.shoulder.y+=happy*.49*sin(3.1*this.time)
      }
    }
    if(action.t>=duration+(window?.49:0)) {
      this.root=frame(clamp(root.origin.x,-edge,edge),this.root.origin.z,root.yaw+(id==='outside'?360:0))
      this.scene=null
      this.finish(pose)
      this.rest()
    }
    return moment
  }
  finish(p){
    this.exit=p
    this.exitTime=this.time
    this.gaze=p.headYaw
    this.pitch=p.headPitch
  }
  respond(p,dt,moving,sitting,weight=1){
    const t=this.time
    const touch=(this.hand||this.visit>t)&&!moving
    const side=this.touchZone==='left'?-1:this.touchZone==='right'?1:0
    this.affection=damp(this.affection,touch?1:0,touch?7.6:4.97,dt)
    this.side=damp(this.side,side,8.62,dt)
    this.chest=damp(this.chest,Number(this.touchZone==='chest'),8.62,dt)
    this.rub=damp(this.rub,0,3.72,dt)
    const since=t-this.greeting
    const greet=smooth(0,.39,since)*smooth(2.31,1.31,since)
    const nudge=weight*(peak((t-this.nudgeAt)/.24)+.51*peak((t-this.nudgeAt-.52)/.195))
    const pointer=this.pointer
    const nose=atWorld(this.root,V(39,56).multiplyScalar(this.eyes))
    const aim=pointer?clamp((nose.x-pointer.x)*.49,-14,14):0
    const amount=this.affection*weight
    affection(p,{amount,side:this.side,chest:this.chest,motion:this.rub,nudge,aim},t)
    wag(p,t,(1-.91*sitting)*Math.max(weight*greet,.46*amount+.17*this.rub*weight))
    p.earL+=greet*8+12*(this.affection-amount)
    p.earR+=greet*11+16*(this.affection-amount)
    p.open+=weight*greet*.24*(1-amount)
  }

  update(dt,width,now=this.time+dt) {
    this.routine.update(this,dt)
    this.updateOffer(dt)
    if(!this.sleep||!this.autoNap||this.quiet||this.wake)this.wakeAt=null
    else if(this.wakeAt!=null&&this.time>=this.wakeAt)this.wake=true
    const base=this.animate(dt,width,now)
    if(this.previousPose){
      const weight=smooth(.42,0,this.time-this.blendFrom)
      blendPose(base.pose,this.previousPose,weight)
      if(!weight)this.previousPose=null
    }
    if(this.large||this.ziggy){
      const p=base.pose
      // The brush follows the sweep at the tail base by about a tenth
      // of a second. A tiny follow-through remains as she settles.
      this.tip=damp(this.tip??p.wag,p.wag,9,dt)
      p.tailBeat=p.wag-this.tip
      p.wag=mix(p.wag,this.tip,.59)
    }
    this.lastFrame=this.carry?this.carry.update(base,dt,this.held):base
    if(this.carry?.done)this.carry=null
    this.lastFrame.id=this.id
    return this.lastFrame
  }
  advance(p,dt,walk=stride){
    const active=this.motion
    // Brake over half a step so a touch interrupts a walk mid-route.
    const stopTime=.31
    if(this.wish||active.stop||active.braking){
      active.braking=(active.braking||0)+dt
      active.stopAt??=active.t+stopTime/2
      // Integrate the easing curve so we know the precise final footprint
      // in advance, even when the frame rate changes during a stop.
      const u=clamp(active.braking/stopTime)
      active.t=active.stopAt-stopTime*(.5-u+u**3-.5*u**4)
    }else active.t+=dt
    const brake=smooth(0,stopTime,active.braking||0)
    const {t:clock,route,rate,duration,trot,trip}=active
    const moving=smooth(-.16,.24,clock)*smooth(duration+.19,duration-.18,clock)*(1-brake)
    this.root=walk(p,route,clock*rate,{amplitude:moving,trot,stepHeight:trot?8.2:5.7,
      scale:this.scale,backing:active.backing,id:this.id,endCycle:duration*rate})
    if(trip&&!trip.entered&&trip.sign*(this.root.origin[trip.axis]-trip.at)>=0){
      // Keep the stride clock and supporting paw through a display handoff.
      const shift=f=>{
        f.origin.x+=trip.xShift
        f.origin.z+=trip.zShift
        return f
      }
      shift(this.root)
      shift(active.end)
      active.route=cycles=>shift(route(cycles))
      trip.entered=true
      trip.arrive()
    }
    return {moving,brake,plant:Math.max(brake,smooth(duration,duration+.23,clock))}
  }
  animate(dt,width,now) {
    this.time+=dt
    const t=this.time
    this.sinceTouch+=dt
    this.halfWidth=width*.5
    const edge=this.walkEdge
    const actionEdge=Math.max(0,this.halfWidth-87)
    const pointer=this.pointer?.until>t ? this.pointer : null
    this.keepClear(edge)
    if(this.match?.waiting)return this.together(now)
    if(this.scene?.activity)return this.performActivity(dt)
    if(this.scene)return this.cinematic(dt,edge)
    if(this.sleep>0) {
      const standAt=3.80
      if(this.wake) {
        this.rising+=dt
        const step=dt*(1.3+.94*smooth(.06,.34,this.rising))
        const k=Math.min(7.55,this.sleep)
        this.sleep=k+clamp(standAt-k,-step,step)
      }
      else this.sleep+=dt*this.napRate
      const k=this.sleep
      const up=smooth(0,.39,this.rising)
      const nap=sample('nap',k,up,this.id)
      blendLook(nap.pose,this.entry,k)
      if(this.wake)nap.pose.blink*=1-smooth(0,.205,this.rising)
      this.root.origin.x=clamp(this.root.origin.x,-actionEdge,actionEdge)
      nap.root.origin.x+=5+this.root.origin.x
      if(this.wake&&Math.abs(k-standAt)<.0001&&up===1) {
        this.sleep=0
        this.rising=0
        this.finish(nap.pose)
        this.root=frame(this.root.origin.x,this.root.origin.z,nap.root.yaw-360)
        this.rest(this.random(3.8,7.6))
        this.gaze=0
        this.pitch=-9
        if(!this.wish&&!this.hand&&!this.autoNap) {
          this.visit=t+1.35
          this.nudgeAt=this.visit+.68
        }
        this.autoNap=false
        this.wake=false
      }
      return nap
    }
    if(!this.motion&&!this.wish&&!this.hand&&!this.held&&!this.staring&&!this.room){
      if(this.alone>((this.sleepy?32:this.morning?69:49)+(this.molly?17:this.lady?-7:0))*this.napDelay) {
        this.wish={action:'nap',automatic:true}
      } else if(this.free&&!this.quiet&&this.behavior.toys&&!this.behavior.reduced&&t>=this.nextPoint){
        this.act('point')
      } else if(this.free&&!this.quiet&&this.morning&&!this.stretched&&t>this.stretchAt) {
        this.act('stretch')
      } else if(this.id==='stella'&&this.free&&!this.quiet&&this.autoStare&&t>this.stareAfter&&this.sinceTouch<12){
        this.act('stare')
        this.autoAttention=true
      } else if(this.free&&!this.quiet&&!this.behavior.reduced&&this.windows&&t>this.windowAfter&&this.sinceTouch<19){
        this.act(this.nextLook)
      } else if(t>=this.nextWalk) {
        this.wish=this.wander(edge)
      }
    }
    if(this.wish&&!this.motion&&t>=(this.wish.after??0)){
      this.seat=Math.max(-.4,this.seat-dt*1.33*this.pace)
      if(this.seat<=-.4) {
        if(this.wish.action){
          this.autoNap=!!this.wish.automatic
          this.begin(this.wish.action,actionEdge)
        } else this.moveTo(this.wish)
      }
    }
    const p=restPose()
    const active=this.motion
    let moving=0
    if(active) {
      const step=this.advance(p,dt)
      const {brake,plant}=step
      moving=step.moving
      if(plant>0){
        const rest=restPose()
        for(const [i,g] of p.legs.entries()){
          const anchor=rest.legs[i]
          g.foot.lerp(anchor.foot,plant)
          g.shift.lerp(anchor.shift,plant)
          for(const key of ['yaw','angle','toe','turn'])g[key]=mix(g[key],anchor[key],plant)
        }
      }
      if(plant>=1){
        if(!brake) this.root=active.end
        else if(active.trip)this.root.origin.z=clamp(this.root.origin.z,-this.roamDepth,0)
        this.motion=null
        this.rest()
        if(active.scent&&!brake)this.scentAt=t
        if(active.greet&&!this.wish&&!active.stop){
          this.greeting=t
          if(this.welcomeBack&&!this.quiet)this.wish={action:this.dutch?'grin':this.ziggy?'tilt':'wiggle',spontaneous:true,after:t+1.42}
          this.welcomeBack=false
        }
        if(active.chase&&!this.wish&&!active.stop)this.boredUntil=t+3.8
        if(active.meeting&&this.match&&!brake){
          this.match.waiting=true
          this.match.arrived=t
          this.entry=p
        }
        if(active.stop) this.stare=-Infinity
        else if(!this.wish&&active.activity)this.scene={...active.activity,activity:true}
        else if(!this.wish&&active.action==='nap'){
          this.sleep=.001
          this.napRate=this.random(.93,1.07)*this.pace
          this.napFactor=this.random(.87,1.14)
          this.wake=false
        } else if(!this.wish&&active.action==='stare'){
          this.stare=t
          this.nextWalk=Infinity
          this.stareAfter=t+this.random(211,309)
        } else if(active.action&&!this.wish){
          const {id,duration}=clips.find(c=>c.id===active.action)
          const window=id==='peek'||id==='chin'
          const {side,run}=active
          this.scene={id,duration,t:window?-.49:0,home:this.root.origin.x+(side?side*run:0),window,side,run}
        }
      }
    } else if(!this.wish&&!this.hand&&(t>this.sitAt||this.staring)) {
      this.seat=Math.min(1,this.seat+dt*.99*this.pace)
    }
    settle(p,this.seat)
    const sitting=smooth(0,1,this.seat)
    if(!this.motion?.trip)this.root.origin.x=clamp(this.root.origin.x,-edge,edge)
    const f=this.root
    const nose=atWorld(f,V(26,61).multiplyScalar(this.eyes))
    let want=90-f.yaw
    let lift=-11
    const staring=this.staring
    const idle=this.idle.sample(t)
    const tracking=pointer&&!staring&&!this.hand&&t>this.boredUntil
    if(tracking){
      const dx=pointer.x-nose.x
      want=Math.atan2(32,dx)/rad-f.yaw
      lift=clamp((pointer.y-62*this.eyes)*.49-9,-27,this.ziggy?7:-5)
    }
    want-=360*Math.round(want/360)
    if(!tracking&&!this.hand&&!staring){
      want=mix(want,want*.32+idle.side*31,idle.look)
      lift+=idle.listen*6+idle.look*3-idle.sniff*8
    }
    if(this.match?.swats||this.motion?.meeting){
      want=0
      lift=-8
    }
    const hold=1-smooth(.01,.83,moving)
    const limit=62+6*sitting
    want=clamp(want,-limit,limit)*hold
    const look=want-this.gaze
    this.gaze=damp(this.gaze,want,6.6*this.pace,dt)
    this.pitch=damp(this.pitch,mix(-6,lift,hold),6.2*this.pace,dt)
    const {breath,time,side}=idle
    // Let a half-finished sniff or head tilt fade as she notices a cue.
    this.curiosity=damp(this.curiosity,this.match||this.wish||staring?0:this.quiet?.41:1,7.4,dt)
    const interest=hold*(1-this.affection)*this.curiosity
    const tilt=interest*idle.listen
    const sniff=interest*idle.sniff
    p.headYaw=this.gaze
    p.headPitch+=this.pitch+(staring?.19:.68)*breath+sniff*2.3*sin(time*13.6)
    p.neckYaw=clamp(.35*this.gaze,-23,23)
    p.neckLift+=-3+this.pitch*.25+(staring?.18:.74)*breath-12*sniff
    p.lookX=clamp(look*.011,-.245,.245)
    p.lookY=clamp((lift-this.pitch)*.009+(tracking?smooth(68,125,pointer.y+62*(1-this.eyes))*.19:0),-.15,.21)
    p.breath=breath
    p.shoulder.y+=.28*breath
    p.shoulder.x+=sniff*1.17
    p.shoulder.z+=interest*idle.look*side*.87
    p.roll=side*14*tilt+interest*1.28*sin(time*1.9)
    if(!staring){
      p.earL+=14*idle.left+3*sin(2.13*time)+tilt*(side<0?11:3)
      p.earR+=14*idle.right-3*sin(1.37*time)+tilt*(side>0?11:3)
    }
    const open=this.lady?.18:this.ziggy?.24:this.molly?.42:.32
    p.open=staring?0:.56*moving+(open*(1-sitting)*hold+.51*interest*idle.pant)*(1-.87*sniff)
    p.pant=sin(time*14)
    p.brow=.51*tilt
    p.blink=blinkAt(t,idle.blink)
    this.respond(p,dt,moving,sitting)
    offerSpot(p,this.favoriteSpot,this.offer*(1-moving)*(1-this.affection))
    if(this.lady){
      const sway=moving*(active?.trot?11:7)
      const attention=this.quiet?0:interest*(idle.wag+.34*idle.listen)
      p.tail=Math.max(p.tail,-36+32*moving+18*attention+33*this.affection)
      p.wag+=sway*sin(time*6.43)+21*attention*sin(time*7.56)+23*this.affection*sin(time*8.8)
    }
    if(this.dutch){
      const happy=this.quiet?0:interest*(idle.wag+.49*idle.listen)+this.affection
      p.tail=Math.max(p.tail,-32+39*moving+33*happy)
      p.wag+=(13*moving+22*happy)*sin(7.63*time)
      p.earSwing=moving*(active?.trot?6.3:3.4)*sin(time*7.14)
      p.open=Math.max(p.open,Math.min(.88,.75*happy+.56*moving)*(1-.82*sniff))
    }
    if(this.ziggy){
      // The plume stays up over his back and quivers when he's pleased.
      const happy=this.quiet?0:interest*(idle.wag+.6*idle.listen)+this.affection
      p.tail=Math.max(p.tail,-24+41*moving+29*happy)
      p.wag+=(9*moving+19*happy)*sin(11.2*time)
    }
    if(this.molly){
      p.tail=Math.max(p.tail,-36+35*moving+28*this.affection)
      if(active?.field&&!this.quiet)airScent(p,time,moving)
      if(!moving&&!this.quiet&&this.scentAt){
        const trail=peak((t-this.scentAt-.84)/.58)*interest
        p.neckLift-=56*trail
        p.headPitch-=28*trail
        p.headYaw+=18*trail*sin(time*7)
      }
    }
    if(!staring)styleDog(p,this.id,t,this.style(moving,sitting))
    else {
      const wait=t-this.stare
      const ask=smooth(3,13,wait)
      p.roll+=ask*(9+5*sin(wait*.74))
      p.brow+=.82*ask
      p.earR+=ask*9*peak(((wait%4)-1.9)/.16)
    }
    if(this.sleep>0||this.scene)this.entry=p
    blendLook(p,this.exit,t-this.exitTime)
    return {pose:p,root:f}
  }
}
