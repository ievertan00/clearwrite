# Web 界面使用指南

<cite>
**本文引用的文件**
- [README.md](../README.md)
- [apps/web/src/main.tsx](../apps/web/src/main.tsx)
- [apps/web/src/App.tsx](../apps/web/src/App.tsx)
- [apps/web/src/pages/Express.tsx](../apps/web/src/pages/Express.tsx)
- [apps/web/src/pages/Ask.tsx](../apps/web/src/pages/Ask.tsx)
- [apps/web/src/pages/Practice.tsx](../apps/web/src/pages/Practice.tsx)
- [apps/web/src/pages/VocabularyLibrary.tsx](../apps/web/src/pages/VocabularyLibrary.tsx)
- [apps/web/src/pages/WordReview.tsx](../apps/web/src/pages/WordReview.tsx)
- [apps/web/src/pages/MyLearning.tsx](../apps/web/src/pages/MyLearning.tsx)
- [apps/web/src/pages/LearningPages.tsx](../apps/web/src/pages/LearningPages.tsx)
- [apps/web/src/pages/LearningDashboard.tsx](../apps/web/src/pages/LearningDashboard.tsx)
- [apps/web/src/pages/Handbook.tsx](../apps/web/src/pages/Handbook.tsx)
- [apps/web/src/pages/LlmSettings.tsx](../apps/web/src/pages/LlmSettings.tsx)
</cite>

## 目录

1. [介绍](#介绍)
2. [项目结构与入口](#项目结构与入口)
3. [快速导航图](#快速导航图)
4. [首页与写作区域](#首页与写作区域)
5. [词汇与复习页面](#词汇与复习页面)
6. [句产出练习页面](#句产出练习页面)
7. [用法问答与保存笔记](#用法问答与保存笔记)
8. [我的学习汇总页](#我的学习汇总页)
9. [设置页](#设置页)
10. [页面关系说明](#页面关系说明)
11. [典型输入输出示例](#典型输入输出示例)
12. [常见问题提示](#常见问题提示)
13. [性能与稳定性建议](#性能与稳定性建议)
14. [故障排查](#故障排查)
15. [结论](#结论)

## 介绍

ClearWrite 是通过“你已经在写的内容”来学习英语的本地工具：英文邮件、消息或草稿中的某个句子，就是最佳的学习材料。它在本地运行，用 AI 解释更自然的表达方式，并把原文、修改理由和记忆提示整理成可检索的学习记录。

对第一次使用的非技术用户来说，只需要记住这个学习循环：

1. 写出你的草稿。
2. 用 Refine 查看评估、修正与建议。
3. 理解原因后保存到笔记本或复习库。
4. 用 Express 转换表达，用 Practice 主动造句，用 Review 安排间隔复习。
5. 在 My learning 中查看整体进展，并针对重复问题加强练习。
6. 几天后换一个场景再写一遍，而不是只背规则。

**小节来源**
- [README.md:9-67](../README.md#L9-L67)

## 项目结构与入口

桌面端 Web 界面的入口由 `main.tsx` 启动 React 根组件，随后加载引导语言模式和模型设置上下文，最终渲染顶层应用。

```mermaid
flowchart TD
    Root["根入口<br/>main.tsx"] --> Provider["引导语言与模型配置上下文"]
    Provider --> App["应用路由与导航<br/>App.tsx"]
    App --> Pages["各个功能页面"]
```

**图示来源**
- [apps/web/src/main.tsx:1-9](../apps/web/src/main.tsx#L1-L9)
- [apps/web/src/App.tsx:1-50](../apps/web/src/App.tsx#L1-L50)

顶栏导航包含：

| 分组 | 入口 | 用途 |
|---|---|---|
| 写作 | Refine、Express | 整段修正与自然表达转换 |
| 词汇 | Vocabulary、Review、Saved words | 查词、间隔复习、已保存词汇库 |
| 练习 | Practice | 从中文思路到英语句子的渐进式产出 |
| 问答 | Ask | 用法问答与结构化笔记 |
| 我的学习 | Overview、Saved notes、Handbook、Learning reports | 记录总览与学习诊断 |
| 设置 | Model settings / Settings | 模型配置与 Markdown 存储位置 |

注意：虽然 README 使用 “Writing → Refine / Express”，但 Web 导航上写作模块显示为 **Refine** 和 **Express**。

**小节来源**
- [apps/web/src/main.tsx:1-9](../apps/web/src/main.tsx#L1-L9)
- [apps/web/src/App.tsx:16-50](../apps/web/src/App.tsx#L16-L50)
- [README.md:9-67](../README.md#L9-L67)

## 快速导航图

```mermaid
flowchart LR
    Home["主页<br/>App.tsx"] --> Refine["Refine<br/>Grammar"]
    Home --> Express["Express<br/>翻译与表达"]
    Home --> Vocab["Vocabulary<br/>查词"]
    Home --> Review["Review<br/>间隔复习"]
    Home --> SavedWords["Saved words<br/>词汇库"]
    Home --> Practice["Practice<br/>句产出练习"]
    Home --> Ask["Ask<br/>用法问答"]
    Home --> Handbook["Handbook<br/>纠错手册"]
    Home --> Reports["Learning reports<br/>教练报告"]
    Home --> Dashboard["Overview<br/>学习总览"]
    Home --> Settings["Settings<br/>模型与存储设置"]
    Refine --> SavedNotes["Saved notes<br/>保存 Ask 讨论"]
    Practice --> Dashboard
    Refine --> Reports
```

**图示来源**
- [apps/web/src/App.tsx:16-50](../apps/web/src/App.tsx#L16-L50)
- [apps/web/src/App.tsx:150-215](../apps/web/src/App.tsx#L150-L215)
- [apps/web/src/pages/MyLearning.tsx:1-61](../apps/web/src/pages/MyLearning.tsx#L1-L61)

## 首页与写作区域

### Refine 页面（写作与修正）

Refine 处理单句到完整段落，包括有序列表和项目符号列表。反馈按五个层次组织：**评估 → 必要修正 → 更自然说法 → 原因说明 → 记忆提示**。其中必要修正是必须改正的部分，更自然说法是可选优化；这样你可以只做最小改动，同时保留自己原本想表达的意思。

#### 操作步骤

1. 打开 **Writing → Refine**。
2. 粘贴或输入英文草稿。
3. 选择本页面使用的语言模型（如果没有单独设置，会使用默认模型）。
4. 点击提交按钮获取反馈。
5. 先阅读 **Evaluate**，了解当前表达是否清晰、是否需要调整语气。
6. 阅读 **Correction**，理解哪些语法或搭配确实错了。
7. 阅读 **More natural**，看母语者可能如何改写，但不必立刻照抄。
8. 点按 **Why** 或 **Tips**，了解错误类型和记忆要点。
9. 如有剩余疑问，可以在反馈下方继续追问。
10. 只有点击 **Save to review log** 才会产生学习记录，生成反馈本身不会自动保存单词卡片。
11. 如需查阅某个词，直接选中页面中的文字，即可触发就地查词。

#### 交互含义

| 按钮或字段 | 含义 |
|---|---|
| Evaluate | 总体评估，说明意思是否清楚、需要多少修改 |
| Correction | 必要的语法、搭配或结构修正 |
| More natural | 语感更好的可选改写 |
| Why | 按错误类型解释原因 |
| Tips / Remember | 记忆提示或学习口诀 |
| Save to review log | 把本次检查存入 Notebook 和后续诊断数据 |
| Follow-up question | 继续追问以彻底弄懂一个用法 |

#### 参考文件

- [refine 工作流](../README.md:27-67)

### Express 页面（中英互译表达）

Express 支持两种方向：

- **中文 → 英文**：描述你要说的话、对象和语气，得到更自然的英文版本及措辞说明。
- **英文 → 中文**：粘贴同事回复或陌生段落，理解字面意思与隐含语气。

#### 操作步骤

1. 打开 **Writing → Express**。
2. 选择 **Chinese → English** 或 **English → Chinese**。
3. 在文本框中输入内容。
4. 如要改变任务目标词，点击对应方向的切换按钮。
5. 点击 **Say it in English →** 或 **Explain in Chinese →**。
6. 等待完成后阅读结果与说明。
7. 把学到的表达复制到你的邮件、消息或练习中。

#### 参考文件

- [Express 组件逻辑](../apps/web/src/pages/Express.tsx:1-108)
- [Express 说明](../README.md:51-67)

**小节来源**
- [apps/web/src/pages/Express.tsx:1-108](../apps/web/src/pages/Express.tsx#L1-L108)
- [README.md:27-67](../README.md#L27-L67)
- [apps/web/src/App.tsx:16-50](../apps/web/src/App.tsx#L16-L50)

## 词汇与复习页面

### Vocabulary：查词与保存

Vocabulary 接受英文短语或中文表达，在决定保存前显示释义、例句和常见搭配。**Saved words** 是可搜索的 Markdown 词汇库，可直接进入间隔复习。

#### 操作步骤

1. 打开 **Vocabulary**。
2. 输入英文短语或中文表达。
3. 阅读释义、发音、例句和搭配。
4. 如果觉得以后还会用到，点击保存。
5. 如果需要查看已保存的词，进入 **Saved words**。
6. 在词汇库中可以使用搜索、排序和筛选。
7. 遇到该词已到期时，点击浮动按钮跳转到 **Review**。

#### 参考文件

- [vocabulary 功能](../README.md:74-92)
- [词汇库组件](../apps/web/src/pages/VocabularyLibrary.tsx:1-100)

**小节来源**
- [README.md:69-92](../README.md#L69-L92)
- [apps/web/src/pages/VocabularyLibrary.tsx:1-100](../apps/web/src/pages/VocabularyLibrary.tsx#L1-L100)

### Review：间隔复习

Review 遵循“先回忆，再核对”的原则：看到线索 → 尝试写出英文 → 查看答案 → 选择 **Again / Hard / Good / Easy** → 让调度器决定下次复习时间。IPA（音标）按需显示，避免直接暴露答案；只有提交评分才会记录复习记录和下一次到期时间。浏览词汇库不会改变复习节奏。

#### 操作步骤

1. 从词汇总览的浮动按钮进入 **Review**，或在顶部导航选择 **Review**。
2. 如果当天有卡片，点击 **Start a new session**；否则页面会提示稍后再来。
3. 看到线索后，在自己的文本框中输入英文答案。
4. 点击提交后查看答案和提示信息。
5. 根据自己的掌握程度选择：
   - **Again**：还没记住，很快再复习。
   - **Hard**：勉强记得，但仍需加强。
   - **Good**：基本掌握，按计划安排下一次。
   - **Easy**：较轻松掌握，下次间隔会更长。
6. 完成一批卡片后，可返回首页或回到 Vocabulary。

```mermaid
flowchart TD
    Start["开始复习会话"] --> Card["显示词汇线索"]
    Card --> Type{"输入答案"}
    Type -->|未输入| Reveal["显示答案"]
    Type -->|已输入| Submit["提交答案"]
    Submit --> Answer["显示正确/错误反馈"]
    Reveal --> Rate{"选择复习等级"}
    Answer --> Rate
    Rate --> Again["Again：尽快再复习"]
    Rate --> Hard["Hard：仍有困难"]
    Rate --> Good["Good：正常间隔"]
    Rate --> Easy["Easy：较长间隔"]
    Again --> NextCard["下一张卡片"]
    Hard --> NextCard
    Good --> NextCard
    Easy --> NextCard
```

**图示来源**
- [apps/web/src/pages/WordReview.tsx:1-120](../apps/web/src/pages/WordReview.tsx#L1-L120)

**小节来源**
- [README.md:74-92](../README.md#L74-L92)
- [apps/web/src/pages/WordReview.tsx:1-120](../apps/web/src/pages/WordReview.tsx#L1-L120)

### Saved words：已保存词汇

Saved words 显示你已经保存的词汇，并提供：

- 单词状态分布
- 排序方式
- 复习计划筛选
- 学习能力状态筛选
- 下一页翻页
- 直接进入 Review 的快捷入口

**小节来源**
- [apps/web/src/pages/VocabularyLibrary.tsx:1-100](../apps/web/src/pages/VocabularyLibrary.tsx#L1-L100)

## 句产出练习页面

Practice 不是选择题，而是从“中文意思”到“英语句子”的主动产出训练。题库来自本地数据，每次开始前不需要联网生成全部内容。

### 操作步骤

1. 打开 **Practice**。
2. 选择题目数量：**3 / 5 / 10**。
3. 选择难度：**easy / standard / challenge**。
4. 选择情境：**home / dining / shopping / entertainment / social / health / work / transit / travel / services** 或全部。
5. 点击生成题目。
6. 独立写出自己的英文答案。
7. 如果卡住，逐步点击提示：
   - Simple hint：简单提示
   - Intermediate hint：中级提示
   - Complete pattern：仅给出句型，不直接写完整句子
8. 点击提交获取评估。
9. 阅读反馈与参考翻译。
10. 如果愿意，将本次练习记录保存到练习日志。

```mermaid
flowchart TD
    Choose["选择数量、难度、情境"] --> Generate["生成题目"]
    Generate --> Write["独立写出英文答案"]
    Write --> Hinted{"是否使用提示"}
    Hinted -->|是| ShowHints["显示已使用提示的数量"]
    Hinted -->|否| Submit["提交答案"]
    ShowHints --> Submit
    Submit --> Feedback["查看评估与参考翻译"]
    Feedback --> Save{"是否保存练习记录"}
    Save -->|是| Log["写入练习日志"]
    Save -->|否| Next["下一题或结束"]
    Log --> Next
```

**图示来源**
- [apps/web/src/pages/Practice.tsx:1-200](../apps/web/src/pages/Practice.tsx#L1-L200)

### 关键字段含义

| 字段或按钮 | 含义 |
|---|---|
| Number of questions | 本次练习的题目数量 |
| Difficulty | 题目难度 |
| Context | 对话或写作情境 |
| Hint level | 当前已展示几级提示 |
| Your answer | 你自己的答案 |
| Evaluate | 判断你的答案是否表达正确意图，不要求完全匹配参考译文 |
| Reference translation | 帮助你对比的参考翻译 |
| Save to practice log | 保存本题目的答题痕迹，包括是否依赖提示 |

**小节来源**
- [README.md:95-124](../README.md#L95-L124)
- [apps/web/src/pages/Practice.tsx:1-200](../apps/web/src/pages/Practice.tsx#L1-L200)

## 用法问答与保存笔记

Ask 适合把一个用法问题一直问清楚：例如比较两个相似短语的区别、请求双方例句，再把自己写的句子放进来试错。**回答语言**和**笔记语言**可以不同，比如先用中文理解，再用英文总结。

### 操作步骤（新建讨论）

1. 打开 **Ask**。
2. 在输入框写下用法问题，例如两个短语的区别、语法差异或语气差异。
3. 根据需要使用 **Answer language** 切换理解语言。
4. 点击发送获得回答。
5. 追加相关问题，直到弄懂为止。
6. 点按某一条回答旁的保存按钮，将单条回答存为笔记。
7. 或者将整个讨论摘要成一个标题、分类和标签完整的笔记。
8. 进入 **Saved notes** 查看、搜索和过滤你保存的所有讨论。
9. 使用已有笔记作为上下文发起新讨论，原笔记不会被修改。

### 操作步骤（从 Ask 跳转到 Notebook）

- 在 Ask 页面内切换到 **notes** 视图。
- 若需要从外部跳转，可使用带参数的地址：`#ask?view=notes`。
- 通过 My learning 的 **Saved notes** 标签也可进入同一位置。

### 交互元素

| 元素 | 含义 |
|---|---|
| Answer language | 这次 AI 回答使用什么语言 |
| Note language | 生成的笔记使用什么语言 |
| Save single answer | 只保存这一轮回答 |
| Summarize as note | 把整次对话转成结构化 Markdown 笔记 |
| Search / Category / Topic | 在保存笔记中搜索 |
| Use this as context | 用旧笔记开启新的讨论 |

**小节来源**
- [README.md:131-165](../README.md#L131-L165)
- [apps/web/src/pages/Ask.tsx:1-120](../apps/web/src/pages/Ask.tsx#L1-L120)

## 我的学习汇总页

My learning 是一个学习记录的总入口，不是另一个输入页面。它整合：

- **Overview**：已保存材料数量、表现对比、趋势、错误分布、优先事项和练习日志。
- **Saved words**：已保存词汇库。
- **Saved notes**：保存的 Ask 笔记。
- **Handbook**：来自 Refine 的检查记录。
- **Learning reports**：基于 Refine 和 Practice 记录的学习诊断。

### Overview

Overview 显示这段时间你做过的真实事情，包括词汇回忆、翻译得分、错误分享和工作量等指标，并可点击具体数据查看支撑记录。

### Handbook

Handbook 列出已保存的 Refine 检查记录，可按时段、关键词和错误类型筛选。它会高亮显示被删除和插入的内容，方便批量回顾某一类语法问题。

### Learning reports

Learning reports 会根据你选择的窗口期和学习报告语言生成一份教练报告。报告明确指出：单项 AI 纠正、一次带提示的答案和一次自评分数都不能建立牢固掌握；只有由真实书写记录支撑的能力才能进行评估。

```mermaid
flowchart TD
    Source["实际学习记录"] --> RefineRecord["Refine 检查结果"]
    Source --> PracticeRecord["Practice 答题记录"]
    Source --> ReviewData["词汇复习记录"]
    Source --> AskNote["Ask 笔记"]
    RefineRecord --> Handbook["Handbook 纠错手册"]
    RefineRecord --> CoachReport["Learning reports 教练报告"]
    PracticeRecord --> CoachReport
    PracticeRecord --> PracticeLog["Practice log 练习日志"]
    ReviewData --> Overview["Overview"]
    AskNote --> SavedNotes["Saved notes"]
    All["All"] --> Dashboard["Overview 学习总览"]
```

**图示来源**
- [apps/web/src/pages/MyLearning.tsx:1-61](../apps/web/src/pages/MyLearning.tsx#L1-L61)
- [apps/web/src/pages/LearningPages.tsx:120-190](../apps/web/src/pages/LearningPages.tsx#L120-L190)
- [apps/web/src/pages/LearningDashboard.tsx:1-60](../apps/web/src/pages/LearningDashboard.tsx#L1-L60)

**小节来源**
- [README.md:166-206](../README.md#L166-L206)
- [apps/web/src/pages/MyLearning.tsx:1-61](../apps/web/src/pages/MyLearning.tsx#L1-L61)
- [apps/web/src/pages/LearningDashboard.tsx:1-120](../apps/web/src/pages/LearningDashboard.tsx#L1-L120)
- [apps/web/src/pages/LearningPages.tsx:1-190](../apps/web/src/pages/LearningPages.tsx#L1-L190)
- [apps/web/src/pages/Handbook.tsx:1-80](../apps/web/src/pages/Handbook.tsx#L1-L80)

## 设置页

Web 设置的本质有两类：

1. **Model settings**：定义可用的模型配置，例如提供商、端点、凭证和模型 ID。每个功能可单独选择模型，浏览器会记住你的选择，没有设置时退回默认模型。
2. **Markdown file settings**：指定词汇、纠错、笔记、练习日志和报告保存在哪个 Markdown 文件夹，也可以配合 Obsidian vault。

### 操作步骤

1. 点击顶部导航右侧的 **Settings**。
2. 在 **Models** 中添加或编辑模型配置。
3. 为常用模型命名，例如 Ollama、OpenAI、DeepSeek 等。
4. 如需，设置为 Web 默认模型。
5. 在功能页面中也可以通过模型选择器临时切换。
6. 切换到 **Markdown file settings**，确认词汇、纠错、笔记等文件的保存路径。
7. 保存配置后返回各功能页面继续使用。

推荐策略：高频、结构化任务像 Refine 可用本地模型， reasoning 更强的任务像 Ask 和 Coach 可选择能力更强的模型。但无论模型如何变化，用户界面操作保持一致。

**小节来源**
- [README.md:207-210](../README.md#L207-L210)
- [apps/web/src/pages/LlmSettings.tsx:1-80](../apps/web/src/pages/LlmSettings.tsx#L1-L80)
- [apps/web/src/App.tsx:150-215](../apps/web/src/App.tsx#L150-L215)

## 页面关系说明

| 页面 | 数据来源 | 下游用途 |
|---|---|---|
| Refine | 用户草稿、AI 反馈 | 可保存进 Notebook 和 Coaching 证据 |
| Express | 用户输入的表达 | 主要提供理解和表达对照，不自动形成复习卡片 |
| Practice | 本地题库和用户答案 | 写入练习日志，供总览和教练报告分析 |
| Ask | 用户问题和 AI 回答 | 可保存单条答案或整个讨论到 Saved notes |
| Vocabulary | 用户保存或导入的词 | 进入 Review，并在总览中显示统计 |
| Review | Vocabulary 和 SRS 数据 | 记录 recall 质量，更新学习状态 |
| Handook | 已保存 Refine 检查 | 批量回顾特定错误类型 |
| Saved notes | Ask 讨论摘要 | 作为新知识索引，也可为新讨论提供上下文 |
| Overview / Learning reports | Refine、Practice、Review、Ask 等记录 | 汇总进展、发现模式、提出下一步建议 |

重要边界：

- 一次 AI 纠正不能证明你真正掌握。
- 带提示的回答不等于独立写作。
- 自评分数只是自我评估的一部分。
- “No diagnosed mistakes”表示本次检查没有检测到错误，并不等于文章完美无缺。
- Saved notes 来自 Refine/Ask 保存动作，不是一篇实时聊天历史。
- Handbook 和 Coach 报告来自实际的 Refine 与 Practice 记录，不能凭空产生。

```mermaid
sequenceDiagram
    participant User as "用户"
    participant Refine as "Refine"
    participant Practice as "Practice"
    participant Ask as "Ask"
    participant Storage as "本地 Markdown 与数据库"
    participant MyLearning as "My learning"

    User->>Refine: 粘贴英文草稿并请求反馈
    Refine->>Storage: 可选保存纠错记录
    User->>Practice: 回答问题并提交答案
    Practice->>Storage: 保存练习日志
    User->>Ask: 提问并获得回答
    Ask->>Storage: 保存笔记或单条回答
    MyLearning->>Storage: 汇总 Refine / Practice / Review / Ask 记录
    Storage-->>MyLearning: 趋势、分布、报告和日志
```

**图示来源**
- [apps/web/src/App.tsx:150-215](../apps/web/src/App.tsx#L150-L215)
- [apps/web/src/pages/LearningPages.tsx:120-190](../apps/web/src/pages/LearningPages.tsx#L120-L190)

## 典型输入输出示例

### Refine 典型流程

| 阶段 | 示例输入 | 期望输出 |
|---|---|---|
| 输入 | `I look forward to meet you on Friday.` | — |
| Evaluate | — | 表达清楚但有若干错误 |
| Correction | 改为更正确的语法形式 | 显示必要改动 |
| More natural | — | 更地道但不改变原意的版本 |
| Why / Tips | — | 解释相关语法点和记忆提示 |
| Save | 点击保存 | 生成可检索的学习记录 |

### Express 典型流程

| 方向 | 输入 | 输出 |
|---|---|---|
| 中文 → 英文 | “我想礼貌地问同事能不能把会议挪到周五。” | 自然英文版本 + 为什么这样表达更好 |
| 英文 → 中文 | “Could we move the meeting to Friday, if that works for everyone?” | 中文理解与语气说明 |

### Practice 典型流程

| 阶段 | 用户行为 | 系统反馈 |
|---|---|---|
| 选题 | 选择 work、standard、5 题 | 准备题目 |
| 初答 | 写出 `I would like to reschedule the meeting.` | 允许提交 |
| 提示 | 使用 hints | 显示已用提示层数 |
| 评估 | 点击 evaluate | 判断是否正确传达意图 |
| 对比 | 查看 reference translation | 不一定要求逐词一致 |
| 保存 | 可选保存 | 加入练习日志 |

### Ask 典型流程

| 阶段 | 用户行为 | 系统输出 |
|---|---|---|
| 提问 | “follow up on 和 follow up with 有什么不同？” | 用法对比和例句 |
| 追问 | “能否分别给我一句商务邮件例句？” | 情境例句 |
| 测试 | 粘贴自己的句子 | AI 评估搭配是否合适 |
| 保存 | 保存为笔记 | 生成结构化 Markdown 笔记 |

### Review 典型流程

| 阶段 | 用户行为 | 系统结果 |
|---|---|---|
| 出现线索 | 看到词条或填空 | 先回忆，再看提示 |
| 输入答案 | 手写英文 | 暂不改变复习记录 |
| 揭示答案 | 显示正确答案 | 辅助核对 |
| 评分 | Again / Hard / Good / Easy | 更新下次复习时间 |

## 常见问题提示

| 问题 | 原因说明 | 解决方式 |
|---|---|---|
| 没有反馈或反馈很弱 | 输入过短，缺少语境，AI 无法判断搭配和语气 | 补充半句到完整句，必要时说明收件人、身份或语气 |
| 某些术语没有释义 | 词汇来源尚未收录或本地资源不可用 | 在 Vocabulary 中自行查询，仍可从 Saved words 中管理 |
| 为什么没有自动生成卡片 | 普通 Refine 检查不会自动创建复习卡片 | 使用 Review 的 spaced repetition 流程，或把重点词汇手动保存 |
| 如何使用已经理解的错误 | 单个纠错不足以建立长期记忆 | 保存到 Handbook，然后在 Review 或 Practice 中换情境重练 |
| 如何从 Ask 跳转到 Notebook | Ask 默认显示对话视图 | 使用 `#ask?view=notes` 或从 **My learning → Saved notes** 进入 |
| Saved notes 里看不到上次讨论 | Ask 的对话草稿不在磁盘持久保存 | 使用保存单个回答或整个讨论，才能在 Saved notes 找到 |
| Learning reports 显示“未诊断错误” | 当次检查未发现错误类型，不代表没有错误 | 提供更完整的上下文或检查另一段写作 |
| Practice 生成不了题目 | 选择的难度和情境组合没有足够题目 | 放宽上下文、降低难度或选择更多题目 |
| 我选了 Good 但词汇仍然难记 | 自评分可能高于实际产出能力 | 把重点词标记为 Again/Hard，并用独立句子重新造句 |
| 保存失败 | 目标文件夹不可写或权限不足 | 在 Settings 的 Markdown file settings 中选择可写路径 |
| 发音读不出来 | 本地语音服务未配置 | 检查 OpenAI 兼容 `/v1/audio/speech` 等服务设置 |

**小节来源**
- [README.md:124-210](../README.md#L124-L210)
- [apps/web/src/pages/Practice.tsx:1-200](../apps/web/src/pages/Practice.tsx#L1-L200)
- [apps/web/src/pages/WordReview.tsx:1-120](../apps/web/src/pages/WordReview.tsx#L1-L120)

## 性能与稳定性建议

- 大型段落 Refine 可能需要更长时间，请耐心等待。
- 生成练习题属于本地题库组装，通常较快，但复杂筛选或网络延迟可能影响响应。
- Learning reports 会扫描已保存的 Refine 和 Practice 记录，首次或大窗口期可能需要数分钟。
- 大量历史问题时，优先使用 My learning 的过滤器缩小范围。
- 如果页面长时间卡住，可在浏览器刷新或切换到稳定模型。
- 不要把频繁调用的高频任务全部交给缓慢的远程大模型；合理分配模型可降低等待时间和费用。

[本节为通用维护建议，不直接分析具体代码文件]

## 故障排查

| 现象 | 可能原因 | 建议步骤 |
|---|---|---|
| Express 显示找不到表达 | 输入模糊、方向错误或模型不可用 | 更换方向，补充语境，重试或切换模型 |
| Practice 生成超时 | 请求过长或后端响应慢 | 减少题目数量、放松筛选条件后重试 |
| Ask 保存笔记失败 | Markdown 路径无写入权限 | 检查 Settings 中的存储位置 |
| 无法加载保存的笔记 | Ask 服务或 Markdown 文件损坏 | 刷新页面，检查笔记目录 |
| Review 无法加载或保存 | 复习数据读取失败 | 重新开始复习会话，或刷新后重试 |
| Learning reports 加载历史失败 | 已保存报告列表读取异常 | 刷新保存的报告列表，重新生成 |
| Handbook 删除确认失败 | 后端删除出错或服务异常 | 取消确认后再次尝试删除 |

**小节来源**
- [apps/web/src/pages/Practice.tsx:100-180](../apps/web/src/pages/Practice.tsx#L100-L180)
- [apps/web/src/pages/Ask.tsx:120-200](../apps/web/src/pages/Ask.tsx#L120-L200)
- [apps/web/src/pages/WordReview.tsx:1-120](../apps/web/src/pages/WordReview.tsx#L1-L120)
- [apps/web/src/pages/LearningPages.tsx:120-190](../apps/web/src/pages/LearningPages.tsx#L120-L190)
- [apps/web/src/pages/Handbook.tsx:1-80](../apps/web/src/pages/Handbook.tsx#L1-L80)

## 结论

ClearWrite Web 界面对新用户最重要的是先体验“写 → 改 → 懂 → 用”的闭环：

1. 用 Refine 修正真实写作。
2. 用 Express 补全表达能力。
3. 用 Vocabulary 和 Review 把重要表达变成可回忆的知识。
4. 用 Practice 在限定情境中练习主动输出。
5. 用 Ask 把用法问题转化为长期笔记。
6. 最后通过 My learning 验证自己真的学会了，而不只是“曾经看懂”。

记住：工具留给你的是可重复使用的文件和证据，而不是短暂的分数。真正的掌握发生在几天后、换一个场景、没有提示的情况下，你再能写出正确句子的那一刻。

[本节为总结性内容，不包含具体代码实现细节]