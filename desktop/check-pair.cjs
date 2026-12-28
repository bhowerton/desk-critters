const {app}=require('electron')
const {setTimeout:delay}=require('node:timers/promises')
const fs=require('node:fs')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const {loadPreferences}=require('./events.cjs')
const {ids}=require('./roster.cjs')

const wait=async condition=>{while(!condition())await delay(80)}
const click=(ui,selector)=>ui.executeJavaScript('document.querySelector('+JSON.stringify(selector)+').click()')

// A hidden window can lose its first compositor frame during a resize.
// Retry only that readback error, without restarting the app or skipping assertions.
async function captureFrame(ui){
  for(let attempt=0;;attempt++){
    try{return await ui.capturePage()}
    catch(error){
      if(error.message!=='UnknownVizError'||attempt>=3||ui.isDestroyed())throw error
      await delay(100*(attempt+1))
    }
  }
}

async function capture(ui,name){
  const image=await captureFrame(ui)
  assert.ok(!image.isEmpty(),'No frame for '+name)
  if(process.argv.includes('--review-frames')){
    fs.writeFileSync(join(process.cwd(),'review',name+'.png'),image.toPNG())
  }
  assert.ok(await ui.executeJavaScript('document.body.offsetHeight<=innerHeight+1'))
}

// Launch checks accept the defaults. Interaction checks pick just Stella.
async function checkWelcome(panel,launchCheck,file,pets){
  const ui=panel.webContents
  const count=await ui.executeJavaScript(`(async()=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    while(!document.querySelector('#portraits img'))await frame()
    const portraits=Array.from(document.querySelectorAll('#portraits img'))
    await Promise.all(portraits.map(img=>img.decode()))
    await frame()
    await frame()
    return portraits.length
  })()`)
  assert.equal(count,ids.length)
  await capture(ui,'desktop-welcome')
  if(!launchCheck){
    for(const id of ids)if(id!=='stella')await click(ui,'[name=pet][value='+id+']')
    await click(ui,'[name=size][value="1.5"]')
  }
  assert.equal(pets.size,0)
  assert.equal(fs.existsSync(file),false)
  await click(ui,'#start')
  await wait(()=>pets.size)
  const saved=loadPreferences(file)
  assert.deepEqual(saved.dogs,launchCheck?ids:['stella'])
  assert.deepEqual([...pets.keys()],saved.dogs)
  assert.equal(saved.size,launchCheck?1.08:1.5)
  assert.equal(saved.bottomOnly,true)
  console.log('First-run choices saved',saved.dogs,saved.size)
}

// Only exercise the packaged UI and each hidden window's own compositor.
async function checkPair({controls,pets,pair,options,changeSetting}){
  const open=async page=>{
    const panel=await controls.open(page)
    const ui=panel.webContents
    await captureFrame(ui)
    await delay(180)
    return ui
  }
  const toggle=id=>click(ui,'[data-pet='+id+']')
  let ui=await open('about')
  await capture(ui,'desktop-about')
  assert.ok((await ui.executeJavaScript('document.getElementById("version").textContent')).includes(app.getVersion()))
  ui=await open('settings')
  assert.ok(await ui.executeJavaScript('document.querySelector("[name=bottomOnly][value=true]").checked'))
  await toggle('molly')
  await toggle('stella')
  await wait(()=>pets.get('molly')?.visible&&!pets.get('stella').visible)
  const molly=pets.get('molly'),stella=pets.get('stella')
  assert.equal(stella.visible,false)
  await capture(ui,'settings-molly')
  ui=await open('activities')
  await capture(ui,'activities-molly')
  await click(ui,'#soloPoint')
  await delay(4900)
  const find=await molly.edgeBounds('desktop-point')
  assert.ok(find.right-find.left>114*options.size,'Molly and the quail should both be visible')
  ui=await open('settings')
  await click(ui,'#quiet')
  await toggle('stella')
  await wait(()=>pair.views.molly&&pair.views.stella)
  assert.ok(stella.visible&&molly.visible&&options.quiet)
  await capture(ui,'settings-both')
  ui=await open('activities')
  await click(ui,'[name=focus][value=molly]')
  await delay(190)
  await capture(ui,'activities-both')
  assert.equal(await ui.executeJavaScript('document.querySelector("[data-action=pet]").textContent'),'Pet Molly')
  await click(ui,'[data-action=play]')
  await wait(()=>pair.session?.started)
  await delay(2020)
  const a=await stella.edgeBounds('desktop-invitation-stella')
  const b=await molly.edgeBounds('desktop-invitation-molly')
  assert.ok(a.right<b.left||b.right<a.left,'Play bow overlaps the other dog')
  ui=await open('activities')
  await click(ui,'[data-action=pet]')
  await wait(()=>!pair.session)
  pair.next=0
  await wait(()=>pair.views.stella.free&&pair.views.molly.free)
  await delay(460)
  assert.ok(!pair.session,'Quiet mode started automatic play')
  changeSetting('quiet',false)
  await wait(()=>pair.session?.started)
  const token=pair.session.token
  await wait(()=>pair.views.stella.done===token&&pair.views.molly.done===token)
  assert.ok(!pair.session&&pair.next>Date.now()/1000+120)
  ui=await open('settings')
  await toggle('molly')
  await wait(()=>!molly.visible)
  assert.deepEqual(options.dogs,['stella'])
  await toggle('clementine')
  await toggle('stella')
  await wait(()=>pets.get('clementine')?.visible&&!stella.visible)
  const cat=pets.get('clementine')
  assert.ok(!stella.visible&&!molly.visible)
  await cat.checkFrame()
  await capture(ui,'settings-clementine')
  ui=await open('activities')
  await capture(ui,'activities-clementine')
  assert.equal(await ui.executeJavaScript('document.querySelector("[data-action=leash]").hidden'),true)
  await click(ui,'[data-action=pounce]')
  await delay(3750)
  await cat.edgeBounds('desktop-yarn')
  ui=await open('settings')
  await click(ui,'#showAll')
  await wait(()=>ids.every(id=>pets.get(id)?.visible&&pair.views[id]))
  const lady=pets.get('lady')
  await lady.checkFrame()
  const clio=pets.get('clio')
  await clio.checkFrame()
  const blueboy=pets.get('blueboy')
  await blueboy.checkFrame()
  const dutch=pets.get('dutch')
  await dutch.checkFrame()
  const ziggy=pets.get('ziggy')
  await ziggy.checkFrame()
  assert.equal(await ui.executeJavaScript('document.querySelectorAll("#roster [aria-pressed=true]").length'),ids.length)
  await capture(ui,'settings-all')
  ui=await open('activities')
  await capture(ui,'activities-all')
  assert.equal(await ui.executeJavaScript('document.querySelector("[data-action=pet]").textContent'),'Pet Clementine')
  await click(ui,'[name=focus][value=clio]')
  await delay(190)
  await capture(ui,'activities-clio')
  assert.ok(await ui.executeJavaScript('document.querySelector("[data-action=loaf]").checkVisibility()&&!document.querySelector("[data-action=play]").checkVisibility()'))
  await click(ui,'[data-action=loaf]')
  await delay(5550)
  await clio.edgeBounds('desktop-clio')
  ui=await open('activities')
  await click(ui,'[name=focus][value=blueboy]')
  await delay(190)
  await capture(ui,'activities-blueboy')
  assert.ok(await ui.executeJavaScript('document.querySelector("[data-action=lounge]").checkVisibility()&&!document.querySelector("[data-action=loaf]").checkVisibility()'))
  await click(ui,'[data-action=lounge]')
  await delay(5550)
  await blueboy.edgeBounds('desktop-blueboy')
  ui=await open('activities')
  await click(ui,'[name=focus][value=lady]')
  await delay(190)
  await capture(ui,'activities-lady')
  assert.ok(await ui.executeJavaScript('document.querySelector("[data-action=belly]").checkVisibility()'))
  await click(ui,'[data-action=belly]')
  await delay(6650)
  await lady.edgeBounds('desktop-belly')
  ui=await open('activities')
  await click(ui,'[name=focus][value=dutch]')
  await delay(190)
  await capture(ui,'activities-dutch')
  assert.ok(await ui.executeJavaScript('document.querySelector("[data-action=grin]").checkVisibility()&&!document.querySelector("[data-action=belly]").checkVisibility()'))
  await click(ui,'[data-action=grin]')
  await delay(5900)
  await dutch.edgeBounds('desktop-grin')
  ui=await open('activities')
  await click(ui,'[name=focus][value=ziggy]')
  await delay(190)
  await capture(ui,'activities-ziggy')
  assert.ok(await ui.executeJavaScript('document.querySelector("[data-action=tilt]").checkVisibility()&&!document.querySelector("[data-action=grin]").checkVisibility()'))
  await click(ui,'[data-action=tilt]')
  await delay(4900)
  await ziggy.edgeBounds('desktop-tilt')
  ui=await open('settings')
  changeSetting('quiet',true)
  await toggle('stella')
  await toggle('lady')
  await toggle('clio')
  await toggle('blueboy')
  await toggle('dutch')
  await toggle('ziggy')
  await wait(()=>!stella.visible&&!lady.visible&&!dutch.visible&&!ziggy.visible&&pair.views.molly&&pair.views.clementine)
  ui=await open('activities')
  await click(ui,'[name=focus][value=molly]')
  await delay(190)
  assert.ok(await ui.executeJavaScript('document.querySelector("#soloPoint").checkVisibility()&&!document.querySelector("[data-action=play]").checkVisibility()'))
  // Exercise the shared clock across two independent renderer processes.
  const area=cat.active
  cat.moveToDisplay(area,{x:area.width/2-46*options.size,remember:false})
  molly.moveToDisplay(area,{x:area.width/2+46*options.size,remember:false})
  await wait(()=>Math.abs(pair.views.molly.x-46)<1&&Math.abs(pair.views.clementine.x+46)<1)
  assert.ok(!pair.session)
  pair.random=()=>.1
  pair.swatAfter=0
  changeSetting('quiet',false)
  await wait(()=>pair.session?.swats&&pair.session.started)
  const encounter=pair.session.token
  await wait(()=>pair.views.molly.done===encounter&&pair.views.clementine.done===encounter)
  assert.ok(pair.views.molly.x>67,'Molly should move away from Clementine')
  ui=await open('settings')
  await click(ui,'#hideAll')
  await wait(()=>![...pets.values()].some(p=>p.visible))
  assert.deepEqual(options.dogs,[])
  ui=await open('activities')
  await capture(ui,'activities-empty')
  await click(ui,'#restorePets')
  await wait(()=>[...pets.values()].every(p=>p.visible))
  assert.equal(options.dogs.length,ids.length)
  console.log('Individual toggles, mixed pairs, all, none, recovery, pointing, paired play, interruption, quiet mode, pouncing, belly rubs and swats passed')
  app.exit(0)
}

async function checkBehavior(controls,pet,options,{walks,askWalk,hide,show,menu,breakAt,typed,room,views}){
  const ui=(await controls.open('settings')).webContents
  await click(ui,'#habits summary')
  async function pick(selector,value){
    await ui.executeJavaScript(`{
      const input=document.querySelector(${JSON.stringify(selector)})
      input.value=${JSON.stringify(value)}
      input.dispatchEvent(new Event('change',{bubbles:true}))
    }`)
  }
  await pick('#scope',pet.id)
  await pick('[data-field=bathroom]','rare')
  await wait(()=>options.individual[pet.id]?.bathroom==='rare')
  await pick('[data-field=cleanup]','click')
  await wait(()=>options.individual[pet.id].cleanup==='click')
  assert.equal(options.behavior.bathroom,'off')
  await ui.executeJavaScript('document.querySelector("[data-field=cleanup]").scrollIntoView({block:"center"})')
  await delay(240)
  await capture(ui,'behavior-pet')
  await controls.open('activities')
  await click(ui,'#collection summary')
  await delay(220)
  await capture(ui,'behavior-activities')
  await click(ui,'[data-action=potty]')
  const view=pet.win.webContents
  const hidden=()=>view.executeJavaScript('document.getElementById("cleanup").hidden')
  while(await hidden())await delay(120)
  await pet.edgeBounds('desktop-cleanup')
  await click(view,'#cleanup')
  assert.ok(await hidden())
  console.log('Per-pet behavior, opt-in bathroom activity and click cleanup passed')

  // A real Shift-stroke adds to what the pet has learned, and Settings can clear it.
  options.affection[pet.id]={left:5}
  const spot=await pet.edgeBounds('desktop-touch')
  const top=pet.win.getBounds().y-pet.active.y
  const x=Math.round((spot.left+spot.right)/2),y=Math.round(spot.top*.4+spot.bottom*.6-top)
  const stroke=(type,dx=0)=>view.sendInputEvent({type,x:x+dx,y,button:'left',clickCount:1,
    modifiers:type==='mouseMove'?['shift','leftButtonDown']:['shift']})
  stroke('mouseDown')
  for(let n=0;n<8;n++){
    await delay(130)
    stroke('mouseMove',n%2*4)
  }
  stroke('mouseUp')
  await wait(()=>options.affection[pet.id].left!==5)
  const panel=(await controls.open('settings')).webContents
  await click(panel,'#habits summary')
  await panel.executeJavaScript(`{
    const scope=document.getElementById('scope')
    scope.value=${JSON.stringify(pet.id)}
    scope.dispatchEvent(new Event('change'))
  }`)
  await delay(200)
  assert.ok((await panel.executeJavaScript('document.getElementById("spot").textContent')).endsWith('behind the left ear'))
  await panel.executeJavaScript('document.getElementById("affection").scrollIntoView()')
  await capture(panel,'behavior-affection')
  await click(panel,'#forget')
  await wait(()=>!options.affection[pet.id])
  controls.close()
  console.log('Learning a favorite spot and forgetting it passed')

  // Typing in a window that fills the display sends the pet out of the middle.
  pet.moveToDisplay(pet.active,{x:pet.active.width/2-30,remember:false})
  await wait(()=>Math.abs((views.get(pet.id)?.x??999)*options.size+30)<3)
  const full=pet.active
  typed(1,full)
  assert.ok(!room.active)
  typed(3,full)
  const aside=-full.width*.29
  await wait(()=>views.get(pet.id).x*options.size<aside)
  await delay(600)
  const waiting=await pet.edgeBounds('desktop-room')
  assert.ok(waiting.right<full.width*.4)
  room.release()
  await wait(()=>views.get(pet.id).x*options.size>-60)
  console.log('Making room while typing passed')

  // The timer moves only once a pet has agreed to go.
  const scheduled=breakAt()
  while(breakAt()===scheduled){
    view.send('move',300+Math.random()*9,40,true,pet.active.id)
    pet.command('break')
    await delay(400)
  }
  const labels=()=>menu().items.map(item=>item.label)
  const asking=()=>view.executeJavaScript('!document.getElementById("walk").hidden')
  askWalk(pet,false)
  while(!await asking())await delay(120)
  assert.ok(labels().some(text=>text.endsWith('10 more minutes')))
  await pet.edgeBounds('desktop-walk')
  await click(view,'[data-reply=later]')
  await wait(()=>walks.snoozed)
  assert.ok(!await asking()&&!labels().some(text=>text.startsWith('Walk with')))
  askWalk(pet,true)
  while(!await asking())await delay(120)
  assert.ok(await view.executeJavaScript('document.querySelector("[data-reply=later]").hidden'))
  await click(view,'[data-reply=go]')
  await wait(()=>walks.out?.id===pet.id)
  hide(60)
  assert.ok(!pet.visible&&labels().some(text=>text.startsWith('Back at')))
  show()
  assert.ok(pet.visible&&!labels().some(text=>text.startsWith('Back at')))
  console.log('Deferred bathroom breaks, walk replies and hiding for an hour passed')
  app.exit(0)
}

module.exports={captureFrame,checkWelcome,checkPair,checkBehavior}
