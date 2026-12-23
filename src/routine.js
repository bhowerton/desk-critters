import catalog from '../desktop/behavior.cjs'
import { clamp } from './math.js'
import { randomFor } from './rhythm.js'

const favorites={
  stella:['patrol','herd','lookdown','cursortug','beg'],
  molly:['track','butterfly','frisbee','fetch','dig'],
  lady:['beg','blanket','itch','focus','shake'],
  dutch:['sock','fetch','toybed','tug','shake'],
  clementine:['push','ambush','paper','tailspin','laser'],
  clio:['hunt','birdwatch','moth','bag','box'],
  blueboy:['box','supervise','ball','sprawl','drink']
}
export const activityRate=b=>b.reduced?.55:b.activity==='low'?.6:b.activity==='high'?1.65:1
export const napRate=b=>b.sleep==='more'?.65:b.sleep==='less'?1.65:1
const rare=(group,id)=>group==='Surprises'||['stick','destroy','howl'].includes(id)

// These are short-lived motivations, never obligations. A pet that has
// been left alone can rest and feed itself without accumulating penalties.
export class Routine {
  constructor(id,seed){
    this.roll=randomFor(id+'-routine',seed)
    this.energy=this.roll(.54,.87)
    this.affection=this.roll(.2,.5)
    this.curiosity=this.roll(.25,.8)
    this.sociability=this.roll(.28,.76)
    this.comfort=.6
    this.hunger=this.roll(.05,.34)
    this.boredom=this.excitement=0
    this.next=this.roll(27,72)
    this.zoomAfter=this.roll(60,144)
    this.rareAfter=this.roll(140,410)
    this.recent=[]
  }
  update(p,dt){
    const active=p.scene?.id||p.match?.social
    const running=active==='zoom'||active==='groupZoom'
    const play=!!p.match||!!p.motion?.chase||active==='fetch'
    const touching=p.hand||p.affection>.4
    const rest=p.sleep||active==='blanket'||active==='sharedNap'
    this.energy=clamp(this.energy+dt*(rest?.015:running?-.078:play?-.021:p.motion?-.007:.002))
    this.excitement=clamp(this.excitement+dt*(running?-.13:play||touching?.16:-.017))
    this.hunger=clamp(this.hunger+dt*(active==='eat'?-.25:.0018))
    this.boredom=clamp(this.boredom+dt*(active||play||touching||rest?-.14:.009))
    const watching=p.pointer?.until>p.time
    this.curiosity=clamp(this.curiosity+dt*(active?-.04:watching?.012:.004))
    this.sociability=clamp(this.sociability+dt*(p.match?-.13:.003))
    this.affection=clamp(this.affection+dt*(touching?-.27:.0026))
    this.comfort=clamp(this.comfort+dt*(rest||touching?.08:-.0017))
    if(!p.free||p.quiet||p.sinceTouch>22||p.time<this.next||p.explore||p.walkSoon||p.root.origin.z<-1)return
    const b=p.behavior,roll=this.roll
    this.next=p.time+roll(31,83)/activityRate(b)
    const pool=catalog.choices(p.id,b,!p.windows).filter(c=>c.id!=='potty'&&!this.recent.includes(c.id))
    const evening=p.cat&&p.hour>=18&&p.hour<22
    const weights=pool.map(({id,group})=>{
      if(id==='zoom'){
        if(p.time<this.zoomAfter||this.energy<.46)return 0
        return (b.zoomies==='often'?14:3)*(this.energy+this.excitement+(evening?.65:0))
      }
      if(rare(group,id))
        return b.surprises&&p.time>=this.rareAfter?.7:0
      if(id==='eat')return this.hunger**3*28
      if(id==='blanket'&&p.sleepy)return 6
      if(id==='beg')return this.affection**2*8
      const drive=group==='Play'?this.energy+this.excitement:group==='Explore'?this.curiosity:
        group==='Mischief'?this.boredom:1-this.comfort
      return (.17+drive)*(favorites[p.id].includes(id)?4:1)
    })
    let n=roll(0,weights.reduce((a,b)=>a+b,0))
    const choice=pool[weights.findIndex(w=>(n-=w)<0)]
    if(!choice)return
    if(choice.id==='zoom')this.zoomAfter=p.time+(b.zoomies==='often'?65:205)
    if(rare(choice.group,choice.id))this.rareAfter=p.time+roll(360,850)
    this.recent=[choice.id,...this.recent.slice(0,3)]
    p.wish={action:choice.id,spontaneous:true}
  }
}
