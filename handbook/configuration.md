# ClearWrite 配置参考

| 配置位置 | 职责 |
| --- | --- |
| [`.env.example`](../.env.example) | 可提交的环境变量模板，包括端口、文件位置及可选服务。 |
| `.env` | 当前机器的文件路径、端口和模型密钥。首次设置从模板复制。Web Model Settings 和 CLI 模型设置也会写回此文件。 |
| [`igt_config.json`](../igt_config.json) | 受版本控制的共享默认值、生产 Prompt 和兼容配置。API 密钥、绝对数据路径等机器设置放在 `.env`。 |

## 读取与覆盖

1. [ConfigLoader](../lib/shared/config-loader.mjs) 以 `igt_config.json` 为基础，把支持的 `.env` 字段映射到配置，并补齐运行时默认值。
2. 数据库和日志优先使用 `IGT_DB_FILE`、`IGT_GRAMMAR_REF_DB_FILE` 和 `IGT_LOG_FILE`。旧版 `IGT_DB_PATH`、`IGT_GRAMMAR_REF_DB_PATH`、`IGT_LOG_PATH` 仍可读取。新增配置使用模板中的名称。词汇和练习 Markdown 使用绝对路径分别配置。
3. 模型凭据优先在 Web Model Settings 管理，CLI 可用 `/model add` 打开设置。`IGT_LLM_PROFILES` 是应用写入的 Base64 JSON，内含密钥。`IGT_WEB_DEFAULT_MODEL` 和 `IGT_CLI_MODELS` 分别保存 Web 默认和 CLI 任务分配，Web 任务选择可存于浏览器。
4. Gemini 旧式接入可在 `.env` 填写逗号分隔的 `GOOGLE_API_KEYS`。底层还兼容进程中的 `GOOGLE_API_KEY` 及旧 JSON 中的 `ApiKeys`。迁移旧 JSON 时，先在 Model Settings 或 `.env` 配好密钥并确认可用，再删除本地 JSON 中的旧字段。已公开的密钥应轮换。

配置变量变化时，同一提交更新模板、加载行为及受影响的说明。CLI 操作示例见 [CLI 参考](../manual/cli-reference.md)，备份的访问要求见 [备份与恢复](backup-restore.md)。
