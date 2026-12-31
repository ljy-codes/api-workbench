# EnvDock · 旗舰版

纯本地接口调试工具，使用 React、TypeScript、Rust/Tauri 与 SQLite。支持项目与环境管理、HTTP 请求、响应分析、离线导入导出和临时开发工具。业务数据保存在本机，无账号、云同步、遥测或自动更新。

## 版本与下载

| 平台 | 本轮版本 | 安装包入口 |
| --- | --- | --- |
| macOS Intel x64 | **4.2.0** | [macOS 旗舰版 Release](https://github.com/ljy-codes/api-workbench/releases/tag/v4.2.0-mac-旗舰版) |
| Windows x64 | **4.2.3** | [Windows 旗舰版 Release](https://github.com/ljy-codes/api-workbench/releases/tag/v4.2.3-windows-旗舰版) |

Windows **4.2.3** 预发布同步了 mac/main 的导航调整。请求时间线、JSON 工具和临时开发工具箱在右侧全宽打开。变量配置可从请求编辑区「变量」进入，工作区管理可从侧栏「+」进入。详见 [验证记录](docs/validation/windows-4.2.3.md)。

上一轮 macOS **4.2.0** 与 Windows **4.2.1** 同步发布预发布安装包，已完成全量自动化测试、锁定构建及本机升级与原数据读回核对：修复请求时间线落盘反转并消除重复序列化开销；将大 JSON 折叠计算移入后台 Worker 并按文档变更增量渲染注释；优化 SQLite 高频配置校验与批量读写并加入 macOS 钥匙串内存缓存；新增侧栏一键定位与右键编辑/复制/删除、工作区管理实时筛选、Params/Headers 批量编辑与内联补全、路径查询参数一键提取、命令面板跨接口/环境/项目动态跳转、设置页备份文件一键校验恢复及孤儿恢复目录自动清理。两端复用同一套共享源码、功能、界面与 B「双舱桥」图标（见 [Windows 4.2.1 同步视觉指南](docs/windows-rebuild/windows-4.2.1-sync-guide.md)），完整发布范围与缺项见 [验证摘要](docs/validation/current-release.md)。

## 安装与数据

### macOS

打开 DMG，将 `EnvDock.app` 拖到「应用程序」。Intel 为本轮构建目标；Apple Silicon 尚未完成真机验收，不提供已验证的 arm64 包。当前使用 ad-hoc 签名，尚无 Developer ID 签名或公证。

工作区位于 `~/Library/Application Support/local.apiworkbench.desktop/`，与应用包分开。敏感变量和响应缓存使用登录钥匙串中的密钥加密；数据库备份不能替代钥匙串密钥备份。升级前保存草稿、退出应用并备份完整数据目录。技术说明见 [macOS 适配](docs/macOS.md)。

### Windows

运行 `EnvDock_4.2.3_x64-setup.exe`。默认安装到 `%LOCALAPPDATA%\EnvDock`，仅面向当前用户；开始菜单文件夹为 `EnvDock`，桌面快捷方式可选。不要求安装 Node.js、Rust、编译器或 SDK。

- 工作区保存在 `%LOCALAPPDATA%\ApiWorkbench`，沿用内部目录名以兼容旧版。新装得到空工作区，不自动读取其他工具或旧便携版数据。
- 需要 Microsoft WebView2 Runtime。缺失时安装器会联网准备，校验微软签名并重新检测；准备成功前保留旧程序。失败时提供重试、官方安装页面或退出，静默安装返回非零错误码。
- 当前 EXE 未做 Authenticode 签名。请核对 Release 来源与 SHA-256。
- 升级保留工作区；不要将业务数据目录选作程序安装目录。

### 从 Windows 旧便携版迁移

先保存并关闭所有实例，在安装版首次启动前，以同一台电脑、同一 Windows 用户运行源码中的迁移脚本：

```powershell
.\scripts\migrate-local-data.ps1 -SourceDirectory 'D:\旧便携目录\ApiWorkbenchData' -ConfirmSameWindowsUser
```

脚本备份并校验数据库及 WAL/SHM 后复制，保留源目录；目标已有数据库时拒绝覆盖。`-ConfirmSameWindowsUser` 是操作者确认，不是解密检测，DPAPI 密文不能保证跨用户或电脑使用。不要在应用运行时只复制 `app.db`，也不要直接覆盖已有工作区；需要合并时分别备份后使用项目导入。

### Windows 卸载

通过「已安装的应用」或安装目录的 `uninstall.exe` 卸载，默认保留工作区。勾选“同时删除本地工作区数据”并二次确认后，才清理以下应用专属目录及其内部备份：

- `%LOCALAPPDATA%\ApiWorkbench`
- `%LOCALAPPDATA%\local.apiworkbench.desktop`
- `%APPDATA%\local.apiworkbench.desktop`

完整清理不删除目录外的导出、迁移恢复副本、旧便携目录、其他工具或共享 WebView2。重要备份应存到上述目录之外。链接、占用或权限错误会停止卸载；删除可能部分完成，按提示检查后重试。升级不会清数据。

静默卸载 `uninstall.exe /S` 保留数据；只有独立且大小写精确的 `/PURGE` 参数授权清理，即 `uninstall.exe /S /PURGE`。`/PURGE=0` 等变体不触发清理。使用原 Windows 用户执行，不以 SYSTEM 或其他用户运行。

## 开始使用

1. 在「工作区管理」创建项目、服务与接口，在「环境矩阵」为服务配置各环境基础地址。
2. 选中接口和环境，填写相对路径、Params、Headers、Auth 与 Body。接口名称、方法和路径共享，其他请求配置按接口 × 环境独立保存。
3. 使用 Cmd/Ctrl+S 保存，Cmd/Ctrl+Enter 发送。切换项目、环境、接口或标签会先自动保存；失败保留草稿并停止切换。发送和预览也先保存，生产环境发送另需确认。
4. 在响应区查看 JSON、原文、表格、搜索、比较与执行详情。请求时间线支持有限历史、两条响应比较与恢复草稿；恢复不会自动发送。

服务地址统一在环境矩阵维护，变量用于 token、用户 ID 等参数。变量按项目 → 服务 → 环境 → 服务与环境绑定 → 接口 → 本次临时的顺序覆盖，只替换一次。没有环境时可使用「临时请求」，填写完整 HTTP/HTTPS URL；临时多标签只保存在当前会话内。

「变量来源」只查看有效的脱敏预览快照；主动点击生成后才执行原生解析。配置或上下文变化后旧快照失效。宽屏可停靠，窄窗复用变量页签。

左侧 JSON 工具提供格式化、精确双栏对比、转义还原与字段提取；开发工具箱提供 URL、Base64、时间戳、JWT 结构及 SQL 字符串列表。草稿仅在工具窗口内存中。JWT 查看不验证签名，SQL 只生成文本。

「设置 → 导入导出」支持项目文件、受限 Postman/Yaak/cURL 和离线 OpenAPI/Swagger JSON/YAML；导入先预览，只生成草稿，不执行脚本、命令或外部引用。OpenAPI 更新保留已有本地配置，不删除文档中消失的接口。工具不承诺完整兼容第三方格式。

设置支持浅色、深色、跟随系统、石墨黑和请求/响应上下或左右分屏，布局与主题仅在本机保存。Cmd/Ctrl+Shift+P 打开命令面板，`/` 或 Cmd/Ctrl+K 聚焦接口搜索，Cmd/Ctrl+Shift+T 恢复最近关闭标签。

## 数据与能力限制

- HTTP/1、TLS 校验开启；不自动跟随重定向、不自动重试，不支持代理配置或 OAuth 授权流程。取消停止客户端等待，不代表服务端回滚。
- 响应正文预览最多 2 MiB，超限停止接收并标记截断；接收量不表示完整响应大小。JSON 变量仅支持字符串值，不支持键名或裸 JSON 结构占位符。
- 每个接口 × 环境只缓存最近一次响应，加密响应缓存总预算为 64 MiB；手工备份不自动删除。设置中的数据清理可另行选择清空请求正文/表单，需要确认。
- 请求时间线会话预算为 50 条 / 16 MiB，跨重启投影为 50 条 / 4 MiB 的 WebView localStorage JSON。历史未加密，可能包含正文与字面量凭据；不能视为完整归档或声称所有本机数据均加密。
- 导出与排查包会脱敏已识别凭据；分享前仍需人工复核业务文本。支持「备份已保存工作区」与「从备份文件恢复…」（恢复前自动留存当前库快照）；没有脚本、接口串联或批量测试；尚无完整启动耗时与峰值内存定量基准。

## 开发与验证

长期分支为 `main`、`mac`、`windows`。`main` 保存共享源码与契约，Mac 先验证新功能，Windows 按固定主线提交适配。开工前阅读 [主线约定](docs/main-development-guide.md) 和 [平台执行入口](docs/windows-rebuild/README.md)。

使用 `.nvmrc` 指定的 Node 22、锁定依赖和平台工具链；不提交工具链、依赖缓存或交付物。

```sh
npm ci
npm run desktop:mac       # macOS 开发，需 Rust 与 Xcode Command Line Tools
npm run build:mac         # Intel/macOS 本机架构构建
```

```powershell
.\scripts\dev.ps1             # Windows 开发，需 Rust MSVC、Build Tools/SDK、WebView2
.\scripts\build-installer.ps1 # Windows NSIS 安装器
```

`npm run dev` 仅为内存前端预览，不能实际保存业务工作区或发送请求。macOS 完整测试使用 `sh scripts/mac.sh test`，Windows 使用 `scripts/test.ps1`；另需 `npm run check:version`、`npm run test:ci`、`npm run test:packaging`、`npm run build` 和带 `--locked` 的 Cargo 测试。完整命令与平台门禁见 [验收规范](docs/windows-rebuild/acceptance.md)。网络验证只使用临时数据和 `127.0.0.1`，不调用业务接口。

`src/` 为共享界面，`src-tauri/` 为原生引擎、存储与平台包装，`scripts/` 为开发/测试/构建，`assets/brand/` 为品牌母版。更多规范见 [文档索引](docs/README.md)。旧设计与旧发布记录通过 Git 历史追溯。

## 许可

原创代码采用 [MIT License](LICENSE)，`Copyright (c) 2026 ljy-codes`。第三方依赖仍适用各自许可证；Tauri 安装模板许可见 `src-tauri/installer/TAURI-LICENSE-MIT`，YAML ISC 许可见 `public/third-party-notices.txt`。分发包保留相关许可。MIT 源码许可与系统代码签名是不同事项。
