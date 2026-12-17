const $=id=>document.getElementById(id)
const all=selector=>document.querySelectorAll(selector)
const {controls}=window

function show(page){
  for(const view of all('main'))view.hidden=view.id!==page
  for(const tab of all('nav button'))tab.setAttribute('aria-pressed',tab.getAttribute('aria-controls')===page)
}
function fit(){
  if(document.querySelector('main:not([hidden])'))controls.fit(document.body.getBoundingClientRect().height)
}

for(const tab of all('nav button'))tab.onclick=()=>show(tab.getAttribute('aria-controls'))
for(const button of all('[data-action]'))button.onclick=()=>controls.perform(button.dataset.action)
document.addEventListener('keydown',e=>{if(e.key==='Escape')window.close()})

function walkTime(){
  const time=$('time')
  if(!time.validity.valid)time.value='18:00'
  controls.change('walkHour',$('remind').checked?time.valueAsNumber/3600000:null)
}
document.addEventListener('change',({target:field})=>{
  if(field.id==='remind'||field.id==='time')walkTime()
  else if(field.name==='dogs'||field.name==='focus')controls.change(field.name,field.value)
  else if(field.type==='radio')controls.change(field.name,JSON.parse(field.value))
  else if(field.type==='checkbox')controls.change(field.id,field.checked)
  else if(field.id==='display')controls.change('display',Number(field.value))
})

controls.onState(({options:o,focus,displays,display,downloadsUnavailable},page)=>{
  if(page)show(page)
  if(page&&o.passThrough)document.querySelector('details').open=true
  const both=o.dogs==='both'
  const name=focus==='molly'?'Molly':'Stella'
  for(const radio of all('input[type=radio]'))radio.checked=String(radio.name==='focus'?focus:o[radio.name])===radio.value
  $('pair').hidden=!both
  $('soloPoint').hidden=o.dogs!=='molly'
  document.querySelector('[data-action=stare]').hidden=o.dogs==='molly'
  document.querySelector('[data-action=pet]').textContent='Pet '+name
  $('withDog').textContent='With '+name
  $('moveLabel').textContent=both?'Move '+name+' to display':'Move to display'
  for(const key of ['quiet','travel','downloads','passThrough'])$(key).checked=o[key]
  $('windows').checked=!o.bottomOnly&&o.windows
  $('windows').disabled=o.bottomOnly
  $('freeHint').hidden=!o.bottomOnly
  for(const button of all('[data-action=chin],[data-action=peek]'))button.hidden=o.bottomOnly
  $('unavailable').hidden=!downloadsUnavailable
  $('remind').checked=o.walkHour!==null
  $('time').disabled=o.walkHour===null
  if(o.walkHour!==null){
    const ms=Math.round(o.walkHour*60)*60000
    if($('time').valueAsNumber!==ms)$('time').valueAsNumber=ms
  }
  for(const row of all('.multi'))row.hidden=displays.length<2
  $('display').replaceChildren(...displays.map(({id,label,primary},i)=>
    new Option((i+1)+'. '+label+(primary?' (Main)':''),id,false,id===display)))
  $('tip').textContent=o.passThrough?'Turn off “Click through pets” to pet or move a companion.':
    'Drag to move '+(both?'either pet':name)+'. Shift-drag to pet '+(both?'them.':'her.')
  if(page)fit()
})
new ResizeObserver(fit).observe(document.body)
