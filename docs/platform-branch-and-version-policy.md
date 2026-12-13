# EnvDock GitHub 分支、功能与图标规定

`api-workbench` 只保留 `main`、`windows`、`macos-旗舰版` 三条长期分支（macOS 分支原名 `macos`）。**两端的业务功能和图标必须一致；操作系统实现方式可以不同。**

## 分工

| 分支 | 负责范围 | 不允许的分叉 |
| --- | --- | --- |
| `main` | 功能主线：共享 React / TypeScript UI、Rust 业务引擎、SQLite 模型和迁移、IPC 契约、测试、品牌图标母版 | 不作为只放说明的空分支，不让平台分支各自维护接口编辑器、变量解析或请求规则 |
| `windows` | 从 `main` 同步完整功能；实现 Windows 窗口、WebView2、DPAPI、路径检查、NSIS、PowerShell、签名与安装交付 | 不省略共享功能，不自行重画图标，不把平台实现差异变成业务行为差异 |
| `macos-旗舰版` | 从 `main` 同步完整功能；实现 macOS 窗口、WebKit、Keychain、路径检查、`.app/.dmg`、签名与安装交付 | 不省略共享功能，不自行重画图标，不因为同步而覆盖已有 Mac 修复 |

**当前例外（2026-12-03）**：按用户要求清空 `windows` 旧代码，只保留 README、执行约束、许可证与忽略规则，状态是“待重建”，暂不可构建。`main`/`macos-旗舰版` 保留完整工程。后续 Windows 必须从 [重建任务包](windows-rebuild/README.md) 指定的 main 提交取完整工程，原样复用共享 UI/业务/锁文件，不恢复旧 Windows 实现。技术栈固定，只有平台方案列出的系统 API、密钥设施和安装交付允许适配。

项目、服务、目录、接口、环境、变量、鉴权、请求执行、响应处理、导入导出、JSON 工具、临时请求、时间线和诊断等用户能力必须在两端可用。功能一致性同时依靠源码核对、共享自动测试和目标操作系统的实际运行验收。

## 功能同步流程

1. 新功能先在 `macos-旗舰版` 开发验证，再将共享功能与执行规格合入 `main`；Windows 只消费固定的主线提交。
2. 平台分支发布前同步 `main`，解决冲突时保留目标平台的路径、密钥、窗口和构建实现。
3. 三个分支采用相同的工程根目录结构，避免相同文件因 `开发空间/` 等外层目录不同而产生重复工程。
4. 运行 [功能矩阵](macOS-feature-matrix.md) 中的共享回归及平台验收，再运行跨分支一致性校验。
5. 只有实际在目标系统编译、安装、启动及核对过的包，才能在 Release 中写为该平台已验证。清空/重建中的 Windows 全分支检查必须失败，不能把待实现当 PASS；同期只核对 main 与 macos-旗舰版 并明确范围。

不要使用 `git reset --hard main` 覆盖平台分支。冲突解决应逐项核对：共享业务采用主线，系统适配保留目标系统实现。旧分支的 Mac 测试密钥隔离、系统目录别名规则等修复，不能因版本号或目录整理被丢弃。

## 图标一致性

用户选定 **B「双舱桥」** 作为统一图标。两个错位舱体对应请求编辑与响应检查，使用暖石墨、米白与铜橙配色。

- 唯一母版：`assets/brand/mark.svg`；应用内使用的 `public/envdock.svg` 与母版一致。
- `src-tauri/icons/icon.png`、`icon.ico`、`icon.icns` 及安装器品牌位图都从母版派生，不在平台分支手动改画。
- 同一资源路径在三个分支的内容应一致；不同输出格式自然有不同的文件内容。
- `assets/brand/exports.json` 记录母版与导出资源的 SHA-256，生成脚本提供 `--check` 校验。
- macOS 与 Windows 可以采用各自的系统图标包装和缓存刷新方式；品牌造型、颜色及小尺寸简化规则保持一致。
- 修改母版后应一起更新所有平台格式，避免源码 SVG 是新图标而桌面仍用旧图标。

## 跨分支一致性校验

在三个分支同步并提交后执行：

```sh
node scripts/check-platform-parity.mjs --base main --targets windows,macos-旗舰版
node scripts/check-platform-parity.mjs --base main --targets windows,macos-旗舰版 --json
node --test scripts/check-platform-parity.test.mjs
```

也可以用 `--base origin/main --targets origin/windows,origin/macos-旗舰版` 检查已拉取的远端引用，或用 `--repo <checkout>` 指定仓库。工具兼容旧 Mac 分支的 `开发空间/` 前缀，用于迁移时核对；最终工程结构统一在根目录。

工具执行的检查是（重建完成后为强制门禁）：

- 对共享 `src/`（含测试）、Rust 业务源文件与数据库迁移逐文件比较内容及 Git 文件模式，发现遗漏、额外文件和内容差异均失败；不是只检查文件是否存在。
- 比较图标母版、SVG、PNG、ICNS、ICO、导出清单、安装器品牌位图和生成脚本，并输出品牌文件 SHA-256。
- 比较 Tauri 注册的 IPC 命令集合及 `lib.rs` 中 `data_directory()` 之前的共享命令实现内容，防止同名命令发生业务漂移；启动区仍允许系统实现差异。
- 将 `lib.rs`、`platform_paths.rs`、密钥保护、文件系统检查、`scripts/mac.sh` 等明确的系统适配差异单独列出，不要求系统 API 相同。
- npm/Cargo 锁文件（仅应用自身版本可异）、Cargo 依赖/feature、Tauri 窗口/CSP/应用标识/构建入口也必须一致；bundle/安装器差异仅按平台方案适配。不得靠换依赖版本或窗口规格获得“差不多”的效果。

校验通过只证明共享代码及品牌资源对齐。系统适配文件仍需人工审查和原生测试；不能据此宣称 Windows EXE 已在 Mac 上完成实测，也不能用 Intel 交叉编译代替 Apple Silicon 真机启动。

## 版本、标签与发布

- 版本格式为 `主版本.次版本.修订版本`。2026-12-05 本机大版本升级采用 macOS `4.0.0`；修订号继续保持 macOS 偶数、Windows 奇数。旧 Windows 重建任务的 `3.0.1` 与固定 main SHA 保持历史含义，不因 Mac 升版自动变化；未来 Windows 4.x 版本和完整基线须由 main 重新派工，不能仅改版本号。
- 同一功能基线的两个平台可以采用不同修订号；功能是否一致以共享提交、功能矩阵与验收为准。
- macOS 旗舰版标签使用 `v<X.Y.Z>-flagship`（本次 `v4.0.0-flagship`），Windows 使用 `v<X.Y.Z>-windows`。标签指向已完成对应版本校验的提交；仅创建标签不等同创建 GitHub Release。
- Release 正文写明共享源码提交、平台源码提交、构建环境、图标版本、测试结果、已知限制和 SHA-256 校验文件。
- Windows 上传 Windows 安装器或完整 ZIP；macOS 上传 Intel/Apple Silicon DMG。未在目标系统重新构建的旧安装包，不改名冒充新图标或新版本。
- GitHub 每个平台只保留当前最终 Release 和标签；只有新版安装包、许可证、校验文件和说明齐全后才替换旧下载入口。
- 不改名或重新指向已经发布的版本标签来代替新版本；历史源码使用 Git 提交历史追溯。
- 默认分支保持 `main`，临时 `codex/*` 等分支交付后删除。交付包、缓存、数据库、凭据和本机备份不提交源码仓库。

## 当前任务边界

本次 macOS 版本为 `4.0.0`，用户已授权将验证后的实现提交并推送至 `macos-旗舰版`，创建附注标签 `v4.0.0-flagship`。开工 main 为 `12baecb6a7f00965305e52afacc3137f0358ea81`，原 macos HEAD 为 `e47dfa9922203bd36c301e644d12ee16082bf4bd`。这是对此前「仅本机、不提交」阶段限制的后续授权；本次提交源码与文档，不创建新的 GitHub Release、不替换既有 Release 下载，也不自行合并 main/windows。公开验证摘要不含业务截图、工作区数据和本机备份路径。

Windows 当前分支仍已清空，旧 `3.0.1` 仅为历史任务预留，不能称为源码候选。`baseline.json` 与旧 Windows README 中的固定 main SHA 不在本轮改写。未来若接受 4.x，main 必须先形成新共享基线并重新派工；Windows 安装包仍须由 Windows 构建机生成与验收。现有 macOS 3.0.0 与 Windows 2.0.1 已发布包及其记录保留原状态，不将它们改名或重新标成 4.x 已验证。
