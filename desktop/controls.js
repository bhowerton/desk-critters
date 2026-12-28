const $=id=>document.getElementById(id)
const all=selector=>document.querySelectorAll(selector)
const {controls}=window

function show(page){
  if(page!=='settings')$('habits').open=false
  if(page!=='activities')$('collection').open=false
  document.querySelector('header').hidden=page==='welcome'
  for(const view of all('main'))view.hidden=view.id!==page
  for(const tab of all('nav button'))tab.setAttribute('aria-pressed',tab.getAttribute('aria-controls')===page)
}
function fit(){
  if(document.querySelector('main:not([hidden])'))controls.fit(document.body.getBoundingClientRect().height)
}

for(const tab of all('nav button'))tab.onclick=()=>show(tab.getAttribute('aria-controls'))
for(const button of all('[data-action]'))button.onclick=()=>controls.perform(button.dataset.action)
$('choosePets').onclick=()=>show('settings')
$('showAll').onclick=$('restorePets').onclick=()=>controls.change('allPets',true)
$('hideAll').onclick=()=>controls.change('allPets',false)
document.addEventListener('keydown',e=>{if(e.key==='Escape')window.close()})

// Keep the draft in this window. Only the final choice should launch pets.
function welcome(names,options){
  const form=$('setup')
  if($('portraits').childElementCount)return
  for(const [id,name] of Object.entries(names)){
    const label=document.createElement('label')
    const portrait=new Image(224,216)
    Object.assign(portrait,{src:id+'.png',alt:''})
    const caption=document.createElement('span')
    const box=document.createElement('input')
    Object.assign(box,{type:'checkbox',name:'pet',value:id,checked:options.dogs.includes(id)})
    caption.append(box,name)
    label.append(portrait,caption)
    $('portraits').append(label)
  }
  // The welcome window closes before Settings can open. Share its size control.
  $('portraits').after($('sizeRow'))
  form.elements.size.value=String(options.size)
  const selected=()=>new FormData(form).getAll('pet')
  function updateButton(){
    const dogs=selected()
    $('start').textContent=dogs.length>1?'Show '+dogs.length+' critters':
      dogs.length?'Show '+names[dogs[0]]:'Start without pets'
  }
  form.onchange=event=>{
    event.stopPropagation()
    updateButton()
  }
  form.onsubmit=event=>{
    event.preventDefault()
    controls.change('setup',{dogs:selected(),size:Number(form.elements.size.value)})
  }
  updateButton()
  fit()
}

// Build these once so a state update keeps keyboard focus on the same pet.
function petButtons(names,catIds){
  for(const id of [...Object.keys(names).filter(id=>!catIds.includes(id)),...catIds]){
    const name=names[id]
    const toggle=document.createElement('button')
    toggle.dataset.pet=id
    toggle.textContent=name
    toggle.onclick=()=>controls.change('pet',id)
    $('roster').append(toggle)
    const label=document.createElement('label')
    const radio=document.createElement('input')
    Object.assign(radio,{type:'radio',name:'focus',value:id})
    label.append(radio,name)
    $('focus').append(label)
  }
}

function walkTime(){
  const time=$('time')
  if(!time.validity.valid)time.value='18:00'
  controls.change('walkHour',$('remind').checked?time.valueAsNumber/3600000:null)
}
document.addEventListener('change',({target:field})=>{
  if(field.closest('#habits'))return
  if(field.id==='remind'||field.id==='time')walkTime()
  else if(field.name==='focus')controls.change(field.name,field.value)
  else if(field.type==='radio')controls.change(field.name,JSON.parse(field.value))
  else if(field.type==='checkbox')controls.change(field.id,field.checked)
  else if(field.id==='display')controls.change('display',Number(field.value))
  else if(field.id==='updates')controls.change('updates',field.value)
})

let currentNotes=''
function expandNotes(open){
  $('expandNotes').setAttribute('aria-expanded',open)
  $('expandNotes').textContent=open?'Show less':'Show all'
  $('releaseNotes').scrollTop=0
}
$('expandNotes').onclick=()=>expandNotes($('expandNotes').getAttribute('aria-expanded')!=='true')

// Release text never becomes HTML. Preserve the expanded state and scroll
// position while progress changes and the panel receives new state.
function showNotes(notes){
  if(currentNotes===notes)return
  currentNotes=notes
  $('notes').hidden=!notes
  const items=notes.split('\n').filter(line=>line.trim())
  const bullets=items.length>0&&items.every(line=>line.startsWith('- '))
  $('expandNotes').hidden=!bullets||items.length<=2
  expandNotes(false)
  if(!bullets){
    $('releaseNotes').textContent=notes
    return
  }
  const list=document.createElement('ul')
  for(const line of items){
    const item=document.createElement('li')
    item.textContent=line.slice(2)
    list.append(item)
  }
  $('releaseNotes').replaceChildren(list)
}

function updatePanel(u,mode,installation){
  const {phase,version,release,checked,available,updated,error,notes}=u
  const busy=phase!=='idle'&&phase!=='ready'||!!installation?.busy
  const needsInstall=installation&&!installation.installed
  $('installation').hidden=$('loginRow').hidden=!installation
  if(installation){
    $('installStatus').textContent=needsInstall?'Running outside Applications':'Installed in Applications'
    $('installPath').textContent=installation.path
    $('moveApp').hidden=$('installHint').hidden=!needsInstall
    $('moveApp').disabled=busy
    $('moveApp').textContent=installation.busy?'Installing…':'Move to Applications'
    $('login').disabled=needsInstall
    $('login').checked=installation.login
    $('loginHint').textContent=needsInstall?'Install from the About tab first':
      installation.approval?'Allow Desk Critters in System Settings → General → Login Items.':''
    $('loginHint').hidden=!$('loginHint').textContent
  }
  const next={
    checking:'Checking for updates…',
    downloading:'Downloading v'+available+' · '+u.progress+'%',
    verifying:'Verifying the installer…',
    installing:'Restarting Desk Critters…',
    ready:'Ready to restart and update'
  }
  $('aboutTab').classList.toggle('notice',!!available)
  $('version').textContent='Version '+version+(release?'':' · Local build')
  $('updateStatus').textContent=next[phase]||error||(available?'Version '+available+' is available':
    updated?'Updated to version '+updated:u.noRelease?'No update published yet':
    checked?'You’re up to date':release?'Software updates':'Manual checks only')
  const last=checked?'Last checked '+new Date(checked).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):''
  $('checked').textContent=release?last||'Check GitHub for the latest release.':
    (last?last+'. ':'')+'Install a signed release to enable automatic updates.'
  $('progress').hidden=phase!=='downloading'
  $('progress').value=u.progress||0
  showNotes(notes)
  $('checkUpdate').disabled=busy
  $('checkUpdate').hidden=phase==='ready'
  $('checkUpdate').classList.toggle('primary',!busy&&!available)
  $('checkUpdate').textContent=checked?'Check again':'Check for updates'
  $('installUpdate').hidden=!available||!release||busy||!!needsInstall
  $('downloadUpdate').hidden=!available||release||busy
  $('installUpdate').classList.toggle('primary',!!available)
  $('installUpdate').textContent=phase==='ready'?'Restart now':'Install and restart'
  $('policy').hidden=!release
  $('updates').value=mode
  $('policyHint').textContent=needsInstall?'You can check for updates here. Move to Applications before installing one.':{
    notify:'Check at launch and daily. You choose when to install.',
    install:'After two days, install and restart once you’ve left the pets alone for ten minutes and closed this window.',
    off:'Only check when you ask. You can still install updates here.'
  }[mode]
}

const titles={activity:'Activity level',zoomies:'Zoomies',social:'Spontaneous social play',mischief:'Mischief',
  toys:'Toys and props',surprises:'Rare surprises',follow:'Follow cursor',sleep:'Sleep frequency',
  sound:'Sound effects',reduced:'Reduced motion',bathroom:'Bathroom breaks',cleanup:'Cleanup',
  delay:'Clean up after',visible:'Show poop',litter:'Cat litter box'}
const spots={left:'behind the left ear',right:'behind the right ear',head:'on the head',chest:'on the chest',back:'along the back'}
let lastCatalog,options
function showActivities(activities){
  const key=JSON.stringify(activities)
  if(key===lastCatalog)return
  lastCatalog=key
  $('catalog').replaceChildren()
  for(const group of new Set(activities.map(c=>c.group))){
    const heading=document.createElement('h2')
    heading.textContent=group
    const grid=document.createElement('div')
    grid.className='grid'
    for(const c of activities.filter(c=>c.group===group)){
      const button=document.createElement('button')
      button.textContent=c.title
      button.dataset.action=c.id
      button.onclick=()=>controls.perform(c.id)
      grid.append(button)
    }
    $('catalog').append(heading,grid)
  }
}
function behaviorForm(settings,names){
  for(const [id,name] of Object.entries(names))$('scope').add(new Option(name,id))
  for(const [field,values] of Object.entries(settings)){
    const row=document.createElement('label')
    row.className='row'
    const input=document.createElement(Array.isArray(values)?'select':'input')
    if(Array.isArray(values))for(const v of values){
      const label=typeof v==='number'?v+' seconds':v==='click'?'Click to clean':v==='auto'?'Automatic':v[0].toUpperCase()+v.slice(1)
      input.add(new Option(label,v))
    }
    else input.type='checkbox'
    input.dataset.field=field
    input.onchange=()=>controls.change('behavior',{id:$('scope').value,field,
      choice:input.type==='checkbox'?input.checked:field==='delay'?Number(input.value):input.value})
    row.append(titles[field],input)
    $('behavior').append(row)
  }
  $('scope').onchange=syncBehavior
  $('forget').onclick=()=>controls.change('forget',$('scope').value)
  $('inherit').onclick=()=>controls.change('behavior',{id:$('scope').value,field:'reset'})
}
function syncBehavior(){
  const id=$('scope').value
  const {affection,favorites,names}=options
  const known=Object.values(favorites).filter(Boolean).length
  $('affection').hidden=id?!affection[id]:!Object.keys(affection).length
  $('spot').textContent=id?
    favorites[id]?names[id]+' loves a scratch '+spots[favorites[id]]:names[id]+' is still choosing a favorite spot':
    known?known+(known===1?' pet has':' pets have')+' a favorite spot':'Your pets are still choosing favorite spots'
  const b={...options.behavior,...options.individual[id]}
  $('inherit').hidden=!options.individual[id]
  for(const input of all('[data-field]')){
    const field=input.dataset.field
    if(input.type==='checkbox')input.checked=b[field]
    else input.value=b[field]
    input.parentElement.hidden=field==='litter'&&id&&!options.cats.includes(id)||
      ['litter','visible','cleanup','delay'].includes(field)&&b.bathroom==='off'||
      field==='delay'&&b.cleanup==='click'||['cleanup','delay'].includes(field)&&!b.visible
    input.parentElement.classList.toggle('override',Object.hasOwn(options.individual[id]??{},field))
  }
}
controls.onState(({options:o,focus,favorites,names,catIds,displays,display,update,installation,settings,activities,mac},page)=>{
  if(page)show(page)
  if(!$('welcome').hidden)return welcome(names,o)
  options={...o,cats:catIds,favorites,names}
  if(!$('behavior').childElementCount)behaviorForm(settings,names)
  syncBehavior()
  showActivities(activities)
  $('collection').querySelector('small').hidden=o.dogs.length<2
  updatePanel(update,o.updates,installation)
  if(page&&o.passThrough)document.querySelector('#settings details').open=true
  const ids=o.dogs
  const multiple=ids.length>1
  const cat=catIds.includes(focus)
  const dogCount=ids.filter(id=>!catIds.includes(id)).length
  const name=names[focus]||''
  if(!$('roster').childElementCount)petButtons(names,catIds)
  for(const button of all('[data-pet]'))button.setAttribute('aria-pressed',ids.includes(button.dataset.pet))
  $('showAll').disabled=ids.length===$('roster').childElementCount
  $('hideAll').disabled=!ids.length
  $('empty').hidden=!!ids.length
  for(const radio of all('input[type=radio]'))radio.checked=String(radio.name==='focus'?focus:o[radio.name])===radio.value
  for(const radio of all('input[name=focus]'))radio.parentElement.hidden=!ids.includes(radio.value)
  $('pair').hidden=!multiple
  $('dogsTogether').hidden=dogCount<2||cat
  $('groupPoint').hidden=!ids.includes('molly')
  $('soloPoint').hidden=focus!=='molly'||dogCount>1
  for(const button of all('#activities [data-cat]'))button.hidden=!cat
  for(const button of all('[data-dog]'))button.hidden=cat
  document.querySelector('[data-action=stare]').hidden=focus!=='stella'
  document.querySelector('[data-action=belly]').hidden=focus!=='lady'
  document.querySelector('[data-action=grin]').hidden=focus!=='dutch'
  document.querySelector('[data-action=tilt]').hidden=focus!=='ziggy'
  document.querySelector('[data-action=loaf]').hidden=focus!=='clio'
  document.querySelector('[data-action=lounge]').hidden=focus!=='blueboy'
  document.querySelector('[data-action=stretch]').textContent=cat?'Big stretch':'Stretch and yawn'
  document.querySelector('[data-action=nap]').textContent=cat?'Curl up':'Take a nap'
  document.querySelector('[data-action=pet]').textContent='Pet '+name
  $('withDog').textContent='With '+name
  $('moveLabel').textContent=multiple?'Move '+name+' to display':'Move to display'
  $('walkRow').hidden=!dogCount
  for(const key of ['quiet','travel','passThrough','makeRoom'])$(key).checked=o[key]
  $('roomRow').hidden=!mac
  $('windows').checked=!o.bottomOnly&&o.windows
  $('windows').disabled=o.bottomOnly
  $('freeHint').hidden=!o.bottomOnly
  for(const button of all('[data-action=chin],[data-action=peek]'))button.hidden=cat||o.bottomOnly
  $('remind').checked=o.walkHour!==null
  $('time').disabled=o.walkHour===null
  if(o.walkHour!==null){
    const ms=Math.round(o.walkHour*60)*60000
    if($('time').valueAsNumber!==ms)$('time').valueAsNumber=ms
  }
  for(const row of all('.multi'))row.hidden=displays.length<2
  $('moveRow').hidden=displays.length<2||!ids.length
  $('display').replaceChildren(...displays.map(({id,label,primary},i)=>
    new Option((i+1)+'. '+label+(primary?' (Main)':''),id,false,id===display)))
  $('tip').textContent=!ids.length?'Choose a pet above to show on screen.':
    o.passThrough?'Turn off “Click through pets” to pet or move a companion.':
    'Drag to move '+(multiple?'a pet':name)+'. Shift-drag to pet '+(multiple?'them.':['blueboy','dutch','ziggy'].includes(focus)?'him.':'her.')
  if(page)fit()
})
new ResizeObserver(fit).observe(document.body)
