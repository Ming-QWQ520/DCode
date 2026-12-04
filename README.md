<h1 align="center">DCode</h1>

<p align="center">
  <strong>基于 DeepSeek Harness 构建的 Windows、macOS 和 Linux 原生桌面客户端。</strong>
</p>

<p align="center">
  官方 Web 前端 + 自托管 DSH 运行时 + 原生桌面壳；桌面本身不再是插件。
</p>

<p align="center"><sub>独立的开源项目，与深度求索不存在隶属、合作、授权或背书关系。<br>中文 · <a href="README.en.md">English</a></sub></p>

## 这是什么

DCode 把 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的官方 Web 前端、Host
服务和插件系统装进一个原生桌面应用：

- 主窗口是一个真正的网页窗口：Electron 通过 `dcode://app/` 提供官方发布的
  `@deepseek-ai/dsh-web-frontend` 构建产物，并把应用请求转发给经过认证的本地 Host。
- Host 以独立子进程运行固定版本的 DSH 运行时（`0.2.2-rc.5`），通过回环 HTTP/WebSocket 与窗口通信；
  认证 cookie 只留在主进程。
- 设置、恢复助手、Profile 创建与选择、首次启动向导是 DCode 自有的原生网页（`dcode://shell/`）。
- DSH 插件生态保持不变：每个 Profile 仍然是标准的 DSH profile，可以加载 Cordis 插件，社区市场照常安装与
  管理插件包。

与上游的关系：本项目固定并原样运行特定上游版本，不 fork 官方前端；DCode 提供窗口、托盘、终端、
Profiles、恢复与安全模式。项目不自营更新或安装包下载服务：打包版本只有在构建方显式设置
`DCODE_VERSION_ENDPOINT` 时才会检查版本，否则“检查更新”只打开 GitHub 发布页。

## 环境要求

- Node.js `^22.19.0` 或 `>=24.0.0`
- Yarn `4.19.0`（通过 Corepack）

```bash
corepack yarn install --immutable
```

仓库不再包含 `deepseek-harness` Git 子模块：运行时来自 `vendor/dsh-runtime/0.2.2-rc.5/` 中固定版本的
tarball，打包所需的少量上游脚本放在 `vendor/deepseek-harness/`。

## 开发与构建

```bash
corepack yarn dev        # 开发模式启动桌面应用
corepack yarn build      # 构建桌面包
corepack yarn typecheck  # 类型检查
corepack yarn test       # 单元测试
corepack yarn check      # 完整的无图形界面门禁
```

发布相关：

```bash
corepack yarn market:prepare     # 从 npm 刷新 dshmarket 并打桌面兼容补丁
corepack yarn aa:prepare-release # 构建最新 Agents Anywhere main（远程控制）
corepack yarn dist:win           # Windows 安装包
corepack yarn dist:mac           # macOS 应用
corepack yarn dist:linux         # Linux AppImage / deb
```

## 目录结构

| 目录 | 职责 |
| --- | --- |
| `apps/desktop/` | Electron 壳、Host 引导、preload、渲染端源码（原生页面与官方前端能力注入）、打包与发布测试；主窗口由 `dcode://app/` 提供官方前端 |
| `apps/dsh-cli/` | 原生 `dcode` 命令行入口 |
| `packages/shared/` | 共享桌面模块（原生页面、设置界面、恢复文案） |
| `packages/ipc-carrier/` | 主进程、preload 与壳页面共用的 IPC 通道常量 |
| `packages/acp-bridge/` | ACP 桥接脚手架（暂无运行时实现） |
| `plugins/community-market/` | 社区市场的发现与插件包安装管理 |
| `plugins/community-fabric/` | 社区插件互操作标准（当前为文档脚手架） |
| `plugins/tokens-anywhere/` | Anywhere 账号插件 `@agents-anywhere/dsh-tokens-anywhere`（桌面暂未加载） |
| `vendor/` | 固定版本的 DSH 运行时 tarball（`dsh-runtime/`）、vendored 上游打包输入（`deepseek-harness/`）与 Agents Anywhere 构建产物（`agents-anywhere/`） |

## 更新

项目已移除内置更新与安装包下载功能，也不自营更新服务。打包版本只有在构建它的部署方显式设置
`DCODE_VERSION_ENDPOINT` 时才会检查版本；未设置时不会发起版本请求，“检查更新”会直接打开 GitHub
发布页，由用户手动下载对应平台的安装包。

## 命名约定

DCode 自有的产品契约统一使用 `DCode` 前缀：

| 面 | 值 |
| --- | --- |
| 产品名 / 应用 ID | `DCode` / `app.ming.dcode` |
| 自定义协议 | `dcode://app/`、`dcode://shell/` |
| 渲染进程 IPC | `dcode:*`、`dcode-platform:*` |
| 桌面环境变量 | `DCODE_*`（如 `DCODE_HOME`、`DCODE_NATIVE_TOKEN`） |
| 数据目录 | `~/.dcode` |
| 状态文件 | `dcode.json`、`dcode.features.json`、`dcode-location.json` |

`DSH_HOME`、`DSH_TELEMETRY_DISABLED` 等 `DSH_*` 变量属于上游运行时契约，保持不变。

## 上游运行时

`upstream.json` 只声明一个 `desktop` 通道，固定 DSH 提交、源码版本和 vendored 运行时清单。所有
`@deepseek-ai/dsh*` 依赖与 resolutions 跟随该通道；`corepack yarn check:vendored-runtime` 会拒绝已退役
的运行时版本和补丁。`apps/desktop/upstream-reference.json` 记录桌面壳移植自上游的源码清单。

## 文档

- 文档索引：[`docs/README.md`](docs/README.md)
- 架构说明：[`docs/architecture.md`](docs/architecture.md)
- 插件开发：[`docs/plugin-development.md`](docs/plugin-development.md)

## License

[MIT](LICENSE)。本项目派生自 [Ming-QWQ520/DCode](https://github.com/Ming-QWQ520/DCode)
(MIT)，并保留其版权声明。

> “DeepSeek Harness”是深度求索公司的注册商标。本文仅为准确说明兼容性、技术来源及与上游软件的关系而使用该名称。
