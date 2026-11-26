# 用户手册

<cite>
**本文引用的文件**   
- [README.md](../README.md)
- [apps/web/src/App.tsx](../apps/web/src/App.tsx)
- [lib/server/router.mjs](../lib/server/router.mjs)
- [lib/cli/commands/dispatch.mjs](../lib/cli/commands/dispatch.mjs)
- [lib/cli/commands/grammar.mjs](../lib/cli/commands/grammar.mjs)
- [lib/cli/commands/translation.mjs](../lib/cli/commands/translation.mjs)
- [lib/cli/commands/review.mjs](../lib/cli/commands/review.mjs)
- [lib/cli/commands/stats.mjs](../lib/cli/commands/stats.mjs)
- [lib/cli/commands/handbook.mjs](../lib/cli/commands/handbook.mjs)
- [lib/cli/commands/model.mjs](../lib/cli/commands/model.mjs)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构与使用入口](#项目结构与使用入口)
3. [Web 界面导航与页面总览](#web-界面导航与页面总览)
4. [写作：Refine 五层反馈](#写作refine-五层反馈)
5. [表达：Express 中英双向生成](#表达express-中英双向生成)
6. [词汇、收藏词与保存笔记](#词汇收藏词与保存笔记)
7. [间隔重复 Review](#间隔重复review)
8. [Practice 句子练习](#practice-句子练习)
9. [Ask 问答与结构化笔记](#ask-问答与结构化笔记)
10. [My learning 学习档案](#my-learning-学习档案)
11. [Settings 设置](#settings-设置)
12. [CLI 常用命令](#cli-常用命令)
13. [功能关联与工作流](#功能关联与工作流)
14. [常见问题与排错](#常见问题与排错)
15. [结论](#结论)

## 简介
ClearWrite 是一款以“你自己的英语写作”为中心的学习工具。它不要求你另找语料，而是把邮件、消息和文档中的句子变成理解语法、积累词汇、复习表达和生成报告的素材。大部分本地学习记录以 Markdown 文件和 SQLite 数据库的形式保存在本机；在线模型只在请求语言任务时被调用。

从整体使用目标看，ClearWrite 希望你完成以下闭环：写出草稿 → 通过 Refine 理解错误 → 将关键点保存到 Review log → 通过 Express/Vocabulary 扩展表达 → 在 Practice 中主动输出 → 用 Review 进行间隔回忆 → 用 Handbook 和 My learning 检查证据，而不是只看分数。

**Section sources**
- [README.md:10-30](../README.md#L10-L30)
- [README.md:45-62](../README.md#L45-L62)

## 项目结构与使用入口
ClearWrite 提供三种使用方式：

| 入口 | 启动方式或来源 | 适合场景 |
|---|---|---|
| Web 界面（桌面） | `npm run web:start` | 日常学习、可视化报告、完整功能 |
| CLI 命令行 | `node igt.mjs` | 终端习惯、快速查句或翻译、复习和统计 |
| Android 开发应用 | ADB 连接到运行 ClearWrite 的计算机 | 手机端原生界面、离线草稿、系统分享 |

三端共享同一套学习记录和模型配置。Android 客户端与桌面 Web 界面是独立应用，不是同一个页面在不同设备上的复制品。

```mermaid
flowchart TD
    Start["开始使用 ClearWrite"] --> ChooseForm{"选择使用入口"}
    ChooseForm -->|"网页"| WebApp["Web 界面<br/>Refine / Express / Vocabulary / Review / Practice / Ask / My learning / Settings"]
    ChooseForm -->|"命令行"| CLI["CLI 终端<br/>/grammar /translate /quiz /review /stats /handbook /model"]
    ChooseForm -->|"安卓开发模式"| Android["Android 界面<br/>Today / Write / Ask / Words / Practice / My learning / Settings"]
    WebApp --> Server["ClearWrite 服务端"]
    CLI --> Server
    Android --> Server
    Server --> DB["本地记录<br/>Markdown / SQLite"]
```

**Diagram sources**
- [README.md:141-160](../README.md#L141-L160)
- [apps/web/src/App.tsx:25-52](../apps/web/src/App.tsx#L25-L52)

**Section sources**
- [README.md:132-160](../README.md#L132-L160)
- [apps/web/src/App.tsx:25-52](../apps/web/src/App.tsx#L25-L52)

## Web 界面导航与页面总览
Web 界面的主导航分为两部分：

- **Writing 分组**：Refine、Express。
- **主要按钮**：Vocabulary、Review、Saved words、Practice、Ask、Handbook、Learning reports、Model settings。

默认打开页面是 Refine；浏览器 URL 的 hash 会决定当前页面。部分页面具有特殊视图：
- “Ask”可以切换为 Saved notes 视图。
- “Dashboard”可进入 Practice log。
- “Vocabulary Library”“Handbook”“Learning reports”和部分 Saved notes 页面支持滚动导航。

典型操作步骤：
1. 打开 Web 界面。
2. 在顶部菜单中选择 Writing → Refine 或 Writing → Express。
3. 点击 Vocabulary 查看词汇，或点击 Review 开始复习。
4. 使用 Settings 设置模型和 Markdown 文件位置。
5. 在 My learning 下的 Dashboard 查看总览，再跳转到 Handbook 或 Learning reports。

常见误用：
- 不要只靠首页标题判断功能：不同 URL 参数可能改变视图。
- 在 Ask 中，默认是问答视图；要查看保存笔记需要进入 Notes 视图。
- Review 只是浏览单词不会自动更新学习记录；只有提交评分或回答才会写数据。

**Section sources**
- [apps/web/src/App.tsx:25-52](../apps/web/src/App.tsx#L25-L52)
- [apps/web/src/App.tsx:107-141](../apps/web/src/App.tsx#L107-L141)
- [apps/web/src/App.tsx:147-165](../apps/web/src/App.tsx#L147-L165)

## 写作：Refine 五层反馈
Writing → Refine 接受单句、段落、编号列表或项目符号列表。它会把一条英文输入分成五个信息层次，帮助你从“被改过”走到“知道为什么要这样改”。

### 五层反馈结构
| 层级 | 含义 | 使用方式 |
|---|---|---|
| Evaluate | 整体评估 | 先看 AI 是否认为意思清楚、需要哪些改动 |
| Correction | 必要修改 | 保留原意且必需的改动 |
| More natural | 更自然表达 | 可选优化，语气和母语用法可能更好，但不一定必须 |
| Why | 诊断说明 | 按错误类型解释为什么修正 |
| Tips | 记忆提示 | 帮助你在类似场景中记住规则 |

### 操作步骤
1. 进入 Writing → Refine。
2. 粘贴需要检查的句子或段落。
3. 阅读 Evaluate 了解全局问题。
4. 先关注 Correction，再对比 More natural 了解母语式表达。
5. 阅读 Why 对应每个诊断类型。
6. 用 Tips 作为下次遇到同类问题的提醒。
7. 如需深入，可以在反馈下方继续提问。
8. 只有明确保存结果才会产生学习记录。

### 典型输入输出示例
- 输入：一封邮件结尾中使用不当的不定式和介词搭配，例如 `I am looking forward to meet you at next Friday and discuss about the details.`
- 预期处理：
  - Correction 可能把不定式改为动名词，并去掉冗余的时间介词。
  - More natural 提供更口语化、更适合作邮件结尾的表达。
  - Why 分别解释 `look forward to doing`、时间短语前不加介词，以及及物动词 `discuss` 后面不需要 `about`。
  - Tips 总结这些容易混淆的搭配。

### 注意事项
- 生成反馈本身不写入学习记录。
- 只有 Save to review log 才会产生复习卡片和 Handbook 条目。
- 页面支持选中任意英文文本进行就地查询，但查找行为不属于 Refine 的核心流程。
- 可以继续追问，直到规则解释对你有意义为止。

**Section sources**
- [README.md:62-103](../README.md#L62-L103)
- [lib/cli/commands/grammar.mjs:11-75](../lib/cli/commands/grammar.mjs#L11-L75)

## 表达：Express 中英双向生成
Writing → Express 解决两类问题：
- 你知道中文意思，但不知道怎么用自然英文表达。
- 你看到同事的回信或不熟悉的英文，不确定其含义和隐含语气。

### 支持的表达方向
| 输入语言 | 输出内容 | 典型用途 |
|---|---|---|
| 中文 | 自然英文 + 用语说明 | 写邮件、聊天、工作汇报前的措辞准备 |
| 英文 | 中文解释和语境分析 | 阅读理解、确认对方语气和意图 |

### 操作步骤
1. 进入 Writing → Express。
2. 中文到英文时，描述你要表达的意思，并可补充对象、关系、正式程度等语境。
3. 英文到中文时，粘贴待理解的段落。
4. 比较生成的英文表达与你原有思路的差异。
5. 必要时把相关词汇加入 Vocabulary，并把改写点放进下一次 Practice。

### 典型输入输出示例
- 中文输入：想问同事能否把会议挪到周五，并要求语气礼貌。
- 期望输出：一句可用于工作沟通的英文表达，并附带词语选择说明。
- 反向输入：一段同事的英文回复。
- 期望输出：中文释义和隐含语气提示，避免把中性回复误判为拒绝。

### 注意事项
- 两个方向的本质都是语言转换和语境说明，不同于 Grammar Refine 的错误诊断。
- 如果最终目标是长期记忆某个表达，仍需显式加入 Vocabulary 或 Review log。

**Section sources**
- [README.md:103-116](../README.md#L103-L116)
- [lib/cli/commands/translation.mjs:7-66](../lib/cli/commands/translation.mjs#L7-L66)

## 词汇、收藏词与保存笔记
### Vocabulary 查询
Vocabulary 接受英文短语（如 `follow up on`）或中文表达（如“跟进”），显示释义、例句和常见搭配，然后由你决定是否保存。它适合“先查后记”，避免随意收藏大量低频词条。

### Saved Words 收藏库
Saved Words 是可搜索的 Markdown 词条库。你可以：
- 按关键词搜索。
- 查看词条详情。
- 直接从收藏词进入 Review。

### Saved Notes 保存笔记
Ask 的答案可以单独保存，也可以把一个对话整段整理成带有标题、类别和标签的结构化 Markdown 笔记。Saved notes 支持搜索、分类过滤、主题过滤，以及以已有笔记为上下文发起新讨论；原始笔记不会被覆盖。

### 操作步骤
1. 使用 Vocabulary 查询一个短语。
2. 阅读释义和例句后再保存。
3. 在 Saved words 中搜索已保存词条。
4. 对词条使用 Review 进行回忆测试。
5. 在 Ask 中先获得解释，再将重要内容保存为笔记。
6. 日后用 Saved notes 检索旧笔记，并以它作为新问题的背景。

### 常见误用
- 不要把“查过”等同于“记住”：Vocabulary 查询不等于掌握。
- 不要在收藏前先忽略例句；例句能帮助判断短语是否能进入你的主动表达。
- 不要在 Saved notes 里直接编辑引用原文的对话，除非你想替换该条笔记。

**Section sources**
- [README.md:116-141](../README.md#L116-L141)
- [apps/web/src/App.tsx:155-165](../apps/web/src/App.tsx#L155-L165)

## 间隔重复 Review
Review 强调“先回忆，再核对”。它不是词典浏览，也不是被动朗读。每次呈现一张卡片，你先尝试说出英文表达，再看答案，最后按自己的回忆难度给出 Again、Hard、Good 或 Easy。

### 核心机制
- 提示优先于答案：例如 IPA 需要时才展示。
- 拼写比对与主观评分分开记录。
- 再次选择 Again 会让卡片在本轮末尾再次出现。
- 提交评分后才会更新学习记录和学习日程。
- 仅浏览收藏词不会修改复习计划。

### 操作步骤
1. 打开 Review 或使用 `/word`、`/word review`。
2. 先看线索，尽力回忆英文表达。
3. 按键显示答案。
4. 按下正确与否判定。
5. 按实际回忆体验选择 Again / Hard / Good / Easy。
6. 若需要听发音，可使用音频功能。
7. 若卡片仍让你困惑，可选择删除本张复习卡片，但原来已收藏的词汇不会因此消失。

### 典型输入输出示例
- 屏幕显示：词条、词性、释义、例句。
- 用户输入：尝试写出对应的英文单词或短语。
- 系统返回：是否正确，并根据评分给出下次复习间隔，如“本轮末尾”“n 天后”。

```mermaid
flowchart TD
    Start["查看复习卡片"] --> Recall["先回忆英文表达"]
    Recall --> Reveal["显示答案"]
    Reveal --> SelfRate{"自己评价回忆难度"}
    SelfRate --> Again["Again：本轮末尾再练"]
    SelfRate --> Hard["Hard：回忆困难"]
    SelfRate --> Good["Good：正常回忆成功"]
    SelfRate --> Easy["Easy：轻松掌握"]
    Again --> Next["调度下一次复习"]
    Hard --> Next
    Good --> Next
    Easy --> Next
```

**Diagram sources**
- [lib/cli/commands/review.mjs:46-183](../lib/cli/commands/review.mjs#L46-L183)
- [README.md:116-141](../README.md#L116-L141)

**Section sources**
- [lib/cli/commands/review.mjs:46-183](../lib/cli/commands/review.mjs#L46-L183)
- [README.md:116-141](../README.md#L116-L141)

## Practice 句子练习
Practice 训练的是“从意义到句子”的主动输出，而不是单纯选择题识别。题目来自本地题库，因此开启一次练习不一定依赖你的历史数据，也不会实时生成题目。

### 可选参数
- 题目数量：3、5、10 题。
- 难度：easy、standard、challenge。
- 情境过滤：home、dining、shopping、entertainment、social、health、work、transit、travel、services，或全部。
- CLI 还支持 `--style casual|neutral|formal`。

### 三步渐进提示
1. Simple hint：简单提示。
2. Intermediate hint：中间提示。
3. Complete pattern：完整句型，但仍要求你填写具体内容。

### 提交流程
1. 先独立完成英文句子。
2. 卡住时逐步打开提示。
3. 提交后得到反馈和参考答案。
4. 不同表达只要传达原意即可，不要求完全一致。
5. 系统在 Overview → Practice log 中记录是否借助了提示，方便以后重练隐藏提示后的版本。

### 操作步骤
1. 选择题目数量和难度。
2. 如果需要，根据即将出行或开会选择 Work 或 Travel。
3. 先写自己的答案。
4. 分步查看 Simple、Intermediate、Complete pattern。
5. 提交并与参考答案和点评对照。
6. 在 Overview 的 Practice log 检查是否需要重新练习。

### 常见误用
- 不要一上来就看完整句型；那会降低主动回忆的效果。
- 不要因为提示就认为自己已经能独立输出；Practice log 会保留是否使用提示的记录。
- 不要只复制参考答案；重点应是对比差异并理解推荐表达。

**Section sources**
- [README.md:141-158](../README.md#L141-L158)

## Ask 问答与结构化笔记
Ask 适合走完一个用法疑问的处理全过程：提出问题、看例子、把自己写的句子放进同一对话校验，并最终保存成可检索的笔记。

### Answer Language 与 Note Language 分离
- Answer Language：决定回答时使用哪种语言解释。
- Note Language：决定保存为 Markdown 笔记时用什么语言汇总。

这意味着你可以用中文理解解释，再用英文整理成一个便于将来查阅和练习的笔记。

### 操作流程
1. 提出一个具体用法问题。
2. 要求为对比项提供例句。
3. 把自己的句子贴进同一条对话验证。
4. 根据需要切换到 Notes 视图查看已保存内容。
5. 保存单个答案，或者把整个对话整理成带标题、类别和标签的笔记。
6. 以后用关键字、类别或主题过滤已保存笔记。
7. 以某条旧笔记为上下文发起新问题；旧笔记不会被自动修改。

### 典型输入输出示例
- 问题：`follow up on the proposal` 与 `follow up with Alex` 的区别？
- 期望输出：语义区别、常用场景、两个句子的自然例句。
- 用户后续输入：自己写的包含这两个搭配的邮件句。
- 保存输出：一条英文总结笔记，用于未来写作参考。

### 注意事项
- 单个回答和整段对话都可以保存，但保存前应先确认定位清晰。
- 搜索、分类、主题过滤只作用于已保存笔记，不会改变 Ask 的原生会话状态。
- 保存笔记的目的是建立个人第二语法书，不是为了复制未加思考的聊天记录。

**Section sources**
- [README.md:116-141](../README.md#L116-L141)

## My learning 学习档案
My learning 不是虚构的成就面板，而是基于你真实学习记录的档案聚合。它包括：
- Overview：材料库存、近期表现、趋势、错误分布、优先级和 Practice log。
- Saved words：收藏词管理入口之一。
- Saved notes：Ask 保存的结构化笔记。
- Handbook：按时间、关键词、错误类型筛选的已保存 Refine 检查。
- Learning reports：Coach 报告，可从指定时间段和数据源生成证据型诊断。

### 各子页面的使用方法
| 子页面 | 用途 | 关键动作 |
|---|---|---|
| Overview | 查看一段时间做了什么、哪里出错最多 | 下载记录、下钻到 Handbook 或 Practice log |
| Saved words | 管理和复习词汇 | 搜索、查看详情、进入 Review |
| Saved notes | 搜索个人笔记 | 过滤类别和主题，以旧笔记为新问题上下文 |
| Handbook | 批量回顾某一类纠错 | 选择时间、关键词、错误类型、是否有诊断 |
| Learning reports | 生成 Coach 报告 | 选时间窗口和报告语言，保存或下载 Markdown |

### 证据边界
- 单个 AI 纠错、单个有提示的答案或一次自我评分，不足以证明持久掌握。
- Learning reports 只评估你有记录支撑的能力。
- No diagnosed mistakes（没有诊断出的错误）表示检查中没有发现可诊断错误，不代表句子绝对无误。
- Handbook 来源于你保存过的 Refine 结果，不是后台悄悄统计所有历史。

### 操作步骤
1. 进入 Overview，先看库存和活动量。
2. 从错误或优先级入手跳转到 Handbook 或 Practice log。
3. 打开 Saved notes 查看 Ask 的输出。
4. 用 Saved words 直接进入词汇复习。
5. 在 Learning reports 中选择时间和语言，生成教练报告。
6. 保存报告 Markdown，以便以后复查。

**Section sources**
- [README.md:141-160](../README.md#L141-L160)

## Settings 设置
Settings 负责让“工具如何运行”不打扰你“怎么学语言”。核心内容包括：

### 模型配置
- 可为多个命名配置文件定义不同的提供方、端点、凭据和模型 ID。
- Web 端支持为 Writing、Translation、Word lookup、Practice、Coach、Ask 单独选择模型，并在浏览器中记住上次选择。
- CLI 通过 `/model add`、`/model list`、`/model <task> name`、`/model <task> reset` 管理任务分配。
- 公共任务包括 grammar、translation、word、practice、text、ask、chat、coach。

### 最佳实践
- 高频、结构化任务如 Refine 可指向本地模型以降低联网成本。
- 推理较强的任务如 Ask 和 Coach 可指向更强的在线模型。
- Web 和 CLI 共享配置，但任务分配各自维护，不会互相覆盖。

### Markdown 文件位置
你可以设置词汇、纠错、笔记、Practice log 和报告的保存路径，也可设置 Obsidian vault。

### Selection lookup 就地查词
在任何页面选中英文或中文文本后，可以直接查询，不用跳转页面。

### 可选音频 TTS
- 支持单词朗读和聊天语音。
- 基于本地 OpenAI 兼容的 `/v1/audio/speech` 服务。
- 应用不录制也不评测你的发音。

### 操作步骤
1. 进入 Settings。
2. 添加或选择模型配置文件。
3. 设置各任务使用的模型，或保持默认。
4. 设置 Markdown 文件位置和 Obsidian vault。
5. 启用 Selection lookup。
6. 如需朗读，配置 TTS 服务地址或侧车进程。

**Section sources**
- [README.md:158-180](../README.md#L158-L180)

## CLI 常用命令
CLI 以交互式终端为主，普通文本按语言和任务分发；命令以斜杠开头。

### `/grammar`
- 作用：对输入的英文句子进行语法诊断和五层反馈。
- 输入：英文句子或段落。
- 输出：诊断结果，随后询问是否保存到 Review log。
- 典型选项：无固定短选项，但可通过标准交互取消或结束。
- 副作用：只有选择保存才写入学习记录。

### `/translate`
- 作用：中文↔英文表达转换。
- 自动方向：主要是中文则译为英文；主要是英文则译为中文。
- 输出：源语言、目标翻译、附加说明。
- 副作用：不自动创建复习卡片。

### `/quiz`
- 作用：打开句子练习流程。
- 说明：CLI 的 quiz 子程序主要用于格式化反馈；实际的题目数量、难度和情境逻辑集中在 Practice 命令中。
- 建议用法：直接使用 `/practice` 控制练习题。

### `/practice`
- 作用：执行本地题库驱动的渐进式句子练习。
- 可选参数：题目数、难度、风格等（Web 端另有更多情境过滤）。
- 输出：题目、渐进提示、参考答案和评估。
- 副作用：练习尝试会写入数据库，便于 Overview 和 Learning reports 使用。

### `/review`
- 作用：按间隔重复策略复习词汇。
- 输入：数字控制题目数，或直接触发 SRS 会话。
- 评分：Again / Hard / Good / Easy。
- 副作用：提交评分后会记录复习结果与下次到期时间。

### `/stats`
- 作用：查看学习总览和今日学习建议。
- 别名：`/st`。
- 行为：默认进入概述逻辑；`/today` 会结合当日学习和待复习词汇给出短练习建议。

### `/handbook`
- 作用：浏览已保存的 Grammar 检查结果。
- 常用参数：
  - `--days 0..3650`：时间窗口，默认 90 天；0 表示全部。
  - `--search "text"`：在已保存文本和反馈中搜索。
  - `--type "Articles"`：按确切错误类型筛选。
  - `--diagnosis all|with|none`：全部、有诊断、没有诊断。
  - `--limit 1..100`、`--offset 0`：分页控制。
- 重要提示：此命令只浏览保存的记录，不生成新的报告。

### `/model`
- 作用：配置和管理 CLI 使用的模型。
- 常用操作：
  - `/model add`：打开 Web 模型设置页。
  - `/model list`：列出共享模型和任务分配。
  - `/model <task> name`：为指定任务选择模型。
  - `/model <task> reset`：恢复任务默认模型。
- 可分配任务：default、grammar、translation、word、practice、text、ask、chat、coach。

### 常见误用
- 不要假设所有 CLI 子命令都有完整 GUI 参数；复杂过滤建议在 Web 端使用。
- `/grammar` 不会自动记录结果；需要显式保存。
- `/handbook --diagnosis none` 不等于“所有句子都正确”，只表示保存的诊断结果中没有诊断出错误。
- `/model add` 会在找不到 Web 前端构建产物时自动尝试构建。

**Section sources**
- [lib/cli/commands/grammar.mjs:11-75](../lib/cli/commands/grammar.mjs#L11-L75)
- [lib/cli/commands/translation.mjs:7-66](../lib/cli/commands/translation.mjs#L7-L66)
- [lib/cli/commands/quiz.mjs:1-97](../lib/cli/commands/quiz.mjs#L1-L97)
- [lib/cli/commands/review.mjs:46-183](../lib/cli/commands/review.mjs#L46-L183)
- [lib/cli/commands/stats.mjs:1-57](../lib/cli/commands/stats.mjs#L1-L57)
- [lib/cli/commands/handbook.mjs:1-88](../lib/cli/commands/handbook.mjs#L1-L88)
- [lib/cli/commands/model.mjs:1-91](../lib/cli/commands/model.mjs#L1-L91)
- [lib/cli/commands/dispatch.mjs:58-200](../lib/cli/commands/dispatch.mjs#L58-L200)

## 功能关联与工作流
ClearWrite 的各个模块共同服务于同一个学习目标：让“当时看懂”变成“需要时能用”。

```mermaid
sequenceDiagram
    participant User as "用户"
    participant Writing as "Writing → Refine"
    participant Record as "Review log"
    participant Vocab as "Vocabulary"
    participant Express as "Writing → Express"
    participant Practice as "Practice"
    participant Review as "Review"
    participant Archive as "Handbook / My learning"

    User->>Writing: "粘贴英文草稿"
    Writing->>User: "Evaluate / Correction / More natural / Why / Tips"
    User->>Record: "保存检查结果"
    Record->>Archive: "成为 Handbook 证据"
    User->>Vocab: "查词并收藏"
    User->>Express: "从中英角度表达同一情境"
    User->>Practice: "在限定情境中主动造句"
    User->>Review: "间隔回忆已收藏词"
    Archive-->>User: "Overview / Learning reports 基于真实记录"
```

**Diagram sources**
- [README.md:62-180](../README.md#L62-L180)
- [apps/web/src/App.tsx:25-52](../apps/web/src/App.tsx#L25-L52)
- [lib/cli/commands/handbook.mjs:1-88](../lib/cli/commands/handbook.mjs#L1-L88)

### 关键关联说明
- Handbook 数据来源是 Refine 检查结果：未被保存的生成结果不会凭空出现在 Handbook。
- Learning reports 的数据基础是真实的 Refine 检查、Practice 尝试和 Review 评分，而不是空泛能力估算。
- Vocab 是收藏入口，Review 是回忆出口；二者由不同存储驱动，不应混为一谈。
- Ask 的 Saved notes 是可搜索的个人知识库，但不是自动化的语法诊断引擎。

**Section sources**
- [README.md:62-180](../README.md#L62-L180)

## 常见问题与排错
### 网络连接或 API 限制
- 现象：提示 API limit reached、配额超限、资源耗尽或 429 错误。
- 原因：使用了在线 LLM 提供方，并达到限流阈值。
- 处理：稍后重试，或为高频任务改用本地模型。

### Review 卡片没有下一次复习时间
- 现象：评分后看不到清晰的下次复习间隔提示。
- 原因：可能尚未成功提交评分，或当前仅浏览词汇。
- 处理：明确输入 Again/Hard/Good/Easy，确保提交成功。

### `/handbook` 查不到任何结果
- 现象：显示没有匹配的检查和未分类记录。
- 原因：保存的来源缺少可识别标记、日期不可定位，或未保存过 Grammar 结果。
- 处理：缩小筛选范围，增大 `--days`，或使用 `--offset` 翻页。

### 新建模型无法立即生效
- 现象：CLI 仍使用旧模型。
- 原因：Web 端修改尚未同步，或 CLI 缓存的状态未刷新。
- 处理：使用 `/model list` 确认，或在 UI 中重新选择并保存。

### 学习记录未保存
- 现象：Refine 有结果但没有进入 Report 或 Handbook。
- 原因：用户拒绝了保存邀请，或只查看了翻译和查询。
- 处理：在 `/grammar` 中确认保存，或在 Web 界面点击 Save to review log。

### TTS 音频无法播放
- 现象：点击朗读或语音没有声音。
- 原因：本地 OpenAI 兼容 `/v1/audio/speech` 服务未配置或不可达。
- 处理：检查 Settings 中的 TTS 配置；ClearWrite 本身不录音或评测发音。

### 服务器请求体过大
- 现象：上传或粘贴大文本时报错。
- 原因：服务端限制请求体超过 2 MB。
- 处理：缩短输入或分段发送。

**Section sources**
- [lib/cli/commands/grammar.mjs:25-47](../lib/cli/commands/grammar.mjs#L25-L47)
- [lib/cli/commands/translation.mjs:23-47](../lib/cli/commands/translation.mjs#L23-L47)
- [lib/cli/commands/handbook.mjs:61-88](../lib/cli/commands/handbook.mjs#L61-L88)
- [lib/server/router.mjs:22-99](../lib/server/router.mjs#L22-L99)
- [README.md:158-180](../README.md#L158-L180)

## 结论
ClearWrite 的设计重点是“你的句子、你的记录、你可带回的真实能力”。  
- Refine 帮你理解为什么错了。  
- Express 帮你补上中英文之间的表达缺口。  
- Vocabulary 和 Review 把短暂记忆转化为可间隔召回的记忆。  
- Practice 强迫你从意义写出句子。  
- Ask 把碎片问题变成结构化笔记。  
- Handbook 和 My learning 用证据告诉你真正缺什么，而不是给你一个虚幻的完美分数。  

正确使用它们的关键在于：**多动手输出、少被动浏览；保存真正有用的纠正；定期用 Evidence 验证进步。**