const {walkDue}=require('./events.cjs')
const minute=60000

// One invitation a day, with one optional second try. Nothing here records
// whether a walk happened, and ignoring the leash has no consequences.
class Walks {
  constructor(){
    this.asked=this.snoozed=this.out=null
    this.changed=0
  }
  // A reminder that has just been set or moved shouldn't fire for a time
  // that had already passed when it was chosen.
  reset(now){
    this.changed=now
    this.snoozed=null
  }
  due(options,date){
    const now=+date
    if(this.snoozed!=null){
      if(options.walkHour===null||now>this.snoozed+180*minute)this.snoozed=null
      else if(now>=this.snoozed&&!options.quiet)return {again:true}
    }
    const day=walkDue(options,date,this.changed)
    return day&&{day,again:false}
  }
  ask(id,now,again=false){
    this.snoozed=this.out=null
    this.asked={id,at:now,again}
  }
  // The menus offer an answer for half an hour after the leash arrives.
  expire(now){
    if(!this.asked||now-this.asked.at<30*minute)return false
    this.asked=null
    return true
  }
  reply(choice,now){
    const {id,again}=this.asked
    this.asked=null
    if(choice==='go')this.out={id,at:now,away:false}
    else if(!again)this.snoozed=now+10*minute
  }
  leave(){if(this.out)this.out.away=true}
  // Returns the dog who should say hello once someone has been away.
  returned(idle,now){
    if(!this.out)return null
    if(now-this.out.at>240*minute)this.out=null
    else if(idle>=240)this.leave()
    else if(this.out.away&&idle<30){
      const {id}=this.out
      this.out=null
      return id
    }
    return null
  }
}
module.exports={Walks}
