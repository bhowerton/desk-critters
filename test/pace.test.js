import test from 'node:test'
import assert from 'node:assert/strict'
import { Companion } from '../src/live.js'
import { Cat } from '../src/cat/live.js'
import { makeDog } from '../src/body.js'
import { makeCat } from '../src/cat/model.js'
import { angles } from '../src/math.js'
import { Pace,full,gentle,visible } from '../src/pace.js'
import roster from '../desktop/roster.cjs'

const setup=id=>{
  const cat=roster.isCat(id)
  const model=cat?makeCat(.02,id):makeDog(id,.02)
  return {live:cat?new Cat(id,7):new Companion(id,7),model,pace:new Pace(model)}
}
const pose=({live,model,pace},dt)=>{
  const state=live.update(dt,1500,live.time+dt)
  model.group.position.copy(state.root.origin)
  model.group.quaternion.copy(angles(state.root.yaw))
  model.pose(state.pose)
  pace.measure(state.pose,1.08,dt)
  return state
}

for(const id of roster.ids)test(id+' draws rarely at rest and asleep',()=>{
  const pet=setup(id),{live,pace}=pet
  const spent={rest:{time:0,draws:0},asleep:{time:0,draws:0}}
  let step=full
  while(live.time<420){
    if(live.time<240)live.present(0)
    pose(pet,step)
    const busy=!!(live.motion||live.wish||live.scene&&!live.sleep)
    const draw=busy||pace.stale
    if(draw)pace.drawn()
    const state=busy?null:live.sleep>7.55?spent.asleep:live.sleep?null:spent.rest
    if(state){
      state.time+=step
      state.draws+=draw
    }
    step=pace.step({busy})
  }
  assert.ok(spent.rest.time>10&&spent.asleep.time>10)
  assert.ok(spent.rest.draws/spent.rest.time<20,'rest '+spent.rest.draws/spent.rest.time)
  assert.ok(spent.asleep.draws/spent.asleep.time<9,'asleep '+spent.asleep.draws/spent.asleep.time)
})

test('Any visible change is drawn, and nothing else',()=>{
  const {model,pace,live}=setup('stella')
  const {pose:p}=live.update(1/30,1500)
  const measure=()=>{model.pose(p);pace.measure(p,1,1/30)}
  measure()
  assert.ok(pace.stale)
  pace.drawn()
  measure()
  assert.equal(pace.moved,0)
  assert.ok(!pace.stale)
  // Small movements add up until they can be seen.
  model.group.position.x+=visible*.6
  measure()
  assert.ok(!pace.stale)
  model.group.position.x+=visible*.6
  measure()
  assert.ok(pace.stale)
  pace.drawn()
  p.blink=1
  measure()
  assert.ok(pace.stale)
  pace.drawn()
  p.headYaw+=12
  measure()
  assert.ok(pace.stale)
})

test('Fast play stays smooth, and battery power halves it',()=>{
  const {pace}=setup('clio')
  pace.speed=0
  assert.equal(pace.step({busy:true,brisk:true}),full)
  assert.equal(pace.step({busy:true}),gentle)
  assert.equal(pace.step({busy:true,brisk:true,saving:true}),gentle)
  assert.equal(pace.step({busy:true,held:true,saving:true}),full)
  assert.ok(pace.step()>=1/10)
  pace.speed=1e4
  assert.ok(pace.step()<1/20&&pace.step()>gentle)
  assert.equal(pace.step({scene:true}),full)
})
