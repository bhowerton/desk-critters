import { makeStage } from './stage.js'
import { Companion } from './live.js'
import { Cat } from './cat/live.js'
import { clipsForCat } from './cat/scenes.js'
import { clamp, smooth, mix } from './math.js'
import { bindPetting,targets } from './interaction.js'
import { clips } from './clips.js'
import placementMath from '../desktop/placement.cjs'
import roster from '../desktop/roster.cjs'

const {maxLift,strip,crossing,neighbor,restoreSpot}=placementMath

function init(bridge) {
  const canvas=document.querySelector('canvas')
  const params=new URLSearchParams(location.search)
  const id=params.get('dog')
  const seed=params.has('seed')?Number(params.get('seed')):undefined
  const cat=roster.isCat(id)
  const dog=Object.hasOwn(roster.names,id)?id:'stella'
  const stage=makeStage(canvas,{transparent:true,density:.22,dog})
  const gl=canvas.getContext('webgl2')
  const live=cat?new Cat(dog,seed):new Companion(dog,seed)
  let paired=false,reportAt=0
  let scale=1.08,width,height,pixels,field=false
  let paused=false,last=0,hit=false,mouse={x:-1,y:-1}
  let box,points,dragging=false,passThrough=false,overSince=null
  let edge=null,bounds=null,reminder=false,downloadUntil=0
  let area,areas=[],bottomOnly=true,travel=true,cursorId,previousId
  const firstTrip=({stella:18,molly:48,clementine:67,lady:89,clio:111,blueboy:133})[dog]*live.random(.87,1.13)
  const span=dog==='blueboy'?220:196
  let raised=0,displayId,pitch=6.1,tripAt=firstTrip,grip,shiftY=0
  const pixel=new Uint8Array(4)

  function resize() {
    // Include the distant quail during the initial search. Keep the same
    // projection and pointer coordinates as the narrower everyday canvas.
    width=Math.ceil((field?400:span)*scale)
    height=Math.ceil(158*scale)
    pixels=Math.min(devicePixelRatio,2)
    canvas.style.width=width+'px'
    canvas.style.height=height+'px'
    stage.resize(width,height,pixels)
  }
  resize()
  window.onresize=()=>{if(pixels!==Math.min(devicePixelRatio,2))resize()}
  const worldX=x=>(x-area.width*.5)/scale
  const pointerX=()=>worldX(clamp(mouse.x,0,area.width))
  function useArea(next){
    area=next
    live.halfWidth=area.width*.5/scale
    live.roamDepth=bottomOnly?0:maxLift(area,scale)/scale
    live.centerDepth=-clamp(area.height*.5/scale-59,0,live.roamDepth)
  }
  function relocate({x,lift,held=false,hand}){
    setEdge(null)
    live.relocate(worldX(x),-lift/scale,held,hand&&{x:hand.x/scale,y:hand.y/scale})
    overSince=null
    if(!held)tripAt=live.time+live.random(66,119)
    pitch=6.1
  }
  function refit(previous,previousScale){
    const {x,z}=live.root.origin
    const spot={x:.5+x*previousScale/previous.width,lift:-z*previousScale/previous.height}
    relocate({...restoreSpot(area,spot,{bottomOnly,size:scale}),held:live.held})
  }
  function layout(data){
    const old=area
    const restrict=!bottomOnly&&data.bottomOnly
    const explore=old&&bottomOnly&&!data.bottomOnly
    const interrupt=live.motion?.trip||live.wish?.trip
    areas=data.areas
    bottomOnly=data.bottomOnly
    travel=data.travel
    displayId=null
    useArea(areas.find(a=>a.id===data.id))
    if(data.spot){
      relocate(data.spot)
      if(data.spawn){
        live.settleUntil=0
        live.nextWalk=live.time+live.firstWalk
        live.sitAt=Infinity
        tripAt=live.time+firstTrip
      }
    }
    else if(old&&(interrupt||restrict||old.id!==area.id||old.width!==area.width||old.height!==area.height)){
      refit(old,scale)
    }
    if(explore&&!live.sleep&&!live.staring&&!live.held&&!dragging&&!live.scene&&!live.quiet){
      live.nextWalk=Math.min(live.nextWalk,live.time+live.random(.49,4.72))
      live.explore=true
    }
  }
  live.nextTrip=()=>{
    if(!travel||live.time<tripAt||areas.length<2)return
    const next=neighbor(areas,area.id,cursorId,previousId)
    if(!next)return
    return {...crossing(area,next,scale,bottomOnly,live.root.origin),arrive(){
      previousId=area.id
      useArea(next)
      live.pointer=null
      tripAt=live.time+live.random(66,119)
    }}
  }
  function setEdge(active){
    if(active===edge)return
    edge=active
    bounds=undefined
    bridge.edge(active)
  }
  function accept(over,force=false){
    const active=(over||dragging)&&!paused&&!passThrough
    if(!force&&active===hit)return
    hit=active
    bridge.overDog(hit,dragging)
  }
  function local(x,y){
    const dx=x-box.left
    return {x:box.reverse?width-dx:dx,y:y-box.top}
  }
  const release=bindPetting(canvas,live,{
    locate(x,y){
      if(!box||!points||passThrough)return null
      const p=local(x,y)
      const zone=points.zone(p.x,p.y)
      return zone||(!dragging&&hit?'back':null)
    },
    hold(pressed,e,carried){
      dragging=pressed
      if(pressed)grip={x:e.clientX-box.left-width/2,y:e.clientY-box.top-height}
      if(carried)bridge.drag(null)
      canvas.style.cursor=pressed?'grabbing':'grab'
      overSince=null
      accept(pressed||hit&&!carried,true)
    },
    pickup(){bridge.drag(grip)}
  })
  canvas.oncontextmenu=e=>{e.preventDefault();overSince=null;bridge.contextMenu()}
  bridge.onMove((x,y,moved=true,id)=>{
    if(!area)return
    cursorId=id
    if(Math.hypot(x-mouse.x,y-mouse.y)>4)overSince=null
    mouse={x,y}
    live.watch(worldX(x),(innerHeight+shiftY-y)/scale-13,moved&&!edge&&!dragging)
  })
  bridge.onCommand(({name,data})=>{
    if(name==='pause'){
      paused=true
      release()
      setEdge(null)
      accept(false)
      reminder=false
      downloadUntil=0
    } else if(name==='pair'){
      paired=data
      reportAt=0
      live.neighbor=null
      live.territory=null
      if(!paired&&live.match)live.stopPlay(live.match.token)
    } else if(['neighbor','territory','meet','play','stop-play'].includes(name)){
      live.receive(name,data)
    } else if(name==='resume'){
      paused=false
      displayId=null
      last=performance.now()
    } else if(name==='size'){
      const old=scale
      scale=data
      resize()
      if(area&&old!==scale){
        useArea(area)
        refit(area,old)
      }
    } else if(name==='layout')layout(data)
    else if(name==='relocate'){
      const next=areas.find(a=>a.id===data.id)
      if(next){
        useArea(next)
        relocate(data)
      }
    } else if(name==='clock'){
      live.setClock(data.hour,data.walkHour)
      live.quiet=data.quiet
      live.windows=data.windows&&!bottomOnly
      passThrough=data.passThrough
      live.autoStare=!passThrough
      if(live.quiet){
        reminder=false
        downloadUntil=0
      }
      if((live.quiet||passThrough)&&live.staring&&live.autoAttention){
        live.acknowledge()
        live.nextWalk=live.time+.1
      }
      if(passThrough){release();accept(false)}
    } else if(name==='window')bounds=data
    else if(name==='download')downloadUntil=live.time+30
    else if(name==='walk-time')reminder=true
    else if(name==='come')live.call(pointerX())
    else if(name==='chase')live.chase(pointerX())
    else if(name==='scoot'){
      if(!live.scoot(pointerX()))live.call(live.root.origin.x>0?-110:110)
    }
    else if(name==='pet')live.pet()
    else if((cat?clipsForCat(dog):clips).some(c=>c.id===name)&&!(bottomOnly&&['peek','chin'].includes(name)))live.act(name)
  })

  // Most of the time Stella only needs a strip above the Dock/taskbar.
  // During a peek, reflect a left-facing pose when the right side is free.
  // During a chin rest, lock the projected jaw to the top of the window.
  function placement({root,cue}) {
    const result={left:(area.width-width)*.5+root.origin.x*scale,top:innerHeight-height+shiftY,
      maxX:width,maxY:height,reverse:false}
    if(cue?.clock==null)return result
    const {clock,name,reveal,duration}=cue
    if(clock<0||clock>duration) {
      const duck=clock<0?smooth(-.49,-.03,clock):smooth(duration+.49,duration+.03,clock)
      result.top+=height*duck
      return result
    }
    if(bounds===undefined){
      result.top=innerHeight
      return result
    }
    const rect=bounds
    const r=rect&&rect.x<innerWidth&&rect.x+rect.width>0&&rect.y<innerHeight&&rect.y+rect.height>0?rect:null
    const margin=43*scale
    if(name==='chin'){
      const usable=r&&r.y>margin
      const line=usable?r.y:innerHeight
      const center=usable?clamp(r.x+r.width*.61,margin,innerWidth-margin):innerWidth*.64
      const settle=smooth(.75,1.73,clock)*smooth(6.91,6.02,clock)
      result.left=center-points.chin.x
      result.top=line-points.chin.y+scale*(46*(1-reveal)-5.4*(1-settle)+.16)
      result.maxY=clamp(line-result.top,0,height)
    }else{
      const left=r?r.x:0,right=r?innerWidth-r.x-r.width:0
      const usable=r&&Math.max(left,right)>margin
      const reverse=usable?right>left:root.origin.x<0
      const line=usable?(reverse?r.x+r.width:r.x):(reverse?0:innerWidth)
      const offset=scale*(47-25*reveal)
      const center=usable?clamp(r.y+r.height*.47,margin,innerHeight-margin):innerHeight*.68
      result.left=line-width*.5+(reverse?-offset:offset)
      result.top=center-points.head.y
      result.maxX=clamp(width*.5-offset,0,width)
      result.reverse=reverse
    }
    return result
  }

  // Sample our own transparent render target, respecting both occlusion
  // and reflection. Pass clicks through while getting out of the way.
  function target() {
    let over=false
    const {x,y}=local(mouse.x,mouse.y)
    if(!passThrough&&live.time>live.dodgeUntil&&x>=0&&x<box.maxX&&y>=0&&y<box.maxY){
      const px=Math.min(canvas.width-1,Math.floor(x*pixels))
      const py=Math.max(0,canvas.height-1-Math.floor(y*pixels))
      gl.readPixels(px,py,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      over=pixel[3]>212
    }
    if(over&&!dragging&&live.free&&!live.quiet){
      overSince??=live.time
      if(live.time-overSince>1.08&&live.scoot(pointerX()))over=false
    }else overSince=null
    accept(over)
  }
  const draw=now=>{
    const idle=live.sleep>7.55&&!live.wake
    const dreaming=idle&&(live.sleep-7.55)%27.4<6.33
    const fast=live.motion||live.scene&&!idle||live.match||live.wake||live.wish||dragging||live.carry||live.affection>.05
    const step=fast?1000/60:idle&&!dreaming?1000/12:1000/30
    if(area&&!paused&&now-last>=step-1.5){
      if(pixels!==Math.min(devicePixelRatio,2))resize()
      const dt=clamp((now-last)/1000,0,.105)
      last=now
      if(reminder&&!dragging&&!live.carry&&!live.scene&&!live.wish&&!live.match){
        live.act('leash')
        reminder=false
      }else if(!dragging&&downloadUntil>live.time&&(live.free||live.autoNap&&live.sleep&&!live.wake)){
        live.act(cat?'pounce':'sniff')
        downloadUntil=0
      }
      const depth=live.root.origin.z
      const state=live.update(dt,area.width/scale,Date.now()/1000)
      if(paired&&now>=reportAt){
        bridge.report(live.report(area.id,area.width/scale))
        reportAt=now+(live.match?90:260)
      }
      const advance=Math.abs(live.root.origin.z-depth)/Math.max(.001,dt)
      pitch=mix(pitch,6.1+25*smooth(4,70,advance),1-Math.exp(-6*dt))
      const offset=bottomOnly?0:Math.round(-live.root.origin.z*scale)
      if(raised!==offset||displayId!==area.id){
        raised=offset
        displayId=area.id
        const bounds=strip(area,offset)
        shiftY=area.y+area.height-offset-bounds.y-bounds.height
        if(!live.held)bridge.position(displayId,offset)
      }
      const {cue}=state
      const needsField=cue?.name==='bird'
      if(field!==needsField){
        field=needsField
        resize()
      }
      setEdge(cue?.clock>=0&&cue.clock<=cue.duration?cue.name:null)
      const x=state.root.origin.x
      stage.draw(state,{x,y:64,z:state.root.origin.z,height:158,width:span,elevation:pitch})
      points=targets(stage,state.pose,width,height)
      box=placement(state)
      const dy=box.top-(innerHeight-height)
      canvas.style.transform='translate3d('+box.left+'px,'+dy+'px,0)'+(box.reverse?' scaleX(-1)':'')
      canvas.style.clipPath=edge?'inset(0 '+(width-box.maxX)+'px '+(height-box.maxY)+'px 0)':'none'
      target()
    }
    requestAnimationFrame(draw)
  }
  draw(1000/30)
  bridge.ready()
}
window.addEventListener('error',e=>window.desktop.failed(e.message))
init(window.desktop)
