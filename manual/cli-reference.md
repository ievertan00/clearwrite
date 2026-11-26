# CLI 命令行使用参考

<cite>
**本文引用的文件**
- [README.md](../README.md)
- [package.json](../package.json)
- [igt.mjs](../igt.mjs)
- [apps/local/server.mjs](../apps/local/server.mjs)
- [lib/cli/commands/registry.mjs](../lib/cli/commands/registry.mjs)
- [lib/cli/commands/dispatch.mjs](../lib/cli/commands/dispatch.mjs)
- [lib/cli/commands/help.mjs](../lib/cli/commands/help.mjs)
- [lib/cli/commands/grammar.mjs](../lib/cli/commands/grammar.mjs)
- [lib/cli/commands/translation.mjs](../lib/cli/commands/translation.mjs)
- [lib/cli/commands/listen.mjs](../lib/cli/commands/listen.mjs)
- [lib/cli/commands/render.mjs](../lib/cli/commands/render.mjs)
- [lib/cli/commands/model.mjs](../lib/cli/commands/model.mjs)
- [lib/cli/commands/chat.mjs](../lib/cli/commands/chat.mjs)
- [lib/cli/commands/review.mjs](../lib/cli/commands/review.mjs)
- [lib/cli/commands/quiz.mjs](../lib/cli/commands/quiz.mjs)
- [lib/cli/commands/learning.mjs](../lib/cli/commands/learning.mjs)
- [lib/cli/commands/stats.mjs](../lib/cli/commands/stats.mjs)
- [lib/cli/server-manager.mjs](../lib/cli/server-manager.mjs)
- [lib/shared/config-loader.mjs](../lib/shared/config-loader.mjs)
</cite>

## 目录
1. [简介](#简介)
2. [如何运行 IGT CLI](#如何运行-igt-cli)
3. [通用语法与交互模式](#通用语法与交互模式)
4. [命令分组参考](#命令分组参考)
5. [CLI 与 Web/Mobile 的关系](#cli-与-webmobile-的关系)
6. [环境变量与配置文件](#环境变量与配置文件)
7. [排错要点](#排错要点)
8. [快速速查表](#快速速查表)

## 简介
ClearWrite 的 IGT CLI 是一个面向终端、脚本和自动化流程的学习工具入口。它的主要职责是：

- 在交互式模式下接收英文句子，调用后端做语法检查和润色。
- 通过中文语义自动选择中译英或英译中方向进行翻译。
- 启动练习、复习、统计、手册、学习概览等命令。
- 管理语言模型配置、对话语音和本地音频播放。
- 复用 ClearWrite 的后端 API、本地 SQLite 数据库、Markdown 学习记录以及共享的模型配置。

IGT 不是简单的网页包装器；它会在当前进程里启动 ClearWrite Local Runtime，再通过 `api-client` 调用后端服务。Web/Mobile、Android 开发模式和 CLI 都依赖同一组学习数据和模型设置，因此同一个错误在不同界面可能得到相似的结果来源，但具体任务模型仍可各自配置。

**本节来源**
- [README.md:190-212](../README.md#L190-L212)
- [package.json:1-10](../package.json#L1-L10)

## 如何运行 IGT CLI

### 入口
项目通过 npm 包声明将 `igt.mjs` 暴露为 `igt` 可执行命令。安装依赖后可以直接用以下命令进入交互界面：

| 目标 | 命令 |
| --- | --- |
| 直接进入交互式 IGT | `node igt.mjs` |
| 仅查看注册命令列表 | `node igt.mjs /help` |
| 查看某个命令的帮助 | `node igt.mjs /help <命令>` |

```mermaid
flowchart TD
    Start["启动 node igt.mjs"] --> LoadConfig["加载 .env 与 igot_config.json"]
    LoadConfig --> StartServer["启动或连接 ClearWrite Local Runtime"]
    StartServer --> Ready{"服务器就绪？"}
    Ready -->|否| Timeout["启动超时或端口不可用"]
    Ready -->|是| Interactive["进入 IGT 交互提示符"]
    Interactive --> Commands["解析 / 命令或直接输入文本"]
    Commands --> Backend["向后端 API 发送请求"]
```

**图示来源**
- [ig m.js:120-180](../ig m.js#L120-L180)
- [server-manager.mjs:40-117](../lib/cli/server-manager.mjs#L40-L117)

**本节来源**
- [package.json:4-8](../package.json#L4-L8)
- [ig m.js:120-180](../ig m.js#L120-L180)
- [server-manager.mjs:1-39](../lib/cli/server-manager.mjs#L1-L39)

## 通用语法与交互模式

### 三种输入方式
| 输入方式 | 行为 | 示例路径 |
| --- | --- | --- |
| 标准输入管道 | 非 `-i` 情况下，CLI 通常会等待交互输入；需要把内容传给子命令时，应优先使用 `/translate`、`/practice`、`/handbook` 等参数的形式。 | `echo "Hello" \| node igt.mjs /translate` |
| 参数 | 多数命令通过 `--key value`、`--flag` 和可选位置参数控制行为。 | `node igt.mjs /handbook --days 30` |
| 交互模式 | 直接运行 `node igt.mjs`，在提示符下输入自然语言或使用 `/命令`。 | `node igt.mjs` |

### 交互模式的基本规则
- 输入英文句子会进入语法检查流程。
- 纯中文内容会被识别为中译英翻译方向。
- 以 `/` 开头的行进入命令模式。
- 可用 `/exit`、`/quit` 或 `Ctrl+C` 退出。
- 支持括号粘贴过滤，方便一次性粘贴多行文本。
- 状态栏会显示已处理数量、模型信息和当前提示。

```mermaid
flowchart TD
    UserInput["用户输入文本或 / 命令"] --> IsSlash{"是否以 / 开头？"}
    IsSlash -->|否| AutoDetect["按中英文倾向自动决定语法或翻译"]
    IsSlash -->|是| Command["解析 / 命令参数并分发到处理器"]
    AutoDetect --> Request["调用后端语法或翻译接口"]
    Command --> Handler["执行对应命令处理器"]
    Request --> Output["输出结构化结果并询问是否保存"]
    Handler --> Output
```

**图示来源**
- [ig m.js:150-200](../ig m.js#L150-L200)
- [dispatch.mjs:120-200](../lib/cli/commands/dispatch.mjs#L120-L200)

**本节来源**
- [ig m.js:1-30](../ig m.js#L1-L30)
- [dispatch.mjs:120-200](../lib/cli/commands/dispatch.mjs#L120-L200)

## 命令分组参考

下面按学习目标组织常用命令。每个命令包含：用途、输入形式、典型输出、适用场景和可复制命令示例。

### 语法检查类
包括 `/grammar`、渲染结果 `/render`、以及由交互输入触发的语法检查流程。

#### `/grammar` — 语法润色与诊断
- **用途**：对英文句子做评估、纠错、更自然表达建议、错误归因和记忆点总结。
- **输入形式**
  - 交互模式：直接输入英文句子。
  - 命令模式：可通过上层调用触发；核心处理器接受待检文本和目标路径上下文。
- **典型输出**
  - “输入”与分隔线。
  - “Evaluate”“Correction”“More natural”“Why”“Remember”。
  - “Save this result to the Review log?”确认提示。
  - 可选择保存后返回 entryId。
  - 可选性能信息：`llm_ms`、`total_ms`。
- **适用场景**
  - 检查邮件、日记、作业中的单句或多句英文。
  - 理解错误的错误类型、严重程度和修改原因。
- **命令示例**
  - `echo "I look forward to meet you" | node igt.mjs /grammar`
  - `cat grammar_input.txt | node igt.mjs /grammar`

**本节来源**
- [grammar.mjs:1-75](../lib/cli/commands/grammar.mjs#L1-L75)

#### `/render` — 渲染检查结果
- **用途**：将语法检查的结构化数据输出为标准章节，适合流水线二次加工。
- **输入形式**
  - 代码层通过结构化数据对象传入。
  - CLI 用户通常不需要直接调用渲染函数，而是由 `/grammar` 或其他模块产出数据结构后消费。
- **典型输出**
  - Evaluate / Correction / More natural / Why / Remember 五个部分。
  - `textDataToMarkdown` 会生成可用于 Markdown 的字符串。
- **适用场景**
  - 自动化报告、日志整理、批量导出。
- **命令示例**
  - 由 `/grammar` 输出结构化数据后再用外部工具转换。

**本节来源**
- [render.mjs:1-105](../lib/cli/commands/render.mjs#L1-L105)

### 翻译类
#### `/translate` — 中英文翻译
- **用途**：根据主体语言自动判断翻译方向，并提供翻译结果和可选备注。
- **输入形式**
  - 位置参数或管道中的文本。
  - 自动检测是否主要为中文。
- **典型输出**
  - “中文 / English” 或 “English / 中文” 标签。
  - 原始输入。
  - 目标翻译。
  - 可选 `notes`。
  - 可选性能指标。
- **适用场景**
  - 快速双语对照。
  - 学习过程中保留源句和目标句。
- **命令示例**
  - `echo "我想问同事能不能把会议挪到周五" | node igt.mjs /translate`
  - `echo "Could you send me the document?" | node igt.mjs /translate`

**本节来源**
- [translation.mjs:1-66](../lib/cli/commands/translation.mjs#L1-L66)
- [README.md:50-70](../README.md#L50-L70)

### 练习与测试类
#### `/practice` — 句子练习
- **用途**：按题号、难度、风格、场景启动本地题目练习，逐步给出提示。
- **输入形式**
  - 位置参数表示题数。
  - `--difficulty easy|standard|challenge`。
  - `--style casual|neutral|formal`。
  - `--context <场景>`。
- **典型输出**
  - 题目、选项或填空。
  - 三级提示：简单提示 → 中级提示 → 完整句型。
  - 参考答案和反馈。
  - 记录尝试次数和提示使用情况。
- **适用场景**
  - 出发前练旅行用语。
  - 面试前练工作场景。
  - 巩固常见错误类型。
- **命令示例**
  - `node igt.mjs /practice --number 5 --difficulty easy`
  - `node igt.mjs /practice --context work-study --style formal`
  - `node igt.mjs /practice sentence 3`

**本节来源**
- [README.md:110-140](../README.md#L110-L140)
- [help.mjs:28-47](../lib/cli/commands/help.mjs#L28-L47)

#### `/quiz` — 练习反馈格式辅助
- **用途**：实现练习答案评分、点评、推荐表达的格式化输出。
- **输入形式**
  - 内部主要被练习流程使用，提供结构化评估数据的展示逻辑。
- **典型输出**
  - 分数、评价等级、“点评”“做得好的地方”“下一步”“推荐表达”。
  - 如有不同参考答案，还会列出“另一种参考答案”。
- **适用场景**
  - 练习自动化打分、报告生成。
- **命令示例**
  - 作为 `/practice` 的一部分被调用。

**本节来源**
- [quiz.mjs:1-97](../lib/cli/commands/quiz.mjs#L1-L97)

### 复习类
#### `/review` — 间隔重复卡片
- **用途**：从词汇复习队列中拉出待复习卡片，先回忆英语表达，再揭示答案并按 Again/Hard/Good/Easy 评分。
- **输入形式**
  - 命令参数指定卡片数量。
  - `--card` 在概念上指向单个卡片操作；当前底层实现默认按批次数启动复习循环。
- **典型输出**
  - 待复习卡片数量。
  - 单词、词性、含义、例句、笔记。
  - “Your answer” 及正确与否标记。
  - 四种评分选项及其下次复习间隔。
  - 会话结束时汇总正确与错误计数。
- **适用场景**
  - 主动回忆已经保存过的词条。
  - 利用 SRS 调度规律安排复习。
- **命令示例**
  - `node igt.mjs /word review 10`
  - `node igt.mjs /review --card`（若封装子命令存在；否则常用 `/word review N`）

**本节来源**
- [review.mjs:1-183](../lib/cli/commands/review.mjs#L1-L183)
- [README.md:80-108](../README.md#L80-L108)

### 学习统计类
#### `/stats` — 学习概况
- **用途**：查看一段时间内的学习记录概览和时间线。
- **输入形式**
  - `--days`：时间窗口，默认约 30 天。
  - `--limit`：时间线条数限制。
  - `--offset`：翻页偏移。
- **典型输出**
  - “Recorded learning activity”。
  - 各类型记录的摘要。
  - “Recent activity” 活动列表。
  - “Grammar focus” 等错误类型线索。
  - 历史覆盖率与未分类说明。
- **适用场景**
  - 每周回顾学了什么。
  - 找出最近的重点语法问题。
- **命令示例**
  - `node igt.mjs /stats --days 30 --limit 20`

**本节来源**
- [stats.mjs:1-57](../lib/cli/commands/stats.mjs#L1-L57)
- [learning.mjs:13-82](../lib/cli/commands/learning.mjs#L13-L82)

#### 与 `/today` 的关系
- `/stats` 与今日学习建议共同帮助用户快速开始复习或练习。
- 当有词汇卡等待复习时，它会引导用户切换到 `/word review`。

**本节来源**
- [stats.mjs:14-57](../lib/cli/commands/stats.mjs#L14-L57)

### 学习手册类
#### `/handbook` — 浏览保存的检查记录
- **用途**：按时间浏览已保存的语法检查结果，支持日期范围、关键词搜索、错误类型筛选和无诊断记录筛选。
- **输入形式**
  - `--days 0..3650`
  - `--search "text"`
  - `--type "Articles"`
  - `--diagnosis all|with|none`
  - `--limit 1..100`
  - `--offset 0`
- **典型输出**
  - Handbook 标题、日期窗口、搜索结果。
  - Original、Correction、More natural、Evaluation、Diagnoses、Remember。
  - 无诊断记录说明。
  - 分页提示。
- **适用场景**
  - 批量回顾某一类语法错误。
  - 检查近期是否还有尚未掌握的问题。
- **命令示例**
  - `node igt.mjs /handbook --days 90 --type Articles`
  - `node igt.mjs /handbook --diagnosis none`
  - `node igt.mjs /handbook --search a book --limit 5`

**本节来源**
- [handbook.mjs:1-88](../lib/cli/commands/handbook.mjs#L1-L88)
- [help.mjs:47-62](../lib/cli/commands/help.mjs#L47-L62)

### 学习概览与分析类
#### `/coach` — 错误规律分析
- **用途**：分析保存的语法检查中的重复错误模式，并可请求 AI 解释特定错误类型的原因和语法规则。
- **输入形式**
  - `--days`
  - `--type "Mistake type"`
  - `--refresh`
  - `--help`
- **典型输出**
  - 总检查数和覆盖范围。
  - 重复错误类型、受影响检查数、观察次数。
  - 错误类型解释、可能原因、语法规则、保存示例。
- **适用场景**
  - 发现反复出现的语法习惯。
  - 把具体错误转化为可复习的语法规则。
- **命令示例**
  - `node igt.mjs /coach --days 90`
  - `node igt.mjs /coach --type Articles`
  - `node igt.mjs /coach --type Articles --refresh`

**本节来源**
- [learning.mjs:13-64](../lib/cli/commands/learning.mjs#L13-L64)
- [help.mjs:39-47](../lib/cli/commands/help.mjs#L39-L47)

### 模型与配置类
#### `/model` — 切换语言模型
- **用途**：添加模型配置、查看共享模型、为任务分配 CLI 使用的模型、重置任务默认值。
- **输入形式**
  - `add`：打开 Web 模型设置页并在浏览器中选择、保存模型。
  - `list`：列出所有模型和任务分配。
  - `<task> <profile id or name>`：为任务指定模型。
  - `<task> reset`：恢复任务默认模型。
  - 任务包括 default、grammar、translation、word、practice、text、ask、chat、coach。
- **典型输出**
  - 共享模型列表。
  - CLI 任务模型分配表。
  - 任务模型设定结果。
- **适用场景**
  - 高频结构化任务使用本地 Ollama。
  - Ask、Coach 等推理密集任务使用更强模型。
- **命令示例**
  - `node igt.mjs /model add`
  - `node igt.mjs /model list`
  - `node igt.mjs /model grammar gemma4:12b`
  - `node igt.mjs /model chat reset`

**本节来源**
- [model.mjs:1-91](../lib/cli/commands/model.mjs#L1-L91)
- [README.md:164-189](../README.md#L164-L189)

### 对话类
#### `/chat` — 英语对话
- **用途**：进行非持久化的英语对话练习；每次回复会附带温和的纠错。
- **输入形式**
  - 逐轮自然语言对话。
  - `/voice on/off/status`：控制聊天语音。
  - `/listen`：朗读上一段英语。
  - `/exit`、`/quit`、`/q`：结束对话。
- **典型输出**
  - `[partner]` 回复。
  - 修正列表：原片段、修正片段、简短说明。
  - 可选语音播放。
  - 可选性能信息和所用模型。
- **适用场景**
  - 练习自然对话。
  - 在实际表达前先口语演练。
- **命令示例**
  - `node igt.mjs /chat`
  - `node igt.mjs /chat` 然后在对话中输入 `/voice on`

**本节来源**
- [chat.mjs:1-104](../lib/cli/commands/chat.mjs#L1-L104)

### 音频与语音类
#### `/listen` — 播放音频
- **用途**：朗读最近一次检查、翻译或查词产生的英语表达。
- **输入形式**
  - 可选参数文本；若无参数则取最后一次记住的英语。
  - `--stop` 停止正在播放的音频。
- **典型输出**
  - “Listen, then repeat aloud.”。
  - 播放失败时输出可用性和错误信息。
- **适用场景**
  - 听力跟读。
  - 配合 `/grammar`、`/translate`、查词一起练习发音。
- **命令示例**
  - `node igt.mjs /listen`
  - `node igt.mjs /listen Listen then repeat aloud`
  - `node igt.mjs /listen --stop`

#### `/voice` — 控制聊天语音
- **用途**：查看、开启或关闭聊天自动朗读。
- **输入形式**
  - `on`、`off`、`status`。
- **典型输出**
  - Chat voice on / off 状态。
- **命令示例**
  - `node igt.mjs /voice on`
  - `node igt.mjs /voice off`
  - `node igt.mjs /voice status`

**本节来源**
- [listen.mjs:1-36](../lib/cli/commands/listen.mjs#L1-L36)
- [chat.mjs:74-104](../lib/cli/commands/chat.mjs#L74-L104)

## CLI 与 Web/Mobile 的关系

| 维度 | 关系 |
| --- | --- |
| 后端 API | CLI 与 Web/Mobile 共用 Local Runtime 提供的 API 路由。 |
| 学习数据 | 词汇、语法检查记录、练习日志、统计数据存储在相同的本地 SQLite 数据库中。 |
| Markdown 材料 | 查词典、修订记录、问答笔记、练习文件保存在本地 Markdown，可配置到 Obsidian vault。 |
| 模型配置 | Web 和 CLI 共享保存的模型配置，但 CLI 使用 `IGT_CLI_MODELS` 所在环境进行任务模型分配，避免覆盖浏览器配置。 |
| 结果来源 | 语法、翻译、对话、练习评估等都由配置的 LLM 生成，所以网络可用性、API 限流、模型选择直接影响输出质量。 |
| 隐私设计 | ClearWrite 强调本地运行，大多数学习材料以 Markdown 为主；LLM 请求本身仍发送到所选云端或本地代理。 |

```mermaid
graph TB
    User["用户"] --> Cli["igt CLI"]
    User --> Web["Web 界面"]
    User --> Mobile["移动端或 Android 应用"]
    Cli --> ApiClient["api-client"]
    Web --> ApiClient
    Mobile --> ApiClient
    ApiClient --> Server["Local Runtime 后端 API"]
    Server --> Llm["语言模型提供者"]
    Server --> Db["本地 SQLite"]
    Server --> Md["本地 Markdown 文件"]
```

**图示来源**
- [server-manager.mjs:40-117](../lib/cli/server-manager.mjs#L40-L117)
- [config-loader.mjs:70-200](../lib/shared/config-loader.mjs#L70-L200)
- [README.md:190-212](../README.md#L190-L212)

**本节来源**
- [README.md:164-212](../README.md#L164-L212)
- [server-manager.mjs:1-39](../lib/cli/server-manager.mjs#L1-L39)

## 环境变量与配置文件

### 关键配置文件
| 文件 | 作用 |
| --- | --- |
| `.env` | API Key、端口、路径、主题、模型名、TTS 端点、数据目录等运行时变量。 |
| `igt_config.json` | 共享配置，包括 LLM 提供商、模型名、Prompt、TTS 配置等，不包含密钥。 |
| `dbPath` | SQLite 数据库文件路径，默认为 `igt_data.db`。 |
| `ReviewPath` | 语法检查结果保存的 Markdown 路径。 |
| `VaultDir` | 可选 Obsidian vault 目录。 |
| `DataDir` | 数据目录，可集中存放数据库和学习 Markdown。 |

### 常用环境变量
| 变量 | 说明 |
| --- | --- |
| `IGT_SERVER_PORT` | IGT 使用的后端服务端口；默认允许系统选择空闲端口。 |
| `IGT_SERVER_HOST` | 绑定主机地址，默认回环地址。 |
| `IGT_DATA_DIR` | 数据目录，影响数据库和学习文件默认位置。 |
| `IGT_DB_PATH` | SQLite 数据库路径。 |
| `IGT_REVIEW_PATH` | 语法检查保存路径。 |
| `IGT_VAULT_DIR` | Obsidian vault 根目录。 |
| `IGT_THEME` | 终端主题。 |
| `IGT_DEFAULT_MODEL` | CLI 默认模型名称。 |
| `IGT_TTS_BASE_URL` | TTS 端点地址。 |
| `IGT_TTS_SIDECAR` | 可选 TTS sidecar 脚本路径。 |
| `GOOGLE_API_KEYS` | Gemini API Key。 |
| `DASHSCOPE_API_KEYS` | Qwen/DashScope API Key。 |
| `DEEPSEEK_API_KEYS` | DeepSeek API Key。 |
| `IGT_CUSTOM_API_KEYS` | 自定义 LLM 提供商 API Key。 |

### 加载顺序
`config-loader` 会：
1. 读取 `.env`。
2. 读取 `igt_config.json`。
3. 合并环境变量映射。
4. 解析默认值和 Vault/DataDir 相关路径。
5. 提供最终配置给 CLI、后端和服务管理器。

**本节来源**
- [config-loader.mjs:1-100](../lib/shared/config-loader.mjs#L1-L100)
- [config-loader.mjs:100-200](../lib/shared/config-loader.mjs#L100-L200)
- [server-manager.mjs:20-40](../lib/cli/server-manager.mjs#L20-L40)

## 排错要点

### 模型不可用或请求失败
**现象**
- 后端返回 429、配额不足、资源耗尽、速率限制错误。
- Web/Mobile 同样无法获得预期翻译或解释。

**排查**
- 检查所选模型的 API Key、Endpoint、模型名是否正确。
- 检查 `.env` 是否加载成功。
- 确认云端服务正常运行，不要只重启 IGT。
- CLI 中可先用 `/model list` 和 `/model <task> reset` 确认任务模型。

**参考位置**
- [/grammar 错误分支](../lib/cli/commands/grammar.mjs#L20-L48)
- [/translate 错误分支](../lib/cli/commands/translation.mjs#L20-L48)
- [/chat 错误分支](../lib/cli/commands/chat.mjs#L30-L64)

### 端口冲突或 Local Runtime 无法启动
**现象**
- 提示启动超时。
- 输出 `Error: Server failed to start` 或 `Error: Server startup timeout`。
- 已有进程占用端口。

**排查**
- 检查是否有多个 IGT 实例同时运行。
- 查看运行锁是否存在且 PID、端口有效。
- 显式设置 `IGT_SERVER_PORT` 测试其他端口。
- 确保旧进程不再监听该端口。

**参考位置**
- [server-manager.mjs:1-39](../lib/cli/server-manager.mjs#L1-L39)
- [server-manager.mjs:40-95](../lib/cli/server-manager.mjs#L40-L95)

### JSON Schema 校验失败
**现象**
- LLM 输出不符合期望结构。
- 语法检查缺少 correction、refine、evaluate、diagnoses 或 remember。
- Coach 或 handbook 出现空字段或格式异常。

**排查**
- 检查 Prompt 配置是否在 `igt_config.json` 中被意外覆盖。
- 使用 `/handbook --diagnosis none` 或较低难度的 `/practice` 先验证基础能力。
- 将复杂推理任务交给专门模型，不要让轻量模型处理全部工作。
- 对自动化流程增加输出校验层，捕获缺失字段和非法数组。

**参考位置**
- [config-loader.mjs:1-40](../lib/shared/config-loader.mjs#L1-L40)
- [render.mjs:25-88](../lib/cli/commands/render.mjs#L25-L88)

### 数据路径找不到或写入失败
**现象**
- `Config file not found`。
- 日志或检查记录保存失败。
- Obsidian vault 或 Markdown 路径不正确。

**排查**
- 确认当前工作目录和 `projectRoot`。
- 检查 `IGT_DATA_DIR`、`IGT_REVIEW_PATH`、`IGT_VAULT_DIR`。
- 确认输出目录可写。
- 检查 `DbPath` 是否指向预期的 SQLite 数据库。

**参考位置**
- [config-loader.mjs:1-20](../lib/shared/config-loader.mjs#L1-L20)
- [config-loader.mjs:130-200](../lib/shared/config-loader.mjs#L130-L200)
- [render.mjs:99-105](../lib/cli/commands/render.mjs#L99-L105)

### 会话状态与旧版本后端不兼容
**现象**
- 启动时报“运行的 Local Runtime 不支持 CLI 模型设置，请在启动 IGT 之前重新启动”。

**排查**
- 重启现有后端 Runtime，使 CLI 能检测到新能力。
- 确认没有残留僵尸进程。

**参考位置**
- [server-manager.mjs:20-39](../lib/cli/server-manager.mjs#L20-L39)

**本节来源**
- [grammar.mjs:20-48](../lib/cli/commands/grammar.mjs#L20-L48)
- [translation.mjs:20-48](../lib/cli/commands/translation.mjs#L20-L48)
- [chat.mjs:30-64](../lib/cli/commands/chat.mjs#L30-L64)
- [server-manager.mjs:40-95](../lib/cli/server-manager.mjs#L40-L95)
- [config-loader.mjs:1-40](../lib/shared/config-loader.mjs#L1-L40)

## 快速速查表

| 类别 | 命令 | 示例 | 输入位置 | 主要输出 |
| --- | --- | --- | --- | --- |
| 语法 | `/grammar` | `node igt.mjs /grammar` | 交互输入或管道 | 评估、纠错、更自然说法、诊断、记忆点 |
| 翻译 | `/translate` | `echo "我想练习翻译" \| node igt.mjs /translate` | 位置参数或管道 | 原文 + 目标翻译 + 备注 |
| 练习 | `/practice` | `node igt.mjs /practice --number 5 --difficulty easy` | 位置参数 + 选项 | 题目、提示、参考答案、反馈 |
| 复习 | `/review` 或 `/word review` | `node igt.mjs /word review 10` | 数量参数 | 卡片、答案、评分、下次间隔 |
| 统计 | `/stats` | `node igt.mjs /stats --days 30` | 选项 | 学习摘要、活动时间线 |
| 手册 | `/handbook` | `node igt.mjs /handbook --type Articles` | 选项 | 保存的检查记录、诊断 |
| 分析 | `/coach` | `node igt.mjs /coach --days 90` | 选项 | 重复错误、AI 解释 |
| 模型 | `/model` | `node igt.mjs /model list` | 子命令 | 模型列表、任务分配 |
| 对话 | `/chat` | `node igt.mjs /chat` | 交互会话 | 对话回复 + 错误纠正 |
| 音频 | `/listen` | `node igt.mjs /listen --stop` | 文本参数 | 语音输出或不可用提示 |
| 渲染 | 由 `/grammar` 等产生 | `/grammar` | 内部数据结构 | 章节化学习结果 |

**本节来源**
- [registry.mjs:1-42](../lib/cli/commands/registry.mjs#L1-L42)
- [dispatch.mjs:85-200](../lib/cli/commands/dispatch.mjs#L85-L200)
- [help.mjs:28-80](../lib/cli/commands/help.mjs#L28-L80)