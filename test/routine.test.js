import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, copyFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import events from '../desktop/events.cjs'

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

test('download notices ignore unfinished files and expose no file details',{timeout:8500},async t=>{
  const path=await mkdtemp(join(tmpdir(),'stella-download-'))
  const notices=[]
  let resolve,reject
  const ready=new Promise((yes,no)=>{resolve=yes;reject=no})
  const close=events.watchDownloads(path,(...args)=>{notices.push(args);resolve()},()=>reject(Error('Watcher failed')))
  t.after(async()=>{close();await rm(path,{recursive:true,force:true})})
  const part=join(path,'example.crdownload')
  await copyFile(new URL('../desktop/tray.png',import.meta.url),part)
  await new Promise(done=>setTimeout(done,1950))
  assert.deepEqual(notices,[])
  await rename(part,join(path,'example.png'))
  await ready
  assert.deepEqual(notices,[[]])
})
