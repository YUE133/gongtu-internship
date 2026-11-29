import cron from 'node-cron';
import { query } from '../db.js';
import { reviewReport, detectRisk, isAIEnabled } from '../services/ai.js';

let running = false;

/**
 * 扫描待批改周报：status=submitted 且尚无 ai_review
 * 每轮最多处理 3 条，避免内存与 API 压力
 */
async function tick() {
  if (running) return;
  if (!isAIEnabled()) return;

  running = true;
  try {
    const reports = await query(
      `SELECT r.id, r.placement_id, r.content, r.problem, r.harvest, r.plan, r.week_no,
              p.student_id, pos.name AS position_name, pos.jd AS position_jd
         FROM gt_weekly_report r
         JOIN gt_placement p ON p.id = r.placement_id
         JOIN gt_position pos ON pos.id = p.position_id
         LEFT JOIN gt_ai_review a ON a.report_id = r.id
        WHERE r.status = 'submitted' AND a.id IS NULL
        ORDER BY r.submitted_at ASC
        LIMIT 3`
    );

    for (const r of reports) {
      const started = Date.now();
      try {
        // 历史周报（最近 3 篇同 placement 的已批改周报）
        const history = await query(
          `SELECT week_no, content FROM gt_weekly_report
            WHERE placement_id = ? AND week_no < ? AND status = 'reviewed'
            ORDER BY week_no DESC LIMIT 3`,
          [r.placement_id, r.week_no]
        );
        const historyText = history
          .map((h) => `第${h.week_no}周：${String(h.content).slice(0, 200)}`)
          .join('\n');

        // 1. 批改
        const review = await reviewReport({
          positionName: r.position_name,
          positionJd: r.position_jd,
          content: r.content,
          problem: r.problem,
          harvest: r.harvest,
          plan: r.plan,
          historyText,
        });

        const d = review.data;
        await query(
          `INSERT INTO gt_ai_review
             (report_id, score, dimensions, highlights, suggestions, need_attention, attention_reason,
              model, prompt_version, tokens_in, tokens_out, duration_ms, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'A-v1.0', ?, ?, ?, 'success')
           ON DUPLICATE KEY UPDATE
             score = VALUES(score), dimensions = VALUES(dimensions),
             highlights = VALUES(highlights), suggestions = VALUES(suggestions),
             need_attention = VALUES(need_attention), attention_reason = VALUES(attention_reason),
             status = 'success', duration_ms = VALUES(duration_ms)`,
          [
            r.id,
            d.score,
            JSON.stringify(d.dimensions || {}),
            JSON.stringify(d.highlights || []),
            JSON.stringify(d.suggestions || []),
            d.need_attention ? 1 : 0,
            d.attention_reason || null,
            process.env.LLM_MODEL || null,
            review.usage?.prompt_tokens ?? null,
            review.usage?.completion_tokens ?? null,
            Date.now() - started,
          ]
        );

        await query("UPDATE gt_weekly_report SET status = 'reviewed' WHERE id = ?", [r.id]);

        // 2. 风险识别
        const risk = await detectRisk({
          recentText: historyText,
          currentText: `本周工作：${r.content}\n遇到的问题：${r.problem || '无'}\n收获：${r.harvest || '无'}`,
        });

        const rd = risk.data;
        if (rd.risk_level !== 'none') {
          await query(
            `INSERT INTO gt_alert
               (student_id, placement_id, report_id, level, types, evidence, summary, confidence, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
            [
              r.student_id,
              r.placement_id,
              r.id,
              rd.risk_level,
              JSON.stringify(rd.risk_type || []),
              JSON.stringify(rd.evidence || []),
              rd.summary || null,
              rd.confidence ?? null,
            ]
          );
        }

        console.log(`[worker] 周报 ${r.id} 批改完成，风险=${rd.risk_level}`);
      } catch (err) {
        console.error(`[worker] 周报 ${r.id} 处理失败:`, err.message);
        await query(
          `INSERT INTO gt_ai_review (report_id, status, error_msg, model, prompt_version)
           VALUES (?, 'failed', ?, ?, 'A-v1.0')
           ON DUPLICATE KEY UPDATE status = 'failed', error_msg = VALUES(error_msg)`,
          [r.id, String(err.message).slice(0, 400), process.env.LLM_MODEL || null]
        ).catch(() => {});
      }
    }
  } finally {
    running = false;
  }
}

export function startWorker() {
  if (!isAIEnabled()) {
    console.log('[worker] 未配置 LLM_API_KEY，AI 批改任务不启动');
    return;
  }
  cron.schedule('*/30 * * * * *', tick);
  console.log('[worker] AI 批改任务已启动（每 30 秒扫描）');
}
