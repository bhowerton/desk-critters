// Positions and widths are in rig centimetres. The same choreography runs
// in two independent desktop windows and on one shared stage in Studio.
const playDuration=10.2
const ids=['stella','molly']
const other=id=>id==='molly'?'stella':'molly'
const limit=(x,low,high)=>Math.max(low,Math.min(high,x))

function formation(width,stellaX,mollyX,leader='molly'){
  const left=stellaX<=mollyX?'stella':'molly'
  const direction=leader===left?-1:1
  const edge=Math.max(0,width/2-130)
  const distance=Math.min(218,edge*1.58)
  const run=distance<74?0:distance*direction
  const center=limit((stellaX+mollyX)/2-run/2,-edge-Math.min(0,run),edge-Math.max(0,run))
  const plan={}
  for(const id of ids){
    const facing=id===left?1:-1
    plan[id]={x:center-facing*62,yaw:facing===1?0:180,leader:leader===id,run}
  }
  return plan
}

// Rendezvous first, then start from a common clock. Neither renderer runs
// ahead if its partner needs an extra turn or has to wake from a nap.
class Pair {
  constructor(send){
    this.send=send
    this.views={}
    this.leader='molly'
    this.next=Infinity
    this.serial=0
  }
  enable(now){
    this.views={}
    this.next=now+16
  }
  stop(now){
    if(this.session)for(const id of ids)this.send(id,'stop-play',this.session.token)
    this.session=null
    this.next=now+155+Math.random()*105
  }
  begin(now,manual=false){
    const {stella,molly}=this.views
    if(this.session||!stella||!molly||stella.display!==molly.display)return false
    if(!manual&&(!stella.free||!molly.free||now<this.next||
      now-Math.min(stella.at,molly.at)>1))return false
    const marks=formation(Math.min(stella.width,molly.width),stella.x,molly.x,this.leader)
    const token=++this.serial
    this.session={token,deadline:now+45,manual}
    for(const id of ids)this.send(id,'meet',{...marks[id],token})
    return true
  }
  report(id,view,now,quiet=false){
    const peer=this.views[other(id)]
    this.views[id]={...view,at:now}
    if(!peer)return
    const together=peer.display===view.display
    const left=view.x===peer.x?id==='stella':view.x<peer.x
    this.send(id,'neighbor',together?{x:peer.x,depth:peer.depth,left}:null)
    const session=this.session
    if(!session){
      if(!quiet&&together)this.begin(now)
      return
    }
    if(!together||now>session.deadline||view.interrupted===session.token){
      this.stop(now)
    }else if(session.started==null&&view.waiting===session.token&&peer.waiting===session.token){
      session.started=now+.14
      session.deadline=session.started+playDuration+1.5
      this.next=session.deadline+155+Math.random()*105
      this.leader=other(this.leader)
      for(const name of ids)this.send(name,'play',{token:session.token,at:session.started})
    }else if(view.done===session.token&&peer.done===session.token){
      this.session=null
    }
  }
}

module.exports={Pair,formation,playDuration}
