<h1 align="center">DCode</h1>

<p align="center">
  <strong>A native Windows, macOS, and Linux desktop client built on DeepSeek Harness.</strong>
</p>

<p align="center">
  The official Web frontend, a self-hosted DSH runtime, and a native desktop shell. The desktop is no
  longer a plugin.
</p>

<p align="center"><sub>An independent open-source project, not affiliated with, partnered with, authorised by, or
endorsed by DeepSeek.<br><a href="README.md">中文</a> · English</sub></p>

## What this is

DCode packages the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web frontend,
Host service, and plugin system into a native desktop application:

- The main window is a real web window: Electron serves the official published
  `@deepseek-ai/dsh-web-frontend` build from `dcode://app/` and forwards application requests to the
  authenticated local Host.
- The Host runs the pinned DSH runtime (`0.2.2-rc.5`) in its own child process and talks to the
  window over loopback HTTP/WebSocket; the authentication cookie never leaves the main process.
- Settings, the recovery assistant, Profile creation and selection, and the setup wizard are DCode's
  own native pages served from `dcode://shell/`.
- The DSH plugin ecosystem is unchanged: every Profile is still a standard DSH profile that loads
  Cordis plugins, and the Community Market still installs and manages plugin bundles.

Upstream relationship: the project runs one pinned upstream release unmodified and does not fork the
official frontend. DCode adds the window, tray, terminal, Profiles, recovery, and safe mode. The
project ships no hosted update or installer-download service: a packaged build checks for versions
only when its deployment explicitly sets `DCODE_VERSION_ENDPOINT`; otherwise **Check for Updates**
opens the GitHub release page.

## Requirements

- Node.js `^22.19.0` or `>=24.0.0`
- Yarn `4.19.0` through Corepack

```bash
corepack yarn install --immutable
```

The repository no longer carries a `deepseek-harness` Git submodule: the runtime comes from the pinned
tarballs under `vendor/dsh-runtime/0.2.2-rc.5/`, and the few upstream packaging inputs the desktop
needs live under `vendor/deepseek-harness/`.

## Develop and build

```bash
corepack yarn dev        # launch the desktop app in development
corepack yarn build      # build the desktop package
corepack yarn typecheck  # type checking
corepack yarn test       # unit tests
corepack yarn check      # complete headless gate
```

Release tasks:

```bash
corepack yarn market:prepare     # refresh dshmarket from npm and apply the desktop patch
corepack yarn aa:prepare-release # build the latest Agents Anywhere main (remote control)
corepack yarn dist:win           # Windows installer
corepack yarn dist:mac           # macOS app
corepack yarn dist:linux         # Linux AppImage / deb
```

## Layout

| Directory | Responsibility |
| --- | --- |
| `apps/desktop/` | Electron shell, Host bootstrap, preloads, renderer sources (native pages and official-frontend capability injection), packaging, release tests; serves the main window from `dcode://app/` |
| `apps/dsh-cli/` | The native `dcode` command-line entry |
| `packages/shared/` | Shared desktop modules (native pages, settings surface, recovery copy) |
| `packages/ipc-carrier/` | IPC channel constants shared by main, preloads and shell pages |
| `packages/acp-bridge/` | ACP bridging scaffold (no runtime yet) |
| `plugins/community-market/` | Community plugin discovery and managed package operations |
| `plugins/community-fabric/` | Community plugin interoperability standard (a documentation scaffold today) |
| `plugins/tokens-anywhere/` | The `@agents-anywhere/dsh-tokens-anywhere` account plugin (not loaded by the desktop yet) |
| `vendor/` | Pinned DSH runtime tarballs (`dsh-runtime/`), vendored upstream packaging inputs (`deepseek-harness/`), and Agents Anywhere build artifacts (`agents-anywhere/`) |

## Updates

The built-in updater and installer download flow are gone, and the project hosts no update service.
A packaged build checks for versions only when the deployment that built it explicitly sets
`DCODE_VERSION_ENDPOINT`; without it no version request is made, and **Check for Updates** opens the
GitHub release page so the user can download the matching installer manually.

## Naming

DCode-owned product contracts use the `DCode` prefix:

| Surface | Value |
| --- | --- |
| Product / application ID | `DCode` / `app.ming.dcode` |
| Custom scheme | `dcode://app/`, `dcode://shell/` |
| Renderer IPC | `dcode:*`, `dcode-platform:*` |
| Desktop environment variables | `DCODE_*` (such as `DCODE_HOME`, `DCODE_NATIVE_TOKEN`) |
| Data directory | `~/.dcode` |
| State files | `dcode.json`, `dcode.features.json`, `dcode-location.json` |

`DSH_HOME`, `DSH_TELEMETRY_DISABLED`, and the other `DSH_*` variables belong to the upstream runtime
contract and keep their names.

## Upstream runtime

`upstream.json` declares a single `desktop` channel that pins the DSH commit, source version, and
vendored runtime manifest. Every `@deepseek-ai/dsh*` dependency and resolution follows that channel;
`corepack yarn check:vendored-runtime` rejects retired runtime versions and patches.
`apps/desktop/upstream-reference.json` records the upstream sources the shell ports.

## Documentation

- Documentation index: [`docs/README.en.md`](docs/README.en.md)
- Architecture: [`docs/architecture.en.md`](docs/architecture.en.md)
- Plugin development: [`docs/plugin-development.en.md`](docs/plugin-development.en.md)

## License

[MIT](LICENSE). This project derives from
[Ming-QWQ520/DCode](https://github.com/Ming-QWQ520/DCode) (MIT) and keeps its
copyright notice.

> "DeepSeek Harness" is a trademark of DeepSeek. The name is used only to describe compatibility and
> the technical relationship with the upstream software.
