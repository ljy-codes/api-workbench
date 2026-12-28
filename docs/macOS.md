# EnvDock macOS 适配

本轮 macOS/main 版本为 **4.2.0**，平台分支为 `mac`。共享界面与功能和 Windows 目标同步版本 **4.2.1** 同源；当前发布构建、已验证范围与缺项见 [验证摘要](validation/current-release.md) 与 [Windows 4.2.1 同步视觉指南](windows-rebuild/windows-4.2.1-sync-guide.md)。

## 系统实现与数据

- React/TypeScript、CodeMirror、Rust/Tauri、reqwest 与 SQLite 直接复用主线，`tauri.macos.conf.json` 合并 Mac 打包配置。
- 工作区位于 `~/Library/Application Support/local.apiworkbench.desktop/`，应用包与数据分开。Bundle ID 保持 `local.apiworkbench.desktop`，SQLite schema 与 IPC 和 Windows 一致。
- 敏感变量和响应缓存使用 AES-256-GCM，随机密钥保存在登录钥匙串；每次加密使用独立 nonce，认证失败或钥匙串不可用时拒绝操作，不返回明文。
- Windows DPAPI 密文不能直接在 Mac 解密，跨平台迁移需重新输入敏感值。数据库备份不能代替钥匙串密钥备份。
- 图标来自 B「双舱桥」同一母版，`.app/.dmg` 使用 ICNS；路径安全保留 Mac 系统目录别名与符号链接检查。

本轮延续应用标识、数据目录与钥匙串服务，不新增数据库迁移。升级前保存草稿、退出程序并备份完整数据。4.0.0 同源界面已在 Intel 本机安装、启动和读回原数据，4.1.0 新包需独立完成版本与产物核验。

## 开发与构建

使用 `.nvmrc` 指定的 Node 22、Rust 1.99.1 与 Xcode Command Line Tools，保留完整 npm/Cargo 锁文件。

```sh
npm ci
npm run desktop:mac
npm run build:mac
```

Intel 本机输出位于 `src-tauri/target/release/bundle/macos/EnvDock.app` 和 `src-tauri/target/release/bundle/dmg/`。发布目录与安装目录分开，构建缓存、数据和备份不进入仓库或分发包。

Apple Silicon 交叉构建：

```sh
rustup target add aarch64-apple-darwin
npm run build:mac:arm64
```

输出位于 `src-tauri/target/aarch64-apple-darwin/release/bundle/`。尚未完成 Apple Silicon 真机启动验收，不能把交叉编译视为已验证的 arm64 交付。

## 验证与签名

```sh
npm run check:version
npm run test:ci
npm run build
npm run test:packaging
sh scripts/mac.sh test
```

单元测试使用内存密钥，不访问真实登录钥匙串。真实集成用例保留为 ignored，需单独执行：

```sh
cargo test --locked --manifest-path src-tauri/Cargo.toml login_keychain_roundtrip -- --ignored
```

系统可能请求钥匙串授权。原生网络测试仅用临时数据与 `127.0.0.1` 服务，不向用户业务接口试发。

当前应用使用 ad-hoc 签名，资源完整性可校验；尚无 Apple Developer ID 签名或公证。签名状态与安装包 SHA-256 在 Release 中如实标明。

Mac 提供完整共享工作区功能；Windows 的 NSIS/WebView2/DPAPI/PowerShell/卸载清理分别由 `.app/.dmg`、WebKit、登录钥匙串、Application Support 和平台系统 API 对应。具体功能及限制见 [功能对照](macOS-feature-matrix.md) 和 [平台方案](windows-rebuild/platform-plan.md)。
