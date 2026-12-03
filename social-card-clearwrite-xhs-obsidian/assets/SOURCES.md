# 素材来源

全部素材来自本项目自有文件与作者本机学习记录，无网络抓取、无 AI 生成图。

- shot-refine.png ← clearwrite-illustrated/images/refine.png（2026-12-02 真实界面截图，裁切 x390 y440 1750x1040）
- shot-practice.png ← clearwrite-illustrated/images/practice.png（同上，裁切 x0 y40 1728x680）
- shot-overview.png ← clearwrite-illustrated/images/overview.png（同上，裁切 x0 y300 2538x1360）
- learning-loop.png ← clearwrite-illustrated/images/learning-loop.png（README 闭环图渲染件，原样使用）
- P4 词条节选 ← 作者本机 Obsidian 仓库 `IGT_Data_Warehouse/01_IGT_Vocabulary.md` 的 `hilarious` 词条（Added 2026-04-17），逐行摘录、仅省略部分字段；图内标注「真实文件节选」，未伪造 Obsidian 界面。

裁切脚本：crop.cjs（仅裁切，不缩放、不重绘）。
注意：本环境 @napi-rs/canvas 的 9 参源区域 drawImage 输出空白，crop.cjs 改用 5 参全图绘制＋负偏移实现裁切。

P6 截图内统计数字（285 / 23 / 22 / 7 等）为作者本机真实记录快照（2026-11），仅存在于截图内并标注「作者本机真实记录」；正文与卡片排版不重复这些数字，避免被当成普遍效果承诺。