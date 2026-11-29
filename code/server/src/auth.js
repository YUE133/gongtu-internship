import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const EXPIRES = Number(process.env.JWT_EXPIRES || 7200);

export function signToken(user, roles, opts = {}) {
  return jwt.sign(
    { uid: user.id, name: user.name, roles, temp: !!opts.temp },
    SECRET,
    { expiresIn: opts.expiresIn || EXPIRES }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ code: 1002, message: '未登录' });
  try {
    const payload = jwt.verify(token, SECRET);
    if (payload.temp) {
      return res.status(403).json({ code: 2003, message: '请先修改初始密码' });
    }
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ code: 1002, message: '登录已失效' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    const has = (req.user?.roles || []).some((r) => roles.includes(r));
    if (!has) return res.status(403).json({ code: 1003, message: '无权限' });
    next();
  };
}
