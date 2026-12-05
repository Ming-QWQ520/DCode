/**
 * ZCode-inspired design tokens for the DCode client surfaces: one injected stylesheet maps the
 * official `--dsw-*` aliases onto the component classes below, so both themes follow the shell.
 */

export const ZC_STYLE_ID = 'dcode-zcode-styles'

const CSS = `
.zcRoot{--zc-radius:10px;--zc-radius-lg:12px;--zc-border:var(--dsw-alias-border-l2);--zc-surface:var(--dsw-alias-bg-module-platform);--zc-card:var(--dsw-alias-bg-base);--zc-hover:var(--dsw-alias-interactive-bg-hover);--zc-label:var(--dsw-alias-label-primary);--zc-label-subtle:var(--dsw-alias-label-secondary);--zc-label-faint:var(--dsw-alias-label-caption);--zc-primary:var(--dsw-alias-state-business-primary,var(--ds-color-primary,#4c6ef5));--zc-danger:var(--dsw-alias-state-danger,#e03131);--zc-success:#2f9e44;color:var(--zc-label);font-size:13px;line-height:20px}
.zcRoot *,.zcRoot *::before,.zcRoot *::after{box-sizing:border-box}
.zcPanel{border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);display:grid;grid-template-columns:224px minmax(0,1fr);min-height:420px;overflow:hidden}
.zcPanelNav{border-right:1px solid var(--zc-border);padding:8px;overflow:auto;display:flex;flex-direction:column;gap:2px}
.zcPanelDetail{padding:16px;overflow:auto}
@media (max-width:767px){.zcPanel{grid-template-columns:56px minmax(0,1fr)}.zcPanelNav .zcNavLabel,.zcPanelNav .zcNavGroup{display:none}}
.zcNavGroup{font-size:12px;font-weight:600;color:var(--zc-label-faint);padding:10px 8px 4px}
.zcNavItem{display:flex;align-items:center;gap:8px;width:100%;height:32px;padding:0 8px;border-radius:var(--zc-radius);border:1px solid transparent;background:none;color:var(--zc-label);font:inherit;cursor:pointer;text-align:left}
.zcNavItem:hover{border-color:color-mix(in oklab,var(--zc-border) 60%,transparent)}
.zcNavItem[data-selected=true]{border-color:var(--zc-border);background:var(--zc-surface)}
.zcNavLogo{width:16px;height:16px;border-radius:5px;background:var(--zc-primary);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex:none;text-transform:uppercase}
.zcNavLabel{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcDot{width:8px;height:8px;border-radius:999px;flex:none;margin-left:auto}
.zcDot[data-state=ready]{background:var(--zc-success)}
.zcDot[data-state=warn]{background:#e8b30e}
.zcDot[data-state=off]{background:var(--zc-label-faint)}
.zcHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.zcHeaderTitle{display:flex;align-items:center;gap:10px;min-width:0}
.zcName{font-size:15px;font-weight:600;margin:0}
.zcIntro{color:var(--zc-label-subtle);margin:0 0 12px}
.zcButton{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:var(--zc-radius);border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label);font:inherit;cursor:pointer;white-space:nowrap}
.zcButton:hover:not(:disabled){background:var(--zc-hover)}
.zcButton:disabled{opacity:.5;cursor:default}
.zcButton[data-variant=primary]{background:var(--zc-primary);border-color:transparent;color:#fff}
.zcButton[data-variant=ghost]{border-color:transparent;background:none}
.zcButton[data-variant=danger]{color:var(--zc-danger)}
.zcGroup{border:1px solid var(--zc-border);border-radius:var(--zc-radius);background:var(--zc-card);margin-bottom:12px;overflow:hidden}
.zcGroupHead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--zc-border)}
.zcGroupTitle{font-size:13px;font-weight:600;margin:0}
.zcFieldRow{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--zc-border)}
.zcFieldRow:last-child{border-bottom:none}
.zcFieldLabel{color:var(--zc-label-subtle);width:120px;flex:none}
.zcFieldValue{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.zcInput{flex:1;min-width:0;height:30px;padding:0 10px;border-radius:var(--zc-radius);border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label);font:inherit}
.zcInput:focus-visible{outline:2px solid var(--zc-primary);outline-offset:-1px}
.zcModelRow{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--zc-border)}
.zcModelRow:last-child{border-bottom:none}
.zcModelId{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.zcBadge{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:6px;border:1px solid var(--zc-border);background:var(--zc-surface);color:var(--zc-label-subtle);font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap}
.zcBadge[data-tone=primary]{border-color:transparent;background:var(--zc-primary);color:#fff}
.zcBadge[data-tone=success]{color:var(--zc-success)}
.zcEmpty{padding:24px 12px;text-align:center;color:var(--zc-label-faint);border:1px dashed var(--zc-border);border-radius:var(--zc-radius)}
.zcNotice{margin:0 0 12px;padding:8px 12px;border-radius:var(--zc-radius);border:1px solid color-mix(in oklab,var(--zc-danger) 30%,transparent);background:color-mix(in oklab,var(--zc-danger) 10%,transparent);color:var(--zc-label)}
.zcPopover{position:fixed;z-index:70;width:288px;max-height:min(420px,calc(100vh - 96px));display:flex;flex-direction:column;border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);box-shadow:0 12px 40px rgb(0 0 0 / 24%);overflow:hidden;color:var(--zc-label)}
.zcPopoverSearch{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--zc-border)}
.zcPopoverList{overflow:auto;padding:4px}
.zcPopoverItem{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:4px 8px;border:none;border-radius:var(--zc-radius);background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}
.zcPopoverItem:hover,.zcPopoverItem:focus-visible{background:var(--zc-hover)}
.zcPopoverItem[aria-selected=true]{background:var(--zc-surface)}
.zcPopoverItemLabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zcPopoverGroup{font-size:11px;font-weight:600;color:var(--zc-label-faint);padding:8px 8px 2px;text-transform:uppercase;letter-spacing:.04em}
.zcPopoverFooter{border-top:1px solid var(--zc-border);padding:4px}
.zcPopoverFooter .zcPopoverItem{width:100%;min-height:34px}
.zcTrigger{display:inline-flex;align-items:center;gap:4px;height:28px;max-width:360px;padding:0 6px 0 8px;border:none;border-radius:var(--zc-radius);background:none;color:var(--zc-label-subtle);font-size:13px;cursor:pointer}
.zcTrigger:hover:not(:disabled){background:var(--zc-hover)}
.zcTrigger:disabled{color:var(--zc-label-faint);cursor:default}
.zcTriggerLabel{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.zcModeRow{display:flex;align-items:flex-start;gap:10px;width:100%;padding:8px;border:none;border-radius:var(--zc-radius);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.zcModeRow:hover:not(:disabled){background:var(--zc-hover)}
.zcModeRow[aria-checked=true]{background:var(--zc-surface)}
.zcModeRow:disabled{opacity:.5;cursor:default}
.zcModeRadio{flex:none;width:16px;height:16px;margin-top:2px;border-radius:999px;border:1px solid var(--zc-border);display:inline-flex;align-items:center;justify-content:center}
.zcModeRow[aria-checked=true] .zcModeRadio{border-color:var(--zc-primary);background:var(--zc-primary)}
.zcModeName{font-weight:600;display:flex;align-items:center;gap:6px}
.zcModeBody{color:var(--zc-label-subtle);margin:2px 0 0}
.zcConfirmMask{position:fixed;inset:0;z-index:80;background:rgb(0 0 0 / 40%);display:flex;align-items:center;justify-content:center;padding:24px}
.zcConfirm{width:min(440px,100%);border:1px solid var(--zc-border);border-radius:var(--zc-radius-lg);background:var(--zc-card);padding:16px;box-shadow:0 12px 40px rgb(0 0 0 / 24%)}
.zcConfirm h3{margin:0 0 8px;font-size:14px}
.zcConfirm p{color:var(--zc-label-subtle);margin:0 0 12px}
.zcConfirm label{display:flex;gap:8px;align-items:flex-start;color:var(--zc-label-subtle);margin:0 0 12px;cursor:pointer}
.zcConfirmActions{display:flex;justify-content:flex-end;gap:8px}
.zcBrandToggle{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:none;border-radius:var(--zc-radius);background:none;color:inherit;cursor:pointer}
.zcBrandToggle:hover,.zcBrandToggle:focus-visible{background:var(--zc-hover)}
.zcBrandLogo,.zcBrandChevron{display:inline-flex;align-items:center;justify-content:center}
.zcBrandChevron{display:none}
.zcBrandToggle:hover .zcBrandLogo,.zcBrandToggle:focus-visible .zcBrandLogo{display:none}
.zcBrandToggle:hover .zcBrandChevron,.zcBrandToggle:focus-visible .zcBrandChevron{display:inline-flex}
.zcChrome{position:fixed;top:8px;right:8px;z-index:60;display:flex;align-items:center;gap:2px;-webkit-app-region:no-drag;app-region:no-drag}
.zcChromeButton{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:none;border-radius:var(--zc-radius);background:transparent;color:var(--zc-label-subtle);cursor:pointer}
.zcChromeButton:hover{background:var(--zc-hover);color:var(--zc-label)}
.zcChromeSpacer{width:135px;flex:none;pointer-events:none}
.zcDragStrip{position:fixed;top:0;left:0;right:0;height:4px;z-index:59;-webkit-app-region:drag;app-region:drag}
html[data-platform="linux"] [aria-label="打开右侧边栏"],html[data-platform="linux"] [aria-label="Open right sidebar"],html[data-platform="linux"] [aria-label="收起右侧边栏"],html[data-platform="linux"] [aria-label="Collapse right sidebar"]{margin-right:110px}
`

/** Install the shared stylesheet once per document. */
export function installZcStyles(): void {
  if (document.getElementById(ZC_STYLE_ID) !== null) return
  const style = document.createElement('style')
  style.id = ZC_STYLE_ID
  style.textContent = CSS
  document.head.append(style)
}
