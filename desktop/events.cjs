const fs=require('node:fs')
const {join,basename,dirname}=require('node:path')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {selection,isDog}=require('./roster.cjs')

function savedSpot(spot){
  if(!Number.isInteger(spot?.display)||![spot.x,spot.lift].every(n=>Number.isFinite(n)&&n>=0&&n<=1))return null
  return {display:spot.display,x:spot.x,lift:spot.lift}
}

function preferences(raw={}) {
  const p=raw||{}
  const minutes=Math.round(Number.isFinite(p.walkHour)?p.walkHour*60:-1)
  const validHour=minutes>=0&&minutes<1440&&Math.abs(p.walkHour*60-minutes)<1e-6
  return {
    dogs:selection(p.dogs),
    size:[1.08,1.5,2.05].includes(p.size)?p.size:1.08,
    bottomOnly:p.bottomOnly!==false,
    travel:p.travel!==false,
    spot:savedSpot(p.spot),
    mollySpot:savedSpot(p.mollySpot),
    clementineSpot:savedSpot(p.clementineSpot),
    ladySpot:savedSpot(p.ladySpot),
    passThrough:p.passThrough===true,
    quiet:p.quiet===true,
    windows:p.windows!==false,
    downloads:p.downloads===true,
    updates:['install','off'].includes(p.updates)?p.updates:'notify',
    walkHour:p.walkHour===null?null:validHour?minutes/60:18,
    lastWalk:typeof p.lastWalk==='string'?p.lastWalk:''
  }
}

// Only migrate a missing settings file. Never replace a newer preference
// or copy Chromium's session data from the old application directory.
// Only a missing profile needs setup. An empty pet selection is intentional.
function loadPreferences(file,legacy){
  const read=path=>preferences(JSON.parse(fs.readFileSync(path,'utf8')))
  try { return read(file) } catch(error) {
    if(error.code!=='ENOENT')return preferences()
  }
  if(!legacy)return null
  let settings
  try { settings=read(legacy) } catch(error) {
    return error.code==='ENOENT'?null:preferences()
  }
  try {
    fs.mkdirSync(dirname(file),{recursive:true})
    fs.writeFileSync(file,JSON.stringify(settings),{mode:0o600,flag:'wx'})
  } catch(error) {
    if(error.code!=='EEXIST')console.warn('Could not save imported preferences')
  }
  return settings
}

function timeOfDay(now){
  return now.getHours()+now.getMinutes()/60
}

function walkDue(p,now){
  if(p.walkHour===null||p.quiet||!p.dogs.some(isDog))return
  const date=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-')
  const elapsed=now.getHours()*60+now.getMinutes()-Math.round(p.walkHour*60)
  if(elapsed>=0&&elapsed<15&&p.lastWalk!==date)return date
}

// A system directory change tells us a filename, never the contents. Keep
// it here only while a newly named file settles, then send an anonymous cue.
function watchDownloads(folder,notice,failed) {
  const waiting=new Map()
  let closed=false,watcher
  function close(){
    closed=true
    watcher?.close()
    for(const timer of waiting.values())clearTimeout(timer)
    waiting.clear()
  }
  function error(){
    if(closed)return
    close()
    failed()
  }
  function wait(name,original){
    clearTimeout(waiting.get(name))
    const timer=setTimeout(async()=>{
      const stat=await fs.promises.lstat(join(folder,name)).catch(()=>null)
      if(closed||timer!==waiting.get(name))return
      waiting.delete(name)
      if(!stat?.isFile())return
      if(!original||stat.size!==original.size||stat.mtimeMs!==original.mtimeMs) {
        wait(name,stat)
        return
      }
      notice()
    },original?1050:450)
    waiting.set(name,timer)
  }
  try{
    watcher=fs.watch(folder,(type,name)=>{
      if(closed||!name||name!==basename(name)||name.startsWith('.')||
        /\.(crdownload|download|part|partial|tmp|temp|opdownload|filepart)$/i.test(name))return
      if(type==='rename'||waiting.has(name))wait(name)
    })
    watcher.on('error',error)
  }catch{error()}
  return close
}

// Request a brief stream of four numbers only during a window gesture.
// Never send process identifiers, titles or underlying screen content to JS.
function followWindow(executable,onBounds) {
  const child=spawn(executable,[],{windowsHide:true,stdio:['ignore','pipe','ignore']})
  const lines=createInterface({input:child.stdout})
  let previous=null
  lines.on('line',line=>{
    if(previous===line)return
    const [x,y,width,height]=line.split(' ').map(Number)
    if(![x,y,width,height].every(Number.isFinite))return
    previous=line
    onBounds(width>=180&&height>=140?{x,y,width,height}:null)
  })
  child.on('error',()=>onBounds(null))
  return ()=>{
    lines.close()
    child.kill()
  }
}
module.exports={preferences,loadPreferences,timeOfDay,walkDue,watchDownloads,followWindow}
