// Stage the shared desktop build outputs into the Tauri app's resource and frontend folders.
//
// Runs in CI before `tauri build`; never builds anything itself. The existing Electron pipeline
// prepares `.desktop-build/payload` (payload/lib, payload/node_modules) and
// `.desktop-build/runtime/<arch>/primary-runtime`, and builds the native shell UI into
// `apps/desktop/lib/native-ui`.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const appRoot = resolve(here, '..')
const repoRoot = resolve(appRoot, '..')
const desktopRoot = join(repoRoot, 'apps', 'desktop')
const srcTauri = join(appRoot, 'src-tauri')
const resourcesDir = join(srcTauri, 'resources')
const uiDir = join(appRoot, 'ui')
const helperDir = join(srcTauri, 'runtime')

const payloadSource = join(desktopRoot, '.desktop-build', 'payload')
const runtimeSource = join(desktopRoot, '.desktop-build', 'runtime')
const shellUiSource = join(desktopRoot, 'lib', 'native-ui')

const checkOnly = process.argv.includes('--check')

function fail(message) {
  console.error(`prepare-tauri: ${message}`)
  process.exit(1)
}

if (checkOnly) {
  const missing = []
  if (!existsSync(join(payloadSource, 'lib', 'host.js'))) {
    missing.push('apps/desktop/.desktop-build/payload (run apps/desktop/scripts/prepare-payload.ts)')
  }
  if (!existsSync(runtimeSource)) {
    missing.push('apps/desktop/.desktop-build/runtime (run apps/desktop/scripts/prepare-runtime.ts)')
  }
  if (!existsSync(join(shellUiSource, 'index.html'))) {
    missing.push('apps/desktop/lib/native-ui (run yarn workspace dcode-desktop build)')
  }
  if (missing.length > 0) fail(`missing staged inputs:\n  - ${missing.join('\n  - ')}`)
  console.log('prepare-tauri: all staged inputs are present')
  process.exit(0)
}

if (!existsSync(join(payloadSource, 'lib', 'host.js'))) {
  fail('missing apps/desktop/.desktop-build/payload; run apps/desktop/scripts/prepare-payload.ts first')
}
if (!existsSync(runtimeSource)) {
  fail('missing apps/desktop/.desktop-build/runtime; run apps/desktop/scripts/prepare-runtime.ts first')
}

mkdirSync(resourcesDir, { recursive: true })
for (const [source, target] of [
  [payloadSource, join(resourcesDir, 'payload')],
  [runtimeSource, join(resourcesDir, 'runtime')],
]) {
  const started = Date.now()
  rmSync(target, { recursive: true, force: true })
  cpSync(source, target, { recursive: true, dereference: true })
  console.log(`prepare-tauri: staged ${target} in ${((Date.now() - started) / 1000).toFixed(1)}s`)
}

for (const name of ['host-shim.mjs', 'ensure-profile.mjs']) {
  const source = join(helperDir, name)
  if (!existsSync(source)) fail(`missing helper ${source}`)
  cpSync(source, join(resourcesDir, name))
}

if (existsSync(join(shellUiSource, 'index.html'))) {
  rmSync(uiDir, { recursive: true, force: true })
  mkdirSync(uiDir, { recursive: true })
  cpSync(shellUiSource, uiDir, { recursive: true, dereference: true })
  console.log(`prepare-tauri: staged shell UI (${readdirSync(uiDir).join(', ')})`)
} else {
  fail('missing apps/desktop/lib/native-ui; run yarn workspace dcode-desktop build first')
}

console.log('prepare-tauri: done')
