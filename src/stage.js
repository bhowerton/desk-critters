import * as THREE from 'three'
import { V, between, angles, smooth, mix, rotated, rad } from './math.js'
import { makeDog, headFrame } from './body.js'
import { makeCat } from './cat/model.js'
import { scale as baseCatScale } from './cat/pose.js'
import { rollFrame } from './belly.js'
import { yarn } from './cat/toy.js'
import { addProps } from './props.js'
import { toyShelf } from './toys.js'
import roster from '../desktop/roster.cjs'

function backdrop() {
  const m=new THREE.ShaderMaterial({
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:`
      varying vec2 uv0;
      uniform vec3 sky, floorTone;
      void main() {
        vec2 p=uv0;
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float t=smoothstep(.05,.77,1.-p.y);
        vec3 c=mix(sky,floorTone,t);
        float sun=p.x-.54*p.y;
        float key=1.-smoothstep(.05,.78,length(p-vec2(.44,.52)));
        c+=vec3(.116,.093,.076)*key;
        c+=vec3(.052,.037,.021)*(smoothstep(.075,.21,sun)-smoothstep(.23,.44,sun));
        c+=vec3(.036,.024,.02)*(smoothstep(.31,.52,sun)-smoothstep(.58,.74,sun));
        c+=vec3(.013*(noise-.5));
        gl_FragColor=vec4(c,1.);
      }`,
    uniforms:{sky:{value:V(.65,.76,.875)},floorTone:{value:V(.825,.874,.925)}}
  })
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m)
  plane.frustumCulled=false
  plane.renderOrder=-5
  return plane
}

function floorShadow() {
  // Broad body shadow and smaller contact ellipses soften and fade with height.
  const points=Array.from({length:13},()=>new THREE.Vector4(0,0,0,0))
  const mat=new THREE.ShaderMaterial({
    vertexShader:`varying vec2 xz;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        xz=w.xz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`varying vec2 xz; uniform vec4 loc[13]; uniform float opacity;
      void main(){
        float shadow=0.;
        for(int i=0;i<13;i++) {
          if(loc[i].w<=0.)continue;
          float lift=max(0.,loc[i].y-loc[i].w);
          float r=loc[i].w;
          vec2 v=(xz-loc[i].xz-vec2(lift*.19,-lift*.16));
          float d=dot(v,v);
          float w=r+lift*.49;
          shadow+=exp(-d/(w*w))*(.48*r/(w+.1));
          shadow+=exp(-d/(w*w*4.))*(.126*r/(w+.1));
          if(i>=3 && i<7) {
            float contact=1.-smoothstep(2.6,5.4,loc[i].y);
            shadow+=1.48*contact*exp(-d/10.9);
          }
        }
        gl_FragColor=vec4(.072,.077,.148,opacity*(1.-exp(-shadow)));
      }`,
    uniforms:{loc:{value:points},opacity:{value:.88}},transparent:true,depthWrite:false
  })
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(360,360),mat)
  plane.rotation.x=-Math.PI*.5
  return {plane,update(model,joints,legs,lift=0){
    mat.uniforms.opacity.value=.88*(1-lift)
    const world=model.group.matrixWorld
    const cat=roster.isCat(model.id)
    plane.position.copy(model.group.position)
    plane.position.y=0
    const size=cat?model.group.scale.x/baseCatScale:model.group.scale.x
    const sphere=(i,p,r)=>points[i].set(...p.clone().applyMatrix4(world),r*size)
    sphere(0,joints.shoulder,cat?9:13)
    sphere(1,joints.hip,cat?9:11)
    sphere(2,joints.head,cat?6:8)
    joints.contacts?.forEach((p,i)=>sphere(11+i,p,5.8))
    for(let i=0;i<4;i++){
      const {foot,knee,wrist}=joints.legs[i], g=legs[i]
      const paw=foot.clone().add(rotated(V(cat?1.1:2.16),angles(g.yaw+g.turn)))
      sphere(i+3,paw,cat?3.35:4.88)
      sphere(i+7,between(knee,wrist),cat?2.8:4)
    }
  }}
}

// Compose the shot for a full-size dog, then move in on a small one.
export function framing(scene,t,id) {
  const view=compose(scene,t,id),scale=Math.min(1,roster.dogScale(id))
  if(scale<1)for(const key of ['x','y','z','width','height'])view[key]*=scale
  return view
}

function compose(scene,t,id) {
  let x=0,y=39,height=116,elevation=9,z=0
  if(roster.isLargeDog(id)&&(scene==='nap'||scene==='dream')){
    const settled=scene==='dream'?1:smooth(4.86,8.93,t)
    return {x:-5+(id==='dutch'?1:11)*settled,y:39-23*settled,z:14+3*settled,height:122-41*settled,
      width:id==='dutch'?204-72*settled:180-48*settled,elevation:10+14*settled}
  }
  if(scene==='grin'){
    const approach=smooth(.22,1.74,t),close=smooth(2.2,4.02,t)*smooth(7.83,6.27,t)
    return {x:14+6*approach,y:45+18*close,z:-66+86*approach+9*close,
      height:122-67*close,width:116-54*close,elevation:11-7*close}
  } else if(scene==='tilt'){
    const approach=smooth(.12,1.52,t),close=smooth(1.94,3.13,t)*smooth(7.38,5.91,t)
    return {x:8+6*approach,y:46+16*close,z:-66+84*approach+8*close,
      height:133-60*close,width:130-38*close,elevation:11-8*close}
  } else if(scene==='play'){
    const chase=smooth(3.54,5.41,t)*smooth(8.52,6.86,t)
    return {x:0,y:37,z:0,elevation:7,height:128+44*chase,width:254+118*chase}
  } else if(scene==='point'){
    const approach=smooth(.04,2.24,t)
    const up=smooth(6.13,6.84,t)*smooth(8.33,7.51,t)
    x=-34+49*approach
    y=47-9*approach+27*up
    height=152-44*approach+51*up
    elevation=6
    return {x,y,z,height,elevation,width:278-96*approach+14*up}
  } else if(scene==='belly'){
    const down=smooth(.13,1.94,t)*smooth(8.4,6.88,t)
    const roll=smooth(1.4,3.1,t)*smooth(6.93,5.6,t)
    return {x:-3+9*down,y:41-20*down+7*roll,z:-16*roll,height:122-35*down+3*roll,
      width:174-22*down,elevation:9+7*down-5*roll}
  } else if(scene==='stare'){
    height=115-7*smooth(3.15,8.98,t)
    elevation=6.7
    y=41.8-1.4*smooth(1.35,3.52,t)
    z=9
  } else if(scene==='dream'){
    height=59
    elevation=23
    x=-5
    y=13
    z=13
  } else if(scene==='leash'){
    const move=smooth(2.45,4.81,t)
    x=13+40*move
    z=15+59*move
    height=113-4*move
    elevation=10-3*move
    y=37
  } else if(scene==='peek'||scene==='chin'){
    x=scene==='peek'?-3:0
    y=scene==='peek'?63:59
    z=34
    height=68
    elevation=3
  } else if(scene==='care'){
    x=19
    y=59-3.5*smooth(2.27,3.67,t)*smooth(6.29,5.02,t)
    z=24
    height=65
    elevation=6
  } else if(scene==='sniff'||scene==='stretch'){
    x=8
    y=38
    elevation=7.5
    height=110
  } else if(scene==='nap'){
    const curl=smooth(4.53,8.52,t)
    height=119-51*curl
    elevation=10+13*curl
    x=-5
    y=36-23*curl
    z=13
  } else if(scene==='welcome'){
    x=-44+49*smooth(1.27,3.38,t)
    y=39
    height=116-5*smooth(2.25,5.19,t)
  } else if(scene==='outside'){
    x=18+139*smooth(2.35,3.81,t)
    z=-43+43*smooth(1.38,2.43,t)
    const jump=smooth(2.03,2.89,t)*smooth(4.82,3.62,t)
    height=121+41*jump
    y=43+20*jump
  }
  // The raised plume reaches above Dutch's head. Leave it room during
  // the turns and keep the longer tail in shot at the start of a walk.
  if(id==='dutch'){
    if(scene==='welcome'){
      x-=19*smooth(2.16,.58,t)
      return {x,y:45,z,height:128,elevation,width:202}
    }
    if(scene==='outside')return {x:x-6,y:y+5,z,height:height+12,elevation,width:197}
    if(scene==='leash'||scene==='wiggle'){
      y+=6
      height+=12
    }
    if(scene==='sniff'||scene==='stretch')return {x:0,y:41,z,height:119,elevation,width:160}
    if(scene==='care')y+=5
  }
  if(id==='ziggy'){
    // Leave air around his ears and the tail curled over his back.
    if(scene==='welcome')return {x:x-7*smooth(2.4,.7,t),y:43,z,height:124,elevation,width:190}
    if(scene==='stare'||scene==='care'){
      y+=4
      height+=10
    }
  }
  const width=scene==='stare'?72:scene==='welcome'?179:scene==='outside'?180:height*1.3
  return {x,y,z,height,elevation,width}
}

export function makeStage(canvas,{transparent=false,density=1,movie=false,dog='stella'}={}) {
  // On a laptop with two graphics chips, the desktop pets use the frugal one.
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:transparent,preserveDrawingBuffer:movie,
    powerPreference:transparent?'low-power':'default'})
  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(16,1,1,1200)
  const cast=new Map()
  function actor(id){
    if(!cast.has(id)){
      const cat=roster.isCat(id)
      const model=cat?makeCat(density,id):makeDog(id,density)
      const shadow=floorShadow()
      const props=new THREE.Group()
      const legacy=new THREE.Group()
      // Props share the framing, so they shrink around a small dog too.
      const size=cat?1:Math.min(1,roster.dogScale(id))
      legacy.scale.setScalar(size)
      props.add(legacy)
      const updateProps=cat?yarn(legacy,model):addProps(legacy,transparent,id)
      scene.add(model.group,shadow.plane,props)
      cast.set(id,{model,shadow,props,size,updateProps,showToy:toyShelf(props)})
    }
    return cast.get(id)
  }
  if(!transparent) scene.add(backdrop())
  const sun=new THREE.DirectionalLight(0xfff1db,2.35)
  sun.position.set(3,5,4)
  const rim=new THREE.DirectionalLight(0xfff7f2,2.2)
  rim.position.set(-2.1,2,-3)
  scene.add(sun,rim,new THREE.HemisphereLight(0xe6f6ff,0xffd6ba,1.7))

  function resize(width,height,pixelRatio) {
    camera.aspect=width/height
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width,height,false)
  }
  // Posing is cheap next to drawing. The overlay checks the pose first.
  function prepare(states,view,angle=0){
    const {x,y,z,height,elevation}=view
    if(view.viewport){
      const {left,top,width,height}=view.viewport
      camera.setViewOffset(width,height,-left,-top,canvas.clientWidth,canvas.clientHeight)
    }
    const size=Math.max(height,(view.width||height*1.13)/camera.aspect)
    const distance=Math.max(428,(view.width||0)*1.58)
    camera.far=distance+800
    camera.fov=2*Math.atan(size/(2*distance))/rad
    camera.updateProjectionMatrix()
    camera.position.set(x,y+distance*Math.sin(rad*elevation),z+distance*Math.cos(rad*elevation))
    camera.lookAt(x,y,z)
    camera.updateMatrixWorld()
    for(const {model,shadow,props} of cast.values())model.group.visible=shadow.plane.visible=props.visible=false
    for(const state of Array.isArray(states)?states:[states])place(state,angle)
  }
  const render=()=>renderer.render(scene,camera)
  function draw(...shot){
    prepare(...shot)
    render()
  }
  function place({pose,root,cue,extra,id=dog},angle){
    const {model,shadow,props,size,updateProps,showToy}=actor(id)
    props.visible=model.group.visible=true
    model.group.position.copy(root.origin)
    if(!transparent&&cue?.name==='peek')model.group.position.x+=size*(47-25*cue.reveal)
    if(!transparent&&cue?.name==='chin'){
      const {p,q}=headFrame(pose)
      const chin=p.add(rotated(roster.isLargeDog(id)?V(13.6,-10.4):id==='ziggy'?V(12.4,-10.6):V(9,-9),q))
      const settle=smooth(.76,1.71,cue.time)*smooth(6.88,6.04,cue.time)
      const ledge=roster.isLargeDog(id)?51.4:49.7*size
      model.group.position.y+=(ledge-chin.y*model.group.scale.y)*settle-45*size*(1-cue.reveal)
    }
    model.group.quaternion.copy(angles(root.yaw+angle))
    if(pose.bellyRoll){
      const {turn,offset}=rollFrame(pose.bellyRoll)
      offset.multiplyScalar(model.group.scale.y)
      model.group.position.add(offset.applyQuaternion(model.group.quaternion))
      model.group.quaternion.multiply(turn)
    }
    const joints=model.pose(pose)
    shadow.plane.visible=cue?.name!=='chin'&&cue?.name!=='peek'
    shadow.update(model,joints,pose.legs,pose.lift)
    updateProps(size===1?{pose,root,cue}:{pose,
      root:{...root,origin:root.origin.clone().divideScalar(size)},
      cue:cue&&{...cue,offset:(cue.offset||0)/size,origin:cue.origin?.clone().divideScalar(size)}},camera)
    showToy(extra)
  }
  return {resize,prepare,render,draw,camera,scene,get dog(){return actor(dog).model},model:id=>actor(id).model}
}
