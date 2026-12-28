const fs=require('node:fs')
const {dirname}=require('node:path')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {selection,isDog,ids,spotKey}=require('./roster.cjs')
const {behavior,overrides}=require('./behavior.cjs')
const {savedAffection}=require('./affection.cjs')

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
    behavior:behavior(p.behavior),individual:overrides(p.individual),
    affection:savedAffection(p.affection),
    size:[1.08,1.5,2.05].includes(p.size)?p.size:1.08,
    bottomOnly:p.bottomOnly!==false,
    travel:p.travel!==false,
    ...Object.fromEntries(ids.map(spotKey).map(key=>[key,savedSpot(p[key])])),
    passThrough:p.passThrough===true,
    quiet:p.quiet===true,
    windows:p.windows!==false,
    makeRoom:p.makeRoom!==false,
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

// A reminder missed behind a lock screen or a hidden pet waits up to three
// hours. `since` is when the time was chosen, so picking an earlier time in
// Settings doesn't bring the leash at once.
function walkDue(p,now,since=0){
  if(p.walkHour===null||p.quiet||!p.dogs.some(isDog))return
  const date=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-')
  const elapsed=now.getHours()*60+now.getMinutes()-Math.round(p.walkHour*60)
  if(now-since<(elapsed-15)*60000)return
  if(elapsed>=0&&elapsed<180&&p.lastWalk!==date)return date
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
module.exports={preferences,loadPreferences,timeOfDay,walkDue,followWindow}
