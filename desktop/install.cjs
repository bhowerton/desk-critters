const { app, autoUpdater } = require('electron')
const { spawn } = require('node:child_process')
const { constants, readFileSync } = require('node:fs')
const { writeFile, access } = require('node:fs/promises')
const { createInterface } = require('node:readline')
const { join, dirname, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { UpdateError } = require('./update-feed.cjs')

async function checkLocation() {
  if (process.platform === 'darwin') {
    // ShipIt replaces the bundle in place. A mounted DMG or a translocated
    // copy cannot be updated this way.
    const bundle = resolve(process.execPath, '../../..')
    try {
      if (bundle.startsWith('/Volumes/') || bundle.includes('/AppTranslocation/')) throw Error()
      await access(dirname(bundle), constants.W_OK)
    } catch {
      throw new UpdateError('Move Desk Critters to a writable Applications folder, then reopen it to update.')
    }
  } else {
    try {
      await access(join(dirname(process.execPath), 'unins000.exe'))
    } catch {
      throw new UpdateError('Use the Windows installer first to enable in-place updates.')
    }
  }
}

// Give Squirrel.Mac only the local ZIP already authenticated by the app.
// It checks the new bundle against the running app's code requirement.
async function prepareMac(file, {version, size, sha256}) {
  const path = join(dirname(file), 'update.json')
  await writeFile(path, JSON.stringify({
    url: pathToFileURL(file).href, name: version, size, sha256
  }), { flag: 'wx', mode: 0o600 })
  return new Promise((resolve, reject) => {
    function clear() {
      autoUpdater.off('error', failed)
      autoUpdater.off('update-not-available', failed)
      autoUpdater.off('update-downloaded', ready)
    }
    function failed(error) {
      clear()
      reject(error || Error('macOS could not stage this update'))
    }
    function ready() {
      clear()
      resolve(() => autoUpdater.quitAndInstall())
    }
    autoUpdater.once('error', failed)
    autoUpdater.once('update-not-available', failed)
    autoUpdater.once('update-downloaded', ready)
    try {
      autoUpdater.setFeedURL({url: pathToFileURL(path).href})
      autoUpdater.checkForUpdates()
    } catch (error) { failed(error) }
  })
}

// An installed Windows executable can't replace itself. A separate system
// PowerShell process verifies both publishers, waits for our exit and runs
// the existing per-user Inno installer. No downloaded text becomes a command.
function prepareWindows(file, {version, sha256}) {
  const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const script = readFileSync(join(__dirname, 'install-windows.ps1'), 'utf8')
  return new Promise((resolve, reject) => {
    const child = spawn(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
      detached: true, windowsHide: true, cwd: dirname(process.execPath), stdio: ['pipe', 'pipe', 'ignore'],
      env: {...process.env, DC_PARENT: String(process.pid), DC_EXE: process.execPath,
        DC_SETUP: file, DC_VERSION: version + '.0', DC_SHA256: sha256}
    })
    const timeout = setTimeout(() => { child.kill(); failed() }, 90000)
    function failed() {
      clearTimeout(timeout)
      reject(new UpdateError('Windows couldn’t verify the installer. Try again or use the release download.'))
    }
    child.on('error', failed)
    child.stdin.on('error', failed)
    child.once('exit', failed)
    createInterface({input: child.stdout}).once('line', line => {
      clearTimeout(timeout)
      if (line !== 'ready') {
        child.kill()
        return failed()
      }
      resolve(install => new Promise((sent, failed) => {
        child.stdin.end(install ? 'install\n' : 'cancel\n', error => {
          child.stdout.destroy()
          child.unref()
          if (error) return failed(error)
          sent()
          if (install) app.quit()
        })
      }))
    })
  })
}

module.exports = { checkLocation, prepare: process.platform === 'darwin' ? prepareMac : prepareWindows }
