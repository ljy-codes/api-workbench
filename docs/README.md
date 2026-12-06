# EnvDock 文档索引

仓库只保留当前有效的契约、平台规则、功能对照和发布说明。旧计划、旧验收记录和旧版本说明已清理，需要追溯时使用 Git 提交历史。

## 当前文档

- [Windows 重建任务包（执行入口）](windows-rebuild/README.md)：固定技术栈、完整共享实现、界面/功能逐项规格、重建步骤与验收门禁。

- [统一 B 图标](brand-identity.md)：唯一 SVG 母版、三端导出和 SHA-256 校验。
- [macOS 4.0.0 旗舰版说明](releases/v4.0.0-macos.md)：泊岸完整工作台、来源交互与方法配色；对应旗舰版分支和标签。
- [macOS 4.0.0 验证摘要](validation/v4.0.0-macos.md)：自动测试、原生验证、构建指纹与覆盖边界，不含业务数据或原始截图。
- [已发布 macOS 3.0.0 说明](releases/v3.0.0-macos.md)：保留既有发布状态，不作为 4.0.0 验收证据。
- [共享契约](contract.md)：TypeScript / Rust DTO、IPC 和数据边界。
- [GitHub 分支与版本规定](platform-branch-and-version-policy.md)：三条长期分支、版本号、标签和 Release 规则。
- [main 开发主线约定](main-development-guide.md)：新功能先在 macOS 实现与验证，Windows 按共享契约执行或重写。
- [macOS 适配](macOS.md)：构建、数据目录、钥匙串和平台限制。
- [macOS / Windows 功能对照](macOS-feature-matrix.md)：当前版本功能一致性和平台差异。
- [Windows 2.0.1 发布说明](releases/v2.0.1.md)：当前 Windows 版本变更和交付信息。
- [总体方案](总体方案.md)：历史设计基线，不代表当前全部实现。
- [产品与界面升级建议](ui-vision/2026-11-30-EnvDock产品与界面升级建议.md)：问题抨击、功能优化、系统升级与三套大胆界面构想（附建议图）。

## 方案与评审材料（非执行规范）

- [2026-12-05 UI 方案评审与实施范围](ui-vision/2026-12-05-EnvDock-UI方案评审稿.md)：首期已获用户授权实施；泊岸、文字动作、生效来源进入 4.0.0，书页、矩阵独立详情和独立回溯页延后。

## 维护规则

- `README.md` 同时作为安装包内的 `使用说明.md`，必须保留安装、数据目录、迁移、使用限制和安全说明。
- 新版本发布说明放入 `releases/`，每个平台只保留当前版本。
- 不新增历史计划或阶段验收副本；需要追溯时查看对应 Git 提交。
- `docs/test.md` 等本机验证记录可能包含业务数据，按 `.gitignore` 保留在本地，不提交 GitHub。
