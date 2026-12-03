# ClearWrite 维护者手册

| 要找什么 | 维护位置 | 随什么变更更新 |
| --- | --- | --- |
| 安装、产品用途和使用入口 | [README](../README.md) 和 [英文 README](../README.en.md) | 支持环境、启动命令、功能入口 |
| 用户操作 | [用户手册](../manual/user-manual.md) 和各端指南 | 页面、命令、操作流程 |
| 运行时边界 | [架构概览](architecture.md) | 进程、接口、数据权威变更 |
| 配置与恢复 | [配置参考](configuration.md)、[备份与恢复](backup-restore.md) | 变量、优先级、备份范围和恢复行为 |
| Android 安装与连接 | [Android 指南](../apps/android/README.zh.md) | SDK、APK、ADB、Runtime 连接 |
| 界面与品牌 | [跨端设计规范](../DESIGN-SYSTEM.md)、[桌面细则](../DESIGN.md)、[品牌导出脚本](../scripts/brand/render.mjs) | 设计 Token、组件、品牌母版 |
| Agent 约束 | [AGENTS.md](../AGENTS.md) | 团队协作、数据边界、验证入口 |
| 推广制作 | [推广资料](../promotions/README.md) | 渠道源稿、素材来源、导出入口 |

## 文件维护

- 修改行为时，在同一 PR 更新表中的对应文档和相对链接。发布者同步检查中英文入口。模块专属契约随实现维护，例如 [Practice 数据契约](../lib/features/practice/SCHEMA.md)。
- 普通新文件使用 `kebab-case`。约定的入口文件使用 `README.md`、`AGENTS.md` 等常见名称。新建对照翻译用 `.zh.md`、`.en.md` 后缀，配图用 `-zh`、`-en`。活动文档使用稳定路径，具体版本用 Git 历史和发布记录追踪。
- Agent 共享规则写进 `AGENTS.md`。个人工具权限、记忆和设置留在对应本地目录。Qoder 和 Graphify 索引是可重建的查询材料，刷新时记录来源提交和时间，使用前核对当前源文件。
- `docs/` 存放私有本地文档，读取须有明确授权。本地索引见 `docs/README.md`，按产品与协作资料、方案、验证证据、宣传发布包和历史归档查找。日期使用 `YYYY-MM-DD`。含用户学习数据的评测快照留在本地。版本库中的评测用例使用合成数据，提示词候选和评测说明随 [评测工具](../scripts/prompt-ab/blind/README.md) 维护。
- 每月检查 `artifacts/`、`.tmp/`、`prompt-ab-runs/` 和推广的 `output/`。可重建的临时导出默认保留 30 天，仍被排错、发布或复盘引用的记录随对应工作保留。数据库、运行时锁和恢复快照按备份流程单独管理。
