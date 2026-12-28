# 当前版本验证摘要

状态：**macOS 4.2.0 新版本已完成全量测试、重新构建、本机升级启动与原数据读回核对，提供预发布；Windows 待按固定 4.2.0 主线基线同步升级至 4.2.1，完整跨平台原生发布验收仍为 BLOCKED**。

## 固定源码

| 项目 | 完整 SHA |
| --- | --- |
| 4.2.0 产品代码、测试与视觉对照截图（main / mac） | `ee7cfe52bb7ec835469593144c34839c4580f48b` |
| 上一轮 4.1.0 main / mac 发布提交 | `afe6f2c59877833437c08a8d43c72896eb277156` |
| 上一轮 4.1.1 Windows 已发布同步提交 | `1b910be0b10fb17822e489d3efeeed99db3f1289` |

`ee7cfe52bb7ec835469593144c34839c4580f48b` 包含全部 4.2.0 共享前端、Rust 存储优化、新增 `restore_workspace_backup` 命令、macOS 钥匙串内存缓存与工具链改进、9 张 `1000×700` 合成数据效果图及自动化测试；第三方依赖及锁定解析结果保持不变。最终 main/mac 标签提交仅在本提交之上补齐本验证摘要与 `baseline.json`，不改动任何产品源码。

Windows 执行端请直接按 [Windows 4.2.1 同步实施与视觉对照指南](../windows-rebuild/windows-4.2.1-sync-guide.md) 从本轮 `main` 提交整批同步构建 **4.2.1**。在 Windows 完成 4.2.1 同步前，`check-platform-parity.mjs --targets mac,windows` 对 `mac` 通过、对尚未同步的 `windows`（`4.1.1`）如实报告待同步差异，不放宽检查器。

## 4.2.0 本轮新增与优化核验（2026-12-27）

| 范围 | 实际结果 |
| --- | --- |
| 版本与依赖契约 | macOS/main `4.2.0`，五处应用版本元数据一致（`npm run check:version` 退出 0）；打包与品牌契约 16/16 通过，一致性检查器回归 9/9 通过；第三方锁定依赖不变 |
| 前端全量单元与集成 | 81 个测试文件 / **1166 项测试全部通过**（新增 `Optimizations.test.tsx` 等覆盖历史落盘预算裁剪、只读响应折叠复用与免注释重扫、侧栏定位/右键操作、批量编辑、内联补全、路径参数提取、命令面板动态跳转、工作区筛选）；`tsc -b && vite build` 生产构建退出 0 |
| macOS Rust 引擎与存储 | **159 项单元测试 + 2 项集成工作流全部通过**，0 failed（原有 1 项真实登录钥匙串测试保持 ignored）；覆盖 SQLite 配置表局部完整性校验、`request_pair` 批量读取去 N+1、`prepare_cached` 写入、`restore_backup` 只读预检与安全快照回滚、孤儿 `EBWebView-recovery-*` 清理、钥匙串 32 字节密钥校验 |
| macOS 原生构建与签名 | Intel x64 `EnvDock.app` 与 `EnvDock_4.2.0_x64.dmg` 锁定构建退出 0；`codesign --verify --deep --strict` 验证通过，保留 `local.apiworkbench.desktop` 标识与 B「双舱桥」ICNS 图标 |
| macOS 本机升级与数据读回 | 升级前完整备份 `~/Library/Application Support/local.apiworkbench.desktop`；4.1.0 → 4.2.0 覆盖安装 `/Applications/EnvDock.app` 并启动成功，SQLite `quick_check=ok`，`revision` 及全部业务表/缓存表行数与升级前 100% 一致，未调用任何业务接口 |

| 预发布安装包 | 大小 | SHA-256 |
| --- | --- | --- |
| `EnvDock_4.2.0_x64.dmg` | `6,455,208` 字节 | `9ee15067f0da2b5b80ad8748af88041a00d237a56f81d7e47b854c6f2824e658` |
| `EnvDock_4.1.1_x64-setup.exe`（上一轮 Windows 包，待同步 4.2.1） | — | `6458e12b950e11c7be5a22e22d2923316b78a09a4946fafcae1b9bf469a3dbfc` |

安装包不包含工作区、响应缓存、业务截图或凭据；项目 MIT 及第三方许可随发布提供。Mac 为 Intel ad-hoc 签名、未公证。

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

- **Windows 4.2.1 同步构建与本机升级验收**：待在 Windows 构建机从本轮 `main` 固定 SHA 同步生成 `EnvDock_4.2.1_x64-setup.exe` 并核验上述新功能与 `restore_workspace_backup` DPAPI 兼容。
- Windows 10 22H2、Windows 100% / 125% / 150% DPI，不能以 200% 结果替代。
- 固定偏好下严格跨平台几何一致性、两端原生动态发送/取消及跟随系统主题变化。
- Windows Git 依赖检查器在 Windows 环境的回归仍受阻；Windows 完整卸载/保留数据/显式清理全链及其他历史版本升级路径仍需补齐。
- Apple Silicon 真机启动、完整性能定量基准；macOS Developer ID 签名/公证与 Windows Authenticode 签名尚无。

[验收清单](../windows-rebuild/acceptance.md) 的必需项全部保留。上述缺项未被改成 PASS；提供预发布包时须保留这些限制，不能声明完整跨平台验收完成。
