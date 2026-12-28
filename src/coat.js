import * as THREE from 'three'

// Pigment values are artist-picked in display space. The softboxes are kept
// fixed to the stage so the sheen runs across her coat during a turn.
const vertexShader = `
attribute vec4 paint;
attribute vec3 binding;
uniform mat4 pose[NUM_JOINTS];
#ifdef CURLY
uniform float flutter;
#endif
varying vec3 P;
varying vec3 N;
varying vec4 pigment;
#if defined(ROAN) || defined(TABBY) || defined(CURLY)
varying vec3 rest;
#endif
void main(){
  mat4 skin = pose[int(binding.x)]*(1.-binding.z) + pose[int(binding.y)]*binding.z;
  vec4 positionWorld = modelMatrix*skin*vec4(position,1.);
  #ifdef CURLY
  // A small travelling ripple through the fleece lags the foot strike.
  // Keep the nose, paw pads, collar and eyes rigid.
  if(paint.w<-.5) positionWorld.y+=flutter*(.62+.38*sin(position.x*.22+position.z*.27));
  #endif
  positionWorld.y = max(-.035,positionWorld.y);
  P = positionWorld.xyz;
  N = normalize(mat3(modelMatrix)*mat3(skin)*normal);
  pigment = paint;
  #if defined(ROAN) || defined(TABBY) || defined(CURLY)
  rest = position;
  #endif
  gl_Position = projectionMatrix*viewMatrix*positionWorld;
}`

const fragmentShader = `
varying vec3 P;
varying vec3 N;
varying vec4 pigment;
uniform vec4 volumes[12];

#if defined(ROAN) || defined(TABBY) || defined(CURLY)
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
#endif
#ifdef ROAN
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
// Fine silver hairs form a broken band around Molly's lower lip. Filter
// back to the average colour when a hair is smaller than a desktop pixel.
vec3 muzzle(vec3 p,vec3 base){
  float silver=smoothstep(10.8,16.,p.x)*smoothstep(3.85,6.78,-p.y)*(1.-smoothstep(7.64,8.94,-p.y));
  vec3 comb=vec3(p.x-.83*p.y,p.y+.83*p.x,p.z);
  float grain=noise3(comb*vec3(1.96,10.8,9.));
  float area=max(length(dFdx(p)),length(dFdy(p)));
  float fleck=smoothstep(.606,.9,grain+.13*noise3(p*1.7));
  return mix(base,vec3(.53,.53,.56),silver*mix(fleck,.17,smoothstep(.06,.43,area)));
}
#endif

#ifdef LONGHAIR
// The fine hair on the bridge grows up towards the forehead, fanning out
// over the cheeks. Work in the head's rest frame so it follows every turn.
float faceGrain(vec3 p){
  vec2 fan=vec2(p.z,p.y+2.9);
  float radius=length(fan);
  float lane=atan(fan.x,fan.y+.48)*95.+1.9*sin(.71*radius+.55*p.z);
  vec3 comb=vec3(lane,2.36*radius,p.x*1.49);
  float brow=noise3(comb)+.61*noise3(comb*1.83+2.);
  vec3 bridge=p*vec3(2.6,3.1,13.);
  float nose=noise3(bridge)+.61*noise3(bridge*1.87);
  return mix(nose,brow,smoothstep(1.1,4.7,radius))-.805;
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
  #ifdef CURLY
  // Fold soft shadows into the roots of the fleece. At desktop size
  // the finer ripples disappear first, leaving the larger tufts.
  float area=max(length(dFdx(rest)),length(dFdy(rest)));
  if(pigment.w<-.5) {
    float clump=noise3(rest*.89);
    vec3 wave=rest+vec3(.72,.53,-.43)*clump;
    float fold=noise3(wave*vec3(2.1,1.53,2.36));
    float detail=(fold-.5)*(1.-smoothstep(.11,.62,area));
    float fleece=(clump-.5)*(1.-smoothstep(.38,1.15,area));
    base*=1.+.154*detail+.156*fleece;
  }
  #endif
  #ifdef ROAN
  if(pigment.w<-2.5) base=muzzle(rest,base);
  else if(pigment.w<-.5) base=ticking(rest,pigment.w,base.r);
  #endif
  #ifdef TABBY
  // Alternating dark and light guard hairs. Fade subpixel detail in
  // the small transparent windows to avoid shimmer while walking.
  float footprint=max(length(dFdx(rest)),length(dFdy(rest)));
  #ifdef LONGHAIR
  if(pigment.w<-.5 && footprint<.26){
    base*=1.+(.46-.22*base.r)*faceGrain(rest)*(1.-smoothstep(.055,.26,footprint));
  }
  #endif
  if(pigment.w>=-.5 && pigment.w<1.5 && footprint<.37){
    vec3 comb=rest;
    comb.y-=.27*comb.x;
    float grain=noise3(comb*vec3(2.6,8.2,8.2));
    float tick=noise3(rest*3.1);
    #ifdef LONGHAIR
    base*=1.+(.24*(grain-.5)+.12*(tick-.5))*(1.-smoothstep(.055,.37,footprint));
    #else
    base*=1.+(.56*(grain-.5)+.2*(tick-.5))*(1.-smoothstep(.055,.37,footprint));
    #endif
  }
  #endif
  vec3 lit=base*(vec3(.29,.30,.36)+vec3(.62,.60,.54)*light+vec3(.25,.25,.25)*sky);
  #if defined(CURLY)
  // Retain the modelling in the white wool under the key light.
  if(pigment.w<1.5){
    lit*=.938;
    warm*=.18;
    cool*=.37;
    rim*=.58;
  }
  #elif defined(LONGHAIR) || defined(SHAGGY)
  // The long, soft coat scatters the rim lights through the underfur.
  lit+=vec3(.028,.026,.029)*highlight;
  warm*=.44;
  cool*=.52;
  rim*=.67;
  #else
  lit+=vec3(.092,.094,.113)*highlight;
  #endif
  lit+=vec3(.08,.055,.045)*max(0.,-n.y)*smoothstep(0.,15.,P.y);
  lit+=vec3(.33,.255,.18)*warm*(.63+rim)+vec3(.15,.186,.24)*cool;
  lit+=rim*(.048+.14*smoothstep(-.15,.89,n.y))*vec3(.87,.95,1.);
  if(pigment.w>1.5) {
    float spec=max(0.,dot(n,normalize(eye+key)));
    if(pigment.w<2.5) {
      lit+=pow(spec,52.)*.21;
      #if defined(ROAN) || defined(CURLY)
      if(base.r<.18){
        float area=max(length(dFdx(rest)),length(dFdy(rest)));
        float grain=(noise3(rest*11.)-.5)*(1.-smoothstep(.04,.19,area));
        lit*=(.32+.68*smoothstep(.015,.1,base.r))*(1.+.56*grain);
      }
      #endif
    }
    else lit = pigment.rgb*(.74+.3*light);
  }
  gl_FragColor = vec4(lit*occlusion,1.);
}`
export function coat(palette,volumes,{molly=false,tabby=false,longhair=false,curly=false,shaggy=false}={}) {
  return new THREE.ShaderMaterial({
    defines: {NUM_JOINTS:palette.length,ROAN:molly,TABBY:tabby,LONGHAIR:longhair,CURLY:curly,SHAGGY:shaggy},
    uniforms:{pose:{value:palette},volumes:{value:volumes},flutter:{value:0}},
    vertexShader,fragmentShader,side:THREE.DoubleSide
  })
}
