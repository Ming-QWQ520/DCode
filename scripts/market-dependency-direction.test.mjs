import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifyMarketDependencyDirection } from './market-dependency-direction.mjs'

test('allows product-name data in Market source', () => {
  assert.deepEqual(verifyMarketDependencyDirection([
    ['plugins/community-market/src/install.ts', "const blocked = new Set(['dcode-desktop'])\n"],
  ]), { fileCount: 1 })
})

test('rejects Market imports of Desktop implementation', () => {
  assert.throws(() => verifyMarketDependencyDirection([
    ['plugins/community-market/src/index.ts', "import type { DesktopRuntime } from 'dcode-desktop/runtime'\n"],
    ['plugins/community-market/src/beta.ts', "import type { DesktopRuntime } from 'dcode-desktop/runtime'\n"],
  ]), /must not import Desktop implementation/u)
  assert.throws(() => verifyMarketDependencyDirection([
    ['plugins/community-market/src/index.ts', "const desktop = await import('dcode-desktop')\n"],
  ]), /must not import Desktop implementation/u)
  assert.throws(() => verifyMarketDependencyDirection([
    ['plugins/community-market/src/index.ts', "export { runtime } from '../../apps/desktop/src/runtime.js'\n"],
  ]), /must not import Desktop implementation/u)
})
