import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readlinkSync, rmdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import app from '../desktop/package.json' with { type: 'json' }

const { productName } = app

const [platform, ...args] = process.argv.slice(2)
if (platform !== process.platform) throw Error('Run this check on the target OS')
const mac = platform === 'darwin'
const arch = mac ? (args.includes('--universal') ? 'universal' : process.arch) : 'x64'
const out = resolve(process.env.DESK_CRITTERS_OUTPUT || 'release')
mkdirSync('review', { recursive: true })
const run = (command, flags) => execFileSync(command, flags, { stdio: 'inherit', timeout: 100000 })
function check(folder) {
  const binary = mac
    ? join(folder, productName + '.app', 'Contents', 'MacOS', productName)
    : join(folder, productName + '.exe')
  // Windows can hold profile files open until the Electron process has exited.
  const root = mkdtempSync(join(tmpdir(), 'desk-critters-test-'))
  try {
    const flags = args.filter(arg => !['--universal', '--dmg'].includes(arg))
    run(binary, ['--smoke-test', '--check-root=' + root, ...flags])
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 6 })
  }
}

if (!mac && args[0] === '--installed') {
  const [, folder] = args.splice(0, 2)
  check(resolve(folder))
} else if (mac && args.includes('--dmg')) {
  const mount = mkdtempSync(join(tmpdir(), 'desk-critters-dmg-'))
  let attached = false
  try {
    run('hdiutil', ['attach', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', mount,
      join(out, 'Desk-Critters-mac.dmg')])
    attached = true
    if (readlinkSync(join(mount, 'Applications')) !== '/Applications') throw Error('Missing Applications link')
    for (const file of ['.DS_Store', '.background.tiff']) {
      if (!existsSync(join(mount, file))) throw Error('Missing Finder layout file ' + file)
    }
    run('codesign', ['--verify', '--deep', '--strict', join(mount, productName + '.app')])
    check(mount)
  } finally {
    if (attached) run('hdiutil', ['detach', mount])
    if (existsSync(mount)) rmdirSync(mount)
  }
} else {
  check(join(out, [productName, platform, arch].join('-')))
}
