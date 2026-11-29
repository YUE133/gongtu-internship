import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { signToken, requireAuth } from '../auth.js';

const router = Router();

async function loadUser(studentNo) {
  const rows = await query(
    `SELECT u.*, GROUP_CONCAT(r.role) AS roles
       FROM gt_user u
       LEFT JOIN gt_user_role r ON r.user_id = u.id
      WHERE u.student_no = ?
      GROUP BY u.id
      LIMIT 1`,
    [studentNo]
  );
  if (!rows.length) return null;
  const u = rows[0];
  u.roles = (u.roles || '').split(',').filter(Boolean);
  return u;
}

// POST /api/v1/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { studentNo, password } = req.body || {};
    if (!studentNo || !password) {
      return res.status(400).json({ code: 1001, message: '学号和密码不能为空' });
    }

    const user = await loadUser(studentNo);
    if (!user) {
      return res.status(401).json({ code: 2001, message: '账号或密码错误' });
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return res.status(403).json({ code: 2002, message: '账号已锁定，请 15 分钟后再试' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      await query(
        `UPDATE gt_user
            SET failed_attempts = failed_attempts + 1,
                locked_until = CASE
                  WHEN failed_attempts + 1 >= 5
                  THEN DATE_ADD(NOW(3), INTERVAL 15 MINUTE)
                  ELSE locked_until END
          WHERE id = ?`,
        [user.id]
      );
      return res.status(401).json({ code: 2001, message: '账号或密码错误' });
    }

    await query(
      'UPDATE gt_user SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW(3) WHERE id = ?',
      [user.id]
    );
    await query(
      'INSERT INTO gt_audit_log (user_id, action, ip) VALUES (?, ?, ?)',
      [user.id, 'login', req.ip]
    );

    // 首次登录：只发临时 token，强制改密
    if (user.must_change_password) {
      return res.json({
        code: 2003,
        message: '首次登录，请修改初始密码',
        data: { tempToken: signToken(user, user.roles, { temp: true, expiresIn: 600 }), mustChangePassword: true },
      });
    }

    res.json({
      code: 0,
      data: {
        accessToken: signToken(user, user.roles),
        expiresIn: Number(process.env.JWT_EXPIRES || 7200),
        user: { id: user.id, name: user.name, studentNo: user.student_no, roles: user.roles },
      },
    });
  } catch (e) {
    next(e);
  }
});

// POST /api/v1/auth/change-password
router.post('/change-password', async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const jwt = (await import('jsonwebtoken')).default;
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-only-secret-change-me');
    } catch {
      return res.status(401).json({ code: 1002, message: '登录已失效' });
    }

    const { oldPassword, newPassword } = req.body || {};
    const rows = await query('SELECT * FROM gt_user WHERE id = ? LIMIT 1', [payload.uid]);
    if (!rows.length) return res.status(404).json({ code: 1004, message: '用户不存在' });
    const user = rows[0];

    if (!(await bcrypt.compare(oldPassword || '', user.password_hash))) {
      return res.status(400).json({ code: 2001, message: '原密码错误' });
    }

    const rule = validatePassword(newPassword, user.student_no);
    if (rule) return res.status(400).json({ code: 1001, message: rule });

    const hash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE gt_user SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, user.id]);
    await query('INSERT INTO gt_audit_log (user_id, action, ip) VALUES (?, ?, ?)', [user.id, 'change_password', req.ip]);

    const roles = (
      await query('SELECT role FROM gt_user_role WHERE user_id = ?', [user.id])
    ).map((r) => r.role);

    res.json({
      code: 0,
      message: '密码修改成功',
      data: { accessToken: signToken(user, roles), user: { id: user.id, name: user.name, roles } },
    });
  } catch (e) {
    next(e);
  }
});

function validatePassword(pwd, studentNo) {
  if (!pwd || pwd.length < 8) return '密码长度至少 8 位';
  const kinds = [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pwd)).length;
  if (kinds < 3) return '密码需包含大写字母、小写字母、数字、特殊字符中的至少三类';
  if (pwd === `Mdj@${studentNo}`) return '新密码不能与初始密码相同';
  if (studentNo && pwd.includes(studentNo)) return '密码不能包含学号';
  return null;
}

// GET /api/v1/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      'SELECT id, name, student_no, org_id, wechat_openid FROM gt_user WHERE id = ?',
      [req.user.uid]
    );
    if (!rows.length) return res.status(404).json({ code: 1004, message: '用户不存在' });
    res.json({ code: 0, data: { ...rows[0], roles: req.user.roles } });
  } catch (e) {
    next(e);
  }
});

export default router;
