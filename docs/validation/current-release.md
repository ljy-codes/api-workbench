# 当前版本验证摘要

> Windows 当前预发布为 [4.2.3](windows-4.2.3.md)，同步 main/mac `110eb56effbdc70a66234017ebf8d8ca1075eae3`。下文保留 4.2.1 的历史验收记录。

状态：**macOS 4.2.0 与 Windows 4.2.1 新版本均已完成全量测试、重新构建、本机原位升级启动与原数据读回核对，两端源码一致性检查全部通过，提供预发布；完整跨平台原生发布验收仍存在以下缺项**。

## 固定源码

| 项目 | 完整 SHA |
| --- | --- |
| 4.2.0 产品代码、测试与视觉对照截图（main / mac） | `ee7cfe52bb7ec835469593144c34839c4580f48b` |
| 4.2.0 main / mac 发布标签提交 | `a71c9e6d115bb76aac3e94aed6c6b7b567049d84` |
| 4.2.1 Windows 同步构建提交（windows） | `36f9b5252a5386fdb107503b50f33638668440d1` |
| 上一轮 4.1.0 main / mac 发布提交 | `afe6f2c59877833437c08a8d43c72896eb277156` |
| 上一轮 4.1.1 Windows 已发布同步提交 | `1b910be75d1cd7a0de8faf28aeda3c485388af19` |

`ee7cfe52bb7ec835469593144c34839c4580f48b` 包含全部 4.2.0 共享前端、Rust 存储优化、新增 `restore_workspace_backup` 命令、macOS 钥匙串内存缓存与工具链改进、9 张 `1000×700` 合成数据效果图及自动化测试；第三方依赖及锁定解析结果保持不变。Windows 分支 `36f9b5252a5386fdb107503b50f33638668440d1` 从固定 `a71c9e6d115bb76aac3e94aed6c6b7b567049d84` 整批同步共享源码，仅按平台奇数修订号规则更新应用自身 5 处版本元数据为 `4.2.1`，`check-platform-parity.mjs --base a71c9e6d115bb76aac3e94aed6c6b7b567049d84 --targets mac,windows` 双端均报告 `shared=0, brand=0, IPC=same, dependencies=0, platform adapters=0`。

## 4.2.0 本轮新增与优化核验（2026-12-27）

| 范围 | 实际结果 |
| --- | --- |
| 版本与依赖契约 | macOS/main `4.2.0`，五处应用版本元数据一致（`npm run check:version` 退出 0）；打包与品牌契约 16/16 通过，一致性检查器回归 9/9 通过；第三方锁定依赖不变 |
| 前端全量单元与集成 | 81 个测试文件 / **1166 项测试全部通过**（新增 `Optimizations.test.tsx` 等覆盖历史落盘预算裁剪、只读响应折叠复用与免注释重扫、侧栏定位/右键操作、批量编辑、内联补全、路径参数提取、命令面板动态跳转、工作区筛选）；`tsc -b && vite build` 生产构建退出 0 |
| macOS Rust 引擎与存储 | **159 项单元测试 + 2 项集成工作流全部通过**，0 failed（原有 1 项真实登录钥匙串测试保持 ignored）；覆盖 SQLite 配置表局部完整性校验、`request_pair` 批量读取去 N+1、`prepare_cached` 写入、`restore_backup` 只读预检与安全快照回滚、孤儿 `EBWebView-recovery-*` 清理、钥匙串 32 字节密钥校验 |
| macOS 原生构建与签名 | Intel x64 `EnvDock.app` 与 `EnvDock_4.2.0_x64.dmg` 锁定构建退出 0；`codesign --verify --deep --strict` 验证通过，保留 `local.apiworkbench.desktop` 标识与 B「双舱桥」ICNS 图标 |
| macOS 本机升级与数据读回 | 升级前完整备份 `~/Library/Application Support/local.apiworkbench.desktop`；4.1.0 → 4.2.0 覆盖安装 `/Applications/EnvDock.app` 并启动成功，SQLite `quick_check=ok`，`revision` 及全部业务表/缓存表行数与升级前 100% 一致，未调用任何业务接口 |

## 4.2.1 Windows 同步构建与本机升级核验（2026-12-28）

| 范围 | 实际结果 |
| --- | --- |
| 环境与工具链 | Windows 11 Pro 26H2（Build 26300.10253，x64，100% DPI / 96 DPI）、WebView2 Runtime `159.0.4402.78`、Node `v24.15.0` / npm `11.12.1`、Rust/Cargo `1.99.1`（MSVC `19.44.35230` / Windows SDK `10.0.26100.0`） |
| 版本、契约与双端一致性 | Windows `4.2.1`，五处应用版本元数据一致（`npm run check:version` 退出 0）；打包与品牌契约 16/16 通过；一致性检查器自测 9/9 在 Windows 原生通过；`check-platform-parity.mjs --base a71c9e6d115bb76aac3e94aed6c6b7b567049d84 --targets mac,windows` 双端均 PASS（`shared=0, brand=0, IPC=same, dependencies=0, platform adapters=0`） |
| 前端与 Rust 全量测试 | 前端 **81 文件 / 1165 项通过**，`tsc -b && vite build` 退出 0；Rust 锁定测试 **178 项单元测试 + 2 项集成工作流全部通过**（0 failed, 0 ignored），涵盖 SQLite 配置表局部校验、`request_pair` 批量读取、`restore_backup` 只读预检与安全快照、DPAPI 秘密加解密及孤儿 `EBWebView-recovery-*` 目录清理 |
| Windows 安装器与迁移/卸载链路 | 锁定 NSIS 安装包构建（`.\scripts\build-installer.ps1`）退出 0；数据迁移 42/42、卸载数据清理 38/38、安装器参数解析 12/12、NSIS 隔离卸载集成 7/7、WebView2 自动准备 24/24、安装器依赖链路 9/9 全部通过 |
| Windows 本机 4.1.1 → 4.2.1 原位升级 | 升级前完整备份 `%LOCALAPPDATA%\ApiWorkbench`；静默原位升级至原安装路径 `D:\Program File\EnvDock`，二进制与卸载注册表均更新为 `4.2.1`，全部桌面/开始菜单/任务栏快捷方式保持指向有效；正式路径启动窗口正常响应、无孤儿 `EBWebView-recovery-*` 目录，优雅退出后 SQLite `quick_check=ok`、`schema_migration=3`、`revision=483` 及全部 15 张表记录数与升级前 100% 一致，未调用任何业务接口 |

| 预发布安装包 | 大小 | SHA-256 |
| --- | --- | --- |
| `EnvDock_4.2.0_x64.dmg` | `6,455,208` 字节 | `9ee15067f0da2b5b80ad8748af88041a00d237a56f81d7e47b854c6f2824e658` |
| `EnvDock_4.2.1_x64-setup.exe` | `4,490,297` 字节 | `e446682b78e957c78369d85262ac9cc1fc318a79d66f1ee2bb3ce292a11b0460` |

两份安装包均不包含工作区、响应缓存、业务截图或凭据；项目 MIT 及第三方许可随发布提供。Mac 为 Intel ad-hoc 签名、未公证；Windows EXE 未做 Authenticode 签名。

## 4.2.0 合成数据视觉对照预览（供 Windows 4.2.1 同步验收）

完整分步说明见 [Windows 4.2.1 同步实施与视觉对照指南](../windows-rebuild/windows-4.2.1-sync-guide.md)：

| 场景 | 合成数据实机截图（`1000×700`） |
| --- | --- |
| 侧栏定位当前接口 & 节点五项右键菜单 | ![侧栏定位与右键菜单](screenshots/v4.2.0/01-sidebar-locate-context-menu.png) |
| 路径查询参数一键提取 & `{{变量}}` 内联补全 | ![路径参数提取与变量补全](screenshots/v4.2.0/02-url-query-extract-variable-complete.png) |
| Headers 多行文本批量编辑（Bulk Edit） | ![Headers 批量编辑](screenshots/v4.2.0/03-headers-bulk-edit.png) |
| 请求头名称常用标准 Header 内联补全 | ![Header 名称补全](screenshots/v4.2.0/04-headers-name-autocomplete.png) |
| 命令面板（`Cmd/Ctrl+Shift+P`）动态搜索跳转 | ![命令面板动态跳转](screenshots/v4.2.0/05-command-palette-jump.png) |
| 工作区管理实时筛选与复制接口 | ![工作区管理筛选](screenshots/v4.2.0/06-workspace-manager-filter.png) ![工作区管理复制接口](screenshots/v4.2.0/07-workspace-manager-clone.png) |
| 浅色主题 & 设置页「从备份文件恢复…」 | ![浅色主题与备份恢复](screenshots/v4.2.0/08-light-theme-settings-backup-restore.png) |
| 石墨黑主题工作台与 JSON 正文编辑 | ![石墨黑主题工作台](screenshots/v4.2.0/09-graphite-theme-workbench.png) |

## 仍缺少的验收

- Windows 10 22H2，以及 Windows 125% / 150% / 200% DPI（本轮 4.2.1 实测为 Windows 11 26H2、100% DPI；前序 4.1.1 实测为 200% DPI，单档 DPI 结果不能替代其余档位）。
- 固定偏好下严格跨平台几何一致性、两端原生动态发送/取消及跟随系统主题变化。
- Windows 面向所有历史版本升级路径的完整实机卸载/保留数据/显式清理全链（隔离合成 NSIS 卸载与依赖集成用例已全通，本轮实机仅验证 4.1.1 → 4.2.1 原位升级）。
- Apple Silicon 真机启动、完整性能定量基准；macOS Developer ID 签名/公证与 Windows Authenticode 签名尚无。

[验收清单](../windows-rebuild/acceptance.md) 的必需项全部保留。上述缺项未被改成 PASS；提供预发布包时须保留这些限制，不能声明完整跨平台验收完成。
