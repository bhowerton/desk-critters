import { makeStage,framing } from './stage.js'
import { clips,sample } from './clips.js'
import { clamp, smooth } from './math.js'
import { bindPetting } from './interaction.js'
import { moments } from './moments.js'
import { playClip } from './play.js'
import { StudioDogs, duet } from './studio.js'

const el=id=>document.getElementById(id)
const canvas=document.querySelector('canvas')
const params=new URLSearchParams(location.search)
const review=params.get('review')
const capture=review&&review!=='ui'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
if(capture) document.body.classList.add('capture')

function start(){
  const initial=params.get('dog')
  let pack=new StudioDogs(['stella','molly'].includes(initial)?initial:'both')
  let live=pack.dogs[0]
  const stage=makeStage(canvas,{movie:!!capture,dog:live.id})
  const more=el('more')
  const list=el('moments')
  const paths={
    stretch:'M3 16h18M5 13a7 7 0 0 1 14 0M12 2v2m-8 .5 1.5 1.7m14.5-1.7-1.5 1.7M7 20h10',
    wiggle:'M4 8q-4 4 0 8m16-8q4 4 0 8M7 13c-4-5 2-8 5-4 3-4 9-1 5 4l-5 5Z',
    care:'M5 14c-1-7 0-12 2-11l5 5 5-5c2-1 3 4 2 11q-1 6-7 7-6-1-7-7Zm5 1h4M12 15v2',
    leash:'M10 15C-1 0 25 0 14 15h-4Zm2 0v3m-1 0h2a1.6 1.6 0 1 1-1 3',
    sniff:'M5 2h9l5 5v15H5Zm9 0v5h5m-7 3v8m-3-3 3 3 3-3',
    dream:'M3 10h9l-9 10h9m2-16h7l-7 8h7',
    peek:'M5 20H3V4h18v16h-5M3 8h18M6 15q4-6 9 0-5 6-9 0ZM10.5 15h.1',
    chin:'M2 18h20M6 13a6 8 0 1 1 12 0q-1 4-6 4t-6-4ZM9 11h1m4 0h1'
  }
  for(const {id,title,duration} of moments){
    const b=document.createElement('button')
    b.dataset.scene=id
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>'+
      title+'<small>'+duration.toFixed(1)+'s</small>'
    list.append(b)
  }
  function picker(open){
    list.hidden=!open
    more.setAttribute('aria-expanded',String(open))
    if(open)(list.querySelector('[aria-pressed=true]')||list.firstElementChild).focus({preventScroll:true})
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
    const top=Math.min(h*.17,document.querySelector('header').getBoundingClientRect().bottom+5)
    const bottom=document.querySelector('footer').getBoundingClientRect().top-8
    const available=Math.max(60,bottom-top)
    const height=mini?Math.min(available,active?framing(active.id,t).height*1.57:182):available
    const width=mini&&active?Math.min(w,pack.pair?495:310):w
    viewport={width,height,left:(w-width)/2,top:top+(available-height)*.55}
    liveView={x:0,y:39,z:0,height:116,elevation:9,width:pack.pair?pack.span(viewport):pack.width,viewport}
  }
  function resize(){
    stage.resize(innerWidth,innerHeight,Math.min(devicePixelRatio,2))
    layout()
  }
  function render(scene,time,angle=0){
    if(scene==='live'){
      const span=pack.span(viewport)
      const frames=pack.update(dt,span)
      liveView.y=39+8*Math.max(...frames.map(f=>f.pose.lift||0))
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
    const view=framing(scene,time)
    if(review==='above') view.elevation=59
    if(review==='face'){
      const state=sample(scene,time)
      state.pose.headPitch=1
      state.pose.roll=0
      state.pose.neckYaw=0
      state.root.yaw=90-state.pose.headYaw
      stage.draw(state,{x:state.root.origin.x,y:64,z:34,height:40,elevation:0,width:44},angle)
      return
    }
    if(!capture) {
      if(mini) layout()
      view.viewport=viewport
    }
    const frames=scene==='play'||pack.pair?duet(scene,time,view):{id:live.id,...sample(scene,time)}
    stage.draw(frames,view,angle)
  }
  resize()
  if(capture){
    const gl=canvas.getContext('webgl2')
    const sequence=[[.3,'call',115],[4.82,'pet'],[7.8,'call',-114],[13,'act','outside']]
    window.still=(name,time,angle)=>{
      if(name==='portrait'){
        // Frame her check-in at eye height after the bird has flushed.
        const state=sample('point',time)
        const look=smooth(7.91,8.74,time)*smooth(10.57,9.54,time)
        stage.draw(state,{x:39-7*look,y:61+look,z:21,height:42-5*look,width:56,elevation:1.5},angle)
      } else if(name==='carry'){
        // Replay a pickup, reversal, pause and release on the live rig.
        const lift=t=>16*smooth(.55,1.24,t)*smooth(4.36,3.74,t)
        while(live.time<time){
          const t=live.time
          if(t>=.55&&(t<4.36||live.held)){
            const x=-5+69*smooth(.55,1.21,t)-122*smooth(1.35,2.24,t)+89*smooth(2.22,2.93,t)
            live.relocate(x,0,t<4.36,{x,y:-lift(t)})
          }
          current=live.update(Math.min(1/120,time-t),270)
        }
        current??=live.update(0,270)
        stage.draw(current,{x:0,y:57-lift(time),z:0,height:152,width:270,elevation:6.1},angle)
      } else if(name==='live'&&pack.pair) {
        while(pack.time<time)current=pack.update(Math.min(1/120,time-pack.time),pack.width)
        current??=pack.update(0,pack.width)
        stage.draw(current,{x:0,y:52,z:0,height:150,width:pack.width,elevation:8},angle)
      } else if(name==='live') {
        // Fixed-step replay for reviewing changes of direction at desktop size.
        while(live.time<time){
          if(sequence.length&&sequence[0][0]<=live.time) {
            const [,fn,x]=sequence.shift()
            live[fn](x)
          }
          current=live.update(Math.min(1/120,time-live.time),250)
        }
        current??=live.update(0,250)
        stage.draw(current,{x:0,y:54,z:0,height:143,width:260,elevation:8},angle)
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
    active=id==='play'?playClip:clips.find(c=>c.id===id)
    if(!active)id='live'
    const extra=moments.some(m=>m.id===id)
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
    return [(x-innerWidth*.5)*s,(viewport.top+viewport.height*.5-y)*s+39]
  }
  canvas.addEventListener('pointermove',e=>{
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
  const buttons=[...document.querySelectorAll('[data-dog]')]
  function select(id,scene='live'){
    release()
    if(id!==pack.selection)pack=new StudioDogs(id)
    live=pack.dogs[0]
    updateTime()
    const both=id==='both'
    const name=both?'Stella & Molly':id==='molly'?'Molly':'Stella'
    canvas.setAttribute('aria-label',name+' · Interactive desktop companion'+(both?'s':''))
    const who=both?'either companion':name
    el('hint').textContent=matchMedia('(pointer:coarse)').matches?'Tap to call or pet '+who+' · Drag to move':
      'Click to call or pet '+who+' · Drag to move · Shift-drag to pet'
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.dog===id))
    document.querySelector('nav').classList.toggle('paired',both)
    more.hidden=both
    const scenes=both?['live','play','point','nap']:['live','welcome',id==='molly'?'point':'stare','nap','outside']
    for(const b of choices)if(!list.contains(b))b.hidden=!scenes.includes(b.dataset.scene)
    choose(scenes.includes(scene)||!both&&moments.some(m=>m.id===scene)?scene:'live')
  }
  for(const b of buttons)b.onclick=()=>select(b.dataset.dog)
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey) return
    if(!list.hidden){
      if(e.key==='Escape'){picker(false);more.focus();return}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault()
        const items=[...list.children]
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
