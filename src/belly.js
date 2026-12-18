import { V, angles, mix, peak, rad, rotated, smooth } from './math.js'
import { feet } from './legs.js'
import { blinkAt, frame } from './gait.js'

const {sin,cos,PI}=Math
export const bellyClip={id:'belly',title:'Belly rub',duration:8.8,heading:12,dog:'lady'}

// Roll around the rib cage. Its centre travels along the floor as she
// turns onto one shoulder and then rocks back, paws still in the air.
export function rollFrame(angle){
  const turn=angles(0,0,angle)
  const pivot=V(0,13)
  const offset=pivot.clone().sub(rotated(pivot,turn))
  offset.z+=angle*.145
  return {turn,offset}
}

export function bellyRub(p,t){
  const phase=(a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t)
  const down=phase(.26,1.29,7.15,8.26)
  const haunch=phase(.54,1.52,6.92,8.02)
  const roll=phase(1.38,2.88,5.65,7.06)
  const supine=phase(2.64,3.83,4.62,5.94)
  const relax=phase(2.09,2.79,5.82,6.68)
  const rock=sin(t*5.35-.57)*relax
  const look=phase(.02,.42,1.31,1.92)+phase(6.17,6.89,8.24,8.78)
  p.bellyRoll=-123*roll-35*supine+7*rock
  p.hip.lerp(V(-17.95,12.04+.19*p.breath,1.1*rock),haunch)
  p.shoulder.lerp(V(17.82,13.51+.29*p.breath,-.38*rock),down)
  p.arc.y=.83*haunch
  p.back=angles(3.8*rock,-13*(down-haunch),-4*rock)
  p.front=angles(-2.4*rock,-18*(down-haunch),5*rock)
  p.neckLift+=down*(-67.3+6.4*relax)-1.7*rock
  p.neckYaw=11*look-3.65*relax
  p.headYaw=36*look-(23+29*supine)*relax
  p.headPitch+=-9-7*look-(29-24*supine)*relax+3.36*rock
  p.roll=-13*look-(68-36*supine)*relax-9*rock
  p.earL+=10*down+12*relax
  p.earR+=4*down+21*relax
  p.open=.27*look+.13*relax+.17*supine
  p.wag=14*sin(8.12*t)*down+11*rock
  p.blink=Math.max(blinkAt(t,.63,1.87,5.53,7.78),.87*phase(2.83,3.62,4.01,4.72))
  for(const [i,g] of p.legs.entries()){
    const {front,s}=feet[i]
    const delay=(i%2)*.23
    const start=front?.08:.68
    const step=phase(start+delay,start+.52+delay,7.84-start-delay,8.42-start-delay)
    const lift=sin(PI*step)
    const fold=phase(1.66+.11*s,2.61+.12*s,5.85+.19*s,6.72+.12*s)
    const twitch=relax*(sin(t*5.23+i*1.72)+.57*cos(t*8.2+i))
    const kick=peak((t-(s>0?4.63:3.32))/.32)
    g.foot.lerp(V(front?39.81+s*1.6:-7.36-s*1.54,2.6,s*(front?8.57:9.51)),step)
    g.foot.y+=lift*(front?3:4.8)
    g.angle+=step*(front?68:71)
    g.toe=-lift*16
    if(!step)continue
    // Tuck the front paws back against the chest. Let the hind legs
    // splay as her weight comes off them, with a small alternating kick.
    const knee=front?V(13.7+s,4.65,s*8.71):V(-1.9,5.68,s*10.28)
    const wrist=front?V(g.foot.x-5.69,3.07,s*8.57):V(g.foot.x-10.7,3.87,s*9.51)
    const load=front?down:haunch
    g.markers={knee,wrist,weight:smooth(.58,.98,load)}
    if(fold){
      if(front){
        knee.lerp(V(9.87,-.52,s*8.45),fold)
        wrist.lerp(V(26.85+1.72*twitch,-11.13+1.56*twitch,s*6.27),fold)
      }else{
        knee.lerp(V(-2.67,-.38,s*(11.79+2.17*supine)),fold)
        wrist.lerp(V(-16.35-3.11*kick,-10.35-2.52*kick+1.22*twitch,s*(12+6.56*supine)),fold)
      }
      const bend=mix(front?85:83,front?-39+13*twitch:42-34*kick+9*twitch,fold)*rad
      const heel=front?5.8:10.75
      g.foot.copy(wrist).add(V(sin(bend)*heel,-cos(bend)*heel))
      g.toe-=(front?132+13*twitch:46+13*twitch)*fold
      g.roll+=s*19*fold
    }
    // The far paw takes the load until the shoulder is on the floor.
    const a=p.bellyRoll*rad
    const height=13+(g.foot.y-13)*cos(a)-g.foot.z*sin(a)
    if(height<2.6)g.foot.add(V(0,(2.6-height)*cos(a),-(2.6-height)*sin(a)))
  }
  return frame(0,0,bellyClip.heading)
}
