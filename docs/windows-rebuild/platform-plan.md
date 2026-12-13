# Windows 平台：固定技术栈与系统适配

本文件规定实现方法。Windows 执行端不得另选 UI 框架、重写页面、另造请求引擎或凭记忆恢复旧分支。平台同步从指定 `main` 提交完整复用共享工程，再验证 Windows 适配。以派工记录中的 `main` 提交为准，禁止执行期间自行追随浮动版本。

## 1. 固定技术栈

下列版本取自当前 `package-lock.json`、`src-tauri/Cargo.lock` 和本机工具链。`package.json` 中的 `^` 不表示本次可以升级；安装一律使用锁文件。

| 层 | 固定选择 | 执行规则 |
| --- | --- | --- |
| Node / 包管理 | Node 22.x（`.nvmrc`）、npm | 记录 Node/npm 完整版本；只执行 `npm ci`，不运行 `npm update` 或改用 pnpm/yarn |
| 界面 | React / React DOM `19.3.0`、TypeScript `5.9.3` | 原样复用 `src/`，禁止改用 WinUI、WPF、Electron、Qt 或另写 HTML 页面 |
| 构建与测试 | Vite `7.3.8`、Vitest `4.1.12` | 原样保留 `vite.config.ts`、`tsconfig.json`、`index.html`；测试默认最多 2 workers、单用例 15000 ms |
| 编辑器 | `@uiw/react-codemirror 4.25.11`、`@codemirror/lang-json 6.0.2`、`@codemirror/language 6.12.4`、`@lezer/highlight 1.2.4` | 复用 CodeMirror 组件、折叠/选中/定位/只读和大响应 Worker；不得用 textarea 替换 |
| 图标与解析 | `lucide-react 0.468.0`、`yaml 2.9.1` | 原样使用共享图标、导入适配器；不得换图标库或 YAML 解释规则 |
| 桌面壳 | Rust `1.99.1`，Tauri `2.12.1`，Tauri CLI `2.11.5`，`tauri-build 2.7.1` | Windows 使用 `x86_64-pc-windows-msvc`；Rust edition 2021；前端 API `@tauri-apps/api 2.12.1` |
| 原生能力 | `tauri-plugin-dialog 2.8.1`、`tauri-plugin-single-instance 2.4.5` | 保留文件选择器和单实例行为，禁止另加全局桌面权限 |
| 存储 | `rusqlite 0.32.1`，features=`bundled,backup` | 复用 SQLite schema v1→v2→v3、事务、revision、备份、响应缓存逻辑；不改数据库或 ORM |
| HTTP | 业务直接依赖 `reqwest 0.12.28` + Rustls，`tokio 1.53.1` | 复用整个 `engine/`；不得替换为浏览器 fetch、WinHTTP 或其他传输层 |
| Windows 凭据 | 现有 `windows-sys 0.59.0` DPAPI 适配 | 当前 Windows 用户保护，不使用 LOCAL_MACHINE，不增加应用自管密钥或明文降级 |
| WebView / 打包 | Microsoft WebView2 Evergreen Runtime、现有 NSIS 模板、PowerShell 5.1 脚本 | 复用 `main` 内的依赖检测、签名验证、安装/升级/卸载链路；不改为 MSI/MSIX 或另写安装流程 |

`Cargo.lock` 可能同时含不同版本的传递依赖（例如 `reqwest 0.13.5`）；必须整体保留，不能按表格删除传递依赖。若 Node 22 / Rust 1.99.1 在目标机不可安装，记录原始错误和机器信息，停止更换工具链；由 `main` 发布新的工具链契约后再执行。MSVC C++ Build Tools 与 Windows SDK 由目标机安装，记录实际版本，不打入产品包。

## 2. 工程复制顺序

1. 读取当前基准记录，固定 `main` 提交 SHA、功能/界面规格与验收编号；记录同步前 Windows 完整 SHA 与工作树状态。
2. 从该 `main` 提交取得完整工程，包括 `src/`、`src-tauri/`、`public/`、`assets/`、`scripts/`、锁文件、配置和测试。不是只取文档后重写实现，也不是从清空前的 Windows 提交恢复代码。
3. 保留主线全部源文件。macOS 专属文件可以留在仓库，由现有 `cfg` / 平台配置隔离；禁止为了“纯 Windows”删除它们。
4. 安装上述工具链，`npm ci`；先运行共享检查与 Windows 测试，记录未经修改基线的结果。工具链/网络/权限失败单独记录，不能通过删除测试或改产品规则绕过。
5. 先验证 `main` 已有的 Windows 条件编译分支和脚本。确实需要修改时，只修改下述允许的系统适配面；每处记录源文件、原因、保持一致的用户行为和对应测试。
6. 按界面规格逐页核对，在 Windows 完成构建、安装、升级、卸载、回环请求和视觉验收。未完成的项标记 FAIL/BLOCKED；只有全部门禁通过才可声明完整验收完成，预发布包必须列出缺项。

## 3. 文件变更边界

| 区域 | Windows 可以做什么 | 不允许做什么 |
| --- | --- | --- |
| `src/**`、`public/**`、`assets/brand/**` | 原样复制；平台快捷键继续使用现有 Ctrl/Meta 逻辑 | 重写组件/页面、改 CSS/token/尺寸/文案、移除入口、增删功能、重画或重新配色 |
| `src-tauri/src/models.rs`、`engine.rs`、`engine/**`、`executions.rs`、`store.rs`、`store/**`、`migrations/**` | 原样复制和执行现有测试 | 更改 DTO、变量/鉴权/响应/错误规则、数据库迁移、容量或自动重试；上传模块只限下一行的系统代码 |
| `src-tauri/src/engine/upload.rs`、`report_files.rs`、`platform_paths.rs` | 只处理 Windows 路径、普通文件/链接检查、原子写入与占用错误；保留大小和授权时机 | 放宽重解析点/符号链接限制、读入任意路径、把真实路径写入诊断、复制 Mac `/var` 别名例外到 Windows |
| `src-tauri/src/secrets.rs` | DPAPI Windows 分支的编译、内存释放/清零、当前用户加解密适配 | 改共享秘密标记语义、跨用户解密、失败后存明文 |
| `src-tauri/src/lib.rs`、`main.rs` | `data_directory()`、窗口启动/恢复和平台启动错误展示 | 更改 `data_directory()` 前面的业务命令或 `generate_handler!` IPC 集合；不得另造 IPC 名称或返回值 |
| `src-tauri/tauri.conf.json`、`capabilities/default.json` | 核对既有 Windows 配置；capabilities 权限原样保留，tauri.conf 仅 bundle/应用自身版本按规范修改，其余差异交 main | 取消 CSP、增加远程页面/任意网络/任意文件权限、改应用标识、启用原生装饰栏 |
| `scripts/*windows*`、Windows `.ps1`、`src-tauri/installer*`、`build.rs` | MSVC/SDK 路径发现、WebView2 依赖、安装/升级/卸载、签名和交付适配 | 变更共享业务或主题、跳过依赖失败、在依赖成功前卸载旧版、卸载默认删除用户数据 |
| `package.json`、`package-lock.json`、`Cargo.toml`、`Cargo.lock` | 只按 `main` 指定的 Windows 奇数修订号更新应用自身版本字段 | 全局替换版本字符串、修改任意第三方版本、删锁文件、增删库或调整 feature |

`project_files.rs`、`capabilities/default.json` 仍原样复用；若目标机暴露新适配需求，先由 main 修改契约/代码/测试，Windows 不单独放行。

这里的适配范围不是任意改动许可。即便属于适配文件，也必须保持相同行为并提供验证；共享行为缺陷先在 `mac/main` 修复、补测试，再同步，不能只修 Windows 形成另一套实现。`scripts/check-platform-parity.mjs` 当前允许部分系统适配文件内容不同，不能把该白名单当作免验收区。

## 4. 窗口、WebView 与权限的精确配置

来源：`src-tauri/tauri.conf.json`、`src-tauri/src/lib.rs`、`src/components/WindowControls.tsx`、`src/hooks/useNativeClose.ts`、`capabilities/default.json`。

- 产品名和主二进制名：`EnvDock`；应用标识：`local.apiworkbench.desktop`，禁止改名重建导致读不到旧数据。
- 主窗口 label=`main`，title=`""`，create=`false`，decorations=`false`；初始尺寸 `1440 × 940` 逻辑像素，最小 `1000 × 700`；启动底色 `#22262e`。主窗口由 Rust 启动恢复流程创建，不能同时启用配置自动创建。
- 复用共享的最小化、最大化/还原、关闭按钮和拖动区域。关闭时存在草稿、执行、准备或对话框，必须同步阻止原生关闭，再显示共享确认框；确认后 destroy，取消后完整保留状态。
- 第二次启动不再生成新工作台，而是恢复、显示并聚焦已存在的 `main` 窗口。
- WebView 默认目录为 `app_local_data_dir()/EBWebView`；首次创建失败后只尝试 `EBWebView-recovery-<pid>-<timestamp>`。两个目录均失败时显示启动错误，不能无窗口静默驻留或删除用户业务数据库“修复”。目录由 Tauri 解析，禁止硬编码到 Mac 或某个开发者目录。
- 窗口权限只保留当前 `core:default`、close、destroy、minimize、toggle-maximize、start-dragging；仅 label=`main` 使用。CSP 原样保留，`connect-src` 仅允许 Tauri IPC，接口请求从 Rust 发出，不能让浏览器绕过原生执行边界。
- 调试 URL=`http://127.0.0.1:1420`，生产资源=`../dist`；不得在发行包中加载远程站点或依赖本机 dev server。

## 5. 数据、文件和执行约束

| 项目 | 必须实现的确定行为 |
| --- | --- |
| 安装版数据 | `%LOCALAPPDATA%\ApiWorkbench\app.db`；`LOCALAPPDATA` 缺失必须失败，不能回退当前目录；数据库、用户文件、历史和凭据不得打包 |
| 便携预览数据 | 仅 `portable` feature 使用 EXE 同级 `ApiWorkbenchData`；正式安装版不得启用 portable；便携预览不能冒充正式 Release |
| 原生秘密与响应缓存 | 当前用户 DPAPI；解密失败提示原 Windows 用户或重新设置敏感值；不能带着失败继续发送或明文持久化 |
| 历史/偏好 | 复用 WebView localStorage；请求历史持久化投影上限 50 条 / 4 MiB、会话时间线上限 50 条 / 16 MiB；它不是 DPAPI 加密存储，不能宣传为全盘加密历史；清理/恢复规则以功能规格为准 |
| 上传 | 原生选择器明确选择绝对路径；单文件 10 MiB、总文件内容 20 MiB；真实读取做有界检查；拒绝父目录跳转、控制字符、目录、符号链接和重解析点（含 junction）；最终打开使用 Windows 防重解析点/共享限制；预览/cURL 不读文件 |
| 导入/报告文件 | 项目文件和调查 HTML 各上限 10 MiB；复用允许扩展名、普通文件校验、原子替换与取消不写入；不能自动执行导入脚本/动态模板或 HTML 响应 |
| HTTP | 整体超时 1～300000 ms，覆盖准备、等待、上传/接收；只用 HTTP/1、TLS 证书和主机名校验开启；不跟随重定向、不发现系统代理、不自动重试、不启用 HTTP/2；同一 execution ID 不允许并发复用，原生并发上限 64 |
| 取消 | 只取消指定 execution ID，未知 ID 幂等成功；取消会中断本地等待，不能承诺服务端回滚；未确认生产风险不能连接或读取上传文件 |
| 响应 | 正文预览最多 2 MiB；截断停止继续收取并标记不完整；sizeBytes 表示实际已接收字节（最后一块可能跨越上限）；响应缓存每条序列化上限 8 MiB、全局 64 MiB，按最旧更新淘汰；不放大上限来回避内存问题 |

低消耗行为原样复用：CodeMirror 虚拟化、JSON Worker、取消、上限、懒加载、稳定快捷键监听和 memo 派生数据。不能为视觉效果加常驻动画、轮询或额外后台服务，也不能通过关闭 JSON/历史/诊断功能来降低占用。

## 6. 安装、升级与卸载

- 当前用户 NSIS 安装，默认 `%LOCALAPPDATA%\EnvDock`；开始菜单文件夹 `EnvDock`。深色安装器、简体中文/英语、ICO/header/sidebar 位图均取指定 `main` 源文件。
- 先准备 WebView2，再移除旧版。Runtime 缺失时仅使用主线 Microsoft 安装链路和签名验证，失败应停止或返回明确错误码；不能下载“修复 DLL”、关闭证书检查或要求用户关闭安全防护。
- 不要求终端用户安装 Node、Rust、MSVC 或 SDK。可开发依赖缺失与终端 Runtime 缺失是两个不同错误，不能混用提示。
- `allowDowngrades=false`；降级拦截先于交互卸载或静默替换。保持历史安装身份和用户数据路径，不做重新品牌化的新安装包。
- 默认卸载保留工作区；只有勾选并二次确认或独立精确参数 `/PURGE` 才完整清理。`/PURGE=0` 不代表授权。升级即使收到清理参数也必须保留数据。
- 完全清理只限主线约定三个专属目录：`%LOCALAPPDATA%\ApiWorkbench`、`%LOCALAPPDATA%\local.apiworkbench.desktop`、`%APPDATA%\local.apiworkbench.desktop`；不清共享 WebView2、Yaak、旧便携目录或目录外备份/导出。链接和占用失败停止，不静默成功。
- 安装版使用 `scripts/build-installer.ps1`；便携预览使用 `scripts/build-preview.ps1`，不能交换 feature 或改名旧产物。保留 MIT 和第三方许可、版本、SHA-256、构建基线、验证记录；未签名明确记录，不把 ad-hoc/普通哈希称作 Windows 数字签名。

## 7. 固定检查顺序与阻塞条件

在从指定 `main` 同步并提交的 Windows x64 完整工程中执行：

```powershell
node --version
npm --version
rustc --version
npm ci
npm run check:version
npm run build
npm run test:ci
npm run test:packaging
node --test scripts/check-platform-parity.test.mjs
. .\scripts\env.ps1
cargo test --locked --manifest-path src-tauri/Cargo.toml
.\scripts\build-installer.ps1
.\scripts\test.ps1
```

先构建安装器是为了准备合成 NSIS 安装/卸载测试工具链，不代表已获发布许可。共享/安装器单元测试只用临时数据、模拟下载和 `127.0.0.1` 服务，不调用业务接口；真实 WebView2 安装/升级另在受控 Windows 测试环境完成。用 `node scripts/smoke-server.mjs` 在 `127.0.0.1:18765` 提供原生冒烟请求，不得改用业务接口。

平台分支提交后，在具有 `main`、`windows`、`mac` 三个引用的 checkout 执行 `node scripts/check-platform-parity.mjs --base <派工的 main 提交> --targets windows,mac`；当前检查不会将空分支标记为通过。清空/重建中不能把缺失源码或 `SKIP/PENDING` 写成一致性通过。

验收证据必须包含 OS 完整版本、x64、Node/npm/Rust/MSVC/SDK/WebView2 实际版本、main/Windows 提交、各命令退出码、安装/升级/卸载/重启恢复、回环和界面验收编号。技术栈/依赖不一致、共享源差异、视觉/交互差异、数据迁移或凭据失败、安全边界不清时，不得选择替代方案；保留错误和最小复现，提交 `main` 补契约。只有工具路径等既定适配范围内的修复可以继续执行。
