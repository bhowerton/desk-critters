import { makeStage,framing } from './stage.js'
import { headFrame } from './body.js'
import { atWorld } from './gait.js'
import { clips,sample } from './clips.js'
import { clamp, smooth } from './math.js'
import { bindPetting } from './interaction.js'
import { moments } from './moments.js'
import { playClip } from './play.js'
import { StudioDogs, duet, family, portraitClip } from './studio.js'
import { swatPose } from './swat.js'
import pairing from '../desktop/pair.cjs'
import { catClips, catScene, clipsForCat, loafClip, loungeClip, yarnGame } from './cat/scenes.js'
import roster from '../desktop/roster.cjs'
import catalog from '../desktop/behavior.cjs'
import { activityFrame } from './activities.js'
import { previewSocial } from './social.js'

const el=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const params=new URLSearchParams(location.search)
const review=params.get('review')
const capture=review&&review!=='ui'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
if(capture) document.body.classList.add('capture')

function start(){
  const initial=params.get('dog')
  const buttons=[...document.querySelectorAll('[data-dog]')]
  const seed=review?38:undefined
  let pack=new StudioDogs(initial==='both'||buttons.some(b=>b.dataset.dog===initial)?initial:'all',seed)
  let live=pack.dogs[0]
  const stage=makeStage(canvas,{movie:!!capture,dog:live.id})
  const more=el('more')
  const list=el('moments')
  const social=Object.entries(pairing.socialActions).map(([id,title])=>({id,title,duration:pairing.socialDurations[id]}))
  const studioBehavior=catalog.behavior({bathroom:'normal'})
  let toyPointer,throwPoint,aiming=false
  const paths={
    blink:'M3 10q9 9 18 0M6 13l-1 3m7-1v3m6-5 1 3',
    loaf:'M3 18c-2-6 2-10 7-9l1-5 4 3h2l4-3v9c0 4-4 6-8 6H4a2 2 0 0 1 0-4h5m5-4h.2m3.8 0h.2',
    lounge:'M4 18h16a2 2 0 0 0 0-4h-6M3 15a6 6 0 0 1 7-6l1-5 4 3h2l4-3v6a5 5 0 0 1-5 4h-3m1-4h.2m3.8 0h.2M9 18H4a2 2 0 0 1 0-4h3',
    stretch:'M3 16h18M5 13a7 7 0 0 1 14 0M12 2v2m-8 .5 1.5 1.7m14.5-1.7-1.5 1.7M7 20h10',
    wiggle:'M4 8q-4 4 0 8m16-8q4 4 0 8M7 13c-4-5 2-8 5-4 3-4 9-1 5 4l-5 5Z',
    care:'M5 14c-1-7 0-12 2-11l5 5 5-5c2-1 3 4 2 11q-1 6-7 7-6-1-7-7Zm5 1h4M12 15v2',
    leash:'M10 15C-1 0 25 0 14 15h-4Zm2 0v3m-1 0h2a1.6 1.6 0 1 1-1 3',
    sniff:'M5 2h9l5 5v15H5Zm9 0v5h5m-7 3v8m-3-3 3 3 3-3',
    dream:'M3 10h9l-9 10h9m2-16h7l-7 8h7',
    peek:'M5 20H3V4h18v16h-5M3 8h18M6 15q4-6 9 0-5 6-9 0ZM10.5 15h.1',
    chin:'M2 18h20M6 13a6 8 0 1 1 12 0q-1 4-6 4t-6-4ZM9 11h1m4 0h1'
  }
  for(const {id,title,duration} of [...moments,catClips.find(c=>c.id==='blink'),loafClip,loungeClip,...catalog.catalog,...social]){
    const b=document.createElement('button')
    b.dataset.scene=id
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[id]||paths.wiggle)+'"/></svg>'+
      '<span>'+title+'</span><small>'+duration.toFixed(1)+'s</small>'
    list.append(b)
  }
  function picker(open){
    list.hidden=!open
    more.setAttribute('aria-expanded',String(open))
    if(open){
      const button=list.querySelector('[aria-pressed=true]:not([hidden])')||list.querySelector('button:not([hidden])')
      button.focus({preventScroll:true})
      list.scrollTop=button.offsetTop-7
    }
  }
  more.onclick=()=>picker(list.hidden)
  document.addEventListener('pointerdown',e=>{
    if(!list.hidden&&!list.contains(e.target)&&!more.contains(e.target))picker(false)
  })
  document.addEventListener('focusin',e=>{
    if(!list.hidden&&!list.contains(e.target)&&e.target!==more)picker(false)
  })
  const choices=[...document.querySelectorAll('[data-scene]')]
  const timeline=el('timeline')
  const playback=el('playback')
  const toggle=el('toggle')
  const small=el('size')
  let active=null,play=false,t=0,dt=0,previous=0
  let mini=false, current
  let viewport, liveView
  function layout(){
    const w=innerWidth,h=innerHeight
    const top=document.querySelector('header').getBoundingClientRect().bottom+5
    const bottom=document.querySelector('footer').getBoundingClientRect().top-8
    const available=Math.max(60,bottom-top)
    const cat=roster.isCat(pack.selection)
    const height=mini?Math.min(available,(active&&!cat?framing(active.id,t,live.id).height:pack.height)*1.57):available
    const width=mini&&active?Math.min(w,pack.pair?495:310):w
    viewport={width,height,left:(w-width)/2,top:top+(available-height)*.55}
    liveView={x:0,y:pack.center,z:0,height:pack.height,elevation:9,width:pack.pair?pack.span(viewport):pack.width,viewport}
  }
  function resize(){
    stage.resize(innerWidth,innerHeight,Math.min(devicePixelRatio,2))
    layout()
  }
  function render(scene,time,angle=0){
    if(scene==='live'){
      const span=pack.span(viewport)
      const frames=pack.update(dt,span)
      liveView.y=pack.center+8*Math.max(...frames.map(f=>f.pose.lift||0))
      if(mini&&span>250&&!pack.pair){
        // Keep perspective and apparent scale consistent across wide screens.
        liveView.x=frames[0].root.origin.x
        const screenX=liveView.x/span*viewport.width
        const area=viewport.width
        liveView.viewport={...viewport,width:Math.min(300,area),left:(area-Math.min(300,area))/2+screenX}
      } else {
        liveView.x=0
        liveView.viewport=viewport
      }
      stage.draw(frames,liveView)
      pack.project(stage)
      return
    }
    const view=framing(scene,time,live.id)
    if(Object.hasOwn(pairing.socialActions,scene)){
      const ids=roster.selection(pack.selection)
      const leader=ids.find(id=>pairing.socialChoices(id,ids).includes(scene))
      if(!leader)return
      const states=previewSocial(scene,time,view,ids,leader)
      if(!capture)view.viewport=viewport
      stage.draw(states,view,angle)
      return
    }
    if(Object.hasOwn(catalog.byId,scene)){
      const zoom=scene==='zoom'||scene==='fetch',small=live.cat&&live.id!=='blueboy',mid=live.id==='ziggy'
      const state=activityFrame(live.id,{id:scene,t:time,x:zoom?-125:0,run:250,throw:throwPoint,
        distance:throwPoint?throwPoint.x+125:undefined},studioBehavior,toyPointer)
      Object.assign(view,{x:zoom?0:5,y:small?30:mid?33:46,height:small?92:mid?102:137,width:zoom?460:small?143:mid?164:220,elevation:11})
      if(!capture)view.viewport=viewport
      stage.draw(state,view,angle)
      return
    }
    if(roster.isCat(pack.selection)){
      const cat=catScene(scene,time,{id:live.id,view,portrait:review==='face'})
      if(review==='above')view.elevation=59
      if(!capture)view.viewport=viewport
      stage.draw(cat,view,angle)
      return
    }
    if(review==='above') view.elevation=59
    if(review==='face'){
      const state=sample(scene,time,false,live.id)
      state.pose.headPitch=live.lady?-8:live.dutch?-6:live.id==='ziggy'?-3:1
      state.pose.roll=0
      state.pose.neckYaw=0
      state.root.yaw=90-state.pose.headYaw+angle
      const scale=stage.model(live.id).group.scale.y
      const {x,y,z}=atWorld(state.root,headFrame(state.pose).p.multiplyScalar(scale))
      const small=live.id==='ziggy'
      stage.draw(state,{x,y:y+(small?2:-3)*scale,z,height:(small?51:36)*scale,elevation:0,width:(small?56:live.dutch?36:44)*scale})
      return
    }
    if(!capture) {
      if(mini) layout()
      view.viewport=viewport
    }
    const frames=['all','dogs','cats'].includes(pack.selection)?family(scene,time,view,pack.selection):
      scene==='play'||pack.pair?duet(scene,time,view):{id:live.id,...sample(scene,time,false,live.id)}
    stage.draw(frames,view,angle)
  }
  resize()
  if(capture){
    const gl=canvas.getContext('webgl2')
    const large=live.id==='blueboy'
    const lane=large?2*(live.edgeMargin+70):0
    const sequence=[[.3,'call',115],[4.82,'pet'],[7.8,'call',-114],[13,'act',live.cat?'pounce':'outside']]
    let turned=false
    window.still=(name,time,angle)=>{
      if(name==='portrait'){
        // Frame her check-in at eye height after the bird has flushed.
        const state=sample('point',time)
        const look=smooth(7.91,8.74,time)*smooth(10.57,9.54,time)
        stage.draw(state,{x:39-7*look,y:61+look,z:21,height:42-5*look,width:56,elevation:1.5},angle)
      } else if(name==='yarn'){
        const view={}
        stage.draw(family('play',time,view,'cats'),view,angle)
      } else if(name==='together'&&pack.selection!=='cats'){
        const view={}
        stage.draw(family(name,time,view,pack.selection==='dogs'?'dogs':'all'),view,angle)
      } else if(name==='swat'){
        const id=live.cat?'lady':live.id
        const side=id==='molly'?-1:1
        const marks=pairing.swatMarks(id,{
          clementine:{x:-53*side,width:520,depth:0},[id]:{x:40*side,width:520}
        },id==='stella'?2:3,id==='molly'?.37:.055)
        const step=smooth(.48,2.11,time)
        stage.draw([swatPose('clementine',marks.clementine,time),swatPose(id,marks[id],time)],
          {x:side*(4+29*step),y:36,z:0,height:112,width:271+55*step,elevation:7},angle)
      } else if(name==='walk'){
        // Exercise the live gait with a walk, an about-face and a trot.
        const width=lane||276
        if(!current){
          live.root.origin.x=-68
          live.wish={x:68,trot:false}
          current=live.update(0,width)
        }
        while(live.time<time){
          if(!turned&&live.time>4.97){
            turned=true
            live.wish={x:-68,trot:true}
          }
          current=live.update(Math.min(1/120,time-live.time),width)
        }
        const view=live.cat?{y:large?37:29,height:large?105:91,width:large?245:211}:
          {y:46,height:124,width:239}
        stage.draw(current,{x:current.root.origin.x*.6,z:0,elevation:8,...view},angle)
      } else if(name==='carry'){
        // Replay a pickup, reversal, pause and release on the live rig.
        const width=lane||270
        const lift=t=>16*smooth(.55,1.24,t)*smooth(4.36,3.74,t)
        while(live.time<time){
          const t=live.time
          if(t>=.55&&(t<4.36||live.held)){
            const x=-5+69*smooth(.55,1.21,t)-122*smooth(1.35,2.24,t)+89*smooth(2.22,2.93,t)
            live.relocate(x,0,t<4.36,{x,y:-lift(t)})
          }
          current=live.update(Math.min(1/120,time-t),width)
        }
        current??=live.update(0,width)
        stage.draw(current,{x:0,y:(live.cat?35:57)-lift(time),z:0,height:152,width:270,elevation:6.1},angle)
      } else if(name==='live'&&pack.pair) {
        const span=pack.span({width:innerWidth,height:innerHeight})
        while(pack.time<time)current=pack.update(Math.min(1/120,time-pack.time),span)
        current??=pack.update(0,span)
        stage.draw(current,{x:0,y:pack.center,z:0,height:pack.height,width:span,elevation:8},angle)
      } else if(name==='live') {
        // Fixed-step replay for reviewing changes of direction at desktop size.
        const width=large?pack.width:250
        while(live.time<time){
          if(sequence.length&&sequence[0][0]<=live.time) {
            const [,fn,x]=sequence.shift()
            live[fn](x)
          }
          current=live.update(Math.min(1/120,time-live.time),width)
        }
        current??=live.update(0,width)
        stage.draw(current,{x:0,y:live.cat?26:54,z:0,height:143,width:width+10,elevation:8},angle)
      } else render(name,time,angle)
      if(gl.getError()!==gl.NO_ERROR) throw Error('WebGL render failed')
    }
    return
  }
  function updateTime(){
    const now=new Date()
    for(const dog of pack.dogs)dog.setClock(now.getHours()+now.getMinutes()/60)
  }
  updateTime()
  setInterval(updateTime,60000)
  const fmt=n=>'0:'+String(Math.floor(n)).padStart(2,'0')
  function sync(){
    if(!active) return
    timeline.value=t/active.duration*1000
    el('elapsed').value=fmt(t)+' / '+fmt(active.duration)
    timeline.setAttribute('aria-valuetext',t.toFixed(1)+' seconds')
  }
  function run(value){
    if(value&&active&&t>=active.duration) t=0
    play=value
    const label=play?'Pause':'Play'
    toggle.title=label+' (Space)'
    toggle.setAttribute('aria-label',label)
    toggle.classList.toggle('playing',value)
  }
  function choose(id){
    toyPointer=null
    throwPoint=null
    aiming=false
    const scenes=roster.isCat(pack.selection)?clipsForCat(pack.selection):clips
    const game=['cats','all'].includes(pack.selection)?yarnGame:playClip
    active=id==='play'?game:id==='together'?portraitClip:[...scenes,...catalog.catalog,...social].find(c=>c.id===id)
    if(!active)id='live'
    const extra=!!list.querySelector('[data-scene="'+id+'"]:not([hidden])')
    more.setAttribute('aria-pressed',String(extra))
    el('moreLabel').textContent=extra?active.title:'More'
    if(list.contains(document.activeElement))more.focus()
    picker(false)
    release()
    for(const b of choices) b.setAttribute('aria-pressed',String(b.dataset.scene===id))
    el('hint').hidden=!!active
    playback.hidden=!active
    t=0
    run(!!active)
    layout()
    dt=0
    render(id,t)
    sync()
  }
  function step(now){
    dt=clamp((now-previous)*.001,0,.065)
    previous=now
    if(play){
      t=Math.min(active.duration,t+dt)
      if(t===active.duration) run(false)
      sync()
      render(active.id,t)
    } else if(!active) render('live',0)
    requestAnimationFrame(step)
  }
  const toWorld=(x,y)=>{
    const s=pack.span(viewport)/viewport.width
    return [(x-innerWidth*.5)*s,(viewport.top+viewport.height*.5-y)*s+pack.center]
  }
  function aim(e){
    const unit=Math.max(137/viewport.height,460/viewport.width)
    throwPoint={x:clamp((e.clientX-innerWidth/2)*unit,-160,125),
      y:clamp((viewport.top+viewport.height/2-e.clientY)*unit+46,6,78)}
    render('fetch',t)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(active?.id!=='fetch'||e.button)return
    e.stopImmediatePropagation()
    canvas.setPointerCapture(e.pointerId)
    aiming=true
    t=.5
    run(false)
    sync()
    aim(e)
  })
  canvas.addEventListener('lostpointercapture',()=>{
    if(aiming)run(true)
    aiming=false
  })
  canvas.addEventListener('pointermove',e=>{
    if(aiming)return aim(e)
    if(active&&Object.hasOwn(catalog.byId,active.id)){
      const mid=live.id==='ziggy',small=live.cat&&live.id!=='blueboy'
      const height=small?92:mid?102:137
      const unit=Math.max(height/viewport.height,(small?143:mid?164:220)/viewport.width)
      toyPointer={x:(e.clientX-innerWidth/2)*unit+5,y:(viewport.top+viewport.height/2-e.clientY)*unit+height*.33}
    }
    if(active) return
    if(!live.held&&!live.hand)for(const dog of pack.dogs)dog.watch(...toWorld(e.clientX,e.clientY))
    const hit=pack.locate(e.clientX,e.clientY)
    canvas.style.cursor=live.hand||live.held?'grabbing':hit?'grab':'default'
  })
  let grip
  function carry(e,held){
    if(e){
      const [x,y]=toWorld(e.clientX,e.clientY)
      grip.point={x,y:-y}
    }
    live.relocate(grip.point.x+grip.offset,0,held,grip.point)
  }
  const hand={stroke:(zone,speed)=>live.stroke(zone,speed),release:()=>live.release()}
  const release=bindPetting(canvas,hand,{
    locate(x,y){
      if(active)return null
      if(!live.hand&&!live.held){
        const picked=pack.locate(x,y)
        if(!picked)return null
        live=picked
      }
      return pack.hits.get(live)?.zone(x,y)
    },
    miss(e){
      if(active) return run(!play)
      const [x,y]=toWorld(e.clientX,e.clientY)
      pack.interrupt()
      live=pack.nearest(x)
      live.watch(x,y)
      live.call(x)
    },
    hold(value,e,carried){
      if(value){
        pack.interrupt()
        const [x,y]=toWorld(e.clientX,e.clientY)
        grip={point:{x,y:-y},offset:live.lastFrame.root.origin.x-x}
      }else if(carried)carry(e?.type==='pointerup'?e:null,false)
      canvas.style.cursor=value?'grabbing':'default'
    },
    pickup(){carry(null,true)}
  })
  canvas.addEventListener('pointermove',e=>{if(live.held&&e.isPrimary)carry(e,true)})
  for(const b of choices) b.onclick=()=>{canvas.style.cursor='default';choose(b.dataset.scene)}
  toggle.onclick=()=>run(!play)
  el('restart').onclick=()=>choose(active.id)
  timeline.oninput=()=>{
    run(false)
    t=timeline.value/1000*active.duration
    sync()
    render(active.id,t)
  }
  const redraw=()=>{dt=0;resize();render(active?.id||'live',t)}
  small.onclick=()=>{
    mini=!mini
    small.setAttribute('aria-pressed',String(mini))
    redraw()
  }
  if(!document.fullscreenEnabled) el('full').hidden=true
  el('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  function select(id,scene='live'){
    release()
    if(id!==pack.selection)pack=new StudioDogs(id,seed)
    live=pack.dogs[0]
    for(const pet of pack.dogs)pet.behavior.reduced=reduced
    updateTime()
    const group=!!pack.pair,cat=roster.isCat(id)
    const name=roster.label(roster.selection(id))
    canvas.setAttribute('aria-label',name+' · Interactive desktop companion'+(group?'s':''))
    const touch=matchMedia('(pointer:coarse)').matches
    const call=group?'the nearest pet':name
    el('hint').textContent=touch?'Tap to pet · Tap the floor to call '+call+' · Drag to move':
      'Click the floor to call '+call+' · Drag to move · Shift-drag to pet'
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.dog===id))
    document.querySelector('nav').classList.toggle('paired',group)
    more.hidden=false
    const scenes=group?['live','play',id==='all'||id==='cats'?'together':'point','nap']:
      cat?['live',...clipsForCat(id).map(c=>c.id)]:
      ['live','welcome',id==='molly'?'point':id==='lady'?'belly':id==='dutch'?'grin':id==='ziggy'?'tilt':'stare','nap','outside',...moments.map(m=>m.id)]
    const ids=roster.selection(id)
    if(group)scenes.push(...new Set(ids.flatMap(key=>pairing.socialChoices(key,ids))))
    else scenes.push(...catalog.choices(id,studioBehavior).map(c=>c.id))
    for(const b of choices)b.hidden=!scenes.includes(b.dataset.scene)
    const stretch=list.querySelector('[data-scene=stretch]')
    const clip=(cat?catClips:moments).find(c=>c.id==='stretch')
    stretch.querySelector('span').textContent=clip.title
    stretch.querySelector('small').textContent=clip.duration.toFixed(1)+'s'
    choose(scenes.includes(scene)?scene:'live')
  }
  for(const b of buttons)b.onclick=()=>select(b.dataset.dog)
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey) return
    if(!list.hidden){
      if(e.key==='Escape'){picker(false);more.focus();return}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault()
        const items=[...list.children].filter(item=>!item.hidden)
        const next=items.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)
        items[(next+items.length)%items.length].focus()
        return
      }
    }
    if(e.code==='Space'&&active&&e.target.tagName!=='BUTTON'){e.preventDefault();run(!play)}
    if(e.key==='r'&&active) choose(active.id)
    if(e.key==='d') small.click()
    if(e.key==='f'&&!el('full').hidden) el('full').click()
    if(/^[0-4]$/.test(e.key)) choices.filter(b=>!b.hidden&&!list.contains(b))[Number(e.key)]?.click()
  })
  addEventListener('resize',redraw)
  select(pack.selection,params.get('scene')||'live')
  if(reduced&&active)run(false)
  requestAnimationFrame(step)
  if(review==='ui') window.still=(id,time)=>{
    choose(id)
    run(false)
    t=time
    if(active) sync()
    render(id,t)
  }
}

try {start()}
catch(error){
  el('error').hidden=false
  el('error').textContent='Desk Critters needs WebGL 2. Try a browser with hardware acceleration enabled.'
  console.error(error)
}
