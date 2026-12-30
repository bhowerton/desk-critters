const {app,BrowserWindow,screen,ipcMain}=require('electron')
const {join}=require('node:path')
const {setTimeout:delay}=require('node:timers/promises')
const fs=require('node:fs')
const {followWindow}=require('./events.cjs')
const roster=require('./roster.cjs')
const {strip,dragSpot,saveSpot,restoreSpot}=require('./placement.cjs')
const mac=process.platform==='darwin'

// All the pets share one look at the pointer. Look less often once it has
// been still for a second, so the computer can rest between looks.
const watchers=new Map()
let watching=null,movedAt=0,seen=null
function look(){
  const point=screen.getCursorScreenPoint(),now=Date.now()
  if(point.x!==seen?.x||point.y!==seen.y){
    seen=point
    movedAt=now
  }
  for(const follow of [...watchers.keys()])follow()
  schedule()
}
function schedule(){
  clearTimeout(watching)
  watching=null
  if(!watchers.size)return
  const held=[...watchers.values()].some(Boolean)
  watching=setTimeout(look,held?1000/60:Date.now()-movedAt<1000?1000/30:100)
}

// One small transparent strip per pet. Native mouse capture, display
// coordinates and window tracking belong exclusively to that strip.
function createPet(id,host){
const {smoke,options,areas,save,controls,menu,fail,refreshDisplays,updateAreas,setMovement}=host
const spotKey=roster.spotKey(id)
let win,lastPointer,stopBounds
let hit=false,grabbed=false,ignoring=true,hidden=true,ready=false,edge=null
let active,offset=0,grip=null

function ignoreClicks(ignore){
  if(ignoring===ignore)return
  ignoring=ignore
  win.setIgnoreMouseEvents(ignore)
}
function command(name,data){
  if(ready)win.webContents.send('command',{name,data})
}

function place(area,lift){
  const changed=active?.id!==area.id
  active=area
  offset=options.bottomOnly?0:Math.round(lift)
  const frame=strip(area,offset)
  const old=win.getBounds()
  if(frame.width!==old.width||frame.height!==old.height)win.setBounds(frame)
  else if(frame.x!==old.x||frame.y!==old.y)win.setPosition(frame.x,frame.y)
  else if(!changed)return
  lastPointer=null
  if(changed)menu()
}

function layout(spot,spawn=false){
  const {bottomOnly,travel}=options
  command('layout',{areas,id:active.id,bottomOnly,travel,spot,spawn})
}

function refresh(){
  const wanted=active?.id??options[spotKey]?.display
  const area=areas.find(d=>d.id===wanted)||areas.find(d=>d.primary)||areas[0]
  const changed=active&&(!areas.some(a=>a.id===active.id)||area.width!==active.width||area.height!==active.height)
  if(changed)watchEdge(null)
  lastPointer=null
  place(area,changed?0:offset)
  layout()
}

function moveToDisplay(area,{x=area.width/2,remember=true}={}){
  watchEdge(null)
  const point={x,lift:0}
  place(area,point.lift)
  // A meetup can bring her over temporarily. Only a destination selected
  // explicitly in Settings changes her saved location.
  if(remember){
    options[spotKey]=saveSpot(area,point)
    save()
  }
  layout(point)
}

// Use the system's cursor in screen points throughout a drag. The overlay
// itself moves, so deltas in its client coordinates would feed back into
// the drag and cause jumps, especially at a change of monitor scale.
function carry(point,id,drop=false){
  if(!grip)return
  const area=areas.find(a=>a.id===id)||active
  const spot=dragSpot(area,point,grip,options)
  place(area,spot.lift)
  command('relocate',{id:area.id,...spot,held:!drop,hand:{x:point.x,y:point.y}})
  if(drop){
    grip=null
    options[spotKey]=saveSpot(area,spot)
    save()
  }
}

function drag(value){
  if(value){
    if(!grabbed||options.passThrough||hidden||
      !Number.isFinite(value.x)||!Number.isFinite(value.y))return
    grip=value
    watchEdge(null)
  }
  if(!grip)return
  const point=cursor()
  carry(point,point.id,!value)
  lastPointer=null
  pollPointer()
}

// Keep the overlay small. Move the strip only while the dog is concealed,
// or to follow a window's vertical movement. Coordinates sent to the
// renderer are relative to the new strip, in display-independent points.
function positionAt(rect){
  if(!edge||hidden||win.isDestroyed())return
  if(rect&&!mac)rect=screen.screenToDipRect(null,rect)
  const area=active
  const frame=win.getBounds()
  if(rect&&(rect.x+rect.width<=area.x||rect.x>=area.x+area.width||
    rect.y+rect.height<=area.y||rect.y>=area.y+area.height))rect=null
  if(rect&&edge!=='peek'&&rect.y-area.y<=(edge==='chin'?43:98)*options.size)rect=null
  const bottom=area.y+area.height-frame.height
  const line=rect?rect.y+(edge==='peek'?rect.height*.47:0):area.y+area.height
  const top=Math.max(area.y,Math.min(Math.round(line-frame.height*(['windowwalk','focus','ambush'].includes(edge)?.81:.5)),bottom))
  if(top!==frame.y){
    win.setPosition(area.x,top)
    lastPointer=null
  }
  command('window',rect?{...rect,x:rect.x-area.x,y:rect.y-top}:null)
}
function watchEdge(kind){
  if(edge===kind)return
  stopBounds?.()
  stopBounds=null
  edge=kind
  if(!kind){
    place(active,offset)
    return
  }
  if(smoke){
    const {x,y,width,height}=active
    positionAt({x:x+240,y:y+125,width:Math.max(360,width-430),height:height-145})
  } else {
    const path=join(process.resourcesPath,mac?'critter-window':'critter-window.exe')
    stopBounds=followWindow(path,positionAt)
  }
}

let testCursor
function cursor(){
  if(smoke&&testCursor)return testCursor
  const point=screen.getCursorScreenPoint()
  if(lastPointer?.x===point.x&&lastPointer?.y===point.y)return lastPointer
  return {...point,id:areas.length===1?active.id:screen.getDisplayNearestPoint(point).id}
}
function pollPointer(){
  if(smoke||hidden)watchers.delete(pointer)
  else watchers.set(pointer,!!grip)
  schedule()
}
function pointer(){
  if(hidden||!ready||win.isDestroyed()) return
  const {x,y,id}=cursor()
  if(lastPointer?.x===x&&lastPointer?.y===y&&lastPointer?.id===id) return
  const moved=!!lastPointer
  if(grip)carry({x,y},id)
  lastPointer={x,y,id}
  const area=win.getBounds()
  if(!grabbed&&(x<area.x||x>area.x+area.width||y<area.y||y>area.y+area.height))ignoreClicks(true)
  win.webContents.send('move',x-area.x,y-area.y,moved,id)
}

function show(){
  if(!ready||!hidden)return
  hidden=false
  if(!smoke)win.showInactive()
  command('resume')
  ignoreClicks(options.passThrough||!hit)
  lastPointer=null
  if(!smoke)pointer()
  pollPointer()
}
function hide(){
  if(hidden)return
  drag(null)
  hidden=true
  hit=grabbed=false
  pollPointer()
  command('pause')
  watchEdge(null)
  ignoreClicks(true)
  win.hide()
}

function movement(){
  if(options.bottomOnly){
    watchEdge(null)
    place(active,0)
  }
  layout()
}

async function edgeBounds(name){
  // Only the hidden app's transparent canvas is captured for this check.
  const image=await require('./check-pair.cjs').captureFrame(win.webContents)
  const {width,height}=image.getSize(),scale=width/win.getBounds().width
  const pixels=image.toBitmap()
  let left=width,right=0,top=height,bottom=0
  for(let p=3;p<pixels.length;p+=4){
    if(pixels[p]<215)continue
    const i=(p-3)/4,x=i%width,y=Math.floor(i/width)
    left=Math.min(left,x)
    right=Math.max(right,x)
    top=Math.min(top,y)
    bottom=Math.max(bottom,y)
  }
  if(right<=left||bottom<=top)throw Error('No visible pixels during '+name)
  if(process.argv.includes('--review-frames')){
    const clip=image.crop({x:left,y:top,width:right-left+1,height:bottom-top+1})
    fs.writeFileSync(join(process.cwd(),'review',name+'.png'),clip.toPNG())
  }
  const dy=win.getBounds().y-active.y
  const bounds={left:left/scale,right:right/scale,top:top/scale+dy,bottom:bottom/scale+dy}
  console.log(name,bounds)
  return bounds
}

async function checkDrag(x,y){
  // Dispatch real pointer events to our hidden overlay. Supply the matching
  // global coordinates without ever taking over the user's system cursor.
  const original=active
  const start=win.getBounds()
  const {width,height}=original
  const event=(type,x,y,modifiers=[])=>win.webContents.sendInputEvent({
    type,x:Math.round(x),y:Math.round(y),button:'left',clickCount:1,
    globalX:Math.round(win.getBounds().x+x),globalY:Math.round(win.getBounds().y+y),
    modifiers:type==='mouseMove'?[...modifiers,'leftButtonDown']:modifiers
  })
  testCursor={id:original.id,x:start.x+x,y:start.y+y}
  event('mouseDown',x,y,['shift'])
  event('mouseMove',x+29,y,['shift'])
  await delay(130)
  if(grip||!grabbed)throw Error('A long Shift-stroke picked up Stella')
  event('mouseUp',x+29,y,['shift'])
  await delay(110)
  event('mouseDown',x,y)
  testCursor.x+=22
  event('mouseMove',x+22,y)
  await delay(180)
  if(!grip||!grabbed)throw Error('The mouse drag did not pick up Stella')
  setMovement(false)
  const rise=Math.round(height*.33)
  testCursor={id:original.id,x:start.x+Math.round(width*.28),y:start.y+y-rise}
  pointer()
  await delay(230)
  const held=await edgeBounds('desktop-drag')
  if(Math.abs(offset-rise)>3||Math.abs(held.left-width*.28)>110||held.bottom>height-rise)
    throw Error('Stella did not follow the grab point')
  // Model a smaller second monitor inside the available work area. The same
  // mouse capture must survive a native strip resize and a display change.
  const second={...original,id:-777,primary:false,x:original.x+Math.floor(width*.4),width:Math.floor(width*.6)}
  updateAreas([original,second])
  setMovement(true)
  testCursor={id:second.id,x:second.x+Math.round(second.width*.55),y:start.y+y-rise}
  pointer()
  // Resume the hidden compositor on its resized surface before releasing.
  await win.webContents.capturePage()
  await delay(220)
  const frame=win.getBounds()
  event('mouseUp',testCursor.x-frame.x,testCursor.y-frame.y)
  await delay(580)
  const dropped=await edgeBounds('desktop-drop')
  if(grip||grabbed||active.id!==second.id||options.spot?.display!==second.id||
    offset!==0||dropped.bottom<height-21||Math.abs(dropped.left-second.width*.55)>110)
    throw Error('Bottom-only placement or display handoff failed')
  refreshDisplays()
  setMovement(false)
  testCursor=null
  layout({x:width/2,lift:0})
  await delay(160)
  if(active.id!==original.id||win.getBounds().width!==width)throw Error('Disconnect recovery failed')
  console.log('Shift-stroke, free drag, bottom lock, display transfer and disconnect passed')
}

async function checkControls(){
  const quick=host.petMenu(id)
  const labels=quick.items.map(item=>item.label)
  if(!labels.includes('Come here')||!labels.includes('The stare')||labels.length!==11)
    throw Error('Unexpected pet menu: '+labels.join(', '))
  if(!quick.items.at(-1).submenu.items.some(item=>item.label.startsWith('Quit')))
    throw Error('The pet menu lost its app commands')
  quick.items.find(item=>item.label==='Come here').click()
  console.log('Pet menu:',labels.filter(Boolean).join(', '))
  const panel=await controls.open('settings')
  const ui=panel.webContents
  async function inspect(name){
    await ui.capturePage()
    await delay(180)
    if(await ui.executeJavaScript('document.body.offsetHeight > innerHeight + 1'))
      throw Error('Clipped controls in '+name)
    if(process.argv.includes('--review-frames')){
      const image=await ui.capturePage()
      fs.writeFileSync(join(process.cwd(),'review',name+'.png'),image.toPNG())
    }
  }
  await inspect('desktop-settings')
  await ui.executeJavaScript(`document.querySelector('[name=bottomOnly][value=true]').click();
    document.querySelector('summary').click()`)
  await inspect('desktop-options')
  const bottom=menu().getMenuItemById('bottom')
  if(!bottom.checked||!await ui.executeJavaScript('document.getElementById("windows").disabled'))
    throw Error('Bottom-only setting did not sync with the desktop')
  bottom.click()
  if(options.bottomOnly)throw Error('Could not resume roaming from the paw menu')
  await controls.open('activities')
  await inspect('desktop-activities')
  await ui.executeJavaScript('document.querySelector("[data-action=pet]").click()')
  await delay(150)
  if(!panel.isDestroyed())throw Error('Activities did not dismiss after a selection')
  console.log('Settings, movement sync and activities passed')
}

async function checkFrame(){
  // A new hidden window can report ready before layout and shader compilation.
  // Wait for the first positioned render before sampling the compositor.
  await require('./check-pair.cjs').captureFrame(win.webContents)
  await win.webContents.executeJavaScript(`new Promise(done=>{
    function rendered(){
      if(document.querySelector('canvas').style.transform)requestAnimationFrame(()=>done(true))
      else requestAnimationFrame(rendered)
    }
    requestAnimationFrame(rendered)
  })`)
  await edgeBounds('launch-'+id)
}

async function check() {
  if(process.argv.includes('--check-travel')){
    setMovement(false)
    // Two hidden, overlapping work areas let us exercise the full native
    // handoff, including the renderer deciding to leave the first display.
    const first=active
    const width=Math.floor(first.width*.55)
    const other={...first,primary:false,id:-455,x:first.x+first.width-width,width}
    updateAreas([first,other])
    await checkFrame()
    while(offset<90)await delay(120)
    await edgeBounds('desktop-roaming')
    while(active.id!==other.id)await delay(120)
    // After a resize, request a compositor frame for this hidden window
    // before timing the rest of the walk on its new surface.
    await win.webContents.capturePage()
    await delay(3900)
    const entered=await edgeBounds('desktop-arrival')
    if(entered.left<=0||entered.right>=width||win.getBounds().width!==width||
      Math.abs((entered.left+entered.right)/2-width*.28)>65)throw Error('Missed the second display')
    setMovement(true)
    command('stare')
    await delay(7900)
    const look=await edgeBounds('desktop-floor-stare')
    if(offset||look.bottom<first.height-45||Math.abs((look.left+look.right-width)/2)>40)
      throw Error('Stare left the bottom of the display')
    console.log('Automatic roaming and screen transfer, followed by bottom-only stare, passed')
    app.exit(0)
    return
  }
  const image=await win.webContents.capturePage()
  const {width,height}=image.getSize()
  const data=image.toBitmap()
  let opaque=0,clear=0,body=0
  for(let p=3;p<data.length;p+=4){
    if(data[p]<5)clear++
    if(data[p]>225) {
      opaque++
      const i=(p-3)/4
      if(Math.abs(i%width-width/2)<3&&Math.abs(i/width-height*.82)<27)body=i
    }
  }
  console.log('Overlay render',image.getSize(),{clear,opaque})
  if(opaque<1000||clear<data.length*.18) return fail('Expected a visible dog and a clear background')
  const bounds=win.getBounds()
  const point=(x,y)=>win.webContents.send('move',x,y)
  const x=Math.floor(body%width/width*bounds.width),y=Math.floor(body/width/height*bounds.height)
  point(x,y)
  await delay(260)
  if(!hit||ignoring) return fail('Stella did not accept a pointer over her body')
  await checkDrag(x,y)
  await checkControls()
  point(2,2)
  await delay(270)
  if(hit||!ignoring)return fail('The clear area blocked a click')
  command('size',2.05)
  command('outside')
  await delay(4410)
  const pixels=(await win.webContents.capturePage()).toBitmap()
  let leash=0
  for(let i=0;i<pixels.length;i+=4) {
    if(pixels[i+3]>245&&pixels[i+2]>160&&pixels[i+1]<135&&pixels[i]<105)leash++
  }
  if(leash<40)return fail('The outside dance did not start')
  console.log('Pet hit, click-through, resize and outside dance passed')
  command('chin')
  while(edge!=='chin')await delay(80)
  await delay(2680)
  const chin=await edgeBounds('desktop-chin')
  if(Math.abs(chin.bottom-125)>2||chin.bottom-chin.top<35)throw Error('Chin missed the window edge')
  const area=screen.getPrimaryDisplay().workArea
  const line=Math.round(area.height*.51)
  positionAt({x:area.x+140,y:area.y+line,width:500,height:350})
  await delay(220)
  const moved=await edgeBounds('desktop-moved')
  if(Math.abs(moved.bottom-line)>2)throw Error('Chin did not follow the moving window')
  command('peek')
  while(edge!=='peek')await delay(80)
  await delay(2170)
  const peek=await edgeBounds('desktop-peek')
  if(Math.abs(peek.right-240)>3||peek.right-peek.left<15)throw Error('Peek missed the window edge')
  positionAt({x:area.x+10,y:area.y+110,width:500,height:440})
  await delay(240)
  const mirrored=await edgeBounds('desktop-reverse')
  if(Math.abs(mirrored.left-510)>3)throw Error('Peek did not switch sides')
  while(edge)await delay(80)
  if(win.getBounds().y!==bounds.y)throw Error('Overlay did not return to the bottom strip')
  console.log('Window positioning, clipping and tracking passed')
  if(process.argv.includes('--review-frames')){
    command('stare')
    const expected=Math.min(area.height-360,area.height*.5-59*2.05)
    while(offset<expected-1)await delay(80)
    await delay(2980)
    const face=await edgeBounds('desktop-stare')
    const middle=area.width/2
    if(Math.abs((face.bottom+face.top-area.height)*.5)>55||
      Math.abs((face.left+face.right)*.5-middle)>40)throw Error('Stella missed the centre of the screen')
    const x=Math.round(middle-17),y=Math.round(face.top+19+area.y-win.getBounds().y)
    point(x,y)
    await delay(220)
    if(!hit)throw Error('No hit on the ear')
    win.webContents.sendInputEvent({type:'mouseDown',x,y,button:'left',clickCount:1})
    await delay(750)
    await edgeBounds('desktop-scratch')
    win.webContents.sendInputEvent({type:'mouseUp',x,y,button:'left',clickCount:1})
    await delay(1010)
    await edgeBounds('desktop-nudge')
    point(1,1)
    while(offset>0)await delay(80)
    console.log('Stare, scratch, release and return to the taskbar passed')
  }
  console.log('Desk Critters passed the desktop smoke test')
  app.exit(0)
}

// During quit, one pet's last message can arrive after another's window closes.
const mine=event=>!win.isDestroyed()&&event.sender===win.webContents
function create(){
  win=new BrowserWindow({
    show:false,frame:false,transparent:true,backgroundColor:'#00000000',
    resizable:false,movable:false,hasShadow:false,focusable:false,
    skipTaskbar:true,alwaysOnTop:true,fullscreenable:false,acceptFirstMouse:true,
    webPreferences:{preload:join(__dirname,'bridge.cjs'),sandbox:true,contextIsolation:true,
      nodeIntegration:false,devTools:false,backgroundThrottling:!smoke}
  })
  win.setIgnoreMouseEvents(true)
  win.setAlwaysOnTop(true,'floating')
  if(mac)win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:false,skipTransformProcessType:true})
  refresh()
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',event=>event.preventDefault())
  win.webContents.on('render-process-gone',(_,details)=>{
    if(details.reason!=='clean-exit') fail('The animation stopped ('+details.reason+').')
  })
  win.webContents.session.setPermissionRequestHandler((_contents,_permission,reply)=>reply(false))
  ipcMain.on('ready',event=>{
    if(!mine(event)||ready)return
    ready=true
    command('size',options.size)
    const saved=options[spotKey]
    const spot=host.initialSpot(id,active,saved&&restoreSpot(active,saved,options))
    if(spot)place(active,spot.lift)
    layout(spot,true)
    host.ready(id)
  })
  ipcMain.on('target',(event,over,pressed)=>{
    if(!mine(event)||hidden)return
    if(pressed&&!grabbed)host.interact(id)
    hit=over
    grabbed=pressed
    ignoreClicks(options.passThrough||!hit||hidden)
  })
  ipcMain.on('drag',(event,value)=>{
    if(mine(event))drag(value)
  })
  ipcMain.on('edge',(event,kind)=>{
    if(mine(event)&&!hidden&&!grip&&!options.bottomOnly)
      watchEdge(['peek','chin','windowwalk','focus','ambush'].includes(kind)?kind:null)
  })
  ipcMain.on('position',(event,id,amount)=>{
    if(!mine(event)||edge||hidden||grip||!Number.isFinite(amount))return
    const area=areas.find(a=>a.id===id)
    if(area&&(options.travel||id===active.id))place(area,amount)
  })
  ipcMain.on('menu',event=>{
    if(mine(event)&&!hidden)host.popup(id)
  })
  ipcMain.on('walk-reply',(event,choice)=>{
    if(mine(event)&&!hidden)host.walkReply(choice)
  })
  ipcMain.on('touched',(event,zone)=>{
    if(mine(event))host.touched(id,zone)
  })
  ipcMain.on('took-break',event=>{
    if(mine(event))host.tookBreak(id)
  })
  ipcMain.on('dog-status',(event,view)=>{
    if(mine(event)&&!hidden)host.report(id,view)
  })
  ipcMain.on('failed',(event,text)=>{if(mine(event))fail(text)})
  const query=smoke?{dog:id,seed:'38'}:{dog:id}
  win.loadFile(join(__dirname,'index.html'),{query}).catch(e=>fail(e.message))
}
create()
return {
  id,show,hide,command,movement,refresh,moveToDisplay,layout,check,edgeBounds,
  get active(){return active},get visible(){return ready&&!hidden},
  get held(){return grabbed||!!grip},
  get win(){return win},get ready(){return ready},checkFrame,
  updateClicks:()=>ignoreClicks(options.passThrough||!hit||hidden),
  dispose(){watchers.delete(pointer);schedule();stopBounds?.()}
}
}

module.exports={createPet}
