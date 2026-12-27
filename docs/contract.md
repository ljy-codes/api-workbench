# EnvDock 共享数据与 IPC 契约

本页替换旧 M1/M2 简版 DTO；禁止从旧文档抄写缺字段的模型。Windows 必须原样复用指定 main 基线的类型与实现，不能自行设计兼容格式。

本轮 4.2.0 / 4.2.1 不改变 Rust DTO 或 SQLite schema（保持 v1→v2→v3），新增一项无入参备份恢复命令 `restore_workspace_backup`（原生文件选择器读取 `.sqlite`/`.db` 备份，只读校验通过后先自动留存当前库安全快照再原子恢复）。变量来源查看继续复用 `Preview.resolvedVariables` 的 `name/value/source/isSecret`。两端使用固定 main 完整提交内的契约，不从不同历史版本挑取文件。

## 唯一字段来源

| 内容 | 完整实现来源 | 不变规则 |
| --- | --- | --- |
| 前端 DTO | `src/types.ts` | camelCase、字符串 ID；Workspace 初值见 `emptyWorkspace` |
| Rust DTO | `src-tauri/src/models.rs` | serde camelCase、兼容缺省字段；不得更名或删字段 |
| IPC 调用 | `src/lib/ipc.ts` | 参数键和响应结构原样复用；浏览器预览不能调用真实执行 |
| IPC 原生命令 | `src-tauri/src/lib.rs` 的注册集合及 `data_directory()` 前实现 | 同名同语义；详细发送返回诊断，兼容旧发送命令 |
| SQLite | `src-tauri/migrations/001_initial.sql`～`003_environment_configs.sql`、`store.rs`、`store/responses.rs` | v1/v2/v3 迁移、备份、revision CAS、事务和归属校验相同 |

必备模型包含 Workspace/Project/Service/Environment/Binding/Folder/RequestDefinition/RequestConfig/Variable、Pair/FormField/AuthConfig、ExecuteInput/TemporaryExecuteInput/TemporaryRequest、Preview、ResponseData/RequestDiagnostics/DetailedExecutionResult、RequestHistoryEntry。以完整源文件为准，包含颜色、环境独立配置、鉴权继承、form/multipart、截断、诊断与错误字段。

## 注册命令

| 分组 | 必须保留的命令 |
| --- | --- |
| 工作区与备份 | `load_workspace`、`save_workspace`、`backup_workspace`、`restore_workspace_backup`、`app_info` |
| 发送与预览 | `preview_request`、`send_request`、`send_request_detailed`、`preview_temporary_request`、`send_temporary_request`、`cancel_request` |
| 响应缓存 | `load_response`、`save_response`、`clear_response`、`clear_responses`、`compact_storage` |
| 文件与交换 | `pick_upload_file`、`read_project_file`、`write_project_file`、`write_investigation_report`、`export_curl` |

## 不得改变的语义

- `Store::load()` 不向界面提供已解密敏感变量；`load_for_request(input)` 只解密本次实际引用的秘密，在一致快照内核对归属。不得用全库解密代替。
- 保存比较 revision，失败回滚并保留界面草稿；新字段必须兼容旧文件和迁移。
- 请求 `auth=null` 继承服务；显式 none 关闭继承；普通鉴权支持字面量或完整变量引用，临时请求按字面处理。
- 生产确认在连接和上传文件读取之前；取消只针对 execution ID，不表示服务端回滚。整体超时覆盖准备与网络。
- 请求、响应、历史、缓存、文件、JSON工具分别使用现有容量预算；不扩大预算回避失败，不伪造未采集诊断。
- 敏感变量与响应缓存由平台秘密设施保护；历史 localStorage JSON 未加密，字面鉴权/普通 Header/正文可能明文落盘。不能宣称所有本机数据均加密。
- 调查包/导出按现有脱敏与文件授权流程，不将真实凭据、URL或文件路径拼入原始网络错误。

精确功能、容量、字段表、测试编号和实现入口见 [功能规格](windows-rebuild/functional-spec.md)、[系统方案](windows-rebuild/platform-plan.md) 与 [验收清单](windows-rebuild/acceptance.md)。规格和源代码冲突时由 macOS/main 修订，Windows 不能单边决定。
