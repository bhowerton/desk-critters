const {app,Menu,Tray,nativeImage,screen,powerMonitor,dialog,shell}=require('electron')
const {join}=require('node:path')
const fs=require('node:fs')
const {tmpdir}=require('node:os')
const {preferences,loadPreferences,timeOfDay,walkDue,watchDownloads}=require('./events.cjs')
const {productName,appId}=require('./package.json')
const {createControls}=require('./controls.cjs')
const {createPet}=require('./pet.cjs')
const {Pair}=require('./pair.cjs')

app.setName(productName)
if(process.platform==='win32')app.setAppUserModelId(appId)
const launchCheck=process.argv.includes('--check-launch')
const smoke=launchCheck||process.argv.includes('--smoke-test')
const mac=process.platform==='darwin'
if(smoke){
  if(launchCheck)app.commandLine.appendSwitch('enable-unsafe-swiftshader')
  const temp=fs.mkdtempSync(join(tmpdir(),'desk-critters-check-'))
  app.setPath('userData',temp)
  app.once('quit',()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:2}))
}
const settingsFile=join(app.getPath('userData'),'preferences.json')
let options=smoke?preferences():loadPreferences(settingsFile,join(app.getPath('appData'),'Stella','stella.json'))
if(smoke&&!launchCheck)options.dogs='stella'
const names={stella:'Stella',molly:'Molly',both:'both pets'}
const pets=new Map(),areas=[]
let focus=options.dogs==='molly'?'molly':'stella'
let tray,controls,clock,stopDownloads,lastNotice=0,downloadsUnavailable=false
let hidden=false,locked=false,started=false,playRequested=false
const now=()=>Date.now()/1000
const pair=new Pair((id,name,data)=>pets.get(id)?.command(name,data))
const selected=id=>options.dogs==='both'||options.dogs===id
const current=()=>pets.get(focus)
function fail(text){
  if(smoke)console.error(text)
  else dialog.showErrorBox(productName+' couldn’t start',text)
  app.exit(1)
}
function save(){
  if(smoke)return
  try { fs.writeFileSync(settingsFile,JSON.stringify(options),{mode:0o600}) }
  catch { console.warn('Could not save Desk Critters preferences') }
}

function tick(){
  if(hidden||locked)return
  const date=new Date()
  const {walkHour,windows,quiet,passThrough}=options
  for(const pet of pets.values())if(pet.visible){
    pet.command('clock',{hour:smoke?12:timeOfDay(date),walkHour,windows:windows&&!options.bottomOnly,quiet,passThrough})
  }
  const day=!smoke&&walkDue(options,date)
  if(day&&current()?.visible){
    options.lastWalk=day
    save()
    current().command('walk-time')
  }
}

function downloads(){
  stopDownloads?.()
  stopDownloads=null
  downloadsUnavailable=false
  if(!options.downloads||hidden||locked||options.quiet||smoke)return
  stopDownloads=watchDownloads(app.getPath('downloads'),()=>{
    if(Date.now()-lastNotice<22000||hidden||locked||options.quiet)return
    lastNotice=Date.now()
    pets.get(selected('molly')?'molly':'stella')?.command('download')
  },()=>{
    downloadsUnavailable=true
    options.downloads=false
    save()
    menu()
  })
}

function stopPlay(){
  playRequested=false
  if(pair.session)pair.stop(now())
}
function report(id,view){
  if(options.dogs!=='both'||hidden||locked||!areas.some(a=>a.id===view?.display))return
  if(![view.width,view.x,view.depth].every(Number.isFinite))return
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
  if(options.dogs!=='both')return saved
  const {width}=area
  const margin=Math.min(width/2,68*options.size)
  const gap=Math.min(width*.35,215*options.size)
  const x=options.spot?.display===area.id?options.spot.x*width:(width-gap)/2
  if(id==='stella')return saved||{x,lift:0}
  if(saved&&(Math.abs(saved.x-x)>110*options.size||options.spot?.display!==area.id))return saved
  return {x:Math.max(margin,Math.min(width-margin,x+(x>width/2?-gap:gap))),lift:0}
}

function syncPets(){
  for(const id of ['stella','molly']){
    if(selected(id)&&!pets.has(id)){
      pets.set(id,createPet(id,{smoke,options,areas,controls,save,menu,fail,refreshDisplays,updateAreas,
        setMovement,initialSpot,ready,report,interact,popup}))
    }
  }
  if(options.dogs==='both')pair.enable(now())
  for(const pet of pets.values()){
    pet.command('pair',options.dogs==='both')
    if(hidden||locked||!selected(pet.id))pet.hide()
    else pet.show()
  }
  tick()
  menu()
}
function show(){
  hidden=false
  syncPets()
  downloads()
}
function hide(){
  stopPlay()
  controls.close()
  hidden=true
  for(const pet of pets.values())pet.hide()
  downloads()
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
  stopPlay()
  focus=id
  controls.sync()
}
function popup(id){
  focus=id
  controls.sync()
  tray?.popUpContextMenu()
}

function changeSetting(key,value){
  if(key==='focus'){
    if(options.dogs==='both'&&pets.has(value)){
      focus=value
      controls.sync()
    }
    return
  }
  if(key==='display'){
    const area=areas.find(a=>a.id===value)
    if(area&&area.id!==current()?.active.id){
      stopPlay()
      if(hidden)show()
      current().moveToDisplay(area)
    }
    return
  }
  if(!['dogs','bottomOnly','size','walkHour','quiet','travel','windows','downloads','passThrough'].includes(key))return
  if(preferences({[key]:value})[key]!==value||options[key]===value)return
  if(key==='bottomOnly')return setMovement(value)
  if(['size','dogs','travel','quiet'].includes(key))stopPlay()
  options[key]=value
  save()
  if(key==='dogs'){
    if(value!=='both')focus=value
    syncPets()
    return
  }
  for(const pet of pets.values()){
    if(key==='size')pet.command('size',value)
    if(key==='travel')pet.layout()
    if(key==='passThrough')pet.updateClicks()
  }
  if(key==='downloads'||key==='quiet')downloads()
  tick()
  controls.sync()
}

function perform(action){
  if(!['come','pet','stare','outside','nap','stretch','wiggle','leash','dream','chin','peek','sniff','chase','scoot','point','play'].includes(action))return
  if(options.bottomOnly&&['chin','peek'].includes(action))return
  if(action==='point'&&!selected('molly')||action==='play'&&options.dogs!=='both')return
  controls.close()
  if(hidden)show()
  stopPlay()
  if(action==='play'){
    const area=current().active
    // A deliberate invitation can reunite them. Automatic play always
    // waits for the dogs to be on the same display on their own.
    for(const pet of pets.values())if(pet.active.id!==area.id){
      pet.moveToDisplay(area,{x:area.width*(pet.id==='molly'?.69:.31),remember:false})
    }
    pair.views={}
    playRequested=true
  }else pets.get(action==='point'?'molly':focus).command(action)
}

async function about(){
  const {response}=await dialog.showMessageBox({
    title:'About '+productName,message:productName+' '+app.getVersion(),
    detail:'Animated desktop pets by the Desk Critters contributors.\n\nMotion capture adapted from Lei Han and colleagues under CC BY 4.0. See the bundled credits and licenses for details.',
    icon:nativeImage.createFromPath(join(__dirname,'brand.png')),
    buttons:['OK','Show credits and licenses'],defaultId:0,cancelId:0
  })
  if(response===1)shell.showItemInFolder(join(process.resourcesPath,'credits.txt'))
}

function menu(){
  controls?.sync()
  const name=names[options.dogs]
  const list=Menu.buildFromTemplate([
    ...(hidden?[{label:'Show '+name,click:show}]:[
      {label:'Come here',click:()=>perform('come')},
      {label:'Activities…',click:()=>controls.open('activities')},
      {type:'separator'},
      {id:'bottom',label:'Stay at the bottom',type:'checkbox',checked:options.bottomOnly,
        click:item=>setMovement(item.checked)}
    ]),
    {label:'Settings…',click:()=>controls.open('settings')},
    {type:'separator'},
    ...(hidden?[]:[{label:'Hide '+name,click:hide}]),
    {label:'About '+productName+'…',click:about},
    {label:'Quit '+productName,click:()=>app.quit()}
  ])
  tray?.setToolTip(productName+' · '+(options.dogs==='both'?'Stella & Molly':name))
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
  pet.command('pair',options.dogs==='both')
  if(!selected(id)||hidden||locked)pet.command('pause')
  else pet.show()
  tick()
  if(!smoke&&!options.quiet&&!hidden&&!locked&&selected(id)&&(options.dogs!=='both'||id==='stella'))
    pet.command('wiggle')
  if(started)return
  started=true
  if(smoke){
    const check=process.argv.includes('--check-pair')?
      ()=>require('./check-pair.cjs')({controls,pets,pair,options,changeSetting}):pet.check
    setTimeout(()=>check().catch(e=>fail(e.stack)),900)
    return
  }
  const icon=nativeImage.createFromPath(join(__dirname,mac?'PawTemplate.png':'tray.png')).resize({width:mac?18:24})
  if(mac)icon.setTemplateImage(true)
  tray=new Tray(icon)
  if(!mac)tray.on('click',()=>tray.popUpContextMenu())
  clock=setInterval(tick,15000)
  downloads()
  menu()
}
function create(){
  controls=createControls({
    smoke,changeSetting,perform,
    state:()=>({options,focus,downloadsUnavailable,display:current()?.active.id,
      displays:areas.map(({id,label,primary})=>({id,label,primary}))})
  })
  refreshDisplays()
  syncPets()
  // The hidden checks supply their own display changes. A real monitor or
  // lock event must not replace the simulated layout or pause its renderer.
  if(smoke){
    setTimeout(()=>fail('Desktop check timed out'),78000)
    return
  }
  for(const change of ['display-metrics-changed','display-added','display-removed'])screen.on(change,refreshDisplays)
  powerMonitor.on('lock-screen',()=>{
    stopPlay()
    locked=true
    for(const pet of pets.values())pet.hide()
    downloads()
  })
  powerMonitor.on('unlock-screen',()=>{
    locked=false
    if(!hidden){
      show()
      if(!options.quiet)current().command('come')
    }
  })
}
if(!smoke&&!app.requestSingleInstanceLock())app.quit()
else {
  if(mac)app.dock.hide()
  app.on('second-instance',()=>{if(started){show();current().command('pet')}})
  app.on('before-quit',()=>{
    clearInterval(clock)
    for(const pet of pets.values())pet.dispose()
    stopDownloads?.()
  })
  app.whenReady().then(create).catch(e=>fail(e.stack))
}
