import * as THREE from 'three'
import { V, rotated, smooth, between, peak, clamp } from './math.js'
import { atWorld } from './gait.js'
import { headFrame } from './body.js'
import { leashGrip } from './moments.js'
import { quail } from './quail.js'
import roster from '../desktop/roster.cjs'

function pointer(){
  const group=new THREE.Group()
  for(const edge of [true,false]){
    const path=new THREE.Shape()
    const vertices=edge
      ? [[-.51,.98],[7.24,-5.43],[4.41,-5.64],[6.03,-9.16],[3.77,-10.27],[2.1,-6.54],[-.47,-9]]
      : [[0,0],[6.05,-5.04],[3.63,-5.23],[5.4,-8.95],[3.99,-9.61],[2.28,-5.72],[0,-7.87]]
    for(const [i,[x,y]] of vertices.entries()) i?path.lineTo(x,y):path.moveTo(x,y)
    path.closePath()
    const mat=new THREE.MeshBasicMaterial({color:edge?0xfffdf7:0x1a1b25,depthTest:false})
    const arrow=new THREE.Mesh(new THREE.ShapeGeometry(path),mat)
    arrow.renderOrder=edge?9:10
    group.add(arrow)
  }
  return group
}

function leash(){
  const group=new THREE.Group()
  const red=new THREE.MeshStandardMaterial({color:0xe94a3d,roughness:.55})
  const dark=new THREE.MeshStandardMaterial({color:0xa82929})
  const brass=new THREE.MeshStandardMaterial({color:0xffc279,roughness:.23,metalness:.34})
  const silver=new THREE.MeshStandardMaterial({color:0xa8b4bd,roughness:.24,metalness:.28})
  function add(geo,mat,p=V()){
    const m=new THREE.Mesh(geo,mat)
    m.position.copy(p)
    group.add(m)
    return m
  }
  const webbing=new THREE.CatmullRomCurve3([
    V(.2,1,-.9),V(-2,4,-1.1),V(-3.7,9,-.7),V(-3.84,13,0),V(-2.2,15.53,.5),
    V(.7,16.06,.46),V(3.23,14.38,-.48),V(4,11.33,-.76),V(3.03,6,0),
    V(.68,1.9,.78),V(0,0,.64)
  ])
  add(new THREE.TubeGeometry(webbing,94,1.13,14,false),red)
  const fastening=new THREE.BoxGeometry(2.89,4.61,2.4)
  add(fastening,dark,V(0,.53,0))
  add(new THREE.BoxGeometry(2.89,4.24,.17),red,V(0,.65,1.21))
  for(let y of [-.36,1.52]) add(new THREE.SphereGeometry(.43,16,10),brass,V(0,y,1.32))
  add(new THREE.CylinderGeometry(.84,.84,2.45,18),silver,V(0,-2.8,0))
  add(new THREE.CylinderGeometry(1.13,1.13,.74,18),brass,V(0,-4.1,0))
  add(new THREE.TorusGeometry(1.58,.45,12,40),silver,V(0,-6.24,0)).scale.y=1.2
  return group
}

function shapeMesh(points,color,depth){
  const path=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)))
  const geo=new THREE.ExtrudeGeometry(path,{depth,bevelSize:.19,bevelThickness:.13,bevelSegments:3})
  return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.48}))
}
function download(){
  const page=shapeMesh([[-5,0],[5,0],[5,9],[1.6,12.4],[-5,12.4]],0x457de0,1.15)
  const fold=shapeMesh([[1.6,12.27],[4.87,9],[1.6,9]],0xafdafa,.16)
  fold.position.z=1.2
  const mark=shapeMesh([[-.77,8.5],[.77,8.5],[.77,5.77],[2.78,5.77],[0,2.89],[-2.78,5.77],[-.77,5.77]],0xffffff,.12)
  mark.position.z=1.23
  const bar=shapeMesh([[-2.65,1.5],[2.65,1.5],[2.65,2.08],[-2.65,2.08]],0xffffff,.13)
  bar.position.z=1.23
  page.add(mark,bar,fold)
  return page
}

function contactShadow(){
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
    vertexShader:`varying vec2 v;
      void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; uniform float strength;
      void main(){float d=dot(v,v);gl_FragColor=vec4(.061,.072,.144,
        strength*(.32*exp(-41.*d)+.19*exp(-19.*d)));}`
  })
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat)
  plane.rotation.x=-Math.PI*.5
  return plane
}

// A stand-in for a window in the offline studio. Desktop builds use
// actual window edges and never draw this panel.
function panel(){
  const group=new THREE.Group()
  const shape=new THREE.Shape()
  shape.moveTo(0,-180)
  shape.lineTo(0,-3)
  shape.quadraticCurveTo(0,0,3,0)
  shape.lineTo(160,0)
  shape.lineTo(160,-180)
  const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:0xf9fafb}))
  const rail=mesh.clone()
  rail.material=new THREE.MeshBasicMaterial({color:0xe3e8f1})
  rail.scale.y=.05
  rail.position.z=.1
  group.add(mesh,rail)
  for (const [i,color] of [0xf58472,0xf7be5d,0x69c28f].entries()){
    const dot=new THREE.Mesh(new THREE.CircleGeometry(1.08,32),new THREE.MeshBasicMaterial({color}))
    dot.position.set(5.16+3.84*i,-4.5,.24)
    group.add(dot)
  }
  for(let i=0;i<5;i++){
    const bar=new THREE.Mesh(new THREE.PlaneGeometry(i%2?43:57,1.33),new THREE.MeshBasicMaterial({color:0xe6eaf0}))
    bar.position.set(i%2?26.5:33.5,-16-i*5,.11)
    group.add(bar)
  }
  return group
}

export function addProps(scene,transparent,id) {
  // The stage already shrinks this group around a small dog.
  const reach=p=>p.multiplyScalar(Math.max(1,roster.dogScale(id)))
  const arrow=pointer(),lead=leash(),file=download(),shadow=contactShadow()
  let bird
  const windowPanel=transparent?null:panel()
  if(windowPanel)scene.add(windowPanel)
  scene.add(arrow,lead,file,shadow)

  return function update({cue,root,pose},camera) {
    lead.visible=cue?.name==='leash'||cue?.name==='carry'
    arrow.visible=cue?.name==='stroke'||cue?.name==='caress'
    file.visible=cue?.name==='download'
    shadow.visible=file.visible||cue?.name==='carry'
    if(cue?.name==='bird'){
      if(!bird){
        bird=quail()
        scene.add(bird.group)
      }
      bird.group.visible=shadow.visible=true
      const f=bird.move(cue)
      shadow.position.set(bird.group.position.x,.05,f.z)
      shadow.scale.set(31,18,1)
      shadow.material.uniforms.strength.value=f.visible*smooth(30,6,f.y)
    }else if(bird)bird.group.visible=false
    if(windowPanel){
      windowPanel.visible=cue?.name==='peek'||cue?.name==='chin'
      if(cue?.name==='peek')windowPanel.position.set(1,88,62)
      else windowPanel.position.set(-31,51.56,62)
    }
    if(file.visible){
      const t=cue.time
      const scale=smooth(0,.36,t)*smooth(5.84,5.39,t)
      file.position.copy(atWorld(root,reach(V(57,.5+11*peak((t-.06)/.21)+1.14*peak((t-.46)/.09),.23))))
      file.rotation.set(-.16,-.32,-.13+.32*peak((t-.22)/.24))
      file.scale.setScalar(Math.max(.001,scale))
      shadow.position.set(file.position.x,.1,file.position.z)
      shadow.scale.set(27,14,1)
      shadow.material.uniforms.strength.value=scale*smooth(11,.5,file.position.y)
    }
    if(cue?.name==='carry'){
      const t=cue.time
      const grip=between(cue.origin,atWorld(root,reach(leashGrip(pose))),cue.grip)
      const scale=Math.max(.001,smooth(-.02,.36,t)*smooth(7.24,6.91,t))
      const lifted=smooth(5,28,grip.y)
      const swing=.32*Math.sin(7*t-.41)*Math.exp(-.65*Math.max(0,t-3.95))
      // The clasp slides along the ground until it lifts free. Match the
      // angular speed there, then ease into a suspended pendulum.
      const rise=(grip.y-1.38)/25
      const tilt=rise<.75?-Math.acos(clamp(rise)):-Math.acos(.75)*clamp((1.71-rise)/.96)**2
      lead.rotation.set(tilt+.15*smooth(27,48,grip.y)*Math.sin(t*5.3),.28*lifted*Math.sin(4.3*t),lifted*(swing-.12),'ZXY')
      lead.position.copy(grip).sub(rotated(V(.1,16,.34).multiplyScalar(scale),lead.quaternion))
      lead.scale.setScalar(scale)
      const mid=lead.position.clone().add(rotated(V(0,6.2*scale),lead.quaternion))
      shadow.position.set(mid.x,.1,mid.z)
      shadow.scale.set(22,46,1)
      shadow.material.uniforms.strength.value=scale*smooth(28,3,mid.y)
    } else if(lead.visible){
      const t=cue.time
      const appear=smooth(-.01,.27,t),leave=smooth(3.66,4.16,t)
      const jump=36*peak((t-3.06)/.42)
      const x=64+15*smooth(1.18,1.94,t)+110*smooth(2.55,3.62,t)
      lead.position.set((cue.offset||0)+x+4*Math.cos(t*2.3),80+jump+23*(1-appear+leave)+2.5*Math.sin(t*5),17+root.origin.z)
      lead.rotation.set(.1,.45*Math.sin(t*3.61),-.49+.31*Math.sin(t*4.46+.7)*(.36+Math.exp(-t)))
      lead.scale.setScalar(Math.max(.001,(appear-leave)*(1+.14*peak((t-.29)/.07))))
    }
    if(cue?.name==='caress'){
      const t=cue.time
      const {p,q}=headFrame(pose)
      const low=id==='molly'||id==='dutch'
      const ear=p.clone().add(rotated(V(-4,(low?-1.8:id==='lady'?4:id==='ziggy'?8.3:7.42)+1.66*Math.cos(13*t),id==='dutch'?11:id==='ziggy'?9.8:9),q))
      const bib=pose.shoulder.clone().add(V(10.2,1.32+2.37*Math.cos(t*11.1),4.6))
      const hand=between(ear,bib,smooth(2.62,3.62,t))
      const enter=between(V(-9,68,43),atWorld(root,reach(hand)),smooth(.04,.63,t))
      arrow.position.copy(between(enter,V(27.2,60,54),smooth(5.09,5.94,t)))
      arrow.scale.setScalar(Math.max(.001,.69*smooth(0,.23,t)*smooth(7.75,7.28,t)))
      arrow.quaternion.copy(camera.quaternion)
    } else if(arrow.visible){
      const t=cue.time
      const {p,q}=headFrame(pose)
      const cheek=atWorld(root,reach(p.add(rotated(V(-3+1.91*Math.cos(7*t),-.6+1.22*Math.sin(7*t),6.2),q))))
      const approach=between(V(27,70,20),V(54,69,21),smooth(.37,1.94,t))
      const start=between(approach,cheek,smooth(2,2.83,t))
      arrow.position.copy(between(start,V(75,58,27),smooth(4.28,5.09,t)))
      arrow.scale.setScalar(Math.max(.001,.69*smooth(0,.16,t)*smooth(5.24,4.81,t)))
      arrow.quaternion.copy(camera.quaternion)
    }
  }
}
