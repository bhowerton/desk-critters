import * as THREE from 'three'

// The irises stay round beneath slanted lids. Contract the pupil from a
// round opening to a vertical slit as the hunting crouch relaxes.
const iris=`
varying vec2 uv0;
uniform vec2 gaze;
uniform vec3 outerIris, innerIris;
uniform float side, blink, dilation, lid;
void main(){
  float x=uv0.x;
  float y=uv0.y;
  float arch=pow(max(0.,1.-x*x),.82-lid*.7);
  float seam=(-.093+.15*x*x)*arch;
  float top=mix((.686-lid+.109*x)*arch,seam,blink);
  float bottom=mix(-(.75-.098*x)*arch,seam-.018,blink);
  if (y>top+.038+.1*arch || y<bottom-.038-.022*arch) discard;

  vec2 p=vec2((x+.054*y)*side,y*.817+.096*x)-gaze-vec2(-.057*side,.036);
  float angle=atan(p.y,p.x);
  float r=length(p);
  float rays=sin(61.*angle+1.65*cos(9.*angle)+r)+.55*cos(117.*angle-3.*r);
  vec3 green=mix(outerIris,innerIris,1.-smoothstep(.21,.93,r));
  green+=rays*vec3(.031,.033,.029);
  green=mix(green,vec3(.16,.21,.135),smoothstep(.64,.93,r));
  float width=mix(.115,.53,dilation);
  float pupil=pow(abs(p.x)/width,1.41)+pow(abs(p.y)/.604,2.2);
  vec3 c=mix(vec3(.031,.026,.039),green,smoothstep(.96,1.09,pupil));
  c*=mix(.35,1.,smoothstep(.014,.47,top-y));
  c*=1.-.33*smoothstep(-.42,.57,p.y);
  float gloss=exp(-pow(abs((p.y-.21+.37*p.x*p.x)*4.9),2.));
  c+=vec3(.1,.145,.21)*gloss;
  c+=vec3(1.,.99,.93)*(1.-smoothstep(.065,.126,length(p-vec2(.14,.197))));
  c+=vec3(.68,.84,1.)*(1.-smoothstep(.022,.059,length(p-vec2(.267,.094))));
  c+=vec3(.22,.26,.21)*(1.-smoothstep(.045,.122,length(p-vec2(-.285,-.34))));
  float edge=smoothstep(-.02,.05+.4*lid,min(y-bottom,top-y));
  gl_FragColor=vec4(mix(vec3(.068,.044,.044),c,edge),1.);
}`

export function catEyes(face,clio){
  const group=new THREE.Group()
  const gaze={value:new THREE.Vector2()}
  const blink={value:0}, dilation={value:0}
  const outerIris={value:clio?new THREE.Vector3(.39,.56,.35):new THREE.Vector3(.51,.66,.51)}
  const innerIris={value:clio?new THREE.Vector3(.77,.84,.62):new THREE.Vector3(.84,.86,.65)}
  const lid={value:clio?.16:0}
  for(const s of [-1,1]){
    const geo=new THREE.PlaneGeometry(2,2,36,20)
    const pos=geo.getAttribute('position')
    const dome=[]
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getY(i)
      const y=.59+v*1.42+.18*u,z=s*(2.76+u*1.64)
      dome.push(.32*Math.max(0,1-u*u-v*v*.77))
      pos.setXYZ(i,face(y,z)+.069,y,z)
    }
    geo.setAttribute('dome',new THREE.Float32BufferAttribute(dome,1))
    const mat=new THREE.ShaderMaterial({
      uniforms:{gaze,blink,dilation,side:{value:s},outerIris,innerIris,lid},side:THREE.DoubleSide,
      vertexShader:`
        attribute float dome;
        varying vec2 uv0;
        uniform float blink;
        void main(){
          uv0=uv*2.-1.;
          vec3 p=position;
          p.x+=dome*(1.-.89*blink);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:iris
    })
    group.add(new THREE.Mesh(geo,mat))
  }
  return {group,update(pose,q){
    group.position.copy(pose.head)
    group.quaternion.copy(q)
    blink.value=pose.blink
    dilation.value=clio?.24+.76*pose.pupil:pose.pupil
    gaze.value.set(pose.lookX,pose.lookY)
  }}
}
