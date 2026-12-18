import * as THREE from 'three'
import { V, tau, angles, rotated, smooth } from '../math.js'

// Wind a few bands of differently shaded wool around the same ball.
// Its spin is tied to distance travelled, including the direction reversal.
export function yarn(group,model){
  let ball,shadow
  function make(){
    ball=new THREE.Group()
    const wool=[0xc14235,0xde5744,0xf47758,0xf98561].map(color=>
      new THREE.MeshStandardMaterial({color,roughness:.96}))
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(3.08,32,24),wool[0]))
    for(let band=0;band<5;band++){
      const q=angles(53*band,41*band,31*band)
      for(let i=-4;i<=4;i++){
        const d=i*.335
        const r=Math.sqrt((3.04+.066*band)**2-d*d)
        const knots=Array.from({length:21},(_,k)=>
          rotated(V(r*Math.cos(tau*k/21),r*Math.sin(tau*k/21),d),q))
        const path=new THREE.CatmullRomCurve3(knots,true)
        ball.add(new THREE.Mesh(new THREE.TubeGeometry(path,42,.184,6,true),wool[1+(4+i+band)%3]))
      }
    }
    shadow=new THREE.Mesh(new THREE.PlaneGeometry(26,26),new THREE.ShaderMaterial({
      vertexShader:`varying vec2 p;
        void main(){
          p=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 p;uniform float opacity;
        void main(){gl_FragColor=vec4(.071,.056,.132,opacity*exp(-dot(p,p)*6.7));}`,
      uniforms:{opacity:{value:.55}},transparent:true,depthWrite:false
    }))
    shadow.rotation.x=-Math.PI*.5
    group.add(shadow,ball)
  }
  return ({cue})=>{
    group.visible=cue?.name==='yarn'&&cue.size>.001
    if(!group.visible)return
    if(!ball)make()
    const scale=model.group.scale.x
    ball.scale.setScalar(scale*cue.size)
    ball.position.copy(cue.position).applyMatrix4(model.group.matrixWorld)
    ball.quaternion.copy(model.group.quaternion).multiply(angles(0,cue.spin*360/tau))
    shadow.position.copy(ball.position)
    shadow.position.y=.03
    shadow.scale.setScalar(cue.size)
    shadow.material.uniforms.opacity.value=.59*cue.size*smooth(12,3.5,cue.position.y)
  }
}
