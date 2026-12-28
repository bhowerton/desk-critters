import test from 'node:test'
import assert from 'node:assert/strict'
import roomModule from '../desktop/room.cjs'
import events from '../desktop/events.cjs'
import roster from '../desktop/roster.cjs'
import { Companion } from '../src/live.js'
import { Cat } from '../src/cat/live.js'

const {makeWay,Room}=roomModule
const size=1.08
const area={id:1,x:0,y:34,width:1512,height:860}
const views=places=>Object.fromEntries(Object.entries(places).map(([id,x])=>[id,{x,depth:0,display:1}]))
const make=id=>roster.isCat(id)?new Cat(id,38):new Companion(id,38)

test('pets step beside a window, or to the outer fifth when it fills the screen',()=>{
  const pets=views({stella:-60,clio:90})
  const full=makeWay(pets,area,area,size)
  assert.ok(full.stella<-400&&full.clio>400)
  // Not all the way to the edge, and anyone already clear stays put.
  assert.ok(full.stella>-area.width/2/size+88)
  assert.equal(makeWay(views({stella:-520}),area,area,size).stella,-520)
  const rect={x:400,y:200,width:700,height:694}
  const beside=makeWay(pets,area,rect,size)
  assert.ok((beside.stella+60)*size+756<=rect.x+.01)
  assert.ok((beside.clio-60)*size+756>=rect.x+rect.width-.01)
})

test('a window that ends above the pets, or on another display, moves nobody',()=>{
  const pets=views({stella:0})
  assert.deepEqual(makeWay(pets,area,{x:0,y:34,width:1512,height:600},size),{})
  assert.deepEqual(makeWay(pets,{...area,id:2,x:1512},area,size),{})
  assert.deepEqual(makeWay(pets,area,{x:0,y:0,width:0,height:0},size),{})
  // A pet that roamed up the screen is in front of the same window.
  pets.stella.depth=-300
  assert.ok(makeWay(pets,area,{x:0,y:34,width:1512,height:600},size).stella<-400)
})

test('the whole family keeps its order and its distance at every size',()=>{
  for(const scale of [1.08,1.5,2.05])for(const width of [900,1512,2560])for(const shift of [-1,0,1]){
    const here={...area,width}
    const gap=width/scale/9
    const pets=views(Object.fromEntries(roster.ids.map((id,i)=>[id,(i-3.5)*gap*.6+shift*gap*1.5])))
    const marks=makeWay(pets,here,here,scale)
    const spots=roster.ids.map(id=>marks[id])
    const fair=Math.min(115,2*(width/scale/2-110)/7)
    for(let i=0;i<8;i++){
      assert.ok(Math.abs(spots[i])<=width/scale/2-88)
      if(i)assert.ok(spots[i]-spots[i-1]>=fair-.01,`${scale} ${width} ${shift} ${spots.map(Math.round)}`)
    }
  }
})

test('three quick presses start it, ten quiet seconds end it',()=>{
  const sent=[]
  const room=new Room((id,x)=>sent.push([id,x]))
  const pets=views({stella:0})
  const tick=t=>room.update(t,pets,[area],size)
  room.typed(1,area,0);room.typed(1,area,5);room.typed(1,area,9)
  assert.equal(room.active,false)
  room.typed(2,area,10)
  tick(10)
  assert.ok(sent.at(-1)[1]<-400)
  // Positions reported on the way don't change the plan.
  pets.stella.x=-200
  const target=sent.at(-1)[1]
  room.typed(1,area,18)
  tick(27.9)
  assert.equal(sent.at(-1)[1],target)
  tick(28)
  assert.deepEqual(sent.at(-1),['stella',null])
  assert.equal(room.active,false)
  // A pet someone has picked up is left alone until the next time.
  room.typed(3,area,40);tick(40)
  room.spare('stella')
  assert.deepEqual(sent.at(-1),['stella',null])
  const count=sent.length
  room.typed(1,area,41);tick(41)
  assert.equal(sent.length,count)
  tick(60)
  room.typed(3,area,61);tick(61)
  assert.notEqual(sent.at(-1)[1],null)
  assert.equal(events.preferences().makeRoom,true)
  assert.equal(events.preferences({makeRoom:false}).makeRoom,false)
})

test('every pet walks aside, sits, stays while the typing lasts and comes back',()=>{
  for(const id of roster.ids){
    const pet=make(id)
    const run=(seconds,each)=>{
      for(let n=0;n<seconds*30;n++){
        if(n%150===0)pet.present(0)
        const before=pet.lastFrame?.root.origin.x
        const {root}=pet.update(1/30,1400)
        if(before!=null)assert.ok(Math.abs(root.origin.x-before)<14,id+' jumped')
        each?.()
      }
    }
    run(1)
    const home=pet.root.origin.x
    pet.makeRoom(-430)
    run(14)
    assert.ok(Math.abs(pet.root.origin.x+430)<15,id+' '+pet.root.origin.x)
    run(90,()=>{
      pet.makeRoom(-430)
      assert.ok(Math.abs(pet.root.origin.x+430)<15&&!pet.motion&&!pet.scene&&!pet.free)
    })
    assert.equal(pet.seat,1,id+' should sit')
    pet.makeRoom(null)
    run(4)
    // Typing again before getting home doesn't forget where home was.
    pet.makeRoom(-430)
    run(12)
    pet.makeRoom(null)
    let near=Infinity
    run(16,()=>{near=Math.min(near,Math.abs(pet.root.origin.x-home))})
    assert.ok(near<15,id+' came within '+near)
  }
})

test('a nap, an activity or a shared game gives way to typing',()=>{
  for(const id of roster.ids)for(const action of ['nap','zoom','blanket','walk']){
    const pet=make(id)
    pet.update(1/30,1400)
    if(action==='walk')pet.call(300)
    else pet.act(action)
    for(let n=0;n<(action==='walk'?40:330);n++)pet.update(1/30,1400)
    pet.makeRoom(420)
    for(let n=0;n<30*22;n++){pet.present(0);pet.update(1/30,1400)}
    assert.ok(Math.abs(pet.root.origin.x-420)<15,`${id} ${action} ${pet.root.origin.x}`)
    assert.ok(!pet.sleep)
  }
  const pet=make('stella')
  pet.update(1/30,1400)
  pet.meet({x:-90,yaw:0,token:4,run:0})
  for(let n=0;n<20;n++)pet.update(1/30,1400)
  pet.makeRoom(420)
  pet.update(1/30,1400)
  assert.equal(pet.report(1,1400).interrupted,4)
  // Moving someone aside isn't attention from their person.
  assert.ok(pet.sinceTouch>=0&&pet.report(1,1400).free===false)
  pet.relocate(0,0)
  assert.equal(pet.room,null)
})
