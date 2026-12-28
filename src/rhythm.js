import { mix, peak, smooth, tau } from './math.js'

// Each pet keeps a separate stream. A fixed seed can replay a Studio take,
// and a change in one pet's plans won't consume another pet's next draw.
export function randomFor(id,seed=Math.random()*4294967296){
  let state=seed>>>0
  for(const letter of id)state=Math.imul(state^letter.charCodeAt(0),16777619)
  return (lo=0,hi=1)=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return mix(lo,hi,state/4294967296)
  }
}

// Rest and pace are multipliers. Sit and trot are probabilities per outing.
// Repeated gestures are the ones this particular pet favors.
export const habits={
  stella:{pace:1,rest:1,sit:.73,trot:.18,first:[5.4,8.5],stretch:[5,13],breath:3.63,
    gestures:['listen','listen','look','sniff','pant']},
  molly:{pace:1.11,rest:.73,sit:.43,trot:.64,first:[2.8,5.1],stretch:[45,73],breath:3.16,
    gestures:['sniff','sniff','look','listen','pant']},
  lady:{pace:.91,rest:1.19,sit:.82,trot:.12,first:[9.1,13.6],stretch:[19,35],breath:3.94,
    gestures:['look','look','listen','sniff','wag','wag','pant']},
  dutch:{pace:1.02,rest:.93,sit:.69,trot:.51,first:[6.3,10.5],stretch:[34,58],breath:3.51,
    gestures:['look','listen','listen','sniff','wag','wag','pant','pant']},
  ziggy:{pace:1.23,rest:.81,sit:.61,trot:.72,first:[3.6,7.1],stretch:[23,41],breath:2.74,
    gestures:['listen','listen','listen','look','sniff','wag','pant']},
  clementine:{pace:1.02,tempo:1,rest:1,sit:.66,trot:.22,first:[4.5,11.3],breath:2.63,
    gestures:['look','look','listen','flick']},
  clio:{pace:.87,tempo:.91,rest:1.32,sit:.89,trot:.11,first:[12.5,17.2],breath:3.31,
    gestures:['listen','flick','look','listen','flick']},
  blueboy:{pace:.8,tempo:.84,rest:1.45,sit:.82,trot:.15,first:[7.6,13],breath:3.89,
    gestures:['listen','look','look','flick','listen']}
}

// Draw at the boundaries of small actions, then ease through them. The two
// ears, eyelids and breath can keep going across a change of attention.
export class Idle {
  constructor(style,roll){
    this.style=style
    this.roll=roll
    this.phase=roll(0,tau)
    this.rate=style.pace*roll(.95,1.05)
    this.breath=tau/style.breath*roll(.94,1.06)
    this.blink=roll(.7,4.5)
    this.ear=roll(.5,4.5)
    this.side=roll()<.5?-1:1
    this.direction=1
    this.start=0
    this.duration=1
    this.end=roll(.35,2.9)
  }
  sample(t){
    const {roll,rate,style}=this
    if(t>this.blink+.9)this.blink=t+roll(1.15,4.7)/rate
    if(t>this.ear+.52){
      this.side=roll()<.5?-1:1
      this.ear=t+roll(.81,5.65)/rate
    }
    if(t>=this.end){
      const choices=style.gestures.filter(name=>name!==this.kind)
      this.kind=choices[Math.floor(roll(0,choices.length))]
      this.direction=roll()<.5?-1:1
      this.amount=roll(.69,1.12)
      this.start=t
      this.duration=roll(1.24,3.2)/rate
      this.end=t+this.duration+roll(1.1,4.33)/rate
    }
    const u=(t-this.start)/this.duration
    const weight=this.kind?smooth(0,.26,u)*smooth(1,.62,u)*this.amount:0
    const flick=peak((t-this.ear)/.117)-.35*peak((t-this.ear-.18)/.12)
    const listen=this.kind==='listen'?weight:0
    const look=this.kind==='look'?weight:0
    const sniff=this.kind==='sniff'?weight:0
    const wag=this.kind==='wag'?weight:0
    return {
      time:t*rate+this.phase,breath:Math.sin(t*this.breath+this.phase),
      blink:this.blink,side:this.direction,listen,look,sniff,wag,
      pant:this.kind==='pant'?weight:0,flick:this.kind==='flick'?weight:0,
      left:this.side<0?flick:0,right:this.side>0?flick:0
    }
  }
}
