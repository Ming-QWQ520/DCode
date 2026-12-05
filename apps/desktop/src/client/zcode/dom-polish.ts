/**
 * DOM polish over the compiled official frontend: hide the hero "预览版/Preview" badge, remove
 * the account menu's feedback entry, and hide the shipped in-sidebar collapse toggle on the
 * platforms whose toggle moved into the whale logo. Pure predicates over a root element keep
 * this testable without a live shell.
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
 * Hide the shipped in-sidebar collapse toggle; the leading-seat opener beside the traffic lights
 * (`[data-sidebar-opener]`) stays visible, because that is the collapsed control on macOS.
 */
export function hideSidebarToggles(root: ParentNode): number {
  let hidden = 0
  for (const element of root.querySelectorAll<HTMLElement>('button[aria-label], [role="button"][aria-label]')) {
    if (!SIDEBAR_TOGGLE_LABELS.has(element.getAttribute('aria-label') ?? '')) continue
    if (element.closest('[data-sidebar-opener]') !== null) continue
    if (element.dataset.dcodeHidden === 'true') continue
    element.dataset.dcodeHidden = 'true'
    element.style.display = 'none'
    hidden++
  }
  return hidden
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
