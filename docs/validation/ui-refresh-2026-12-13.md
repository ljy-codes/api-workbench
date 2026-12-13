# APIWorkbench 界面整理候选验收记录

日期：2026-12-13。对应[界面整理与默认折叠说明](../ui-refresh-2026-12-13.md)。当前整体状态为 **BLOCKED（源码候选，未完成发布验收）**。本轮记录共享界面改造与接口集合默认折叠，不变更业务引擎、DTO/IPC、SQLite 迁移或既有依赖锁文件。

## 固定来源

| 项目 | 完整记录 |
| --- | --- |
| 开工 main | `12baecb6a7f00965305e52afacc3137f0358ea81` |
| 开发基线 mac | `7572adb3980104bd6cbf27edf0ef1e06eb2402cf` |
| 原 Windows | `f1c4c19644d57a4bce92b974bce10a059db11868` |
| 界面与默认折叠初版 | `4c0960de8ca849e9694c01057c7e5316f6c374a1` |
| 本轮源码候选 | `94b1f6868914f94ed01c9af7e45aa8b331b1350b` |
| 隔离开发分支 | `codex/ui-atlas-refresh` |
| 应用版本 | `4.0.0`；本轮没有升级版本号或创建发布标签 |
| UI Atlas 参考 | `310b67212a631c5c238e7b914263b15cd4a9fa1d` |

最终v3源码包含搜索期间点击箭头不污染手动状态的修正，以及旧版WebKit弹窗遮罩不继承CSS变量的兼容处理。遮罩保留纯色半透明效果，不使用背景模糊。v3前端全套、主题专项与生产构建已重新执行；版本、打包契约、检查器及Rust结果的执行批次和适用范围见下表。

## 环境与数据隔离

| 平台 | 环境 |
| --- | --- |
| Mac | macOS 13.7.8（22H730），Intel x86_64，Node 22.24.0，Rust 1.99.1；WebKit18615（18615.3.12.11.2）；逻辑屏幕1440×900、可用区域1440×806、2×截图 |
| Windows | Windows 11 专业版 x64，10.0.26300 / build26300；PowerShell5.1.26100.10248。固定使用隔离目录中的Node22.24.0/npm10.9.9及Rust1.99.1 x86_64-pc-windows-msvc，MSVC14.44与Windows SDK26100；实际GetDpiForWindow=192，即200%缩放，DPI-aware工作区2880×1824 |
| WebView2 | 实际Review运行进程版本159.0.4402.55；初始环境探测还发现158.0.4370.61，不能用探测值代替运行版本 |
| 测试数据 | 独立合成项目、工作区与127.0.0.1服务；未向业务接口发送测试请求 |
| 原生复核程序 | Mac/Windows候选使用单独的 `EnvDock Review`、`local.apiworkbench.ui-refresh-review`，与原应用标识及数据目录隔离 |

Windows初始探测中的系统Node24.15.0/Rust1.100.0不是本轮最终测试工具链。已为候选指定Node22.24.0/Rust1.99.1，未通过升级项目依赖或修改锁文件适配工具环境。

Windows最初通过vcvars初始化MSVC时发生卡住，已仅中止该测试任务及其子进程，并改用已安装的MSVC/SDK目录在任务进程内建立临时PATH/INCLUDE/LIB等环境，再重跑应用测试与构建阶段。该处理没有修改共享源码、系统安装或检查门禁；Git相关检查器的独立阻塞见下表。

## Mac自动检查

| 命令 / 检查 | 退出码 | 结果与原始依据 |
| --- | --- | --- |
| `npm run check:version`，Node22.24.0 | 0 | PASS；package、npm lock、Cargo package/lock及Tauri版本均为4.0.0；`contracts-node22-v2.log` |
| `npm run test:ci`，Node22.24.0 | 0 | PASS；80文件/1157项，2026-12-13 11:02:04开始，143.77秒；`frontend-tests-node22-v3.log` |
| 主题专项，Node22.24.0 | 0 | PASS；1文件/14项；`theme-and-build-node22-v3.log` |
| `npm run build`，Node22.24.0 | 0 | PASS；TypeScript与Vite生产构建；`theme-and-build-node22-v3.log` |
| `npm run test:packaging`，Node22.24.0 | 0 | PASS；16/16项，无失败或跳过；`contracts-node22-v2.log` |
| `node --test scripts/check-platform-parity.test.mjs`，Node22.24.0 | 0 | PASS；9/9项检查器回归，无失败或跳过；`contracts-node22-v2.log` |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml`，Rust1.99.1 | 0 | PASS；156单元+2工作流通过；原有1项登录Keychain用例仍按既有注解ignored；`rust-tests.log` |

v3重新执行的记录为 `frontend-tests-node22-v3.log` 与 `theme-and-build-node22-v3.log`。`contracts-node22-v2.log` 和 `rust-tests.log` 是前轮执行结果；最终v3仅修正前端弹窗遮罩，相关契约脚本、版本元数据、Rust源码与完整锁文件未变，沿用同工具链的通过记录，不声称这些命令均在最终提交生成后重新执行。

原有ignored项为 `secrets::macos::tests::login_keychain_roundtrip`，原注解要求真实登录Keychain访问。本轮未删除测试、调整通过条件或将新增失败改为跳过；此自动记录不等于该原生Keychain用例已通过。

新增行为覆盖首次异步加载、项目切换、手工展开保持、新服务/目录默认折叠、搜索临时展开及恢复、搜索期间点击箭头、右键新建祖先路径；窗口回归覆盖真实最大化/还原同步及异步监听释放。依赖旧默认展开的App集成测试只增加显式展开前置，保留草稿、鉴权、创建与标签恢复断言。

## Mac构建与原生复核

| 项目 | 当前结果 |
| --- | --- |
| 原应用标识的Intel release候选与DMG构建 | PASS；`CARGO_TARGET_DIR=<原checkout>/src-tauri/target sh scripts/mac.sh build`，实际子命令 `npm exec -- tauri build --bundles app,dmg -- --locked`；退出码0，release编译耗时1分32秒；`mac-production-v3-build.log` |
| 原应用标识 | `local.apiworkbench.desktop`，版本4.0.0；构建后核对Info.plist |
| 嵌入资源 | 已核对候选二进制同时包含最终v3前端 `index-C84WegaA.js` 和 `index-Cn7AYRZy.css`，避免将前轮资源误作候选 |
| 隔离Review应用构建 | PASS；退出码0，`EnvDock Review.app`，`local.apiworkbench.ui-refresh-review`；`mac-review-v3-build.log` |
| 隔离原生启动 | PASS；MAC-N01，v3嵌入资源一致；仅操作Review应用，未向业务接口或回环服务发请求 |
| 服务/目录默认折叠、搜索与一键收起 | PASS；MAC-N02～05，初始服务均折叠，展开服务后目录仍折叠；搜索期间点击箭头再清词恢复手工状态；一键收起清词并折叠全部服务 |
| 三主题1000×700工作台与设置 | PASS；MAC-N06～07，6张完整屏内截图；旧版WebKit下三主题遮罩均变暗且背景文字清晰，无背景模糊 |
| 三主题1440×940工作台 | PASS（捕获与布局范围）；MAC-N12，AX/CG确认真实窗口尺寸，3张整窗截图均为2880×1880像素；屏内交互限制见下文 |
| 最大化/还原 | PASS；MAC-N08，1000×700（“最大化窗口”/单方框）→1440×806（“还原窗口”/重叠方框）→1000×700（“最大化窗口”/单方框） |
| 最小化/恢复 | PASS；MAC-N09，点击共享最小化按钮后AXMinimized由false变true，仅通过AX恢复Review窗口后为false，保持1000×700及原内容 |
| 关闭保护与正常关闭 | PASS；MAC-N10～11，未保存的合成草稿触发确认，取消后进程、窗口及草稿路径保留；恢复并保存GET /users后正常关闭Review，原业务进程仍在运行 |
| OPTIONS及135字符路径 | PASS（编辑与操作可见范围）；MAC-N13，1000×700下路径可横向编辑且发送按钮可见，未发送请求，随后恢复原GET /users |
| 原生发送/取消动态、回环请求与跟随系统主题变化 | 未执行，未声明通过 |
| 与Windows同场景配对截图 | 截图证据已齐；三主题1000×700工作台/设置及1440×940工作台可对照，严格几何一致性未验收，见下文 |
| 本轮候选安装、升级、卸载 | 未执行，未声明通过 |

候选产物构建保留原应用标识；用于GUI检查的Review标识仅是隔离复核覆盖，不进入共享源码或正式配置。源码候选及构建成功不能替代原生交互、安装与跨分支同步验收。

本轮Mac原生结果为 `mac-native-v3-results.json` 中的 `PASS_SCOPED_NATIVE_UI_CHECKS`，发布验收仍为PENDING。环境、AX/CG状态、18张最终v3截图尺寸及SHA-256分别记录在 `mac-environment-v3.json`、`mac-native-v3-ax-snapshots.json`、`mac-native-v3-images.json`。三主题同用已保存的合成GET请求、折叠服务与空响应，1000×700完全在屏内。1440×940启动窗口已通过AX/CG与整窗捕获核对，但超出1440×900物理逻辑屏幕及1440×806可用区域，不能据此声称该尺寸整窗屏内交互通过。早期 `mac-light-workbench-1440x940.png` 实为2850×1560像素，不计入1440×940验收；以v3图为准。

## Windows候选验证

源码通过SSH/SCP传入独立复核目录，未依赖目标机Git。`candidate-source-v3.tgz` 以候选 `94b1f6868914f94ed01c9af7e45aa8b331b1350b` 的 `git archive` 为源码来源，包含清单内297个源码文件及3个附加文件：`SOURCE-MANIFEST.json`、`synthetic-project.json`、`synthetic-workspace.json`。v3归档SHA-256及清单中的源码文件均已核对，**297/297一致**；原始记录为 `windows/windows-source-verification-v3.json`。附加文件不包含业务工作区或凭据。

| 阶段 | 当前结果 |
| --- | --- |
| v3归档与297文件哈希 | PASS；归档指纹见下表 |
| 固定Node22/Rust1.99.1、MSVC/SDK环境 | 已核对；后续阶段继续使用该临时环境 |
| npm依赖恢复 | 沿用v2成功的 `npm ci`；已核对 `package.json` 与 `package-lock.json` 和v3相同 |
| v3版本检查 | PASS；退出码0，版本4.0.0；`windows-final-logs/version.log` |
| v3前端全套与打包契约 | PASS；分别80文件/1157项、16项，退出码均为0；前端11:25:25开始、596.16秒；`windows-final-logs/frontend-tests.log`、`windows-final-logs/packaging-tests.log` |
| v3生产前端构建 | PASS；退出码0，TypeScript/Vite完成；生成 `index-C84WegaA.js` 和 `index-Cn7AYRZy.css`，与Mac v3资源名称一致；`windows-final-logs/final-frontend-build.log` |
| Git相关平台检查器回归 | BLOCKED；目标机已安装Git挂起，运行停在TAP起始667.85秒后只终止本任务检查器进程树，源码测试未改；`windows-checker-blocked.json` 与 `windows-final-logs/parity-checker-tests.log`；Mac上的9项PASS不能代替Windows执行结果 |
| v3 Windows Rust锁定测试 | PASS；`cargo.exe test --locked --manifest-path src-tauri\Cargo.toml`，退出码0，176单元+2工作流通过，0 ignored；`windows-final-logs/final-rust-tests.log` |
| v3 Windows隔离Review调试构建 | PASS；`tauri build --debug --no-bundle --config <独立Review配置> -- --locked`，退出码0，dev profile耗时2分25秒；`windows-final-logs/final-native-review-build.log` |
| Windows Session1隔离原生启动 | PASS（启动范围）；实际WebView2进程与独立数据库存在；`windows-inspect-result.json` |
| Windows200%缩放、1000×700逻辑客户区校准 | PASS；实际DPI192，GetClientRect为2000×1400物理像素；outer rect为(-13,-2,2026×1415)，不把外框尺寸当客户区尺寸；`gui/win-initial-minsize-result.json` |
| 合成项目导入、保存与数据隔离 | PASS；原生文件选择器选取合成项目后，预览、导入草稿、保存完成；独立数据库schema3/revision1，1项目、2环境、2服务、1目录、2请求、0 secret，绑定均为回环；`gui/win-confirm-save-result.json`、`gui/isolated-db-proof.json` |
| 默认服务/目录折叠与手工展开 | PASS；导入保存后两服务均为UIA Collapsed；展开用户服务后目录仍Collapsed，手工展开目录后显示两请求；核心批次步骤00、01、05及对应UIA快照 |
| 搜索临时展开、点箭头及清词恢复 | PASS；搜索显示匹配请求，期间点击服务箭头不污染手工状态；清词分别恢复原服务展开/目录折叠，或原两服务折叠；核心批次步骤02～04、08～10及对应UIA快照 |
| 一键收起 | PASS；搜索值清空且两服务均Collapsed；`gui/win-core-interactions-07-uia.json` |
| 最大化/还原与标签同步 | PASS；IsZoomed为true时客户区2880×1824物理像素、1440×912逻辑尺寸，UIA按钮为“还原窗口”；还原后IsZoomed为false、客户区1000×700逻辑尺寸，按钮为“最大化窗口”；核心批次步骤11～12及对应UIA快照 |
| 最小化/恢复 | PASS；共享最小化按钮触发IsIconic=true，只通过ShowWindow恢复自有Review窗口后为false，客户区恢复1000×700逻辑尺寸；`gui/win-core-interactions-result.json`步骤13～14 |
| Windows200%缩放三主题视觉 | PASS（本轮功能与视觉复核范围）；1000×700及1440×940逻辑客户区分别完成深色、浅色、石墨黑工作台/设置，共12张截图；各主题选中状态已通过UIA TogglePattern核对；`windows-gui-summary.json`、`gui/win-theme-capture-v2-result.json` |
| 临时进程与任务清理 | PASS；正常关闭Review、停止合成服务，最终复核Review/合成服务均已退出，本轮临时任务无残留；`gui/cleanup-result.json`、`gui/final-cleanup-verification.json` |
| 原生发送/取消动态、回环请求与跟随系统主题变化 | 本轮GUI未执行，未声明通过 |
| 跨平台严格几何与逐像素一致性 | 未验收（阻止发布）；已有成对截图，侧栏显示宽度存在差异，原因尚未确定；固定偏好与完整几何测量未完成 |
| Windows100%/125%/150%缩放 | BLOCKED；当前均缺少对应显示环境，不能由200%检查代替 |
| Windows10 22H2 x64 | BLOCKED；本轮没有相应测试机器 |
| 安装、升级、卸载、重启恢复等发布门禁 | 未执行，未声明通过 |

GUI启动、界面操作和截图必须在登录桌面的交互计划任务中执行；SSH的Session0只用于构建和文件日志，不将Session0结果冒充Windows桌面验收。

最终应用构建阶段结果见 `windows-native-build-result.json`，其三阶段退出码均为0，范围仅为最终v3前端构建、Rust测试和原生调试构建，`validationStatus`仍为BLOCKED。远程目录沿用 `source-v2` 名称以保留缓存，实际内容已替换并核验为v3。早期1440×912是非DPI-aware虚拟工作区坐标，不代表100%缩放；以实际窗口DPI192及2880×1824工作区为准。最终Windows日志、构建/阻塞/启动JSON及GUI过程证据已归档到 `ui-refresh-evidence/windows/`，上表Windows路径均相对该目录。

`gui/win-core-interactions-result.json` 的15步批次与各步UIA快照记录上述核心交互结果。1000×700指实际客户区逻辑尺寸；最大化后的1440×912同样是200%下的逻辑客户区尺寸，不代表100%验收。最小化时窗口坐标为系统离屏位置，该步没有完整截图，结果依据IsIconic和恢复后的实际客户区记录。

最终Windows原生汇总为 `windows-gui-summary.json`，`nativeCoreStatus`为PASS，`releaseStatus`仍为BLOCKED。三主题同用源码候选 `94b1f6868914f94ed01c9af7e45aa8b331b1350b`、已保存的合成GET /users、空响应、空搜索及两服务折叠状态。友好截图按 `gui/windows-200pct-{dark,light,graphite}-{1000,1440}-{workbench,settings}.png` 命名；12张PNG已核对，实际尺寸分别为2000×1400及2880×1880像素。1440×940捕获时仅将自有Review窗口临时置于任务栏之上，捕获后恢复非置顶，没有调整系统DPI。原始主题批次文件名中的 `v2` 是捕获脚本批次修订号，源码仍为上述v3候选。

Mac与Windows同源同场景的截图已齐，可进行本轮工作台、主题与设置的功能视觉对照；Mac1440×940仍受前述物理屏幕限制。配对截图不代表固定偏好下的严格几何或逐像素一致性通过：已观察两端侧栏显示宽度不同，原因尚未确定，此项继续阻止发布。

前轮v2在同一隔离Windows环境已完成npm依赖恢复、80文件/1157项前端测试、16项打包契约、生产前端构建、176单元+2工作流Rust测试（0 ignored）及Review调试构建，阶段退出码均为0；日志保存在 `windows/v2/logs-v2/`。这些记录仅用于前轮追溯，最终v3完整复跑仍以上表状态为准，不能用v2结果替代v3界面或原生验收。

## 分支一致性门禁

执行：

```sh
node scripts/check-platform-parity.mjs --base 94b1f6868914f94ed01c9af7e45aa8b331b1350b --targets windows,mac
```

退出码 **1（FAIL，阻止发布）**。`windows`与`mac`各有15项共享源码差异；品牌差异0、IPC相同、第三方依赖差异0、平台适配差异0。原始记录：`branch-parity-candidate-v3.log`。

原因是新源码尚在候选分支，未同步到main/mac/windows。本轮没有放宽比较算法、白名单或删除目标。297文件传输校验通过说明远程候选与提供的源码一致，不能代替正式分支的一致性门禁；检查器9项单测通过同样不能表示分支一致性通过。

## 产物指纹与证据

| 产物 | SHA-256 |
| --- | --- |
| 原应用标识的Intel候选二进制 | `27a5878f135b8bae8d119cdc06d389674c62f8674eb9f66f15025330e513d4c1` |
| `EnvDock_4.0.0_ui-refresh_x64.dmg` | `0dc7f67e247bced8d2b4765d8822b5b3688035dda04982317b80d2c565ae9d8d` |
| Mac隔离Review候选二进制 | `d66345bfa0c90ea7f196cee14f5b2f937d1bb8f8cf28ae46e209aa2c8ab3db6c` |
| `EnvDock_Review_macOS_x64.zip`（6,329,518字节） | `305ffb49ae2fdc376b4b98e1e04a994de858abe3c90b3c189068fd2db5e259ca` |
| `windows/EnvDock-Review-Windows-x64.zip`（7,362,617字节） | `fc2842e8f2f8394240d3af5bab430c0cf50663fce162d71259fa405bcbbbd4ae` |
| Windows隔离Review候选EXE（4.0.0，NotSigned） | `986560d9b6dd3ff00d5e1132b87bbca0ac2a78a13c49d3f625d035114dd696f3` |
| `candidate-source-v3.tgz` | `4ed90d5331a1d318d85ed31dabfd7b54a8a9ba3026e6dfa6c561567605c14c21` |
| `SOURCE-MANIFEST-v3.json` | `baaf26e134d0ef902bf528bfaf143d5643e1e4c0caab0f9f04bc3c0513ed4fb0` |
| `LICENSE.txt` | `ec63f788f1a137fdfb9808ddba7fbc18c34dfaaea43147210d4de32098f3f5f0` |

本机原始记录位于 `/tmp/envdock-ui-refresh`；已归档证据位于本对话持久目录的 `ui-refresh-evidence/`，包括最终前端/Rust/分支比较日志、来源清单、v3源码、合成项目、DMG、许可证与 `SHA256SUMS.txt`。环境JSON及原生截图须以最后完成的记录为准；早期 `mac-environment.json` 的waiting状态是过程记录，不能作为GUI结论。

最终 `SHA256SUMS.txt` 列出原标识DMG、两端Review ZIP、v3源码包、v3来源清单及许可证，共6个最终交付文件，已逐项核算相符；旧v2过程产物仍保留用于追溯，不列入最终交付清单。

原应用标识候选的提交、版本、嵌入资源与产物指纹另见 `mac-production-v3.json`。前轮DMG保留为 `EnvDock_4.0.0_ui-refresh-v2_x64.dmg`，不是本轮最终候选；前轮源码归档及未完成的过程截图同样不作为最终v3验收依据。

`EnvDock_Review_macOS_x64.zip` 包含独立的 `EnvDock Review.app`、许可证、启动说明和合成项目；已核对包内应用标识、版本与二进制指纹和原生复核一致。Mac Review为ad-hoc签名、未公证的本地验证候选。Windows ZIP包含未签名的调试Review EXE、`Launch Review.cmd`、许可证和合成项目；须通过该启动脚本运行，脚本只为该进程将 `LOCALAPPDATA` 指向解压目录内的 `ReviewData`，直接启动EXE会使用正常Windows数据目录。两份Review包均不含业务数据。原应用标识DMG作为更新候选沿用原应用数据目录，与隔离Review用途不同；本轮没有创建正式Release。

## 未完成与当前结论

共享源码与两端应用测试、候选构建及本轮限定原生功能视觉复核通过，两个隔离Review包已生成，Windows临时进程与任务清理通过。Mac1440×940屏内交互受限；两端原生发送/取消动态及系统主题变化未测。跨平台配对截图已齐，但侧栏显示宽度差异尚未定位，固定偏好下严格几何一致性仍未验收；Windows Git检查器回归受环境阻塞，100%/125%/150%、Windows10及安装/升级/卸载门禁尚缺，正式分支一致性检查失败。因此整体发布验收保持BLOCKED，当前仅为源码候选。
