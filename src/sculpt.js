import * as THREE from 'three'
import { V, X, Y, Z, tau, unit, toward, clamp, mix, spline, step } from './math.js'

export const color = (hex) => V((hex>>16)&255, (hex>>8)&255, hex&255)
export const shade = (a,b,t) => a.clone().lerp(b,clamp(t))
export const blend = (a,b,t) => [a.index,b.index,clamp(t)]
export const solid = b => blend(b,b,0)
export const jointsAt = (chain, t) => {
  for(let i=1;i<chain.length;i++){
    const [a,bone] = chain[i-1], [b,next] = chain[i]
    if (t <= b) return blend(bone,next,step(a,b,t))
  }
  return solid(chain.at(-1)[1])
}
const material = (style, p, n, t, a) => {
  const sample = fn => typeof fn === 'function' ? fn(p,n,t,a) : fn
  const c = sample(style.color)
  const weights = sample(style.weights) || solid(style.joint)
  const length = sample(style.fur) || 0
  const comb = sample(style.comb) || V(-1,-.4)
  return {p,n,weights,c,length,comb,finish:style.finish||0}
}

// A sweep consists of explicit profile rings and an anatomical paint function.
// Strand roots share the binding of the surface so the coat travels with the skin.
export class Sculpt {
  positions = []
  normals = []
  colors = []
  weights = []
  indices = []
  seed = 1337

  constructor(density=1,strandContrast=1) {
    this.density=density
    this.strandContrast=strandContrast
  }

  random() {
    this.seed = (this.seed*1664525+1013904223) >>> 0
    return this.seed/4294967296
  }
  vertex(p,n,c,w,f) {
    this.positions.push(...p)
    this.normals.push(...n)
    this.colors.push(c.x/255,c.y/255,c.z/255,f)
    this.weights.push(...w)
    return this.positions.length/3-1
  }
  tuft(a,b,c,density,drape,curl) {
    const ab = toward(a.p,b.p), ac = toward(a.p,c.p)
    const area = ab.clone().cross(ac).length()*.5
    const count = Math.floor(density*area+this.random())
    for (let i=0;i<count;i++) {
      let u = this.random(), v = this.random()
      if(u+v>1){ u=1-u; v=1-v }
      const w = 1-u-v
      const interp = k => a[k].clone().multiplyScalar(w).addScaledVector(b[k],u).addScaledVector(c[k],v)
      const n = interp('n').normalize()
      const root = a.p.clone().addScaledVector(ab,u).addScaledVector(ac,v)
      const dir = interp('comb').projectOnPlane(n)
      // Keep cowlicks short where the comb meets the surface head on.
      const growth = drape ? (.46+.66*this.random())*Math.min(1,.45+.84*dir.length()) : .36+.82*this.random()
      const len = (a.length*w + b.length*u + c.length*v)*growth
      if(len < .04) continue
      const jitter = () => this.random()-.5
      dir.addScaledVector(V(jitter(),jitter(),jitter()),.38).normalize()
      const across = unit(n.clone().cross(dir))
      const guard = drape&&len>1.35
      const wide = (.049+.065*this.random())*Math.min(len*2,1)*(curl?.91:guard?.88:1)
      const tip = root.clone().addScaledVector(dir,len).addScaledVector(n,len*(.075+.21*this.random()))
      root.addScaledVector(n,-.013)
      const col = interp('c').multiplyScalar(mix(1,.71+.45*this.random(),this.strandContrast))
      const glow = this.random()**4
      col.addScaledVector(V(23,22,21),glow)
      const normal = n.clone().addScaledVector(across,jitter()*.84*this.strandContrast).normalize()
      const wa = a.weights, wb = b.weights, wc = c.weights
      // Within a ring pair only two joints contribute. At a boundary use
      // the closest sample so no hair floats away from a folding joint.
      const weights = (wa[0]===wb[0] && wa[0]===wc[0] && wa[1]===wb[1] && wa[1]===wc[1])
        ? [wa[0],wa[1],wa[2]*w+wb[2]*u+wc[2]*v] : (w>u&&w>v ? wa : u>v ? wb : wc)
      const finish=a.finish<0?a.finish:1
      const id = this.vertex(root.clone().addScaledVector(across,wide),normal,col,weights,finish)
      this.vertex(root.clone().addScaledVector(across,-wide),normal,col,weights,finish)
      if(curl&&len>.45){
        // Bend neighbouring strands into the same lock. The outer edge
        // rises away from the coat, then rolls back under the fine end.
        const wave=Math.sin(1.97*root.x+1.38*root.z+1.6*Math.sin(root.y*1.75-root.z*.66))
        const hook=len*curl*(.45*wave+.12*jitter())
        for(const t of [.34,.71,1]){
          const bow=Math.sin(Math.PI*t)
          const p=root.clone().lerp(tip,t*(1-curl*.4))
            .addScaledVector(n,len*curl*(.28*bow+.068*t))
            .addScaledVector(across,hook*(t*t-.39*bow))
          if(drape)p.addScaledVector(drape,.41*len*t*t)
          const side=across.clone().addScaledVector(dir,-hook/len*(t*2-.4)).normalize()
          const curve=normal.clone().addScaledVector(dir,curl*.68*(t-.45)).normalize()
          const r=wide*(1-t*t)
          const tint=col.clone().multiplyScalar(.99+.043*bow+.016*t)
          this.vertex(p.clone().addScaledVector(side,r),curve,tint,weights,finish)
          if(t!==1)this.vertex(p.addScaledVector(side,-r),curve,tint,weights,finish)
        }
        this.indices.push(id,id+1,id+2,id+2,id+1,id+3,id+2,id+3,id+4,id+4,id+3,id+5,id+4,id+5,id+6)
        continue
      }
      // Long guard hairs lift away from the undercoat before bending
      // along the lay of the fur. Keep that curve bound to the same joint.
      if(guard){
        // The dense undercoat props up the guard hairs. Bow them out
        // at the middle, then let the fine ends fall back together.
        tip.addScaledVector(n,.096*len)
        const mid=root.clone().lerp(tip,.48).addScaledVector(n,.18*len).addScaledVector(drape,.086*len)
        // Neighbouring strands bend in the same direction within a lock.
        const wave=Math.sin(root.x*1.29+root.y*.7+root.z*1.74)
        mid.addScaledVector(across,.061*len*wave)
        tip.addScaledVector(drape,.49*len)
        const taper=wide*.56
        this.vertex(mid.clone().addScaledVector(across,taper),normal,col,weights,finish)
        this.vertex(mid.addScaledVector(across,-taper),normal,col,weights,finish)
        this.vertex(tip,normal,col.multiplyScalar(1.035),weights,finish)
        this.indices.push(id,id+1,id+2,id+2,id+1,id+3,id+2,id+3,id+4)
        continue
      }
      this.vertex(tip,normal,col.multiplyScalar(1+.19*this.strandContrast),weights,finish)
      this.indices.push(id,id+1,id+2)
    }
  }
  surface({point,normal,rows=24,sides=32,flip=false,closed=true,...style}) {
    const grid = []
    const count = closed ? sides : sides+1
    for(let i=0;i<=rows;i++){
      const t = i/rows
      const ring = []
      for(let j=0;j<count;j++) {
        const a = tau*j/sides
        const p = point(t,a)
        let n
        if(normal) n = normal(p,t,a).normalize()
        else {
          const h = .0001
          const dt = toward(point(clamp(t-h),a),point(clamp(t+h),a))
          const da = toward(point(t,a-h),point(t,a+h))
          n = dt.cross(da).normalize().multiplyScalar(flip ? -1 : 1)
        }
        const v = material(style,p,n,t,a)
        v.id = this.vertex(p,n,v.c,v.weights,v.finish)
        ring.push(v)
      }
      grid.push(ring)
    }
    const density = style.fur && this.density*(style.density||7)
    const tri = (a,b,c) => {
      this.indices.push(a.id,b.id,c.id)
      if(density) this.tuft(a,b,c,density,style.drape,style.curl)
    }
    for(let i=0;i<rows;i++) for(let j=0;j<sides;j++) {
      const k = (j+1)%count
      const a = grid[i], b = grid[i+1]
      tri(a[j],b[j],b[k])
      tri(a[j],b[k],a[k])
    }
  }
  oval(center,radii,style,rotation) {
    const rotate = p => rotation ? p.applyQuaternion(rotation) : p
    const dir = (t,a) => {
      const k = (t-.5)*(Math.PI-.001)
      return V(Math.sin(k),Math.cos(k)*Math.cos(a),Math.cos(k)*Math.sin(a))
    }
    this.surface({
      sides:20,rows:12,...style,
      point:(t,a) => rotate(dir(t,a).multiply(radii)).add(center),
      normal:(_,t,a) => rotate(dir(t,a).divide(radii))
    })
  }
  line(points,radius,style) {
    const profile = points.map(p=>p.toArray())
    const at = t => V(...spline(profile,t))
    this.surface({sides:7,rows:Math.max(8,points.length*3),flip:true,...style,
      point:(t,a)=>{
        const dir = unit(toward(at(t-.002),at(t+.002)))
        const left = unit(dir.clone().cross(Math.abs(dir.y)>.97?Z:Y))
        const up = dir.clone().cross(left)
        const r = typeof radius==='function'?radius(t):radius
        return at(t).addScaledVector(left,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a))
      }})
  }
  // x, centre height, vertical radius, half width, cross-section rotation, lateral offset
  loft(profile,style,sculpt) {
    this.surface({rows:(profile.length-1)*4,flip:true,...style,
      point:(t,a)=>{
        const [x,y,h,w,k=0,z=0] = spline(profile,t)
        const d = h*Math.cos(a)
        const p = V(x-d*Math.sin(k),y+d*Math.cos(k),z+w*Math.sin(a))
        return sculpt ? sculpt(p,t,a) : p
      }})
  }
  build(material) {
    const geometry = new THREE.BufferGeometry()
    const attr = (key,data,size) => geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,size))
    attr('position',this.positions,3)
    attr('normal',this.normals,3)
    attr('paint',this.colors,4)
    attr('binding',this.weights,3)
    geometry.setIndex(this.indices)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled=false
    return mesh
  }
}
