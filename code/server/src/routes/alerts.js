import { Router } from 'express';
import { query, tx } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';

const router = Router();
router.use(requireAuth);

// GET /api/v1/alerts?status=pending&level=high
router.get('/', requireRole('school_teacher', 'counselor', 'admin'), async (req, res, next) => {
  try {
    const { status, level } = req.query;
    const conditions = ['1=1'];
    const params = [];

    if (status) {
      conditions.push('al.status = ?');
      params.push(status);
    }
    if (level) {
      conditions.push('al.level = ?');
      params.push(level);
    }
    if (req.user.roles.includes('school_teacher') && !req.user.roles.includes('admin')) {
      conditions.push('p.school_teacher_id = ?');
      params.push(req.user.uid);
    }

    const rows = await query(
      `SELECT al.id, al.level, al.types, al.summary, al.confidence, al.status, al.created_at,
              u.name AS student_name, b.name AS batch_name
         FROM gt_alert al
         JOIN gt_user u ON u.id = al.student_id
         JOIN gt_placement p ON p.id = al.placement_id
         JOIN gt_batch b ON b.id = p.batch_id
        WHERE ${conditions.join(' AND ')}
        ORDER BY FIELD(al.level, 'high', 'medium', 'low'), al.created_at DESC
        LIMIT 200`,
      params
    );

    res.json({ code: 0, data: { list: rows, total: rows.length } });
  } catch (e) {
    next(e);
  }
});

// GET /api/v1/alerts/:id
router.get('/:id', requireRole('school_teacher', 'counselor', 'admin'), async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT al.*, u.name AS student_name
         FROM gt_alert al
         JOIN gt_user u ON u.id = al.student_id
        WHERE al.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ code: 1004, message: '预警不存在' });

    const actions = await query(
      `SELECT a.action, a.note, a.created_at, u.name AS operator
         FROM gt_alert_action a
         LEFT JOIN gt_user u ON u.id = a.operator_id
        WHERE a.alert_id = ?
        ORDER BY a.created_at ASC`,
      [req.params.id]
    );

    res.json({
      code: 0,
      data: {
        ...rows[0],
        actions,
        aiDisclaimer: 'AI 辅助判断，请人工核实',
      },
    });
  } catch (e) {
    next(e);
  }
});

// POST /api/v1/alerts/:id/confirm  教师确认预警
router.post('/:id/confirm', requireRole('school_teacher', 'counselor', 'admin'), async (req, res, next) => {
  try {
    const { note } = req.body || {};

    await tx(async (conn) => {
      const [rows] = await conn.execute(
        "SELECT id, status FROM gt_alert WHERE id = ? FOR UPDATE",
        [req.params.id]
      );
      if (!rows.length) throw Object.assign(new Error('预警不存在'), { statusCode: 404, code: 1004 });
      if (rows[0].status !== 'pending') {
        throw Object.assign(new Error('当前状态不允许确认'), { statusCode: 400, code: 1005 });
      }

      await conn.execute(
        "UPDATE gt_alert SET status = 'processing', handler_id = ?, confirmed_at = NOW(3) WHERE id = ?",
        [req.user.uid, req.params.id]
      );
      await conn.execute(
        "INSERT INTO gt_alert_action (alert_id, action, note, operator_id) VALUES (?, 'confirm', ?, ?)",
        [req.params.id, note || null, req.user.uid]
      );
    });

    res.json({ code: 0, message: '已确认' });
  } catch (e) {
    if (e.code) return res.status(e.statusCode || 400).json({ code: e.code, message: e.message });
    next(e);
  }
});

// POST /api/v1/alerts/:id/actions  处置记录
router.post('/:id/actions', requireRole('school_teacher', 'counselor', 'admin'), async (req, res, next) => {
  try {
    const { action, note } = req.body || {};
    const allowed = ['contact_student', 'contact_enterprise', 'close', 'escalate'];
    if (!allowed.includes(action)) {
      return res.status(400).json({ code: 1001, message: '不支持的操作类型' });
    }

    await query(
      'INSERT INTO gt_alert_action (alert_id, action, note, operator_id) VALUES (?, ?, ?, ?)',
      [req.params.id, action, note || null, req.user.uid]
    );

    if (action === 'close') {
      await query("UPDATE gt_alert SET status = 'closed', closed_at = NOW(3) WHERE id = ?", [req.params.id]);
    }

    res.json({ code: 0 });
  } catch (e) {
    next(e);
  }
});

export default router;
