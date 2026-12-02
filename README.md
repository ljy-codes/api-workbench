# EnvDock Windows：待重建

2026-12-03 已按用户要求清空本分支旧实现。当前**无应用代码、不可构建、未完成功能与界面验收**，只保留这份重建入口、AGENTS、LICENSE 和忽略规则。

## 固定任务来源

- 唯一执行基线（main 完整 SHA）：`12baecb6a7f00965305e52afacc3137f0358ea81`
- 旧 Windows 实现最后提交：`5015005376c80194cff0d093a452d33ea5ade94c`，只用于追溯，不是恢复来源。
- 删除采用普通提交，不重写 Git 历史；旧 Release v2.0.1-windows 与此次重建无关。
- Mac 当前功能版本 3.0.0；Windows 3.0.1 仅为后续重建预留号，本分支尚无此版本实现。

## 必须按顺序读取

1. [重建任务总入口](https://github.com/ljy-codes/api-workbench/blob/12baecb6a7f00965305e52afacc3137f0358ea81/docs/windows-rebuild/README.md)
2. [固定技术栈与平台方案](https://github.com/ljy-codes/api-workbench/blob/12baecb6a7f00965305e52afacc3137f0358ea81/docs/windows-rebuild/platform-plan.md)
3. [界面尺寸、主题、交互与视觉验收](https://github.com/ljy-codes/api-workbench/blob/12baecb6a7f00965305e52afacc3137f0358ea81/docs/windows-rebuild/ui-spec.md)
4. [F01–F22 功能与数据契约](https://github.com/ljy-codes/api-workbench/blob/12baecb6a7f00965305e52afacc3137f0358ea81/docs/windows-rebuild/functional-spec.md)
5. [A01–A36 测试与验收](https://github.com/ljy-codes/api-workbench/blob/12baecb6a7f00965305e52afacc3137f0358ea81/docs/windows-rebuild/acceptance.md)
6. [产品源码与资源指纹](https://github.com/ljy-codes/api-workbench/blob/12baecb6a7f00965305e52afacc3137f0358ea81/docs/windows-rebuild/baseline.json)

Windows 是执行端，没有产品/技术选型决策权。后续收到明确的 Windows 实现任务时，从上述 SHA 取完整共享工程，原样复用 React/TypeScript/CSS/CodeMirror、Rust/Tauri、SQLite、reqwest/Rustls、锁文件和品牌，仅适配白名单系统代码。不要从旧 Windows 提交恢复，也不要凭提案图手写 UI。

当前准备任务已经结束在“代码清空”；不要因读到本 README 就自动开始重建。开工步骤、版本字段、命令与交付模板全部以固定任务包为准。遇到冲突/失败交回 main/macOS，不能删功能、换技术或放宽测试。

只有共享检查、同基线 Mac/Windows 成对视觉验收及 Windows 原生安装/升级/卸载/回环请求全部通过，才可称完成。当前全分支一致性检查应因缺代码失败，禁止当作 PASS。
