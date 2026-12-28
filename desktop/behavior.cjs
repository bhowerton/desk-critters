const {isCat,ids}=require('./roster.cjs')

// The menu, live scheduler and Studio share one catalog. Keep opt-in
// activities out of the random pool even when an old preference is invalid.
const settings={
  activity:['normal','low','high'],zoomies:['occasionally','often','off'],
  social:true,mischief:true,toys:true,surprises:true,
  follow:['normal','less','off'],sleep:['natural','more','less'],
  sound:false,reduced:false,bathroom:['off','rare','normal'],
  cleanup:['auto','click'],delay:[15,5,30,60],visible:true,litter:true
}
function behavior(raw,partial=false){
  const result={}
  for(const [key,allowed] of Object.entries(settings)){
    const value=raw?.[key]
    if(Array.isArray(allowed)?allowed.includes(value):typeof value==='boolean')result[key]=value
    else if(!partial)result[key]=Array.isArray(allowed)?allowed[0]:allowed
  }
  return result
}
function overrides(raw){
  return Object.fromEntries(ids.filter(id=>raw?.[id]).map(id=>[id,behavior(raw[id],true)]))
}
const forPet=(options,id)=>({...options.behavior,...options.individual?.[id]})
const catalog=[]
function add(group,species,titles){
  for(const [id,title] of Object.entries(titles))catalog.push({id,title,group,species,duration:6.6})
}
add('Play','all',{zoom:'Zoomies',tailspin:'Chase tail',obstacle:'Jump a hurdle',pool:'Splash pool'})
add('Play','dog',{fetch:'Fetch a ball',tug:'Tug of war',frisbee:'Catch a frisbee',catch:'Catch a treat',
  cursortug:'Tug the cursor',butterfly:'Chase a butterfly'})
add('Play','cat',{laser:'Laser pointer',feather:'Feather wand',paper:'Crumpled paper',ball:'Bat a ball',
  moth:'Chase a moth',hunt:'Hunt a fly',jump:'High jump'})
add('Explore','dog',{patrol:'Patrol',track:'Follow a scent',herd:'Herd the cursor',dig:'Dig a hole',howl:'Howl',sneeze:'Sneeze'})
add('Explore','cat',{birdwatch:'Watch birds',mirror:'Meet a reflection',scratchpost:'Scratching post',
  supervise:'Supervise',windowwalk:'Walk a window',ambush:'Ambush',box:'Cardboard box'})
add('Mischief','dog',{sock:'Steal a sock',stick:'Giant stick',destroy:'Shred a toy'})
add('Mischief','cat',{push:'Knock it off',catnip:'Catnip',bag:'Paper bag',faucet:'Running tap'})
add('Rest & care','all',{beg:'Ask for pets',shake:'Shake it off',eat:'Snack time',drink:'Water break',
  blanket:'Cozy blanket',potty:'Bathroom break',focus:'Focus companion',lookdown:'Look over the edge'})
add('Rest & care','dog',{toybed:'Toy to bed',chew:'Chew a bone',itch:'Scratch an itch'})
add('Rest & care','cat',{cuddle:'Snuggle up',sprawl:'Sprawl out'})
add('Surprises','all',{party:'Birthday balloon',surprise:'What was that?'})
add('Surprises','molly',{squirrel:'Spot a squirrel',quailFamily:'A family of quail'})
add('Play','all',{season:'Seasonal toy'})
const byId=Object.fromEntries(catalog.map(c=>[c.id,c]))
const lively=new Set(['zoom','tailspin','jump','obstacle','ambush','pool','frisbee','fetch','shake','herd','cursortug','surprise',
  'season','butterfly','squirrel','catch','windowwalk','destroy','laser','bag','box','party'])
const noProp=new Set(['zoom','tailspin','patrol','jump','herd','howl','sneeze','supervise','windowwalk','ambush','beg','shake','focus','lookdown','itch','cuddle','sprawl','surprise','potty'])
function choices(id,b=behavior(),bottomOnly=false){
  return catalog.filter(c=>{
    if(c.species!=='all'&&c.species!==id&&c.species!==(isCat(id)?'cat':'dog'))return false
    if(c.id==='potty')return b.bathroom!=='off'
    if(c.id==='zoom'&&b.zoomies==='off'||b.reduced&&lively.has(c.id))return false
    if(!b.toys&&!noProp.has(c.id)||bottomOnly&&c.id==='windowwalk')return false
    if(!b.mischief&&c.group==='Mischief'||!b.surprises&&c.group==='Surprises')return false
    return true
  })
}
// Pets choose these most often on their own, and their menus offer them first.
const favorites={
  stella:['patrol','herd','lookdown','cursortug','beg'],
  molly:['track','butterfly','frisbee','fetch','dig'],
  lady:['beg','blanket','itch','focus','shake'],
  dutch:['sock','fetch','toybed','tug','shake'],
  ziggy:['stick','zoom','beg','catch','blanket'],
  clementine:['push','ambush','paper','tailspin','laser'],
  clio:['hunt','birdwatch','moth','bag','box'],
  blueboy:['box','supervise','ball','sprawl','drink']
}
const signature={
  stella:{id:'stare',title:'The stare'},molly:{id:'point',title:'Find a bird'},
  lady:{id:'belly',title:'Belly rub'},dutch:{id:'grin',title:'Big grin'},
  ziggy:{id:'tilt',title:'Head tilt'},
  clementine:{id:'pounce',title:'Pounce on yarn'},clio:{id:'loaf',title:'Loaf and watch'},
  blueboy:{id:'lounge',title:'Lounge'}
}
// Three choices keep the menu short. Later favorites fill in for any
// that the current settings rule out.
function quickChoices(id,b,bottomOnly){
  const allowed=choices(id,b,bottomOnly)
  return [signature[id],...favorites[id].map(key=>allowed.find(c=>c.id===key)).filter(Boolean)].slice(0,3)
}
// Surprises skip the choices already in the menu, the previous surprise
// and bathroom breaks, which should only happen on purpose or on schedule.
function surprise(id,b,bottomOnly,last,random=Math.random){
  const skip=['potty',last,...quickChoices(id,b,bottomOnly).map(c=>c.id)]
  const pool=choices(id,b,bottomOnly).filter(c=>!skip.includes(c.id))
  return pool[Math.floor(random()*pool.length)]?.id
}
module.exports={settings,behavior,overrides,forPet,catalog,byId,choices,lively,favorites,quickChoices,surprise}
