import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();
router.use(requireAuth);

const BASE_SELECT = `
  SELECT p.id, p.batch_id, p.student_id, p.school_teacher_id, p.enterprise_mentor_id,
         p.start_date, p.end_date, p.status,
         b.name AS batch_name, b.checkin_enabled, b.checkin_radius,
         b.checkin_start_time, b.checkin_end_time,
         pos.name AS position_name, pos.jd AS position_jd,
         e.name AS enterprise_name,
         u.name AS student_name, u.student_no
    FROM gt_placement p
    JOIN gt_batch b ON b.id = p.batch_id
    JOIN gt_position pos ON pos.id = p.position_id
    JOIN gt_enterprise e ON e.id = pos.enterprise_id
    JOIN gt_user u ON u.id = p.student_id
`;

// GET /api/v1/placements/mine  学生自己的实习安排
router.get('/mine', async (req, res, next) => {
  try {
    const rows = await query(
      `${BASE_SELECT} WHERE p.student_id = ? AND p.status = 'active' ORDER BY p.id DESC LIMIT 1`,
      [req.user.uid]
    );
    res.json({ code: 0, data: rows[0] || null });
  } catch (e) {
    next(e);
  }
});

// GET /api/v1/placements/students  教师名下学生
router.get('/students', async (req, res, next) => {
  try {
    const { roles, uid } = req.user;
    const params = [];
    let where = "p.status = 'active'";

    if (!roles.includes('admin') && !roles.includes('counselor')) {
      where += ' AND p.school_teacher_id = ?';
      params.push(uid);
    }

    const rows = await query(`${BASE_SELECT} WHERE ${where} ORDER BY p.id DESC LIMIT 500`, params);
    res.json({ code: 0, data: { list: rows, total: rows.length } });
  } catch (e) {
    next(e);
  }
});

export default router;
