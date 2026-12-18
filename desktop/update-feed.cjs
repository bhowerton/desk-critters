const { createHash, createPublicKey, verify } = require('node:crypto')
const { createWriteStream } = require('node:fs')
const { pipeline } = require('node:stream/promises')
const { join } = require('node:path')
const { appId } = require('./package.json')

const repository = 'bhowerton/desk-critters'
const releases = 'https://github.com/' + repository + '/releases'
const publicKey = createPublicKey({
  format: 'der', type: 'spki',
  key: Buffer.from('MCowBQYDK2VwAyEAUtgFN8NeS5Ul8QKsQWGJb+xcU26MbklcLoucTC7z2f8=', 'base64')
})
const targets = {
  mac: { platform: 'darwin-universal', file: 'Desk-Critters-mac.zip' },
  windows: { platform: 'windows-x86_64', file: 'Desk-Critters-Windows-x64.exe' }
}
const maxMetadata = 128 * 1024
const maxDownload = 512 * 1024 * 1024
const hosts = new Set(['github.com', 'api.github.com', 'release-assets.githubusercontent.com',
  'objects.githubusercontent.com', 'github-releases.githubusercontent.com'])

class UpdateError extends Error {}

// A release must also fit the numeric fields in a Windows file version.
function versionParts(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/.test(version))
    throw Error('Expected a stable X.Y.Z version')
  const parts = version.split('.').map(Number)
  if (parts.some(n => n > 65535)) throw Error('Version components must be at most 65535')
  return parts
}
function newer(version, current) {
  const a = versionParts(version), b = versionParts(current)
  return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0
}

function assetURL(version, target) {
  return releases + '/download/v' + version + '/' + target.file
}

// Native jobs sign independently. Bind the digest to this app, target, version
// and notes, in a fixed order independent of JSON formatting in the merge job.
function signedData({version, notes, pub_date}, target, {url, size, sha256}) {
  return Buffer.from(JSON.stringify([appId, target.platform, version, notes, pub_date, url, size, sha256]))
}

function verifiedUpdate(feed, target, key = publicKey) {
  try {
    const {version, notes, pub_date, platforms} = feed
    versionParts(version)
    const asset = platforms[target.platform]
    const {url, size, sha256, signature} = asset
    if (url === assetURL(version, target) &&
        Number.isSafeInteger(size) && size > 0 && size <= maxDownload &&
        typeof sha256 === 'string' && /^[a-f0-9]{64}$/.test(sha256) &&
        typeof notes === 'string' && notes.length <= 16000 &&
        typeof pub_date === 'string' && new Date(pub_date).toISOString() === pub_date &&
        typeof signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
        verify(null, signedData(feed, target, asset), key, Buffer.from(signature, 'base64'))) {
      return {version, notes, pub_date, url, size, sha256}
    }
  } catch { /* Treat malformed feeds and invalid signatures alike. */ }
  throw new UpdateError('Couldn’t verify the update information. No changes were made.')
}

async function request(url, signal) {
  for (let n = 0; n <= 5; n++) {
    const next = new URL(url)
    if (next.protocol !== 'https:' || next.port || next.username || next.password || !hosts.has(next.hostname))
      throw new UpdateError('The update redirected outside GitHub.')
    const response = await fetch(next, {
      signal, redirect: 'manual', credentials: 'omit', cache: 'no-store',
      headers: { 'User-Agent': 'Desk-Critters-Updater', 'Accept-Encoding': 'identity' }
    })
    if (response.status === 200) return response
    await response.body?.cancel()
    if (response.status === 404) return null
    const location = response.headers.get('location')
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) break
    url = new URL(location, next)
  }
  throw Error('Update request failed')
}

async function metadata(url, signal) {
  const response = await request(url, AbortSignal.any([signal, AbortSignal.timeout(30000)]))
  if (!response) return null
  let bytes = 0
  const chunks = []
  for await (const chunk of response.body) {
    bytes += chunk.length
    if (bytes > maxMetadata) throw new UpdateError('The update information was too large.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

async function latest(target, signal) {
  const feed = await metadata(releases + '/latest/download/latest.json', signal)
  return feed === null ? null : verifiedUpdate(feed, target)
}

// A draft might sit for weeks. Count the two days from public availability,
// even if the artifacts themselves were signed much earlier.
async function publishedAt(version, signal) {
  const info = await metadata('https://api.github.com/repos/' + repository + '/releases/latest', signal)
  if (info?.tag_name !== 'v' + version || info.draft !== false || info.prerelease !== false) return NaN
  return Date.parse(info.published_at)
}

async function download(update, target, directory, report, signal) {
  signal = AbortSignal.any([signal, AbortSignal.timeout(20 * 60 * 1000)])
  const response = await request(update.url, signal)
  if (!response) throw new UpdateError('This download is gone. Check for updates again.')
  const file = join(directory, target.file)
  const hash = createHash('sha256')
  const invalid = new UpdateError('The download did not match its signature. No changes were made.')
  let bytes = 0, progress = 0
  await pipeline(response.body, async function* (source) {
    for await (const chunk of source) {
      bytes += chunk.length
      if (bytes > update.size) throw invalid
      hash.update(chunk)
      const next = Math.floor(bytes * 100 / update.size)
      if (next > progress) report(progress = next)
      yield chunk
    }
  }, createWriteStream(file, { flags: 'wx', mode: 0o600 }), { signal })
  if (bytes !== update.size || hash.digest('hex') !== update.sha256) throw invalid
  return file
}

module.exports = {
  UpdateError, releases, targets, versionParts, newer, assetURL, signedData, verifiedUpdate,
  latest, publishedAt, download
}
