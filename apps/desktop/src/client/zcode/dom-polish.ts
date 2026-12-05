/**
 * DOM polish over the compiled official frontend: hide the hero "预览版/Preview" badge, remove
 * the account menu's feedback entry, and hide the shipped in-sidebar collapse toggle only while
 * the sidebar is expanded (the whale brand mark owns that affordance; the collapsed rail keeps
 * the official toggle because it is the whale's seat there). Pure predicates over a root
 * element keep this testable without a live shell.
 */

/** Sidebar-toggle aria labels the shipped bundle uses, every locale it ships. */
const SIDEBAR_TOGGLE_LABELS = new Set(['收起侧边栏', '打开侧边栏', 'Collapse sidebar', 'Open sidebar'])

/** Account-menu feedback labels, zh and en. */
const FEEDBACK_LABELS = new Set(['意见反馈', 'Contact us', 'Contact Us', 'Send feedback', '反馈'])

/** Whether one element's accessible name is in a label set. */
function matchesLabel(element: Element, labels: ReadonlySet<string>): boolean {
  const label = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''
  return labels.has(label)
}

/** Hide the hero preview badge: any element whose generated class ends in `previewBadge`. */
export function hidePreviewBadges(root: ParentNode): number {
  let hidden = 0
  for (const element of root.querySelectorAll<HTMLElement>('[class*="previewBadge"]')) {
    if (element.dataset.dcodeHidden === 'true') continue
    element.dataset.dcodeHidden = 'true'
    element.style.display = 'none'
    hidden++
  }
  return hidden
}

/** Remove the account menu's feedback items; returns how many were removed. */
export function removeFeedbackItems(root: ParentNode): number {
  const rows = new Set<HTMLElement>()
  // Menus portal into the document; scanning their roots keeps the pass proportional to open
  // popups instead of the whole document on every mutation.
  for (const menu of root.querySelectorAll<HTMLElement>('[role="menu"]')) {
    for (const element of menu.querySelectorAll<HTMLElement>('[role="menuitem"], button')) {
      if (element.closest('[data-dcode-desktop-settings]') !== null) continue
      if (!matchesLabel(element, FEEDBACK_LABELS)) continue
      const row = (element.closest('[role="menuitem"]') ?? element) as HTMLElement
      if (row.isConnected) rows.add(row)
    }
  }
  for (const row of rows) row.remove()
  return rows.size
}

/**
 * Hide the shipped in-sidebar collapse toggle while the sidebar is EXPANDED — the whale brand
 * mark owns the collapse affordance there. The collapsed rail is the opposite: its toggle
 * button is the whale seat at the rail's top (the official markup swaps the mark for a panel
 * glyph on hover), so it stays visible, and a toggle hidden before the collapse is restored.
 * The leading-seat opener beside the traffic lights (`[data-sidebar-opener]`) is never touched.
 */
export function hideSidebarToggles(root: ParentNode): number {
  let changed = 0
  for (const element of root.querySelectorAll<HTMLElement>('button[aria-label], [role="button"][aria-label]')) {
    if (!SIDEBAR_TOGGLE_LABELS.has(element.getAttribute('aria-label') ?? '')) continue
    if (element.closest('[data-sidebar-opener]') !== null) continue
    // The layout frame marks itself `data-sidebar-collapsed` while the sidebar is closed; the
    // rail toggle lives inside it and must stay (or become) visible.
    const collapsed = element.closest('[data-sidebar-collapsed]') !== null
    if (collapsed) {
      if (element.dataset.dcodeHidden === 'true') {
        delete element.dataset.dcodeHidden
        element.style.removeProperty('display')
        changed++
      }
      continue
    }
    if (element.dataset.dcodeHidden === 'true') continue
    element.dataset.dcodeHidden = 'true'
    element.style.display = 'none'
    changed++
  }
  return changed
}

/**
 * Observe the document and apply every polish rule as the official shell renders.
 * @param root - Document to observe.
 * @param platform - Platforms whose sidebar toggle moved into the whale logo.
 * @returns Disposer that disconnects the observer.
 */
export function installDomPolish(root: Document): () => void {
  const apply = (): void => {
    hidePreviewBadges(root.body)
    removeFeedbackItems(root.body)
    hideSidebarToggles(root.body)
  }
  apply()
  // Streaming chat mutates the document constantly; coalesce mutation batches into one pass.
  let queued = false
  const schedule = (): void => {
    if (queued) return
    queued = true
    queueMicrotask(() => { queued = false; apply() })
  }
  const observer = new MutationObserver(schedule)
  observer.observe(root.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] })
  return () => { observer.disconnect() }
}
