#!/usr/bin/env node
/**
 * Native DCode command-line entry.
 *
 * The desktop package owns the CLI implementation (`lib/desktop-cli.js`, built from
 * `apps/desktop/src/desktop-cli.ts`); this package only provides the stable `dcode` binary and the
 * build-order gate, so a packaged install and a workspace checkout run the same code.
 */
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
let desktopRoot
try {
  desktopRoot = dirname(require.resolve('dcode-desktop/package.json'))
} catch {
  // A workspace checkout resolves the sibling through the root node_modules link.
  desktopRoot = join(import.meta.dirname, '..', '..', 'desktop')
}
const entry = join(desktopRoot, 'lib', 'desktop-cli.js')
if (!existsSync(entry)) {
  console.error('DCode CLI is not built yet: run `corepack yarn build` first.')
  process.exit(1)
}
const cli = await import(pathToFileURL(entry).href)
try {
  await cli.runDesktopDshCli()
} catch (cause) {
  process.stderr.write(`dcode: failed to start packaged dsh: ${cause instanceof Error ? cause.stack ?? cause.message : String(cause)}
`)
  process.exitCode = 1
}
