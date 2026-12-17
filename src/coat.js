import * as THREE from 'three'

// Pigment values are artist-picked in display space. The softboxes are kept
// fixed to the stage so the sheen runs across her coat during a turn.
const vertexShader = `
attribute vec4 paint;
attribute vec3 binding;
uniform mat4 pose[NUM_JOINTS];
varying vec3 P;
varying vec3 N;
varying vec4 pigment;
#ifdef ROAN
varying vec3 rest;
#endif
void main(){
  mat4 skin = pose[int(binding.x)]*(1.-binding.z) + pose[int(binding.y)]*binding.z;
  vec4 positionWorld = modelMatrix*skin*vec4(position,1.);
  positionWorld.y = max(-.035,positionWorld.y);
  P = positionWorld.xyz;
  N = normalize(mat3(modelMatrix)*mat3(skin)*normal);
  pigment = paint;
  #ifdef ROAN
  rest = position;
  #endif
  gl_Position = projectionMatrix*viewMatrix*positionWorld;
}`

const fragmentShader = `
varying vec3 P;
varying vec3 N;
varying vec4 pigment;
uniform vec4 volumes[12];

#ifdef ROAN
// Sample in bind space so that the ticking bends with each leg. The longer
// axis of a fleck follows the lay of the hair on that piece of the skin.
varying vec3 rest;
float hash(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
  vec3 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  vec3 s=vec3(1,0,0);
  return mix(
    mix(mix(hash(i),hash(i+s.xyy),u.x),mix(hash(i+s.yxy),hash(i+s.xxy),u.x),u.y),
    mix(mix(hash(i+s.yyx),hash(i+s.xyx),u.x),mix(hash(i+s.yxx),hash(i+s.xxx),u.x),u.y),
    u.z);
}
vec3 ticking(vec3 p,float axis,float density){
  float cloud=noise3(p*.169);
  float mottling=noise3(p*.068+13.);
  float hairs=noise3(p*1.18);
  if(axis< -1.5) p=p.yxz;
  p.y-=p.x*(axis< -1.5?.13:.48);
  float grain=noise3(p*vec3(1.61,5.4,5.7));
  float strength=smoothstep(.18,.74,mottling*.41+cloud*.59)*density;
  float flecks=smoothstep(.56,.868,hairs*.45+grain*.55+.082*cloud);
  float area=max(length(dFdx(p)),length(dFdy(p)));
  flecks=mix(flecks,.143,smoothstep(.15,.92,area));
  return vec3(.071,.079,.104)+vec3(.78,.79,.81)*strength*(flecks+.098*cloud);
}
#endif

float contact(vec3 point,vec3 n){
  float shade=0.;
  for(int i=0;i<12;i++){
    vec3 offset = volumes[i].xyz-point;
    float r = volumes[i].w;
    float d = length(offset)+.001;
    float facing = smoothstep(-.64,1.,dot(n,offset)/d);
    shade += facing * (1.-smoothstep(r*.66,2.5*r,d));
  }
  return max(.48,1.-shade*.34);
}

void main() {
  vec3 n=normalize(N);
  vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  vec3 key=normalize(vec3(-.38,.74,.68));
  vec3 fill=normalize(vec3(.8,.35,.35));
  vec3 edge=normalize(vec3(.34,.81,-.61));
  vec3 blue=normalize(vec3(-.88,.34,-.52));
  float nv=clamp(dot(n,eye),0.,1.);
  float rim=pow(1.-nv,3.);
  float light=dot(n,key)*.5+.5;
  float sky=dot(n,fill)*.5+.5;
  float warm=pow(max(0.,dot(n,normalize(edge+.62*eye))),5.);
  float cool=pow(max(0.,dot(n,normalize(blue+.54*eye))),8.);
  float highlight=pow(max(0.,dot(n,normalize(eye+key))),12.);
  float occlusion=contact(P,n)*mix(.52,1.,smoothstep(-.15,5.,P.y));
  vec3 base=pigment.rgb;
  #ifdef ROAN
  if(pigment.w<-.5) base=ticking(rest,pigment.w,base.r);
  #endif
  vec3 lit=base*(vec3(.29,.30,.36)+vec3(.62,.60,.54)*light+vec3(.25,.25,.25)*sky);
  lit+=vec3(.092,.094,.113)*highlight;
  lit+=vec3(.08,.055,.045)*max(0.,-n.y)*smoothstep(0.,15.,P.y);
  lit+=vec3(.33,.255,.18)*warm*(.63+rim)+vec3(.15,.186,.24)*cool;
  lit+=rim*(.048+.14*smoothstep(-.15,.89,n.y))*vec3(.87,.95,1.);
  if(pigment.w>1.5) {
    float spec=max(0.,dot(n,normalize(eye+key)));
    if(pigment.w<2.5) lit+=pow(spec,52.)*.21;
    else lit = pigment.rgb*(.74+.3*light);
  }
  gl_FragColor = vec4(lit*occlusion,1.);
}`
export function coat(palette,volumes,molly=false) {
  return new THREE.ShaderMaterial({
    defines: {NUM_JOINTS:palette.length,ROAN:molly},
    uniforms:{pose:{value:palette},volumes:{value:volumes}},
    vertexShader,fragmentShader,side:THREE.DoubleSide
  })
}
