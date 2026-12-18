import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import feed from '../desktop/update-feed.cjs'
import updates from '../desktop/updates.cjs'
import events from '../desktop/events.cjs'
import { signAsset, merge } from '../tools/release.js'
import { releaseInfo, prepare } from '../tools/version.js'

const day = 86400000
const release = {version:'0.10.0', pub_date:'2026-07-22T10:30:00.000Z', notes:'A quieter nap.'}

async function scratch(t) {
  const dir = await mkdtemp(join(tmpdir(), 'desk-critters-updates-'))
  t.after(() => rm(dir, {recursive:true, force:true}))
  return dir
}

test('a release promotes notes and both versions, rejects mismatched tags and prevents rollback', async t => {
  const dir = await scratch(t)
  await mkdir(join(dir, 'desktop'))
  for (const path of ['package.json','desktop/package.json'])
    await writeFile(join(dir,path), '{"version":"0.9.9"}')
  const notes = join(dir,'CHANGELOG.md')
  await writeFile(notes, '# Changes\n\n## Unreleased\n\nA quieter nap.\n\n## 0.9.9\n\nOlder notes.\n')
  assert.throws(() => prepare('0.9.8', dir))
  assert.throws(() => prepare('0.10.0-beta.1', dir))
  prepare('0.10.0', dir)
  assert.deepEqual(releaseInfo('v0.10.0', dir), {version:'0.10.0', notes:'A quieter nap.'})
  assert.throws(() => releaseInfo('v0.10.1', dir))
  await writeFile(join(dir,'desktop/package.json'), '{"version":"0.9.9"}')
  assert.throws(() => releaseInfo(null, dir))
})

test('release jobs and client agree on the signed assets and reject tampering and external redirects', async t => {
  const dir = await scratch(t)
  const {publicKey,privateKey} = generateKeyPairSync('ed25519')
  const {mac,windows} = feed.targets
  for (const [name,target] of Object.entries(feed.targets)) {
    await writeFile(join(dir,target.file), name)
    await signAsset(dir,name,release,privateKey,publicKey)
  }
  await merge(dir,release,publicKey)
  const manifest = JSON.parse(await readFile(join(dir,'latest.json')))
  const update = feed.verifiedUpdate(manifest, mac, publicKey)
  assert.equal(feed.verifiedUpdate(manifest, windows, publicKey).size, 7)
  assert.throws(() => feed.verifiedUpdate(manifest, mac), feed.UpdateError)
  assert.throws(() => feed.verifiedUpdate({...manifest, notes:'Replaced'},mac,publicKey), feed.UpdateError)
  await writeFile(join(dir,mac.file), 'bad')
  await assert.rejects(merge(dir,release,publicKey), /changed/)
  const signal = new AbortController().signal
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('bad'))
  const download = async () => feed.download(update,mac,await scratch(t),()=>{},signal)
  await assert.rejects(download(), feed.UpdateError)
  fetch.mock.mockImplementation(async () => Response.redirect('https://untrusted.example/a.zip'))
  await assert.rejects(download(), feed.UpdateError)
  fetch.mock.mockImplementation(async () => new Response('mac'))
  assert.equal(await readFile(await download(),'utf8'), 'mac')
  fetch.mock.mockImplementation(async () => new Response(null,{status:404}))
  assert.equal(await feed.latest(mac,signal), null)
})

test('checks respect opt-out, retry quietly offline, and never replace a local build or a withdrawn release', async t => {
  const profile = await scratch(t)
  let mode = 'off', calls = 0, time = Date.now()
  const opts = {version:'0.9.9', release:true, profile, mode:()=>mode, idle:()=>true,
    notify:()=>{}, now:()=>time, source:{latest:async()=>{ calls++; throw Error('offline') }}}
  const u = updates.createUpdates(opts)
  await u.tick()
  assert.equal(calls, 0)
  await u.check()
  assert.ok(u.status.error)
  mode = events.preferences({updates:'invalid'}).updates
  assert.equal(mode, 'notify')
  time += 3600000
  const normal = updates.createUpdates(opts)
  await normal.tick()
  await normal.tick()
  assert.equal(calls, 2)
  assert.equal(normal.status.error, '')
  opts.source.latest = async () => { calls++; return release }
  time += 3600000
  await Promise.all([normal.tick(),normal.check()])
  assert.equal(normal.status.available,'0.10.0')
  time += day - 1
  await normal.tick()
  assert.equal(calls,3)
  const local = updates.createUpdates({...opts,release:false})
  await local.tick()
  await local.check()
  await local.install()
  assert.equal(calls,4)
  opts.source.latest = async () => null
  await normal.install()
  assert.equal(normal.status.available,'')
  assert.equal(normal.status.phase,'idle')
})

test('automatic restart requires two public days and an uninterrupted idle window, then confirms the running version', async t => {
  const profile = await scratch(t)
  const published = Date.parse(release.pub_date) + 5 * day
  let time = published, downloads = 0, installs = 0
  const opts = {version:'0.9.9',release:true,profile,mode:()=>'install',now:()=>time,idle:()=>true,
    notify:()=>{}, platform:'darwin',
    source:{latest:async()=>release,publishedAt:async()=>published,
      download:async()=>{ if (++downloads===1) u.active(); return 'verified.zip' }},
    installer:{checkLocation:async()=>{},prepare:async()=>()=>{installs++}}}
  const u = updates.createUpdates(opts)
  await u.tick()
  time += 2*day-1
  await u.tick()
  assert.equal(downloads,0)
  time++
  await u.tick()
  assert.equal(downloads,1)
  assert.equal(installs,0)
  time += 600000
  await u.tick()
  assert.equal(installs,1)
  const relaunched = updates.createUpdates({...opts,version:'0.10.0'})
  assert.equal(relaunched.status.updated,'0.10.0')
  assert.equal(relaunched.status.notes,release.notes)
  time += day
  await relaunched.tick()
  assert.equal(relaunched.status.updated,'')
  assert.equal(relaunched.status.available,'')
})
