# 常见学习任务与工作流

<cite>
**本文引用的文件**
- [README.md](../README.md)
- [Practice.tsx](../apps/web/src/pages/Practice.tsx)
- [Ask.tsx](../apps/web/src/pages/Ask.tsx)
- [MyLearning.tsx](../apps/web/src/pages/MyLearning.tsx)
- [practice.mjs](../lib/application/practice.mjs)
- [coach-report.mjs](../lib/application/coach-report.mjs)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细工作流分析](#详细工作流分析)
6. [依赖与数据边界](#依赖与数据边界)
7. [性能与可靠性考虑](#性能与可靠性考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 引言
本文件围绕五个真实学习场景，整理 ClearWrite 的端到端工作流。每个流程都明确列出：可执行步骤、推荐输入类型、成功判断标准、可能中断点及解决办法。同时特别强调两类材料：  
- 实际学习记录：你自己写的答案、提交的原文、评分、复习进度和保存的结构化笔记。  
- LLM 建议：系统评估结果、润色改写、参考翻译、Coach 诊断和“Tips”。  
不要把“提示已使用”解释为自动能力判定，也不要把手写推导当成系统事实；最终的学习决策应由你结合证据做出。

[无“章节来源”，因为本节不直接分析代码]

## 项目结构
ClearWrite 由 Web 界面、Android 原生界面、本地服务器、领域与应用层逻辑、SQLite 存储和 Markdown 学习库组成。用户最常用的是 Web 端：**Writing / Vocabulary / Practice / Ask / My learning**。其中：

| 区域 | 前端入口 | 后端路径或模块 | 主要职责 |
|---|---|---|---|
| 写作与表达 | Writing / Express | Grammar / Text routes | 段落润色、双向表达、错误诊断 |
| 词汇记忆 | Vocabulary / WordReview | vocabulary-library.mjs、srs-cards.mjs | 查询、收藏、间隔重复 |
| 造句练习 | Practice | practice.mjs、question-bank.mjs、evaluation | 情境选题、逐步提示、评分日志 |
| 用法讨论 | Ask / Saved notes | ask-notes.mjs、vault.mjs | 对话、结构化笔记检索 |
| 周期总结 | My learning Overview / Handbook / Learning reports | handbook-m.js、coach-report.mjs、learning-growth.mjs | 统计、报告导出、下次重点定位 |

```mermaid
graph TB
    User["学习者"] --> Web["Web 前端"]
    Web --> Server["本地服务器路由"]
    Server --> App["应用层服务"]
    App --> DB["SQLite"]
    App --> FS["Markdown 学习库<br/>Obsidian vault（可选）"]
    App --> LLM["本地或远程语言模型"]
```

[无“图表来源”，因为该图为概念性系统图，不对应单个源文件]

**章节来源**
- [README.md:17-87](../README.md#L17-L87)

## 核心组件
### 句子练习（Practice）
- 支持选择题目数量、难度和目标上下文（家、餐饮、购物、社交、健康、工作、通勤、旅行、服务）。
- 提供三层渐进提示：简单提示 → 中级提示 → 完整句型框架。
- 提交后显示参考翻译与反馈；记录是否使用了提示、题目编号、难度等元信息。
- 练习日志以追加方式写入本地的 Practice Markdown 文件。

**章节来源**
- [Practice.tsx:1-100](../apps/web/src/pages/Practice.tsx#L1-L100)
- [Practice.tsx:100-200](../apps/web/src/pages/Practice.tsx#L100-L200)
- [practice.mjs:1-57](../lib/application/practice.mjs#L1-L57)

### 用法讨论（Ask）
- 可进行多轮问答，并独立控制回答语言和笔记语言。
- 单条回答或整场讨论均可保存为带标题、分类、标签的 Markdown 笔记。
- Saved notes 页面支持关键词搜索、按分类与主题过滤，并可从现有笔记作为上下文发起新讨论。
- 笔记增删改查通过 API 调用，列表加载失败时会显示错误状态。

**章节来源**
- [Ask.tsx:1-120](../apps/web/src/pages/Ask.tsx#L1-L120)
- [Ask.tsx:120-220](../apps/web/src/pages/Ask.tsx#L120-L220)

### 学习中心（My learning）
Navigation 把五大区域组合为一处入口：Overview、Saved words、Saved notes、Handbook、Learning reports。

**章节来源**
- [MyLearning.tsx:1-61](../apps/web/src/pages/MyLearning.tsx#L1-L61)

## 架构总览
下面展示一个典型的写作练习闭环：从网页提交，到服务器路由，再到领域服务、数据库、LLM，最后落盘 Markdown。

```mermaid
sequenceDiagram
    participant U as "学习者"
    participant W as "网页界面"
    participant R as "API 路由"
    participant A as "应用层"
    participant S as "数据库"
    participant M as "语言模型"
    participant F as "文件系统"

    U->>W: "输入段落并点击润色"
    W->>R: "发送文本检查请求"
    R->>A: "调用写作诊断服务"
    A->>S: "读取上下文/用户记录"
    A->>M: "生成评估、修正、自然表达与诊断"
    M-->>A: "返回 LLM 建议"
    A-->>W: "返回结构化反馈"
    U->>W: "点击保存到复习日志"
    W->>R: "触发持久化"
    R->>A: "写入 Handbook 或 Practice 日志"
    A->>F: "追加 Markdown 学习记录"
```

**图表来源**
- [Practice.tsx:100-200](../apps/web/src/pages/Practice.tsx#L100-L200)
- [Ask.tsx:100-180](../apps/web/src/pages/Ask.tsx#L100-L180)
- [practice.mjs:20-57](../lib/application/practice.mjs#L20-L57)

**章节来源**
- [README.md:17-87](../README.md#L17-L87)

## 详细工作流分析

### 工作流一：邮件与作文润色
#### 目标
把一段真实邮件或作文写成“理解过编辑原因”的表达，而不仅是获得一份改写结果。

#### 推荐输入
- 你的真实草稿，例如会议邀请、延期说明、客户回复确认。
- 希望保留的语气线索：正式、礼貌、简洁、内部沟通等。
- 若不确定问题所在，先提交整段；需要针对性时再聚焦一句。

#### 可执行步骤
1. 打开 **Writing**，粘贴段落并进入 Refine。
2. 阅读 Evaluate：先看整体评估和必要修改数。
3. 阅读 Correction：确认必要的字面修改没有改变原意。
4. 阅读 More natural：把它当作可选更地道版本，而不是唯一正确答案。
5. 阅读 Why：把错误归入系统分类，理解语法规则或搭配关系。
6. 阅读 Tips：把它当作提醒句，方便下次遇到同类结构时自查。
7. 如果需要，继续追问同一错误的深层原因，直到能用自己的话解释。
8. 点击保存至复习日志，让原始输入、修正和建议一起进入知识库。
9. 在 Review 中复习该条目，不要只浏览；提交自我评分才算记录一次回忆。
10. 几天后换一个新语境写出同样结构，检验是否真正掌握。

#### 成功判断标准
- 我能用自己的话解释为什么必须这样改，以及可选改写为什么更好。
- 我能从 Handbook 中找到我提交的原始段落和相关诊断。
- 在间隔复习时，我能识别相同错误模式，而不只是记得上次那个句子。
- 后续独立写作时，我不再把固定搭配动词误接不定式，或在时间词前冗余加介词。

#### 常见中断点与解决方案
- **LLM 没回答或超时**：刷新页面重试；如需连续长段落，可以拆成两段。
- **不清楚哪条是“必须改”**：优先遵循 Correction，而不是直接把 More natural 当唯一答案。
- **只复制了参考答案**：这说明短期见过，不代表已掌握；必须在无提示下重新产出。
- **保存不到文件或 Obsidian 目录不可写**：检查 Settings 中的 Markdown 位置与 VaultDir。
- **错误归类和诊断看起来不准确**：这是 LLM 推断，不是系统事实；应以你理解后的独立练习为准。

```mermaid
flowchart TD
    Start["开始：粘贴邮件或作文段落"] --> Refine["调用 Refine"]
    Refine --> ReadEval["阅读整体评估"]
    ReadEval --> CheckCorrection["核对必须修改的部分"]
    CheckCorrection --> OptionalRefinement["阅读更自然的可选版本"]
    OptionalRefinement --> ReadWhy["阅读错误诊断"]
    ReadWhy --> Tips["记录提醒要点"]
    Tips --> AskFollowup{"还能用自己的话解释规则吗？"}
    AskFollowup -->|否| ContinueAsk["继续追问同一错误"]
    ContinueAsk --> Tips
    AskFollowup -->|是| Save["保存到复习日志"]
    Save --> ReviewLater["间隔复习并给出自我评分"]
    ReviewLater --> IndependentTest["新语境重写一篇同类结构"]
    IndependentTest --> End["完成一轮理解—记忆—再现"]
```

**图表来源**
- [README.md:32-79](../README.md#L32-L79)
- [Practice.tsx:100-200](../apps/web/src/pages/Practice.tsx#L100-L200)

**章节来源**
- [README.md:32-79](../README.md#L32-L79)

### 工作流二：短语学习
#### 目标
把“看过释义”转化为“能在写作中说出来”。

#### 推荐输入
- 你在阅读或邮件中遇到的英文短语，如 follow up on、look into、deal with。
- 你想表达的中文固定说法，例如“跟进某事”“深入调查”。
- 已有收藏词条，用于复习时查漏补缺。

#### 可执行步骤
1. 打开 **Vocabulary**，输入英文短语或中文表达。
2. 查看释义、例句和常用搭配；判断这个词组是否值得收藏。
3. 如果值得，保存到 Saved words，形成你自己的词汇库。
4. 打开 **WordReview**，先尝试凭线索主动回忆英文表达，再看答案。
5. 根据回忆情况选择 Again / Hard / Good / Easy。
6. 让间隔调度器计算下次复习日期；不要只翻完一遍就不管。
7. 在写作或造句练习中主动调用该短语，进行验证。

#### 成功判断标准
- 看到中文或定义线索能输出目标短语，而不只是认出它。
- 多次复习后，Again 越来越少，Hard/Good/Easy 比例更健康。
- 在 Practice 或 Ask 中使用时，语法角色和搭配基本正确。

#### 常见中断点与解决方案
- **只看词条不复习**：收藏不等于掌握；必须进入 Review 并提交评分。
- **IPA 泄露答案**：IPA 仅在需要时揭示，正常浏览不会记录复习；要自己打字输出。
- **记住单词拼写但用法错误**：注意观察示例的动词补语、介词搭配和语域。
- **间隔调度异常**：检查 SQLite 数据库是否正常，必要时运行同步脚本。

```mermaid
flowchart TD
    Lookup["查询短语或中文表达"] --> Decide{"决定收藏吗？"}
    Decide -->|是| SaveEntry["收藏到 Saved words"]
    Decide -->|否| EndLookup["结束本轮查询"]
    SaveEntry --> Recall["打开 WordReview"]
    Recall --> TryOut["先尝试输出英文"]
    TryOut --> ShowAnswer["显示答案并对照"]
    ShowAnswer --> SelfRate["自评掌握程度"]
    SelfRate --> Schedule["调度器设置下次复习"]
    Schedule --> UseInContext["在写作或造句中验证"]
    UseInContext --> End["完成收藏—回忆—应用循环"]
```

**图表来源**
- [README.md:80-115](../README.md#L80-L115)
- [MyLearning.tsx:1-30](../apps/web/src/pages/MyLearning.tsx#L1-L30)

**章节来源**
- [README.md:80-115](../README.md#L80-L115)

### 工作流三：造句学习
#### 目标
训练“从意思到英语句式”的主动产出能力。

#### 推荐输入
- 某个生活场景，例如出行、开会、看病、购物。
- 最近经常出错的语法点，例如冠词、从句、动词搭配。
- 当前难度的题目数量：3/5/10。

#### 可执行步骤
1. 打开 **Practice**，选择题目数量、难度和目标上下文。
2. 先不看提示，写出自己的句子。
3. 卡住时使用第一层 Simple hint。
4. 仍不确定时使用第二层 Intermediate hint。
5. 最后才用第三层 Complete pattern；系统只给句型框架，不是完整答案。
6. 提交后对比参考翻译和反馈，不要追求逐字一致。
7. 查看本次尝试使用的提示数：有提示不代表独立掌握。
8. 将结果加入 Practice log，并在 Overview 中回顾哪些题需要闭眼重写。
9. 之后选相同语境但不带提示重新写，验证迁移能力。

#### 成功判断标准
- 能根据 Prompt 写出语义准确的句子，而不只是套用句型。
- 对参考译文的不同合法表述有判断力，知道“意思传达正确即可”。
- Overview 中逐渐出现更多低提示使用的高分尝试。
- 同主题下一次练习中，不再重复同一个结构错误。

#### 常见中断点与解决方案
- **生不成题目或数量不足**：扩展难度或上下文范围，回到 Handbook 筛选相关错误类型。
- **提示被过早使用**：故意增加无提示练习次数，避免把提示辅助当成独立能力。
- **得分高但不会用**：分数来自系统反馈，不代表长期掌握；需要做独立复现任务。
- **Practice 文件没有更新**：检查 PracticePath/VaultDir，以及磁盘写权限。
- **请求超时**：界面会区分网络超时和通用错误；等待后重试，不要盲目反复刷新。

```mermaid
flowchart TD
    Filter["选择题目数量、难度、上下文"] --> WriteOwn["先写出自己的句子"]
    WriteOwn --> HintCheck{"是否卡住？"}
    HintCheck -->|否| Submit["直接提交"]
    HintCheck -->|是| Level1["查看简单提示"]
    Level1 --> Retry1{"能否自己写出？"}
    Retry1 -->|否| Level2["查看中级提示"]
    Level2 --> Retry2{"能否构造句型？"}
    Retry2 -->|否| Level3["查看完整句型"]
    Level3 --> Compare["提交并对照参考与评分"]
    Retry1 --> Compare
    Retry2 --> Compare
    Submit --> Compare
    Compare --> Reflect["分析提示使用与错误"]
    Reflect --> Repractise["后续无提示重复相似语境"]
    Repractise --> Done["巩固表达能力"]
```

**图表来源**
- [Practice.tsx:100-200](../apps/web/src/pages/Practice.tsx#L100-L200)
- [practice.mjs:20-57](../lib/application/practice.mjs#L20-L57)

**章节来源**
- [Practice.tsx:1-200](../apps/web/src/pages/Practice.tsx#L1-L200)
- [practice.mjs:1-57](../lib/application/practice.mjs#L1-L57)

### 工作流四：用法讨论
#### 目标
把一个模糊的语言疑问变成可检索、可复用、可二次编辑的结构化知识。

#### 推荐输入
- 具体对比性问题，例如两个近义短语、两个句型结构、一段难懂回复的语调和含义。
- 你自己写的待审句子，便于系统在真实语境下解释用法。
- 已保存的旧笔记，用于在新对话中补充背景。

#### 可执行步骤
1. 打开 **Ask**，提出清晰的用法问题。
2. 如果有多个例子，请逐条列出，并要求分别解释。
3. 把自己的待审句子放进对话，帮助模型做语用判断。
4. 根据需要切换 Answer language，以便用你最熟悉的语言理解。
5. 当讨论足够清晰后，保存整个对话为一条结构化笔记。
6. 为笔记填写标题、category 和 tags；必要时指定 Note language。
7. 切换到 **Saved notes**，用关键词、分类或主题检索。
8. 打开现有笔记，基于它发起新的 Ask 讨论，原笔记保持不变。
9. 如需导入外部工具，可复制笔记内容到 Obsidian 或其他笔记仓库。

#### 成功判断标准
- 我能通过 Saved notes 再次找到当初解决的问题。
- 笔记中包含标题、正文、分类、标签和理解语言等信息。
- 新讨论能承接旧笔记上下文，而不丢失原始问题。
- 导出到 Obsidian 后，Markdown 结构仍可被其他工具解析。

#### 常见中断点与解决方案
- **笔记未保存或保存状态不稳定**：界面维护了 saving/saved/error/uncertain 多种状态；网络或存储异常时重新保存。
- **无法加载笔记列表**：可能无法访问 Markdown 目录或 API 失败；检查配置、路径和权限。
- **删除笔记后找不到恢复按钮**：删除操作会刷新列表，需在确认对话框内取消或接受。
- **复制到外部工具失败**：先确认剪贴板功能可用，并检查 Obsidian vault 的路径设置。

```mermaid
sequenceDiagram
    participant U as "学习者"
    participant UI as "Ask 界面"
    participant API as "API 路由"
    participant Storage as "Markdown / Vault"
    
    U->>UI: "提问并附加自己的句子"
    UI->>API: "获取回答和解释"
    API-->>UI: "返回对话轮次"
    U->>UI: "保存整场讨论为笔记"
    UI->>API: "写入标题、分类、标签和内容"
    API->>Storage: "创建或更新 Markdown 笔记"
    U->>UI: "在 Saved notes 检索"
    UI->>API: "列举并读取笔记"
    API-->>UI: "返回列表"
    U->>Storage: "复制到 Obsidian 或其他仓库"
```

**图表来源**
- [Ask.tsx:100-220](../apps/web/src/pages/Ask.tsx#L100-L220)
- [README.md:116-149](../README.md#L116-L149)

**章节来源**
- [Ask.tsx:1-220](../apps/web/src/pages/Ask.tsx#L1-L220)
- [README.md:116-149](../README.md#L116-L149)

### 工作流五：周期性总结
#### 目标
用证据而非感觉，确定下一阶段的学习重点。

#### 推荐输入
- 最近一段时间已经完成的 Refine 检查。
- 积累的 Practice 尝试和 Review 成绩。
- 你已经保存的 Coach 历史报告。

#### 可执行步骤
1. 打开 **My learning → Overview**，查看材料库存、趋势、错误分布和优先级。
2. 进入 **Handbook**，按时间、关键词或错误类型批量回顾某一类修正。
3. 进入 **Learning reports**，选择时间窗口和报告语言。
4. 生成 Coach 报告，重点关注：强项、弱项、可靠证据、置信度不足部分，以及改进方向。
5. 下载 Markdown 报告，归档到自己的 Obsidian 或其他知识库。
6. 依据报告指出的重复模式，安排下一次 Practice 的语境、题型或 Handbook 的过滤条件。
7. 下次生成报告时比较变化：同一类错误是否减少，跨语境重现是否正确，而不是只关注总分。

#### 成功判断标准
- 你能用保存过的记录解释某项弱项，而不是空泛地说“语法不好”。
- 报告中未被证据支撑的能力不会被描述为已掌握。
- 下一个练习计划针对报告提到的真正薄弱环节。
- 你可以复现并对比历史报告的变化。

#### 常见中断点与解决方案
- **“No diagnosed mistakes”被误解为完全正确**：它只表示该次检查未发现诊断错误，不代表语言无瑕。
- **报告样本太少或太偏**：Coach 只对你提供的记录说话；扩大学术输入、写作量和不同语境的练习后再看趋势。
- **报告缺少引用或缺少第五部分结构**：后端会校验报告是否包含五个必需主节和八个子节。
- **报告体积过大或格式异常**：服务端会拒绝空报告、超长 Markdown 或非法结构。
- **数据来源不完整**：若某种 sourceStatus 缺失，报告会公开局限性，不应据此断言全部数据已被分析。

```mermaid
flowchart TD
    OpenDashboard["打开 Overview"] --> ScanTrends["查看材料库存与错误趋势"]
    ScanTrends --> DeepDiveHandbook["按错误类型翻阅 Handbook"]
    DeepDiveHandbook --> GenerateReport["生成周期学习报告"]
    GenerateReport --> InspectScope["检查评估范围和证据限制"]
    InspectScope --> IdentifyPatterns["识别重复错误模式"]
    IdentifyPatterns --> AdjustNextPractice["调整下一次练习重点"]
    AdjustNextPractice --> ArchiveReport["归档报告到 Obsidian 或本地知识库"]
    ArchiveReport --> CloseLoop["关闭本次总结—规划循环"]
```

**图表来源**
- [MyLearning.tsx:1-30](../apps/web/src/pages/MyLearning.tsx#L1-L30)
- [coach-report.mjs:1-120](../lib/application/coach-report.mjs#L1-L120)

**章节来源**
- [README.md:116-149](../README.md#L116-L149)
- [MyLearning.tsx:1-61](../apps/web/src/pages/MyLearning.tsx#L1-L61)
- [coach-report.mjs:1-126](../lib/application/coach-report.mjs#L1-L126)

## 依赖与数据边界
### 数据流向概览
```mermaid
erDiagram
  PRACTICE_LOG {
    string activity_type
    string context_label
    string prompt
    string learner_answer
    string reference_answer
    number score
    text feedback
  }
  ASK_NOTE {
    string id PK
    string title
    string content
    array tags
    string category
  }
  REVIEW_CARD {
    word_id PK
    next_due
    rating_history
  }
  HANDBOOK_ENTRY {
    entry_id PK
    original_text
    correction
    refine
    diagnoses
  }
```

- Practice 尝试会追加到本地 Markdown 文件，同时由数据库记录调度所需的状态。
- Ask 笔记是结构化的 Markdown；Saved notes 负责检索和编辑。
- Review 的调度与评分记录保存在数据库中，以避免只浏览而不回忆。
- Handbook 同时保存 Refine 修正与诊断，供批量回顾与 Coach 报告采样。

**图表来源**
- [practice.mjs:20-57](../lib/application/practice.mjs#L20-L57)
- [ask-notes.mjs](../lib/application/ask-notes.mjs)
- [srs-cards.mjs](../lib/db/srs-cards.mjs)
- [handbook-reports.mjs](../lib/application/handbook-reports.mjs)

### 事实与建议的边界
| 类别 | 属于事实的记录 | 属于 LLM 建议的材料 |
|---|---|---|
| 写作润色 | 你提交的原文、保存的记录、你给出的自评 | Correction、More natural、Why、Tips |
| 短语复习 | 回忆表现、再次尝试、Again/Hard/Good/Easy | 释义、例句、发音、AI 生成的补充说明 |
| 造句练习 | 你的原始答案、提示使用数、Reference answer | 系统评分、Feedback、参考翻译 |
| 用法讨论 | 你的问题和保存后的结构化笔记 | 每一轮 AI 回答的解释、类比、变体 |
| 周期报告 | 已有的 Grammar check 和 Practice 尝试 | Coach 诊断、强弱项判断、改进建议 |

不要把以下情况误读为“已经学会”：
- 只看过参考翻译。
- 在最高层级提示帮助下写出答案。
- 一次正确但从未跨语境复现。
- LLM 说“理解无误”，但你无法自己重新写出。
- “No diagnosed mistakes”代表语法检查没发现问题，不等于零错误。

**章节来源**
- [README.md:64-149](../README.md#L64-L149)
- [coach-report.mjs:1-80](../lib/application/coach-report.mjs#L1-L80)

## 性能与可靠性考虑
- **生成长文本润色建议**：可能触发长时间响应。若界面提示请求超时，先等待并重试，再考虑拆分段落。
- **Practice 题目生成慢**：可能因本地模型、网络延迟或题库资源不足引起；降低题目数量或放宽上下文范围可缓解。
- **练习日志未写入**：确认 resolvePracticePath 解析的目标目录存在且可写；检查 VaultDir 和 PracticePath 设置。
- **Notes 列表加载失败**：Ask 界面会在 refresh 过程中设置 busy/error 状态；确认 API 可达且 Markdown vault 路径正确。
- **报告过长或结构不合格**：服务端会拒绝空报告、超长 Markdown 和不满足五节/八子节结构的报告。
- **间隔重复状态不更新**：仅浏览词汇不会改变复习节奏，只有提交评分才会更新下次时间；如果未变化，确认是否只是“查看”而非“作答”。

**章节来源**
- [Practice.tsx:100-200](../apps/web/src/pages/Practice.tsx#L100-L200)
- [Ask.tsx:100-220](../apps/web/src/pages/Ask.tsx#L100-L220)
- [practice.mjs:1-57](../lib/application/practice.mjs#L1-L57)
- [coach-report.mjs:80-126](../lib/application/coach-report.mjs#L80-L126)

## 故障排查指南
### 润色阶段出问题
- **现象**：没有看到 Evaluation 或 Correction。
- **排查**：检查 LLM 分配是否正确、网络连接或服务是否可达；确认输入非空且未超出长度。
- **处理**：重试；若内容很长，分段提交；必要时更换模型配置。

**章节来源**
- [README.md:32-79](../README.md#L32-L79)

### 练习环节中断
- **现象**：点击评估后没有返回 evaluation，或保存警告提示无法持久化。
- **排查**：检查 evaluatePractice 调用是否完成、是否出现 REQUEST_TIMEOUT；确认 Practice 目标路径存在。
- **处理**：重试并缩小请求量；若 persistence.saved 为 false，手动补记或修复存储位置。

**章节来源**
- [Practice.tsx:100-200](../apps/web/src/pages/Practice.tsx#L100-L200)
- [practice.mjs:20-57](../lib/application/practice.mjs#L20-L57)

### Saved notes 无法读写
- **现象**：笔记列表为空、新增失败、删除报错、复制到外部工具失败。
- **排查**：确认 list/read/delete/copy API 状态，检查 Notes directory 和 file permissions。
- **处理**：重启服务后重试；若使用 Obsidian vault，确认 path 指向有效仓库根目录。

**章节来源**
- [Ask.tsx:100-220](../apps/web/src/pages/Ask.tsx#L100-L220)

### Coach 报告异常
- **现象**：报告缺失结构、缺少关键章节、引用无效或被拒。
- **排查**：确认输入时间窗口内有足够 Evidence；检查后端是否要求严格的 5 个主节和 4.x 子节。
- **处理**：延长分析窗口、补充 Practice 和 Refine 记录，或重新生成报告。

**章节来源**
- [coach-report.mjs:1-126](../lib/application/coach-report.mjs#L1-L126)

## 结论
ClearWrite 的学习价值不在单次润色、查询或评分，而在把这些动作串成一条“输入 → 理解 → 保存 → 回忆 → 应用 → 诊断 → 调整”的闭环。实践上请始终记住：

- 你的原文、答案、自评、保存后的笔记和复习调度是可追溯的学习证据。
- 润色结果、参考翻译、Tips 和 Coach 结论都是基于当前输入的证据型建议，不是绝对真理。
- 成功标志不是“系统给了高分”，而是“你在新语境中能独立完成相似任务”。
- 遇到问题时，先定位是哪一环中断：生成、持久化、检索、复习还是报告；再对应检查接口、数据和文件路径。

把这一套流程养成习惯，ClearWrite 就会从“临时修改工具”变成“个人语言系统”。

[无“章节来源”，因为本节总结前文而不引入新实现细节]