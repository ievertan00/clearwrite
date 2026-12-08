# ClearWrite 六核心功能贴图方案

> 用途：为官网功能卡、小红书/视频号单图、演示文稿提供一组可执行的贴图规格。  
> 选取依据：README「2. 功能总览」的六个模块，逐一对应 Web 路由与移动端入口。第 6 组「设置与辅助」不单独讲参数，而是讲它如何支撑前 5 组的本地优先与数据归属。  
> 数据原则：示例数据来自本机题库、SQLite 现状和已入库截图中的真实数值；字段沿用当前接口/界面命名。发布前请替换为当期真实记录，并在图内标注「本机记录示例」。

## 0. 先看总表与统一规范

| 组 | 功能名 | Web 入口 | 移动端入口 | 主素材 | 一句话差异点 |
| --- | --- | --- | --- | --- | --- |
| 1 | 写作与表达 | `#grammar` Refine / `#translation` Express | 写作 | `refine-full.png`、`refine-crop.png` | 必要修改和可选润色分开，反馈能追问、能留痕 |
| 2 | 词汇与记忆 | `#word-lookup` / `#word-review` / `#word-library` | 词汇、复习 | `review-card.png`、`saved-words.png` | 先回忆再评分，区分「查过」和「用得出来」 |
| 3 | 句子产出 | `#practice` | 练习 | `sentence-practice.png`、`practice-crop.png` | 三层提示如实记录，借提示写对不算独立掌握 |
| 4 | 问答与笔记 | `#ask` / Saved notes | 提问、收藏笔记 | Ask 对话与 Saved notes 真实截图 | 疑问沉淀成可检索的 Markdown 个人语法书 |
| 5 | 记录与诊断 | `#dashboard` / Handbook / Learning reports / Practice log | 我的 | `overview.png`、Practice log 截图 | 库存、趋势、错误分布与优先项都能下钻到原始记录 |
| 6 | 设置与辅助 | `#settings`、划词查词、语音朗读 | 设置 | `model-settings.png` | 按任务选模型，Markdown 可指向 Obsidian，草稿可不出本机 |

### 0.1 画布与排版基线

- 官网/演示：16:9，1600 × 900；功能卡内截图占 55%–60%，文案占 25%，留白 15%。
- 小红书/社媒：3:4，1080 × 1440；9:16 视频封面用 1080 × 1920。
- 安全边距：1080 宽画布不小于 64 px；9:16 底部再预留 220 px 给平台 UI。
- 标题 1 行不超过 16 个汉字；副标题 1–2 行；每张图只放 **1 个主数字或 1 个核心对照**，避免数字墙。
- 英文例句保持原样，不翻译、不改写；中文解释用界面同款中性叙述语气。

### 0.2 视觉风格（沿用项目设计变量）

| 用途 | 色值 | 来源变量 |
| --- | --- | --- |
| 页面底色 / 卡片 | `#f8f7f3` / `#ffffff` | `--canvas` / `--paper` |
| 主文字 / 次级文字 | `#292524` / `#6b635c` | `--ink` / `--muted` |
| 品牌绿（主按钮、进度、正向差值） | `#15803d` | `--accent` |
| 淡绿提示底 | `#f0fdf4` | `--accent-soft` |
| 蓝色数据（回忆率、趋势） | `#2f6ac9`；淡底 `#eef4ff` | `--data-blue` / `--data-blue-soft` |
| 琥珀（需加强、逾期） | `#a5660d`；淡底 `#fff5e7` | `--data-amber` / `--data-amber-soft` |
| 红色（错误/删除，慎用） | `#a82d2d` | `--error` |
| 分割线 | `#e7e5e4` | `--line` |

- 字体：中文系统无衬线；英文例句用等宽感较弱的无衬线，保持阅读舒适。英文用 `lang="en"` 的排版习惯，不强行中文字体渲染。
- 手绘标注只用 2 种：绿色圆角框（圈出价值点）+ 细箭头（指向字段）；不用爆炸贴、不用拟物徽章。
- 状态色必须成对出现：绿色表示「有记录/已保存/回忆正确」，琥珀表示「需复现/逾期/借助提示」，灰色表示「无证据」。

### 0.3 真实性与合规底线

1. **UI 不生成**：产品界面只用 `promotions/shared/screenshots/` 已有截图或重新录屏，不让模型画假界面。
2. **数据不虚构**：字段、状态、枚举值必须与当前页面一致；本题库题目、练习作答、复习卡状态可直接取自 `igt_data.db`；统计值取自 Overview 真实接口。
3. **证据边界**：禁用「已掌握」「一次见效」「正确率证明能力」。可用表述：「一次作答/一次自评只是单次证据」「值得隔几天换个情境再写一遍」。
4. **隐私打码**：Model settings 图里的 API Key、本机绝对路径、端口必须打码；本地模型配置显示「无需密钥」即可。
5. **差值有来源**：`+4.0 pp`、`+1.0 pts` 只能来自上一时段对比，不能拿截图数字自行推算。

### 0.4 通用五层构图

```text
┌──────────────────────────────┐
│ ① 钩子：一句痛点/一句反差      │  上 12%
├──────────────────────────────┤
│ ② 主画面：真实 UI 截图         │  中 55%
│    └ ③ 标注：2 个绿框 + 1 箭头  │
├──────────────────────────────┤
│ ④ 数据条：1 个主数值 + 字段名   │  下 18%
├──────────────────────────────┤
│ ⑤ 收束：产品名 + 边界说明 + CTA │  下 15%
└──────────────────────────────┘
```

---

## 1. 写作与表达 · Writing（Refine + Express）

### 功能说明

Refine 对单句或整段给出五层反馈：**Evaluate → Correction → More natural → Why → Remember**。必要改动与可选润色分开展示，只有点击 **Save to review log** 才写入学习记录。反馈下方可继续追问，直到规则问透。Express 提供中文→英文、英文→中文两个方向，可写明谈话对象与语气，得到表达及措辞说明。

### 展示目标

- 让观众一眼看出「AI 改完不是终点」：原句、修正、更自然版本、原因、记忆提示五层同屏。
- 突出差异点：必要修改与可选润色分离；保存是显式动作；反馈语言可切换中文/英文。

### 适用场景

- 官网首屏功能卡、产品介绍页第一张功能图。
- 小红书「改完就忘」痛点的实证图（P3/P4）。
- 60s 宣传视频中 11–21s 的 UI 镜头（对应 `promotions/video/launch/script.md` 分镜 3）。

### 贴图内容构成

1. 主画面：`refine-full.png` 或重新录屏的五层反馈区，裁掉页头导航。
2. 标注：绿框圈「Correction」与「More natural」两栏之间的分隔；箭头指向「Save to review log」按钮。
3. 数据条：不放百分比，放「5 层反馈 · 1 次显式保存」。
4. 角标：`Feedback language: 中文` 小胶囊；本地模型时显示 `Local · no API key`。
5. 尾注：`一次纠正 ≠ 持久掌握`。

### 视觉风格

- 卡片白底，标题用 `--ink`；「Correction」用 `--accent` 左竖线，「More natural」用 `--data-blue` 左竖线，避免两栏视觉混淆。
- 「Optional」标签用 `--data-amber-soft`，不写「可选润色」在正文里重复出现。
- 原句里的错处用删除线，修正词用 `--accent-text`，不改字体粗细。

### 文案要点

- 主标题：**改得对，还要知道为什么这样改。**
- 副标题：五层反馈，把必要修改和「换个更自然的说法」分开。
- 按钮标注：点 Save 才入库；仅生成反馈不保存。
- 禁止：不说「AI 帮你彻底掌握语法」。

### 布局建议

- 3:4 竖图：上方 20% 放 input 原句 + 主标题；中部 55% 放五层反馈截图；底部 25% 放 Save 按钮裁图 + 尾注。
- 16:9 横图：左 55% 截图，右 45% 分三行写「五层反馈 / 显式保存 / 就地追问」。
- Express 单独成图时用上下对照：上「中文想法」下「A natural way to say it」，中间放方向切换按钮。

### 示例数据

**组 A｜邮件收尾 · 中文解释 · 已保存（对应 README 3.1 完整示例）**

```yaml
feature: refine
scene: 周五下班前改一封合作邮件
input:
  originalText: "I am looking forward to meet you at next Friday and discuss about the details of our cooperation."
  feedbackLanguage: "zh-CN"
result:
  evaluate: "意思清楚，但有三处必要修改，另有一处可选的语气润色。"
  correction: "I am looking forward to meeting you next Friday and discussing the details of our cooperation."
  refine: "I'm looking forward to seeing you next Friday and talking about possible cooperation."
  diagnoses:
    - error_type: "Verb Form"
      severity: "necessary"
      evidence: "look forward to meet / and discuss"
      suggestion: "meeting / discussing"
    - error_type: "Preposition Usage"
      severity: "necessary"
      evidence: "at next Friday"
      suggestion: "next Friday"
    - error_type: "Collocation"
      severity: "necessary"
      evidence: "discuss about"
      suggestion: "discuss the details"
    - error_type: "Style"
      severity: "optional"
      evidence: "meet you / discuss the details of our cooperation"
      suggestion: "seeing you / talking about possible cooperation"
  remember: "看到 look forward to 就想「to 是介词，后面接 -ing」；next / last / this 加时间名词前不加介词；discuss 后面直接接宾语。"
state:
  didSave: true
  persistence.saved: true
  model: "Local · qwen2.5:14b"
```

图上对照：`3 处必要修改 + 1 处可选润色`；按钮状态显示 `Saved to review log`。

**组 B｜就地追问 · 第三条件句 · 未保存**

```yaml
feature: refine-follow-up
scene: 写完被纠正后追问「为什么从句不能用 would have」
context:
  original: "If I would have known about the meeting, I would have told you."
  correction: "If I had known about the meeting, I would have told you."
  question: "为什么从句不能用 would have？"
  answer_excerpt: "第三条件句的 if 从句用过去完成时 had known，主句才用 would have told；would have 不用于自己的条件从句。"
state:
  didSave: false
  feedbackLanguage: "zh-CN"
  model: "Local · qwen2.5:14b"
```

图上对照：`反馈下方继续追问`；Save 按钮保持未点击状态，用于说明「追问不自动入库」。

**组 C｜Express · 中文 → 英文 · 平级同事**

```yaml
feature: express
scene: 想把周三评审挪到周五下午
direction: "zh2en"
text: "我想问同事能不能把周三的评审挪到周五下午，语气客气一点，我们是平级。"
result:
  translation: "Would it be possible to move Wednesday's review to Friday afternoon? I'd really appreciate it if that works for you."
  notes: "Would it be possible to 比 Can you 更客气；I'd appreciate it if 把决定权留给对方；平级同事不必过度使用 Sorry to bother you。"
state:
  model: "Online · DeepSeek"
  autosave: false
```

图上对照：标题 `说不出 → 说得得体`；角标 `Chinese → English`。

---

## 2. 词汇与记忆 · Vocabulary / Review / Saved words

### 功能说明

Vocabulary 支持英文词组或中文说法双向查词，展示释义、例句、搭配后再决定是否保存。Review 采用「先回忆、再核对」：看中文线索写英文 → 揭示答案 → 按回忆难度选 Again / Hard / Good / Easy → 系统安排下次复习。音标按需揭开；拼写对错与自评分开记录；只有评分才写入排期。Saved words 以 Markdown 为内容源，SQLite 只保存可重建的 SRS 排期。

### 展示目标

- 把「查过词」与「能主动写出来」的差别做成一张可感知的卡片。
- 展示四档自评与下次复习间隔的因果关系，而不是抽象背单词。

### 适用场景

- 学习类账号单图：一张复习卡 + 一个状态分布。
- 官网功能卡：强调数据归用户、可指向 Obsidian。
- 移动端演示：Home 的「X 个单词待复习」→ Review 的单卡流程。

### 贴图内容构成

1. 主画面：`review-card.png` 裁出「中文线索 + 输入框/揭示答案 + 四个评分按钮」。
2. 标注：绿框圈四档评分；箭头指向 `Good · 7d`。
3. 数据条：`Card 5 of 21 · 19%` + `Good → 7d`。
4. 角标：`noun phrase`、`/tʃiːp wɪn/`、`No audio played`。
5. 尾注：一次自评只是单次证据，不代表长期掌握。

### 视觉风格

- 提示区用 `--accent-soft` 淡绿；示例区用 `--data-blue-soft`；用法说明用 `--warning-bg` 淡黄。
- 「Correct!」用 `--accent-text`；「Not quite」用 `--data-amber-ink`，不用大红。
- 音标默认不露出；若展示，必须是点击 `Show the IPA` 后的状态。

### 文案要点

- 主标题：**先自己想起来，再看答案。**
- 副标题：Again / Hard / Good / Easy，四档自评决定下次见面时间。
- 数据说明：复习排期存本机 SQLite，词条本体是 Markdown。
- 禁止：不说「打卡 N 天 = 词汇量 N」。

### 布局建议

- 3:4 竖图：上 15% 中文线索；中 50% 答案与例句；下 35% 四档评分横排。四个按钮等宽，间隔下间距显示 `Later / 4d / 7d / 9d`。
- 数据总览另出一张：Saved words 大数字 + 状态分布横条，最多保留 3 个状态（Learning / Well retained / Needs reinforcement）。

### 示例数据

**组 A｜复习卡 · cheap win · 已揭示并评 Good（对应 `review-card.png`）**

```yaml
feature: review
scene: 通勤路上复习一张词组卡
card:
  index: 5
  total: 21
  progress_percent: 19
  word: "cheap win"
  pos: "noun phrase"
  phonetic: "/tʃiːp wɪn/"
  zh: "轻易的胜利；轻而易举的获胜"
  meaning: "A victory achieved with very little effort, risk, or competition."
  example: "The championship was a cheap win for the defending champions."
  collocations: "an easy win; a cheap win; score a cheap win; avoid a cheap win"
  synonyms: "easy win, effortless victory, cakewalk, breeze"
  note: "Often used pejoratively to imply that the victory lacked substance or true challenge."
answer:
  learnerAnswer: "cheap win"
  correct: true
  feedbackLabel: "Correct!"
  audioPlayed: false
rating:
  selected: "good"
  intervalDays: 7
  savedMessage: "Good saved. Next review in 7 days."
state:
  learningStatus: "retained"
  srs.total_reviews: 4
  srs.interval_days: 7
```

图上对照：`Card 5/21` → `Good · 7d`；箭头指向 `No audio played`，说明回忆率只统计无音频提示。

**组 B｜Saved words 总览 · 本机历史截图数值（2026-11-26）**

```yaml
feature: saved-words-overview
scene: 月末回看词库
inventory:
  saved_words: 285
  in_window: 9
  last_saved: "2026-11-26"
distribution:
  new: 8
  learning: 216
  "needs-reinforcement": 6
  retained: 3
  "well-retained": 52
  "insufficient-history": 0
retention:
  total: 285
  retained_plus_well_retained: 55
source: "promotions/shared/screenshots/overview.png"
```

图上对照：只放大 `216 Learning` 和 `52 Well retained` 两个数字；文案写「状态来自真实复习证据，不是保存次数」。

**组 C｜当前到期队列 · 本机 SQLite 快照（2026-12-07）**

```yaml
feature: review-queue
scene: 早上打开 Review，看今天要处理多少
today: "2026-12-07"
srs_cards_total: 286
due_le_today: 203
due_today: 9
next_card:
  word: "stack"
  pos: "verb"
  zh: "堆叠；堆放"
  due_date: "2026-12-08"
  interval_days: 5
  total_reviews: 4
  correct_streak: 3
```

图上对照：主数字 `9 张今天到期`，副行 `另有 194 张已逾期`；不写「必须今天清空」。

---

## 3. 句子产出 · Practice

### 功能说明

从本机题库按 3 / 5 / 10 题、easy / standard / challenge、场景与语法焦点选题；先自己写英文，卡住再逐层展开 Simple hint → Intermediate hint → Complete pattern，最后一层只给句型。提交后看评分、改写、参考答案、优点与待改进；提示使用次数与题目焦点一起写入练习日志。

### 展示目标

- 展示「先写 → 再看提示 → 对照反馈」的时间顺序，而不是只展示一个分数。
- 用真实提示层数差异说明：借助提示答对不会被当作独立掌握。

### 适用场景

- 小红书 P5、宣传视频第 5 镜（21–39s）。
- 官网「主动产出」功能卡。
- 演示时从 Handbook 的错误类型跳到针对性练习。

### 贴图内容构成

1. 主画面：`sentence-practice.png` 的评价区；若做过程图，则用 3 帧拼图：题目 / 提示 / 评价。
2. 标注：绿框圈 `Hints used 0/3`；箭头指向 `Reference answer`。
3. 数据条：`Score 85/100 · Hints used 0/3` 或 `75/100 · Hints used 3/3`。
4. 角标：`Context: social · Difficulty: standard · Style: casual`。
5. 尾注：参考答案只是其中一种说法，意思到位即可。

### 视觉风格

- 分数用 `--data-blue` 大号数字；`Reference answer` 区用 `--accent-soft`。
- `Strengths` 用绿色圆点，`Improvements` 用琥珀圆点，不做「对错」二分。
- 展开提示用阶梯式缩进，三层提示的字号逐层缩小，强调「最后只给句型」。

### 文案要点

- 主标题：**先自己写，再逐层给提示。**
- 副标题：用了几层提示，会被如实记下来。
- 反差点：同样是 75 分，0 层提示和 3 层提示不是一回事。
- 禁止：不说「得分 = 已掌握」。

### 布局建议

- 3:4 竖图：上 18% 中文 prompt；中 45% 提示阶梯；下 37% 评价卡。
- 16:9 并排对照：左 `Hints used 0/3 · Score 85`，右 `Hints used 3/3 · Score 75`，底部一行「提示层数是证据的一部分」。

### 示例数据

**组 A｜社交场景 · 独立作答 · 85 分（对应 `sentence-practice.png`）**

```yaml
feature: practice-evaluation
scene: 顺路帮忙寄信
session:
  context: "social"
  difficulty: "standard"
  style: "casual"
  hints_used: 0
  prompt_zh: "你能不能顺路帮我把这封信投进邮筒？就在你下车的那个站台旁边。"
answer:
  learner_answer: "Can you help me deliver this mail to the mail box when you drop by? The mail box is next to the platform where you get off."
  corrected_answer: "Could you help me drop this letter in the postbox on your way? It's right by the platform where you get off."
  reference_answer: "Could you drop this letter in the postbox on your way? It's right by the platform where you get off."
evaluation:
  score: 85
  verdict: "good"
  feedback_zh: "你的回答意思准确，但存在用词不当和搭配问题。'deliver this mail' 常用于正式投递或快递服务；此处请求顺路帮忙应用 'drop this letter'。'postbox' 在英式语境更自然。"
  strengths_zh:
    - "正确使用 'where you get off' 作为限定性定语从句来描述站台位置。"
    - "整体语气亲和，符合 casual/social 的语境要求。"
  improvements_zh:
    - "'deliver this mail' → 'drop this letter' 以匹配口语请求场景。"
    - "'mail box' → 'postbox'（英式/国际通用）或 'mailbox'（美式）。"
    - "'when you drop by' → 'on your way' 更贴合「顺路」的含义。"
```

**组 B｜职场场景 · 独立作答 · 78 分**

```yaml
feature: practice-evaluation
scene: 会议室空调故障，汇报改线上
session:
  context: "work"
  difficulty: "standard"
  style: "neutral"
  hints_used: 0
  prompt: "会议室空调坏了，行政说下午才能来人修，上午的汇报改到线上吧。"
  target_error_type: "Is broken (stative); Can't...until; Let's move... online"
answer:
  learner_answer: "The office room's air conditioner was broken. The staff said to have it fixed in the afternoon so we might do the presentation online."
  corrected_answer: "The air conditioning in the meeting room is broken. Facilities says they can't send anyone until this afternoon, so let's move the morning presentation online."
  reference_answer: "The air conditioning in the meeting room is broken. Facilities says they can't send anyone until this afternoon, so let's move the morning presentation online."
evaluation:
  score: 78
  verdict: "good"
  strengths_zh:
    - "整体传达了空调坏了、维修延迟、会议改线上的核心信息。"
    - "使用了 'online' 和 'presentation' 等职场常用词汇。"
  improvements_zh:
    - "'office room' → 'meeting room'。"
    - "'was broken' → 'is broken'，设备故障是当前状态。"
    - "'The staff said to have it fixed' → 'Facilities says they can't send anyone until this afternoon'。"
    - "'we might do' → 'let's move... online'，使建议语气更自然。"
source: "igt_data.db / practice_attempts id=775"
```

**组 C｜职场制度句 · 3 层提示 · 75 分（用于「提示如实记录」对照）**

```yaml
feature: practice-evaluation
scene: 入职前安全培训规定
session:
  context: "work"
  difficulty: "challenge"
  style: "formal"
  hints_used: 3
  target_pattern: "Require that + subject + base verb (subjunctive); Before + gerund"
  prompt: "公司要求所有新员工在入职前必须完成安全培训。"
hints:
  simple: "注意 require that 后面的从句动词形式。"
  intermediate: "正式制度常用 require that + 主语 + 动词原形；before 后接动名词。"
  complete: "The company requires that + [人] + [动词原形] + [培训] before + [动名词]."
answer:
  learner_answer: "The company requires that all new employees finish safety trainning before employing."
  corrected_answer: "The company requires that all new employees finish safety training before starting."
  reference_answer: "The company requires that all new employees complete safety training before starting."
evaluation:
  score: 75
  verdict: "good"
  feedback_zh: "虚拟语气结构正确，但 'trainning' 拼写错误，'before employing' 不符合「入职前」的习惯表达。"
  strengths_zh:
    - "准确掌握了 'require that' 后接动词原形的虚拟语气用法。"
    - "句子结构清晰，符合正式职场语境。"
  improvements_zh:
    - "'training' 只有一个 'n'。"
    - "'before starting' / 'before joining' 比 'before employing' 更自然。"
source: "igt_data.db / practice_attempts id=210"
```

图上对照：`3/3 hints used` 与 `75/100` 同屏；文案「用提示写对，记录里会写清楚」。

---

## 4. 问答与笔记 · Ask / Saved notes

### 功能说明

Ask 用来把一个用法问题问透：先问差异，再要求举例，或贴自己的句子继续讨论。Answer language 与 Note language 分别设置，例如用中文弄懂、用英文归档。值得留下的内容可保存为单条回答或整段对话摘要，笔记带标题、分类与标签，支持关键词搜索、分类与主题筛选，还能以旧笔记为上下文开启新讨论且原笔记不变。

### 展示目标

- 把「一次性聊天」和「可检索的个人语法书」的差别可视化。
- 展示中英分离：理解语言与归档语言各选各的。

### 适用场景

- 官网「问答与笔记」功能卡。
- 小红书「AI 解释听懂了，下次还是不会用」的后续图。
- 演示 Save → Saved notes → Continue discussion 的闭环。

### 贴图内容构成

1. 主画面：Ask 对话区 + 右侧 `Save` 下拉（Save this answer / Summarize & save conversation）。
2. 第二屏：Saved notes 卡片网格，显示分类、标签、标题、更新时间。
3. 标注：绿框圈 `Note language`；箭头从对话指向笔记卡片。
4. 数据条：`2 轮对话 · 1 篇笔记 · 3 个标签`。
5. 尾注：原笔记保持不变，新讨论以它作为上下文。

### 视觉风格

- 对话气泡白底细边；保存后的笔记卡片用 `--paper` + 左侧绿色竖线。
- 分类标签用灰色小胶囊；主题标签用 `--data-blue-soft`。
- 「Saved to notes」状态用 `--accent-text` + 书签图标，不弹出大字提示。

### 文案要点

- 主标题：**问完能存，存了能翻。**
- 副标题：中文弄懂，英文归档；分类和标签让旧答案找得到。
- 状态说明：保存未确认时可安全重试，不会重复生成新笔记。
- 禁止：不说「AI 笔记自动变成你的能力」。

### 布局建议

- 3:4 竖图：上 55% Ask 对话；下 45% Saved notes 卡片，卡片上叠加分类与标签。
- 若做三帧故事：① 提问 ② 保存 ③ 以旧笔记继续讨论；第三帧必须显示 `Your note stays unchanged`。

### 示例数据

**组 A｜词组差异 · 保存单条回答 · 英文归档**

```yaml
feature: ask
scene: 写跟进邮件时卡在 follow up 的搭配
turns:
  - question: "follow up on the proposal 和 follow up with Alex 有什么区别？"
    answerLanguage: "zh-CN"
    answer: "follow up on + 事情：继续推进、跟进某件事；follow up with + 人：再次联系某人。两者不能互换宾语类型。"
    related:
      - "Can you follow up on this before Friday?"
      - "I'll follow up with the client tomorrow morning."
save:
  action: "Save this answer"
  noteLanguage: "en"
  title: "Follow up on vs follow up with"
  category: "Vocabulary"
  tags: ["phrasal-verbs", "collocation", "follow-up"]
  status: "saved"
  message: "Saved as “Follow up on vs follow up with” · Vocabulary · #phrasal-verbs #collocation #follow-up"
  modifiedAt: "2026-12-05T20:14:00+08:00"
```

**组 B｜时间介词 · 保存整段对话 · 中文归档**

```yaml
feature: ask
scene: 同事说 "by Friday"，拿不准是不是周五当天
turns:
  - question: "by Friday 和 until Friday 有什么区别？"
    answerLanguage: "zh-CN"
    answer: "by Friday 表示不晚于周五，动作在周五之前完成；until Friday 表示持续到周五为止。"
  - question: "那 'Please send it by Friday' 是周五当天也能发吗？"
    answerLanguage: "zh-CN"
    answer: "可以，但最晚是周五；如果想强调「整个星期都在等」，才用 until Friday。"
save:
  action: "Summarize & save conversation"
  turns_count: 2
  noteLanguage: "zh-CN"
  title: "by Friday 与 until Friday"
  category: "Grammar"
  tags: ["prepositions", "deadline"]
  status: "saved"
  modifiedAt: "2026-12-06T09:32:00+08:00"
```

图上对照：`Answer language: 中文` + `Note language: 中文讲解` 两个选择器同时可见。

---

## 5. 学习记录与诊断 · My learning

### 功能说明

Overview 汇总已保存材料库存、与上一时段对比的表现快照、趋势、错误分布、优先项与练习日志；Handbook 按时间、关键词、错误类型筛选已保存的 Refine 检查；Learning reports 由 Coach 基于真实保存的记录生成报告；Practice log 展示每条作答的提示用量、答案、参考与反馈。所有统计都能下钻到原始记录，且明确「一次证据不等于掌握」。

### 展示目标

- 用一张图回答「这段时间做了什么、哪里反复出问题、下一步练什么」。
- 突出可下钻：每个数字点开都有原始记录，而不是黑箱分数。

### 适用场景

- 官网数据能力卡、README 配图风格延伸。
- 小红书 P6「记录 vs 掌握」的实证图。
- 宣传视频第 6 镜（39–47s）Handbook → Coach。

### 贴图内容构成

1. 主画面：`overview.png` 裁「Saved material + Performance snapshot + Error distribution + Top priorities」四块，不整页塞满。
2. 标注：绿框圈 `13/15 checks with saved diagnoses`；箭头指向 `Open practice log`。
3. 数据条：四个快照指标最多放两个：`63.8% 无音频回忆 · +4.0pp`、`77.7 翻译均分 · +1.0pts`。
4. 第二屏：Handbook 按 `Article Usage` 筛选后的记录列表，或 Coach 报告片段。
5. 尾注：数值只代表已保存记录；一次答对不证明持久掌握。

### 视觉风格

- 指标区沿用 `--data-blue` 主数值、绿色正向 delta、琥珀负向 delta；不要用红绿涨跌的股市语义。
- 错误分布条按类别使用项目已有数据色（蓝/绿/琥珀/青/紫），同一张图不超过 4 种数据色。
- 面板标题 14–16 px，主数字 32–40 px，delta 用 12–13 px，避免抢主视觉。

### 文案要点

- 主标题：**把「我总错冠词」变成能核对的记录。**
- 副标题：库存 → 趋势 → 错误分布 → 优先项 → 原始记录。
- 边界句必须出现：No diagnosed mistakes 只表示本次没有诊断出错误；有记录不等于已掌握。
- 禁止：不说「系统判断你已经掌握 X」。

### 布局建议

- 3:4 竖图：上 12% Saved material 四宫格；中 38% 两个主指标；下 35% 错误分布 + 优先项；底 15% 边界说明 + `Open full report`。
- 16:9 横图：左 40% Overview 指标；右 60% Handbook 筛选列表，箭头连接 `Top priorities → Related sentence practice`。
- Practice log 单独成图时保留原日志字段顺序：Context / Difficulty / Style / Hints used / Prompt / Your answer / Corrected answer / Reference answer / Score / Feedback。

### 示例数据

**组 A｜Overview 快照 · 30 天 · 对应 `overview.png`**

```yaml
feature: overview
scene: 月末回看学习记录
window:
  days: 30
  start: "2026-10-20"
  end: "2026-11-26"
  compared_with_previous_days: 30
inventoryDetail:
  words: { total: 285, inWindow: 9, latest: "2026-11-26" }
  grammar: { total: 23, inWindow: 5, latest: "2026-11-17" }
  notes: { total: 22, inWindow: 2, latest: "2026-11-23" }
  reports: { total: 7, inWindow: 1, latest: "2026-11-17" }
metrics:
  recall: { value: 63.8, correct: 338, n: 530, delta_pp: 4.0, note: "No recorded audio hint" }
  translation: { value: 77.7, n: 23, delta_pts: 1.0 }
  diagnosed: { count: 13, n: 15, delta_records: 6 }
  retention: { total: 285, retained: 3, well_retained: 52 }
categories:
  - { category: "Style", count: 8 }
  - { category: "Grammar", count: 6 }
  - { category: "Vocabulary", count: 3 }
  - { category: "Mechanics", count: 2 }
  - { category: "Clarity", count: 0 }
priorities:
  - { type: "Phrasing", count: 4, distinct: 4, category: "Style" }
  - { type: "Article Usage", count: 3, distinct: 2, category: "Grammar" }
  - { type: "Verb Tense", count: 2, distinct: 2, category: "Grammar" }
source: "promotions/shared/screenshots/overview.png"
```

图上对照：主推 `Article Usage · 3 条记录 · 2 种输入`；按钮 `Review Article Usage corrections`。趋势折线保留原截图，不从图片反推点值。

**组 B｜Practice log 单条记录 · 对应 `sentence-practice.png`**

```yaml
feature: practice-log
scene: 回看一条社交场景的中译英作答
title: "Sentence translation · 2026-11-26T18:42:00+08:00"
fields:
  Mode: "Sentence translation"
  Context: "social"
  Difficulty: "standard"
  Style: "casual"
  "Hints used": "0/3"
  Prompt: "你能不能顺路帮我把这封信投进邮筒？就在你下车的那个站台旁边。"
  "Your answer": "Can you help me deliver this mail to the mail box when you drop by? The mail box is next to the platform where you get off."
  "Correct answer": "Could you help me drop this letter in the postbox on your way? It's right by the platform where you get off."
  "Reference answer": "Could you drop this letter in the postbox on your way? It's right by the platform where you get off."
  Score: "85"
  Feedback: "意思准确，但 deliver this mail / mail box / when you drop by 有几处用词与搭配问题。"
  Strengths: "正确使用 where you get off 作为限定性定语从句；语气符合 casual/social。"
  Improvements: "drop this letter；postbox/mailbox；on your way。"
```

图上对照：顶部 `Hints used 0/3` 与右上角 `Score 85/100` 同屏；下方「你的答案 / 修正 / 参考」三栏对照。

**组 C｜Coach 报告 · 90 天 · 中文**

```yaml
feature: coach-report
scene: 季末生成一次基于已保存记录的报告
request:
  days: 90
  language: "zh-CN"
  model_role: "pro"
report:
  generatedAt: "2026-11-27T09:20:00+08:00"
  totalChecks: 23
  sourceStatus: { grammar: "available", practice: "available" }
  patterns:
    - { errorType: "Phrasing", count: 4, priorityArea: "Style" }
    - { errorType: "Article Usage", count: 3, priorityArea: "Grammar" }
  markdown_excerpt: "反复出现的问题：Phrasing（4 条保存记录）与 Article Usage（3 条保存记录）。建议先核对原句是否保留原意，再隔几天换情境独立写一遍。"
  savedId: "coach-20261127-zh-90d"
```

图上对照：报告顶部 `23 条记录 · 基于已保存的 Refine 与 Practice`；角落按钮 `Download Markdown`。

---

## 6. 设置与辅助 · Settings & affordances

### 功能说明

Model settings 可保存多套命名配置，每套由用户自填服务、接口地址、密钥与模型 ID；可设为 Web 默认，也可按任务分配给 writing / translation / word / practice / text / ask / chat / coach。Markdown files 页指定词汇、修改记录、笔记、练习日志与报告保存位置，可直接指向 Obsidian 仓库。划词查词与可选语音朗读降低操作成本；应用不录音、不评估发音。

### 展示目标

- 把「本地优先」讲成可验证的动作：按任务选模型、本地模型无需密钥、记录文件指向自己的仓库。
- 不堆参数，用一张图说明「高频简单任务走本地、深度诊断走高级模型」的成本/效果分工。

### 适用场景

- 官网隐私与开源区块配套图。
- 宣传视频第 7 镜（47–54s）本地模型设置一瞥。
- 技术社区/开源项目介绍图。

### 贴图内容构成

1. 主画面：`model-settings.png` 裁 Saved models + Add a new model，API Key 输入框打码或隐藏。
2. 第二屏：Markdown files 标签页，显示 `IGT_VOCABULARY_FILE` / `IGT_REVIEW_FILE` / `IGT_ASK_PATH` / `IGT_PRACTICE_FILE` / `IGT_COACH_REPORTS_PATH` 的用途说明，路径值打码。
3. 标注：绿框圈 `Ollama · No API key required`；箭头指向 `Test & add model`。
4. 数据条：`9 个任务可独立分配模型`。
5. 尾注：不要求账号；使用在线模型时只发送完成该次请求所需的文本。

### 视觉风格

- 设置页保持产品原生灰白卡片；键盘/密码字段统一加马赛克条，不用假密钥。
- 本地模型卡片用 `--accent-soft` 底 + 小房子图标；在线模型用中性白底 + 地球图标。
- 「Default」标签用 `--accent` 文字，不用大面积填充。

### 文案要点

- 主标题：**草稿出不出的边界，由你定。**
- 副标题：Refine 走本地模型不花 token；Ask / Coach 可指向更强的模型。
- 数据说明：Markdown 存在自己的电脑上，可指向 Obsidian；数据库只放排期与统计。
- 禁止：不说「绝对不上传」——在线模型仍会发送本次请求所需文本。

### 布局建议

- 3:4 竖图：上 50% 模型卡（本地/在线各一张）；中 30% 任务分配列表；下 20% 路径打码条 + 尾注。
- 16:9 横图：左 45% 模型卡；右 55% 两列任务分配，用连线表示 `grammar/translation/word/practice → Local`，`ask/coach → Pro`。

### 示例数据

**组 A｜本地模型 · 已设为默认**

```yaml
feature: model-settings
scene: 在电脑上接 Ollama，处理日常写作草稿
profile:
  name: "Everyday writing"
  provider: "ollama"
  model: "qwen2.5:14b"
  baseUrl: "http://localhost:11434"
  apiKey: "[hidden — no API key required]"
  isDefault: true
secondaryProfile:
  name: "Deep reasoning"
  provider: "custom"
  model: "deepseek-chat"
  baseUrl: "https://api.deepseek.com/v1"
  apiKey: "[hidden]"
taskAssignments:
  default: "Everyday writing"
  grammar: "Everyday writing"
  translation: "Everyday writing"
  word: "Everyday writing"
  practice: "Everyday writing"
  text: "Everyday writing"
  ask: "Deep reasoning"
  chat: "Deep reasoning"
  coach: "Deep reasoning"
state:
  connectionTest: "passed"
  status: "Saved and applied"
```

图上对照：`Local · no API key` 与 `9 tasks assignable` 两个角标。

**组 B｜Markdown 文件位置 · 路径打码**

```yaml
feature: markdown-files
scene: 把学习记录指向自己的 Obsidian 仓库
settings:
  IGT_VAULT_PATH: "[user path masked]/Obsidian/English"
  IGT_REVIEW_FILE: "01_Grammar_Review.md"
  IGT_VOCABULARY_FILE: "02_Vocabulary.md"
  IGT_PRACTICE_FILE: "02_Practice_Log.md"
  IGT_ASK_PATH: "03_Ask_Notes/"
  IGT_REPORT_PATH: "04_Reports/"
  IGT_COACH_REPORTS_PATH: "04_Reports/Coach/"
  IGT_DB_FILE: "igt_data.db"
state:
  storageRule: "Markdown 是内容源；SQLite 只保存可重建的 SRS 排期与统计"
```

图上对照：路径全部打码，只保留文件名和目录用途；文案「即使停更，文件仍能用文本编辑器打开」。

**组 C｜划词查词 · 就地轻量入口**

```yaml
feature: selection-lookup
scene: 在 Refine 反馈里选中英文短语就地查词
selection: "follow up on"
mode: "compact lookup"
result:
  word: "follow up on"
  zh: "跟进；继续处理"
  meaning: "To continue dealing with or investigating something."
  example: "I'll follow up on the proposal next week."
state:
  savedToVocabulary: false
  note: "仅查阅不改变复习排期；点 Save to vocabulary 才入库"
```

图上对照：小浮层压在 Refine 反馈上方，底部一行「查词不等于背词」。

---

## 附：交付前自检清单

1. 六组是否各覆盖「功能说明 / 展示目标 / 适用场景 / 贴图内容构成 / 视觉风格 / 文案要点 / 布局建议 / 1–3 组示例数据」？
2. 示例数据字段是否与当前 UI 一致（`diagnoses`、`hints_used`、`learningStatus`、`inventoryDetail`、`taskAssignments` 等）？
3. 所有数字是否有来源：截图、SQLite、或明确标注的本机快照日期？
4. 是否仍有「已掌握 / 一次见效 / 保证记住」类表述？有则删除。
5. API Key、绝对路径、端口是否已打码？
6. 产品界面是否全部来自真实截图或录屏，而不是生成图？
7. 文件命名建议：`promotions/feature-stickers/<group>/01-cover.html`、`copy.md`、`assets/sources.md`；按 `promotions/README.md` 约定注册入口。
