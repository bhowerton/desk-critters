import test from 'node:test'
import assert from 'node:assert/strict'
import {installed,destination} from '../desktop/mac-install.cjs'

test('Mac updates and login require an actual Applications directory',()=>{
  const home='/Users/ben'
  for(const folder of ['/Applications',home+'/Applications/Utilities'])
    assert.ok(installed(folder+'/Desk Critters.app',home))
  for(const folder of ['/Applications Backup',home+'/Downloads','/Volumes/Desk Critters',
    home+'/Downloads/Applications','/private/var/folders/abc/AppTranslocation/xyz/d'])
    assert.ok(!installed(folder+'/Desk Critters.app',home))
})

test('a downloaded Mac copy opens the newest install and only replaces a verified older app',()=>{
  const shared={path:'shared',version:'0.9.0',writable:true,occupied:true}
  const personal={path:'personal',version:'0.12.0',writable:true,occupied:true}
  for(const version of ['0.11.0','0.12.0'])
    assert.deepEqual(destination(version,[shared,personal]),{...personal,action:'open'})
  assert.equal(destination('0.12.0',[shared]).action,'replace')
  const empty={path:'personal',writable:true,occupied:false}
  for(const unavailable of [{...shared,writable:false},{...shared,version:null}]){
    assert.deepEqual(destination('0.12.0',[unavailable,empty]),{...empty,action:'install'})
    assert.equal(destination('0.12.0',[unavailable]),undefined)
  }
})
