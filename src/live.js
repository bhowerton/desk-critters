import { V, tau, clamp, mix, rad, smooth, peak } from './math.js'
import { restPose } from './body.js'
import { atWorld, blinkAt, frame, settle, stride } from './gait.js'
import { clips, sample } from './clips.js'
import { affection, wag } from './moments.js'
import { Carry, blendPose } from './carry.js'
import { airScent, fieldPass, point } from './field.js'
import { playClip, playPose } from './play.js'

const {abs,sin,cos}=Math
const damp=(v,target,k,dt)=>mix(v,target,1-Math.exp(-k*dt))

// A live action can be requested with her head turned all the way toward
// the pointer. Carry that look into the new action and let it trail off.
function blendLook(p,prior,elapsed) {
  if(!prior||elapsed>=.44)return
  const u=smooth(0,.44,elapsed)
  for(const key of ['headYaw','headPitch','neckYaw','neckLift','roll','earR','earL','open','lookX','lookY','blink','brow']){
    p[key]=mix(prior[key],p[key],u)
  }
}

function plan(start,end,direction,trot,depth=0,cast=0) {
  const dx=end-start.origin.x,dz=depth-start.origin.z
  const distance=Math.hypot(dx,dz)
  const target=distance<12?direction:abs(dz)>4?Math.atan2(dz,dx)/rad:dx>0?9:171
  // Use the shortest turn, including when walking away from the viewer.
  const near=(from,to)=>to+360*Math.round((from-to)/360)
  const heading=near(start.yaw,target)
  const facing=near(heading,direction)
  const turn=abs(start.yaw-heading)
  const pivot=turn/169
  const travel=distance<1?.17:Math.max(.67,distance/(trot?144:73)+.28)
  const finish=abs(heading-facing)/163
  const duration=pivot+travel+finish
  const rate=trot?1.98:1.41
  const route=cycle=>{
    const t=cycle/rate
    const a=smooth(0,pivot+.29,t)
    const time=clamp((t-pivot)/travel)
    // Ease into an even pace, then shorten the final step.
    const ramp=Math.min(.28,.26/travel)
    const edge=Math.min(time,1-time)
    const eased=(edge<ramp?.5*edge*edge/ramp:edge-ramp*.5)/(1-ramp)
    const u=time>.5?1-eased:eased
    const b=smooth(pivot+travel-.17,duration,t)
    // Quarter across the available strip, turning the nose into the
    // next cast. Both ends of the pass are tangent to the original route.
    const turn=cast?Math.atan(-cast*tau*sin(2*tau*u)/dx)/rad:0
    return frame(mix(start.origin.x,end,u),mix(start.origin.z,depth,u)-cast*sin(tau*u)**2,
      mix(mix(start.yaw,heading+turn,a),facing,b))
  }
  return {route,rate,duration,trot,end:frame(end,depth,direction)}
}

export class Companion {
  constructor(id='stella') {
    this.id=id
    this.molly=id==='molly'
    this.time=0
    this.root=this.molly?frame(5,0,113):frame(-5,0,67)
    this.seat=1
    this.motion=null
    this.wish=null
    this.scene=null
    this.sinceTouch=0
    this.nextWalk=this.molly?4.1:7
    this.nextPoint=this.molly?10:Infinity
    this.gaze=this.molly?-20:20
    this.pitch=-9
    this.affection=0
    this.pointer=null
    this.blink=this.molly?2.19:1.35
    this.visit=0
    this.turns=0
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
    this.dodgeUntil=0
    this.chaseAfter=39
    this.chaseUntil=0
    this.boredUntil=0
    this.stareAfter=208
    this.windowAfter=this.molly?196:137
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
    this.nextLook='peek'
  }

  get staring(){return this.stare!==-Infinity}
  get free(){
    return !this.match&&!this.scene&&!this.motion&&!this.wish&&!this.sleep&&!this.staring&&
      !this.hand&&!this.held&&this.time>=this.settleUntil&&
      this.visit+1.15<this.time&&this.greeting+2.49<this.time
  }
  get morning(){return this.hour>=5&&this.hour<11}
  get walkSoon(){return this.walkHour!=null&&this.hour>=this.walkHour-.32&&this.hour<=this.walkHour+.17}
  get sleepy(){return this.hour>=13&&this.hour<16.5||this.hour<5||this.hour>=21.5}
  get restInterval(){return this.quiet?22:(this.walkSoon?4.5:this.morning?6:this.sleepy?14:9)*(this.molly?.73:1)}
  report(display,width){
    const {x,z}=this.lastFrame?.root.origin??this.root.origin
    return {display,width,x,depth:z,free:this.free&&!this.carry,waiting:this.match?.waiting?this.match.token:null,
      done:this.played,interrupted:this.interrupted}
  }
  receive(name,data){
    if(name==='neighbor')this.neighbor=data
    else if(name==='meet')this.meet(data)
    else if(name==='play')this.startPlay(data)
    else if(name==='stop-play')this.stopPlay(data)
  }
  meet(mark){
    if(this.held||this.hand){this.interrupted=mark.token;return}
    this.acknowledge()
    this.match={...mark}
    this.wish={x:mark.x,facing:mark.yaw,trot:true,meeting:true}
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
    this.nextWalk=this.time+this.restInterval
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
    if(at==null||now<at){
      const p=restPose()
      p.breath=sin(this.time*2.64)
      p.neckLift+=.84*p.breath
      p.headPitch=-8
      p.wag=19*sin(12.7*this.time)
      p.tail=-10
      p.blink=blinkAt(this.time%3.7,1.23)
      blendLook(p,this.entry,this.time-this.match.arrived)
      return {pose:p,root:this.root}
    }
    const t=Math.min(playClip.duration,now-at)
    const state=playPose(this.id,this.match,t)
    this.root=state.root
    if(t>=playClip.duration){
      this.match=null
      this.played=token
      this.finish(state.pose)
      this.sinceTouch=0
      this.nextWalk=this.time+this.restInterval
    }
    return state
  }
  setClock(hour,walkHour=18) {
    if(hour<this.hour-2)this.stretched=false
    this.hour=hour
    this.walkHour=walkHour
  }
  watch(x,y,interactive=true){
    const prev=this.pointer
    const nearest=!this.neighbor||abs(x-this.root.origin.x)<=abs(x-this.neighbor.x)
    if(this.sleep>0&&!this.wake&&interactive&&!this.quiet&&nearest){
      if(this.sinceTouch>80)this.call(x)
      else if(this.autoNap&&this.sinceTouch>24)this.wake=true
    }
    if(interactive&&prev&&!this.quiet&&nearest&&this.free&&this.time>this.chaseAfter){
      const dx=x-prev.x,dt=this.time-prev.at
      const gap=x-this.root.origin.x
      if(dt<.19&&y>-10&&y<133&&abs(dx)>Math.max(5,dt*160)&&abs(gap)>58&&abs(gap)<227&&gap*dx>0){
        this.chase(x)
      }
    }
    // Give her one more chance to catch a moving pointer. After that
    // she looks away for a few seconds, even if it keeps moving.
    if(interactive&&nearest&&this.motion?.chase&&!this.wish&&!this.hand&&this.motion.t>.56&&
      this.chaseUntil>this.time&&abs(x-this.motion.end.origin.x)>104){
      const here=this.root.origin.x
      this.wish={x:here+clamp(x-here,-178,178),trot:true,chase:true}
      this.chaseUntil=0
    }
    this.pointer={x,y,at:this.time,until:this.time+4.7}
    if(interactive)this.sinceTouch=0
  }
  acknowledge(){
    if(this.match)this.stopPlay(this.match.token)
    if(this.scene?.id==='point'){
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
    this.nextWalk=this.time+(this.root.origin.z<-1?3.8:this.restInterval)
    this.greeting=this.time-.23
  }
  stroke(zone,speed){
    if(!this.hand){
      this.pet(zone)
      this.touchedAt=this.time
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
    this.visit=this.time+(this.time-this.touchedAt<.28?1.19:.46)
    this.nudgeAt=this.visit+.62
    this.nextWalk=this.time+(this.root.origin.z<-1?3.25:this.restInterval)
    this.sinceTouch=0
  }
  // Picking her up interrupts the current route, including window gestures.
  // Keep the same swing through the entire drag, including display changes.
  relocate(x,depth,held=false,hand){
    if(this.match)this.stopPlay(this.match.token)
    this.previousPose=null
    if(held&&!this.held)this.carry=new Carry(this.lastFrame)
    if(held||this.held)this.carry.move(hand?.x??x,hand?.y??depth)
    this.root=frame(x,depth,this.root.yaw)
    this.held=held
    this.motion=this.wish=this.scene=null
    this.hand=this.wake=this.autoAttention=false
    this.rising=this.visit=this.rub=this.dodgeUntil=this.sinceTouch=0
    this.nudgeAt=this.greeting=this.stare=-Infinity
    this.chaseUntil=0
    this.explore=false
    this.settleUntil=this.time+26
    this.nextWalk=held?Infinity:this.settleUntil
    this.pointer=null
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
    this.chaseAfter=this.time+(this.walkSoon?43:89)
  }
  scoot(x){
    if(this.hand||this.sleep||this.scene||this.staring||this.match)return false
    const here=this.root.origin.x
    const edge=Math.max(this.halfWidth-68,8)
    let sign=here>x?1:-1
    if(abs(here+sign*110)>edge)sign=here>0?-1:1
    this.acknowledge()
    this.wish={x:clamp(here+sign*114,-edge,edge),trot:true,dodge:true}
    this.dodgeUntil=this.time+4
    return true
  }
  act(action){
    if(!clips.some(c=>c.id===action)||action==='welcome')return
    if(action==='point'&&!this.molly)return
    if(action==='dream'&&this.sleep>=7.55&&!this.wake){
      this.sleep=7.64
      this.sinceTouch=0
      return
    }
    if(action==='nap'&&this.sleep&&!this.wake)return
    this.acknowledge()
    this.wish={action:action==='dream'?'nap':action}
    if(action==='point')this.nextPoint=this.time+78+36*(1+sin(this.turns*4.1))
    if(action==='stretch')this.stretched=true
    if(action==='peek'||action==='chin'){
      this.nextLook=action==='peek'?'chin':'peek'
      this.windowAfter=this.time+232+39*sin(this.turns)
    }
  }
  moveTo(wish) {
    const {x,trot,greet,chase,dodge,trip}=wish
    const edge=Math.max(this.halfWidth-68,8)
    const here=this.root.origin.x
    const right=x>here
    const offset=greet?31:chase?41:0
    const target=trip?x:clamp(right?Math.max(here,x-offset):Math.min(here,x+offset),-edge,edge)
    const facing=wish.facing??(trip?.axis==='z'?74:greet?(right?48:132):(right?11:169))
    const depth=wish.depth??(chase||dodge?this.root.origin.z:0)
    const field=this.molly&&!this.quiet&&!greet&&!chase&&!dodge&&!trip&&!wish.meeting
    const cast=field&&abs(target-here)>183&&!depth&&!this.root.origin.z?
      Math.min(this.roamDepth,abs(target-here)*.068,49):0
    this.motion={...plan(this.root,target,facing,!!trot,depth,cast),
      t:-.27,greet,chase,dodge,trip,field,meeting:wish.meeting}
    this.wish=null
    this.turns++
  }
  begin(action,actionEdge){
    const clip=clips.find(item=>item.id===action)
    if(action==='point'){
      const {side,start,run}=fieldPass(this.root.origin.x,this.halfWidth,this.neighbor)
      this.motion={...plan(this.root,start,side>0?8:172,false),t:-.17,action,side,run}
      this.wish=null
      return
    }
    const target=clip?.heading??(action==='outside'?11:action==='stare'?90:0)
    const room=action==='outside'?226:action==='leash'?119:87
    const limit=Math.max(-actionEdge,this.halfWidth-room)
    const x=action==='stare'?0:clamp(this.root.origin.x,-actionEdge,limit)
    const depth=action==='stare'?this.centerDepth:
      ['nap','wiggle','stretch','sniff'].includes(action)?this.root.origin.z:0
    this.motion={...plan(this.root,x,target,false,depth),t:-.17,action}
    this.wish=null
  }
  // On the desktop the renderer masks a peek or chin rest against the
  // current window. Give it time to duck below the work area at both ends.
  cinematic(dt,edge){
    const action=this.scene
    action.t+=dt
    const {id,home,duration,window}=action
    const k=clamp(action.t,0,duration)
    const moment=id==='point'?point(k,action.side,action.run):sample(id,k)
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
    }
    if(action.t>=duration+(window?.49:0)) {
      this.root=frame(clamp(root.origin.x,-edge,edge),this.root.origin.z,root.yaw+(id==='outside'?360:0))
      this.scene=null
      this.finish(pose)
      this.nextWalk=this.time+this.restInterval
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
    const nose=atWorld(this.root,V(39,56))
    const aim=pointer?clamp((nose.x-pointer.x)*.49,-14,14):0
    const amount=this.affection*weight
    affection(p,{amount,side:this.side,chest:this.chest,motion:this.rub,nudge,aim},t)
    wag(p,t,(1-.91*sitting)*Math.max(weight*greet,.46*amount+.17*this.rub*weight))
    p.earL+=greet*8+12*(this.affection-amount)
    p.earR+=greet*11+16*(this.affection-amount)
    p.open+=weight*greet*.24*(1-amount)
  }

  update(dt,width,now=this.time+dt) {
    const base=this.animate(dt,width,now)
    if(this.previousPose){
      const weight=smooth(.42,0,this.time-this.blendFrom)
      blendPose(base.pose,this.previousPose,weight)
      if(!weight)this.previousPose=null
    }
    this.lastFrame=this.carry?this.carry.update(base,dt,this.held):base
    if(this.carry?.done)this.carry=null
    this.lastFrame.id=this.id
    return this.lastFrame
  }
  animate(dt,width,now) {
    this.time+=dt
    const t=this.time
    this.sinceTouch+=dt
    this.halfWidth=width*.5
    const edge=Math.max(8,this.halfWidth-68)
    const actionEdge=Math.max(0,this.halfWidth-87)
    const pointer=this.pointer?.until>t ? this.pointer : null
    if(this.match?.waiting)return this.together(now)
    if(this.scene)return this.cinematic(dt,edge)
    if(this.sleep>0) {
      const standAt=3.80
      if(this.wake) {
        this.rising+=dt
        const step=dt*(1.3+.94*smooth(.06,.34,this.rising))
        const k=Math.min(7.55,this.sleep)
        this.sleep=k+clamp(standAt-k,-step,step)
      }
      else this.sleep+=dt
      const k=this.sleep
      const up=smooth(0,.39,this.rising)
      const nap=sample('nap',k,up)
      blendLook(nap.pose,this.entry,k)
      if(this.wake)nap.pose.blink*=1-smooth(0,.205,this.rising)
      this.root.origin.x=clamp(this.root.origin.x,-actionEdge,actionEdge)
      nap.root.origin.x+=5+this.root.origin.x
      if(this.wake&&Math.abs(k-standAt)<.0001&&up===1) {
        this.sleep=0
        this.rising=0
        this.finish(nap.pose)
        this.root=frame(this.root.origin.x,this.root.origin.z)
        this.nextWalk=t+5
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
    if(!this.motion&&!this.wish&&!this.hand&&!this.held&&!this.staring){
      if(this.sinceTouch>(this.sleepy?32:this.morning?69:49)+(this.molly?17:0)) {
        this.wish={action:'nap',automatic:true}
      } else if(this.free&&!this.quiet&&t>=this.nextPoint){
        this.act('point')
      } else if(this.free&&!this.quiet&&this.morning&&!this.stretched&&t>(this.molly?29:5.6)) {
        this.act('stretch')
      } else if(!this.molly&&this.free&&!this.quiet&&this.autoStare&&t>this.stareAfter&&this.sinceTouch<12){
        this.act('stare')
        this.autoAttention=true
      } else if(this.free&&!this.quiet&&this.windows&&t>this.windowAfter&&this.sinceTouch<19){
        this.act(this.nextLook)
      } else if(t>=this.nextWalk) {
        const trip=!this.quiet&&this.nextTrip?.()
        // Come back to the taskbar between excursions. The same path
        // drives the gait and the ground line, even on diagonal walks.
        const roam=!this.quiet&&this.root.origin.z>=-1&&(this.explore||this.turns%3!==(this.molly?1:2))
        this.explore=false
        const depth=roam?-this.roamDepth*(.47+.35*sin(2.4*this.turns)) : 0
        let x=(this.root.origin.x<=0?1:-1)*edge*(.66+.25*sin(2.2*this.turns))
        if(this.neighbor){
          const inner=Math.min(64,edge)
          const fraction=abs(this.root.origin.x)>(edge+inner)*.5?.11:.89
          x=(this.neighbor.left?-1:1)*mix(inner,edge,fraction+.096*sin(2.2*this.turns))
        }
        this.wish=trip?{x:trip.x,depth:trip.depth,trot:true,trip}:
          {x,depth,trot:this.root.origin.z<-1||!this.quiet&&(this.walkSoon||this.molly&&this.turns%3!==1||
            this.morning&&this.turns%3===1),greet:this.walkSoon&&!this.quiet}
      }
    }
    if(this.wish&&!this.motion){
      this.seat=Math.max(-.4,this.seat-dt*1.33)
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
      // A tap during a walk must not have to wait for the far edge.
      // Brake over half a step, setting down the raised paws before turning.
      if(this.wish||active.stop) active.braking=(active.braking||0)+dt
      const brake=smooth(0,.31,active.braking||0)
      active.t+=dt*(1-brake)
      const {t:clock,route,rate,duration,trot}=active
      moving=smooth(-.16,.24,clock)*smooth(duration+.19,duration-.18,clock)*(1-brake)
      this.root=stride(p,route,clock*rate,{amplitude:moving,trot,stepHeight:trot?8.2:5.7})
      const trip=active.trip
      if(trip&&!trip.entered&&trip.sign*(this.root.origin[trip.axis]-trip.at)>=0){
        // Keep the stride clock and the supporting leg through the handoff.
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
      const plant=Math.max(brake,smooth(duration,duration+.23,clock))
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
        else if(trip)this.root.origin.z=clamp(this.root.origin.z,-this.roamDepth,0)
        this.motion=null
        this.nextWalk=t+this.restInterval+1.24*sin(this.turns)
        if(active.greet&&!this.wish&&!active.stop)this.greeting=t
        if(active.chase&&!this.wish&&!active.stop)this.boredUntil=t+3.8
        if(active.meeting&&this.match&&!brake){
          this.match.waiting=true
          this.match.arrived=t
          this.entry=p
        }
        if(active.stop) this.stare=-Infinity
        else if(!this.wish&&active.action==='nap'){
          this.sleep=.001
          this.wake=false
        } else if(!this.wish&&active.action==='stare'){
          this.stare=t
          this.nextWalk=Infinity
          this.stareAfter=t+260+49*sin(this.turns)
        } else if(active.action&&!this.wish){
          const {id,duration}=clips.find(c=>c.id===active.action)
          const window=id==='peek'||id==='chin'
          const {side,run}=active
          this.scene={id,duration,t:window?-.49:0,home:this.root.origin.x+(side?side*run:0),window,side,run}
        }
      }
    } else if(!this.wish&&(t>this.nextWalk-Math.max(3,this.restInterval*.64)||this.staring)) {
      this.seat=Math.min(1,this.seat+dt*.99)
    }
    settle(p,this.seat)
    const sitting=smooth(0,1,this.seat)
    if(!this.motion?.trip)this.root.origin.x=clamp(this.root.origin.x,-edge,edge)
    const f=this.root
    const nose=atWorld(f,V(26,61))
    let want=90-f.yaw
    let lift=-11
    const staring=this.staring
    if(pointer&&!staring&&!this.hand&&t>this.boredUntil){
      const dx=pointer.x-nose.x
      want=Math.atan2(32,dx)/rad-f.yaw
      lift=clamp((pointer.y-62)*.49-9,-27,-5)
    }
    want-=360*Math.round(want/360)
    const hold=1-smooth(.01,.83,moving)
    const limit=62+6*sitting
    want=clamp(want,-limit,limit)*hold
    const look=want-this.gaze
    this.gaze=damp(this.gaze,want,6.6,dt)
    this.pitch=damp(this.pitch,mix(-6,lift,hold),6.2,dt)
    const breath=sin(tau*t/(this.molly?3.16:3.63))
    const tilt=staring?0:smooth(.09,.86,t%8.3)*smooth(4.1,2.61,t%8.3)
    const glance=peak(((t+2.14)%10-5.67)/.171)
    p.headYaw=this.gaze
    p.headPitch+=this.pitch+(staring?.19:.68)*breath
    p.neckYaw=clamp(.35*this.gaze,-23,23)
    p.neckLift+=-3+this.pitch*.25+(staring?.18:.74)*breath
    p.lookX=clamp(look*.011,-.245,.245)
    p.lookY=clamp((lift-this.pitch)*.009+(pointer&&!staring&&t>this.boredUntil?smooth(68,125,pointer.y)*.19:0),-.15,.21)
    p.breath=breath
    p.shoulder.y+=.28*breath
    p.roll=staring?0:hold*(-13.5*tilt+2*sin(t*1.9))*cos(this.turns*Math.PI/2)
    if(!staring){
      p.earL+=11*glance+4*sin(2.13*t)
      p.earR+=-3*sin(1.37*t)+13*peak((t%7-5.69)/.105)
    }
    p.open=staring?0:.56*moving+.46*(1-sitting)*hold+.38*peak(((t%11)-4.99)/1.13)
    p.pant=sin(t*14)
    p.brow=.51*tilt
    if(t>this.blink+.16) this.blink=t+3.4+1.15*sin(t*2.6)
    p.blink=blinkAt(t,this.blink)
    this.respond(p,dt,moving,sitting)
    if(this.molly){
      p.tail=Math.max(p.tail,-36+35*moving+28*this.affection)
      if(active?.field&&!this.quiet)airScent(p,t,moving)
    }
    if(this.sleep>0||this.scene)this.entry=p
    blendLook(p,this.exit,t-this.exitTime)
    return {pose:p,root:f}
  }
}
