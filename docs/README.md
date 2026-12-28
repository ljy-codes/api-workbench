# EnvDock 文档索引

本轮版本为 macOS/main **4.2.0**（待 Windows 同步 **4.2.1**）。[验证摘要](validation/current-release.md) 记录已验证范围与仍缺少的验收，[Windows 4.2.1 同步视觉指南](windows-rebuild/windows-4.2.1-sync-guide.md) 提供完整新功能实机截图与逐项对照说明。

## 使用与发布

- [项目首页](../README.md)：下载入口、安装、数据目录、迁移、卸载与快速使用。
- [当前验证摘要](validation/current-release.md)：固定源码、测试结果、本机安装范围、发布缺项。
- [分支与版本规定](platform-branch-and-version-policy.md)：`main` / `mac` / `windows`、版本、标签与 Release 规则。
- [macOS 适配](macOS.md)：构建、钥匙串、数据路径、签名与架构限制。

## 共享实现规范

- [主线开发约定](main-development-guide.md)：分工、同步流程、技术栈及交付要求。
- [数据与 IPC 契约](contract.md)：完整 DTO、IPC 和迁移来源及安全语义。
- [功能对照](macOS-feature-matrix.md)：共同能力、实现入口与平台边界。
- [品牌规范](brand-identity.md)：B「双舱桥」母版、导出资源与指纹。

## 平台执行与验收

`windows-rebuild/` 保留为固定执行入口；Windows 已恢复完整共享工程，该目录名不表示当前仍为空分支。

- [执行入口与基线](windows-rebuild/README.md)
- [固定技术栈与平台适配白名单](windows-rebuild/platform-plan.md)
- [界面与交互规格](windows-rebuild/ui-spec.md)
- [功能与数据规格](windows-rebuild/functional-spec.md)
- [测试与验收清单](windows-rebuild/acceptance.md)
- [Windows 4.2.1 同步与多图视觉对照](windows-rebuild/windows-4.2.1-sync-guide.md)
- [源码基准记录](windows-rebuild/baseline.json)

## 维护

只维护当前规范与一份当前验证摘要，旧提案、重复候选日志与旧版本说明通过 Git 历史追溯，不复制到归档目录。`README.md` 同时用于安装包使用说明，须保留安装、迁移、数据与能力限制。公开文档不放业务截图、数据库、凭据、用户本机路径或备份。
