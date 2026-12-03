# Local Runtime 与三端客户端

Web、独立移动 Web 和 CLI 通过本机 HTTP 调用 Local Runtime。Android APK 是 WebView 开发伴随端，通过 ADB 加载移动端构建。三端共享 Runtime 管理的数据与模型配置，客户端分别维护各自的界面和交互状态。

| 边界 | 维护入口 |
| --- | --- |
| CLI / Local Runtime | [CLI 入口](../igt.mjs)、[Runtime 入口](../apps/local/server.mjs)、[目录与依赖约束](../AGENTS.md#module-dependency-direction) |
| Desktop / Mobile | [Web 客户端](../apps/web/src/App.tsx)、[移动客户端](../apps/mobile/src/App.tsx)、[Android 连接指南](../apps/android/README.zh.md) |
| Practice 题库 | 配置指向的 SQLite 是权威来源。[Practice 数据契约](../lib/features/practice/SCHEMA.md) 说明版本化导出与验证流程。 |
| 词汇与学习历史 | 词汇 Markdown 是词条内容来源。SQLite 保存复习调度状态。配置的 Markdown 学习文件与数据库都需要纳入恢复计划。[备份与恢复](backup-restore.md) |

`npm run client:build` 依次构建桌面与移动端，移动端产物位于 `apps/web/dist/mobile/`。单独执行 `web:build` 会清空 `apps/web/dist/`，因此供 Android 使用的完整构建应走 `client:build`。
