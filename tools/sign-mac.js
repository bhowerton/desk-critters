import { sign } from '@electron/osx-sign'
import { execFileSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import project from '../package.json' with { type: 'json' }

// Exercise the same inside-out signing order during local builds and releases.
// Only the protected release step supplies a temporary signing identity.
const [bundle, identity, keychain] = process.argv.slice(2)
const local = identity === '--ad-hoc'
if (!bundle || (!local && (!keychain || !/^[A-F0-9]{40}$/i.test(identity)))) {
  throw Error('Expected an app and either --ad-hoc or a Developer ID fingerprint and keychain')
}
const app = resolve(bundle)
await sign({
  app, platform: 'darwin', type: 'distribution', version: project.electronVersion,
  identity: local ? '-' : identity, identityValidation: !local, keychain,
  preAutoEntitlements: false, preEmbedProvisioningProfile: false,
  optionsForFile(file) {
    // Electron uses V8. The native window helper needs no device access or JIT.
    const needsJit = file.endsWith('.app') || file.includes('/Contents/MacOS/')
    return {
      // Ad hoc builds have no team ID for hardened library validation.
      hardenedRuntime: !local,
      entitlements: needsJit ? ['com.apple.security.cs.allow-jit'] : [],
      timestamp: local ? 'none' : undefined
    }
  }
})
for (const target of [app, ...['critter-window','critter-install'].map(name=>join(app,'Contents','Resources',name))]) {
  execFileSync('codesign', ['--verify', '--deep', '--strict', target], { stdio: 'inherit' })
}
