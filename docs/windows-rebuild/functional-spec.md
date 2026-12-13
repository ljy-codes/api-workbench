# Windows 重建：功能与数据契约

**2026-12-13 本轮状态**：用户已明确要求 Mac、Windows 都切换到本轮版本。本轮将已验证的完整 4.0.0 共享工程及 UI 整理候选整批归入本地 `main`，两平台同步同一固定主线来源；版本仍为 4.0.0，不推送、不创建正式 Release。下文 2026-12-03/05 的待重建、未派工及 3.x 记录属于历史，不覆盖本轮授权。固定来源、同步范围与仍缺少的原生发布验收见[本轮同步记录](../validation/ui-refresh-source-sync-2026-12-13.md)。

状态：重建规范。`windows` 清空后不代表功能已实现；完成下表全部编号并通过 [验收规范](acceptance.md) 才能恢复“可交付”状态。执行时固定 `main` 的同一个提交 SHA，Mac 与 Windows 的代码、样例、测试均取该提交；不能边实施边选择不同版本的文件。

本分支包含已实现并验证的 macOS 4.0.0 旗舰版；用户后续已授权提交、推送并创建旗舰版标签。本次未产生新的 main / Windows 派工 SHA，旧 Windows 3.0.x 任务仍读其固定提交内契约。4.0.0 不增加 Rust DTO/IPC、数据库迁移、依赖或容量，主要改变界面组织、来源快照有效性和交互。

本轮技术路线固定为复用 `main` 的 React/TypeScript/CSS、Rust/Tauri、SQLite、CodeMirror、reqwest 及现有锁文件。**不得另写一套 UI、请求引擎、变量解析、导入导出、存储业务或主题系统。** Windows 只适配原生窗口、WebView2、文件路径/选择器、DPAPI、构建与安装交付。组件、函数与测试是精确算法定义，下文用于解释它们的用户行为，不能用文字摘要替代原文件。

## 1. 当前精确契约的位置

| 内容 | 唯一实现来源 |
| --- | --- |
| 前端 DTO（所有字段名、可选项、枚举） | `src/types.ts` |
| Rust DTO 与 serde/default 行为 | `src-tauri/src/models.rs` |
| 前端 IPC 参数、命令名与错误封装 | `src/lib/ipc.ts`、`src/lib/request-diagnostics.ts` |
| 原生命令注册、授权与调度 | `src-tauri/src/lib.rs` 的 `data_directory()` 之前部分及 `generate_handler!` |
| SQLite 字段、约束、迁移顺序 | `src-tauri/migrations/001_initial.sql`、`002_service_auth_form.sql`、`003_environment_configs.sql`、`src-tauri/src/store.rs` |
| 实际页面与交互 | [界面规范](ui-spec.md)、`src/App.tsx`、`src/components/`、`src/hooks/` |
| 契约入口与建议 | `docs/contract.md` 指向当前 DTO/IPC 契约；`docs/ui-vision/` 是建议，不是完整已实现功能，不能据此另外重画 UI |

所有 JSON 字段使用 camelCase；Rust 使用 `serde(rename_all = "camelCase")`。ID 为非空字符串；Pair 以有序列表保存，不能变为字典而丢失重复项。新增默认值、字段校验、错误文本不得由 Windows 自行重定。

## 2. 功能逐项实施清单

| 编号 | 输入与操作 | 必须得到的结果和边界 | 复用文件 / 验证入口 |
| --- | --- | --- | --- |
| F01 工作区 | 首次启动、创建/编辑/删除项目、服务、目录、接口 | 初始无业务种子；项目归属、目录父子、唯一 ID、同位置命名校验与删除确认一致。服务/环境顺序持久化；不能跨服务挂目录、跨项目取环境或形成目录环 | `workspace.ts`、`EntityManager.tsx`、`EntityEditor.tsx`、`Sidebar.tsx`、`store.rs`；`App.tree-actions`、`EntityManager`、Rust store tests |
| F02 保存与切换 | 编辑后保存；切项目/环境/接口；关闭标签 | 草稿保持在内存，保存采用 revision CAS；成功后使用服务器返回 revision；自动保存失败保留草稿并停止切换。拒绝脏数据重载；不得靠重新加载悄悄丢草稿 | `useWorkbench.ts`、`store.rs`；`useWorkbench`、`App.desktop`、`App.environment-matrix` tests |
| F03 环境矩阵 | 配置服务×环境地址及启用状态，调序 | 仅使用当前项目中唯一且启用的绑定，缺失/停用不回落其他环境；地址统一在矩阵维护。旧重复环境地址变量仅在无引用且非秘密时合并，保留仍被引用的兼容项 | `EnvironmentMatrix.tsx`、`service-addresses.ts`、`engine/prepare.rs`；`App.service-addresses` tests |
| F04 环境覆盖 | 同一接口切环境并改参数 | 名称/方法/路径共享；Query、Headers、auth、bodyType/body、form、timeoutMs 按环境分别保存；首次无覆盖时用旧默认配置，环境不能借此跨项目引用 | `environment.ts`、`RequestEditor.tsx`、`store/v3_tests.rs`；`environment.test.ts` |
| F05 请求编辑 | 修改方法、路径、Query、Headers、正文、超时 | Query/Header 保留顺序、重复键、enabled；正文支持 none/json/text/form/multipart。JSON 支持行/块注释，格式化和发送前按现有规则剥离，字符串内注释样式原样保留；非法 JSON/未闭合注释报错 | `RequestEditor.tsx`、`FormEditor.tsx`、`CodeEditor.tsx`、`json-comments.ts`、`engine/body.rs` |
| F06 URL/变量 | baseUrl + 相对 path + Query；六层变量 | 优先级项目→服务→环境→绑定→接口→本次临时，后层覆盖前层；大小写敏感，空值是有效覆盖，缺失拒绝，非递归替换。保留 gateway 前缀，Query 编码一次；拒绝 path authority、穿越、CR/LF、危险 URL，不猜测其他地址 | `engine/variables.rs`、`url_builder.rs`、`prepare.rs`；Rust engine tests |
| F07 鉴权/公共 Header | 服务默认 Header/auth；接口继承或覆盖 | auth 缺省继承；显式 none 关闭；支持 Bearer、Basic、API Key header/query。接口 Header 按展开名称忽略大小写覆盖服务整组。凭据支持直接值或合法变量引用；秘密不因普通层覆盖就变成可显示值；拒绝冲突/控制字符 | `AuthEditor.tsx`、`engine/auth.rs`、`prepare.rs`、`store.rs`；`FrontendV02`、Rust `engine/tests/v02.rs` |
| F08 预览/cURL/生效来源 | 点击预览、复制 cURL，或查看已有来源快照 | 打开来源只读取有效脱敏快照；无/失效快照需明确生成动作，沿用先保存再原生解析，不联网/读上传文件。编辑/切换上下文后失效，过期异步结果不回填；只展示生效来源，不推算完整覆盖链。URL/秘密字段遮罩；cURL 仅导出脱敏 POSIX 引号文本，文件路径占位，绝不调用 shell；HEAD 规则不变 | `useWorkbench.ts`、`RequestEditor.tsx`、来源组件、`engine/curl.rs`、`prepare.rs`；前端快照/来源 tests、Rust v02 tests |
| F09 执行/生产确认 | 点击发送或 Ctrl+Enter | 必须属于已保存图结构，草稿先保存；生产环境确认在联网/读上传文件之前。executionId 关联发起请求和环境，切页/切接口不移走响应；相同接口/环境不能重复并发；不允许前端绕过原生校验 | `useWorkbench.ts`、`lib.rs`、`executions.rs`、`engine.rs`；`App.desktop`、Rust command tests |
| F10 网络/取消 | HTTP 请求、超时或取消 | 原生 Rust 发送 HTTP/1.x；TLS 证书与主机名检查开启；不跟随重定向、不用系统代理、不自动重试。4xx/5xx 是可查看 HTTP 响应。超时/取消覆盖排队快照、准备、连接、Headers、正文接收；取消不承诺服务端回滚 | `engine.rs`、`engine/transport.rs`、`executions.rs`；Rust engine/diagnostics tests |
| F11 文件上传 | 原生选择文件、form/multipart 发送 | text form 不读文件；multipart 在授权后受总超时/取消控制地读取；文件/父目录路径按平台验证，用户符号链接/重解析点不可绕过；拒绝文件名控制字符，错误不回显本地秘密路径 | `FormEditor.tsx`、`engine/upload.rs`、`platform_paths.rs`；Rust v02/upload tests |
| F12 响应正文 | 完成响应或失败、切 JSON/文本/表格 | 显示状态、实际耗时、已接收大小、Headers、正文、执行环境；截断明确提示，不能把接收字节数当总大小。JSON 折叠、字段路径/复制、数组表格及长文后台处理复用；无效 JSON 保留原文 | `ResponsePanel.tsx`、`JsonInspector.tsx`、`JsonArrayTable.tsx`、`useJsonDocument.ts` |
| F13 正文搜索 | 请求体/响应体打开搜索并输入 | 忽略大小写的字面量匹配（非正则）；计数与最多前 1000 处标注规则不变；上/下箭头循环、滚动定位与选中；无结果禁用箭头；改词/换执行清理旧位置，Esc 关闭 | `RequestEditor.tsx`、`ResponsePanel.tsx`、`CodeEditor.tsx`；`RequestEditor.copy`、`ResponsePanel` tests |
| F14 差异/诊断 | 设置响应基准、比较或查看网络分析 | 基准按接口+环境隔离，仅当前会话，非跨应用存储；JSON 精确数字、字段新增/删除/修改语义一致。诊断 outcome/阶段耗时/版本/远端/接收量只显示真实可得字段，未知不填 0；连接/TLS/上传合计为 Headers 等待段，不伪造 DNS/TLS 明细 | `useResponseBaselines.ts`、`ResponseDiff.tsx`、`RequestDiagnosticsPanel.tsx`、`request-diagnostics.ts`、Rust diagnostics tests |
| F15 历史 | 正常接口执行完成、打开时间线、筛选/删除/恢复 | 普通请求按完成顺序追加，当前项目内按环境/结果/文本筛选；可比两份完整 JSON，较早开始作为基准；恢复仅生成未发送草稿，沿用当前鉴权/敏感参数/变量，缺少的历史凭据清空禁用，文件重选；历史不是自动重发 | `request-history.ts`、`RequestHistoryDialog.tsx`、`useWorkbench.ts`；对应 tests |
| F16 临时请求 | 无项目时新建多标签完整 URL 请求 | 无需服务/环境/保存工作区；Query/Headers/Auth/Body/超时/取消/诊断完整可用。完整 HTTP(S) URL 按更严格 literal 规则校验，绝不解析工作区变量。关闭标签取消其执行，迟到文件选择/响应仍归属原标签；不写普通历史/SQLite 响应缓存 | `TemporaryRequests.tsx`、`useTemporaryRequests.ts`、`engine/temporary.rs`、`App.temporary` tests |
| F17 导入导出 | 文件/粘贴导入、选择项目/环境、cURL/OpenAPI 预览应用 | 仅产生未发送草稿，不执行外部脚本/表达式/网络。支持项目 api-workbench v1/v2、envdock-transfer v1、Postman/Yaak；JSON/YAML安全校验、外部模板/不支持项明确警告；ID 重映射保持归属。导出清已知凭据及文件路径，普通正文需人工复核 | `exchange.ts`、`transfer.ts`、`transfer-adapters/`、`ExchangePanel.tsx`；transfer/exchange tests |
| F18 OpenAPI | 离线 Swagger 2.0 / OAS 3.0、3.1，新建或更新预览 | 只导入 HTTP 请求子集，所选行应用；预览失效时拒绝覆盖；本地地址、配置、环境覆盖保留；不保存响应 Schema/回调/Webhook，不做通用 Schema 校验或外部 `$ref` 获取 | `openapi.ts`、`OpenApiImportDialog.tsx`；`openapi` / `OpenApiImportDialog` tests |
| F19 离线工具 | 打开 JSON 工具和开发工具箱 | JSON 格式化/压缩/去 null/折叠/搜索、精确双栏对比、转义还原、路径提取及 JSON/行/CSV/SQL IN 输出；URL/Base64、时间戳、JWT 结构、单引号列表。JWT 不验证签名，工具不联网、不操作数据库，关闭重开清草稿；对话框快捷键不发送工作区请求 | `JsonToolsDialog.tsx`、`JsonCompareTool.tsx`、`JsonStringTool.tsx`、`JsonExtractPanel.tsx`、`DevToolsDialog.tsx`、`json-toolbox.ts`、`dev-tools.ts` |
| F20 标签/导航/设置与状态 | 侧栏搜索、标签右键、最近关闭、命令面板、主题布局、来源容器切换 | 搜索/标签/命令范围与快捷键保持；主题、分屏与尺寸偏好仍按原规则本机保存。正常态取消独立 PULSE 横条，项目/活动环境/保存归顶栏，执行归请求，响应归属保持捕获身份，异常/其他进行中请求按需提示。来源默认关闭、宽屏非模态停靠/窄窗变量页签回退，不增加持久偏好或虚构执行阶段 | `Sidebar.tsx`、`RequestTabs.tsx`、`commands.ts`、`closed-tabs.ts`、`preferences.ts`、`App.tsx`、`RequestEditor.tsx` |
| F21 本地维护 | 备份、清单条/全部缓存，可选清请求正文，空间回收 | 备份仅已保存工作区；未保存草稿不冒充已备份。清条只作用当前接口+环境；工作区清理有确认，执行中不允许；可选清全部项目正文/form 后保存；逐阶段失败真实报告，不宣称部分失败全部完成 | `DataCleanup.tsx`、`useWorkbench.ts`、`store.rs`、`store/responses.rs`、`App.desktop` tests |
| F22 桌面/交付 | 窗口拖动/最小化/最大化/关闭、重开、多实例、安装升级 | 复用自绘窗口与退出保护，运行中/未保存退出提示；单实例激活已有窗口；启动失败须有安全诊断而非无提示退出。Windows 安装数据路径、DPAPI、WebView2、升级保留/卸载选择按主线脚本执行；图标取 B 母版 | `WindowControls.tsx`、`useNativeClose.ts`、`lib.rs`、`secrets.rs`、`scripts/*.ps1`、`src-tauri/installer/` |

## 3. 数值边界（不得自行放大/缩小）

MiB=1024×1024 字节；标明“字符”的项目按 JS 字符长度，不能偷偷改成字节。每项以对应源码常量为精确定义。

| 项目 | 固定基线 | 来源 |
| --- | --- | --- |
| 请求总超时 | 1–300000ms；临时请求同样范围 | `engine/prepare.rs`、`temporary.rs` |
| 原生并发注册 | 最多 64；executionId 非空、最长 200 字节/原实现检验；ID 不重复 | `executions.rs` |
| 接收预览 | 正文预览 UTF-8 最多 2MiB；超过后停止继续接收；`sizeBytes` 计实际产出的整块字节，可略大于预览 | `engine/transport.rs` |
| 上传 | 单文件内容 10MiB、合计 20MiB，读时再次限额 | `engine/upload.rs` |
| 缓存 | 请求+环境仅最新一份；单条完整序列化≤8MiB，总明文计量≤64MiB，按写入顺序淘汰 | `store/responses.rs` |
| 时间线内存 | 最多 50 条、UTF-8 JSON 16MiB；过大单条跳过 | `request-history.ts` 的 `appendHistory` |
| 时间线磁盘 | WebView localStorage 键 `envdock.request-history.v1`，最多 50 条/UTF-8 JSON 4MiB；配额/禁用/损坏读取失败回退内存，不阻断请求 | `request-history.ts` 的持久化函数 |
| 对比基准 | 当前会话，最多 8 个上下文、按 JS UTF-16 估算总量 16MiB | `useResponseBaselines.ts` |
| 长响应 JSON | 256×1024 字符以上交 Worker；Worker 失败保留原文，销毁时终止 Worker | `useJsonDocument.ts` |
| 搜索 | 最多标注前 1000 处；计数/提示细节按当前组件 | `RequestEditor.tsx`、`ResponsePanel.tsx` |
| 最近关闭 | 当前会话最多 20 项；删除、跨项目、已打开过滤规则按原函数 | `closed-tabs.ts` |
| 项目文件/转换 | UTF-8 10MiB、最多 20000 实体、单列表≤10000，深度≤32；cURL 导入 1MiB/10000 tokens | `project_files.rs`、`exchange.ts`、`transfer-adapters/shared.ts`、`curl.ts` |
| 精确 JSON 工具 | 对比/提取等各自字符、节点、深度预算必须沿用；提取结果≤10000项，访问≤50000节点 | `json-exact.ts`、`json-toolbox.ts` |
| 临时开发工具 | UTF-8 输入/输出各≤1MiB；异常不回显原秘密文本 | `dev-tools.ts` |

## 4. 安全与存储事实

1. SQLite 保存配置与最新响应；只有标记为秘密的变量和响应缓存通过平台秘密设施保护。普通正文/非秘密字段不是全库加密。UI `Store::load` 不提供已解密的秘密变量；执行只解密当前请求实际引用的有效变量，禁止全库解密后传入前端。
2. **请求历史目前是 localStorage 明文 JSON，可能含直接填写的鉴权、Headers、正文和响应。** 历史恢复时的凭据防复活、排查包脱敏，不代表磁盘上的历史已经加密。Windows 不得宣传“历史已加密/所有凭据不落盘”；受保护数据的测试必须使用合成样例。若要改变历史存储安全设计，先在 `macos/main` 共同修复契约、实现与测试，Windows 不单边发明加密格式。
3. 当前历史读取仅做浅层校验，持久化配额错误被降级处理；不能由此承诺恶意修改的任意 localStorage 都可安全恢复。此类共性缺陷统一反馈 `main`；不通过 Windows 重写 UI/修改测试来掩盖。
4. Mac Keychain/AES 与 Win DPAPI 密文不可互解；跨平台导入导出用现有脱敏格式并重新填秘密，不能直接复制数据库后承诺凭据迁移成功。Windows 的当前用户 DPAPI 错误必须保持安全分类，不得改为明文回退。
5. 文件路径只由原生选择器产生，导入内容不能指定导出写入路径；拒绝不支持扩展名、目录、符号链接/重解析点、超限。HTML 排查包只由专用命令写出，不当成项目交换格式。
6. 来源入口读取的是前端已持有的脱敏 `Preview`，不因打开而调用原生预览或解密。用户显式生成时可按既有原生准备规则处理必要凭据，但秘密明文不回填界面；未知作用域或无结果明确说明。前端快照身份与变更代次不属于新的业务 DTO，也不应落盘存储秘密值。
6. HTTP 网络仅由 Rust 原生 IPC 发送；WebView/browser preview 不能用 fetch 绕过限制、CORS 或模拟成功响应。浏览器内存预览不提供真实保存/发送。

## 5. IPC 命令必须完整保留

参数键名严格取 `src/lib/ipc.ts` / Rust 命令，不允许重命名或静默返回不同结构。

| 命令 | 输入 → 输出 |
| --- | --- |
| `load_workspace` / `save_workspace` | 无 → Workspace / `{workspace}` → 新 revision 的 Workspace |
| `preview_request` / `send_request` | `{input: ExecuteInput}` → Preview / legacy ResponseData（仍保留注册） |
| `send_request_detailed` | `{input: ExecuteInput}` → `{response?,error?,diagnostics}`；前端转为 ResponseData 或 RequestExecutionError |
| `preview_temporary_request` / `send_temporary_request` | `{input: TemporaryExecuteInput}` → Preview / DetailedExecutionResult |
| `cancel_request` | `{executionId}` → void；未知 ID 的取消幂等 |
| `pick_upload_file` / `read_project_file` | 无 → 本机路径/null / 项目文本/null |
| `write_project_file` / `write_investigation_report` | `{content}` → 路径/null；取消选择器不创建文件 |
| `export_curl` / `backup_workspace` | `{input}` → 脱敏文本 / 无 → 备份路径 |
| `load_response` / `save_response` | `{requestId,environmentId}` → ResponseData/null / 同键加 `{response}` → void |
| `clear_response` / `clear_responses` / `compact_storage` | 当前键 / 无 / 无 → void |
| `app_info` | 无 → `{dataDir,version,portable}` |

诊断 `outcome` 只能是 `response/timeout/cancelled/connection/body/validation/transport`；可选阶段信息缺失要保留缺失，不推算成未实际测量的分段。HTTP 4xx/5xx 属于 `response`。

`Preview.resolvedVariables` 仍只提供 `name/value/source/isSecret`。`source` 的六层 token 映射为中文；完整被覆盖层链、引用位置推断和持久秘密明文均不新增。前端保存请求/环境及本地变更代次，用于编辑后失效和异步结果校验，不修改 `Preview` 的跨 IPC 结构。当前配置来源与历史执行来源必须分开标识。

## 6. 明确未实现的能力

4.0.0 首期不包含完整变量覆盖链、书页阅读模式、矩阵独立详情或独立回溯页。仍没有 OAuth2 授权/刷新、HTTP/2、代理配置/系统代理、自动重试、自动跟随重定向、WebSocket/gRPC、前后置脚本、批量/串联/压测、通用 Schema 自动补全/校验、JSON minimap、独立 Blueprint/Pulse 专业模式。JSON 正文搜索不支持正则/全词/Headers 全范围搜索；响应比较仍依赖手动基准或时间线两条记录，不是每次自动 diff；历史/JSON 工具仍是弹窗，不能把生效来源停靠区误称为历史/JSON 停靠能力。

不把 `docs/ui-vision/` 提案、旧版本说明或 Orbit/Blueprint/Pulse 名称推断成这些功能已实现。Windows 不得自行新增上述能力，也不得以“不支持某技术”为由删减 F01–F22。
