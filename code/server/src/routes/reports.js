import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/reports
router.get('/', async (req, res, next) => {
  try {
    const { roles, uid } = req.user;
    const page = Math.max(1, Number(req.query.page || 1));
    const size = Math.min(100, Math.max(1, Number(req.query.size || 20)));
    const offset = (page - 1) * size;

    let where = '';
    const params = [];

    if (roles.includes('admin') || roles.includes('counselor')) {
      where = '1=1';
    } else if (roles.includes('school_teacher')) {
      where = 'p.school_teacher_id = ?';
      params.push(uid);
    } else {
      where = 'p.student_id = ?';
      params.push(uid);
    }

    const rows = await query(
      `SELECT r.id, r.week_no, r.week_start, r.status, r.submitted_at,
              a.score, a.need_attention,
              u.name AS student_name
         FROM gt_weekly_report r
         JOIN gt_placement p ON p.id = r.placement_id
         JOIN gt_user u ON u.id = p.student_id
         LEFT JOIN gt_ai_review a ON a.report_id = r.id
        WHERE ${where}
        ORDER BY r.week_no DESC, r.id DESC
        LIMIT ? OFFSET ?`,
      [...params, size, offset]
    );

    const [{ total }] = await query(
      `SELECT COUNT(*) AS total
         FROM gt_weekly_report r
         JOIN gt_placement p ON p.id = r.placement_id
        WHERE ${where}`,
      params
    );

    res.json({ code: 0, data: { list: rows, total, page, size } });
  } catch (e) {
    next(e);
  }
});

// POST /api/v1/reports  学生提交周报
router.post('/', requireRole('student'), async (req, res, next) => {
  try {
    const { placementId, weekNo, weekStart, content, problem, harvest, plan, submit } = req.body || {};

    if (!placementId || !weekNo || !weekStart || !content) {
      return res.status(400).json({ code: 1001, message: '缺少必填字段' });
    }
    if (content.trim().length < 100) {
      return res.status(400).json({ code: 1001, message: '周报正文不少于 100 字' });
    }

    // 校验 placement 属于本人且处于 active
    const pl = await query(
      `SELECT id FROM gt_placement WHERE id = ? AND student_id = ? AND status = 'active' LIMIT 1`,
      [placementId, req.user.uid]
    );
    if (!pl.length) {
      return res.status(403).json({ code: 1003, message: '实习安排不存在或不属于你' });
    }

    const status = submit ? 'submitted' : 'draft';

    await query(
      `INSERT INTO gt_weekly_report
         (placement_id, week_no, week_start, content, problem, harvest, plan, word_count, status, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content = VALUES(content),
         problem = VALUES(problem),
         harvest = VALUES(harvest),
         plan = VALUES(plan),
         word_count = VALUES(word_count),
         status = IF(status = 'draft', VALUES(status), status),
         submitted_at = IF(status = 'draft', VALUES(submitted_at), submitted_at)`,
      [
        placementId,
        weekNo,
        weekStart,
        content,
        problem || null,
        harvest || null,
        plan || null,
        content.length,
        status,
        submit ? new Date() : null,
      ]
    );

    const row = await query(
      'SELECT id, status FROM gt_weekly_report WHERE placement_id = ? AND week_no = ? LIMIT 1',
      [placementId, weekNo]
    );

    res.json({ code: 0, data: { reportId: row[0].id, status: row[0].status } });
  } catch (e) {
    next(e);
  }
});

// GET /api/v1/reports/:id
router.get('/:id', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT r.*, p.student_id, p.school_teacher_id, u.name AS student_name,
              a.score, a.dimensions, a.highlights, a.suggestions,
              a.need_attention, a.attention_reason, a.teacher_action, a.status AS ai_status
         FROM gt_weekly_report r
         JOIN gt_placement p ON p.id = r.placement_id
         JOIN gt_user u ON u.id = p.student_id
         LEFT JOIN gt_ai_review a ON a.report_id = r.id
        WHERE r.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ code: 1004, message: '周报不存在' });

    const r = rows[0];
    // 权限：本人 / 指导教师 / 管理员
    const allowed =
      req.user.roles.includes('admin') ||
      req.user.roles.includes('counselor') ||
      r.student_id === req.user.uid ||
      r.school_teacher_id === req.user.uid;

    if (!allowed) return res.status(403).json({ code: 1003, message: '无权限' });

    res.json({
      code: 0,
      data: {
        ...r,
        aiReview: r.ai_status
          ? {
              score: r.score,
              dimensions: r.dimensions,
              highlights: r.highlights,
              suggestions: r.suggestions,
              needAttention: !!r.need_attention,
              attentionReason: r.attention_reason,
              teacherAction: r.teacher_action,
              aiGenerated: true,
            }
          : null,
      },
    });
  } catch (e) {
    next(e);
  }
});

export default router;
