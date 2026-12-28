import roster from '../desktop/roster.cjs'
import behavior from '../desktop/behavior.cjs'
import { activityFrame } from './activities.js'
import { makeStage } from './stage.js'
import { dogStrideLength, frame, stride } from './gait.js'
import { catStride } from './cat/gait.js'
import { stand, fitCat, catScale, scale as baseSize } from './cat/pose.js'
import { styleCat } from './cat/style.js'
import { styleDog } from './dog-style.js'
import { restPose } from './body.js'
import { habits } from './rhythm.js'
import { angles, tau } from './math.js'

const byId=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const scene=byId('scene')
const clock=byId('time')
const {ids,names,isCat,dogScale}=roster
const common=behavior.choices('stella').filter(c=>c.species==='all')
const controls=[
  ['cadence','Cadence',55,140,100,'%'],
  ['stride','Stride length',60,120,100,'%'],
  ['lift','Paw lift',50,175,100,'%'],
  ['bounce','Shoulder bounce',-3,3,0,' cm',.1],
  ['pitch','Head pitch',-20,20,0,'°'],
  ['tilt','Head tilt',-20,20,0,'°'],
  ['ear','Ear angle',-18,28,0,'°']
]
const initial=()=>Object.fromEntries(controls.map(([key,,,,value])=>[key,value]))
const settings=Object.fromEntries(ids.map(id=>[id,initial()]))
let selected=ids[0],solo=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let elapsed=0,last=0,stage,dirty=true
const walking=()=>scene.value==='walk'||scene.value==='trot'
function updateSelection(){
  byId('selected').textContent=names[selected]
  for(const [key,,,,,unit] of controls){
    const input=byId(key)
    input.value=settings[selected][key]
    input.disabled=!walking()&&['cadence','stride','lift','bounce'].includes(key)
    byId(key+'Value').value=input.value+unit
  }
  for(const button of byId('names').children)
    button.setAttribute('aria-pressed',button.value===selected)
  dirty=true
}

// Use the live contact solvers on a straight path, then recenter the
// camera on each torso. All pets sample the same scrubbed time.
function gait(id,t,options){
  const cat=isCat(id),trot=scene.value==='trot'
  const scale=cat?catScale(id):dogScale(id)
  const rate=cat?(trot?2.16:1.64):(trot?1.98:1.41)
  const speed=cat?(trot?95:61)*scale/baseSize:(trot?144:73)*dogStrideLength(id,trot)
  const phase=t*rate*habits[id].pace*options.cadence/100
  const route=c=>frame(c*speed/rate*options.stride/100)
  const pose=cat?fitCat(stand(t),id):restPose()
  const walk=cat?catStride:stride
  const root=walk(pose,route,phase,{amplitude:1,trot,scale,id,stepHeight:trot?8.2:5.7})
  const style=cat?styleCat:styleDog
  style(pose,id,t,{moving:1,trot,phase})
  if(id==='dutch'){
    pose.tail=7
    pose.open=.56
    pose.neckLift-=4.5
    pose.headPitch-=6
  }else if(id==='ziggy')pose.tail=11
  for(const {foot} of pose.legs){
    const ground=cat?1.49:2.6
    foot.y=ground+(foot.y-ground)*options.lift/100
  }
  pose.shoulder.y+=options.bounce*Math.sin(2*tau*phase)
  return {id,pose,root}
}
function sample(id,x,t){
  const s=settings[id]
  const state=walking()?gait(id,t,s):activityFrame(id,{id:scene.value,t,side:1,run:130})
  const {pose,root,extra}=state
  pose.headPitch+=s.pitch
  pose.roll+=s.tilt
  pose.earL+=s.ear
  pose.earR+=s.ear
  const camera=Number(byId('view').value)
  if(extra){
    extra.position.sub(root.origin).applyQuaternion(angles(camera))
    extra.position.x+=x
    extra.yaw+=camera
  }
  root.origin.set(x,0,0)
  root.yaw+=camera
  return state
}

function draw(now){
  if(playing&&last)elapsed=(elapsed+Math.min(100,now-last)*Number(byId('speed').value))%6600
  last=now
  if(playing||dirty){
    const pets=solo?[selected]:ids
    const states=pets.map((id,i)=>sample(id,(i-(pets.length-1)/2)*165,elapsed/1000))
    stage.draw(states,{x:0,y:42,z:0,width:pets.length*165,height:144,elevation:8})
    clock.value=elapsed
    byId('stamp').value=(elapsed/1000).toFixed(2)+' / 6.60 s'
    dirty=false
  }
  requestAnimationFrame(draw)
}

function pause(value){
  playing=!value
  byId('toggle').textContent=playing?'Pause':'Play'
}
function restart(){
  elapsed=0
  dirty=true
}
function init(){
  for(const {id,title} of [{id:'walk',title:'Walk'},{id:'trot',title:'Trot'},...common])
    scene.add(new Option(title,id))
  scene.onchange=()=>{restart();updateSelection()}
  byId('view').onchange=()=>{dirty=true}
  for(const id of ids){
    const button=document.createElement('button')
    button.textContent=names[id]
    button.value=id
    button.onclick=()=>{selected=id;updateSelection()}
    byId('names').append(button)
  }
  for(const [key,title,min,max,,unit,step=1] of controls){
    const label=document.createElement('label')
    const input=document.createElement('input')
    const output=document.createElement('output')
    Object.assign(input,{type:'range',id:key,min,max,step})
    output.id=key+'Value'
    output.htmlFor.add(key)
    label.htmlFor=key
    label.append(title,output,input)
    byId('parameters').append(label)
    input.oninput=()=>{
      settings[selected][key]=input.valueAsNumber
      output.value=input.value+unit
      dirty=true
    }
  }
  byId('toggle').onclick=()=>pause(playing)
  byId('restart').onclick=restart
  byId('reset').onclick=()=>{settings[selected]=initial();updateSelection()}
  byId('save').onclick=()=>{
    const data=new Blob([JSON.stringify(settings,null,2)],{type:'application/json'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(data)
    link.download='desk-critters-motion.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  byId('solo').onclick=()=>{
    solo=!solo
    byId('viewport').classList.toggle('solo',solo)
    byId('solo').setAttribute('aria-pressed',solo)
    dirty=true
  }
  clock.oninput=()=>{pause(true);elapsed=clock.valueAsNumber;dirty=true}
  pause(!playing)
  updateSelection()
  stage=makeStage(canvas,{density:.31})
  new ResizeObserver(()=>{
    stage.resize(canvas.clientWidth,canvas.clientHeight,Math.min(devicePixelRatio,2))
    dirty=true
  }).observe(canvas)
  requestAnimationFrame(draw)
}
try { init() } catch(error) {
  byId('error').textContent='Studio needs WebGL 2. '+error.message
  byId('error').hidden=false
}
