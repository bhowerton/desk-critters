import test from 'node:test'
import assert from 'node:assert/strict'
import events from '../desktop/events.cjs'
import behavior from '../desktop/behavior.cjs'
import walk from '../desktop/walk.cjs'
import affection from '../desktop/affection.cjs'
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

test('each pet menu offers three favorites that respect the settings, plus a fresh surprise',()=>{
  const {favorites,quickChoices,surprise,choices}=behavior
  const normal=behavior.behavior()
  const calm=behavior.behavior({toys:false,mischief:false,reduced:true,bathroom:'normal'})
  for(const id of Object.keys(favorites)){
    for(const b of [normal,calm]){
      const quick=quickChoices(id,b,true).map(c=>c.id)
      const allowed=choices(id,b,true).map(c=>c.id)
      assert.ok(quick.length>=1&&quick.length<=3)
      assert.ok(quick.slice(1).every(key=>allowed.includes(key)))
      let last
      for(let n=0;n<40;n++){
        const next=surprise(id,b,true,last,()=>n/40)
        assert.ok(allowed.includes(next)&&!quick.includes(next))
        assert.notEqual(next,last)
        assert.notEqual(next,'potty')
        last=next
      }
    }
    assert.equal(quickChoices(id,normal,true).length,3)
  }
})

test('a favorite spot takes a few visits, can change, and survives reloading',()=>{
  const {remember,favorite}=affection
  let scores
  const visit=(zone,times)=>{for(let n=0;n<times;n++)scores=remember(scores,zone)}
  visit('left',2)
  assert.equal(favorite(scores),null)
  visit('left',1)
  assert.equal(favorite(scores),'left')
  assert.deepEqual(events.preferences({affection:{stella:scores}}).affection,{stella:scores})
  visit('left',60)
  assert.deepEqual(events.preferences({affection:{stella:scores}}).affection,{stella:scores})
  visit('chest',12)
  assert.equal(favorite(scores),'chest')
  // An even split isn't a favorite.
  let mixed
  for(let n=0;n<20;n++)mixed=remember(mixed,n%2?'left':'right')
  assert.equal(favorite(mixed),null)
  const odd=events.preferences({affection:{stella:{left:'9',tail:4,head:-1},ghost:{left:3}}})
  assert.deepEqual(odd.affection,{})
})

test('pets offer a favorite spot to a slow hand and let a quick pass go by',()=>{
  for(const make of [()=>new Companion('stella',38),()=>new Companion('dutch',38),()=>new Cat('clio',38)]){
    const settle=spot=>{
      const p=make()
      p.favoriteSpot=spot
      p.nextWalk=p.sitAt=p.nextTrick=p.nextPoint=p.routine.next=Infinity
      for(let n=0;n<60;n++)p.update(1/30,900)
      return p
    }
    // Bring the pointer in from the side at a steady speed.
    const approach=(p,speed)=>{
      let most=0,x=p.root.origin.x+190
      for(let n=0;n<75;n++){
        if(x>p.root.origin.x+20)p.watch(x-=speed/30,60)
        p.update(1/30,900)
        most=Math.max(most,p.offer)
      }
      return most
    }
    const plain=settle(null)
    assert.equal(approach(plain,110),0)
    const left=settle('left'),right=settle('right')
    assert.ok(approach(left,110)>.8)
    assert.ok(approach(right,110)>.8)
    assert.ok(left.lastFrame.pose.roll>right.lastFrame.pose.roll+12)
    assert.ok(approach(settle('left'),1400)<.05)
    // The lean gives way to a real scratch.
    left.stroke('left',.5)
    for(let n=0;n<45;n++)left.update(1/30,900)
    assert.ok(!left.offering&&left.offer<.05&&left.affection>.9)
  }
})

test('one long scratch counts as one visit and a tap does not count',()=>{
  const p=new Companion('stella',38),visits=[]
  p.onTouch=zone=>visits.push(zone)
  const scratch=(seconds,zone)=>{
    p.stroke(zone,.4)
    for(let n=0;n<seconds*30;n++)p.update(1/30,900)
    p.release()
  }
  scratch(.2,'left')
  assert.deepEqual(visits,[])
  scratch(2,'left')
  scratch(2,'left')
  assert.deepEqual(visits,['left'])
  for(let n=0;n<46*30;n++)p.update(1/30,900)
  scratch(1,'chest')
  assert.deepEqual(visits,['left','chest'])
})

test('typing keeps the pets awake and only a real break earns a welcome',()=>{
  for(const make of [()=>new Companion('stella',38),()=>new Cat('clio',38)]){
    // Report system idle time every five seconds, as the desktop does.
    const advance=(p,seconds,typing)=>{
      let dozed=false
      for(let n=0;n<seconds*20;n++){
        if(n%100===0)p.present(typing?1:n/20)
        p.update(.05,900)
        dozed||=p.sleep>0
      }
      return dozed
    }
    const busy=make()
    busy.watch(60,40)
    assert.equal(advance(busy,360,true),false)
    busy.watch(62,40)
    assert.ok(!busy.welcomeBack)

    const left=make()
    left.watch(60,40)
    assert.equal(advance(left,360,false),true)
    // Checking a message by keyboard first doesn't erase the absence.
    advance(left,20,true)
    left.watch(62,40)
    assert.equal(left.welcomeBack,true)
    // The break is spent once the pet has noticed it.
    left.present(0)
    assert.equal(left.absence,0)

    // A nap during a short break isn't a long absence after more typing.
    const short=make()
    short.watch(60,40)
    assert.equal(advance(short,120,false),true)
    advance(short,300,true)
    short.watch(62,40)
    assert.ok(!short.welcomeBack)
  }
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

test('a walk can wait ten minutes once, and the dog greets you only after you have been away',()=>{
  const at=(hour,minute)=>new Date(2026,11,17,hour,minute)
  const walks=new walk.Walks(),options=events.preferences()
  const first=walks.due(options,at(18,0))
  assert.equal(first.again,false)
  options.lastWalk=first.day
  walks.ask('stella',+at(18,0))
  walks.reply('later',+at(18,1))
  assert.ok(!walks.due(options,at(18,10)))
  assert.ok(!walks.due({...options,quiet:true},at(18,11)))
  assert.equal(walks.due(options,at(18,11)).again,true)
  walks.ask('stella',+at(18,11),true)
  assert.ok(!walks.due(options,at(18,30)))
  walks.reply('go',+at(18,12))
  assert.equal(walks.returned(3,+at(18,13)),null)
  assert.equal(walks.returned(250,+at(18,20)),null)
  assert.equal(walks.returned(2,+at(18,50)),'stella')
  assert.equal(walks.returned(2,+at(18,51)),null)

  // Ignoring the leash just lets the offer lapse.
  walks.ask('molly',+at(18,0))
  assert.equal(walks.expire(+at(18,29)),false)
  assert.equal(walks.expire(+at(18,30)),true)
  assert.ok(!walks.asked&&!walks.snoozed&&!walks.out)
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
  // A missed reminder waits a while, but not all evening.
  assert.ok(events.walkDue(restored,at(18,20,59)))
  assert.equal(events.walkDue(restored,at(18,21,0)),undefined)
  // Choosing 6 PM at 7 PM starts tomorrow. Choosing it at 6:05 still counts.
  assert.equal(events.walkDue(restored,at(18,19,1),at(18,19,0)),undefined)
  assert.ok(events.walkDue(restored,at(18,18,6),at(18,18,5)))
  const changed=events.preferences({...restored,walkHour:1085/60})
  assert.equal(events.walkDue(changed,at(18,18,4)),undefined)
  assert.ok(events.walkDue(changed,at(18,18,5)))
})
