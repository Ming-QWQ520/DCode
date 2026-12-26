/**
 * ZCode-inspired design tokens for the DCode client surfaces: one injected stylesheet maps the
 * official `--dsw-*` aliases onto the component classes below, so both themes follow the shell.
 * Portalled layers (popovers, confirm masks) repeat the token block because they attach to the
 * document body, outside every `.zcRoot` scope.
 */

export const ZC_STYLE_ID = 'dcode-zcode-styles'

const TOKENS = '--zc-radius:8px;--zc-radius-lg:12px;--zc-border:var(--dsw-alias-border-l2);--zc-surface:var(--dsw-alias-bg-module-platform);--zc-card:var(--dsw-alias-bg-base);--zc-hover:var(--dsw-alias-interactive-bg-hover);--zc-label:var(--dsw-alias-label-primary);--zc-label-subtle:var(--dsw-alias-label-secondary);--zc-label-faint:var(--dsw-alias-label-caption);--zc-primary:var(--dsw-alias-state-business-primary,var(--ds-color-primary,#4c6ef5));--zc-danger:#e03131;--zc-success:#2f9e44'

const CSS = `
.zcRoot{${TOKENS};color:var(--zc-label);font-size:13px;line-height:20px}
.zcRoot *,.zcRoot *::before,.zcRoot *::after{box-sizing:border-box}
.zcPopover,.zcConfirmMask{${TOKENS};color:var(--zc-label);font-size:13px;line-height:20px}
.zcPopover *,.zcConfirmMask *{box-sizing:border-box}

/* Page frame of the model management section. */
.zcPageHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
.zcPageHeadText{min-width:0}
.zcPageTitle{font-size:18px;font-weight:600;line-height:26px;margin:0 0 4px}
.zcPageHeadActions{display:flex;gap:8px;flex:none}
.zcIntro{color:var(--zc-label-subtle);margin:0}
.zcPanel{border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);display:grid;grid-template-columns:232px minmax(0,1fr);min-height:420px;overflow:hidden}
.zcPanelNav{border-right:1px solid var(--zc-border);padding:8px;overflow:auto;display:flex;flex-direction:column;gap:2px}
.zcPanelDetail{padding:16px;overflow:auto}
@media (max-width:767px){.zcPanel{grid-template-columns:56px minmax(0,1fr)}.zcPanelNav .zcNavLabel,.zcPanelNav .zcNavGroup,.zcPanelNav .zcNavEmpty{display:none}}
.zcNavGroup{font-size:12px;font-weight:600;color:var(--zc-label-faint);padding:10px 8px 4px}
.zcNavEmpty{padding:8px;color:var(--zc-label-faint);font-size:12px}
.zcNavItem{display:flex;align-items:center;gap:8px;width:100%;height:34px;padding:0 8px;border-radius:var(--zc-radius);border:1px solid transparent;background:none;color:var(--zc-label);font:inherit;cursor:pointer;text-align:left}
.zcNavItem:hover{border-color:color-mix(in oklab,var(--zc-border) 60%,transparent)}
.zcNavItem[data-selected=true]{border-color:var(--zc-border);background:var(--zc-surface)}
.zcNavLabel{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcDot{width:8px;height:8px;border-radius:999px;flex:none}
.zcDot[data-state=ready]{background:var(--zc-success)}
.zcDot[data-state=warn]{background:#e8b30e}
.zcDot[data-state=off]{background:var(--zc-label-faint)}
.zcDetailHead{display:flex;align-items:center;gap:10px;min-width:0;margin-bottom:16px}
.zcName{font-size:15px;font-weight:600;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcProviderDot{width:18px;height:18px;border-radius:5px;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex:none;text-transform:uppercase}
.zcProviderDotLg{width:28px;height:28px;border-radius:8px;font-size:13px}
.zcButton{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:var(--zc-radius);border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label);font:inherit;cursor:pointer;white-space:nowrap}
.zcButton:hover:not(:disabled){background:var(--zc-hover)}
.zcButton:disabled{opacity:.5;cursor:default}
.zcButton[data-variant=primary]{background:var(--zc-primary);border-color:transparent;color:#fff}
.zcButton[data-variant=ghost]{border-color:transparent;background:none}
.zcButton[data-variant=danger]{color:var(--zc-danger)}
.zcGroup{border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);margin-bottom:12px;overflow:hidden}
.zcGroupHead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--zc-border)}
.zcGroupTitle{font-size:13px;font-weight:600;margin:0}
.zcGroupHint{color:var(--zc-label-subtle);font-size:12px;margin:8px 12px}
.zcFieldRow{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--zc-border)}
.zcFieldRow:last-child{border-bottom:none}
.zcFieldLabel{color:var(--zc-label-subtle);width:120px;flex:none}
.zcFieldValue{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.zcInput{flex:1;min-width:0;height:32px;padding:0 10px;border-radius:var(--zc-radius);border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label);font:inherit}
.zcInput:focus-visible{outline:2px solid var(--zc-primary);outline-offset:-1px}
.zcModelRow{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--zc-border)}
.zcModelRow:last-child{border-bottom:none}
.zcModelName{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcModelId{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--zc-label-subtle);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.zcBadge{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:6px;border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label-subtle);font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap;flex:none}
.zcBadge[data-tone=primary]{border-color:transparent;background:var(--zc-primary);color:#fff}
.zcBadge[data-tone=success]{color:var(--zc-success)}
.zcEmpty{padding:24px 12px;text-align:center;color:var(--zc-label-faint);border:1px dashed var(--zc-border);border-radius:var(--zc-radius)}
.zcNotice{margin:0 0 12px;padding:8px 12px;border-radius:var(--zc-radius);border:1px solid color-mix(in oklab,var(--zc-danger) 30%,transparent);background:color-mix(in oklab,var(--zc-danger) 10%,transparent);color:var(--zc-label)}

/* Composer pills (model selector, permission modes) live inside the docked composer. */
.zcPill{display:inline-flex;align-items:center;gap:4px;height:28px;max-width:240px;padding:0 6px 0 10px;border:none;border-radius:var(--dsw-radius-sm,8px);background:none;color:var(--dsw-alias-label-secondary);font-size:13px;cursor:pointer}
.zcPill:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.zcPill:disabled{color:var(--dsw-alias-label-caption);cursor:default}
.zcPillLabel{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.zcPillChevron{flex:none;opacity:.7}

/* Body-portalled popovers: the docked composer contains its content, so fixed layers attach
   to the document root with their own token scope. */
.zcPopover{position:fixed;z-index:1000;width:300px;max-height:min(430px,calc(100vh - 48px));display:flex;flex-direction:column;border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);box-shadow:0 8px 30px rgb(0 0 0 / 28%);overflow:hidden}
.zcPopoverSearch{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--zc-border);color:var(--zc-label-faint);flex:none}
.zcPopoverInput{flex:1;min-width:0;height:24px;border:none;background:transparent;color:var(--zc-label);font:inherit;outline:none}
.zcPopoverInput::placeholder{color:var(--zc-label-faint)}
.zcPopoverList{overflow:auto;padding:6px;min-height:44px}
.zcPopoverItem{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:4px 8px;border:none;border-radius:var(--zc-radius);background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}
.zcPopoverItem:hover,.zcPopoverItem:focus-visible{background:var(--zc-hover)}
.zcPopoverItem[aria-selected=true]{background:var(--zc-surface)}
.zcPopoverItem:disabled{opacity:.5;cursor:default}
.zcPopoverItemLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcPopoverGroup{font-size:11px;font-weight:600;color:var(--zc-label-faint);padding:8px 8px 2px}
.zcCheck,.zcCheckPlaceholder{flex:none;width:16px;height:16px;display:inline-flex;color:var(--zc-primary)}
.zcPopoverEfforts{border-top:1px solid var(--zc-border);padding:8px 12px;flex:none}
.zcPopoverEffortsLabel{display:block;font-size:11px;font-weight:600;color:var(--zc-label-faint);margin-bottom:6px}
.zcPopoverEffortsRow{display:flex;gap:6px;flex-wrap:wrap}
.zcChip{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:999px;border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label-subtle);font:inherit;font-size:12px;cursor:pointer}
.zcChip:hover:not(:disabled){background:var(--zc-hover)}
.zcChip[aria-pressed=true]{border-color:transparent;background:var(--zc-primary);color:#fff}
.zcChip:disabled{opacity:.5;cursor:default}
.zcPopoverFooter{border-top:1px solid var(--zc-border);padding:4px;flex:none}
.zcPopoverFooter .zcPopoverItem{width:100%;min-height:34px}

/* Permission modes (also portalled). */
.zcModeRow{display:flex;align-items:flex-start;gap:10px;width:100%;padding:8px;border:none;border-radius:var(--zc-radius);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.zcModeRow:hover:not(:disabled){background:var(--zc-hover)}
.zcModeRow[aria-checked=true]{background:var(--zc-surface)}
.zcModeRow:disabled{opacity:.5;cursor:default}
.zcModeRadio{flex:none;width:16px;height:16px;margin-top:2px;border-radius:999px;border:1px solid var(--zc-border);display:inline-flex;align-items:center;justify-content:center}
.zcModeRow[aria-checked=true] .zcModeRadio{border-color:var(--zc-primary);background:var(--zc-primary)}
.zcModeName{font-weight:600;display:flex;align-items:center;gap:6px}
.zcModeBody{color:var(--zc-label-subtle);margin:2px 0 0}
.zcConfirmMask{position:fixed;inset:0;z-index:1100;background:rgb(0 0 0 / 40%);display:flex;align-items:center;justify-content:center;padding:24px}
.zcConfirm{width:min(440px,100%);border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);padding:16px;box-shadow:0 12px 40px rgb(0 0 0 / 24%)}
.zcConfirm h3{margin:0 0 8px;font-size:14px}
.zcConfirm p{color:var(--zc-label-subtle);margin:0 0 12px}
.zcConfirm label{display:flex;gap:8px;align-items:flex-start;color:var(--zc-label-subtle);margin:0 0 12px;cursor:pointer}
.zcConfirmActions{display:flex;justify-content:flex-end;gap:8px}

/* Brand: the whale doubles as the collapse toggle in the expanded row; the collapsed rail
   renders the plain logo inside the official toggle button. Both seats are caption islands:
   they carve themselves out of the top drag strip and sit above it in paint order. */
.zcBrandToggle{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:none;border-radius:var(--dsw-radius-sm,8px);background:none;color:inherit;cursor:pointer;position:relative;z-index:62;-webkit-app-region:no-drag;app-region:no-drag}
/* The hover swap needs a generous target: an invisible ::after extends the hit area beyond
   the 26px mark so the whale is easy to hover and click. */
.zcBrandToggle::after{content:'';position:absolute;inset:-8px;border-radius:12px}
.zcBrandToggle:hover,.zcBrandToggle:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
.zcBrandLogo,.zcBrandChevron{display:inline-flex;align-items:center;justify-content:center}
.zcBrandChevron{display:none}
.zcBrandToggle:hover .zcBrandLogo,.zcBrandToggle:focus-visible .zcBrandLogo{display:none}
.zcBrandToggle:hover .zcBrandChevron,.zcBrandToggle:focus-visible .zcBrandChevron{display:inline-flex}
html[data-platform="win32"] button[data-sidebar-toggle],html[data-platform="linux"] button[data-sidebar-toggle]{position:relative;z-index:62;-webkit-app-region:no-drag;app-region:no-drag}

/* Self-made caption (Windows and Linux): ZCode's cluster at the page's top-right — the
   right-sidebar seat, the help popover trigger, and the window controls in one row. */
.zcChrome{position:fixed;top:0;right:0;z-index:61;height:40px;display:flex;align-items:center;gap:2px;padding:0 4px;-webkit-app-region:no-drag;app-region:no-drag}
.zcChromeButton{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.zcChromeButton:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.zcChromeButton:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.zcChromeHelp{font-size:15px;font-weight:500}
.zcChromeHelp[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.zcChromeClose:hover{background:#e03131;color:#fff}
.zcHelpPopover{width:220px}
.zcHelpHead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:10px 12px 8px;border-bottom:1px solid var(--zc-border);margin-bottom:4px}
.zcHelpName{font-weight:600;font-size:13px}
.zcHelpVersion{color:var(--zc-label-faint);font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
/* Full-height caption band: the whole top strip drags like ZCode's title bar, minus the
   interactive islands above it. */
.zcDragStrip{position:fixed;top:0;left:0;right:0;height:40px;z-index:59;-webkit-app-region:drag;app-region:drag}
/* The page-drawn caption keeps the frame's own conventions on the frameless platforms: overlays
   and dialogs clear the 40px caption band, and full-page panels (Plugins, Tasks) pad their
   headers below it exactly as the shipped layout does for the macOS strip. */
html[data-platform="win32"] [data-plugin-panel] [data-window-drag],
html[data-platform="linux"] [data-plugin-panel] [data-window-drag]{padding-top:40px}
html[data-platform="win32"] [data-testid="task-manager-page"] > div > div > div > :first-child,
html[data-platform="linux"] [data-testid="task-manager-page"] > div > div > div > :first-child{padding-top:40px}
/* The right dock column pads below the caption band (like every full-page panel) so its tab
   strip starts beneath the caption cluster instead of underneath it, and paints above the
   band for its own drag handles. */
html[data-platform="win32"] [data-rightbar-col],html[data-platform="linux"] [data-rightbar-col]{position:relative;z-index:60}
/* The shell overlay layer sits above the lifted dock column so the caption cluster keeps
   working when the dock's tab strip reaches the top-right; the layer itself never
   intercepts clicks (pointer-events:none), only its interactive children do. */
[data-shell-overlay]{z-index:61}
/* The caption owns the right-sidebar seat on the frameless platforms: hide the official header
   toggle (the mirrored cluster button carries the same accessible name) instead of parking it
   beside the window controls. */
html[data-platform="linux"] [aria-label="打开右侧边栏"]:not(.zcChromeButton),html[data-platform="linux"] [aria-label="Open right sidebar"]:not(.zcChromeButton),html[data-platform="linux"] [aria-label="收起右侧边栏"]:not(.zcChromeButton),html[data-platform="linux"] [aria-label="Collapse right sidebar"]:not(.zcChromeButton),
html[data-platform="win32"] [aria-label="打开右侧边栏"]:not(.zcChromeButton),html[data-platform="win32"] [aria-label="Open right sidebar"]:not(.zcChromeButton),html[data-platform="win32"] [aria-label="收起右侧边栏"]:not(.zcChromeButton),html[data-platform="win32"] [aria-label="Collapse right sidebar"]:not(.zcChromeButton){display:none}

/* Context ring: the composer's circular gauge seated left of the model selector. The official
   dock meter moves out of the way: the ZCode ring replaces it in the trailing controls. */
[data-composer-dock] [class$="_trigger"]{display:none}
.zcRing{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 6px;border:none;border-radius:var(--dsw-radius-sm,8px);background:none;color:var(--dsw-alias-label-secondary);font-size:12px;font-variant-numeric:tabular-nums;cursor:pointer}
.zcRing:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.zcRingGauge{flex:none}
.zcRingTrack{stroke:var(--dsw-alias-border-l2)}
.zcRingFill{stroke:var(--dsw-alias-state-business-primary,var(--ds-color-primary,#4c6ef5))}
.zcRing[data-percent="100"] .zcRingFill,.zcRing[data-percent]:not([data-percent="0"]) .zcRingFill{stroke:var(--zc-danger)}
.zcRingLabel{line-height:1}
.zcRingPopover{width:240px;padding-bottom:4px}
.zcRingPopoverHead{display:flex;align-items:center;justify-content:space-between;padding:10px 12px 4px;font-size:12px;color:var(--zc-label-subtle)}
.zcRingPopoverPercent{font-weight:600;font-size:14px;color:var(--zc-label)}
.zcRingPopoverFigures{margin:0 12px 8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:var(--zc-label)}

/* Settings surface: the official dialog goes fullscreen ZCode-style — it covers the whole
   window (the caption band included), a wide left column carries the back button, search and
   section nav, and the section content fills the rest. While it is open the caption cluster
   paints above the overlay so the window stays closable, and the drag band steps aside. */
[data-shortcut-modal="settings"]{position:fixed;inset:0 0 0 0;transform:none;width:auto;height:auto;max-width:none;max-height:none;border-radius:0;box-shadow:none;grid-template-columns:264px minmax(0,1fr)}
html[data-platform="darwin"] [data-shortcut-modal="settings"]{inset:38px 0 0 0}
html:has([data-shortcut-modal="settings"]) [data-shell-overlay]{z-index:1002}
html:has([data-shortcut-modal="settings"]) .zcChrome{z-index:1002}
html:has([data-shortcut-modal="settings"]) .zcDragStrip{display:none}
/* The official header row (native actions and close) keeps clear of the caption cluster. */
html[data-platform="win32"] [data-shortcut-modal="settings"] > div:nth-child(3),
html[data-platform="linux"] [data-shortcut-modal="settings"] > div:nth-child(3){padding-top:44px}
[data-shortcut-modal="settings"] > div:first-child{padding:10px 12px 4px}
[data-shortcut-modal="settings"] > nav{padding:6px 8px}
[data-shortcut-modal="settings"] nav button{height:36px;border-radius:var(--zc-radius);font-size:13px}
[data-shortcut-modal="settings"] > div:last-child{padding:20px 28px 28px;overflow:auto}
.zcSettingsHead{display:flex;flex-direction:column;gap:8px;padding:6px 4px}
.zcSettingsBack{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;height:30px;padding:0 10px;border:none;border-radius:var(--zc-radius);background:none;color:var(--zc-label);font:inherit;font-size:13px;cursor:pointer}
.zcSettingsBack:hover{background:var(--zc-hover)}
.zcSettingsSearch{display:flex;align-items:center;gap:8px;height:30px;padding:0 8px;border-radius:var(--zc-radius);border:1px solid var(--zc-border);color:var(--zc-label-faint)}
.zcSettingsSearch:focus-within{outline:2px solid var(--zc-primary);outline-offset:-1px}
.zcSettingsSearchInput{flex:1;min-width:0;height:24px;border:none;background:transparent;color:var(--zc-label);font:inherit;font-size:12px;outline:none}
.zcSettingsSearchInput::placeholder{color:var(--zc-label-faint)}

/* Workspace tree: the permanent left-column file explorer. */
.zcWorkspaceTreeHost{flex:none;order:2;margin-top:auto}
.zcWorkspaceTree{border-top:1px solid var(--zc-border);background:var(--zc-card)}
.zcWorkspaceTreeHead{display:flex;align-items:center;gap:6px;width:100%;height:34px;padding:0 10px;border:none;background:none;color:var(--zc-label);font:inherit;font-size:12px;font-weight:600;cursor:pointer;text-align:left}
.zcWorkspaceTreeHead:hover{background:var(--zc-hover)}
.zcWorkspaceTreeTitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcWorkspaceTree[data-collapsed=true] .zcWorkspaceTreeHead .zcTreeChevron{transform:rotate(0deg)}
.zcWorkspaceTree[data-collapsed=false] .zcWorkspaceTreeHead .zcTreeChevron{transform:rotate(90deg)}
.zcWorkspaceTreeBody{max-height:280px;overflow:auto;padding:0 6px 8px}
.zcTreeRow{display:flex;align-items:center;gap:4px;width:100%;min-height:28px;padding:0 8px;border:none;border-radius:var(--zc-radius);background:none;color:var(--zc-label);font:inherit;font-size:13px;cursor:pointer;text-align:left}
.zcTreeRow:hover{background:var(--zc-hover)}
.zcTreeRow[data-kind=directory] .zcTreeChevron{flex:none;transition:transform 120ms ease}
.zcTreeRow[data-kind=directory][data-expanded=true] .zcTreeChevron{transform:rotate(90deg)}
.zcTreeRoot .zcTreeChevron{transform:rotate(90deg)}
.zcTreeName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcTreeGlyph{flex:none;width:12px;height:12px;border-radius:3px;border:1.5px solid var(--zc-label-faint)}
.zcTreePending{color:var(--zc-label-faint);cursor:default;min-height:24px}
.zcTreePending:hover{background:none}
.zcWorkspaceTree:not([data-collapsed=true]) .zcWorkspaceTreeHead .zcTreeChevron{transform:rotate(90deg)}
`

/** Install the shared stylesheet once per document. */
export function installZcStyles(): void {
  if (document.getElementById(ZC_STYLE_ID) !== null) return
  const style = document.createElement('style')
  style.id = ZC_STYLE_ID
  style.textContent = CSS
  document.head.append(style)
}
