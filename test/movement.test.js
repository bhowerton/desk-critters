import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import placement from '../desktop/placement.cjs'
import events from '../desktop/events.cjs'
import { Companion } from '../src/live.js'

const main={id:1,x:0,y:34,width:1600,height:956}
const left={id:2,x:-1280,y:-190,width:1280,height:730}
const upper={id:3,x:140,y:-900,width:1260,height:870}

test('only a new profile needs setup, and Stella preferences migrate once',t=>{
  const dir=mkdtempSync(join(tmpdir(),'desk-critters-test-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const legacy=join(dir,'stella.json'),file=join(dir,'Desk Critters','preferences.json')
  assert.equal(events.loadPreferences(file,legacy),null)
  assert.equal(events.preferences().size,1.08)
  const original=JSON.stringify({dogs:'molly',size:99,quiet:true,downloads:true,other:'do not import'})
  writeFileSync(legacy,original)
  const expected=events.preferences({dogs:'molly',quiet:true})
  assert.deepEqual(events.loadPreferences(file,legacy),expected)
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),expected)
  assert.equal(readFileSync(legacy,'utf8'),original)
  writeFileSync(file,JSON.stringify({dogs:'both',size:1.5,bottomOnly:false}))
  const both=events.loadPreferences(file,legacy)
  assert.deepEqual(both.dogs,['stella','molly'])
  assert.equal(both.size,1.5)
  assert.equal(both.bottomOnly,false)
  writeFileSync(file,JSON.stringify({dogs:[],size:2.05}))
  const empty=events.loadPreferences(file,legacy)
  assert.deepEqual(empty.dogs,[])
  assert.equal(empty.size,2.05)
})

test('old pet choices and explicit selections survive reloading, including no pets',()=>{
  assert.deepEqual(events.preferences({dogs:'all'}).dogs,['stella','clementine','lady','blueboy','dutch','clio','molly','ziggy'])
  assert.deepEqual(events.preferences({dogs:'dogs'}).dogs,['stella','lady','dutch','molly','ziggy'])
  assert.deepEqual(events.preferences({dogs:'molly-clementine'}).dogs,['clementine','molly'])
  const ladySpot={display:left.id,x:.62,lift:.3}
  const clioSpot={display:left.id,x:.35,lift:.18}
  const blueboySpot={display:left.id,x:.84,lift:.24}
  const mixed=events.preferences({dogs:['clio','lady','blueboy','clementine','lady'],ladySpot,clioSpot,blueboySpot})
  assert.deepEqual(mixed.dogs,['clementine','lady','blueboy','clio'])
  assert.deepEqual(events.preferences({...mixed,dogs:[]}),{...mixed,dogs:[],ladySpot,clioSpot,blueboySpot})
})

test('a drop on a negative-origin display keeps its grab point and restores safely',()=>{
  const grip={x:14,y:-66},cursor={x:-510,y:54}
  const roaming=events.preferences({bottomOnly:false})
  const spot=placement.dragSpot(left,cursor,grip,roaming)
  assert.equal(left.x+spot.x+grip.x,cursor.x)
  assert.equal(left.y+left.height-spot.lift+grip.y,cursor.y)
  const second={display:main.id,x:.4,lift:.21}
  const saved=events.preferences({spot:placement.saveSpot(left,spot),mollySpot:second,dogs:'molly',travel:false})
  assert.deepEqual(saved.dogs,['molly'])
  assert.deepEqual(saved.mollySpot,second)
  assert.equal(saved.travel,false)
  assert.equal(saved.spot.display,left.id)
  assert.equal(placement.restoreSpot(main,saved.spot,saved).lift,0)
  assert.deepEqual(placement.restoreSpot(left,saved.spot,roaming),spot)
})

test('moving Stella cancels her route and gives her time to settle before roaming',()=>{
  const dog=new Companion('stella',24)
  dog.roamDepth=420
  dog.call(410)
  for(let n=0;n<75;n++)dog.update(1/30,1100)
  assert.ok(dog.motion)
  dog.relocate(-180,-125,true)
  dog.update(1/30,1100)
  dog.relocate(-250,-155)
  for(let n=0;n<30*15;n++)dog.update(1/30,1100)
  assert.equal(dog.root.origin.x,-250)
  assert.equal(dog.root.origin.z,-155)
  assert.equal(dog.motion,null)
  let returned=false,explored=false
  for(let n=0;n<30*95;n++){
    if(n%120===0)dog.watch(120,90)
    dog.update(1/30,1100)
    if(dog.root.origin.z===0)returned=true
    if(returned&&dog.root.origin.z<-10)explored=true
  }
  assert.ok(explored)
})

test('one continuous walk can cross a side or stacked seam and arrive fully on screen',()=>{
  for(const [from,to,bottom] of [[main,left,true],[left,main,false],[main,upper,false],[upper,main,false],[main,upper,true]]){
    const dog=new Companion()
    dog.nextWalk=0
    let screen=from,handoffs=0
    dog.nextTrip=()=>({
      ...placement.crossing(from,to,1.5,bottom,dog.root.origin),
      arrive(){screen=to;handoffs++}
    })
    for(let n=0;n<30*30;n++){
      const last=screen
      const before=dog.root.origin.clone()
      const {root}=dog.update(1/30,screen.width/1.5)
      if(last===screen)assert.ok(before.distanceTo(root.origin)<7)
      if(bottom)assert.equal(Math.abs(root.origin.z),0)
      if(handoffs&&!dog.motion)break
    }
    assert.equal(handoffs,1)
    assert.equal(dog.motion,null)
    assert.ok(Math.abs(dog.root.origin.x)*1.5<to.width/2-75)
    assert.ok(dog.root.origin.z<=0&&dog.root.origin.z*1.5>120-to.height)
  }
})
