import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import feed from '../desktop/update-feed.cjs'

const root = fileURLToPath(new URL('../', import.meta.url))

function manifests(dir) {
  const files = ['package.json', 'desktop/package.json'].map(name => join(dir, name))
  const packages = files.map(file => JSON.parse(readFileSync(file, 'utf8')))
  const version = packages[0].version
  feed.versionParts(version)
  if (version !== packages[1].version) throw Error('Project and desktop versions differ')
  const changelog = join(dir, 'CHANGELOG.md')
  const text = readFileSync(changelog, 'utf8')
  const sections = text.split(/^## /m)
  return {version, files, packages, changelog, sections}
}

export function releaseInfo(tag, dir = root) {
  const {version, sections} = manifests(dir)
  if (tag && tag !== 'v' + version) throw Error('Expected tag v' + version)
  if (sections[1]?.startsWith('Unreleased\n')) {
    if (tag) throw Error('Prepare the unreleased notes before tagging')
    sections.splice(1, 1)
  }
  const [heading, ...lines] = (sections[1] || '').split('\n')
  if (![version, version + ' (unreleased)'].includes(heading)) throw Error('Expected changelog for ' + version)
  const notes = lines.join('\n').trim()
  if (!notes || notes.length > 16000) throw Error('Release notes must contain 1–16000 characters')
  return {version, notes}
}

// Promote the pending notes and both manifests together. Never touch Git.
export function prepare(next, dir = root) {
  const {version, files, packages, changelog, sections} = manifests(dir)
  const pending = sections[1] || ''
  const heading = pending.split('\n')[0]
  const first = heading === version + ' (unreleased)'
  if (!first && heading !== 'Unreleased') throw Error('Add a ## Unreleased section to CHANGELOG.md first')
  if (!feed.newer(next, version) && !(first && version === next)) throw Error('Choose a newer release version')
  const notes = pending.slice(heading.length).trim()
  if (!notes || notes.length > 16000) throw Error('Release notes must contain 1–16000 characters')
  sections[1] = next + pending.slice(heading.length)
  for (const [i, file] of files.entries()) {
    packages[i].version = next
    writeFileSync(file, JSON.stringify(packages[i], null, 2) + '\n')
  }
  writeFileSync(changelog, sections.join('## '))
  return releaseInfo('v' + next, dir)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , command, input] = process.argv
  if (!['prepare', 'check'].includes(command)) throw Error('Expected prepare X.Y.Z or check [vX.Y.Z]')
  const {version, notes} = command === 'prepare' ? prepare(input) : releaseInfo(input)
  console.log('Desk Critters v' + version + '\n\n' + notes)
}
