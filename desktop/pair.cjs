// Positions and widths are in rig centimetres. The same choreography runs
// in independent desktop windows and on one shared stage in Studio.
const {isDog,isCat,isLargeDog}=require('./roster.cjs')
const playDuration=10.2
const swatDuration=2.86
const limit=(x,low,high)=>Math.max(low,Math.min(high,x))
function onDisplay(views,display){
  return Object.keys(views).filter(key=>views[key].display===display)
    .sort((a,b)=>views[a].x-views[b].x||a.localeCompare(b))
}

// Give each pet a stretch of floor in the order they were placed. Reserve
// the space between walking routes for noses, tails and the cat's spring.
function territory(id,views){
  const {display,width}=views[id]
  const here=onDisplay(views,display)
  if(here.length<2||here.length===2&&here.every(isDog))return null
  const large=here.some(isLargeDog)||here.includes('blueboy')
  const edge=Math.max(0,width/2-(large?84:68))
  const gap=Math.min(large?115:94,2*edge/(here.length-1))
  const span=(2*edge-gap*(here.length-1))/here.length
  const i=here.indexOf(id)
  const left=views[here[i-1]],right=views[here[i+1]]
  const others=here.filter(key=>key!==id).map(key=>views[key])
  const lo=-edge+i*(span+gap),hi=lo+span
  // On a wide display a pet may still be sitting near the center while
  // the first walk starts. Leave room until she has moved away.
  const center=limit(views[id].x,lo,hi)
  // Reserve both ends of a walk while the pet is getting up and turning.
  // A cat spring can extend past her lane on a narrow display, so expose
  // the safe landing interval separately from the ordinary walking lane.
  const before=left?Math.max(left.x,left.goal??left.x):-Infinity
  const after=right?Math.min(right.x,right.goal??right.x):Infinity
  const cat=[left,right].find(v=>v&&v===views.clementine&&v.free)
  return {
    lo:limit(before+gap,lo,center),
    hi:limit(after-gap,center,hi),
    clearLo:before+Math.min(gap,89),clearHi:after-Math.min(gap,89),
    others:others.map(v=>v.x),leaving:others.some(v=>v.leaving),
    cat:cat&&{x:cat.x,depth:cat.depth}
  }
}

function formation(width,leftX,rightX,leader='molly',ids=['stella','molly']){
  const left=leftX<=rightX?ids[0]:ids[1]
  const large=ids.some(isLargeDog)
  const direction=leader===left?-1:1
  const edge=Math.max(0,width/2-(large?158:130))
  const distance=Math.min(218,edge*1.58)
  const run=distance<74?0:distance*direction
  const center=limit((leftX+rightX)/2-run/2,-edge-Math.min(0,run),edge-Math.max(0,run))
  const plan={}
  for(const id of ids){
    const facing=id===left?1:-1
    plan[id]={x:center-facing*(large?72:62),yaw:facing===1?0:180,leader:leader===id,run}
  }
  return plan
}

// With more pets on the floor, bow within each lane. Fan the dogs
// towards the middle without crossing anyone's path.
function groupMarks(ids,views,leader){
  const marks={}
  for(const [i,id] of ids.entries()){
    const {lo,hi}=territory(id,views)
    const yaw=i===0?30:i===ids.length-1?150:ids.length===3?90:77+26*(i-1)/(ids.length-3)
    marks[id]={x:(lo+hi)/2,yaw,leader:id===leader,run:0}
  }
  return marks
}

// Measure from the spine. A lowered dog's nose and an extended cat paw
// meet about 95 cm apart. Leave room for the large dogs' reach and tail.
// Ziggy has to come closer, but she notices him from as far away as anyone.
const reach=id=>isLargeDog(id)?104:id==='ziggy'?76:95
const notice=id=>Math.max(95,reach(id))

function swatMarks(id,views,swats,delay){
  const cat=views.clementine,dog=views[id]
  const side=dog.x>=cat.x?1:-1
  const gap=reach(id)
  const edge=Math.min(cat.width,dog.width)/2
  let end=edge-(isLargeDog(id)?84:68)
  const here=onDisplay(views,cat.display)
  const behind=here[here.indexOf(id)+side]
  if(behind)end=Math.min(end,side*views[behind].x-(isLargeDog(id)||isLargeDog(behind)?113:92))
  // Keep her on her own mark if possible. Allow a small sidestep when
  // someone has put the dog right against an edge.
  const start=Math.min(side*cat.x,end-gap-18)
  if(start<side*cat.x-27||start<56-edge)return null
  const depth=cat.depth
  return {
    clementine:{x:side*start,depth,yaw:side>0?6:174,swats},
    [id]:{x:side*(start+gap),depth,yaw:side>0?176:4,swats,delay,
      retreat:side*Math.min(64,end-start-gap)}
  }
}

// The planner also runs in Studio. Only send ordinary data to the renderers,
// so the decision to accept a game is made once, before anyone starts moving.
const socialActions={
  greetPair:'Say hello',invite:'Invite to play',sharedNap:'Nap together',
  groupZoom:'Contagious zoomies',herdPair:'Round up the critters',
  watchTogether:'Watch a butterfly',standoff:'Staring contest',
  groomPair:'Groom a friend',stalkPair:'Sneak up on a friend',
  stealPair:'Steal the yarn',tugPair:'Tug of war',wrestle:'Play wrestle',
  sneezePair:'Surprise sneeze',rollPair:'Roll over in a nap',
  followPair:'Follow another cat',cursorPair:'Watch the cursor together'
}
const socialDurations={
  greetPair:5.4,invite:8,sharedNap:16,groupZoom:8.4,herdPair:8,
  watchTogether:7,standoff:7,groomPair:7.4,stalkPair:6.5,
  stealPair:6.5,tugPair:7.5,wrestle:7.5,sneezePair:4.4,
  rollPair:12.8,followPair:7.6,cursorPair:5.4
}
const groups=['sharedNap','groupZoom','watchTogether','herdPair','sneezePair','cursorPair']
const catGames=['groomPair','stalkPair','stealPair','followPair']
const dogGames=['wrestle','tugPair']
const signature={herdPair:'stella',rollPair:'lady',followPair:'clio'}
function compatible(action,id){
  if(catGames.includes(action))return isCat(id)
  if(dogGames.includes(action))return isDog(id)
  return true
}
function socialChoices(id,ids){
  return Object.keys(socialActions).filter(action=>
    (!signature[action]||id===signature[action])&&compatible(action,id)&&
    ids.some(peer=>peer!==id&&compatible(action,peer)))
}

// Favorite activities, including which pet usually initiates the exchange.
// Other combinations have quieter defaults. A second invitation can get
// a different response even when the same two pets are next to each other.
const bonds=[
  ['stella','molly','herdPair',.58],['stella','clementine','standoff',.22],
  ['dutch','clementine','invite',.32],['dutch','blueboy','invite',.12],
  ['lady','dutch','wrestle',.91],['clio','lady','sharedNap',.88],
  ['molly','blueboy','greetPair',.36],['clementine','clio','stalkPair',.79],
  ['blueboy','clementine','stealPair',.65],['blueboy','clio','groomPair',.85],
  ['ziggy','dutch','tugPair',.86],['ziggy','molly','wrestle',.79],
  ['ziggy','clementine','watchTogether',.41]
]
const bond=(a,b)=>bonds.find(([x,y])=>a===x&&b===y||a===y&&b===x)
const extent=id=>id==='blueboy'?110:isLargeDog(id)?84:id==='ziggy'?52:isDog(id)?68:56
const nose=id=>id==='blueboy'?43:id==='clio'?29:isCat(id)?33:id==='ziggy'?39:isLargeDog(id)?64:58
function pointerFor(ids,views){
  const recent=ids.map(id=>views[id]).filter(v=>Number.isFinite(v.pointer?.x)&&Number.isFinite(v.pointer?.y))
  return recent.sort((a,b)=>b.at-a.at)[0]?.pointer
}

function socialMarks(ids,views,action,leader){
  const first=views[ids[0]],here=onDisplay(views,first.display)
  const before=views[here[here.indexOf(ids[0])-1]],after=views[here[here.indexOf(ids.at(-1))+1]]
  const width=Math.min(...ids.map(id=>views[id].width))
  const edge=width/2-Math.max(...ids.map(extent))
  const lo=before?Math.max(-edge,Math.max(before.x,before.goal??before.x)+124):-edge
  const hi=after?Math.min(edge,Math.min(after.x,after.goal??after.x)-124):edge
  const count=ids.length,room=hi-lo
  const group=groups.includes(action),zoom=action==='groupZoom'
  const gap=group?Math.min(room/(count-1),action==='sharedNap'?98:zoom?120:134):
    action==='rollPair'?70:action==='followPair'?115:
    nose(ids[0])+nose(ids[1])+(action==='tugPair'?23:action==='groomPair'?-5:action==='stalkPair'||action==='stealPair'?12:7)
  if(room<gap*(count-1)-.01||gap<49)return null
  const compact=group&&gap<114
  const center=limit((first.x+views[ids.at(-1)].x)/2,lo+gap*(count-1)/2,hi-gap*(count-1)/2)
  const index=ids.indexOf(leader)
  // A single gallop reads better than seven tiny steps. Give the leader
  // and its closest neighbors first use of any extra space. Pets outside
  // the running lanes can still answer with bounces in place.
  const spare=Math.max(0,room-(count-1)*gap)
  const runners=zoom?Math.min(count,Math.floor(spare/112)):0
  const sprint=runners?Math.min(400,spare/runners):0
  const start=limit(index-Math.floor(runners/2),0,count-runners)
  let lane=(hi+lo-(count-1)*gap-runners*sprint)/2
  const marks={}
  for(const [i,id] of ids.entries()){
    const side=i<(count-1)/2?1:-1
    const distance=Math.abs(i-index)
    let x=center+(i-(count-1)/2)*gap
    let yaw=side>0?0:180
    let run=0
    if(action==='rollPair'){
      yaw=90-side*8
    }else if(action==='followPair'){
      // Clio trails her friend without crossing their path. Keep the
      // entire trip inside the space between any unrelated neighbors.
      run=Math.min(142,spare)
      yaw=index===0?0:180
      x=(lo+hi)/2+(i-.5)*gap+(index===0?-1:1)*run/2
    }else if(zoom&&!compact){
      run=i>=start&&i<start+runners?sprint:0
      x=lane+(side===1?0:run)
      lane+=gap+run
      if(!run)yaw=side>0?43:137
    }else if(group){
      const tilt=compact?Math.max(48,95-gap*.39):37
      yaw=90+((i/(count-1))-.5)*2*(90-tilt)
      if(action==='herdPair'){
        const spread=2*i/(count-1)-1
        run=Math.abs(spread)*Math.min(174,center-gap*(count-1)/2-lo,hi-center-gap*(count-1)/2)
        if(run>=14){
          x-=run*side
          yaw=side>0?5:175
        }else run=0
      }
    }
    const peer=group?leader:ids[1-i]
    marks[id]={social:action,x,yaw,side,run,leader:id===leader,peer,
      depth:0,joinAfter:.23*distance,delay:Math.min(1.8,distance*.44),
      center,slot:i,accepted:true,toys:ids.every(key=>views[key].behavior?.toys!==false)}
  }
  // The rope hangs between the two noses, nearer to a smaller dog.
  if(action==='tugPair')for(const mark of Object.values(marks))mark.grip=(nose(ids[0])-nose(ids[1]))/2
  if(action==='watchTogether')for(const mark of Object.values(marks))mark.butterflyX=marks[leader].x
  if(action==='cursorPair'){
    const pointer=pointerFor(ids,views)
    for(const mark of Object.values(marks)){
      mark.pointer=pointer
      mark.yaw=90+limit(((mark.x-(pointer?.x??center))/width)*90,-47,47)
    }
  }
  return marks
}

// A manual game between two pets who aren't neighbors needs a clear stage.
// The rest of the household gathers on either side and watches. Automatic
// play always stays local and won't wake a spectator to make room.
function spectatorMarks(here,ids,views,action,leader){
  const width=views[leader].width
  const audience=here.filter(id=>!ids.includes(id))
  const party=Object.fromEntries(ids.map(id=>[id,views[id]]))
  const marks=socialMarks(ids,party,action,leader)
  if(!marks)return null
  const radius=(marks[ids[1]].x-marks[ids[0]].x)/2
  const left=Math.floor(audience.length/2)
  const reserved=action==='followPair'?Math.min(120,Math.max(0,width-216-radius*2-audience.length*70)):0
  const gap=Math.min(112,(width-216-radius*2-reserved)/audience.length)
  if(gap<52)return null
  const center=(left-audience.length/2)*gap
  for(const [index,id] of ids.entries()){
    marks[id].center=center
    marks[id].x=center+(index?radius:-radius)
    if(action==='followPair'){
      marks[id].run=reserved
      marks[id].x+=(marks[id].yaw===0?-1:1)*reserved/2
    }
    marks[id].joinAfter+=1
  }
  for(const [slot,id] of audience.entries()){
    const side=slot<left?1:-1
    const offset=side===1?left-slot:slot-left+1
    marks[id]={social:action,watch:true,slot,side,center,delay:.18*offset,
      x:center-side*(radius+reserved/2+offset*gap),yaw:90-side*13,depth:0}
  }
  return marks
}

// Rendezvous first, then start from a common clock. Wait for everyone
// taking part, even if one needs an extra turn or has to wake from a nap.
class Pair {
  constructor(send,random=Math.random){
    this.send=send
    this.random=random
    this.near=new Set()
    this.swatAfter=0
    this.views={}
    this.leader='molly'
    this.next=Infinity
    this.serial=0
  }
  enable(now,active){
    this.views={}
    this.near.clear()
    this.active=active
    this.next=active.filter(isDog).length>1?now+14+this.random()*9:Infinity
    this.socialAfter=now+72
    this.lastSocial=null
    this.reunion=null
  }
  stop(now){
    if(this.session)for(const id of this.session.ids)this.send(id,'stop-play',this.session.token)
    if(this.session?.social)this.socialAfter=now+65
    else if(!this.session?.swats)this.next=now+155+this.random()*105
    this.session=null
  }
  // Roll once per approach, never once per frame. A wider exit radius
  // prevents a dog hovering near the boundary from triggering repeats.
  considerSwat(now){
    const views=this.views,cat=views.clementine
    if(!cat)return
    const here=onDisplay(views,cat.display),i=here.indexOf('clementine')
    const neighbors=[here[i-1],here[i+1]].filter(isDog)
    for(const id of this.near)if(!neighbors.includes(id))this.near.delete(id)
    for(const id of neighbors){
      const dog=views[id]
      const distance=Math.abs(dog.x-cat.x),height=Math.abs(dog.depth-cat.depth)
      if(distance>notice(id)+20||height>37)this.near.delete(id)
      if(this.near.has(id)||distance>notice(id)+3||height>19)continue
      if(!dog.canReact||!cat.canReact||now-Math.min(cat.at,dog.at)>.65)continue
      if([dog,cat].some(v=>v.behavior?.social===false||v.behavior?.mischief===false||v.behavior?.reduced))continue
      this.near.add(id)
      if(now<this.swatAfter||this.random()>=.48)continue
      const swats=this.random()<.57?2:3
      const marks=swatMarks(id,views,swats,this.random()<.83?.055:.37)
      if(!marks)continue
      const token=++this.serial
      this.swatAfter=now+32+this.random()*25
      this.next=Math.max(this.next,now+16)
      this.session={token,deadline:now+10,ids:['clementine',id],swats}
      for(const key of this.session.ids)this.send(key,'meet',{...marks[key],token})
      return
    }
  }
  beginSocial(now,action,id,manual=true,partner){
    const views=this.views
    if(this.session||!views[id])return false
    const here=onDisplay(views,views[id].display)
    if(!socialChoices(id,here).includes(action))return false
    const at=here.indexOf(id)
    const near=key=>Math.abs(here.indexOf(key)-at)
    const candidates=here.filter(key=>key!==id&&compatible(action,key))
    candidates.sort((a,b)=>near(a)-near(b)||
      Number(bond(id,b)?.[2]===action)-Number(bond(id,a)?.[2]===action))
    const peer=partner??candidates[0]
    const ids=groups.includes(action)?here:here.filter(key=>key===id||key===peer)
    if(!manual&&ids.some(key=>{
      const v=views[key],b=v.behavior
      return !v.free||now-v.at>1||b?.social===false||b?.reduced||
        action==='groupZoom'&&b?.zoomies==='off'||
        ['sneezePair','stealPair','rollPair','followPair','cursorPair'].includes(action)&&b?.surprises===false||
        action==='cursorPair'&&b?.follow==='off'||
        ['stalkPair','stealPair','sneezePair'].includes(action)&&b?.mischief===false||
        ['watchTogether','tugPair','stealPair'].includes(action)&&b?.toys===false
    }))return false
    if(!manual&&action==='cursorPair'&&!pointerFor(ids,views))return false
    let marks=groups.includes(action)||near(peer)===1?socialMarks(ids,views,action,id):null
    if(!marks&&manual&&ids.length<here.length)marks=spectatorMarks(here,ids,views,action,id)
    if(!marks)return false
    if(action==='invite'){
      const chance=(bond(id,peer)?.[3]??.62)+.4*((views[peer].sociability??.5)-.5)
      const accepted=this.random()<limit(chance,.08,.96)
      for(const key of ids)marks[key].accepted=accepted
    }
    const token=++this.serial
    this.session={token,deadline:now+45,manual,ids:Object.keys(marks),leader:id,social:action}
    this.lastSocial=action
    for(const key of this.session.ids)this.send(key,'meet',{...marks[key],token})
    return true
  }
  considerSocial(now,display){
    if(now<this.socialAfter||this.active.some(id=>!this.views[id]))return
    const views=this.views,here=onDisplay(views,display)
    if(here.length<2)return
    const options=[]
    for(let i=1;i<here.length;i++){
      const a=here[i-1],b=here[i]
      if(!views[a].free||!views[b].free)continue
      const favorite=bond(a,b)
      const first=favorite?.[0]??(this.random()<.5?a:b)
      const add=(action,weight=1,leader=first)=>{
        if(action!==this.lastSocial)options.push({action,first:leader,second:leader===a?b:a,weight})
      }
      const energy=((views[a].energy??.55)+(views[b].energy??.55))/2
      const play=energy>.31
      if(favorite&&(play||!['wrestle','stalkPair','herdPair'].includes(favorite[2])))add(favorite[2],4)
      add('greetPair',2)
      add('sharedNap',energy<.42?6:.6)
      add('standoff')
      add('watchTogether')
      add('sneezePair',.18)
      add('cursorPair',.42)
      if(a==='lady'||b==='lady')add('rollPair',.6,'lady')
      if(isCat(a)&&isCat(b)&&(a==='clio'||b==='clio'))add('followPair',.95,'clio')
      if(play){
        add('invite',2)
        add('groupZoom',views[first].behavior?.zoomies==='often'?4:1)
        if(isCat(a)&&isCat(b))add('groomPair')
        if(isDog(a)&&isDog(b))add('tugPair')
      }
    }
    // Choose once at a decision boundary. Busy groups don't prevent two
    // free neighbors from greeting each other while the others sleep.
    if(!options.length)return
    this.socialAfter=now+7
    let draw=this.random()*options.reduce((n,option)=>n+option.weight,0)
    const choice=options.find(option=>(draw-=option.weight)<0)??options.at(-1)
    const {first,second,action}=choice
    this.beginSocial(now,action,first,false,second)
  }
  begin(now,manual=false,display){
    const views=this.views
    if(this.session||!manual&&now<this.next||this.active.some(id=>!views[id]))return false
    const dogs=this.active.filter(isDog)
    if(dogs.length<2)return false
    const here=onDisplay(views,display??views[dogs[0]].display)
    const ids=here.filter(isDog)
    if(ids.length<2||manual&&ids.length!==dogs.length)return false
    if(!manual&&ids.some(id=>!views[id].free||now-views[id].at>1||
      views[id].behavior?.social===false||views[id].behavior?.reduced))return false
    const leader=ids.includes(this.leader)?this.leader:ids[0]
    const [a,b]=ids.map(id=>views[id])
    const marks=here.length>2?groupMarks(ids,views,leader):
      formation(Math.min(a.width,b.width),a.x,b.x,leader,ids)
    const token=++this.serial
    this.session={token,deadline:now+45,manual,ids,leader}
    // Let the invitation travel down the line. Keep the chase clock
    // shared, but give each dog time to notice the others and join in.
    const replies=ids.filter(id=>id!==leader)
    if(replies.length>1&&this.random()<.5)replies.reverse()
    for(const [i,id] of replies.entries()){
      marks[id].reply=i+1
      marks[id].joinAfter=(.48+.97*i+.43*this.random())*(manual?.52:1)
    }
    for(const id of ids)this.send(id,'meet',{...marks[id],token})
    return true
  }
  report(id,view,now,quiet=false){
    const previous=this.views[id]
    this.views[id]={...view,at:now}
    const lane=territory(id,this.views)
    this.send(id,'territory',lane)
    if(isDog(id)){
      const here=onDisplay(this.views,view.display)
      const peer=!lane&&this.views[here.find(key=>key!==id)]
      this.send(id,'neighbor',peer?{x:peer.x,depth:peer.depth,left:here[0]===id,leaving:peer.leaving}:null)
    }
    const session=this.session
    if(!session){
      if(!quiet){
        if(previous&&previous.display!==view.display&&view.behavior?.social!==false){
          this.reunion={id,display:view.display,until:now+12}
        }
        if(this.reunion?.id===id){
          // A crossing is reported during the trip. Wait until all four
          // paws are on the new display before approaching a neighbor.
          if(this.reunion.until<now||this.reunion.display!==view.display||
            this.beginSocial(now,'greetPair',id,false))this.reunion=null
        }
        if(this.session)return
        this.considerSwat(now)
        if(!this.session&&isDog(id))this.begin(now,false,view.display)
        if(!this.session)this.considerSocial(now,view.display)
      }
      return
    }
    const {ids,leader,token}=session
    if(!ids.includes(id))return
    const party=ids.map(key=>this.views[key])
    if(party.some(v=>v.display!==view.display)||now>session.deadline||view.interrupted===token){
      this.stop(now)
    }else if(session.started==null&&party.every(v=>v.waiting===token)){
      session.started=now+.14
      session.deadline=session.started+(socialDurations[session.social]??(session.swats?swatDuration:playDuration))+1.5
      if(session.social){
        const pace=this.views[leader].behavior?.activity
        this.socialAfter=session.deadline+(65+this.random()*65)*(pace==='high'?.62:pace==='low'?2:1)
        this.next=Math.max(this.next,session.deadline+35)
      }else if(!session.swats){
        this.next=session.deadline+155+this.random()*105
        this.leader=ids[(ids.indexOf(leader)+1)%ids.length]
      }
      for(const name of ids)this.send(name,'play',{token:session.token,at:session.started})
    }else if(party.every(v=>v.done===token)){
      this.session=null
    }
  }
}

module.exports={Pair,formation,playDuration,swatMarks,swatDuration,
  socialActions,socialDurations,socialChoices,socialMarks,socialGroups:groups}
