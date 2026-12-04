# DCode Documentation

[中文文档](README.md)

This directory is the product and developer documentation index for DCode. The root [`README.en.md`](../README.en.md) is the short product entry point; these pages explain why the project exists, how to use it, and how to build plugins for it. 

## Read by goal

Ordinary users can start with the [user guide](user-guide.en.md) and never need the developer documentation.

### User documentation

| Document | Covers |
| --- | --- |
| [User guide](user-guide.en.md) | Installation, profiles, modes, terminal, plugins, and update checks |
| [FAQ](faq.en.md) | Direct answers about platforms, bundled runtime, project status, data, plugins, and update checks |
| [Privacy Policy](../PRIVACY.md) | Version checks, local data, third-party services, and user choices |

### Developer and maintainer documentation

| Document | Covers |
| --- | --- |
| [Plugin ecosystem manifesto](plugin-ecosystem.en.md) | The vision of an open, composable, sustainable plugin ecosystem and its three principles |
| [Plugin development](plugin-development.en.md) | Ordinary DSH plugins, DCode services, compatibility, and lifecycle |
| [Community Fabric Draft](../plugins/community-fabric/README.md) | Community interoperability drafts spanning manifest/capability foundations, Runtime/Presentation, service composition, and provenance diagnostics |
| [Fabric community-feedback disposition](../plugins/community-fabric/docs/research/community-issue-23-review.md) | Which Issue #23 proposals were adopted, split into focused RFCs, deferred, or kept out of portable core |
| [Fabric framework and plugin-needs research](../plugins/community-fabric/docs/research/mature-plugin-frameworks.md) | Mature Koishi, Chrome, and VS Code patterns plus requirements observed in real DSH plugins |
| [VS Code extension-model research](../plugins/community-fabric/docs/research/vscode-extension-model.md) | Implemented declaration, Provider, UI, placement, and lifecycle patterns, with concrete constraints for the Fabric RFC |
| [Community Market design](../plugins/community-market/README.md) | The shipped market shell, extensible catalog sources, user selection, install confirmation, and safety boundary |
| [Market catalog provider contract](../plugins/community-market/docs/catalog-provider-contract.md) | Schemas, query parameters, multi-source behavior, and adapter rules |
| [Architecture](architecture.en.md) | Electron, Host, the Web carrier, profiles, and packaging |
| [Package reference](../apps/desktop/README.md) | Detailed build, runtime, release, and limitation notes |

## How the README files are organized

The outer repository has two formal product READMEs plus one legacy compatibility entry:

- [`README.md`](../README.md): the Chinese product entry point.
- [`README.en.md`](../README.en.md): the English product entry point with the same product scope.
- [`README.zh.md`](../README.zh.md): a legacy Chinese-path compatibility page with no independent content.

`README.i18n.yaml` records the bilingual blob hashes for those two formal entry points; it is not a user guide. `apps/desktop/README.md` and `apps/desktop/README.zh.md` ship with the npm package and are the more technical package reference. This directory maintains current product documentation only; it no longer includes historical decision records.

Upstream DSH documentation belongs to the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) project, not to the DCode product, and is excluded from the outer documentation inventory.

## Status convention

These pages distinguish shipped behavior, platform limits, and roadmap items. Compatibility mode keeps the upstream default Web client below an independent Desktop frame; extended mode installs its own Desktop layout/sidebar registration and hosts official occupants in an inverted L; enhanced mode retains a separate root registration with compact internal captions. Desktop frames provide capability-gated native materials. The Community Market ships with the app and can be enabled from the official Plugins page to manage plugin bundles; mobile remote control and Channels also remain separate roadmap items and are not implied to be part of the current installer.
