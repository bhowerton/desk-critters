import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { packager } from '@electron/packager'
import { flipFuses, FuseVersion, FuseV1Options as Fuse } from '@electron/fuses'
import project from '../package.json' with { type: 'json' }
import app from '../desktop/package.json' with { type: 'json' }
import roster from '../desktop/roster.cjs'

const platform = process.argv[2]
if (!['darwin', 'win32'].includes(platform)) throw Error('Specify darwin or win32')
if (project.version !== app.version) throw Error('App and project versions differ')
const mac = platform === 'darwin'
const release = process.argv.includes('--release')
const arch = mac ? (process.argv.includes('--universal') ? 'universal' : process.arch) : 'x64'
const out = resolve(process.env.DESK_CRITTERS_OUTPUT || 'release')
const helper = resolve('dist', mac ? 'critter-window' : 'critter-window.exe')
const installer = resolve('dist', 'critter-install')
const run = (command, args, options) => execFileSync(command, args, { stdio: 'inherit', ...options })

mkdirSync('dist', { recursive: true })
if (mac) {
  if (process.platform !== 'darwin') throw Error('Building a Mac app requires macOS')
  const cpu = { arm64: ['arm64'], x64: ['x86_64'], universal: ['x86_64', 'arm64'] }
  const flags = [
    ...cpu[arch].flatMap(name => ['-arch', name]), '-mmacosx-version-min=13.0',
    '-O2', '-Wall', '-fobjc-arc', '-framework', 'Foundation'
  ]
  run('clang', [...flags, '-framework', 'CoreGraphics', 'native/window.m', '-o', helper])
  run('clang', [...flags, '-framework', 'AppKit', '-framework', 'Security', 'native/install.m', '-o', installer])
} else {
  run('go', ['build', '-trimpath', '-ldflags=-s -w', '-o', helper, 'native/window_windows.go'], {
    env: { ...process.env, GOOS: 'windows', GOARCH: 'amd64', CGO_ENABLED: '0' }
  })
}

// Keep local settings, reference material and build inputs out of the app.
const files = new Set([
  'package.json', 'app.cjs', 'bridge.cjs', 'check-pair.cjs', 'events.cjs', 'pair.cjs',
  'placement.cjs', 'pet.cjs', 'roster.cjs', 'behavior.cjs', 'index.html', 'overlay.js', 'controls-preload.cjs',
  'updates.cjs', 'update-feed.cjs', 'install.cjs', 'walk.cjs', 'affection.cjs', 'room.cjs',
  'controls.cjs', 'controls.css', 'controls.html', 'controls.js', 'brand.png',
  'tag.mp3', 'woof.mp3', 'meow.mp3',
  ...roster.ids.map(id=>id+'.png'),
  'PawTemplate.png', 'tray.png'
])
if (mac) files.add('mac-install.cjs')
else files.add('install-windows.ps1')
const [folder] = await packager({
  dir: 'desktop', name: app.productName, appBundleId: app.appId, appVersion: app.version,
  electronVersion: project.electronVersion, platform, arch, out, overwrite: true,
  icon: resolve('assets/desk-critters'), asar: true, prune: false,
  ignore: file => !!file && !files.has(file.replace(/^\//, '')),
  // Only distribution packages opt into background checks. Keep this flag
  // inside the integrity-protected app.asar, never in user preferences.
  afterCopy: [({buildPath}) => {
    writeFileSync(join(buildPath, 'package.json'), JSON.stringify({...app, release}))
  }],
  extendInfo: { LSUIElement: true },
  appCopyright: 'Copyright © 2026 The Desk Critters contributors',
  win32metadata: { CompanyName: 'The Desk Critters contributors', FileDescription: app.description },
  extraResource: [helper, 'LICENSE-MIT', 'LICENSE-APACHE', 'desktop/credits.txt',
    ...(mac ? [installer] : ['native/GO-LICENSE.txt'])]
})
const binary = join(folder, app.productName + (mac ? '.app' : '.exe'))
await flipFuses(binary, {
  version: FuseVersion.V1,
  [Fuse.RunAsNode]: false,
  [Fuse.EnableNodeOptionsEnvironmentVariable]: false,
  [Fuse.EnableNodeCliInspectArguments]: false,
  [Fuse.EnableEmbeddedAsarIntegrityValidation]: true,
  [Fuse.OnlyLoadAppFromAsar]: true
})
if (mac) {
  // Only the .app is installed from a DMG. Keep the runtime licenses inside it.
  const contents = join(binary, 'Contents')
  for (const file of ['LICENSE', 'LICENSES.chromium.html']) {
    copyFileSync(join(folder, file), join(contents, 'Resources', file))
  }
  // Electron's sandbox requests a Resources path for each helper bundle.
  const frameworks = join(contents, 'Frameworks')
  for (const name of readdirSync(frameworks).filter(file => file.endsWith('.app'))) {
    mkdirSync(join(frameworks, name, 'Contents', 'Resources'), { recursive: true })
  }
  // A local ad hoc signature lets Apple silicon run the smoke checks before
  // a protected release job applies the real Developer ID signature.
  run(process.execPath, ['tools/sign-mac.js', binary, '--ad-hoc'])
}
console.log(binary)
