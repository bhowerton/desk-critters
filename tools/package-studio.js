import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const out = resolve(process.env.DESK_CRITTERS_OUTPUT || 'release')
const archive = join(out, 'Desk-Critters-Studio.zip')
const files = [
  'index.html', 'studio.css', 'dist/desk-critters.js', 'desktop/brand.png',
  'desktop/credits.txt', 'LICENSE-MIT', 'LICENSE-APACHE'
]

mkdirSync(out, { recursive: true })
// zip otherwise updates an old archive, retaining entries no longer in the list.
rmSync(archive, { force: true })
if (process.platform === 'win32') {
  execFileSync('tar.exe', ['-a', '-cf', archive, ...files])
} else {
  execFileSync('zip', ['-q', '-X', archive, ...files])
}
console.log(archive)
