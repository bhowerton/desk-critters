import test from 'node:test'
import assert from 'node:assert/strict'
import { catZoom } from '../src/cat/style.js'
import { catScale } from '../src/cat/pose.js'
import { atWorld } from '../src/gait.js'

test('a cat sprint stays in its lane, plants its paws and returns to the same spot',()=>{
  for(const [id,run,side] of [['clio',0,1],['clementine',390,-1],['blueboy',190,1]]){
    const scale=catScale(id)
    let previous,away=0
    for(let i=0;i<=660;i++){
      const {root,pose}=catZoom(i/100,id,run,side)
      const x=root.origin.x*side
      assert.ok(x>=0&&x<=run)
      away=Math.max(x,away)
      if(i===660)assert.equal(root.origin.length(),0)
      const feet=pose.legs.map(g=>atWorld(root,g.foot.clone().multiplyScalar(scale)))
      for(const [index,foot] of feet.entries()){
        const last=previous?.[index]
        if(last&&Math.max(last.y,foot.y)<=1.491*scale)
          assert.ok(last.distanceTo(foot)<.03,id+' sliding on step '+i+' paw '+index)
      }
      previous=feet
    }
    assert.equal(away,run)
  }
})
