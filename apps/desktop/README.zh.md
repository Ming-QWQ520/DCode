# dcode-desktop

DCode 桌面应用:围绕固定版本 DeepSeek Harness 运行时与官方发布 Web 前端的 Electron 外壳。

## 职责

| 路径 | 职责 |
| --- | --- |
| `src/main.ts` | Electron 主进程:窗口、托盘、菜单、协议、IPC |
| `src/desktop-runtime.ts`、`src/host/` | Host 子进程、Profile、恢复与启动诊断 |
| `src/web-document.ts` | `dcode://app/` 文档服务与带认证的回环转发 |
| `src/client/` | 注入官方前端的渲染端能力 |
| `src/native-ui/` | 原生设置、恢复、Profile 与首次启动页面 |
| `scripts/` | 打包、运行时准备与无界面校验 |
| `build/` | 图标与 NSIS 安装脚本 |
| `vendor/deepseek-harness/` | vendored 上游打包输入（entitlements、运行时锁） |

共享桌面模块在 `@dcode/shared`,IPC 通道常量在 `@dcode/ipc-carrier`。

## 命令

```bash
corepack yarn workspace dcode-desktop build
corepack yarn workspace dcode-desktop typecheck
corepack yarn workspace dcode-desktop test
corepack yarn workspace dcode-desktop check
corepack yarn workspace dcode-desktop dev
corepack yarn workspace dcode-desktop dist:win
corepack yarn workspace dcode-desktop dist:mac
corepack yarn workspace dcode-desktop dist:linux
```

## 更新

DCode 不自营更新服务。只有部署方设置 `DCODE_VERSION_ENDPOINT` 时才检查版本,设置
`DCODE_DOWNLOAD_URL_MAC` / `DCODE_DOWNLOAD_URL_WINDOWS` 时才下载安装包;否则提供 GitHub 发布页入口。

## 产品标识

`DCode`、应用 ID `app.ming.dcode`、协议 `dcode://`、IPC 通道 `dcode:*`、数据目录 `~/.dcode`。
`DSH_*` 环境变量属于上游运行时,保持原名。
