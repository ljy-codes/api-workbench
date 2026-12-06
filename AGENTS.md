# EnvDock 执行约束

先读 `docs/windows-rebuild/README.md`、`docs/main-development-guide.md` 与当前任务对应规格，再改代码。本文约束自动化代理与平台实现者；用户的新指令优先。

- `macos-旗舰版`（原 `macos`）开发/验证新功能；`main` 记录唯一共享设计、源码、方案和验收；`windows` 只执行指定主线任务，不做产品或技术选型决策。
- Windows 固定复用主线 React/TypeScript/CSS/CodeMirror、Rust/Tauri、SQLite、reqwest/Rustls 和完整锁文件。不得另写 UI、选择 WinUI/WPF/Qt/Electron、升级依赖或恢复已废弃的 Windows 实现。
- `src/**`、主题/CSS、品牌资源、业务 Rust、DTO/IPC/迁移与测试必须保留主线内容。只有 `docs/windows-rebuild/platform-plan.md` 白名单中的系统代码允许适配，逐项记录原因与测试。
- 开工记录完整 main SHA；不得使用“最新”“看起来相似”作为验收证据。需求、代码、规格不一致时汇报具体差异，由 macOS/main 修订；不自行取舍，不删测试，不将失败改成跳过。
- 禁止从 `docs/ui-vision` 提案图重画页面。实际界面以共享源码和 `ui-spec.md` 为准，发布需通过对应功能、视觉和 Windows 原生验收。
- windows 清空/重建中必须标记未实现；全分支一致性失败是预期的阻止发布结果，不能放宽脚本使其通过。
- 不调用业务网络接口做验证；使用独立临时数据与 127.0.0.1 测试服务。保留数据备份，不打包业务数据或凭据。
