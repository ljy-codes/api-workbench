# EnvDock 分支、版本与发布规定

长期分支为 `main`、`mac`、`windows`。两端共同业务功能、界面、数据契约与 B「双舱桥」图标保持一致，系统实现按平台适配。

## 分工与同步

| 分支 | 职责 |
| --- | --- |
| `main` | 唯一共享来源：React/TypeScript UI、Rust 请求引擎、SQLite、IPC、锁文件、品牌、测试与规格 |
| `mac` | 新功能先实现与验证；负责 WebKit、Keychain、路径、窗口及 `.app/.dmg` |
| `windows` | 接收固定 main 完整提交；负责 WebView2、DPAPI、Windows 路径、NSIS 与 PowerShell 交付 |

新功能经 Mac 验证后，将完整共享实现与规格合入 `main`，再整批同步到 Windows。Windows 已恢复完整工程，当前状态与固定 SHA 见 [验证摘要](validation/current-release.md)。不从历史旧实现挑取业务文件，也不自行选择 UI、数据库、HTTP 引擎或升级依赖。

冲突逐文件处理：共享行为取主线，平台系统修复保留目标平台。禁止用 `git reset --hard main` 覆盖平台分支。平台适配仅限 [系统方案白名单](windows-rebuild/platform-plan.md)，每项都需原因与测试。

## 品牌与源码一致性

唯一图标母版为 `assets/brand/mark.svg`，应用内 `public/envdock.svg` 与之相同；PNG/ICO/ICNS 与安装器位图由同一母版生成，指纹记录于 `assets/brand/exports.json`。修改母版须同步所有平台格式，详见 [品牌规范](brand-identity.md)。

在完整提交后，以固定 main SHA 显式指定实际分支执行：

```sh
node scripts/check-platform-parity.mjs --base <完整main-SHA> --targets mac,windows
node scripts/check-platform-parity.mjs --base <完整main-SHA> --targets mac,windows --json
node --test scripts/check-platform-parity.test.mjs
```

也可指定已拉取的 `origin/mac`、`origin/windows`。检查器兼容历史分支名称，执行时显式传参，不因默认名称仍是旧名就创建重复长期分支。

检查覆盖共享 `src/` 和测试、Rust 业务与迁移、品牌及生成脚本、IPC 注册与共享命令实现、依赖/feature、锁文件和窗口安全配置；文件遗漏、额外文件、内容或模式差异均失败。应用自身版本字段可按平台规范不同，系统文件差异仍需人工审查与原生验收。清空或重建中的平台因缺少源码失败时，不得删除目标或放宽白名单获得 PASS。

源码一致性不等于所有原生行为完成验收；不能把 Mac 构建当作 Windows 原生验证，也不能把 Intel 交叉编译当作 Apple Silicon 真机验证。

## 版本、标签与下载

- 版本使用 `主版本.次版本.修订版本`，同功能基线采用 macOS 偶数修订、Windows 奇数修订。本轮为 main/mac **4.2.0**、Windows 目标同步版本 **4.2.1**。
- 新标签为 `v4.2.0-mac-旗舰版`、`v4.2.1-windows-旗舰版`，各指向经过版本校验的对应平台提交。已经发布的标签保持原指针，不覆盖、改名或删除来冒充新版本。
- 发布正文记录共享及平台完整 SHA、构建环境、测试范围、缺项、签名状态与安装包 SHA-256。必需验收未完成时保留预发布状态，不宣称完整验收完成。
- 每份 Release 发布对应平台安装包、SHA-256 校验清单及项目/第三方许可，正文写明验证范围和限制；不上传 Review、调试缓存、业务数据、备份或重复测试 ZIP。预发布不替代既有稳定版下载，不改动已经发布的版本或标签。
- 只有对应目标系统重新构建的安装包才可发布，不改名旧二进制冒充新功能或版本。Git 提交与已发布标签保留历史；稳定版下载入口仅在新版本正式验收后更新。
- 远程 Windows 的本轮交付目录仅保留一个最终安装包；源码、工具缓存和调试文件在产物/备份取回校验后清理。已安装程序、实际业务数据与原有全局工具链不属于临时交付物。
- 默认分支保持 `main`。临时 `codex/*` 分支交付后清理；交付包、依赖缓存、数据库、凭据和本机备份不提交仓库。

平台版本字段只修改应用本身的 `package.json`、`package-lock.json` 顶层及 `packages[""]`、Cargo package、Cargo.lock 本应用条目与 Tauri version；不全局替换字符串，不改变第三方依赖。更新后必须通过版本、锁文件、构建与打包检查。
