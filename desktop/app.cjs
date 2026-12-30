const {app,Menu,Tray,nativeImage,screen,powerMonitor,dialog,shell}=require('electron')
const {join}=require('node:path')
const fs=require('node:fs')
const {tmpdir}=require('node:os')
const {preferences,loadPreferences,timeOfDay}=require('./events.cjs')
const {Walks}=require('./walk.cjs')
const {zones,remember,favorite}=require('./affection.cjs')
const {productName,appId,release}=require('./package.json')
const {createUpdates}=require('./updates.cjs')
const {releases}=require('./update-feed.cjs')
const {createControls}=require('./controls.cjs')
const {createPet}=require('./pet.cjs')
const {Room,followTyping}=require('./room.cjs')
const {Pair,socialChoices,socialActions}=require('./pair.cjs')
const {choices,behavior,settings,forPet,quickChoices,surprise}=require('./behavior.cjs')
const {ids,names,isCat,isDog,label,spotKey}=require('./roster.cjs')

app.setName(productName)
if(process.platform==='win32')app.setAppUserModelId(appId)
const launchCheck=process.argv.includes('--check-launch')
const smoke=launchCheck||process.argv.includes('--smoke-test')
const mac=process.platform==='darwin'
const distribution=app.isPackaged&&release===true&&!smoke
const installation=mac&&distribution?require('./mac-install.cjs').createMacInstall({app,dialog,shell}):null
if(smoke){
  // Unattended checks must report failures instead of waiting for a dialog.
  process.on('uncaughtException',error=>fail(error.stack||String(error)))
  if(launchCheck)app.commandLine.appendSwitch('enable-unsafe-swiftshader')
  const root=app.commandLine.getSwitchValue('check-root')
  const temp=fs.mkdtempSync(join(root||tmpdir(),'desk-critters-check-'))
  app.setPath('userData',temp)
  // The launcher can remove its own tree after Chromium releases its files.
  if(!root)app.once('quit',()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:2}))
}
const settingsFile=join(app.getPath('userData'),'preferences.json')
const saved=loadPreferences(settingsFile,smoke?null:join(app.getPath('appData'),'Stella','stella.json'))
const options=saved??preferences()
let choosing=saved===null
const roster=()=>options.dogs
const pets=new Map(),views=new Map(),areas=[]
let focus=roster()[0]
let tray,controls,clock,desk,updates,petPopup,lastSurprise
let hidden=false,locked=false,started=false,playRequested=false
const now=()=>Date.now()/1000
let bathroomAfter=now()+300,backAt=null
const walks=new Walks()
const pair=new Pair((id,name,data)=>pets.get(id)?.command(name,data))
const room=new Room((id,x)=>pets.get(id)?.command('room',x))
let stopTyping=null,making=null
const selected=id=>roster().includes(id)
const dogs=()=>roster().filter(isDog)
const current=()=>pets.get(focus)
function fail(text){
  if(smoke)console.error(text)
  else dialog.showErrorBox(productName+' couldn’t start',text)
  app.exit(1)
}
function save(){
  try {
    fs.writeFileSync(settingsFile,JSON.stringify(options),{mode:0o600})
    return true
  } catch {
    console.warn('Could not save Desk Critters preferences')
    return false
  }
}

function tick(){
  if(hidden||locked)return
  const date=new Date()
  const {walkHour,windows,quiet,passThrough,makeRoom}=options
  for(const pet of pets.values())if(pet.visible){
    pet.command('clock',{hour:smoke?12:timeOfDay(date),walkHour,windows:windows&&!options.bottomOnly,quiet,passThrough,makeRoom:makeRoom&&(mac||smoke),
      saving:!smoke&&powerMonitor.isOnBatteryPower(),
      behavior:forPet(options,pet.id),favorite:favorite(options.affection[pet.id])})
  }
  // Schedule only one break across the household, including on multi-display setups.
  if(!quiet&&!smoke&&now()>=bathroomAfter){
    const ready=roster().filter(id=>pets.get(id)?.visible&&forPet(options,id).bathroom!=='off')
    const id=ready[Math.floor(Math.random()*ready.length)]
    // A busy pet ignores this. Keep asking until one accepts.
    if(id)pets.get(id).command('break')
  }
  if(smoke)return
  watchTyping()
  if(walks.expire(+date))menu()
  const due=walks.due(options,date)
  const walker=isDog(focus)?current():pets.get(dogs()[0])
  // Wait for someone to be at the desk before bringing the leash.
  if(due&&walker?.visible&&powerMonitor.getSystemIdleTime()<300){
    if(due.day){
      options.lastWalk=due.day
      save()
    }
    askWalk(walker,due.again)
  }
}
function tookBreak(id){
  bathroomAfter=now()+(forPet(options,id).bathroom==='rare'?3600:900)*(.7+Math.random()*.6)
}

// Only the running tally for each spot is kept, not when or how long.
function touched(id,zone){
  if(!zones.includes(zone))return
  options.affection[id]=remember(options.affection[id],zone)
  save()
  tick()
  controls.sync()
}

function askWalk(pet,again){
  walks.ask(pet.id,Date.now(),again)
  pet.command('walk-time',{again})
  menu()
}
function walkReply(choice){
  const id=walks.asked?.id
  if(!id||!['go','later'].includes(choice))return
  updates.active()
  walks.reply(choice,Date.now())
  const pet=pets.get(id)
  pet.command('walk-answered')
  if(choice==='go'&&selected(id)){
    stopPlay()
    letPetsBack()
    focus=id
    pet.command('outside')
  }
  menu()
}
function greetWalker(id){
  const pet=pets.get(id)
  if(options.quiet||!pet?.visible)return false
  pet.command('welcome-home')
  return true
}

// Only the number of seconds since any input reaches the pets, never the
// keys themselves. Check often enough that steady typing can't look like a break.
function noticeInput(){
  if(locked)return
  // Compare clock times so a nap for the computer still counts.
  if(hidden&&backAt&&Date.now()>=backAt)show()
  if(hidden)return
  const idle=powerMonitor.getSystemIdleTime()
  const walker=walks.returned(idle,Date.now())
  if(walker)greetWalker(walker)
  for(const pet of pets.values())if(pet.visible)pet.command('present',idle)
}

// The helper runs only on a Mac, and only while the setting is on and
// there's someone to move. Windows has no keystroke count to read.
function watchTyping(){
  const wanted=mac&&!smoke&&options.makeRoom&&!hidden&&!locked&&roster().length>0
  if(!wanted){
    stopTyping?.()
    stopTyping=null
    letPetsBack()
  }else if(!stopTyping){
    // If the helper ever stops, the next tick starts another.
    stopTyping=followTyping(join(process.resourcesPath,'critter-window'),typed,()=>{stopTyping=null})
  }
}
function typed(count,rect){
  room.typed(count,rect,now())
  if(!room.active)return
  makeWay()
  making??=setInterval(makeWay,500)
}
function makeWay(){
  const here=[...views].filter(([id])=>selected(id)&&pets.get(id)?.visible&&!pets.get(id).held)
  room.update(now(),Object.fromEntries(here),areas,options.size)
  if(!room.active)letPetsBack()
}
function letPetsBack(){
  clearInterval(making)
  making=null
  room.release()
}

function stopPlay(){
  playRequested=false
  if(pair.session)pair.stop(now())
}
function report(id,view){
  if(!selected(id)||hidden||locked||!areas.some(a=>a.id===view?.display))return
  if(![view.width,view.x,view.depth].every(Number.isFinite))return
  views.set(id,{x:view.x,depth:view.depth,display:view.display})
  if(roster().length<2)return
  pair.report(id,view,now(),options.quiet||playRequested)
  if(playRequested&&pair.begin(now(),true))playRequested=false
}

function refreshDisplays(){
  const primary=screen.getPrimaryDisplay().id
  updateAreas(screen.getAllDisplays().map(({id,label,workArea},i)=>({
    id,label:label||'Display '+(i+1),primary:id===primary,...workArea
  })))
}
function updateAreas(list){
  if(!list.length)return
  stopPlay()
  areas.splice(0,areas.length,...list)
  for(const pet of pets.values())pet.refresh()
  menu()
}

function initialSpot(id,area,saved){
  const order=ids.filter(selected)
  if(saved||order.length<2)return saved
  const {width}=area
  const margin=Math.min(width/2,83*options.size)
  const gap=Math.min((width-2*margin)/(order.length-1),215*options.size)
  const slot=key=>width/2+(order.indexOf(key)-(order.length-1)/2)*gap
  // Include saved spots even when another pet's first report hasn't arrived yet.
  const occupied=order.filter(key=>key!==id).map(key=>{
    const view=views.get(key)
    if(view)return view.display===area.id?width/2+view.x*options.size:null
    const spot=options[spotKey(key)]
    return spot?spot.display===area.id?width*spot.x:null:slot(key)
  }).filter(x=>x!=null).sort((a,b)=>a-b)
  const clearance=x=>Math.min(...occupied.map(other=>Math.abs(x-other)))
  let x=slot(id)
  if(clearance(x)<Math.min(gap,120*options.size)){
    const gaps=occupied.slice(1).map((pos,i)=>(pos+occupied[i])/2)
    for(const pos of [margin,...gaps,width-margin])if(clearance(pos)>clearance(x))x=pos
  }
  views.set(id,{x:(x-width/2)/options.size,display:area.id})
  return {x,lift:0}
}

function syncPets(){
  for(const id of roster()){
    if(!pets.has(id)){
      pets.set(id,createPet(id,{smoke,options,areas,controls,save,menu,fail,refreshDisplays,updateAreas,
        setMovement,initialSpot,ready,report,interact,popup,petMenu,walkReply,tookBreak,touched}))
    }
  }
  pair.enable(now(),roster())
  for(const pet of pets.values()){
    pet.command('pair',roster().length>1&&selected(pet.id))
    if(hidden||locked||!selected(pet.id))pet.hide()
    else pet.show()
  }
  tick()
  menu()
}
function show(){
  hidden=false
  backAt=null
  syncPets()
}
function hide(minutes){
  stopPlay()
  controls.close()
  hidden=true
  backAt=minutes?Date.now()+minutes*60000:null
  for(const pet of pets.values())pet.hide()
  watchTyping()
  menu()
}
function setMovement(bottomOnly){
  stopPlay()
  options.bottomOnly=bottomOnly
  for(const pet of pets.values())pet.movement()
  save()
  tick()
  menu()
}
function interact(id){
  updates.active()
  room.spare(id)
  if(isDog(id)||pair.session?.ids.includes(id))stopPlay()
  focus=id
  controls.sync()
}
function popup(id){
  updates.active()
  room.spare(id)
  focus=id
  controls.sync()
  if(!tray)return
  const pet=pets.get(id)
  // Hold on to the menu while it's open so it can't be garbage collected.
  petPopup=petMenu(id)
  // Stop the pet from stepping out from under its own menu. Windows can
  // refuse to open one, so wait until it actually appears.
  petPopup.on('menu-will-show',()=>pet.command('menu',true))
  petPopup.on('menu-will-close',()=>pet.command('menu',false))
  // A Mac tray menu always opens in the menu bar. On Windows the tray opens
  // a menu at the pointer and dismisses it reliably over a window that can't take focus.
  if(mac)petPopup.popup({window:pet.win})
  else tray.popUpContextMenu(petPopup)
}

function setRoster(next,added){
  stopPlay()
  options.dogs=next
  if(added)focus=added
  else if(!selected(focus))focus=next[0]
  save()
  show()
}

function changeSetting(key,value){
  if(choosing){
    if(key!=='setup'||!Array.isArray(value?.dogs)||!value.dogs.every(id=>ids.includes(id)))return
    const {dogs,size}=preferences(value)
    if(size!==value.size)return
    options.dogs=dogs
    options.size=size
    focus=dogs[0]
    choosing=false
    walks.reset(Date.now())
    if(!save()&&!smoke)dialog.showMessageBoxSync({
      type:'warning',message:'Couldn’t save your choices',
      detail:'They’ll apply for this session. You may be asked again next time.'
    })
    controls.close()
    startDesktop()
    return
  }
  updates.active()
  if(key==='login'){
    installation?.setLogin(value)
    controls.sync()
    return
  }
  if(key==='behavior'){
    const {id,field,choice}=value??{}
    if(id!==''&&!ids.includes(id))return
    if(id&&field==='reset')delete options.individual[id]
    else {
      if(!Object.hasOwn(settings,field)||behavior({[field]:choice},true)[field]!==choice||choice===undefined)return
      const target=id?(options.individual[id]??={}):options.behavior
      target[field]=choice
    }
    stopPlay()
    save()
    tick()
    controls.sync()
    return
  }
  if(key==='forget'){
    if(value==='')options.affection={}
    else if(ids.includes(value))delete options.affection[value]
    else return
    save()
    tick()
    controls.sync()
    return
  }
  if(key==='updates'&&preferences({updates:value}).updates===value){
    options.updates=value
    save()
    controls.sync()
    return
  }
  if(key==='pet'&&ids.includes(value)){
    if(selected(value))setRoster(roster().filter(id=>id!==value))
    else setRoster(ids.filter(id=>selected(id)||id===value),value)
    return
  }
  if(key==='allPets'&&typeof value==='boolean')return setRoster(value?[...ids]:[])
  if(key==='focus'){
    if(selected(value)&&pets.has(value)){
      focus=value
      controls.sync()
    }
    return
  }
  if(key==='display'){
    const area=areas.find(a=>a.id===value)
    if(area&&current()&&area.id!==current().active.id){
      stopPlay()
      if(hidden)show()
      current().moveToDisplay(area)
    }
    return
  }
  if(!['bottomOnly','size','walkHour','quiet','travel','windows','passThrough','makeRoom'].includes(key))return
  if(preferences({[key]:value})[key]!==value||options[key]===value)return
  if(key==='bottomOnly')return setMovement(value)
  if(['size','travel','quiet'].includes(key))stopPlay()
  options[key]=value
  if(key==='walkHour')walks.reset(Date.now())
  save()
  for(const pet of pets.values()){
    if(key==='size')pet.command('size',value)
    if(key==='travel')pet.layout()
    if(key==='passThrough')pet.updateClicks()
  }
  tick()
  controls.sync()
}

function activities(){
  if(!current())return []
  const here=roster().filter(key=>pets.get(key)?.active?.id===current().active.id)
  const b=forPet(options,focus)
  const solo=choices(focus,b,options.bottomOnly||!options.windows)
  const together=socialChoices(focus,here).filter(id=>id!=='groupZoom'||here.every(key=>{
    const style=forPet(options,key)
    return !style.reduced&&style.zoomies!=='off'
  }))
  return [...solo,...together.map(id=>({id,title:socialActions[id],group:'Together'}))]
}

function perform(action){
  if(choosing)return
  updates.active()
  if(action==='check-update')return !smoke&&updates.check()
  if(action==='show-app')return installation?.show()
  if(action==='move-app'||action==='install-update'&&installation?.needsInstall){
    if(!installation?.needsInstall||updates.status.phase!=='idle')return
    const result=installation.offer()
    controls.sync()
    return result.finally(()=>controls.sync())
  }
  if(action==='install-update')return !smoke&&updates.install()
  if(action==='credits')return shell.showItemInFolder(join(process.resourcesPath,'credits.txt'))
  if(action==='releases')return shell.openExternal(releases+'/latest').catch(()=>{})
  if(!current())return
  // Choosing an activity says more than the typing before it.
  letPetsBack()
  if(activities().some(c=>c.id===action)){
    if(hidden)show()
    stopPlay()
    if(Object.hasOwn(socialActions,action)){
      if(!pair.beginSocial(now(),action,focus)){
        if(!smoke)dialog.showMessageBox({type:'info',message:'These pets need more room',detail:'Try a smaller pet size or move the pets closer together on one display.'})
        controls.sync()
        return
      }
    }else current().command(action)
    controls.close()
    return
  }
  const specific=isCat(focus)?['knead','groom','blink','pounce']:
    ['outside','wiggle','leash','dream','chin','peek','sniff']
  if(focus==='stella')specific.push('stare')
  if(focus==='lady')specific.push('belly')
  if(focus==='dutch')specific.push('grin')
  if(focus==='ziggy')specific.push('tilt')
  if(focus==='clio')specific.push('loaf')
  if(focus==='blueboy')specific.push('lounge')
  if(!['come','pet','nap','stretch','chase','scoot','point','play',...specific].includes(action))return
  if(options.bottomOnly&&['chin','peek'].includes(action))return
  if(action==='point'&&!selected('molly')||action==='play'&&dogs().length<2)return
  controls.close()
  if(hidden)show()
  if(isDog(focus)||pair.session?.ids.includes(focus)||action==='play'||action==='point')stopPlay()
  if(action==='play'){
    const participants=dogs()
    const area=isCat(focus)?pets.get(participants[0]).active:current().active
    // A deliberate invitation can reunite them. Automatic play always
    // waits for the dogs to be on the same display on their own.
    for(const id of participants){
      const pet=pets.get(id)
      if(pet.active.id!==area.id)pet.moveToDisplay(area,{x:area.width*(participants.indexOf(id)+1)/(participants.length+1),remember:false})
    }
    pair.views=Object.fromEntries(Object.entries(pair.views).filter(([id])=>isCat(id)))
    playRequested=true
  }else pets.get(action==='point'?'molly':focus).command(action)
}

function about(){
  updates.active()
  controls.open('about')
}

// Opens beside the pet. Everything about the app itself stays in one submenu.
function petMenu(id){
  const act=action=>()=>{
    if(!selected(id)||!pets.has(id))return
    focus=id
    perform(action)
  }
  const habits=[forPet(options,id),options.bottomOnly||!options.windows]
  const list=Menu.buildFromTemplate([
    {label:names[id],enabled:false},
    ...walkItems(id),
    {label:'Come here',click:act('come')},
    {label:isCat(id)?'Curl up':'Take a nap',click:act('nap')},
    {type:'separator'},
    ...quickChoices(id,...habits).map(c=>({label:c.title,click:act(c.id)})),
    {id:'surprise',label:'Surprise me',click:()=>{
      lastSurprise=surprise(id,...habits,lastSurprise)
      act(lastSurprise)()
    }},
    {type:'separator'},
    {label:'More activities…',click:()=>controls.open('activities')},
    {label:productName,submenu:appItems()}
  ])
  list.on('menu-will-close',updates.active)
  return list
}

function walkItems(id=walks.asked?.id){
  const {asked}=walks
  if(!asked||asked.id!==id||!selected(id))return []
  return [
    {label:'Walk with '+names[id]+': let’s go!',click:()=>walkReply('go')},
    ...(asked.again?[]:[{label:'Walk with '+names[id]+': 10 more minutes',click:()=>walkReply('later')}]),
    {type:'separator'}
  ]
}
const groupName=()=>roster().length===ids.length?'all pets':roster().length>2?'pets':label(roster())
function appItems(){
  const {available,updated,phase,release}=updates.status
  const updateLabel=phase==='ready'?'Restart to update…':
    phase==='downloading'||phase==='verifying'||phase==='installing'?'Updating Desk Critters…':
    available?(release?'Update to v':'Version ')+available+'…':
    updated?'Updated to v'+updated+' · What changed…':'Check for updates…'
  const empty=!roster().length
  return [
    ...(hidden||empty?[]:[{id:'bottom',label:'Stay at the bottom',type:'checkbox',checked:options.bottomOnly,
      click:item=>setMovement(item.checked)}]),
    {label:'Settings…',click:()=>controls.open('settings')},
    {type:'separator'},
    ...(hidden||empty?[]:[{label:'Hide for an hour',click:()=>hide(60)},{label:'Hide '+groupName(),click:()=>hide()}]),
    {label:'About '+productName+'…',click:about},
    {label:updateLabel,click:()=>{
      about()
      if(!available&&!updated&&!smoke)updates.check()
    }},
    {label:'Quit '+productName,click:()=>app.quit()}
  ]
}

function menu(){
  controls?.sync()
  const empty=!roster().length
  const list=Menu.buildFromTemplate([
    ...(empty?[{label:'Show all pets',click:()=>setRoster([...ids])}]:hidden?[
      {label:'Show '+groupName(),click:show},
      ...(backAt?[{label:'Back at '+new Date(backAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),enabled:false}]:[])
    ]:[
      ...walkItems(),
      {label:'Come here',click:()=>perform('come')},
      {label:'Activities…',click:()=>controls.open('activities')},
      {type:'separator'}
    ]),
    ...appItems()
  ])
  list.on('menu-will-close',updates.active)
  tray?.setToolTip(productName+' · '+(empty?'No pets on screen':label(roster())))
  tray?.setContextMenu(list)
  return list
}

function ready(id){
  if(launchCheck){
    const roster=[...pets.values()]
    if(roster.every(p=>p.ready))Promise.all(roster.map(p=>p.checkFrame())).then(()=>{
      console.log(productName+' rendered '+[...pets.keys()].join(' and '))
      app.quit()
    }).catch(error=>fail(error.stack))
    return
  }
  const pet=pets.get(id)
  pet.command('pair',roster().length>1&&selected(id))
  if(!selected(id)||hidden||locked)pet.command('pause')
  else pet.show()
  tick()
  if(!smoke&&!options.quiet&&!hidden&&!locked&&id===roster()[0])
    pet.command(isCat(id)?'blink':'wiggle')
  if(smoke&&!started){
    started=true
    const check=process.argv.includes('--check-behavior')?
      ()=>require('./check-pair.cjs').checkBehavior(controls,pet,options,
        {walks,askWalk,hide,show,menu,breakAt:()=>bathroomAfter,typed,room,views}):process.argv.includes('--check-pair')?
      ()=>require('./check-pair.cjs').checkPair({controls,pets,pair,options,changeSetting}):pet.check
    setTimeout(()=>check().catch(e=>fail(e.stack)),900)
  }
}
function createTray(){
  started=true
  const icon=nativeImage.createFromPath(join(__dirname,mac?'PawTemplate.png':'tray.png')).resize({width:mac?18:24})
  if(mac)icon.setTemplateImage(true)
  tray=new Tray(icon)
  if(!mac)tray.on('click',()=>tray.popUpContextMenu())
  clock=setInterval(tick,15000)
  desk=setInterval(noticeInput,5000)
  menu()
}
async function create(){
  updates=createUpdates({
    version:app.getVersion(),profile:app.getPath('userData'),release:distribution,
    installer:require('./install.cjs'),mode:()=>options.updates,
    idle:()=>!installation?.needsInstall&&!hidden&&!locked&&!controls.isOpen&&!playRequested&&!pair.session&&
      ![...pets.values()].some(p=>p.held),
    notify:status=>status.phase==='downloading'&&status.progress>0?controls.sync():menu()
  })
  controls=createControls({
    smoke,changeSetting,perform,onClose:()=>choosing?app.quit():updates.active(),
    state:()=>({mac,options,focus,favorites:Object.fromEntries(ids.map(id=>[id,favorite(options.affection[id])])),names,settings,activities:activities(),catIds:ids.filter(isCat),update:updates.status,
      installation:installation?.status(),display:current()?.active.id,
      displays:areas.map(({id,label,primary})=>({id,label,primary}))})
  })
  if(smoke)setTimeout(()=>fail('Desktop check timed out'),78000)
  if(choosing){
    const panel=await controls.open('welcome')
    if(smoke)await require('./check-pair.cjs').checkWelcome(panel,launchCheck,settingsFile,pets)
    return
  }
  startDesktop()
}
function startDesktop(){
  refreshDisplays()
  syncPets()
  // The hidden checks supply their own display changes. A real monitor or
  // lock event must not replace the simulated layout or pause its renderer.
  if(smoke)return
  createTray()
  updates.start()
  powerMonitor.on('resume',()=>{updates.active();updates.tick()})
  for(const change of ['display-metrics-changed','display-added','display-removed'])screen.on(change,refreshDisplays)
  for(const change of ['on-battery','on-ac'])powerMonitor.on(change,tick)
  powerMonitor.on('lock-screen',()=>{
    stopPlay()
    locked=true
    walks.leave()
    for(const pet of pets.values())pet.hide()
    watchTyping()
  })
  powerMonitor.on('unlock-screen',()=>{
    updates.active()
    locked=false
    if(!hidden){
      show()
      const walker=walks.returned(0,Date.now())
      if(!(walker&&greetWalker(walker))&&!options.quiet)current()?.command('come')
    }
  })
}
const primary=smoke||app.requestSingleInstanceLock()
if(!primary&&!installation)app.quit()
else {
  if(mac)app.dock.hide()
  // The tray remains available when every pet is switched off.
  app.on('window-all-closed',()=>{})
  app.on('second-instance',()=>{
    if(choosing)return controls?.open('welcome')
    if(!started)return
    updates.active()
    if(!roster().length)return controls.open('settings')
    if(hidden)show()
    current().command('pet')
  })
  app.on('before-quit',()=>{
    updates?.stop()
    clearInterval(clock)
    clearInterval(desk)
    clearInterval(making)
    stopTyping?.()
    for(const pet of pets.values())pet.dispose()
  })
  app.whenReady().then(async()=>{
    // A freshly downloaded release may need to replace an older copy that
    // already holds the lock. Only the primary ever starts the pets.
    if(installation&&!await installation.start(primary))return app.quit()
    return create()
  }).catch(e=>fail(e.stack))
}
