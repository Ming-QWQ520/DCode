import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const readJson = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const fail = message => { throw new Error(`verify-layout: ${message}`) }

const workspace = readJson('package.json')
const upstream = readJson('upstream.json')
const desktop = readJson('apps/desktop/package.json')
const desktopReference = readJson('apps/desktop/upstream-reference.json')
const shared = readJson('packages/shared/package.json')
const ipcCarrier = readJson('packages/ipc-carrier/package.json')
const fabric = readJson('plugins/community-fabric/package.json')
const market = readJson('plugins/community-market/package.json')
const tokensAnywhere = readJson('plugins/tokens-anywhere/package.json')

const channel = upstream.channels?.[upstream.activeChannel]
if (channel === undefined) fail('the active upstream channel is missing')
if (upstream.activeChannel !== 'desktop') fail('the pinned upstream channel must be the desktop channel')
if (channel.package !== desktop.name) fail('the upstream channel points at the wrong package')

if (workspace.packageManager !== 'yarn@4.19.0') {
  fail('the product workspace must pin yarn@4.19.0')
}
if (JSON.stringify(workspace.workspaces) !== JSON.stringify(['apps/*', 'packages/*', 'plugins/*'])) {
  fail('the root Yarn workspace must cover apps/*, packages/* and plugins/*')
}
for (const [name, manifest] of [['packages/shared', shared], ['packages/ipc-carrier', ipcCarrier]]) {
  if (manifest.private !== true) fail(`${name} must stay a private workspace package`)
}
for (const [name, manifest] of [
  ['apps/desktop', desktop],
  ['packages/shared', shared],
  ['packages/ipc-carrier', ipcCarrier],
  ['plugins/community-fabric', fabric],
  ['plugins/community-market', market],
  ['@agents-anywhere/dsh-tokens-anywhere', tokensAnywhere],
]) {
  if (manifest.packageManager !== undefined) fail(`${name} must inherit the root Yarn release`)
}
if (desktop.name !== 'dcode-desktop' || desktop.private !== true) fail('the Desktop workspace must own the private dcode-desktop package')
if (shared.name !== '@dcode/shared') fail('the shared workspace must own @dcode/shared')
if (fabric.name !== 'dcode-community-fabric') fail('the Fabric workspace must own dcode-community-fabric')
if (market.name !== 'dcode-community-market') fail('the market workspace must own dcode-community-market')
if (tokensAnywhere.name !== '@agents-anywhere/dsh-tokens-anywhere') fail('the Tokens Anywhere workspace must own @agents-anywhere/dsh-tokens-anywhere')

for (const legacyFile of [
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'apps/desktop/pnpm-lock.yaml',
  'apps/desktop/pnpm-workspace.yaml',
  'plugins/community-fabric/pnpm-lock.yaml',
  'plugins/community-fabric/pnpm-workspace.yaml',
  'plugins/community-market/pnpm-lock.yaml',
  'plugins/community-market/pnpm-workspace.yaml',
  'plugins/tokens-anywhere/pnpm-lock.yaml',
  'plugins/tokens-anywhere/pnpm-workspace.yaml',
]) {
  if (existsSync(resolve(root, legacyFile))) fail(`${legacyFile} must not exist`)
}

if (existsSync(resolve(root, 'deepseek-harness'))) fail('the retired upstream submodule must not exist')
if (existsSync(resolve(root, '.gitmodules'))) fail('the repository must not declare git submodules')

for (const [owner, manifest] of [
  ['root', workspace],
  ['desktop', desktop],
  ['fabric', fabric],
  ['market', market],
  ['tokens anywhere', tokensAnywhere],
]) {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'resolutions']) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      if (typeof range !== 'string') continue
      if (/^(?:workspace|portal|link):/u.test(range) && name !== 'dcode-desktop' && !name.startsWith('@dcode/')) {
        fail(`${owner} ${field}.${name} may only link another @dcode workspace package`)
      }
      if (range.startsWith('file:') && range.includes('deepseek-harness')) {
        fail(`${owner} ${field}.${name} bypasses the published DSH package boundary`)
      }
    }
  }
}

const runtimeOwners = [['dcode-desktop', desktop.dependencies ?? {}], ['@dcode/shared', { ...shared.dependencies, ...shared.peerDependencies }]]
for (const [owner, dependencies] of runtimeOwners) {
  for (const name of Object.keys(dependencies).filter(name => name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-'))) {
    if (dependencies[name] !== channel.runtimePackageVersion) {
      fail(`${owner} ${name} must use the recorded ${upstream.activeChannel} DSH runtime package family`)
    }
  }
}
if (channel.commit !== desktopReference.commit || channel.sourceVersion !== desktopReference.version) {
  fail('the desktop upstream channel differs from the desktop upstream reference')
}

process.stdout.write(`verify-layout: DCode workspaces on upstream ${channel.commit.slice(0, 10)} are consistent\n`)
