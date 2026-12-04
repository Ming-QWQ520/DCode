/** Shared by the official Plugins page and the in-app permission dialog. */
const STYLES = `
/* The slot anchor uses display:contents, so the page's direct-child width does not reach this flex item. */
.dcodePluginControls { box-sizing: border-box; width: 100%; max-width: 960px; min-width: 0; display: grid; gap: 32px; color: var(--dsw-alias-label-primary); }
.dcodePluginControls .dcodeDesktopSettingsGroup { padding-top: 0; border-top: 0; gap: 12px; }
.dcodePluginControls h3 { font-size: 14px; line-height: 22px; font-weight: 500; }
.dcodePluginControls .dcodeDesktopSettingsHint,
.dcodePluginControls .dcodeDesktopSettingsGroupIntro { font-size: 13px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.dcodePluginControls .dcodeDesktopSettingsGroupIntro { margin-top: 4px; }
.dcodeMarketHeader { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.dcodeMarketHeader > div { min-width: 0; }
.dcodeMarketHeader > [role="switch"], .dcodeMarketHeader > .dcodePluginActions { flex: none; flex-wrap: nowrap; }
.dcodeMarketChoices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.dcodePluginSections { display: grid; gap: 2px; }
.dcodePluginCard { position: relative; display: flex; align-items: center; min-width: 0; gap: 14px; margin: 0 -8px; padding: 8px; border-radius: 12px; }
.dcodePluginCard:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dcodePluginIcon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; border: .5px solid var(--dsw-alias-border-l3); border-radius: 10px; color: var(--dsw-alias-label-secondary); }
.dcodePluginCardMain { display: grid; flex: 1; min-width: 0; gap: 4px; }
/* Title row and status tag as the official Plugins cards draw them. */
.dcodePluginCardTitle { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.dcodePluginStatusTag { height: 18px; padding: 0 7px; font-size: 10px; line-height: 1; }
.dcodePluginCardOpen { width: max-content; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; font: inherit; font-size: 14px; line-height: 20px; font-weight: 500; cursor: pointer; }
.dcodePluginCardOpen::after { content: ''; position: absolute; inset: 0; border-radius: 12px; }
.dcodePluginCardOpen:focus-visible { outline: none; }
.dcodePluginCardOpen:focus-visible::after { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dcodePluginCardDescription { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 18px; }
.dcodePluginCardActions { position: relative; z-index: 1; flex: none; }
.dcodePluginCardActions .dcodePluginDetail, .dcodePluginCardActions .dcodeComputerUse { display: block; }
.dcodePluginCardActions .dcodePluginActions { flex-wrap: nowrap; }
.dcodePluginDetail, .dcodeComputerUse { display: grid; gap: 12px; }
.dcodeLaunchPresets { display: grid; gap: 12px; max-width: 720px; color: var(--dsw-alias-label-primary); }
.dcodeLaunchPresets p { margin: 0; }
.dcodeLaunchPresetsTitle { margin: 0; font-size: 14px; line-height: 22px; font-weight: 500; }
.dcodeLaunchPresetChoices { display: grid; gap: 8px; }
.dcodePluginActions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dcodePluginCardActions [role="status"], .dcodePluginCardActions [role="alert"] { display: block; max-width: 220px; white-space: normal; }
button.dcodeSettingsGear { width: 28px; padding: 0; }
.dcodePluginSettingsNotice { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; border: 1px solid var(--dsw-alias-border-l1); }
.dcodePluginSettingsNotice > span { flex: 1 1 220px; }
.dcodePluginSettingsNotice > button { flex-shrink: 0; }
.dcodePluginControls p { margin: 0; }
.dcodePermissionsDialog[role="dialog"] { width: min(620px, calc(100vw - 48px)); max-height: calc(100dvh - 48px); overflow: hidden; --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2); --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2); }
.dcodePermissionsDialog[role="dialog"] > div:first-child { min-height: 0; flex: 1; overflow: hidden; }
.dcodePermissionsDialog[role="dialog"] > div:first-child > div:last-child { min-height: 0; flex: 1; overflow-y: auto; overscroll-behavior: contain; }
.dcodePermissionList { display: grid; gap: 0; }
.dcodePermissionRow { display: flex; justify-content: space-between; align-items: center; gap: 24px; padding: 18px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dcodePermissionRow:last-child { border-bottom: 0; }
.dcodePermissionCopy { flex: 1; min-width: 0; font-size: 14px; }
.dcodePermissionRow .dcodePluginActions { flex-shrink: 0; justify-content: flex-end; max-width: 210px; }
.dcodePermissionStatus { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dcodeComponentSection { display: flex; flex-direction: column; gap: 12px; margin-top: 12px; }
.dcodeComponentSectionHead { display: flex; align-items: baseline; gap: 10px; }
.dcodeComponentSectionTitle { margin: 0; font-size: 14px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.dcodeComponentSectionCount { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dcodeComponentRows { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.dcodeComponentRow { padding: 12px 2px; border-bottom: .5px solid var(--dsw-alias-border-l2); }
.dcodeComponentRow:last-child { border-bottom: 0; }
.dcodeComponentRowLine { display: flex; align-items: center; gap: 16px; min-width: 0; }
.dcodeComponentRowIcon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 40px; height: 40px; border: .5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-md, 8px); color: var(--dsw-alias-label-secondary); }
.dcodeComponentRowMain { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; }
.dcodeComponentRowId { font-size: 13.5px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dcodeComponentRow[data-state="off"] .dcodeComponentRowId { color: var(--dsw-alias-label-secondary); }
.dcodeComponentRowModule { font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 11.5px; line-height: 16px; color: var(--dsw-alias-label-tertiary); overflow-wrap: anywhere; }
.dcodeComponentRowState { display: inline-flex; flex: none; align-items: center; gap: 6px; font-size: 12.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
[data-plugin-item-detail="dcode-computer-use"] > [data-window-drag] > div > span:first-child > svg { display: none; }
[data-plugin-item-detail="dcode-computer-use"] > [data-window-drag] > div > span:first-child::before { content: ''; width: 36px; height: 36px; background: no-repeat center / 36px 36px url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36' fill='none'%3E%3Cg stroke='url(%23g)' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14.9 7.93L15.73 11.01'/%3E%3Cpath d='M24.29 10.4L22.02 12.66'/%3E%3Cpath d='M8.03 14.77L11.14 15.6'/%3E%3Cpath d='M10.53 24.15L12.79 21.89'/%3E%3Cpath d='M17.38 17.23L28.01 20.53L22.74 22.7L20.61 27.86Z' fill='url(%23g)' fill-opacity='0.2'/%3E%3C/g%3E%3Cdefs%3E%3ClinearGradient id='g' x1='8' y1='8' x2='28' y2='28' gradientUnits='userSpaceOnUse'%3E%3Cstop stop-color='%2354ECE7'/%3E%3Cstop offset='1' stop-color='%23658EFF'/%3E%3C/linearGradient%3E%3C/defs%3E%3C/svg%3E"); }
.dcodeMarketSourceSectionHeader { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 0 6px; font-size: 14px; }
.dcodeMarketSourceSectionHeader + .dcodePermissionRow { padding-top: 12px; }
.dcodeMarketSourceHeader { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.dcodeMarketSourceHeaderMain { display: grid; gap: 4px; flex: 1; min-width: 0; }
.dcodeMarketSourceTitle { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
.dcodeMarketSourceEndpoints { display: grid; gap: 8px; margin-top: 10px; }
.dcodeMarketSourceItem { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 10px; border-radius: 8px; border: .5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-module-platform); }
.dcodeMarketSourceItemMain { display: grid; gap: 4px; flex: 1; min-width: 0; }
.dcodeMarketSourceUrl { font-family: var(--ds-font-family-code); font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
button.dcodeMarketRemoveBtn { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); color: var(--dsw-alias-state-error-primary); }
button.dcodeMarketRemoveBtn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 16%, transparent); }
.dcodeMarketSourceNotice { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; padding: 10px 12px; border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-state-warn-tertiary); font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dcodeMarketSourceNoticeCopy { display: flex; align-items: flex-start; gap: 8px; flex: 1; min-width: 0; }
.dcodeMarketSourceNoticeCopy > svg { flex: none; margin-top: 2px; color: var(--dsw-alias-state-warn-primary); }
.dcodeMarketSourceNotice > button { flex: none; }
@media(max-width: 560px) { .dcodeMarketChoices { grid-template-columns: 1fr; } .dcodePluginCard { align-items: flex-start; flex-wrap: wrap; } .dcodePluginCardMain { flex-basis: calc(100% - 68px); } .dcodePluginCardActions { margin-left: 62px; } .dcodePermissionRow, .dcodeMarketSourceSectionHeader, .dcodeMarketSourceHeader, .dcodeMarketSourceItem, .dcodeMarketSourceNotice { align-items: flex-start; flex-direction: column; gap: 12px; } .dcodePermissionRow .dcodePluginActions { max-width: none; } }
`

export function installPluginControlsStyles(): () => void {
  const style = document.createElement('style')
  style.dataset.plugin = 'dcode-desktop/plugin-controls'
  style.textContent = STYLES
  document.head.append(style)
  return () => style.remove()
}
