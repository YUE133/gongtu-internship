import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireRole } from '../auth.js';

const router = Router();
router.use(requireAuth);

// 两点间距离（米）
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// POST /api/v1/checkins
router.post('/', requireRole('student'), async (req, res, next) => {
  try {
    const { placementId, lat, lng, accuracy, source, authGranted } = req.body || {};

    if (!authGranted) {
      return res.status(403).json({ code: 1003, message: '需授权定位后才能打卡' });
    }
    if (lat == null || lng == null) {
      return res.status(400).json({ code: 1001, message: '缺少定位信息' });
    }

    const rows = await query(
      `SELECT p.id, p.status, b.checkin_enabled, b.checkin_radius,
              b.checkin_start_time, b.checkin_end_time,
              e.lat AS ent_lat, e.lng AS ent_lng
         FROM gt_placement p
         JOIN gt_batch b ON b.id = p.batch_id
         JOIN gt_position pos ON pos.id = p.position_id
         JOIN gt_enterprise e ON e.id = pos.enterprise_id
        WHERE p.id = ? AND p.student_id = ?
        LIMIT 1`,
      [placementId, req.user.uid]
    );

    if (!rows.length) return res.status(403).json({ code: 1003, message: '实习安排不存在' });
    const pl = rows[0];
    if (pl.status !== 'active') return res.status(400).json({ code: 1005, message: '实习已结束' });
    if (!pl.checkin_enabled) return res.status(400).json({ code: 1005, message: '当前批次未开启签到' });

    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    if (hhmm < String(pl.checkin_start_time).slice(0, 5) || hhmm > String(pl.checkin_end_time).slice(0, 5)) {
      return res.status(400).json({ code: 1005, message: '不在打卡时间范围内' });
    }

    let distance = null;
    let status = 'uncertain';

    if (accuracy != null && Number(accuracy) > 100) {
      status = 'uncertain'; // 精度太差，不参与判定
    } else if (pl.ent_lat != null && pl.ent_lng != null) {
      distance = haversine(Number(lat), Number(lng), Number(pl.ent_lat), Number(pl.ent_lng));
      status = distance <= Number(pl.checkin_radius) ? 'on_site' : 'off_site';
    }

    const dateStr = now.toISOString().slice(0, 10);

    await query(
      `INSERT INTO gt_checkin
         (placement_id, checkin_date, checkin_at, lat, lng, accuracy, distance, source, status, auth_granted)
       VALUES (?, ?, NOW(3), ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE checkin_at = NOW(3), lat = VALUES(lat), lng = VALUES(lng),
         accuracy = VALUES(accuracy), distance = VALUES(distance), status = VALUES(status)`,
      [placementId, dateStr, lat, lng, accuracy ?? null, distance, source || 'gps', status]
    );

    const saved = await query(
      'SELECT id, checkin_at FROM gt_checkin WHERE placement_id = ? AND checkin_date = ? LIMIT 1',
      [placementId, dateStr]
    );

    res.json({
      code: 0,
      data: {
        checkinId: saved[0].id,
        status,
        distance,
        checkinAt: saved[0].checkin_at,
      },
    });
  } catch (e) {
    next(e);
  }
});

// GET /api/v1/checkins?placementId=1
router.get('/', async (req, res, next) => {
  try {
    const { placementId } = req.query;
    if (!placementId) return res.status(400).json({ code: 1001, message: '缺少 placementId' });

    const rows = await query(
      'SELECT * FROM gt_checkin WHERE placement_id = ? ORDER BY checkin_date DESC LIMIT 60',
      [placementId]
    );
    res.json({ code: 0, data: { list: rows } });
  } catch (e) {
    next(e);
  }
});

export default router;
