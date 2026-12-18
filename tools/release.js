import { createHash, createPrivateKey, sign } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import feed from '../desktop/update-feed.cjs'
import { releaseInfo } from './version.js'

async function digest(path) {
  let size = 0
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) {
    size += chunk.length
    hash.update(chunk)
  }
  return {size, sha256: hash.digest('hex')}
}

export async function signAsset(dir, name, release, privateKey, verificationKey) {
  const target = feed.targets[name]
  if (!target) throw Error('Expected mac or windows')
  const asset = {
    url: feed.assetURL(release.version, target),
    ...await digest(join(dir, target.file))
  }
  asset.signature = sign(null, feed.signedData(release, target, asset), privateKey).toString('base64')
  const partial = {...release, platforms: {[target.platform]: asset}}
  // A wrong or accidentally rotated secret must fail before artifact upload.
  feed.verifiedUpdate(partial, target, verificationKey)
  await writeFile(join(dir, name + '.json'), JSON.stringify(partial, null, 2) + '\n')
}

export async function merge(dir, release, verificationKey) {
  const manifest = {...release, platforms: {}}
  for (const [name, target] of Object.entries(feed.targets)) {
    const partial = JSON.parse(await readFile(join(dir, name + '.json'), 'utf8'))
    manifest.platforms[target.platform] = partial.platforms[target.platform]
    const update = feed.verifiedUpdate(manifest, target, verificationKey)
    const {size, sha256} = await digest(join(dir, target.file))
    if (size !== update.size || sha256 !== update.sha256) throw Error('Artifact changed for ' + name)
  }
  await writeFile(join(dir, 'latest.json'), JSON.stringify(manifest, null, 2) + '\n')
  await writeFile(join(dir, 'notes.md'), release.notes + '\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , command, name] = process.argv
  const release = {...releaseInfo(), pub_date: process.env.RELEASE_DATE}
  if (!release.pub_date) throw Error('Set RELEASE_DATE to the common UTC build time')
  if (command === 'sign') {
    const pem = process.env.UPDATER_PRIVATE_KEY
    delete process.env.UPDATER_PRIVATE_KEY
    if (!pem) throw Error('Set UPDATER_PRIVATE_KEY in the release environment')
    await signAsset('release', name, release, createPrivateKey(pem))
  } else if (command === 'merge') {
    await merge('downloads', release)
  } else throw Error('Expected sign [mac|windows] or merge')
  console.log('Verified updater metadata for Desk Critters ' + release.version)
}
