# Windows 重建任务包

**本轮固定 main SHA**：`b65714203aaf8a2f8643f1e14a1c9ca65815e713`。本轮 Windows 从此完整工程同步；应用版本仍为4.0.0，`src/`、Rust、锁文件、品牌和既有系统适配与该提交一致。此固定来源替代下文旧3.x派工约束；源码同步和本机升级不代表完整发布验收通过。

**2026-12-06 Windows 4.0.0 交付说明**：按用户明确指令，Windows 4.0.0 直接从 `v4.0.0-flagship` 固定树恢复并交付（分支 `windows`，标签 `v4.0.0-windows`），版本与共享源码保持 4.0.0，仅做 Windows 系统适配。此前 3.0.1 已从 `v3.0.0-flagship` 恢复（提交 `385d135`，标签 `v3.0.1-windows`）。本条记录用户后续授权，替代“未来接受 4.x 必须由 main 重新派工”的默认限制。

**2026-12-13 本轮状态**：用户已明确要求 Mac、Windows 都切换到本轮版本。本轮将已验证的完整 4.0.0 共享工程及 UI 整理候选整批归入本地 `main`，两平台同步同一固定主线来源；版本仍为 4.0.0，不推送、不创建正式 Release。下文 2026-12-03/05 的待重建、未派工及 3.x 记录属于历史，不覆盖本轮授权。固定来源、同步范围与仍缺少的原生发布验收见[本轮同步记录](../validation/ui-refresh-source-sync-2026-12-13.md)。

状态日期：2026-12-03。Windows 旧实现按用户要求从分支最新工作树清空，仅保留重建入口、执行约束、LICENSE 与忽略规则。删除用普通提交记录，历史不改写。**本任务只准备重建，不在 Mac 上重写或发布 Windows 程序。**

**2026-12-05 旗舰版变更说明**：4.0.0 泊岸工作台已在 macOS 实现、验证，并按用户后续授权以 `macos-旗舰版` 分支和 `v4.0.0-flagship` 标签提交。此前仅本机阶段已结束；本次仍未产生新的 main 派工提交，未改写 `baseline.json` 或 Windows README 的固定 SHA。下述 3.0.0 / 3.0.1 任务仍以其固定提交内文件为准；Windows 不从旗舰版分支挑取新规格或源码。未来接受 4.x 必须由 main 重新固定包含完整实现与证据的提交后派工。

## 唯一目标与固定来源

复制指定 `main` 提交的完整工程，复用 macOS 3.0.0 已有共享界面与业务实现，仅做 Windows 系统适配。不是根据说明另写一套程序。两端功能、UI结构/样式/交互、图标、数据和错误语义必须一致。

新功能先由 `macos` 开发验收，`main` 发布规格和共享实现，Windows 无权另选功能、技术栈或布局。此规定替代旧文档中“UI 可重写”“Windows 可选技术栈”的许可。

- 产品源码基准：`baseline.json` 记录的既有 main/macOS SHA；本次未变更应用功能。
- 执行基线：清空后 Windows README 中固定的完整 main SHA，包含本目录、AGENTS 和加固后的检查脚本。执行前 `git fetch origin`，校验该 SHA 在 `origin/main` 历史中；执行期间不追随浮动提交。
- 旧 Windows 提交只用于取证/追溯，不作为恢复来源。已有 Windows 2.0.1 Release 是历史发布物，与重建结果无关；本次不删除或改名。

## 阅读顺序（全部必读）

| 顺序 | 文件 | 必须执行的内容 |
| --- | --- | --- |
| 1 | [固定技术栈与平台方案](platform-plan.md) | 工程复制、锁文件、工具链、系统适配白名单、安装/升级/卸载 |
| 2 | [界面与交互规格](ui-spec.md) | 真实布局/token/入口/状态/搜索/弹窗/快捷键；禁止参考提案另做设计 |
| 3 | [功能与数据规格](functional-spec.md) | 每个功能编号的行为、限制、DTO/IPC、迁移、安全和性能 |
| 4 | [测试与验收](acceptance.md) | 自动测试、两端配对界面证据、Windows 原生验收、失败处理 |
| 5 | [基准记录](baseline.json) | 核对代码来源、版本与关键资源指纹 |

冲突处理顺序：用户明确指令 → 当前 main 派工基线及本任务包 → 同基线源码/测试。规格与源码不一致时不能自行挑一个；记录冲突交回 macOS/main。`docs/总体方案.md`、`docs/ui-vision` 与旧 Release 不是新功能授权。

## 固定执行顺序

1. 在 Windows 机器新建隔离 checkout，确认分支为 windows、工作树干净，记录派工 main SHA、Windows SHA、OS/DPI/工具链/WebView2 版本。禁止在含业务数据库的目录清理文件。
2. 取得派工 SHA 的**完整工程树**，包括根配置、所有源文件、平台配置、脚本、测试、锁文件和品牌。保留 macOS 条件编译文件；不把已删除的旧 Windows 树合并回来。仅在真正开始 Windows 实现任务时执行下列恢复命令，本次准备任务不执行它。
3. 先不改共享文件，用 Node 22、固定 Rust MSVC 工具链、`npm ci` 和 Cargo `--locked` 还原依赖，按平台方案执行基线检查。记录失败原文，禁止删依赖或改测试解围。
4. 逐项验证现有 Windows 条件编译/脚本，仅对有证据的系统问题使用白名单适配。保持 src/CSS/主题/图标/业务引擎字节一致；需要改共享行为时交回 macOS/main，修订后整批同步。
5. 按 acceptance 的功能编号与 ui-spec 的 UI-01～UI-14 留证。界面必须与同基线 Mac 截图成对比较；缺少基准就记录“未验收”，不能凭想象认定一致。
6. 全部测试、完整分支一致性、视觉/交互和 Windows 构建安装验收通过后才可报“完成”。3.0.1 只是预留奇数修订号；此准备任务不创建 Windows 标签/安装包。

### Windows 后续开工命令（本次不执行）

在隔离 Windows checkout、windows 分支且无本地修改时，先从该分支 README 抄入唯一完整 SHA，再恢复整个树：

```powershell
git fetch origin
git switch windows
$Baseline = "此处替换为本分支README指定的40位main-SHA"
git cat-file -e "$Baseline^{commit}"
git merge-base --is-ancestor $Baseline origin/main
# 前述命令或 clean 检查失败立即停止；确认 git status --porcelain 无输出后才继续。
git status --porcelain
git restore --source=$Baseline --staged --worktree -- .
# 这是复制主线工程的新提交，保留 windows 的删除历史，不 merge 旧 Windows 实现。
git diff --cached --stat
```

共享工程恢复后，应用自身的 Windows 3.0.1 版本只修改五处：`package.json` version、`package-lock.json` 顶层与 packages[""] version、`Cargo.toml` [package].version、`Cargo.lock` api-workbench package.version、`tauri.conf.json` version。禁止全局字符串替换；更新后 `npm run check:version` 与锁文件检查必须通过。

## 状态和门禁

| 状态 | 必须如实呈现的结果 |
| --- | --- |
| 当前：待重建（无代码） | Windows 不可构建；检查 windows 应非零失败，不代表检查工具坏了 |
| 已恢复共享工程/适配中 | 只能称源码候选；必须标明缺少的原生与视觉验收 |
| Windows 已完成 | acceptance 所有必需项通过，无“差不多”、跳过或未解决差异 |

当前只核对 Mac：`node scripts/check-platform-parity.mjs --base main --targets macos-旗舰版`。Windows 重建后必须执行 `node scripts/check-platform-parity.mjs --base <派工main-SHA> --targets windows,macos-旗舰版`，不允许删除 Windows 目标、放宽白名单或把待重建状态转成 PASS。

## 每轮交付必须填写

```text
状态：待重建 / 源码候选 / 验收完成
main 完整 SHA：
Windows 完整 SHA：
工具链与 Windows/WebView2/DPI：
变更的系统文件、原因、对应测试编号：
功能编号结果与证据路径：
UI-01～UI-14 成对截图、实际差异、主线处理结论：
每项命令、退出码、测试数量：
构建、安装、启动、升级、卸载、回环、旧数据和密钥结果：
图标/版本/SHA-256：
未完成或阻塞：
```

缺契约、工具链不可用、共享源码/锁文件不同、测试失败、原生或视觉行为不同：停止相关实现，提交复现步骤/原始错误/文件和编号；不提出替代产品方案并自行实施。
