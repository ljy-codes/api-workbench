# main 开发主线约定

`main` 保存唯一共享源码与契约，`mac` 先实现和验证新功能，`windows` 按固定主线完整提交执行系统适配。本轮版本为 main/mac **4.2.0**、Windows 目标同步版本 **4.2.1**；Windows 已恢复完整工程。固定来源、验证结果和发布缺项见 [当前验证摘要](validation/current-release.md) 与 [Windows 4.2.1 同步视觉指南](windows-rebuild/windows-4.2.1-sync-guide.md)。

## 分工

| 分支 | 定位 | 工作边界 |
| --- | --- | --- |
| `main` | 功能说明与共享基线 | 保存共享 React / TypeScript、Rust 业务、SQLite、IPC、品牌母版、测试和验收规则 |
| `mac` | 当前主要开发与交付端 | 新功能先在 Mac 实现和验证，再把稳定的共享部分同步回 `main`；负责 WebKit、Keychain、路径、窗口和 `.app/.dmg` |
| `windows` | 平台执行端 | 只执行固定 `main` 完整基线，只适配明确列出的 Windows 系统差异 |

新功能的第一实现和本机验证在 `mac` 完成。合并到 `main` 时必须同时补齐功能说明、共享类型/IPC、测试和验收条件；`windows` 再按同一契约适配对应系统代码。

### Windows 执行协议

`windows` 是高执行力的实现端，不是产品决策端，也不是新的功能来源。Windows 端只接收明确的 `main` 契约和已验证的 macOS 行为，按清单实现对应的系统适配；不能自行猜测需求、补设计或改变产品规则。

每次 Windows 开工前必须具备：对应的 `main` 提交、功能说明、输入输出/错误语义、迁移要求、Mac 验收结果和平台适配边界。执行顺序固定为：同步 `main` → 逐项映射功能 → 仅实现 Windows 系统差异 → 运行共享测试和一致性检查 → 记录 Windows 原生验收结果。共享行为有疑问时，回到 `main`/`mac` 补契约后再继续。

Windows 禁止：自行删减或改名功能、改变文案对应的错误分类、改变 DTO/IPC/SQLite 字段语义、重新设计交互流程、重画图标、引入未经契约批准的自动重试/代理/降级、把 Windows 未验证的包标成 Release。任何与 `main` 的共享代码差异都必须能解释为 Windows 系统适配；解释不了就停工。

以下任一条件出现时，Windows 只能提交阻塞报告，不能自行决策：功能说明缺失；Mac 行为尚未验收；共享类型、IPC、迁移或安全边界冲突；一致性检查失败；测试失败；无法证明 Windows 行为与功能矩阵一致。报告只需列出阻塞点、复现命令、涉及文件和需要 `main` 决定的选项。

Windows 完成后必须交付：共享提交基线、Windows 实现文件、平台差异说明、共享测试结果、Windows 构建/安装/启动/升级/卸载/回环请求结果、图标和版本校验、未完成项。恢复完整工程后若没有这些证据，状态只能是“Windows 源码候选”；完整原生验收缺项必须逐项列出，不能写成“功能已完成”。

## 必须一致的内容

- 用户能完成的功能、操作结果、错误分类、数据字段、变量作用域、鉴权规则和安全限制一致。
- IPC 命令名称、输入输出语义、SQLite 迁移结果和导入导出格式一致。
- B「双舱桥」图标母版、颜色、应用内标记和安装资源一致。
- 版本号可以按平台使用偶数/奇数修订号，但版本差异不能掩盖功能差异。

系统实现可以不同。WebKit 与 WebView2、Keychain 与 DPAPI、`.app/.dmg` 与 NSIS、路径和窗口 API 都属于平台适配，本次共享技术栈固定，不允许 Windows 自选 UI、数据库或 HTTP 引擎；系统 API 按平台方案执行。

## 功能清单

| 功能 | 必须一致的用户行为 | macOS 实现 | Windows 固定实现 |
| --- | --- | --- | --- |
| 工作区 | 项目、服务、目录、接口、环境、变量的增删改查、排序和作用域规则一致 | React/TypeScript + Tauri IPC + SQLite | 固定共享 React/Tauri + WebView2；原样复用组件、DTO 和迁移 |
| 请求编辑 | 方法、URL、Query、Headers、鉴权、JSON/文本/表单/multipart、环境覆盖和预览一致 | 共享请求编辑器；文件路径由 macOS 适配层校验 | 使用 Windows 路径与文件 API，拒绝越权路径并保持错误分类一致 |
| 执行安全 | 生产确认、变量解析、敏感值脱敏、超时、取消、响应上限、重定向不跟随和不自动重试一致 | Rust reqwest + WebKit 前端 | 固定 Rust reqwest/Rustls；原样复用引擎，禁止隐式重放 |
| 响应分析 | 状态、Headers、正文、JSON 折叠/表格、搜索上下定位、差异、诊断和传输大小一致 | Rust 诊断 DTO + CodeMirror/Worker | 复用同一 UI/解析/诊断代码与限制，禁止重写组件 |
| 请求历史 | 本机有界持久化、项目/环境筛选、响应对比、恢复草稿、敏感字段不复活一致 | WebView 本机存储 + SQLite 响应缓存 | 固定 WebView localStorage 与 SQLite 缓存；容量和恢复规则原样保留 |
| 导入导出 | cURL/OpenAPI/JSON 工具、导入格式、导出脱敏和兼容错误一致 | 共享 TypeScript 适配器 | 可使用原生文件选择器，格式与共享适配器保持一致 |
| 品牌和状态 | B「双舱桥」图标、环境风险、保存/运行状态及泊岸信息归属一致；正常态不保留独立 PULSE 横条 | `.app/.dmg`、WebKit 窗口和 Keychain | 复用同一固定 main 界面；`.exe`/NSIS、WebView2 和 DPAPI 只作系统适配 |

## 固定实现方式

共享技术栈强制采用 React + TypeScript + CSS + CodeMirror、Rust/Tauri 2、SQLite/rusqlite、reqwest/Rustls、npm/Cargo 锁文件。Windows 壳使用 WebView2、DPAPI、现有 NSIS/PowerShell；精确版本、命令及文件白名单见 [固定实现方案](windows-rebuild/platform-plan.md)。禁止切换 WinUI/WPF/Qt/Electron、另造 UI/HTTP 层或升级依赖。平台代码只在白名单和既有条件编译内适配。

每项新功能在 `main` 至少留下：

1. 用户流程和边界条件；
2. 数据库/IPC/类型变更与迁移策略；
3. Mac 实现位置和 Windows 允许适配边界；
4. 安全、性能、内存和兼容性注意点；
5. 自动测试、原生测试和可验收结果。

## 注意点

- 完整保留主线 Mac 条件编译文件和构建脚本；Windows 只运行 Windows 分支/脚本，不硬编码 Mac 路径或调用 Keychain/WebKit。
- 不在平台分支悄悄改变业务校验、变量解析、鉴权、响应限制或错误语义。
- 新字段必须有默认值和迁移；旧数据库、旧导入文件和敏感值处理必须验证。
- 凭据不得写入日志、诊断包、Release 说明或明文测试数据；请求历史、响应缓存和导出必须遵守容量与脱敏规则。
- 低消耗优先：限制响应和历史容量，避免重复事件监听，长 JSON 使用 Worker，派生集合使用 memo，发送写请求不得隐式自动重试。
- 现有平台修复不能因同步或重写被删除；冲突按“共享行为取 `main`、系统适配保留目标平台”逐项处理。

## 测试范围与验收标准

| 层级 | 范围 | 通过条件 |
| --- | --- | --- |
| 共享单元 | React/TypeScript、Rust 引擎、SQLite 迁移、IPC、导入导出、脱敏 | `npm run test:ci`、`sh scripts/mac.sh test` 或 Windows 等价命令全部通过 |
| 构建契约 | 类型检查、生产构建、版本、打包、品牌资源 | `npm run check:version`、`npm run build`、`npm run test:packaging` 通过 |
| 分支一致性 | `src`、共享 Rust、迁移、IPC、依赖、图标 SHA-256 | `node scripts/check-platform-parity.mjs --base <完整main-SHA> --targets windows,mac` 通过 |
| Mac 原生 | WebKit、Keychain、路径、窗口、Intel/arm64 包、安装启动 | 在 Mac 上构建、安装、启动、回环请求、签名和图标核对完成 |
| Windows 原生 | WebView2、DPAPI、路径、窗口、安装卸载、EXE 图标 | 在 Windows 构建机完成安装、启动、升级/卸载和回环请求；不能用 Mac 交叉构建代替 |
| 产品验收 | 功能矩阵逐项操作、错误/取消/生产确认、旧数据迁移 | 两端用户可见行为一致；平台差异有记录且不改变功能 |

全部共享、平台与成对界面门禁通过后才可标记完整验收完成；缺项按 [验收规范](windows-rebuild/acceptance.md) 记录为 FAIL/BLOCKED。用户授权提供预发布包时，须保留未覆盖范围与限制，不能将候选或本机安装成功写成完整原生发布验收通过。
