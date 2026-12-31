# Windows 平台执行入口

> Windows 当前预发布为 [4.2.3](../validation/windows-4.2.3.md)，同步 main/mac `110eb56effbdc70a66234017ebf8d8ca1075eae3`。下文保留 4.2.1 的历史验收记录。

`windows-rebuild/` 路径作为固定规范入口保留。Windows 已从固定 main 4.2.0 基线（`a71c9e6d115bb76aac3e94aed6c6b7b567049d84`）按 [4.2.1 同步视觉指南](windows-4.2.1-sync-guide.md) 同步升级至 **4.2.1** 并完成构建与本机原位升级核验。完整原生发布验收仍有缺项，见 [验证摘要](../validation/current-release.md)。

## 固定来源与边界

已验证 4.2.0 产品代码固定于 `ee7cfe52bb7ec835469593144c34839c4580f48b`（上一轮两端已同步基线为 `b65714203aaf8a2f8643f1e14a1c9ca65815e713` / Windows `1b910be`）。Windows 4.2.1 同步说明与 9 张实机效果图见 [Windows 4.2.1 同步指南](windows-4.2.1-sync-guide.md)，最终文档派工提交随 Release 记录，详见 [基准文件](baseline.json)；不得把旧 3.x 指纹或浮动分支当作本轮来源。

Windows 直接复用主线完整 React/TypeScript/CSS/CodeMirror、Rust/Tauri、SQLite、reqwest/Rustls 与完整锁文件，只适配系统代码。功能、UI、图标、DTO/IPC、迁移、安全限制和错误语义必须一致，不另写 UI、不重画提案、不恢复废弃 Windows 实现、不升级依赖。

## 阅读顺序

| 顺序 | 文件 | 内容 |
| --- | --- | --- |
| 1 | [主线开发约定](../main-development-guide.md) | 主线/平台分工与同步契约 |
| 2 | [固定技术栈与系统方案](platform-plan.md) | 完整工程、锁文件、系统适配白名单、安装与卸载 |
| 3 | [界面与交互规格](ui-spec.md) | 真实布局、token、状态、入口、搜索与快捷键 |
| 4 | [功能与数据规格](functional-spec.md) | F01–F22、DTO/IPC、容量、迁移、安全与性能 |
| 5 | [测试与验收](acceptance.md) | 自动测试、成对界面证据、Windows 原生门禁 |
| 6 | [基准文件](baseline.json) / [当前验证](../validation/current-release.md) | 完整 SHA、版本、已验证范围与缺项 |

用户新指令优先；规格与对应源码/测试冲突时，提交具体差异给 macOS/main 修订，Windows 不自行选择实现。

## 每轮执行

1. 在隔离、干净的 Windows checkout 固定完整 main SHA 与 Windows SHA，记录 OS、DPI、WebView2 和工具链版本。
2. 同步该 main 的完整工程，包括配置、源文件、脚本、测试、锁文件与品牌；保留 macOS 条件编译文件和目标平台系统修复。不混入不同版本的单个文件。
3. 使用 Node 22、固定 Rust MSVC、`npm ci` 和 Cargo `--locked` 还原依赖。先执行未修改基线检查，保留原始失败，不删测试、不变更预期或把失败改为跳过。
4. 仅在平台方案白名单中做有证据的系统适配，逐项记录文件、原因、保持一致的用户行为与测试编号。共享行为缺陷回主线修复，再整批同步。
5. 执行 F01–F22、A01–A40 和 UI-01–UI-18，使用同源合成数据和同逻辑尺寸的 Mac/Windows 成对证据。只使用临时数据与 `127.0.0.1` 测试服务。
6. 两端提交后运行 `node scripts/check-platform-parity.mjs --base <完整main-SHA> --targets mac,windows`。完整门禁未通过就明确列出缺项；源码一致性或安装成功不能替代全部原生验收。

```text
状态：源码候选 / 预发布（注明缺项） / 验收完成
main 与 Windows 完整 SHA：
应用版本、工具链、Windows/WebView2/DPI：
系统适配文件、原因与测试编号：
功能/UI/原生用例结果与证据：
命令、退出码、测试数量：
安装、启动、升级、卸载、回环、旧数据与密钥结果：
安装包名称、架构、版本、图标、SHA-256、签名状态：
未完成或阻塞：
```

缺契约、工具链不可用、共享源码/锁文件差异、测试失败或原生行为不同均需保留原始错误与最小复现；不得降低 [验收规范](acceptance.md) 的必需条件。发布格式与历史标签规则见 [版本政策](../platform-branch-and-version-policy.md)。
