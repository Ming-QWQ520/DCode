# DCode Tauri 壳

`tauri/` 是 DCode 桌面壳的 Tauri 2 重建版：用 Rust 核心替换 Electron main 进程，复用同一套
`apps/desktop` 构建产物（`lib/host.js`、`lib/native-ui`、`.desktop-build/payload` 与
`.desktop-build/runtime`），产品和数据目录约定保持不变（`DCode` / `app.ming.dcode` / `~/.dcode`）。

## 架构

```mermaid
flowchart LR
  User[用户] --> Tauri[Tauri 窗口 / 托盘 / 单实例]
  Tauri --> Bridge[注入桥 window.dcode]
  Bridge --> Commands[Tauri commands]
  Tauri --> Webview[主窗口 WebView]
  Webview -->|HTTP + WebSocket| Gateway[Loopback Gateway（Rust / Tokio）]
  Gateway -->|cookie + x-dcode-renderer| Host[DSH Host 子进程（Node）]
  Tauri --> Shim[host-shim.mjs]
  Shim <-->|Node IPC ⇄ NDJSON| Host
  Host --> Runtime[vendor dsh-runtime 0.2.2-rc.5]
```

- **主窗口**不再使用 `dcode://app` 自定义协议，而是加载本地 `http://127.0.0.1:<随机端口>` 网关。
  页面内所有 fetch 与 WebSocket 都是同源请求，网关在转发时注入 Host 的会话 cookie、
  `x-dcode-renderer` 原生能力令牌、`origin` 与 `sec-fetch-site`，页面本身拿不到这些凭据。
- **Host 监管**：Rust 启动随包的 `host-shim.mjs`，它用 Node IPC fork 共享的 `lib/host.js`，把
  Host 的 IPC 消息以 `DCODEIPC ` 前缀的 NDJSON 行转发到 stdio。共享 Host 代码不需要任何改动。
- **原生壳页面**（设置、恢复、引导）仍由 `apps/desktop/lib/native-ui` 构建，作为 Tauri
  `frontendDist` 打包，注入 `preload-shell.js` 代替 Electron preload。
- **注入桥**（`src-tauri/bridge/preload-app.js`）把 `window.dcode`、`window.dshDesktopBoot`、
  `window.dshDesktopSetup`、`window.dshOnboarding`、`window.__DSH_DIRECTORY_PICKER__`、
  `window.__DSH_LOCALE__` 等全局对象映射到 `invoke` 命令。

## 多对话并发与无死锁

网关（`src-tauri/src/gateway.rs`）是"多对话"的关键路径：

- 每个客户端连接、每个 WebSocket 隧道、每个流式响应都由独立的 Tokio 任务处理，吞吐随并发数线性扩展。
- 唯一的共享结构是对话登记表 `Registry`：标准库 `Mutex` 只在插入/删除/查表时短暂持有，**从不跨 await 持有**；
  取消通过 `watch` 信号发送，不阻塞取消方，也不等待被取消方的锁。
- WebSocket 升级后使用 `copy_bidirectional` 原始字节双向转发，网关不解析帧、不做整包缓冲；
  chunked / SSE / 大文件上传边读边转发并立即 flush。
- 取消一条对话只关闭它自己的两个 socket，不影响其它对话（`cancelling_one_conversation_releases_it_without_blocking_others`）。
- 外部请求的 Host 凭据由网关统一注入，客户端断开时上游连接随之结束，不会留下悬挂任务。

测试（`src-tauri/tests/gateway_concurrency.rs`）覆盖：

1. 48 条 WebSocket 对话 × 16 轮往返同时进行，15 秒内全部完成（死锁/饥饿检测）。
2. 取消其中一条对话后该隧道立即关闭、另一条仍正常回声。
3. 32 条 chunked 流式对话并行走完，耗时显著低于串行下限。
4. 绕过网关直连 Host 且不带凭据的请求被 403 拒绝，经网关的请求成功。

## 性能（100× 并发吞吐）

`src-tauri/tests/gateway_bench.rs` 在 CI 中运行并打印实测值：

- 先测单条对话的端到端流式耗时（40 个 chunk × 5 ms，共 5 次取中位数 `t`）。
- 串行基线估计 = `256 × t`（约 51 s）。
- 再让 256 条对话同时经过网关，实测总耗时 `T`。
- 加速比 = `256 × t / T`，测试断言 **≥ 100×**。

这个 100× 是**并发会话吞吐**相对单线程串行模型的提升（每条对话都要等模型/网络 I/O，旧式单锁串行壳无法重叠），
不是模型推理本身的速度。壳层自身还去掉了 Electron 主进程与 Chromium 主进程侧的 Node 运行时开销：
同一套前端与 Host，启动与常驻内存只由 Rust 二进制承担。

## 当前状态

已实现：

- Host 子进程监管（stdio shim、ready/fatal/注入表 RPC、优雅关闭、日志落盘 `~/.dcode/logs/tauri.log`）
- 网关：HTTP/1.1 流式转发、chunked 上传/下载、WebSocket 隧道、并发对话登记与取消
- 主窗口 + 原生壳窗口、无边框窗口命令（minimize / maximize / close）
- 单实例锁、托盘菜单（显示 / 设置 / 退出）、系统浏览器打开外链
- 与 Electron 壳兼容的 `desktop-preferences.json` 读写、`dcode.json` Profile 选择、
  通过共享 `lib/profiles.js` 初始化 Profile
- 桥接命令：boot/state/command/permissions/directory/locale/theme/material/onboarding/failed/renderer 状态
- 并发统计命令：`gw_stats`、`gw_conversations`、`gw_cancel`

roadmap（尚未移植）：

- Profile 创建/切换/删除、恢复助手、安全模式与失败报告
- 局域网 HTTPS 边缘、浏览器访问链接、内置浏览器访客分区
- 平台登录窗口（`dshPlatform` 当前为无操作占位）
- 文件拖放路径引用（`__DSH_HOST_PATHS__.pathFor` 返回空串，走上传回退）、剪贴板、快捷键配置
- 原生菜单与系统通知、Windows 提权/低完整性启动

## 构建与 CI

本地不编译：CI 工作流 `.github/workflows/tauri.yml` 负责测试与产物。

- `rust-tests`：Linux runner 上运行 `cargo test --release`（并发测试 + 100× 基准）。
- `bundle`：Linux（deb）、Windows（NSIS）、macOS（dmg）三平台，流程为
  `yarn workspace dcode-desktop build` → `prepare-payload.ts` → `prepare-runtime.ts` →
  `node tauri/scripts/prepare-tauri.mjs` → `npx @tauri-apps/cli@2 build --bundles <target>`，
  产物上传为 artifact。

`tauri/scripts/prepare-tauri.mjs` 只搬运既有产物：`resources/payload`、`resources/runtime`、
两个 Node 辅助脚本，以及把 `apps/desktop/lib/native-ui` 复制为 `ui/`（Tauri `frontendDist`）。

开发时（已手工构建过 `apps/desktop` 的前提下）可用环境变量覆盖资源位置：
`DCODE_PAYLOAD_DIR`、`DCODE_RUNTIME_DIR`、`DCODE_RESOURCE_DIR`、`DCODE_HOME`。

## 安全说明

- 网关只监听 `127.0.0.1` 的随机端口，页面同源访问，不对外暴露。
- 会话 cookie 与 `x-dcode-renderer` 令牌只存在于网关进程中，不再进入页面。
- Tauri capability 仅对 `http://127.0.0.1:*/*` 开放 IPC（因为端口随机），
  命令表仅暴露桌面桥与对话统计/取消，没有文件系统或 shell 执行命令。
