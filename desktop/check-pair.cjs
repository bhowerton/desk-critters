const {app}=require('electron')
const {setTimeout:delay}=require('node:timers/promises')
const fs=require('node:fs')
const {join}=require('node:path')
const assert=require('node:assert/strict')

// Only exercise the packaged UI and each hidden window's own compositor.
module.exports=async function checkPair({controls,pets,pair,options,changeSetting}){
  const wait=async condition=>{while(!condition())await delay(80)}
  const open=async page=>{
    const panel=await controls.open(page)
    const ui=panel.webContents
    await ui.capturePage()
    await delay(180)
    return ui
  }
  const capture=async (ui,name)=>{
    if(process.argv.includes('--review-frames')){
      const image=await ui.capturePage()
      fs.writeFileSync(join(process.cwd(),'review',name+'.png'),image.toPNG())
    }
    assert.ok(await ui.executeJavaScript('document.body.offsetHeight<=innerHeight+1'))
  }
  const click=(ui,selector)=>ui.executeJavaScript('document.querySelector('+JSON.stringify(selector)+').click()')
  let ui=await open('settings')
  await click(ui,'[name=bottomOnly][value=true]')
  await click(ui,'[name=dogs][value=molly]')
  await wait(()=>pets.get('molly')?.visible)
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
  await click(ui,'[name=dogs][value=both]')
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
  await click(ui,'[name=dogs][value=stella]')
  await wait(()=>!molly.visible)
  assert.ok(stella.visible&&options.dogs==='stella')
  console.log('Molly, Both, Stella, pointing, paired play, interruption and quiet mode passed')
  app.exit(0)
}
