import { Matrix4, Quaternion, Vector3, Euler } from 'three'

export const V = (x=0, y=0, z=0) => new Vector3(x,y,z)
export const X = V(1), Y = V(0,1), Z = V(0,0,1)
export const tau = 2 * Math.PI
export const rad = Math.PI/180
export const clamp = (a,lo=0,hi=1) => Math.max(lo,Math.min(hi,a))
export const mix = (a,b,t) => a+(b-a)*t
export const step = (a,b,t) => clamp((t-a)/(b-a))
export function smooth(a,b,t) {
  t = step(a,b,t)
  return t*t*(3-2*t)
}
export const peak = x => Math.exp(-x*x)
export const spot = (x,y) => Math.exp(-x*x-y*y)
export const unit = v => v.clone().normalize()
export const toward = (a,b) => b.clone().sub(a)
export const between = (a,b,t=.5) => a.clone().lerp(b,t)
export const rotated = (v,q) => v.clone().applyQuaternion(q)
// +X is noseward, +Y up, +Z Stella's right. Distances are centimetres.
export const angles = (yaw=0,pitch=0,roll=0) =>
  new Quaternion().setFromEuler(new Euler(roll*rad,-yaw*rad,pitch*rad,'YZX'))

export function bezier(a,b,c,d,t) {
  const u = 1-t
  return a.clone().multiplyScalar(u**3).addScaledVector(b,3*u*u*t)
    .addScaledVector(c,3*u*t*t).addScaledVector(d,t**3)
}

export function spline(rows,u) {
  const n = rows.length - 1
  const i = Math.min(n-1,Math.floor(clamp(u)*n))
  const t = clamp(u*n-i)
  const a = rows[Math.max(i-1,0)], b = rows[i], c = rows[i+1], d = rows[Math.min(i+2,n)]
  return b.map((v,k) => v + .5*t*(c[k]-a[k] + t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))))
}

export class Joint {
  constructor(list, origin=V()) {
    this.index = list.length
    this.origin = origin
    this.matrix = new Matrix4()
    list.push(this.matrix)
  }
  set(position,rotation,scale=V(1,1,1)) {
    this.matrix.compose(position,rotation,scale)
    this.matrix.setPosition(position.clone().sub(rotated(this.origin.clone().multiply(scale),rotation)))
  }
  place(point) { return point.clone().applyMatrix4(this.matrix) }
}
