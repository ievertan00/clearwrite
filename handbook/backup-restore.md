# 备份与恢复

## 创建部署备份

在项目目录运行，参数填写受访问控制的绝对路径：

```powershell
node scripts/deploy/backup.mjs --dest "$backupRoot"
```

[备份脚本](../scripts/deploy/backup.mjs) 使用 SQLite Backup API 复制当前数据库，复制配置的现有 Vault 目录，并附上 `.env`、`igt_config.json` 和包含校验和、题数与复习卡数的清单。单独配置在 Vault 外的 Markdown 文件需要另行纳入备份。备份和可选的 `--mirror` 镜像可能含密钥与学习记录，使用相同的访问限制。

目标目录保留最近 14 个快照和最近 8 个按 UTC 周日归类的快照，两组可以重合。镜像目录需要单独维护保留周期。部署快照使用专用目标目录。迁移时生成的数据库副本按对应迁移核验结果单独保留。

## 在隔离目录验证恢复

```powershell
node scripts/deploy/restore.mjs --backup "$snapshotDir" --target "$verificationDir"
```

使用可信备份和新建的隔离目录。[恢复脚本](../scripts/deploy/restore.mjs) 核对文件 SHA-256、SQLite 完整性、题数和复习卡数。切换实际运行目录前，核对恢复出的配置路径、Vault 和单独保存的 Markdown 文件，并确认实例停止。活动数据库、WAL、SHM 和 Runtime 锁由运行时管理。
