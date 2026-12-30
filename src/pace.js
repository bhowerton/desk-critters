import { Vector3 } from 'three'
import { clamp } from './math.js'

// Showing a frame costs more than drawing the pet, however little changed.
// Half a point is about the least anyone notices on an antialiased edge.
export const visible=.5
export const full=1/60,gentle=1/30
const resting=1/24,slowest=1/10

// Follow the corners of the skin around each joint, so that a turn counts
// as well as a shift. Everything between two joints moves less than they do.
function corners(skin){
  const position=skin.geometry.getAttribute('position'),binding=skin.geometry.getAttribute('binding')
  const boxes=[]
  for(let i=0;i<position.count;i++){
    const joint=binding.getZ(i)>.5?binding.getY(i):binding.getX(i)
    const box=boxes[joint]??={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]}
    const p=[position.getX(i),position.getY(i),position.getZ(i)]
    for(let k=0;k<3;k++){
      box.lo[k]=Math.min(box.lo[k],p[k])
      box.hi[k]=Math.max(box.hi[k],p[k])
    }
  }
  return boxes.flatMap(({lo,hi},joint)=>[
    {joint,p:new Vector3(...lo)},{joint,p:new Vector3(...hi)},
    {joint,p:new Vector3(lo[0],hi[1],hi[2])},{joint,p:new Vector3(hi[0],lo[1],hi[2])}
  ])
}

// Decide when a pet next needs attention and whether a new pose would look
// any different. A resting pet costs a few small frames a second this way.
export class Pace {
  constructor(model){
    this.model=model
    this.skin=model.group.children.find(child=>child.geometry?.hasAttribute('binding'))
    this.points=corners(this.skin)
    this.now=new Float32Array(this.points.length*3+6)
    this.last=new Float32Array(this.now.length)
    this.shown=new Float32Array(this.now.length).fill(Infinity)
    this.point=new Vector3()
  }
  // Call after posing the model. Distances are in points on the screen.
  measure(pose,pointsPerUnit,dt,tilt=0){
    const {now,last,shown,points,point,model}=this
    const palette=this.skin.material.uniforms.pose.value,world=model.group.matrixWorld
    last.set(now)
    let n=0
    for(const {joint,p} of points){
      point.copy(p).applyMatrix4(palette[joint]).applyMatrix4(world)
      now[n++]=point.x
      now[n++]=point.y
      now[n++]=point.z
    }
    // The eyes are painted, so weigh their lids and pupils by hand.
    now[n++]=4*pose.blink
    now[n++]=4*(pose.wink||0)
    now[n++]=2*(pose.pupil||0)
    now[n++]=3*pose.lookX
    now[n++]=3*pose.lookY
    now[n++]=1.2*tilt
    this.speed=pointsPerUnit*this.gap(now,last)/Math.max(.001,dt)
    this.moved=pointsPerUnit*this.gap(now,shown)
  }
  gap(a,b){
    let most=0
    for(let i=0;i<a.length;i+=3)most=Math.max(most,(a[i]-b[i])**2+(a[i+1]-b[i+1])**2+(a[i+2]-b[i+2])**2)
    return Math.sqrt(most)
  }
  get stale(){return !(this.moved<visible)}
  drawn(){this.shown.set(this.now)}
  // Seconds until the next look. A pet in hand is always smooth. Runs, games
  // and props are too, except on battery power. A stroll needs half as many
  // frames. Otherwise wait until something will have visibly moved.
  step({held=false,brisk=false,busy=false,scene=false,saving=false}={}){
    if(held)return full
    const fastest=saving?gentle:full
    if(brisk)return fastest
    if(busy)return gentle
    return clamp(visible/Math.max(.001,this.speed),scene?fastest:resting,slowest)
  }
}
