// Positions and widths are in rig centimetres. The same choreography runs
// in independent desktop windows and on one shared stage in Studio.
const {isDog,isLargeDog}=require('./roster.cjs')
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
    const yaw=i===0?30:i===ids.length-1?150:ids.length===3?90:i===1?77:103
    marks[id]={x:(lo+hi)/2,yaw,leader:id===leader,run:0}
  }
  return marks
}

// Measure from the spine. A lowered dog's nose and an extended cat paw
// meet about 95 cm apart. Leave room for the large dogs' reach and tail.
const reach=id=>isLargeDog(id)?104:95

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
  }
  stop(now){
    if(this.session)for(const id of this.session.ids)this.send(id,'stop-play',this.session.token)
    if(!this.session?.swats)this.next=now+155+this.random()*105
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
      if(distance>reach(id)+20||height>37)this.near.delete(id)
      if(this.near.has(id)||distance>reach(id)+3||height>19)continue
      if(!dog.canReact||!cat.canReact||now-Math.min(cat.at,dog.at)>.65)continue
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
  begin(now,manual=false,display){
    const views=this.views
    if(this.session||!manual&&now<this.next||this.active.some(id=>!views[id]))return false
    const dogs=this.active.filter(isDog)
    if(dogs.length<2)return false
    const here=onDisplay(views,display??views[dogs[0]].display)
    const ids=here.filter(isDog)
    if(ids.length<2||manual&&ids.length!==dogs.length)return false
    if(!manual&&ids.some(id=>!views[id].free||now-views[id].at>1))return false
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
        this.considerSwat(now)
        if(!this.session&&isDog(id))this.begin(now,false,view.display)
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
      session.deadline=session.started+(session.swats?swatDuration:playDuration)+1.5
      if(!session.swats){
        this.next=session.deadline+155+this.random()*105
        this.leader=ids[(ids.indexOf(leader)+1)%ids.length]
      }
      for(const name of ids)this.send(name,'play',{token:session.token,at:session.started})
    }else if(party.every(v=>v.done===token)){
      this.session=null
    }
  }
}

module.exports={Pair,formation,playDuration,swatMarks,swatDuration}
