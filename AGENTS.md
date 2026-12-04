# DCode repository rules

This repository owns DCode, a native desktop client for the DeepSeek Harness. The desktop is an
Electron shell around a self-hosted DSH runtime and the official published Web frontend; it is not a
Cordis plugin installed into someone else's harness. The DSH plugin ecosystem stays intact: user
Profiles still load Cordis plugins, and the Community Market still installs them.

## Prerequisites and setup

- Use Node.js `^22.19.0` or `>=24.0.0` and the root Yarn `4.19.0` release through Corepack.
- Install root dependencies with `corepack yarn install --immutable`.
- There is no upstream Git submodule. The DSH runtime packages come from the pinned tarballs under
  `vendor/dsh-runtime/0.2.2-rc.5/`, and the few upstream packaging inputs the desktop needs are
  vendored under `apps/desktop/vendor/deepseek-harness/`.

## Build, run, and verify

- Start the desktop development workflow with `corepack yarn dev`.
- Build the desktop package with `corepack yarn build`.
- Root build, dev/start, and packaging commands refresh `dshmarket` from npm `latest` via
  `corepack yarn market:prepare`. Commit its exact dependency versions, Desktop compatibility patch,
  and lockfile together. `corepack yarn market:check` verifies freshness without writes; offline
  lookups or incompatible patches fail rather than silently retaining an old market. Installed apps
  do not hot-update executable plugins on launch.
- Before each release, run `corepack yarn aa:prepare-release` to build the latest official Agents
  Anywhere `main` for the desktop. Commit the resulting artifact, provenance, manifests, and lockfile
  before packaging. Signed macOS releases and root Windows distribution commands verify freshness and
  installed versions; `DSH_AA_SOURCE_REF=pinned` is no longer supported.
- Run unit tests with `corepack yarn test`.
- Run type checking with `corepack yarn typecheck`.
- Run the complete headless gate with `corepack yarn check`.
- Keep graphical application launch explicit. Builds, typechecks, unit tests, and Loader smokes must
  remain headless-safe.

## Layout

```
apps/desktop/          Electron shell, Host bootstrap, preloads, packaging, release tests
apps/dsh-cli/          native `dcode` command-line entry
packages/shared/       shared desktop modules (native pages, settings surface, recovery copy)
packages/ipc-carrier/  IPC channel constants shared by main, preloads and shell pages
packages/acp-bridge/   ACP bridging scaffold (no runtime yet)
plugins/               DSH plugin bundles: community-market, community-fabric, tokens-anywhere
vendor/                pinned DSH runtime tarballs and vendored upstream packaging inputs
```

- `apps/desktop/` owns the product: the Electron shell (`src/`), the Host bootstrap (`src/host/`),
  packaging, and release tests. It serves the main window from `dcode://app/` with the official
  `@deepseek-ai/dsh-web-frontend` build and forwards application requests to the authenticated Host
  on loopback. `tsdown` builds `lib/`.
- The renderer sources live in `apps/desktop/src/client/` (capabilities injected into the official
  frontend) and `apps/desktop/src/native-ui/` (native settings/recovery pages). Their Vite builds
  write `apps/desktop/lib/client.js` and `apps/desktop/lib/native-ui/`.
- `packages/shared/` holds the desktop sources the shell inherited from the former plugin layout.
  Keep its internal relative layout, because those files import each other by relative path.
- `packages/ipc-carrier/` owns the `dcode:*` channel constants every process reads.
- `apps/dsh-cli/` exposes the `dcode` binary and loads `apps/desktop/lib/desktop-cli.js`.
- `plugins/community-market/` owns the community-market shell that installs and manages DSH plugin
  bundles.
- `plugins/community-fabric/` owns the community interoperability RFC. Until schemas and a reviewed
  reference adapter exist, it remains a private documentation scaffold and must not declare loadable
  DSH or package entry points.
- `plugins/tokens-anywhere/` owns the Anywhere account plugin, `@agents-anywhere/dsh-tokens-anywhere`:
  Tokens Anywhere sign-in, its models and usage. No Desktop build loads it yet; the Host smokes
  assert that it is not mounted. Keep its `@deepseek-ai/dsh*` peers on the desktop runtime version.

## Upstream runtime

- `upstream.json` declares one channel, `desktop`, that pins the DSH commit, source version, and the
  vendored runtime manifest. All `@deepseek-ai/dsh*` dependencies and resolutions follow it.
- Bump the runtime with `corepack yarn check:vendored-runtime` after replacing
  `vendor/dsh-runtime/<version>/` and `upstream.json`; the check rejects retired runtime versions and
  patches. `apps/desktop/upstream-reference.json` records the upstream sources the shell ports.
- The desktop-owned `DCODE_*` environment variables, `dcode://` scheme, `dcode:` IPC channels, and
  the `~/.dcode` data directory are product contracts. `DSH_HOME`, `DSH_TELEMETRY_DISABLED`, and the
  other `DSH_*` runtime variables belong to the harness and must keep their names.
- The outer repository and all owned packages use the root Yarn release with
  `nodeLinker: node-modules`.
- Compatibility mode must run the upstream default client without overrides. Advanced presentation
  belongs to desktop-owned client capabilities and may replace documented slots or services through
  Profile composition.
- Commit before major changes of direction. Keep runtime pin updates separate from behavior changes.
