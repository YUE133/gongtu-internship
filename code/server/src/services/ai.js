import OpenAI from 'openai';

let client = null;

function getClient() {
  if (!process.env.LLM_API_KEY) return null;
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.LLM_API_KEY,
      baseURL: process.env.LLM_BASE_URL || undefined,
      timeout: 30000,
      maxRetries: 0,
    });
  }
  return client;
}

function stripFence(text) {
  let t = String(text || '').trim();
  if (t.startsWith('```')) {
    t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return t;
}

async function chat(system, user, { temperature = 0.3, maxTokens = 800 } = {}) {
  const c = getClient();
  if (!c) throw new Error('LLM 未配置');
  const resp = await c.chat.completions.create({
    model: process.env.LLM_MODEL,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature,
    max_tokens: maxTokens,
    response_format: { type: 'json_object' },
  });
  const raw = resp.choices[0]?.message?.content || '';
  return { raw, usage: resp.usage };
}

const REVIEW_SYSTEM = `你是一名高职院校顶岗实习指导教师。阅读学生实习周报，给出客观、具体、可执行的反馈。

评分维度（0-100）：
- skill_growth 技能成长
- professionalism 职业素养
- problem_solving 问题解决

原则：
1. 必须有正文依据，不臆测
2. 空洞套话的周报给 50-65 分
3. 有具体细节和反思的给 75-90 分
4. 建议必须具体到"下周可以做什么"，禁止"继续努力"这类空话
5. 不评价学生人格，不做心理诊断

只输出 JSON，不要任何其他文字：
{
  "score": 0-100,
  "dimensions": {
    "skill_growth": {"score": 0-100, "comment": "不超过60字"},
    "professionalism": {"score": 0-100, "comment": "不超过60字"},
    "problem_solving": {"score": 0-100, "comment": "不超过60字"}
  },
  "highlights": ["亮点"],
  "suggestions": ["建议1", "建议2", "建议3"],
  "need_attention": false,
  "attention_reason": ""
}`;

const RISK_SYSTEM = `你是职业院校实习安全管理系统的风险识别助手。判断学生周报是否透露需要学校关注的风险信号。

风险类型：emotion(情绪)、rights(权益)、safety(安全)、other(其他)

分级：
- high：自伤自杀表述、人身安全威胁、明确侵权违法
- medium：持续性负面状态、疑似权益受损
- low：偶发负面情绪
- none：无风险

原则：
1. 只依据原文，不夸大
2. "累死了"等情绪宣泄且无持续迹象，通常为 low
3. 出现自伤相关内容一律 high，建议中必须含"立即"
4. 证据必须引用原文完整句子
5. 不做医学诊断

只输出 JSON：
{
  "risk_level": "high|medium|low|none",
  "risk_type": ["emotion"],
  "evidence": ["原文句子"],
  "summary": "不超过40字的中性描述",
  "suggestion": "给教师的建议动作",
  "confidence": 0.0-1.0
}`;

export async function reviewReport({ positionName, positionJd, content, problem, harvest, plan, historyText }) {
  const user = `## 岗位
${positionName || '未填写'}
${positionJd || ''}

## 历史周报（可能为空）
${historyText || '无'}

## 本周周报
工作内容：${content}
遇到的问题：${problem || '无'}
收获与成长：${harvest || '无'}
下周计划：${plan || '无'}

请按要求输出 JSON。`;

  const { raw, usage } = await chat(REVIEW_SYSTEM, user, { temperature: 0.3, maxTokens: 800 });
  const data = JSON.parse(stripFence(raw));

  if (typeof data.score !== 'number' || data.score < 0 || data.score > 100) {
    throw new Error('score 非法');
  }
  if (!data.dimensions || !data.suggestions?.length) {
    throw new Error('批改结果结构不完整');
  }
  return { data, usage };
}

export async function detectRisk({ recentText, currentText }) {
  const user = `## 学生近期周报（按时间从早到晚，可能为空）
${recentText || '无'}

## 待分析的本周周报
${currentText}

请判断是否存在风险信号，输出 JSON。`;

  const { raw, usage } = await chat(RISK_SYSTEM, user, { temperature: 0.1, maxTokens: 500 });
  const data = JSON.parse(stripFence(raw));

  const levels = ['high', 'medium', 'low', 'none'];
  if (!levels.includes(data.risk_level)) throw new Error('risk_level 非法');
  if (data.risk_level !== 'none' && (!data.evidence || !data.evidence.length)) {
    throw new Error('非 none 必须给出证据');
  }
  if (data.risk_level === 'high' && !String(data.suggestion || '').includes('立即')) {
    data.suggestion = '建议立即人工核实并介入。' + (data.suggestion || '');
  }
  return { data, usage };
}

export function isAIEnabled() {
  return !!process.env.LLM_API_KEY;
}
