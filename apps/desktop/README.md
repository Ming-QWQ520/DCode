# dcode-desktop

The DCode desktop application: an Electron shell around the pinned DeepSeek Harness runtime and the
official published Web frontend.

## What it owns

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Electron main process: windows, tray, menu, protocol, IPC |
| `src/desktop-runtime.ts`, `src/host/` | Host child process, Profiles, recovery, startup diagnostics |
| `src/web-document.ts` | `dcode://app/` document serving and authenticated loopback forwarding |
| `src/client/` | Renderer capabilities injected into the official frontend |
| `src/native-ui/` | Native settings, recovery, profile and onboarding documents |
| `scripts/` | Packaging, runtime preparation and headless verification |
| `build/` | Icons and NSIS installer scripts |
| `vendor/deepseek-harness/` | Vendored upstream packaging inputs (entitlements, runtime lock) |

`@dcode/shared` holds the shared desktop modules, and `@dcode/ipc-carrier` the channel constants.

## Commands

```bash
corepack yarn workspace dcode-desktop build       # tsdown + the two Vite renderer builds
corepack yarn workspace dcode-desktop typecheck
corepack yarn workspace dcode-desktop test
corepack yarn workspace dcode-desktop check       # build, host smokes, tests, typecheck
corepack yarn workspace dcode-desktop dev         # development launch
corepack yarn workspace dcode-desktop dist:win    # Windows installer and portable archive
corepack yarn workspace dcode-desktop dist:mac    # macOS application
corepack yarn workspace dcode-desktop dist:linux  # Linux AppImage and deb
```

## Updates

DCode ships no hosted update service. A packaged build checks for a new version only when the
deployment sets `DCODE_VERSION_ENDPOINT`, and downloads installers only when it sets
`DCODE_DOWNLOAD_URL_MAC` or `DCODE_DOWNLOAD_URL_WINDOWS`. Without them the application offers the
GitHub release page instead.

## Product identity

`DCode`, application ID `app.ming.dcode`, scheme `dcode://`, IPC channels `dcode:*`, data directory
`~/.dcode`. The `DSH_*` environment variables belong to the harness runtime and keep their names.
