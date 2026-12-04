/** Desktop settings section styles, installed independently of presentation mode. */
import { DESKTOP_PACKAGE_NAME } from '@dcode/shared/product-identity.ts'

const STYLE_ID = 'dcode-settings-styles'

const CSS = `
.dcodeDesktopSettings {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: min(100%, 880px);
  padding: 2px 0 36px;
  color: var(--dsw-alias-label-primary);
}
.dcodeDesktopSettingsHeader h2,
.dcodeDesktopSettingsGroup h3 {
  margin: 0;
  font-weight: 600;
}
.dcodeDesktopSettingsHeader h2 { font-size: 22px; line-height: 1.35; }
.dcodeDesktopSettingsGroup h3 { font-size: 16px; line-height: 1.4; }
.dcodeDesktopSettingsHeader p,
.dcodeDesktopSettingsGroupIntro,
.dcodeDesktopSettingsHint {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.6;
}
.dcodeDesktopSettingsGroup {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 16px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
/* The official SegmentedTabs at the Plugins page's width rules; a label that cannot fit ends in an ellipsis. */
.dcodeDesktopSettingsTabs {
  align-self: flex-start;
  box-sizing: border-box;
  width: fit-content;
  min-width: 240px;
  max-width: 100%;
}
.dcodeDesktopSettingsTabs [role="tab"] { min-width: 0; }
.dcodeDesktopSettingsTabLabel {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dcodeDesktopSettingsTabPanel {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}
.dcodeDesktopSettingsTabPanel[hidden] { display: none; }
.dcodeDesktopSettingsTabPanel > .dcodeDesktopSettingsGroup:first-child {
  padding-top: 0;
  border-top: 0;
}
.dcodeDesktopSettingsList { display: grid; gap: 8px; }
.dcodeDesktopSettingsChoice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
  padding: 13px 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  box-sizing: border-box;
  width: 100%;
  color: inherit;
  cursor: default;
  text-align: left;
  font: inherit;
}
.dcodeDesktopSettingsToggleRow,
.dcodeDesktopSettingsMaterialField,
.dcodeDesktopSettingsUpdateRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-width: 0;
  padding: 16px 0;
  border: 0;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 0;
  background: transparent;
}
.dcodeDesktopSettingsGroup > :is(.dcodeDesktopSettingsToggleRow, .dcodeDesktopSettingsMaterialField, .dcodeDesktopSettingsUpdateRow):first-child,
.dcodeDesktopSettingsGroup > .dcodeDesktopSettingsExpandableGroup:first-child > .dcodeDesktopSettingsToggleRow:first-child {
  padding-top: 0;
}
.dcodeDesktopSettingsGroup > :is(.dcodeDesktopSettingsToggleRow, .dcodeDesktopSettingsMaterialField, .dcodeDesktopSettingsUpdateRow):has(+ .dcodeDesktopSettingsHint:last-child),
.dcodeDesktopSettingsGroup > .dcodeDesktopSettingsExpandableGroup:has(+ .dcodeDesktopSettingsHint:last-child) > .dcodeDesktopSettingsToggleRow:last-child,
.dcodeDesktopSettingsGroup > .dcodeDesktopSettingsExpandableGroup:has(+ .dcodeDesktopSettingsHint:last-child) > .dcodeDesktopSettingsExpandedRows:last-child > :last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.dcodeDesktopSettingsGroup > :is(.dcodeDesktopSettingsToggleRow, .dcodeDesktopSettingsMaterialField, .dcodeDesktopSettingsUpdateRow):last-child,
.dcodeDesktopSettingsGroup > .dcodeDesktopSettingsExpandableGroup:last-child > .dcodeDesktopSettingsToggleRow:last-child,
.dcodeDesktopSettingsGroup > .dcodeDesktopSettingsExpandableGroup:last-child > .dcodeDesktopSettingsExpandedRows:last-child > :last-child {
  border-bottom: 0;
  padding-bottom: 0;
  margin-bottom: -8px;
}
.dcodeDesktopSettingsChoice[data-actionable="true"] { cursor: pointer; }
.dcodeDesktopSettingsChoice[data-actionable="true"]:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dcodeDesktopSettingsChoice:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dcodeDesktopSettingsChoice[data-selected="true"] {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary);
}
.dcodeDesktopSettingsChoice[aria-disabled="true"]:not([data-selected="true"]) { opacity: .58; }
/* Inside Desktop settings, choice cards such as the Profiles use the official settings card material
   (docs/ui-radius.md#settings-cards). A selected card takes the platform fill and the selected border,
   as the default Agent preset does. */
.dcodeDesktopSettings .dcodeDesktopSettingsChoice {
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  transition: border-color .16s, background .16s;
}
.dcodeDesktopSettings .dcodeDesktopSettingsChoice[data-selected="true"] {
  border-color: var(--dsw-alias-border-selected);
  box-shadow: none;
  background: var(--dsw-alias-bg-module-platform);
}
.dcodeDesktopSettings .dcodeDesktopSettingsChoice:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.dcodeDesktopSettingsChoiceCopy { display: block; flex: 1; min-width: 0; }
.dcodeDesktopSettingsToggleCopy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.dcodeDesktopSettingsToggleLabel {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
}
.dcodeDesktopSettingsToggleDescription {
  margin: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 400;
}
.dcodeDesktopSettingsChoiceAside { flex: 0 0 auto; margin-left: 12px; }
.dcodeDesktopSettingsDeleteConfirm { display: flex; align-items: flex-end; flex-direction: column; gap: 8px; max-width: 320px; }
.dcodeDesktopSettingsDeleteWarning { color: var(--dsw-alias-state-warning-primary); font-size: 12px; line-height: 1.4; text-align: right; }
.dcodeDesktopSettingsDeleteActions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.dcodeDesktopSettingsChoiceTitle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
}
.dcodeDesktopSettingsChoiceBody {
  display: block;
  margin-top: 3px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.5;
}
.dcodeDesktopSettingsChoiceLink {
  color: var(--dsw-alias-brand-primary);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 2px;
}
.dcodeDesktopSettingsChoiceLink:hover { text-decoration-thickness: 2px; }
.dcodeDesktopSettingsChoiceTitle .dcodeDesktopSettingsChoiceLink {
  text-decoration: none;
}
.dcodeDesktopSettingsChoiceTitle .dcodeDesktopSettingsChoiceLink:hover {
  opacity: .82;
}
.dcodeDesktopSettingsBadge {
  display: inline-flex;
  align-items: center;
  min-height: 20px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 400;
}
.dcodeDesktopSettingsForm {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}
.dcodeDesktopSettingsField {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.dcodeDesktopSettingsField > span { width: 100%; }
.dcodeDesktopSettingsInput {
  width: 100%;
  min-height: 36px;
  box-sizing: border-box;
  padding: 7px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  outline: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
}
.dcodeDesktopSettingsInput:focus-visible {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent);
}
.dcodeDesktopSettingsButton,
button.dcodeDesktopSettingsButton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  box-sizing: border-box;
  width: fit-content;
  height: 36px;
  min-width: 90px;
  max-width: 280px;
  padding: 0 14px;
  border: none;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  white-space: nowrap;
}
.dcodeDesktopSettingsGroup > .dcodeDesktopSettingsButton {
  align-self: flex-start;
  justify-self: start;
}
.dcodeDesktopSettingsToolActions {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  flex-wrap: nowrap;
}
.dcodeDesktopSettingsToolActions .dcodeDesktopSettingsButton {
  min-width: 0;
  padding: 0 12px;
}
.dcodeDesktopSettingsDataPath {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 18px;
  user-select: text;
}
.dcodeDesktopSettingsRowActions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}
.dcodeDesktopSettingsRowActions .dcodeDesktopSettingsButton {
  min-width: 0;
  padding: 0 12px;
}
.dcodeDesktopSettingsButton:hover:not(:disabled),
button.dcodeDesktopSettingsButton:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
}
a.dcodeDesktopSettingsButton,
a.dcodeDesktopSettingsButton:hover {
  color: var(--dsw-alias-label-primary);
  text-decoration: none;
}
.dcodeDesktopSettingsButtonSecondary,
button.dcodeDesktopSettingsButtonSecondary {
  color: var(--dsw-alias-label-primary);
}
.dcodeDesktopSettingsButtonDanger,
button.dcodeDesktopSettingsButtonDanger {
  color: var(--dsw-alias-state-error-primary);
}
.dcodeDesktopSettingsButton:disabled,
button.dcodeDesktopSettingsButton:disabled {
  cursor: default;
  opacity: .45;
}
.dshDesktopNativeActions[data-placement="settings"] {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dshDesktopNativeActions[data-placement="settings"] .dshDesktopNativeActionMenuAnchor { position: relative; }
.dshDesktopNativeActions[data-placement="settings"] .dcodeDesktopActionMenu {
  position: absolute;
  z-index: 2147483001;
  top: calc(100% + 5px);
  right: 0;
  display: grid;
  grid-auto-flow: row;
  grid-template-columns: minmax(0, 1fr);
  min-width: 220px;
  padding: 5px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 12px 32px color-mix(in srgb, #000 28%, transparent);
  -webkit-app-region: no-drag;
}
.dshDesktopNativeActions[data-placement="settings"] .dcodeDesktopActionMenuItem {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 32px;
  padding: 5px 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  text-align: start;
  white-space: nowrap;
}
.dshDesktopNativeActions[data-placement="settings"] .dcodeDesktopActionMenuItem:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dshDesktopNativeActions[data-placement="settings"] .dcodeDesktopActionMenuItem:disabled { cursor: default; opacity: .45; }
.dshDesktopNativeActions[data-placement="settings"] .dcodeDesktopActionMenuItem svg { width: 14px; height: 14px; stroke-width: 1.8; }
.dshDesktopNativeActions[data-placement="settings"] .dcodeDesktopActionMenuItem span { flex: 1; }
.dcodeDesktopSettingsHeaderButton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}
.dcodeDesktopSettingsHeaderButton svg { width: 14px; height: 14px; margin-left: 5px; }
.dcodeDesktopSettingsHeaderButton:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dcodeDesktopSettingsHeaderButton:disabled { cursor: not-allowed; opacity: .4; }
.dshDesktopNativeActionError {
  max-width: 260px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
  line-height: 1.4;
}
.dcodeDesktopSettingsIconChoices { display: flex; flex: 0 0 auto; gap: 8px; }
.dcodeDesktopSettingsIconChoice,
button.dcodeDesktopSettingsIconChoice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  width: 72px;
  padding: 8px 6px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}
.dcodeDesktopSettingsIconChoice :is(picture, img) { display: block; }
.dcodeDesktopSettingsIconChoice img { width: 40px; height: 40px; }
.dcodeDesktopSettingsIconChoice:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dcodeDesktopSettingsIconChoice:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dcodeDesktopSettingsIconChoice[aria-checked="true"] {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary);
}
.dcodeDesktopSettingsIconChoice:disabled { cursor: not-allowed; }
.dcodeDesktopSettingsIconChoice:disabled:not([aria-checked="true"]) { opacity: .58; }
.dcodeDesktopSettingsMaterialCopy { min-width: 0; }
.dcodeDesktopSettingsSelect,
button.dcodeDesktopSettingsSelect {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: var(--dsw-radius-md, 8px);
  background-color: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
  white-space: nowrap;
}
.dcodeDesktopSettingsSelect:hover:not(:disabled),
button.dcodeDesktopSettingsSelect:hover:not(:disabled) {
  background-color: var(--dsw-alias-interactive-bg-hover);
}
.dcodeDesktopSettingsSelect:disabled,
button.dcodeDesktopSettingsSelect:disabled {
  cursor: default;
  opacity: .45;
}
.dcodeDesktopSettingsSelectChevron {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.dcodeDesktopSettingsNotice,
.dcodeDesktopSettingsError,
.dcodeDesktopSettingsSuccess {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.55;
}
.dcodeDesktopSettingsNotice { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.dcodeDesktopSettingsError { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.dcodeDesktopSettingsSuccess { color: var(--dsw-alias-state-success-primary); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); }
.dcodeDesktopSettingsExpandableGroup,
.dcodeDesktopSettingsExpandedRows {
  display: flex;
  flex-direction: column;
}
.dcodeDesktopSettingsToggleControl {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.dcodeDesktopSettingsExpander {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-xs, 4px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.dcodeDesktopSettingsExpander:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dcodeDesktopSettingsExpander:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dcodeDesktopSettingsExpander svg {
  transition: transform var(--ds-transition-duration-fast, 120ms) var(--ds-ease-in-out, ease);
}
.dcodeDesktopSettingsExpander[aria-expanded="true"] svg {
  transform: rotate(180deg);
}
.dcodeDesktopSettingsToggle {
  box-sizing: border-box;
  position: relative;
  flex: 0 0 auto;
  width: 36px;
  height: 20px;
  padding: 2px;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-border-l3);
  cursor: pointer;
}
.dcodeDesktopSettingsToggle[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary);
}
.dcodeDesktopSettingsToggle:disabled { cursor: default; opacity: .5; }
.dcodeDesktopSettingsToggle:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dcodeDesktopSettingsToggleKnob {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-label-primary-foreground);
  transition: transform 120ms ease;
}
.dcodeDesktopSettingsToggle[aria-checked="false"] .dcodeDesktopSettingsToggleKnob {
  background: var(--dsw-alias-switch-thumb);
}
.dcodeDesktopSettingsToggle[aria-checked="true"] .dcodeDesktopSettingsToggleKnob {
  transform: translateX(16px);
}
.dcodeDesktopSettingsLanStatus {
  display: grid;
  gap: 3px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
}
.dcodeDesktopSettingsLanStatus[data-state="ready"] .dcodeDesktopSettingsBadge {
  color: var(--dsw-alias-state-success-primary);
}
.dcodeDesktopSettingsLanStatus[data-state="failed"] .dcodeDesktopSettingsBadge {
  color: var(--dsw-alias-state-error-primary);
}
.dcodeDesktopSettingsLanStatus code,
.dcodeDesktopSettingsLanFingerprint code {
  overflow-wrap: anywhere;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
}
.dcodeDesktopSettingsLanFingerprint {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.5;
}
.dcodeDesktopSettingsUrls {
  display: grid;
  gap: 5px;
  padding: 12px 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.dcodeDesktopSettingsUrls a {
  width: fit-content;
  max-width: 100%;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-brand-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}
.dcodeDesktopSettingsUrlRow {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
}
.dcodeDesktopSettingsUrlRow a {
  flex: 1;
  min-width: 0;
  width: auto;
  white-space: nowrap;
  overflow-x: auto;
  overflow-wrap: normal;
  padding-block: 4px;
  text-decoration: none;
}
.dcodeDesktopSettingsUrlCopy {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.dcodeDesktopSettingsUrlCopy:hover { background: var(--dsw-alias-bg-layer-2); }
.dcodeDesktopSettingsUrlCopy:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dcodeDesktopSettingsUrlCopy:disabled { opacity: 0.5; cursor: wait; }
.dcodeDesktopSettingsDialogBackdrop {
  position: fixed;
  z-index: 2147483002;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: color-mix(in srgb, #000 55%, transparent);
}
.dcodeDesktopSettingsDialog {
  width: min(440px, 100%);
  box-sizing: border-box;
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 24px 64px color-mix(in srgb, #000 38%, transparent);
}
.dcodeDesktopSettingsDialog h3 { margin: 0; color: var(--dsw-alias-state-error-primary); font-size: 16px; }
.dcodeDesktopSettingsDialog p { margin: 12px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.65; }
.dcodeDesktopSettingsDialogActions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
@media (max-width: 720px) {
  .dcodeDesktopSettingsChoice,
  .dcodeDesktopSettingsUpdateRow,
  .dcodeDesktopSettingsToggleRow { align-items: flex-start; }
  .dcodeDesktopSettingsForm { align-items: stretch; flex-direction: column; }
}
/* Chromium's Windows and Linux <select> popup takes its fill from the control's
   own background-color and its text from the inherited color. Upstream's
   transparent selects (voice input, Cordis) therefore open a white popup with
   the dark palette's light text. An opaque option fill keeps that list readable;
   the closed control is unchanged, and macOS's native menu ignores it. */
body[data-ds-dark-theme] select :is(option, optgroup) { background-color: var(--dsw-alias-bg-layer-2); }
`

/** Install one scoped stylesheet; tolerate headless Client boot. */
export function installDesktopSettingsStyles(owner: string = DESKTOP_PACKAGE_NAME): () => void {
  if (typeof document === 'undefined') return () => {}
  const existing = document.getElementById(STYLE_ID)
  if (existing !== null) return () => {}
  const style = document.createElement('style')
  style.id = STYLE_ID
  // The upstream loader claims every untagged stylesheet for the next module
  // it materializes, then removes it when that unrelated plugin is unloaded.
  style.dataset.plugin = owner
  style.dataset.pluginCss = `${owner}/desktop-settings`
  style.textContent = CSS
  document.head.appendChild(style)
  return () => { style.remove() }
}
