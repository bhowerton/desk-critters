const { readFileSync, writeFileSync, rmSync } = require('node:fs')
const { mkdtemp, rm } = require('node:fs/promises')
const { join } = require('node:path')
const feed = require('./update-feed.cjs')

const minute = 60000, hour = 60 * minute, day = 24 * hour
const quiet = 10 * minute

function createUpdates({version, release, profile, mode, idle, notify, installer,
  platform = process.platform, now = Date.now, source = feed}) {
  const mac = platform === 'darwin'
  const target = mac ? feed.targets.mac : feed.targets.windows
  const marker = join(profile, 'pending-update.json')
  const controller = new AbortController()
  const {signal} = controller
  const status = {version, release, phase: 'idle', checked: null, error: '', available: '', notes: '', updated: ''}
  let pending, restart, timer, lastActive = now(), nextCheck = 0, nextInstall = 0
  let forget = 0, installedNotes = ''

  function change(values) {
    Object.assign(status, values)
    if (!signal.aborted) notify(status)
  }

  // Only the new process knows whether the OS actually replaced the app.
  function readMarker() {
    try {
      const {from, to, at, notes} = JSON.parse(readFileSync(marker, 'utf8'))
      if (Number.isFinite(at) && now() >= at && now() - at < day) {
        if (to === version && feed.newer(to, from)) {
          forget = at + day
          status.updated = version
          installedNotes = typeof notes === 'string' ? notes.slice(0, 16000) : ''
          status.notes = installedNotes
          return
        }
        if (from === version) {
          status.error = 'The update didn’t finish. Try again or use the release download.'
          nextInstall = at + day
          forget = at + day
          return
        }
      }
      rmSync(marker, {force:true})
    } catch { /* An absent or damaged receipt must never block launch. */ }
  }
  if (release) readMarker()

  function found(update) {
    pending = update && feed.newer(update.version, version) ? update : null
    nextCheck = now() + day
    return {
      checked: now(), available: pending?.version || '', noRelease: !update,
      notes: pending?.notes || installedNotes
    }
  }

  async function check(manual = true) {
    if (signal.aborted || status.phase !== 'idle') return
    if (!manual && (!release || mode() === 'off')) return
    change({phase: 'checking', ...(manual ? {error: ''} : {})})
    try {
      change({...found(await source.latest(target, signal)), phase: 'idle'})
      return true
    } catch (error) {
      nextCheck = now() + hour
      nextInstall = nextCheck
      const message = error instanceof feed.UpdateError ? error.message : 'Couldn’t reach GitHub. Check your connection and try again.'
      change({phase: 'idle', ...(manual ? {error: message} : {})})
    }
  }

  function canRestart() {
    return mode() === 'install' && now() - lastActive >= quiet && idle()
  }

  async function install(automatic = false) {
    if (!release || !pending || signal.aborted || (automatic && !canRestart())) return
    if (restart && status.phase === 'ready') {
      change({phase: 'installing'})
      return restart()
    }
    if (status.phase !== 'idle') return
    let folder, handedOff = false, failure = ''
    const update = pending
    change({phase: 'checking', error: '', progress: 0})
    try {
      // Recheck a possibly withdrawn or superseded release. A changed
      // version needs a fresh click, even if the previous one was accepted.
      const current = await source.latest(target, signal)
      change(found(current))
      if (current?.version !== update.version || current?.sha256 !== update.sha256) return
      if (automatic) {
        const published = await source.publishedAt(update.version, signal)
        if (!Number.isFinite(published) || now() - published < 2 * day) {
          nextInstall = Number.isFinite(published) ? published + 2 * day : now() + hour
          return
        }
      }
      await installer.checkLocation()
      if (signal.aborted || (automatic && !canRestart())) return
      change({phase: 'downloading'})
      folder = await mkdtemp(join(profile, 'update-'))
      const file = await source.download(update, target, folder, progress => change({progress}), signal)
      if (signal.aborted || (automatic && !canRestart())) return
      change({phase: 'verifying'})
      const finish = await installer.prepare(file, update)
      if (mac) {
        // Squirrel has made its own verified copy and will install it on
        // normal exit. Don't force a restart if the user came back.
        await rm(folder, {recursive:true, force:true}).catch(() => {})
      }
      const proceed = !signal.aborted && (!automatic || canRestart())
      if (!proceed && !mac) {
        await finish(false)
        return
      }
      try {
        writeFileSync(marker, JSON.stringify({
          from:version, to:update.version, notes:update.notes, at:now()
        }), {mode:0o600})
      } catch { /* A missing receipt only suppresses the post-update message. */ }
      forget = 0
      if (!proceed) {
        restart = finish
        change({phase: 'ready'})
      } else {
        change({phase: 'installing'})
        await finish(true)
      }
      handedOff = true // On Windows the detached installer owns the file now.
    } catch (error) {
      nextInstall = now() + hour
      failure = error instanceof feed.UpdateError ? error.message :
        'Couldn’t install the update. Try again or use the release download.'
    } finally {
      if (!handedOff) {
        if (folder) await rm(folder, {recursive:true, force:true, maxRetries:3}).catch(() => {})
        change({phase: 'idle', error: failure})
      }
    }
  }

  async function tick() {
    if (!release || signal.aborted) return
    if (forget && now() >= forget) {
      forget = 0
      installedNotes = ''
      try { rmSync(marker, {force:true}) } catch {}
      change({updated: '', notes: pending?.notes || ''})
    }
    if (mode() === 'off') return
    if (status.phase === 'idle' && now() >= nextCheck && !await check(false)) return
    if (pending && now() >= nextInstall && now() - Date.parse(pending.pub_date) >= 2 * day)
      await install(true)
  }

  function start() {
    if (!release || timer) return
    timer = setTimeout(() => {
      timer = setInterval(tick, quiet)
      tick()
    }, 30000)
  }

  return {
    status, check, install, start, tick,
    active() { lastActive = now() },
    stop() { clearTimeout(timer); controller.abort() }
  }
}

module.exports = { createUpdates }
