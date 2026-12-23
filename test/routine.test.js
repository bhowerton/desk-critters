import test from 'node:test'
import assert from 'node:assert/strict'
import events from '../desktop/events.cjs'
import behavior from '../desktop/behavior.cjs'
import { Companion } from '../src/live.js'
import { Cat } from '../src/cat/live.js'

test('behavior overrides inherit household defaults and reject unknown or unsafe saved choices',()=>{
  const saved=events.preferences({behavior:{bathroom:true,delay:0,sound:'yes',activity:'high'},
    individual:{clio:{bathroom:'rare',zoomies:'off',cleanup:'never'},unknown:{sound:true}}})
  const clio=behavior.forPet(saved,'clio')
  assert.equal(clio.activity,'high')
  assert.equal(clio.cleanup,'auto')
  assert.equal(clio.delay,15)
  assert.equal(clio.sound,false)
  assert.equal(saved.individual.unknown,undefined)
  assert.equal(behavior.forPet(saved,'dutch').bathroom,'off')
  assert.ok(behavior.choices('clio',clio).some(c=>c.id==='potty'))
  assert.ok(!behavior.choices('clio',clio).some(c=>c.id==='zoom'))
})

test('quiet mode cancels spontaneous activities and leaves manual play interruptible',()=>{
  for(const p of [new Companion('lady',38),new Cat('clio',38)]){
    p.act('potty')
    assert.equal(p.wish,null)
    p.wish={action:'zoom',spontaneous:true}
    p.quiet=true
    p.configure(p.behavior)
    assert.equal(p.wish,null)
    p.act('zoom')
    for(let n=0;n<180&&!p.scene;n++)p.update(1/30,800)
    assert.equal(p.scene.id,'zoom')
    for(let n=0;n<45;n++)p.update(1/30,800)
    p.pet()
    assert.equal(p.scene,null)
    assert.ok(Number.isFinite(p.update(1/30,800).pose.headPitch))
  }
})

test('the 6 PM local leash reminder survives a relaunch without a repeat',()=>{
  const at=(day,hour,minute)=>new Date(2026,11,day,hour,minute)
  const p=events.preferences()
  assert.equal(events.walkDue(p,at(17,17,59)),undefined)
  assert.equal(events.walkDue({...p,quiet:true},at(17,18,0)),undefined)
  assert.equal(events.walkDue({...p,dogs:['clementine','clio','blueboy']},at(17,18,0)),undefined)
  assert.equal(events.walkDue({...p,dogs:[]},at(17,18,0)),undefined)
  assert.ok(events.walkDue({...p,dogs:['lady']},at(17,18,0)))
  const lastWalk=events.walkDue(p,at(17,18,0))
  assert.ok(lastWalk)
  const restored=events.preferences({...p,lastWalk})
  assert.equal(events.walkDue(restored,at(17,18,10)),undefined)
  assert.ok(events.walkDue(restored,at(18,18,0)))
  assert.equal(events.walkDue(restored,at(18,19,0)),undefined)
  const changed=events.preferences({...restored,walkHour:1085/60})
  assert.equal(events.walkDue(changed,at(18,18,4)),undefined)
  assert.ok(events.walkDue(changed,at(18,18,5)))
})
