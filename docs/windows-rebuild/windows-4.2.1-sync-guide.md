# Windows 4.2.1 同步实施与视觉对照指南（来自 macOS/main 4.2.0）

本指南供 Windows 端从固定 `main` **4.2.0** 基线同步构建 **4.2.1** 时逐项对照。所有共享前端（`src/**`）、Rust 存储与业务命令（`src-tauri/src/store.rs`、`src-tauri/src/lib.rs` 的 `data_directory()` 之前部分）、测试套件已完整落入 `main`，**Windows 端直接整批同步共享源码即可获得一致能力，禁止另写 UI 或改写契约**。

---

## 一、本轮 4.2.0 → Windows 4.2.1 变更总览

### 1. 共享前端与交互优化（Windows 直接复用 `src/**`，零平台改写）

| 模块 | 涉及文件 | 变更内容与必须一致的用户行为 |
| --- | --- | --- |
| 请求时间线持久化修复与性能 | `src/lib/request-history.ts`、`src/lib/request-history.test.ts` | 修复 `persistHistory` 正向循环头插导致的落盘反转及超 4 MiB 时误淘汰最新记录缺陷；新增 `WeakMap` 序列化字节缓存，消除每次请求完成时的 $O(N^2)$ 同步 `JSON.stringify` 卡顿；单条超 4 MiB 会话记录自动跳过以保留后续近期小记录 |
| 大 JSON 编辑器与后台 Worker | `src/lib/json-folding.ts`、`src/lib/json-document.ts`、`src/components/CodeEditor.tsx`、`src/components/ResponsePanel.tsx` | `prepareJsonDocument`（含 >256 KiB Worker 路径）预计算折叠映射 `folds` 并传给只读 `CodeEditor`；JSON 注释装饰改为 `StateField` 仅在 `!readOnly` 且 `docChanged` 时重算，光标移动与滚动零重扫 |
| 侧栏定位与右键直达操作 | `src/components/Sidebar.tsx`、`src/lib/workspace.ts`、`src/hooks/useWorkbench.ts`、`src/App.tsx` | 侧栏标题栏新增「定位当前接口」（`Crosshair` 图标）：清除搜索、展开选中接口完整父级服务与目录链并滚动可见；节点右键菜单在既有「添加目录 / 添加接口」后新增「编辑服务/目录/接口」「复制接口」「删除服务/目录/接口」 |
| 标签菜单视口防溢出 | `src/components/RequestTabs.tsx` | 右键菜单与「全部标签」下拉通过 `useLayoutEffect` 做 `window.innerWidth / innerHeight` 8px 安全边距夹紧，防止靠右溢出裁切 |
| 工作区管理实时筛选与克隆 | `src/components/EntityManager.tsx` | 页眉右侧新增「筛选工作区条目」搜索框（按名称、所属服务、方法、路径大小写不敏感字面过滤，显示 `匹配数/总数` 与一键清除按钮）；接口行新增「复制接口」按钮 |
| 参数/请求头批量编辑与补全 | `src/components/PairsEditor.tsx`、`src/components/RequestEditor.tsx`、`src/styles.css` | `Params` / `Headers` 底部新增「批量编辑」模式（支持 `Key: Value` / `key=value`、前缀 `# ` 或 `// ` 禁用行，同名项保留原 `Pair.id`）；路径框含 `?key=val` 时显示「提取参数」一键拆入 `Params`（保留 `{{变量}}` 模板原样）；聚焦输入 `{{` 时展示当前生效作用域变量内联候选条，聚焦 Header 名称展示常用标准头候选条 |
| 命令面板动态搜索跳转 | `src/lib/commands.ts`、`src/components/CommandPalette.tsx`、`src/App.tsx` | 保留 `COMMANDS` 10 项静态命令不变；通过 `buildWorkspaceCommands` 动态注入当前项目接口跳转（`打开接口：METHOD 名称`）、环境切换、项目切换与页面跳转（分组 `跳转`） |
| 设置页备份恢复入口 | `src/components/SettingsPanel.tsx`、`src/lib/ipc.ts`、`src/hooks/useWorkbench.ts` | 「设置 → 本地数据」在「备份已保存工作区」旁新增「从备份文件恢复…」，恢复前二次确认（有未保存草稿时标红警示），调用原生 `restore_workspace_backup` |

### 2. 共享 Rust 存储与新增 IPC 契约（Windows 直接复用，需核验 DPAPI 兼容）

| 模块 | 涉及文件 | 变更说明 |
| --- | --- | --- |
| 新增 IPC `restore_workspace_backup` | `src-tauri/src/lib.rs`、`src-tauri/src/store.rs` | 无入参 → 返回 `Result<Option<Workspace>, String>`。原生文件选择器（默认定位 `<data_dir>/backups`，过滤 `.sqlite` / `.db`），取消返回 `Ok(None)`；拒绝活动库自恢复、目录、符号链接与 >128 MiB 文件；只读打开校验 `schema_migration`（`1..=3`）与完整 `validate_integrity` 后，先为当前库自动生成一份备份快照，再原子回拷页面（旧 v1/v2 备份自动升级至 v3）。**注意**：备份内的加密秘密变量与响应缓存在 Windows 下仍受原 Windows 用户 DPAPI 保护，同用户可直接解密，跨用户/跨平台需重新输入敏感值 |
| SQLite 高频路径加速 | `src-tauri/src/store.rs` | `open` / `backup` / `restore_backup` / `compact_storage` 保留全库 `PRAGMA quick_check(1)`；高频 `load` / `load_for_request` / `save` 改为 `validate_config_integrity`（仅对 13 张配置表执行 `PRAGMA quick_check(<table>)` + 外键与目录环校验，跳过最高 64 MiB 的 `response_cache` 大页扫描）；`read_workspace` 合并 `request_pair` 批量读取消除 $2R$ 次 N+1 查询；`write_workspace` 改用 `prepare_cached` |

### 3. 平台适配层对照（Windows 需关注）

| 适配文件 | macOS 4.2.0 改动 | Windows 4.2.1 同步要求 |
| --- | --- | --- |
| `src-tauri/src/lib.rs`（`data_directory()` 之后） | `build_main_window` 主目录 `EBWebView` 启动成功后调用 `cleanup_stale_webview_recoveries(&local_data_dir)` 自动清理非当前 PID 的历史孤儿 `EBWebView-recovery-*` 普通目录（不跟随符号链接） | **直接同步该清理函数即可**（Windows 同样使用 `local_data_dir.join("EBWebView")` 与 `EBWebView-recovery-<pid>-<timestamp>`，两端行为完全一致）；保留 `data_directory()` 中 Windows `%LOCALAPPDATA%\ApiWorkbench` 分支不变 |
| `src-tauri/src/secrets_macos.rs` | 新增 `Zeroizing<[u8; 32]>` 进程内钥匙串主密钥缓存及解密失败自动刷新钥匙串兜底 | macOS 条件编译文件，Windows 原样保留文件不删除，继续走 `secrets.rs` 中的 Windows DPAPI 分支 |
| `scripts/mac.sh` | 支持 Git 工作树自动发现 `.tools`、按 `uname -m` 匹配 `arm64`/`x86_64` 工具链，新增 `build-universal` | macOS 构建脚本，Windows 原样保留文件不删除，继续执行 `scripts/*.ps1` |
| 5 处应用版本元数据 | 更新为 `4.2.0` | 按平台奇数修订号规则更新为 **`4.2.1`**（仅限应用自身 5 处字段，不改 `objc2-encode 4.1.0` 等任何第三方依赖） |

---

## 二、macOS 4.2.0 实机合成数据效果图（Windows 4.2.1 视觉验收基准）

> 以下全部截图均在 `1000×700` 桌面基准视口下使用内置合成示例数据（`demoWorkspace`）采集，不含任何真实业务接口或凭据。Windows 端完成后应在同逻辑尺寸下保持布局、交互与三主题视觉一致。

### 1. 侧栏「定位当前接口」与节点完整右键菜单（深色主题）
- 标题栏新增十字准星图标 `定位当前接口`（一键展开父级服务与多级目录并滚动定位）；
- 右键节点菜单依次为：`添加目录`、`添加接口`、`编辑接口`（或服务/目录）、`复制接口`、`删除接口`（危险色）。

![侧栏定位与右键菜单](../validation/screenshots/v4.2.0/01-sidebar-locate-context-menu.png)

### 2. URL 查询参数一键提取 & 路径/参数 `{{变量}}` 内联补全
- 当接口路径包含 `?key=value` 时，地址栏右侧自动出现 `提取参数` 按钮，点击后解码普通转义并原样保留 `{{变量}}` 占位符追加至 `Params`；
- 在路径或参数/Header 值中输入未闭合 `{{` 时，下方紧贴显示当前作用域可用变量内联候选条（点击直接补全）。

![路径参数提取与变量补全](../validation/screenshots/v4.2.0/02-url-query-extract-variable-complete.png)

### 3. Params / Headers 多行文本批量编辑（Bulk Edit）
- 点击底部 `批量编辑` 切换为多行编辑器，支持 `Key: Value` 与 `key=value`，以 `# ` 或 `// ` 开头的行自动识别为未启用（`enabled: false`），应用时同名项保留原 `id`。

![Headers 批量编辑](../validation/screenshots/v4.2.0/03-headers-bulk-edit.png)

### 4. 请求头名称常用标准 Header 内联补全
- 聚焦请求头「名称」输入框时，下方展示匹配的常用 HTTP 标准请求头芯片（`Accept`、`Authorization`、`Content-Type` 等），无原生 `<datalist>` 跨 WebView 兼容差异。

![Header 名称内联补全](../validation/screenshots/v4.2.0/04-headers-name-autocomplete.png)

### 5. 命令面板（`Cmd/Ctrl + Shift + P`）动态搜索跳转
- 在保留 10 项静态命令基础上，支持按接口名、HTTP 方法、路径、服务名、环境名、项目名模糊检索并一键打开接口或切换环境/项目。

![命令面板动态跳转](../validation/screenshots/v4.2.0/05-command-palette-jump.png)

### 6. 工作区管理实时筛选与一键复制接口
- 右上角新增「筛选名称、服务或路径…」输入框，各分组卡片实时显示 `匹配数/总数` 与一键清除；接口行新增 `复制接口` 按钮。

![工作区管理实时筛选](../validation/screenshots/v4.2.0/06-workspace-manager-filter.png)

![工作区管理复制接口按钮](../validation/screenshots/v4.2.0/07-workspace-manager-clone.png)

### 7. 浅色主题 & 设置 → 本地数据「从备份文件恢复…」
- 浅色主题下「设置 → 本地数据」并列提供 `备份已保存工作区` 与 `从备份文件恢复…`，恢复前弹出确认并自动留存当前库安全快照。

![浅色主题与备份恢复设置](../validation/screenshots/v4.2.0/08-light-theme-settings-backup-restore.png)

### 8. 石墨黑主题工作台与 JSON 正文编辑
- 石墨黑主题（`graphite`）下完整工作台、展开侧栏与 JSON 正文编辑区层次对照。

![石墨黑主题工作台](../validation/screenshots/v4.2.0/09-graphite-theme-workbench.png)

---

## 三、Windows 4.2.1 同步执行清单

1. 拉取最新 `main` 分支（固定 4.2.0 派工 SHA），整批同步到 `windows` 分支，保留 Windows 既有安装器与系统脚本。
2. 仅将应用自身 5 处版本元数据改为 `4.2.1`，运行 `npm run check:version`。
3. 依次运行：
   - `npm ci`
   - `npm run build`
   - `npm run test:ci`（确认 81 文件 / 1166 项全部通过）
   - `npm run test:packaging`
   - `node --test scripts/check-platform-parity.test.mjs`
   - `cargo test --locked --manifest-path src-tauri/Cargo.toml`
   - `.\scripts\build-installer.ps1` 与 `.\scripts\test.ps1`
4. 在 Windows 本机验证 4.1.1 → 4.2.1 升级、原数据读回、上述 8 组新交互及「备份 → 从备份文件恢复（DPAPI 同用户秘密可用）」，最后运行 `node scripts/check-platform-parity.mjs --base <main-4.2.0-SHA> --targets mac,windows` 并发布 `v4.2.1-windows-旗舰版`。
