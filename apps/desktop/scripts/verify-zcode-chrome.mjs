/** ZCode-chrome E2E: frameless caption cluster, context ring, plan mode, and the fullscreen settings surface. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { DesktopHostProcess } from '../lib/host-process.js'
import { desktopKeybindings } from '../lib/keybindings.js'
import { DcodeProfiles } from '../lib/profiles.js'
import { authenticateWebHost, serveWebDocument } from '../lib/web-document.js'
import { browserFixture } from './verify-sidebar-browser-ui.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const upstreamVersion = require('@deepseek-ai/dsh/package.json').version
const webRoot = dirname(require.resolve('@deepseek-ai/dsh-web-frontend/dist/index.html'))
const home = mkdtempSync(join(tmpdir(), 'dcode-zcode-chrome-'))
const workspace = join(home, 'workspace')
mkdirSync(workspace)
const screenshots = join(root, '.dcode', 'verification')
const manager = new DcodeProfiles(home)
manager.ensure('desktop')
manager.setFeatures('desktop', { market: true, remoteControl: false })
const host = new DesktopHostProcess(process.execPath, root, manager.directory('desktop'), undefined,
  { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1', DCODE_TRUSTED_HOSTS: JSON.stringify(['192.0.2.10']) },
  undefined, undefined, undefined, join(root, 'lib', 'host.js'))
const shortcutPreferences = desktopKeybindings(home, 'macos', () => {})
// The frameless caption is DCode's own surface on Windows and Linux; the fixture runs linux so
// the client draws the whole ZCode-style top bar for the assertions below.
const FIXTURE_PLATFORM = 'linux'
let browser
let page
const diagnostics = []
const controlCommands = []
try {
  const ready = await host.start()
  const streamBaseUrl = new URL(ready.url).origin
  const cookie = await authenticateWebHost(ready.url)
  const cookieSeparator = cookie.indexOf('=')
  const documentResponse = await serveWebDocument(new Request('dcode://app/'), webRoot)
  assert.equal(documentResponse.status, 200)
  const desktopDocument = await documentResponse.text()
  browser = await chromium.launch({ headless: true,
    ...(process.env.DCODE_TEST_BROWSER_CHANNEL ? { channel: process.env.DCODE_TEST_BROWSER_CHANNEL } : {}),
  })
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 }, locale: 'zh-CN', colorScheme: 'dark' })
  const nativeBrowser = await browserFixture(context)
  await context.addInitScript(path => { globalThis.__DSH_DIRECTORY_PICKER__ = { pick: async () => path } }, workspace)
  await context.grantPermissions(['local-network-access'], { origin: streamBaseUrl })
  await context.addCookies([{ url: streamBaseUrl, name: cookie.slice(0, cookieSeparator), value: cookie.slice(cookieSeparator + 1) }])
  const controlState = {
    selected: 'desktop', profiles: ['desktop'], unavailableProfiles: [], features: { market: true, remoteControl: false },
    preferences: { closeToTray: true, macosMaterial: 'transparent', windowsMaterial: 'off', browserAccess: false,
      networkExposure: 'loopback', port: 0, lanPort: 0, logLevel: 'info', notifications: true,
      turnCompleted: true, turnFailed: true, jobCompleted: false, jobFailed: false },
    phase: 'ready', busy: false, failure: '', safeMode: false, home: '[temporary test home]', platform: FIXTURE_PLATFORM,
    dataDirectory: { source: 'default', environmentHome: null },
    version: '0.1.0', trayAvailable: true, notificationsAvailable: true, browserUrl: null, lan: null,
    recovery: { bundles: [], checkpoints: [], profileDirectory: '[temporary profile]', usingDefaultDirectory: true },
    checkpoint: { created: new Date().toISOString() }, logs: 'Headless UI fixture; native actions are recorded only.',
  }
  await context.exposeFunction('__nextTestState', () => structuredClone(controlState))
  await context.exposeFunction('__nextTestBrowserLinks', () => ({ localUrl: null, lanUrls: [] }))
  await context.exposeFunction('__nextTestCommand', command => {
    controlCommands.push(command)
    if (command.type === 'preferences') controlState.preferences = command.preferences
  })
  await context.addInitScript(() => {
    window.dcode = {
      state: () => window.__nextTestState(),
      browserLinks: () => window.__nextTestBrowserLinks(),
      command: command => window.__nextTestCommand(command),
    }
    window.dcode.renderer = {
      profile: () => 'desktop',
      report: async status => { globalThis.__NEXT_TEST_BOOT__.rendererStatus = status },
      diagnostic: report => { (globalThis.__NEXT_TEST_DIAGNOSTICS__ ??= []).push(report) },
    }
    window.dcode.onOpenSettings = listener => {
      window.__nextTestOpenSettings = listener
      return () => { delete window.__nextTestOpenSettings }
    }
  })
  await context.route(streamBaseUrl + '/', route => route.fulfill({ contentType: 'text/html', body: desktopDocument }))
  await context.exposeFunction('__nextTestBootPayload', async () => ({ injections: await host.collectInjections(), streamBaseUrl }))
  await context.exposeFunction('__nextTestShortcutsGet', async definitions => {
    shortcutPreferences.setDefinitions(definitions)
    return shortcutPreferences.readCurrent()
  })
  await context.exposeFunction('__nextTestShortcutsEdit', (edit, revision) => shortcutPreferences.edit(edit, revision))
  await context.addInitScript(platform => {
    globalThis.__NEXT_TEST_BOOT__ = { calls: 0, failures: [] }
    const inputListeners = new Set()
    globalThis.__nextTestShortcut = input => { for (const listener of inputListeners) listener({ ...input, revision: globalThis.__nextShortcutRevision }) }
    globalThis.dshDesktop = {
      protocolVersion: 1, browser: globalThis.__nextBrowserBridge,
      keyboard: { subscribe: listener => { inputListeners.add(listener); return () => inputListeners.delete(listener) }, closeWindow: async () => {} },
      shortcuts: {
        get: async definitions => {
          const snapshot = await globalThis.__nextTestShortcutsGet(definitions)
          globalThis.__nextShortcutRevision = snapshot.revision
          return snapshot
        },
        edit: (edit, revision) => globalThis.__nextTestShortcutsEdit(edit, revision),
        subscribe: () => () => {}, recording: async () => {},
      },
    }
    globalThis.dshDesktopBoot = {
      ready: async () => { globalThis.__NEXT_TEST_BOOT__.calls++; return window.__nextTestBootPayload() },
      failed: async message => { globalThis.__NEXT_TEST_BOOT__.failures.push(message) },
    }
    const mark = () => { document.documentElement.dataset.platform = platform }
    if (document.documentElement) mark()
    else document.addEventListener('DOMContentLoaded', mark, { once: true })
  }, FIXTURE_PLATFORM)
  page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text()) })
  page.on('response', response => { if (response.status() >= 400) diagnostics.push(`${response.status()} ${new URL(response.url()).pathname}`) })
  await page.goto(streamBaseUrl)
  await page.waitForFunction(() => globalThis.__NEXT_TEST_BOOT__.rendererStatus === 'healthy')
  await page.waitForFunction(() => globalThis.__NEXT_TEST_DIAGNOSTICS__?.[0]?.kind === 'ready')
  const welcome = page.getByRole('button', { name: /^(继续|Continue)$/ })
  if (await welcome.isVisible()) await welcome.click()
  await page.getByRole('button', { name: /^(稍后配置|Configure later|添加 API Key|Add API key)$/ }).click({ timeout: 2_000 }).catch(() => {})
  await page.locator('[aria-modal=true]').waitFor({ state: 'hidden' })

  // ── The frameless caption: full-height drag band, right-sidebar seat, help, window controls ──
  const chrome = page.locator('[data-dcode-chrome]')
  await chrome.waitFor()
  for (const name of ['minimize', 'maximize', 'close']) {
    assert.equal(await chrome.locator(`[data-window-control="${name}"]`).count(), 1, `the caption carries the ${name} control`)
  }
  const strip = page.locator('.zcDragStrip')
  const stripBox = await strip.boundingBox()
  assert.ok(stripBox !== null && Math.abs(stripBox.height - 40) < 1, JSON.stringify(stripBox))
  assert.equal(await strip.evaluate(element => getComputedStyle(element).getPropertyValue('-webkit-app-region')), 'drag')
  // The whale toggle carves itself out of the drag band: it paints above the strip and the
  // caption hit-test resolves to the toggle, not the strip.
  const whale = page.locator('[aria-label="Toggle sidebar"]').first()
  await whale.waitFor({ state: 'attached' })
  const islandCheck = await whale.evaluate(element => {
    const box = element.getBoundingClientRect()
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    const chain = []
    for (let node = hit; node !== null && chain.length < 8; node = node.parentElement) chain.push(`${node.tagName}.${String(node.className).slice(0, 36)}`)
    return { hitInside: hit !== null && (hit === element || element.contains(hit) || hit.contains(element)),
      region: getComputedStyle(element).getPropertyValue('-webkit-app-region'),
      above: Number(getComputedStyle(element).zIndex) >= 60, box: `${box.x},${box.y} ${box.width}x${box.height}`, chain }
  })
  assert.equal(islandCheck.hitInside, true, JSON.stringify(islandCheck))
  assert.equal(islandCheck.above, true, JSON.stringify(islandCheck))
  // The brand row carries no wordmark — neither DCode's nor the official fallback's.
  assert.equal(await page.getByText('DCode', { exact: true }).count(), 0, 'the sidebar keeps its icon-only brand row')
  assert.equal(await page.getByText('HARNESS', { exact: true }).count(), 0, 'the official wordmark must not fall through the empty name seat')

  // ── Help popover: identity, version, diagnostics commands ──
  const help = chrome.getByRole('button', { name: /^(帮助|Help)$/ })
  assert.equal(await help.count(), 1)
  await help.click()
  const helpPopover = page.getByRole('dialog', { name: /^(帮助|Help)$/ })
  await helpPopover.waitFor()
  assert.ok(await helpPopover.getByText('DCode', { exact: true }).isVisible())
  assert.ok(await helpPopover.getByText(/版本|Version/).isVisible())
  await helpPopover.getByRole('button', { name: /^(打开日志目录|Open log directory)$/ }).click()
  await helpPopover.waitFor({ state: 'hidden' })
  assert.deepEqual(controlCommands.at(-1), { type: 'open-logs' })

  // ── The composer ring: session-bound seat left of the model pill ──
  await page.getByRole('button', { name: /^(选择工作区|Select workspace)$/ }).click()
  const modelPill = page.getByRole('button', { name: /^(选择模型|Select model)$/ })
  await modelPill.waitFor()
  const ring = page.locator('[data-testid="desktop-context-ring"]')
  await ring.waitFor()
  // The model selector is interactive: clicking it opens the searchable model popover.
  await modelPill.click()
  const modelPopover = page.locator('.zcPopover[aria-label="选择模型"]')
  await modelPopover.waitFor()
  assert.ok(await modelPopover.getByRole('button', { name: '管理模型' }).isVisible())
  await page.keyboard.press('Escape')
  await modelPopover.waitFor({ state: 'hidden' })
  const ringOrder = await ring.evaluate((element, pillSelector) => {
    const pill = document.querySelector(pillSelector)
    return pill !== null && (pill.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING) !== 0
  }, `[aria-label="${await modelPill.getAttribute('aria-label')}"]`)
  assert.equal(ringOrder, true, 'the context ring must precede the model selector in the composer')
  assert.equal(await ring.getAttribute('data-percent'), '0')
  // The official dock meter steps aside.
  const dockMeterVisible = await page.locator('[data-composer-dock] [class$="_trigger"]').evaluateAll(sections =>
    sections.map(element => getComputedStyle(element).display !== 'none'))
  assert.ok(dockMeterVisible.every(visible => !visible), JSON.stringify(dockMeterVisible))

  // ── Decision modes: the four ZCode modes, plan mode wired to /plan ──
  const modePill = page.getByRole('button', { name: /^模式$/ })
  await modePill.waitFor()
  await modePill.click()
  const modePopover = page.getByRole('menu', { name: '模式' })
  await modePopover.waitFor()
  for (const name of ['计划模式', '仅可查看', '工作区内修改', '完全权限']) {
    assert.equal(await modePopover.getByRole('menuitemradio', { name }).count(), 1, `mode ${name} must be offered`)
  }
  await modePopover.getByRole('menuitemradio', { name: '计划模式' }).click()
  // ZCode's plan mode turns on the official plan review badge in the composer.
  const planChip = page.getByRole('button', { name: '计划模式已开启，按下关闭' })
  await planChip.waitFor({ timeout: 10_000 }).catch(async () => {
    console.error('PLAN DEBUG:', await page.evaluate(() => ({
      pill: document.querySelector('[aria-label="模式"]')?.textContent ?? null,
      alerts: [...document.querySelectorAll('[role="alert"]')].map(a => a.textContent),
      planLabels: [...document.querySelectorAll('button')].map(b => b.getAttribute('aria-label')).filter(label => label !== null && /计划|plan/i.test(label)),
    })))
    await modePill.click()
    console.error('POPOVER DEBUG:', await page.getByRole('menu', { name: '模式' }).innerText().catch(() => 'gone'))
    throw new Error('plan chip never appeared')
  })
  await modePill.click()
  assert.equal(await modePopover.getByRole('menuitemradio', { name: '计划模式' }).getAttribute('aria-checked'), 'true')
  // A different mode leaves plan mode behind.
  await modePopover.getByRole('menuitemradio', { name: '工作区内修改' }).click()
  await planChip.waitFor({ state: 'hidden', timeout: 10_000 })
  assert.equal(await ring.count(), 1, 'the ring stays seated across mode changes')

  // ── The caption owns the right-sidebar seat and drives the official pane ──
  const rightbar = page.locator('[data-testid="desktop-rightbar-toggle"]')
  await rightbar.waitFor()
  assert.equal(await rightbar.getAttribute('aria-label'), '打开右侧边栏')
  // The official header toggle is hidden while the caption mirror is visible.
  const officialRightbar = page.locator('[aria-label="打开右侧边栏"]:not(.zcChromeButton)')
  assert.ok(await officialRightbar.first().isHidden(), 'the official rightbar toggle must stay hidden on the frameless platforms')
  await rightbar.click()
  const paneStrip = page.locator('[data-dockkit-strip][data-window-drag]')
  await paneStrip.waitFor()
  await page.waitForFunction(() => {
    const toggle = document.querySelector('[data-testid="desktop-rightbar-toggle"]')
    return toggle !== null && toggle.getAttribute('aria-label') === '收起右侧边栏'
  })
  // The dock's own tab strip paints above the caption band: its tabs stay clickable. The
  // dockkit keeps two strips (docked and fullscreen); only the one on screen is under test.
  const findVisibleStrip = () => page.evaluate(() => {
    const strip = [...document.querySelectorAll('[data-dockkit-strip][data-window-drag]')]
      .find(candidate => {
        const box = candidate.getBoundingClientRect()
        return box.width > 40 && box.x >= 0 && box.x + 40 <= window.innerWidth && box.bottom > 0
      })
    if (strip === undefined) return null
    const box = strip.getBoundingClientRect()
    // The tabs sit on the strip's LEFT run; the caption cluster owns the strip's far right.
    const hit = document.elementFromPoint(box.x + 24, box.y + box.height / 2)
    return { inside: hit !== null && strip.contains(hit),
      stripBox: Math.round(box.x) + ',' + Math.round(box.y) + ' ' + Math.round(box.width) + 'x' + Math.round(box.height) }
  })
  await page.waitForFunction(() => {
    const strip = [...document.querySelectorAll('[data-dockkit-strip][data-window-drag]')]
      .find(candidate => {
        const box = candidate.getBoundingClientRect()
        return box.width > 40 && box.x >= 0 && box.x + 40 <= window.innerWidth && box.bottom > 0
      })
    return strip !== undefined
  })
  const stripHit = await findVisibleStrip()
  assert.ok(stripHit !== null && stripHit.inside, JSON.stringify(stripHit))
  await page.screenshot({ path: join(screenshots, 'zcode-rightbar-open.png'), animations: 'disabled' })
  await rightbar.click()
  await paneStrip.waitFor({ state: 'hidden' })

  // The permanent workspace tree lives at the bottom of the left sidebar.
  const tree = page.locator('[data-testid="desktop-workspace-tree"]')
  await tree.waitFor({ state: 'visible' })
  // Expand the workspace root: its listing loads through the workspace-files service.
  await tree.locator('.zcTreeRoot').click()
  await page.waitForFunction(() => {
    const body = document.querySelector('[data-testid="desktop-workspace-tree"] .zcWorkspaceTreeBody')
    return body !== null && body.querySelectorAll('.zcTreeRow[data-kind="file"], .zcTreeRow[data-kind="directory"]').length > 0
  })
  await page.screenshot({ path: join(screenshots, 'zcode-workspace-tree.png'), animations: 'disabled' })

  // ── The settings surface goes fullscreen ZCode-style ──
  await page.evaluate(() => window.__nextTestOpenSettings('general'))
  const settingsDialog = page.locator('[data-shortcut-modal="settings"]')
  await settingsDialog.waitFor()

  const dialogBox = await settingsDialog.boundingBox()
  assert.ok(dialogBox !== null, 'the settings dialog must be visible')
  // Fullscreen: the settings cover the whole window, caption band included.
  assert.ok(Math.abs(dialogBox.x) < 1 && Math.abs(dialogBox.width - 1280) < 1, JSON.stringify(dialogBox))
  assert.ok(Math.abs(dialogBox.y) < 1 && Math.abs(dialogBox.height - 840) < 1, JSON.stringify(dialogBox))
  // The caption cluster paints above the fullscreen settings and keeps the window closable.
  const chromeHit = await page.evaluate(() => {
    const button = document.querySelector('[data-dcode-chrome] [data-window-control="close"]')
    const box = button.getBoundingClientRect()
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    return hit !== null && (hit === button || button.contains(hit))
  })
  assert.equal(chromeHit, true, 'the caption cluster must stay clickable over the settings')
  const back = settingsDialog.getByRole('button', { name: /^(返回工作区|Back to workspace)$/ })
  assert.equal(await back.count(), 1)
  const search = settingsDialog.locator('[data-testid="desktop-settings-search"]')
  assert.equal(await search.count(), 1)
  // The settings nav keeps its sections; the search field filters it live.
  // The search field filters the nav live.
  await search.fill('模型')
  await page.waitForFunction(() => {
    const rows = [...document.querySelectorAll('[data-shortcut-modal="settings"] nav button')]
    const hidden = rows.filter(row => row.style.display === 'none')
    return rows.length > 0 && hidden.length > 0 && rows.some(row => row.style.display !== 'none' && /模型/.test(row.textContent ?? ''))
  })
  await search.fill('')
  await page.screenshot({ path: join(screenshots, 'zcode-settings-fullscreen.png'), animations: 'disabled' })
  await back.click()
  await settingsDialog.waitFor({ state: 'hidden' })

  // ── The caption stays usable while the ring, mode pill and session keep working ──
  await modePill.click()
  await page.getByRole('menu', { name: '模式' }).waitFor()
  await page.keyboard.press('Escape')

  // ── Sub-agents: the delegation stack is composed and configurable on the Plugins page ──
  await page.getByRole('button', { name: /^(插件|Plugins)$/ }).click()
  const pluginsPanel = page.locator('[data-dcode-plugin-controls]')
  await pluginsPanel.waitFor()
  const subagentCard = page.getByText('子智能体', { exact: true }).first()
  await subagentCard.waitFor({ timeout: 10_000 })
  await page.screenshot({ path: join(screenshots, 'zcode-plugins-subagent.png'), animations: 'disabled' })

  assert.deepEqual(errors, [], 'no page errors across the whole run')
  assert.deepEqual(await page.evaluate(() => globalThis.__NEXT_TEST_BOOT__.failures), [])
  await page.screenshot({ path: join(screenshots, 'zcode-chrome-final.png'), animations: 'disabled' })
  console.log(`DCode ZCode chrome passed on the ${upstreamVersion} boot branch (${FIXTURE_PLATFORM} fixture): frameless caption with right-sidebar seat, help popover and window controls over a 40px drag band, icon-only brand row, composer context ring left of the model pill, plan-mode decision selector driving /plan, mirrored right-sidebar toggle, the fullscreen ZCode-style settings surface with search and back actions, and the composed sub-agent delegation stack on the Plugins page. Chromium simulates the preload contract; native window movement is not tested here.`)
  console.log(`Screenshots: ${screenshots}`)
} catch (error) {
  console.error(error)
  console.error(diagnostics)
  if (page && !page.isClosed()) {
    mkdirSync(screenshots, { recursive: true })
    await page.screenshot({ path: join(screenshots, 'zcode-chrome-failure.png') }).catch(capture => console.error(capture.message))
    console.error(await page.evaluate(() => ({
      platform: document.documentElement.dataset.platform,
      dialogs: [...document.querySelectorAll('[role="dialog"]')].map(dialog => dialog.getAttribute('aria-label')),
      chrome: document.querySelector('[data-dcode-chrome]') !== null,
      composer: document.querySelector('[data-composer-dock]') !== null,
    })))
  }
  throw error
} finally {
  shortcutPreferences.dispose()
  await browser?.close()
  await host.stop()
  rmSync(home, { recursive: true, force: true })
}
