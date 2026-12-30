import { makeStage } from './stage.js'
import { Companion } from './live.js'
import { Cat } from './cat/live.js'
import { clipsForCat } from './cat/scenes.js'
import { clamp, smooth, mix } from './math.js'
import { bindPetting,targets } from './interaction.js'
import { Pace,full,gentle } from './pace.js'
import { clips } from './clips.js'
import placementMath from '../desktop/placement.cjs'
import roster from '../desktop/roster.cjs'
import catalog from '../desktop/behavior.cjs'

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
  const pace=new Pace(stage.dog)
  let paired=false,watched=false,reportAt=0
  let scale=1.08,width,height,pixels,field=false
  let paused=false,last=0,hit=false,mouse={x:-1,y:-1}
  let step=full,timer=null,waiting=false,redraw=true,probe=true,solid=false,saving=false
  let box,points,dragging=false,passThrough=false,overSince=null,menuUntil=0
  let edge=null,bounds=null,reminder=null
  let area,areas=[],bottomOnly=true,travel=true,cursorId,previousId
  const firstTrip=({stella:18,molly:48,clementine:67,lady:89,clio:111,blueboy:133,dutch:155,ziggy:177})[dog]*live.random(.87,1.13)
  const span=cat?Math.max(196,2*live.edgeMargin):196
  let raised=0,displayId,pitch=6.1,tripAt=firstTrip,grip,shiftY=0
  const pixel=new Uint8Array(4)
  const cleanup=document.getElementById('cleanup')
  let mess=null,sound,lastScene,lastSound=-Infinity
  function removeMess(){
    mess=null
    cleanup.hidden=true
  }
  cleanup.onclick=removeMess
  // The answer floats over the dog for half a minute. The paw menu and the
  // dog's own menu keep both choices for longer.
  const walk=document.getElementById('walk')
  let ask=null
  for(const button of walk.children)button.onclick=()=>{
    ask=null
    walk.hidden=true
    bridge.walkReply(button.dataset.reply)
  }
  function updateAsk(x){
    if(ask&&live.time>ask.until)ask=null
    walk.hidden=!ask||passThrough||!!edge||raised>0||dragging||!!live.carry
    if(walk.hidden)return
    walk.lastElementChild.hidden=ask.again
    const half=walk.offsetWidth/2+8
    walk.style.left=clamp(area.width/2+scale*x,half,Math.max(half,area.width-half))+'px'
    walk.style.bottom=Math.min(innerHeight-40,104*scale)+'px'
  }
  live.onTouch=zone=>bridge.touched(zone)
  live.onMess=state=>{
    const b=live.behavior
    if(b.visible)mess={x:state.extra.position.x-(cat?14*live.scale:0),created:live.time,display:area.id}
    if(cat&&!live.quiet&&b.zoomies!=='off'&&!b.reduced&&live.random()<.35){
      live.wish={action:'zoom',spontaneous:true}
    }
  }
  function updateMess(){
    if(!mess)return
    const b=live.behavior
    if(!b.visible||b.bathroom==='off'||area.id!==mess.display||
      (passThrough||b.cleanup==='auto')&&live.time-mess.created>b.delay)return removeMess()
    cleanup.hidden=!!edge||raised>0
    cleanup.style.left=clamp(area.width/2+scale*mess.x,15,area.width-15)+'px'
    cleanup.style.bottom=9*scale+'px'
    cleanup.style.transform='translateX(-50%) scale('+scale*.83+')'
  }
  function playSound(){
    const scene=live.scene??live.match
    if(lastScene===scene)return
    lastScene=scene
    if(!scene||live.quiet||!live.behavior.sound||live.time-lastSound<12)return
    if(live.match&&!live.match.leader)return
    const action=scene.id??scene.social
    const clip=['zoom','groupZoom','wiggle','leash','party','jump','pounce'].includes(action)?'tag':
      ['beg','grin','tilt','invite','fetch','greetPair','hunt'].includes(action)?cat?'meow':'woof':null
    if(!clip)return
    lastSound=live.time
    sound=new Audio(clip+'.mp3')
    sound.volume=.22
    sound.play().catch(()=>{})
  }

  function resize() {
    // Include the distant quail during the initial search. Keep the same
    // projection and pointer coordinates as the narrower everyday canvas.
    width=Math.ceil((field?400:span)*scale)
    height=Math.ceil(158*scale)
    pixels=Math.min(devicePixelRatio,2)
    canvas.style.width=width+'px'
    canvas.style.height=height+'px'
    stage.resize(width,height,pixels)
    redraw=true
  }
  resize()
  window.onresize=()=>{
    if(pixels!==Math.min(devicePixelRatio,2))resize()
    // The strip can change height without any change to the pet.
    redraw=true
    wake()
  }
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
    if(!travel||live.time<tripAt||areas.length<2||live.behavior.reduced)return
    const next=neighbor(areas,area.id,cursorId,previousId)
    if(!next)return
    return {...crossing(area,next,scale,bottomOnly,live.root.origin),arrive(){
      previousId=area.id
      useArea(next)
      live.pointer=null
      live.trail=null
      live.favorite=null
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
    const active=!!(over||dragging)&&!paused&&!passThrough
    if(!force&&active===hit)return
    hit=active
    bridge.overDog(hit,dragging)
  }
  function local(x,y){
    const dx=x-box.left
    return {x:box.reverse?width-dx:dx,y:y-box.top}
  }
  let throwing
  function aim(e){
    if(!throwing||throwing!==live.scene)return
    const s=throwing
    const side=s.side??1
    s.throw={x:s.x+side*clamp(side*(worldX(e.clientX)-s.x),12,116),
      y:clamp((innerHeight+shiftY-e.clientY)/scale-15,6,78)}
    s.distance=clamp(Math.abs(s.throw.x-s.x)*3,112,s.run??112)
  }
  canvas.addEventListener('pointerdown',e=>{
    const s=live.scene
    if(passThrough||e.button||!s||s.id!=='fetch'||!box)return
    const ball=live.lastFrame.extra?.position
    if(!ball)return
    const x=worldX(e.clientX),y=(innerHeight+shiftY-e.clientY)/scale-15
    if(Math.hypot(x-ball.x,y-ball.y)>13)return
    e.stopImmediatePropagation()
    throwing=s
    s.aiming=true
    s.t=.5
    canvas.setPointerCapture(e.pointerId)
    aim(e)
  })
  canvas.addEventListener('pointermove',aim)
  function toss(){
    if(throwing)throwing.aiming=false
    throwing=null
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,toss)
  window.addEventListener('blur',toss)
  const release=bindPetting(canvas,live,{
    locate(x,y){
      if(!box||!points||passThrough)return null
      const p=local(x,y)
      const zone=points.zone(p.x,p.y)
      return zone||(!dragging&&hit?'back':null)
    },
    hold(pressed,e,carried){
      dragging=pressed
      wake()
      if(pressed)grip={x:e.clientX-box.left-width/2,y:e.clientY-box.top-height}
      if(carried)bridge.drag(null)
      canvas.style.cursor=pressed?'grabbing':'grab'
      overSince=null
      accept(pressed||hit&&!carried,true)
    },
    pickup(){bridge.drag(grip)}
  })
  canvas.oncontextmenu=e=>{
    e.preventDefault()
    // A Control-click also starts a stroke, and the menu swallows its release.
    release()
    overSince=null
    bridge.contextMenu()
  }
  bridge.onMove((x,y,moved=true,id)=>{
    if(!area)return
    cursorId=id
    if(Math.hypot(x-mouse.x,y-mouse.y)>4)overSince=null
    mouse={x,y}
    live.watch(worldX(x),(innerHeight+shiftY-y)/scale-13,moved&&!edge&&!dragging)
    // Answer a pointer over the pet without waiting for the next look.
    probe=true
    if(inside())wake()
  })
  bridge.onCommand(({name,data})=>{
    // Routine news about the household can wait for the next look.
    if(!['neighbor','territory','clock','present','pair'].includes(name)){
      redraw=true
      wake()
    }
    if(name==='pause'){
      paused=true
      menuUntil=0
      ask=null
      toss()
      sound?.pause()
      release()
      setEdge(null)
      accept(false)
      reminder=null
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
      watched=data.makeRoom
      live.windows=data.windows&&!bottomOnly
      live.configure(data.behavior)
      live.favoriteSpot=data.favorite
      if(live.quiet||!live.behavior.sound)sound?.pause()
      passThrough=data.passThrough
      saving=!!data.saving
      live.autoStare=!passThrough&&live.behavior.follow!=='off'&&!live.behavior.reduced
      if(live.quiet)reminder=ask=null
      if((live.quiet||!live.autoStare)&&live.staring&&live.autoAttention){
        live.acknowledge()
        live.nextWalk=live.time+.1
      }
      if(passThrough){toss();release();accept(false)}
    } else if(name==='menu')menuUntil=data?live.time+60:0
    else if(name==='present')live.present(data)
    else if(name==='room')live.makeRoom(data)
    else if(name==='window')bounds=data
    else if(name==='break'){
      if(live.free&&!live.quiet&&!mess&&live.behavior.bathroom!=='off'&&live.sinceTouch<26){
        live.wish={action:'potty',spontaneous:true}
        bridge.tookBreak()
      }
    }
    else if(Object.hasOwn(catalog.byId,name))live.act(name)
    else if(name==='walk-time')reminder=data
    else if(name==='walk-answered')reminder=ask=null
    else if(name==='welcome-home'){
      live.call(pointerX())
      live.welcomeBack=true
    }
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
  function placement({root,cue,ledge}) {
    const result={left:(area.width-width)*.5+root.origin.x*scale,top:innerHeight-height+shiftY,
      maxX:width,maxY:height,reverse:false}
    if(ledge&&edge&&bounds){
      const {action,t}=ledge
      const span=Math.max(0,bounds.width-140*scale)
      const u=action==='windowwalk'?smooth(.6,6,t):action==='focus'?.96:.09
      const x=clamp(bounds.x+70*scale+u*span,66*scale,innerWidth-66*scale)
      const up=smooth(0,.71,t)*smooth(6.6,5.94,t)
      result.left=x-width/2
      result.top=bounds.y-height+15*scale+(1-up)*96*scale
      if(action==='ambush')result.top+=scale*44*smooth(2.86,2.34,t)
      result.maxY=clamp(bounds.y-result.top,0,height)
      return result
    }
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
      const offset=scale*(47-25*reveal)*(cat?1:Math.min(1,roster.dogScale(dog)))
      const center=usable?clamp(r.y+r.height*.47,margin,innerHeight-margin):innerHeight*.68
      result.left=line-width*.5+(reverse?-offset:offset)
      result.top=center-points.head.y
      result.maxX=clamp(width*.5-offset,0,width)
      result.reverse=reverse
    }
    return result
  }

  function inside(){
    if(!box||passThrough)return false
    const {x,y}=local(mouse.x,mouse.y)
    return x>=0&&x<box.maxX&&y>=0&&y<box.maxY
  }
  // Sample our own transparent render target, respecting both occlusion
  // and reflection. Pass clicks through while getting out of the way.
  // The pixels are only there to read straight after drawing. Between
  // drawings neither the pet nor the pointer has moved, so the answer stands.
  function target(drawn) {
    const near=inside()
    if(drawn){
      solid=false
      if(near){
        const {x,y}=local(mouse.x,mouse.y)
        const px=Math.min(canvas.width-1,Math.floor(x*pixels))
        const py=Math.max(0,canvas.height-1-Math.floor(y*pixels))
        gl.readPixels(px,py,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        solid=pixel[3]>212
      }
      probe=false
    }
    let over=near&&solid&&live.time>live.dodgeUntil
    if(over&&!dragging&&live.time>=menuUntil&&!live.offering&&live.free&&!live.quiet&&!live.behavior.reduced){
      overSince??=live.time
      if(live.time-overSince>1.08&&live.scoot(pointerX()))over=false
    }else overSince=null
    const button=[cleanup,walk].some(item=>{
      if(item.hidden)return false
      const rect=item.getBoundingClientRect()
      return mouse.x>=rect.left&&mouse.x<=rect.right&&mouse.y>=rect.top&&mouse.y<=rect.bottom
    })
    accept(!!throwing||over||button)
  }
  // Sleep between looks rather than waking for every refresh of the display.
  function next(){
    if(!area||paused){
      waiting=true
      return
    }
    // Fast frames line up with the display. Slow ones needn't, and asking
    // for the next refresh wakes the graphics process even with nothing new.
    const synced=step<gentle||document.hidden
    const wait=last+step*1000-performance.now()-(synced?5:0)
    if(synced&&wait<7)requestAnimationFrame(draw)
    else timer=setTimeout(()=>{
      timer=null
      if(synced)requestAnimationFrame(draw)
      else draw(performance.now())
    },wait)
  }
  function wake(){
    step=Math.min(step,gentle)
    if(timer===null&&!waiting)return
    clearTimeout(timer)
    timer=null
    waiting=false
    requestAnimationFrame(draw)
  }
  function draw(now){
    if(area&&!paused&&now-last>=step*1000-1.5){
      if(pixels!==Math.min(devicePixelRatio,2))resize()
      const dt=clamp((now-last)/1000,0,.15)
      last=now
      if(reminder&&!dragging&&!live.carry&&!live.scene&&!live.wish&&!live.match){
        live.act('leash')
        ask={again:reminder.again,until:live.time+30}
        reminder=null
      }
      const depth=live.root.origin.z
      const state=live.update(dt,area.width/scale,Date.now()/1000)
      playSound()
      if((paired||watched)&&now>=reportAt){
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
        redraw=true
        if(!live.held)bridge.position(displayId,offset)
      }
      const {cue}=state
      const needsField=cue?.name==='bird'||!!state.extra
      if(field!==needsField){
        field=needsField
        resize()
      }
      setEdge(cue?.clock>=0&&cue.clock<=cue.duration?cue.name:state.ledge&&live.windows?state.ledge.action:null)
      updateMess()
      const x=state.root.origin.x
      updateAsk(x)
      stage.prepare(state,{x,y:64,z:state.root.origin.z,height:158,width:span,elevation:pitch})
      pace.measure(state.pose,scale,dt,pitch)
      const held=dragging||!!live.carry||live.affection>.05
      const brisk=!!(live.motion?.trot||live.match||cue||state.extra||edge)
      const busy=held||brisk||!!(live.motion||live.wake||live.wish)
      step=pace.step({held,brisk,busy,saving,scene:!!live.scene&&!live.sleep})
      const drawn=busy||redraw||pace.stale||probe&&inside()
      if(drawn){
        redraw=false
        stage.render()
        pace.drawn()
        points=targets(stage,state.pose,width,height)
        box=placement(state)
        const dy=box.top-(innerHeight-height)
        canvas.style.transform='translate3d('+box.left+'px,'+dy+'px,0)'+(box.reverse?' scaleX(-1)':'')
        canvas.style.clipPath=edge?'inset(0 '+(width-box.maxX)+'px '+(height-box.maxY)+'px 0)':'none'
      }
      target(drawn)
    }
    next()
  }
  draw(1000/30)
  bridge.ready()
}
window.addEventListener('error',e=>window.desktop.failed(e.message))
init(window.desktop)
