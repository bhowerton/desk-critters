const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {isLargeDog}=require('./roster.cjs')

// Three presses close together mean someone is typing. A lone shortcut
// doesn't send anyone walking. Ten quiet seconds end it.
const presses=3,within=2,quiet=10
const limit=(x,low,high)=>Math.max(low,Math.min(high,x))
// Leave as much space at the screen edge as a sit or a plume needs.
const margin=id=>id==='blueboy'?110:88
const height=100,half=60

// Choose where the pets in front of a window should wait. Positions are in
// rig units from the middle of the display. Beside the window is best. When
// it reaches the edge, the outer fifth will do. Pets keep their order, so
// nobody has to walk through a neighbor, and those already clear stay put.
function makeWay(views,area,rect,size){
  if(!(rect?.width>0&&rect.height>0))return {}
  const width=area.width/size
  const low=(rect.x-area.x)/size-width/2,high=low+rect.width/size
  if(high<=-width/2||low>=width/2)return {}
  const pets=Object.keys(views).filter(id=>{
    const {display,depth}=views[id]
    const feet=area.y+area.height+(depth||0)*size
    return display===area.id&&rect.y<feet-10&&rect.y+rect.height>feet-height*size+10
  }).sort((a,b)=>views[a].x-views[b].x||a.localeCompare(b))
  if(!pets.length)return {}
  const edge=Math.max(0,width/2-Math.max(...pets.map(margin)))
  const from=Math.max(low,-width/2),to=Math.min(high,width/2)
  const inset=(to-from)*.2
  const left=low-half>=-edge?low-half:Math.max(-edge,from+inset)
  const right=high+half<=edge?high+half:Math.min(edge,to-inset)
  const wide=pets.some(id=>isLargeDog(id)||id==='blueboy')
  const gap=Math.min(wide?115:94,2*edge/Math.max(1,pets.length-1))
  // Send each pet to the nearer side, then even things out if one is full.
  const holds=space=>Math.max(1,Math.floor(Math.max(0,space)/gap+1.001))
  const leftRoom=holds(left+edge),rightRoom=holds(edge-right)
  let split=pets.filter(id=>views[id].x-left<=right-views[id].x).length
  const crowd=()=>[split-leftRoom,pets.length-split-rightRoom]
  for(let [l,r]=crowd();l>0&&l>r+1;[l,r]=crowd())split--
  for(let [l,r]=crowd();r>0&&r>l+1;[l,r]=crowd())split++
  const marks={}
  // Work outwards from the window, mirroring the right side. Only a full
  // side spills back in front of it.
  const place=(group,bound,side)=>{
    let next=bound
    const spots=group.map(id=>{
      const spot=Math.min(next,views[id].x*side)
      next=spot-gap
      return spot
    })
    let floor=-edge
    for(let i=spots.length-1;i>=0;i--){
      spots[i]=Math.max(spots[i],floor)
      floor=spots[i]+gap
      marks[group[i]]=limit(spots[i],-edge,edge)*side
    }
  }
  place(pets.slice(0,split).reverse(),left,1)
  place(pets.slice(split),-right,-1)
  return marks
}

// Hears only how many keys went down and where the front window is.
class Room {
  constructor(send){
    this.send=send
    this.recent=[]
    this.spared=new Set()
    this.marks={}
    this.last=-Infinity
    this.active=false
  }
  typed(count,rect,now){
    if(!(count>0))return
    this.last=now
    this.rect=rect
    this.recent=[...this.recent.filter(key=>now-key.at<within),{at:now,count}]
    if(this.recent.reduce((n,key)=>n+key.count,0)>=presses)this.active=true
  }
  // Decide once for each window and group of pets. Choosing again from
  // positions partway through a walk could turn a pet around.
  update(now,views,areas,size){
    if(!this.active)return
    if(now-this.last>=quiet)return this.release()
    const ids=Object.keys(views).filter(id=>!this.spared.has(id)).sort()
    const box=this.rect&&['x','y','width','height'].map(key=>Math.round(this.rect[key]/12))
    const key=JSON.stringify([box,size,areas.map(a=>[a.id,a.x,a.y,a.width,a.height]),ids.map(id=>[id,views[id].display])])
    if(key!==this.key){
      this.key=key
      const free=Object.fromEntries(ids.map(id=>[id,views[id]]))
      const marks=Object.assign({},...areas.map(area=>makeWay(free,area,this.rect,size)))
      for(const id of Object.keys(this.marks))if(!Object.hasOwn(marks,id))this.send(id,null)
      this.marks=marks
    }
    for(const [id,x] of Object.entries(this.marks))this.send(id,x)
  }
  // Someone who reaches for a pet while typing decides where it goes.
  spare(id){
    if(!this.active)return
    this.spared.add(id)
    if(Object.hasOwn(this.marks,id))this.send(id,null)
    delete this.marks[id]
  }
  release(){
    for(const id of Object.keys(this.marks))this.send(id,null)
    this.marks={}
    this.recent=[]
    this.spared.clear()
    this.key=null
    this.active=false
  }
}

function followTyping(executable,onTyped,onEnd){
  const child=spawn(executable,['typing'],{stdio:['ignore','pipe','ignore']})
  const lines=createInterface({input:child.stdout})
  lines.on('line',line=>{
    const [count,x,y,width,height]=line.split(' ').map(Number)
    if([count,x,y,width,height].every(Number.isFinite))onTyped(count,{x,y,width,height})
  })
  child.on('error',onEnd)
  child.on('exit',onEnd)
  return ()=>{
    child.off('exit',onEnd)
    lines.close()
    child.kill()
  }
}
module.exports={makeWay,Room,followTyping,quiet}
