import * as THREE from 'three'
import { V, Y, unit } from './math.js'

// The iris moves behind an almond-shaped aperture. The upper lid travels
// farther than the lower, leaving a slim line visible when she sleeps.
const eyeVertex = `
varying vec2 p;
varying vec3 w;
void main(){
  p=uv*2.-1.;
  w=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`

const eyeFragment = `
uniform float shut;
uniform vec3 amber;
uniform float side;
uniform vec2 look;
varying vec2 p;
varying vec3 w;

void main(){
  float x=p.x;
  float y=p.y-.014*x;
  float lid=sqrt(max(0.,1.-x*x));
  float top=mix(OPEN_TOP,-.11,shut)*lid;
  float bottom=mix(OPEN_BOTTOM,-.12,shut)*lid;
  float thick=.075+.09*lid;
  if (y>top+thick || y<bottom-thick*.65) discard;
  vec2 uv=vec2(x*side,y*.83);
  vec2 c=uv-vec2(-.046*side,.09)-look;
  float r=length(c);
  float a=atan(c.y,c.x);
  float streaks=.03*sin(a*41.+cos(a*9.))+.018*sin(a*76.);
  vec3 iris=mix(vec3(.105,.054,.041),amber,1.-smoothstep(-.61,.35,c.y));
  iris*=.76+.21*cos((r-.45)*10.)+streaks;
  iris*=mix(1.,.16,smoothstep(.565,.685,r));
  vec3 sclera=vec3(.22,.19,.18)*(.88-.5*abs(x));
  vec3 col=mix(iris,sclera,smoothstep(.68,.72,r));
  col=mix(vec3(.038,.021,.035),col,smoothstep(.398,.442,r));
  col*=mix(.28,1.,smoothstep(.04,.39,top-y));
  float env=exp(-pow(abs(c.y-.25+.18*c.x*c.x)*3.7,2.));
  col+=vec3(.12,.15,.20)*env;
  vec2 glint=c-vec2(.22,.21);
  col+=vec3(1.,.98,.92)*(1.-smoothstep(.098,.156,length(glint)));
  col+=vec3(.43,.55,.65)*(1.-smoothstep(.033,.073,length(c-vec2(-.32,-.18))));
  float inside=smoothstep(-.015,.036,min(y-bottom,top-y));
  col=mix(vec3(.055,.04,.054),col,inside);
  gl_FragColor=vec4(col,1.);
}`

export function makeEyes(id) {
  const molly=id==='molly',lady=id==='lady'
  const group=new THREE.Group()
  group.scale.copy(molly?V(1,1.085,1.04):V(.97,1.124,1.12))
  const amber={value:lady?V(.273,.145,.075):molly?V(.71,.427,.19):V(.43,.236,.106)}
  const look=new THREE.Vector2()
  const shut={value:0}
  for(const s of [-1,1]) {
    const geo=new THREE.PlaneGeometry(2,2,28,18)
    const attr=geo.getAttribute('position')
    const center=V(5.2,1.14,4.47*s)
    const normal=unit(V(.88,.29,.5*s))
    const lateral=unit(V(-.5,0,.88*s))
    const up=unit(Y.clone().projectOnPlane(normal))
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i), y=attr.getY(i)
      const point=center.clone().addScaledVector(lateral,x*(lady?1.59:1.93)).addScaledVector(up,y*(lady?1.42:1.66))
        .addScaledVector(normal,.51-.276*x*x-.27*y*y)
      attr.setXYZ(i,...point)
    }
    const mat=new THREE.ShaderMaterial({vertexShader:eyeVertex,fragmentShader:eyeFragment,
      defines:{OPEN_TOP:molly?.59:lady?.68:.76,OPEN_BOTTOM:molly?-.55:lady?-.61:-.69},
      uniforms:{shut,amber,look:{value:look},side:{value:s}},side:THREE.DoubleSide})
    group.add(new THREE.Mesh(geo,mat))
  }
  return {group,update(position,rotation,pose){
    group.position.copy(position)
    group.quaternion.copy(rotation)
    look.set(pose.lookX,pose.lookY)
    shut.value=pose.blink
  }}
}
