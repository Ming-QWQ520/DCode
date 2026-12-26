/**
 * ZCode-style workspace file tree: a permanent section at the bottom of the left sidebar.
 * Follows the active session (the uiWorkspace selection store), lists directories through
 * the Host's workspace-files service, and opens file previews in the dock through the
 * sidebarRight controller. The section survives every sidebar render by re-anchoring its
 * own container above the sidebar footer.
 */

import { useEffect, useRef, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import type { Context } from '@deepseek-ai/cordis'
import { zcTranslate } from './locale.ts'
import { registerWithInjectedProps } from './shell.ts'
import { useStoreSnapshot, zcRemote, type ZcSnapshotStore } from './services.ts'

/** The uiWorkspace selection snapshot: the session currently on screen. */
interface WorkspaceSelection {
  readonly sessionId?: string
}

/** One entry of a workspace directory listing. */
interface WorkspaceEntry {
  readonly name: string
  readonly type: 'file' | 'directory' | 'other'
  readonly size?: number
}

interface DirectoryListing {
  readonly path: string
  readonly entries: readonly WorkspaceEntry[]
  readonly truncated?: boolean
}

/** Session summary fields the tree reads off the sessions list store. */
interface SessionSummary {
  readonly cwd?: string
}

const FILE_ADDRESS_PREFIX = 'dsh-resource://file/'
const encodeSegment = (segment: string): string => encodeURIComponent(segment).replace(/%3A/gi, ':')
const encodePath = (path: string): string => path.split('/').map(encodeSegment).join('/')

/** The dock resource address of a session file, matching the official files package. */
export function sessionFileAddress(sessionId: string, path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
  return `${FILE_ADDRESS_PREFIX}session/${encodeSegment(sessionId)}/${encodePath(normalized)}`
}

/** Sort entries directories-first, then case-insensitively by name. */
export function sortEntries(entries: readonly WorkspaceEntry[]): readonly WorkspaceEntry[] {
  return [...entries].sort((left, right) => {
    const directoryDelta = Number(right.type === 'directory') - Number(left.type === 'directory')
    if (directoryDelta !== 0) return directoryDelta
    return left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
  })
}

/** Build the workspace tree host: a container anchored above the sidebar footer. */
export function ensureWorkspaceTreeHost(documentRoot: Document): HTMLElement {
  let container = documentRoot.querySelector<HTMLElement>('.zcWorkspaceTreeHost')
  if (container === null) {
    container = documentRoot.createElement('div')
    container.className = 'zcWorkspaceTreeHost'
    container.dataset.zcWorkspaceTree = ''
  }
  const footer = documentRoot.querySelector('[data-slot="sidebar.footer.action"]')
  // The footer slot lives inside a flex-row actions band; the tree belongs one level above
  // it, as a full-width section of the sidebar column.
  const actionsRow = footer?.parentElement
  const parent = actionsRow?.parentElement ?? documentRoot.querySelector('[data-slot="sidebar"]')?.parentElement
  if (parent !== null && parent !== undefined && container.parentElement !== parent) {
    if (actionsRow !== null && actionsRow !== undefined && actionsRow.parentElement === parent) parent.insertBefore(container, actionsRow)
    else parent.append(container)
  }
  return container
}

interface TreeProps {
  readonly ctx: Context
  readonly language: string
}

interface RowProps extends TreeProps {
  readonly sessionId: string
  readonly depth: number
  readonly name: string
  readonly path: string
  readonly type: WorkspaceEntry['type']
  readonly expanded: ReadonlySet<string>
  onToggle(path: string): void
  onOpenFile(path: string): void
}

/** One row of the tree: a lazily-listed directory or an openable file. */
function TreeRow({ ctx, language, sessionId, depth, name, path, type, expanded, onToggle, onOpenFile }: RowProps): ReactElement {
  const zt = zcTranslate(language)
  const isDirectory = type === 'directory'
  const open = expanded.has(path)
  const [children, setChildren] = useState<readonly WorkspaceEntry[] | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!isDirectory || !open || children !== undefined) return
    let disposed = false
    void zcRemote(ctx).workspaceFiles.list(sessionId, path).then(result => {
      if (disposed) return
      if (result.ok) setChildren(sortEntries(result.value.entries))
      else setFailed(true)
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => { disposed = true }
  }, [ctx, sessionId, path, isDirectory, open, children])
  const indent = { paddingLeft: `${8 + depth * 14}px` }
  if (!isDirectory) {
    return <button type="button" className="zcTreeRow" data-kind="file" style={indent}
      onClick={() => { onOpenFile(path) }}>
      <span className="zcTreeGlyph" aria-hidden="true" />
      <span className="zcTreeName">{name}</span>
    </button>
  }
  return <>
    <button type="button" className="zcTreeRow" data-kind="directory" data-expanded={open}
      style={indent} aria-expanded={open} onClick={() => { onToggle(path) }}>
      <svg className="zcTreeChevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
      <span className="zcTreeName">{name}</span>
    </button>
    {open && (failed && children === undefined
      ? <div className="zcTreeRow zcTreePending" style={{ paddingLeft: `${22 + depth * 14}px` }}>{zt('zc.tree.failed')}</div>
      : children === undefined
        ? <div className="zcTreeRow zcTreePending" style={{ paddingLeft: `${22 + depth * 14}px` }}>{zt('zc.tree.loading')}</div>
        : children.length === 0
          ? <div className="zcTreeRow zcTreePending" style={{ paddingLeft: `${22 + depth * 14}px` }}>{zt('zc.tree.empty')}</div>
          : children.map(entry => {
              const childPath = path === '' ? entry.name : `${path}/${entry.name}`
              return <TreeRow key={childPath} ctx={ctx} language={language} sessionId={sessionId}
                depth={depth + 1} name={entry.name} path={childPath} type={entry.type} expanded={expanded}
                onToggle={onToggle} onOpenFile={onOpenFile} />
            }))}
  </>
}

/**
 * The permanent left-column section: a collapsible header, then the tree of the active
 * session's workspace root. Renders nothing until a session with a workspace exists.
 */
export function ZcWorkspaceTree({ ctx, language }: TreeProps): ReactElement {
  const zt = zcTranslate(language)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('zc.tree.collapsed') === 'true')
  const [expanded, setExpanded] = useState<readonly string[]>([])
  const [listing, setListing] = useState<DirectoryListing | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const selection = useStoreSnapshot((ctx as unknown as { uiWorkspace?: { selection?: ZcSnapshotStore<WorkspaceSelection> } }).uiWorkspace?.selection)
  const sessionsList = useStoreSnapshot(ctx.sessions.list as unknown as ZcSnapshotStore<{ readonly byId: Record<string, SessionSummary> }>)
  const sessionId = typeof selection?.sessionId === 'string' ? selection.sessionId : undefined
  const cwd = sessionId === undefined ? undefined : sessionsList?.byId[sessionId]?.cwd
  const containerRef = useRef(ctx)
  containerRef.current = ctx

  useEffect(() => { localStorage.setItem('zc.tree.collapsed', String(collapsed)) }, [collapsed])

  // The root listing follows the active session.
  useEffect(() => {
    setListing(undefined); setFailed(false); setExpanded([])
    if (sessionId === undefined) return
    let disposed = false
    void zcRemote(containerRef.current).workspaceFiles.list(sessionId, '.').then(result => {
      if (disposed) return
      if (result.ok) setListing(result.value)
      else { console.warn(`[zc-tree] root list failed: ${result.error.code} ${result.error.message}`); setFailed(true) }
    }).catch(error => { console.warn(`[zc-tree] root list threw: ${String(error)}`); if (!disposed) setFailed(true) })
    return () => { disposed = true }
  }, [sessionId])

  const toggle = (path: string): void => {
    setExpanded(current => current.includes(path) ? current.filter(entry => entry !== path) : [...current, path])
  }
  const openFile = (path: string): void => {
    if (sessionId === undefined) return
    try {
      const sidebarRight = (containerRef.current as unknown as { sidebarRight?: { openResource?(address: string): unknown } }).sidebarRight
      sidebarRight?.openResource?.(sessionFileAddress(sessionId, path))
    } catch {
      // The dock may not be mounted for this session yet; the click stays inert.
    }
  }

  return <section className="zcWorkspaceTree" data-testid="desktop-workspace-tree" data-collapsed={collapsed}
    aria-label={zt('zc.tree.title')}>
    <button type="button" className="zcWorkspaceTreeHead" onClick={() => { setCollapsed(value => !value) }}
      aria-expanded={!collapsed}>
      <svg className="zcTreeChevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
      <span className="zcWorkspaceTreeTitle">{zt('zc.tree.title')}</span>
    </button>
    {!collapsed && <div className="zcWorkspaceTreeBody">
      {sessionId === undefined || cwd === undefined
        ? <div className="zcTreeRow zcTreePending">{zt('zc.tree.noSession')}</div>
        : failed
          ? <div className="zcTreeRow zcTreePending">{zt('zc.tree.failed')}</div>
          : <>
              <button type="button" className="zcTreeRow zcTreeRoot" data-kind="directory" data-expanded={expanded.includes('')}
                onClick={() => { toggle('') }}>
                <svg className="zcTreeChevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                <span className="zcTreeName">{zt('zc.tree.root')}</span>
              </button>
              {expanded.includes('') && (listing === undefined
                ? <div className="zcTreeRow zcTreePending" style={{ paddingLeft: '22px' }}>{zt('zc.tree.loading')}</div>
                : listing.entries.length === 0
                  ? <div className="zcTreeRow zcTreePending" style={{ paddingLeft: '22px' }}>{zt('zc.tree.empty')}</div>
                  : sortEntries(listing.entries).map(entry => <TreeRow key={entry.name} ctx={containerRef.current}
                      language={language} sessionId={sessionId} depth={1} name={entry.name} path={entry.name}
                      type={entry.type} expanded={new Set(expanded)} onToggle={toggle} onOpenFile={openFile} />))}
            </>}
    </div>}
  </section>
}

/**
 * Register the tree as a shell overlay: the occupant portals its section into the left
 * sidebar, re-anchoring above the footer as the sidebar renders and re-renders.
 */
export function registerWorkspaceTree(ctx: Context, language: () => string): () => void {
  return ctx.slots.inject('shell.overlay', () => registerWithInjectedProps(ctx,
    { name: 'shell.overlay', id: 'dcode-workspace-tree', order: 40, locale: 'zcode' },
    () => ({ ctx, language: language() }),
    WorkspaceTreeHost as unknown as (props: never) => ReactElement))
}

function WorkspaceTreeHost({ ctx, language }: TreeProps): ReactElement {
  const containerRef = useRef<HTMLElement | undefined>(undefined)
  const [, bump] = useState(0)
  useEffect(() => {
    const anchor = (): void => {
      const next = ensureWorkspaceTreeHost(document)
      if (containerRef.current !== next) {
        containerRef.current = next
        bump(value => value + 1)
      }
    }
    anchor()
    const observer = new MutationObserver(anchor)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => { observer.disconnect() }
  }, [])
  useEffect(() => () => { document.querySelector('.zcWorkspaceTreeHost')?.remove() }, [])
  const container = containerRef.current
  return container === undefined ? <></> : createPortal(<ZcWorkspaceTree ctx={ctx} language={language} />, container)
}
