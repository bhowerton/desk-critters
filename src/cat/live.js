import { V, Y, clamp, mix, smooth, peak, rad } from '../math.js'
import { frame, atLocal, atWorld } from '../gait.js'
import { Companion, plan } from '../live.js'
import { stand, sit, blendCat, scale, catScale, slowBlink, lookUp, fitCat } from './pose.js'
import { leapDistance, loaf } from './actions.js'
import { clipsForCat, catScene } from './scenes.js'
import { catStride, CatCarry, changeStance } from './gait.js'
import { styleCat } from './style.js'
import { activityRate } from '../routine.js'
import catalog from '../../desktop/behavior.cjs'

const {cos,sin}=Math
const damp=(v,target,speed,dt)=>mix(v,target,1-Math.exp(-speed*dt))
export class Cat extends Companion {
  constructor(id,seed){
    super(id,seed)
    this.scale=catScale(id)
    // The tip of Blue Boy's plume reaches behind him in a full crouch.
    this.edgeMargin=id==='blueboy'?110:56
    this.clips=clipsForCat(id)
    this.root=frame(0,0,62)
    this.pitch=1
    this.gaze=28
    this.nextTrick=id==='blueboy'?this.random(18,29):id==='clio'?this.random(24,34):this.random(13,23)
    this.tricks=[]
    this.chaseAfter=this.random(9,17)
    this.bat=-Infinity
    this.loaf=0
  }
  makeCarry(){return new CatCarry(this.lastFrame)}
  easeOut(){
    if(this.lastFrame)this.finish(this.lastFrame.pose)
  }
  together(now){
    const elapsed=this.time-this.match.arrived
    const state=super.together(now)
    if(elapsed<.32)blendCat(state.pose,this.entry,smooth(.32,0,elapsed))
    return state
  }
  get walkSoon(){return false}
  get restInterval(){return (this.quiet?29:(this.sleepy?17:10)/activityRate(this.behavior))*this.habits.rest}

  // A quick flick within reach gets a single paw, even when she's
  // sitting between the dogs and there isn't room to give chase.
  watch(x,y,interactive=true){
    const last=this.pointer
    super.watch(x,y,interactive)
    if(this.behavior.follow==='off'||this.behavior.reduced||!interactive||!last||!this.lastFrame||!this.free||this.quiet||this.loaf||this.time-this.bat<5)return
    const dt=this.time-last.at
    if(dt>.19||Math.hypot(x-last.x,y-last.y)<Math.max(2,dt*75))return
    const head=atWorld(this.root,this.lastFrame.pose.head.clone().multiplyScalar(this.scale))
    if(y>0&&y<head.y+1&&Math.abs(x-head.x)<16*this.scale)this.bat=this.time
  }

  relocate(...args){
    super.relocate(...args)
    this.sleep=this.loaf=0
    this.exit=null
    this.bat=-Infinity
    if(this.held)this.seat=0
  }
  acknowledge(){
    super.acknowledge()
    if(this.scene&&!this.sleep){
      // Finish the landing before responding to a new cue mid-flight.
      if(this.scene.id==='pounce'&&this.scene.t>2.28&&this.scene.t<3.02){
        this.scene.interrupted=true
      }else{
        this.easeOut()
        this.scene=null
      }
    }
    this.nextTrick=Math.max(this.nextTrick,this.time+17)
  }
  act(id){
    if(Object.hasOwn(catalog.byId,id))return super.act(id)
    if(!this.clips.some(c=>c.id===id)||id==='nap'&&this.sleep)return
    this.acknowledge()
    this.wish={action:id}
  }

  decide(edge){
    const t=this.time
    if(!this.free)return
    if(this.alone>(this.sleepy?28:53)*this.napDelay){
      this.wish={action:'nap',automatic:true}
    }else if(!this.quiet&&t>=this.nextTrick){
      // Vary the order without losing a favorite or doing it twice in a row.
      if(this.behavior.reduced||!this.behavior.toys)this.tricks=this.tricks.filter(id=>id!=='pounce')
      if(!this.tricks.length)this.tricks=this.clips.filter(c=>c.id!=='nap'&&(c.id!=='pounce'||!this.behavior.reduced&&this.behavior.toys)).map(c=>c.id)
      let i=Math.floor(this.random(0,this.tricks.length))
      if(this.tricks[i]===this.lastTrick)i=(i+1)%this.tricks.length
      this.wish={action:this.tricks.splice(i,1)[0],spontaneous:true}
    }else if(t>=this.nextWalk){
      this.wish=this.wander(edge)
    }
  }
  start(wish,edge){
    if(Object.hasOwn(catalog.byId,wish.action))return this.prepareActivity(wish,edge)
    const {trip,greet,chase,action,dodge,automatic}=wish
    const clip=this.clips.find(c=>c.id===action)
    const here=this.root.origin.x
    const right=clip?here<=0:wish.x>here
    const gap=(chase?26:greet?17:0)*this.scale/scale
    let x=clip?here:right?Math.max(here,wish.x-gap):Math.min(here,wish.x+gap)
    if(!trip)x=clamp(x,-edge,edge)
    if(this.territory&&chase)x=clamp(x,this.territory.lo,this.territory.hi)
    let yaw=wish.facing??clip?.heading??(greet?(right?51:129):right?11:169)
    if(action==='pounce'){
      // Spring along the taskbar so the planted paws don't slip in
      // depth. In a short lane, centre the leap over the available space.
      const lo=Math.max(-edge,this.territory?.lo??-edge)
      const hi=Math.min(edge,this.territory?.hi??edge)
      const distance=leapDistance*this.scale
      const forward=here<=(lo+hi)/2
      yaw=forward?0:180
      const left=Math.max(-edge,this.territory?.clearLo??-edge)
      const right=Math.min(edge,this.territory?.clearHi??edge)
      if(right-left<distance&&wish.spontaneous){
        this.wish=null
        this.nextTrick=this.time+this.random(5,10)
        this.rest()
        return
      }
      const launch=hi-lo>=distance?clamp(here-(forward?0:distance),lo,hi-distance):(lo+hi-distance)/2
      const start=right-left>=distance?clamp(launch,left,right-distance):launch
      x=clamp(start+(forward?0:distance),-edge,edge)
    }
    const depth=wish.depth??(action||dodge||chase?this.root.origin.z:0)
    const pace=this.walkPace()
    const path=plan(this.root,x,yaw,!!wish.trot,{depth,cat:true,pace,strideLength:this.scale/scale})
    // Give the last weight-bearing paw time to complete its step after
    // the body arrives, instead of interpolating four feet into place.
    this.motion={...path,duration:path.duration+.32/pace,t:-.31,trip,greet,chase,clip,automatic,meeting:wish.meeting,
      room:wish.room,home:wish.home}
    this.wish=null
  }
  travel(p,dt,idleTime){
    const m=this.motion
    const {moving,plant,brake}=this.advance(p,dt,catStride)
    if(brake){
      // A hand can stop a stride at any phase. Bring the unweighted
      // diagonal underneath her first, then reposition the supporting pair.
      const feet=p.legs.map(g=>g.foot.clone())
      m.first??=feet[0].y+feet[3].y>feet[1].y+feet[2].y
      const rest=fitCat(stand(idleTime),this.id)
      const stop=m.route(m.stopAt*m.rate)
      blendCat(p,rest,brake)
      for(const [i,g] of p.legs.entries()){
        const u=(i===0||i===3)===m.first?smooth(0,.56,brake):smooth(.44,1,brake)
        const footprint=atWorld(stop,rest.legs[i].foot.multiplyScalar(this.scale))
        const end=atLocal(this.root,footprint).divideScalar(this.scale)
        g.foot.copy(feet[i]).lerp(end,u)
        g.turn+=u*(stop.yaw-this.root.yaw)
        g.foot.y+=Math.min(1.76,feet[i].distanceTo(end)*.37)*sin(Math.PI*u)
      }
    }
    if(plant===1){
      if(!brake)this.root=m.end
      else if(m.trip)this.root.origin.z=clamp(this.root.origin.z,-this.roamDepth,0)
      this.motion=null
      this.rest()
      if(!brake&&!this.wish){
        if(m.meeting&&this.match){
          this.match.waiting=true
          this.match.arrived=this.time
          this.entry=p
        }
        if(m.chase)this.bat=this.time
        if(m.greet){
          this.visit=this.time+1.15
          if(this.welcomeBack&&!this.quiet)this.wish={action:this.id==='blueboy'?'blink':'beg',spontaneous:true,after:this.time+1.3}
          this.welcomeBack=false
        }
        if(m.activity)this.scene={...m.activity,activity:true}
        if(m.clip){
          this.scene={...m.clip,t:0,entry:p,home:this.root}
          this.autoNap=!!m.automatic
        }
      }
    }
    return moving
  }
  perform(dt){
    const s=this.scene
    if(this.wake)s.t=Math.max(0,Math.min(s.t,5.85)-dt*3.36)
    else s.t+=dt*(s.id==='pounce'?1:this.habits.tempo)
    if(s.id==='nap')this.sleep=s.t
    const state=catScene(s.id,s.t,{id:this.id})
    const along=state.root.origin.length()
    state.root=frame(0,s.home.origin.z,s.home.yaw)
    state.root.origin=atWorld(s.home,V(along))
    state.root.origin.z=s.home.origin.z
    this.root=state.root
    // The seated clips start with the rear paws already tucked forward.
    // Step into them in sequence, as in a spontaneous sit.
    if((s.id==='blink'||s.id==='groom')&&s.t<.85){
      const standing=blendCat(stand(),s.entry,1)
      changeStance(standing,state.pose,s.t/.85)
      state.pose=standing
    }else blendCat(state.pose,s.entry,1-smooth(0,.36,s.t))
    if(this.wake)state.pose.blink*=smooth(2.18,5.55,s.t)
    if(s.id==='nap'?this.wake&&s.t===0:s.t>=s.duration||s.interrupted&&s.t>=3.02){
      this.sleep=0
      if(this.wake&&!this.wish&&!this.hand&&!this.autoNap){
        this.visit=this.time+1.35
        this.nudgeAt=this.visit+.65
      }
      this.autoNap=this.wake=false
      this.scene=null
      this.seat=Number(['blink','groom'].includes(s.id))
      this.loaf=Number(['knead','loaf','lounge'].includes(s.id))
      this.exit=state.pose
      this.exitTime=this.time
      this.rest()
      if(s.id==='nap')this.napFactor=this.random(.87,1.14)
      this.lastTrick=s.id
      this.nextTrick=this.time+this.random(12,32)/activityRate(this.behavior)
      this.gaze=state.pose.headYaw
      this.pitch=state.pose.headPitch
    }
    return state
  }

  look(p,dt,moving,idle){
    const t=this.time
    const pointer=this.pointer?.until>t?this.pointer:null
    const head=atWorld(this.root,p.head.clone().multiplyScalar(this.scale))
    const dx=pointer?pointer.x-head.x:0
    const attention=this.match?0:(1-moving)*(1-this.affection)*(this.quiet?.42:1)
    const yaw=this.match?0:Math.atan2(27,dx)/rad-this.root.yaw
    const lifted=pointer?clamp((pointer.y-head.y)*.56+2,-27,23):1+7*idle.listen*attention
    const rest=clamp(yaw-360*Math.round(yaw/360),-69,69)
    const aim=pointer?rest:mix(rest,idle.side*37,attention*idle.look)
    const direction=mix(aim,p.headYaw,moving)
    const glance=direction-this.gaze
    this.gaze=damp(this.gaze,direction,6.9+6*moving,dt)
    this.pitch=damp(this.pitch,mix(lifted,-6,moving),6.6,dt)
    p.headYaw=this.gaze
    p.headPitch=this.pitch+.77*p.breath
    p.head.z+=sin(this.gaze*rad)*2.05
    p.head.y+=.21*p.breath
    p.lookX=clamp(glance*.009,-.165,.165)
    p.lookY=clamp((lifted-this.pitch)*.008,-.12,.14)
    p.roll=idle.side*8*idle.listen*attention
    p.earL=10+6*sin(1.43*idle.time)+25*idle.left+6*idle.listen*attention
    p.earR=8-5*sin(idle.time)+29*idle.right+6*idle.look*attention
    const base=p.tail.at(-2)
    p.tail.at(-1).sub(base).applyAxisAngle(Y,.66*attention*idle.flick*sin(idle.time*8.3)).add(base)
    p.pupil=.38+.18*moving+.31*peak(glance/58)*Number(!!pointer)
    p.blink=slowBlink(t,idle.blink,moving?.21:.86)
    if(this.id==='blueboy')lookUp(p,this.seat*idle.listen*attention)
  }
  respond(p,dt,moving){
    const t=this.time
    const touch=(this.hand||this.visit>t)&&!moving
    this.affection=damp(this.affection,touch?1:0,touch?6.8:4.1,dt)
    this.side=damp(this.side,this.touchZone==='left'?-1:this.touchZone==='right'?1:0,8,dt)
    this.rub=damp(this.rub,0,3.6,dt)
    const nudge=peak((t-this.nudgeAt)/.28)
    const amount=this.affection
    const lean=this.side||.57
    const lift=amount*(this.touchZone==='chest'?25:13)
    p.head.add(V(1.3*amount+2*nudge,1.37*amount+.31*this.rub*sin(16*t),1.9*lean*amount))
    p.headPitch=mix(p.headPitch,0,amount)+lift+5*nudge
    p.roll+=amount*(-22*lean+5.2*sin(3.1*t))
    p.blink=Math.max(p.blink,amount*(.966+.034*cos(6*t)),.47*nudge)
    p.earL+=amount*(16-8*lean)
    p.earR+=amount*(16+8*lean)
    p.tail.at(-1).y+=amount*(1.1+.86*cos(6*t))
    const swipe=t-this.bat
    if(swipe>=0&&swipe<1.24){
      const paw=p.legs[0]
      const reach=sin(Math.PI*smooth(0,1.24,swipe))*(1-moving)*smooth(.86,0,amount)
      paw.foot.add(V(10.58*reach,8.3*reach,-2.8*reach))
      paw.angle+=33*reach
      paw.toe-=37*reach
      p.shoulder.z-=1.56*reach
      p.headPitch-=13*reach
      p.pupil=mix(p.pupil,.91,reach)
      p.tail.at(-1).z+=3.4*reach*sin(10*swipe)
    }
  }
  leanIn(p,amount){
    const zone=this.favoriteSpot
    if(!zone||amount<.001)return
    const side=zone==='left'?-1:zone==='right'?1:0
    if(side){
      p.roll-=side*19*amount
      p.head.z+=side*1.6*amount
      p[side<0?'earL':'earR']+=12*amount
    }else if(zone==='chest'){
      p.head.y+=1.2*amount
      p.headPitch+=26*amount
    }else{
      // Dip and push forward, the way a cat asks for a head rub.
      p.head.add(V(1.7*amount,-1.9*amount,0))
      p.headPitch-=(zone==='back'?8:21)*amount
      p.roll+=7*amount
    }
    p.tail.at(-1).y+=1.2*amount
  }
  animate(dt,width,now){
    this.time+=dt
    this.sinceTouch+=dt
    this.halfWidth=width/2
    const edge=Math.max(4,this.halfWidth-this.edgeMargin)
    this.keepClear(edge)
    if(this.match?.waiting)return this.together(now)
    if(this.scene?.activity)return this.performActivity(dt)
    if(this.scene)return this.perform(dt)
    this.decide(edge)
    const t=this.time
    if(this.wish&&!this.motion&&t>=(this.wish.after??0)){
      this.loaf=Math.max(0,this.loaf-1.23*dt*this.pace)
      this.seat=Math.max(0,this.seat-1.43*dt*this.pace)
      if(!this.seat&&!this.loaf)this.start(this.wish,edge)
    }
    if(this.settled&&!this.loaf&&t>this.sitAt)this.seat=Math.min(1,this.seat+dt*.98*this.pace)
    const idle=this.idle.sample(t)
    const p=fitCat(stand(idle.time),this.id)
    const moving=this.motion?this.travel(p,dt,idle.time):0
    if(!this.motion?.trip)this.root.origin.x=clamp(this.root.origin.x,-edge,edge)
    if(this.seat)changeStance(p,fitCat(sit(idle.time,this.id),this.id),this.seat)
    if(this.loaf)changeStance(p,fitCat(loaf(idle.time,this.id),this.id),this.loaf)
    p.breath=idle.breath
    this.look(p,dt,moving,idle)
    this.respond(p,dt,moving)
    this.leanIn(p,this.offer*(1-moving)*(1-this.affection))
    styleCat(p,this.id,t,this.style(moving,Math.max(this.seat,this.loaf)))
    if(this.exit){
      const w=smooth(.54,0,t-this.exitTime)
      blendCat(p,this.exit,w)
      if(!w)this.exit=null
    }
    return {pose:p,root:this.root}
  }
}
