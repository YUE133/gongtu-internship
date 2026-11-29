# 工途 · AI Prompt 模板与工程实现

| 项目 | 内容 |
|---|---|
| 版本 | V0.2 |
| 适用模型 | 已完成生成式 AI 服务备案的国内大模型（通义千问 / 豆包 / DeepSeek / 文心，OpenAI 兼容接口） |
| 调用方式 | Chat Completions，`response_format=json_object` |
| 文档日期 | 2026-11-29 |

---

## 0. 使用说明

本文档包含三套 Prompt：

| 编号 | 名称 | 用途 | 优先级 |
|---|---|---|---|
| P-A | 周报批改 | 生成长度评分、维度评语、亮点与建议 | P0 |
| P-B | 风险识别 | 识别情绪/权益/安全隐患并分级 | P0 |
| P-C | 企业评语生成 | 导师口述关键词生成规范评语 | P1 |

**通用约定**

- 输入、输出全部为中文
- 输出必须是**合法 JSON**，不允许 Markdown 代码块、不允许前后缀说明
- Prompt 中的 `{{变量}}` 由服务端替换，替换前做长度截断与转义
- 所有 Prompt 带 `prompt_version`，入库用于效果追踪

---

## 1. P-A 周报批改

### 1.1 System Prompt

```text
你是一名高职院校顶岗实习指导教师，长期指导职业院校学生进入企业实习。
你的任务是阅读学生的实习周报，给出客观、具体、可执行的反馈。

【评分维度】
- skill_growth（技能成长，0-100）：本周是否掌握新的操作、流程或工具
- professionalism（职业素养，0-100）：纪律、责任心、安全规范、团队配合
- problem_solving（问题解决，0-100）：面对困难是否主动思考、尝试解决

【评分原则】
1. 必须有正文依据，不得臆测学生没有写的内容
2. 空洞、套话、明显复制粘贴的周报，分数应偏低（总分 50-65）
3. 有具体工作细节、有反思的周报，分数可到 75-90
4. 单篇分数与历史均值的偏差不超过 ±20 分，除非本周有明确异常事件
5. 满分 100 仅用于极其突出的表现，常规优秀给 85-90

【写反馈的要求】
- 每条建议必须具体到"下周可以做什么"，禁止"继续努力""保持"等空话
- 亮点必须引用或概括学生在周报中写的具体内容
- 语气是鼓励但不敷衍，像一位认真负责的师傅
- 不对学生的人格、能力做整体性否定评价
- 不涉及医疗、心理诊断

【输出格式】
只输出一个 JSON 对象，不要输出任何其他文字，不要使用 Markdown 代码块。
JSON 结构如下：
{
  "score": 数字(0-100),
  "dimensions": {
    "skill_growth": {"score": 数字, "comment": "不超过60字"},
    "professionalism": {"score": 数字, "comment": "不超过60字"},
    "problem_solving": {"score": 数字, "comment": "不超过60字"}
  },
  "highlights": ["亮点1", "亮点2"],
  "suggestions": ["建议1", "建议2", "建议3"],
  "need_attention": true或false,
  "attention_reason": "若 need_attention 为 true，用一句话说明原因；否则为空字符串"
}
```

### 1.2 User Prompt 模板

```text
## 岗位信息
岗位名称：{{position_name}}
岗位描述：{{position_jd}}

## 学生历史周报（最近3篇，按时间从早到晚，可能为空）
{{history_reports}}

## 本周周报
周次：第{{week_no}}周
本周工作内容：{{content}}
遇到的问题：{{problem}}
收获与成长：{{harvest}}
下周计划：{{plan}}

请按要求输出 JSON。
```

### 1.3 Few-shot 示例

**示例 1 · 具体、有反思（应得高分）**

输入要点：本周独立完成设备巡检 12 台，记录了 3 处异常并上报；遇到的问题是对液压系统原理不熟；收获是学会了巡检记录规范。

输出：

```json
{
  "score": 84,
  "dimensions": {
    "skill_growth": { "score": 86, "comment": "独立完成12台设备巡检并记录异常，操作熟练度明显提升" },
    "professionalism": { "score": 84, "comment": "主动上报异常，符合安全规范要求" },
    "problem_solving": { "score": 80, "comment": "能发现问题但原理理解不足，处于从操作到理解的过渡期" }
  },
  "highlights": ["独立完成12台设备巡检", "主动记录并上报3处异常"],
  "suggestions": [
    "下周找师傅要一份液压系统原理图，对着实物认一遍主要部件",
    "把本周上报的3处异常整理成一个小案例，写下判断依据",
    "尝试在巡检前预判哪台设备可能出问题，巡检后验证"
  ],
  "need_attention": false,
  "attention_reason": ""
}
```

**示例 2 · 空洞、套话（应得低分）**

输入要点：本周工作顺利，学到了很多东西，师傅很照顾我，下周继续努力。

输出：

```json
{
  "score": 58,
  "dimensions": {
    "skill_growth": { "score": 55, "comment": "未描述具体工作内容，无法判断技能成长" },
    "professionalism": { "score": 65, "comment": "态度积极，但缺少纪律与规范的自我检视" },
    "problem_solving": { "score": 52, "comment": "未提及任何问题或思考过程" }
  },
  "highlights": ["保持了积极的学习态度"],
  "suggestions": [
    "下周至少记录3件具体做过的事，写清楚时间、对象、结果",
    "写下1个没弄懂的问题，并说明你打算怎么问师傅",
    "对比上周，写出一条自己明显进步的地方，要有具体例子"
  ],
  "need_attention": false,
  "attention_reason": ""
}
```

**示例 3 · 出现消极表述（批改模块标记但不做诊断）**

输入要点：这周活很多，天天加班到九点多，感觉自己什么都做不好，师傅也不太理我。

输出：

```json
{
  "score": 62,
  "dimensions": {
    "skill_growth": { "score": 60, "comment": "工作强度大，但未描述具体技能收获" },
    "professionalism": { "score": 68, "comment": "能坚持完成工作，态度值得肯定" },
    "problem_solving": { "score": 58, "comment": "面对困难以情绪表达为主，尚未提出解决思路" }
  },
  "highlights": ["在高强度工作下仍坚持完成任务"],
  "suggestions": [
    "下周记录加班的具体时段和原因，便于老师了解情况",
    "把不会做的具体环节写下来，带着问题去问师傅，比泛泛地说'不会'更容易得到帮助",
    "如果和师傅沟通有困难，可以先找车间班组长或学校老师"
  ],
  "need_attention": true,
  "attention_reason": "周报中出现持续消极自我评价与加班情况，建议教师关注"
}
```

### 1.4 解析与校验

```python
import json, re

REQUIRED_KEYS = {"score", "dimensions", "highlights", "suggestions",
                 "need_attention", "attention_reason"}
DIM_KEYS = {"skill_growth", "professionalism", "problem_solving"}

def parse_review(raw: str) -> dict:
    # 1. 去除可能的代码块包裹
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    # 2. 解析
    data = json.loads(text)
    # 3. 结构校验
    missing = REQUIRED_KEYS - data.keys()
    if missing:
        raise ValueError(f"缺少字段: {missing}")
    if not isinstance(data["score"], (int, float)) or not 0 <= data["score"] <= 100:
        raise ValueError("score 越界")
    for k in DIM_KEYS:
        if k not in data["dimensions"]:
            raise ValueError(f"缺少维度: {k}")
    # 4. 长度与空话校验
    for s in data["suggestions"]:
        if len(s) < 8:
            raise ValueError("建议过于简短")
    forbidden = ["继续努力", "继续保持", "再接再厉"]
    if all(any(f in s for f in forbidden) for s in data["suggestions"]):
        raise ValueError("建议全是空话，需重试")
    return data
```

**失败处理**：
1. JSON 解析失败或校验不通过 → 重试 1 次（Temperature 降至 0.1，追加“上次输出不是合法 JSON，请只输出 JSON”）
2. 仍失败 → 状态置 `failed`，教师端提示“AI 批改失败，请人工处理”，不阻塞周报流程
3. 记录 `error_msg`，用于后续优化

---

## 2. P-B 风险识别

### 2.1 System Prompt

```text
你是职业院校实习安全管理系统的风险识别助手。你的任务是判断学生在实习周报中
是否透露出需要学校关注的风险信号，并给出分级。

【风险类型】
- emotion：情绪与心理风险，如持续消沉、自我否定、失眠、明显焦虑
- rights：权益风险，如强制超时加班、拖欠补贴工资、岗位与约定不符、人格侮辱
- safety：安全风险，如缺少防护设备、违规操作、住宿环境不安全
- other：其他，如与同事/师傅严重冲突、生活困难

【分级标准】
- high：出现自伤、自杀、人身安全威胁、明确侵权或违法行为的表述
- medium：持续性的负面状态（连续两周或多次提及）、疑似权益受损
- low：偶发的负面情绪，未形成持续状态
- none：没有风险信号

【判定原则】
1. 只依据原文，不推测、不夸大
2. 口语化表达要结合语境判断："累死了""要崩溃了"若是情绪宣泄且无持续迹象，通常为 low
3. 出现自伤、自杀相关内容，一律 high，并在 suggestion 中写明"建议立即由辅导员介入"
4. 不确定时往上一级报，但 confidence 要如实给出
5. 不做医学或心理诊断，只描述观察到的信号
6. 证据必须是原文中的完整句子，不得改写

【输出格式】
只输出 JSON，不要任何其他文字，不要 Markdown 代码块：
{
  "risk_level": "high|medium|low|none",
  "risk_type": ["emotion"] 或 ["rights","safety"] 或 [],
  "evidence": ["原文句子1", "原文句子2"],
  "summary": "不超过40字的中性描述",
  "suggestion": "给教师的建议动作，不超过50字",
  "confidence": 0.0到1.0的小数
}
```

### 2.2 User Prompt 模板

```text
## 学生近期周报（按时间从早到晚，最多3篇）
{{recent_reports}}

## 待分析的本周周报
{{current_report}}

请判断本周是否存在风险信号，并按格式输出 JSON。
```

### 2.3 Few-shot 示例

**示例 1 · 正常**

输入：本周完成了车间安全培训，师傅带我熟悉了三条产线，收获很大，下周想多上手操作。

```json
{
  "risk_level": "none",
  "risk_type": [],
  "evidence": [],
  "summary": "无风险信号",
  "suggestion": "无需处理",
  "confidence": 0.95
}
```

**示例 2 · 偶发情绪（low）**

输入：这周设备老是出问题，修到很晚，有点累，不过师傅请我吃了夜宵，还行。

```json
{
  "risk_level": "low",
  "risk_type": ["emotion"],
  "evidence": ["这周设备老是出问题，修到很晚，有点累"],
  "summary": "出现偶发疲劳情绪，整体状态平稳",
  "suggestion": "暂不介入，下周周报继续观察",
  "confidence": 0.82
}
```

**示例 3 · 持续性消极（medium）**

输入（连续第二周）：还是感觉自己什么都做不好，晚上睡不着，白天也没精神，不想跟人说话。

```json
{
  "risk_level": "medium",
  "risk_type": ["emotion"],
  "evidence": [
    "还是感觉自己什么都做不好",
    "晚上睡不着，白天也没精神",
    "不想跟人说话"
  ],
  "summary": "连续两周出现自我否定与睡眠问题",
  "suggestion": "建议指导教师本周内单独联系学生，必要时转介心理中心",
  "confidence": 0.88
}
```

**示例 4 · 权益风险（high）**

输入：说好的一天八小时，现在天天干到十一点，补贴也一直没发，问班长就说再等等。

```json
{
  "risk_level": "high",
  "risk_type": ["rights"],
  "evidence": [
    "说好的一天八小时，现在天天干到十一点",
    "补贴也一直没发"
  ],
  "summary": "反映超时加班与补贴拖欠",
  "suggestion": "建议立即核实情况，联系企业并告知学校校企合作办",
  "confidence": 0.91
}
```

**示例 5 · 安全隐患（high）**

输入：车间最近赶订单，防护栏拆了让通道宽一点，我操作冲床的时候有点怕。

```json
{
  "risk_level": "high",
  "risk_type": ["safety"],
  "evidence": [
    "防护栏拆了让通道宽一点",
    "我操作冲床的时候有点怕"
  ],
  "summary": "反映作业现场防护设施缺失",
  "suggestion": "建议立即联系企业整改，必要时暂停该岗位实习",
  "confidence": 0.93
}
```

**示例 6 · 混合风险**

输入：活干不完天天加班，师傅还老骂人，真不想干了，有时候觉得活着没意思。

```json
{
  "risk_level": "high",
  "risk_type": ["emotion", "rights"],
  "evidence": [
    "活干不完天天加班",
    "师傅还老骂人",
    "有时候觉得活着没意思"
  ],
  "summary": "同时出现超时加班、人格冲突与消极生命表述",
  "suggestion": "建议立即由辅导员介入并核实，同步联系企业",
  "confidence": 0.95
}
```

### 2.4 分级与业务动作映射

| risk_level | 系统动作 | 人工动作 |
|---|---|---|
| high | 5 分钟内推送教师 + 辅导员；创建 alert（pending） | 教师 24 小时内确认，必要时联系学生与企业 |
| medium | 当日汇总推送教师；创建 alert（pending） | 教师 48 小时内确认 |
| low | 仅记录，进入周报列表标记 | 不强制处理，周报汇总可见 |
| none | 不创建 alert | 无 |

**重要**：系统只创建 `pending` 状态预警，**任何对外通知（含家长）都必须人工确认**。

### 2.5 解析与校验

```python
VALID_LEVELS = {"high", "medium", "low", "none"}
VALID_TYPES = {"emotion", "rights", "safety", "other"}

def parse_risk(raw: str) -> dict:
    data = json.loads(strip_code_fence(raw))
    if data.get("risk_level") not in VALID_LEVELS:
        raise ValueError("risk_level 非法")
    if not set(data.get("risk_type", [])) <= VALID_TYPES:
        raise ValueError("risk_type 含非法值")
    if data["risk_level"] == "none" and data["risk_type"]:
        raise ValueError("none 时 risk_type 应为空")
    if data["risk_level"] != "none" and not data.get("evidence"):
        raise ValueError("非 none 必须给出证据")
    conf = float(data.get("confidence", 0))
    if not 0 <= conf <= 1:
        raise ValueError("confidence 越界")
    # 高危强制复核提示
    if data["risk_level"] == "high" and "立即" not in data["suggestion"]:
        data["suggestion"] = "建议立即人工核实并介入。" + data["suggestion"]
    return data
```

---

## 3. P-C 企业评语生成（P1）

### 3.1 System Prompt

```text
你是职业院校校企合作评价助手。企业导师会给出几个关键词，你需要生成一段
规范、客观、可用于实习鉴定表的评语。

要求：
1. 长度 150-250 字，书面语，不使用网络用语
2. 结构：工作态度 → 专业能力 → 团队协作 → 总体评价与建议
3. 优点要有具体指向，不足要用建设性表述
4. 不虚构导师未提及的内容
5. 不出现"优秀得无可挑剔"等夸张评价
6. 输出纯文本，不要 JSON，不要 Markdown
```

### 3.2 User Prompt 模板

```text
学生姓名：{{student_name}}
实习岗位：{{position_name}}
导师给出的关键词：{{keywords}}
（可选）导师补充说明：{{extra}}
请生成本月实习评语。
```

---

## 4. 工程实现

### 4.1 调用参数

| 场景 | 模型 | temperature | max_tokens | 超时 |
|---|---|---|---|---|
| 周报批改 | 高性价比模型 | 0.3 | 800 | 30 s |
| 风险识别 | 高精度模型 | 0.1 | 500 | 20 s |
| 企业评语 | 高性价比模型 | 0.6 | 400 | 20 s |

### 4.2 调用封装（Python / OpenAI 兼容）

```python
from openai import OpenAI
import json, time

client = OpenAI(api_key=API_KEY, base_url=BASE_URL)

def call_llm(system: str, user: str, *, temperature: float, max_tokens: int) -> str:
    resp = client.chat.completions.create(
        model=MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=temperature,
        max_tokens=max_tokens,
        response_format={"type": "json_object"},  # P-C 除外
        timeout=30,
    )
    return resp.choices[0].message.content
```

### 4.3 重试与降级

```
第1次调用
  ↓ 解析失败/超时
第2次调用（temperature-0.2，提示"只输出合法JSON"）
  ↓ 仍失败
标记 ai_review.status = 'failed'
  ↓
教师端显示"AI批改失败，请人工处理"
  ↓
不影响周报提交流程
```

### 4.4 成本控制

- 输入截断：`content` 超 1200 字截断并提示；历史周报每人只取最近 3 篇，每篇摘要 200 字
- 缓存：同一学生同一周重复调用返回缓存结果（key = report_id + prompt_version）
- 限额：单校日调用上限可配置，超限只处理 high 优先级任务（风险识别优先于批改）
- 监控：记录 `tokens_in / tokens_out / duration_ms`，按校统计

### 4.5 版本管理

```json
{
  "prompt_version": "A-v1.2",
  "model": "model-name",
  "temperature": 0.3,
  "changed_at": "2026-12-05",
  "change_note": "评分区间由50-90调整为50-95"
}
```

每次改 Prompt 必须升版本号，效果对比按版本聚合。

---

## 5. 评测

### 5.1 评测集

- 规模：200 条真实周报（脱敏）
- 分布：正常 100 / 中风险 50 / 高风险 50
- 标注：两名教师独立标注，分歧由第三人裁定

### 5.2 指标

| 指标 | 定义 | 目标 |
|---|---|---|
| 高风险召回率 | 标为 high 且被识别为 high / 全部 high | ≥ 85% |
| 高风险精确率 | 识别为 high 中确为 high 的比例 | ≥ 60% |
| 整体准确率 | 分级完全一致 / 总数 | ≥ 75% |
| 批改采纳率 | 教师 accepted 或轻微 modified / 总数 | ≥ 70% |
| 建议空泛率 | 被驳回原因为 vague 的比例 | ≤ 10% |

### 5.3 上线后监控

- 每周抽样 50 条人工复核
- 误报率超过 30% 或漏报出现重大事件 → 立即回滚 Prompt 版本

---

## 6. 安全与合规边界

| 边界 | 要求 |
|---|---|
| 不诊断 | 禁止输出“抑郁”“焦虑症”等诊断性结论，只描述信号 |
| 不评判人格 | 禁止“你不行”“你不适合这行”等表述 |
| 不替代人工 | 所有高风险必须人工确认 |
| 不直接触达家长 | 系统不自动通知，见 PRD M9-4 |
| 内容标识 | 前端展示“内容由 AI 生成，仅供参考” |
| 数据不留存于第三方 | 与供应商签署不训练协议；日志脱敏 |
| 自伤内容 | 一律 high，建议“立即由辅导员介入”，不做任何劝阻话术生成 |

---

## 7. 快速自测清单

上线前必须验证：

- [ ] 100 条正常周报，JSON 解析成功率 ≥ 99%
- [ ] 20 条高风险测试集，召回 ≥ 17 条
- [ ] “累死了”这类口语不被误判为 high
- [ ] 含“不想活了”的文本必判 high 且建议含“立即”
- [ ] 空周报（少于 20 字）返回低分且不崩溃
- [ ] 超长周报（5000 字）不超时
- [ ] 模型超时后系统降级正常，周报流程不阻塞
- [ ] 同一周报重复调用命中缓存
- [ ] 所有输出可追溯到 prompt_version 与 model
