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
  #ifdef MAINE
  // A low upper lid crosses the round iris. Raise it as he looks up.
  float arch=pow(max(0.,1.-x*x),.72);
  float seam=(-.09+.13*x*x)*arch;
  float alert=smoothstep(.42,.85,dilation);
  float top=mix((.431+.239*alert-.068*x)*arch,seam,blink);
  float bottom=mix(-(.68+.1*alert+.17*x)*arch,seam-.016,blink);
  vec2 p=vec2(x*side,y*.94+.28*x)-gaze-vec2(.016*side,.069);
  #elif defined(ROUND_EYES)
  // Clementine's inner lids clear the iris even when she's looking up.
  float arch=pow(max(0.,1.-x*x),.59);
  float seam=(-.064+.084*x*x)*arch;
  float top=mix((.804-.028*x)*arch,seam,blink);
  float bottom=mix(-(.733-.044*x)*arch,seam-.018,blink);
  vec2 p=vec2(x*side,y*.86+.025*x)-gaze-vec2(-.053*side,.047);
  #else
  float arch=pow(max(0.,1.-x*x),.82-lid*.7);
  float seam=(-.093+.15*x*x)*arch;
  float top=mix((.686-lid+.109*x)*arch,seam,blink);
  float bottom=mix(-(.75-.098*x)*arch,seam-.018,blink);
  vec2 p=vec2((x+.054*y)*side,y*.817+.096*x)-gaze-vec2(-.057*side,.036);
  #endif
  if (y>top+.038+.1*arch || y<bottom-.038-.022*arch) discard;

  float angle=atan(p.y,p.x);
  float r=length(p);
  float rays=sin(61.*angle+1.65*cos(9.*angle)+r)+.55*cos(117.*angle-3.*r);
  vec3 green=mix(outerIris,innerIris,1.-smoothstep(.21,.93,r));
  #ifdef MAINE
  green+=rays*vec3(.042,.05,.046)*smoothstep(.25,.48,r);
  green=mix(green,vec3(.075,.098,.09),smoothstep(.64,.84,r));
  float width=mix(.074,.5,dilation);
  float pupil=pow(abs(p.x)/width,1.54)+pow(abs(p.y)/.47,2.);
  vec3 c=mix(vec3(.026,.03,.037),green,smoothstep(.92,1.08,pupil));
  c*=mix(.38,1.,smoothstep(.01,.38,top-y));
  c*=1.-.29*smoothstep(-.27,.29,p.y);
  c+=vec3(.08,.14,.16)*exp(-pow(abs(p.y-.22+.44*p.x*p.x)*6.,2.));
  c+=vec3(.63,.77,.83)*(1.-smoothstep(.028,.098,length(p-vec2(.145,.117))));
  c+=vec3(.56,.68,.79)*(1.-smoothstep(.017,.054,length(p-vec2(.258,.072))));
  float edge=smoothstep(-.023,.101,min(y-bottom,top-y));
  vec3 lidColor=mix(vec3(.058,.05,.052),vec3(.22,.205,.196),smoothstep(.018,.139,y-top));
  #else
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
  vec3 lidColor=vec3(.068,.044,.044);
  #endif
  gl_FragColor=vec4(mix(lidColor,c,edge),1.);
}`

export function catEyes(face,coat){
  const group=new THREE.Group()
  const gaze={value:new THREE.Vector2()}
  const blink={value:0}, dilation={value:0}
  const outerIris={value:new THREE.Vector3(...coat.iris)}
  const innerIris={value:new THREE.Vector3(...coat.inner)}
  const lid={value:coat.lid}
  for(const s of [-1,1]){
    const geo=new THREE.PlaneGeometry(2,2,36,20)
    const pos=geo.getAttribute('position')
    const dome=[]
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getY(i)
      const y=coat.longhair?1.29+v*1.2+.337*u:.59+v*1.42+(coat.roundEyes?.054:.18)*u
      const z=s*(coat.longhair?2.87+u*1.2:2.76+u*1.64)
      dome.push(.32*Math.max(0,1-u*u-v*v*.77))
      pos.setXYZ(i,face(y,z)+.069,y,z)
    }
    geo.setAttribute('dome',new THREE.Float32BufferAttribute(dome,1))
    const mat=new THREE.ShaderMaterial({
      defines:{MAINE:!!coat.longhair,ROUND_EYES:!!coat.roundEyes},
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
    const minimum=coat.roundEyes?.34:coat.calico?.24:0
    dilation.value=minimum+(1-minimum)*pose.pupil
    gaze.value.set(pose.lookX,pose.lookY)
  }}
}
