import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth.js';
import reportRoutes from './routes/reports.js';
import alertRoutes from './routes/alerts.js';
import checkinRoutes from './routes/checkins.js';
import placementRoutes from './routes/placements.js';
import { startWorker } from './jobs/worker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// 请求追踪
app.use((req, res, next) => {
  req.traceId = Math.random().toString(16).slice(2, 10);
  res.setHeader('X-Trace-Id', req.traceId);
  next();
});

app.get('/api/v1/health', (req, res) => {
  res.json({
    code: 0,
    data: {
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
      time: new Date().toISOString(),
    },
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/alerts', alertRoutes);
app.use('/api/v1/checkins', checkinRoutes);
app.use('/api/v1/placements', placementRoutes);

// 前端静态资源（Vue 构建产物）
const dist = path.resolve(__dirname, '../../web/dist');
app.use(express.static(dist));

// SPA 回退（仅非 API 路径）
app.get(/^\/(?!api\/).*/, (req, res, next) => {
  res.sendFile(path.join(dist, 'index.html'), (err) => err && next());
});

// 统一错误处理
app.use((err, req, res, next) => {
  console.error(`[${req.traceId}]`, err);
  res.status(500).json({
    code: 5001,
    message: process.env.NODE_ENV === 'production' ? '服务器内部错误' : err.message,
    traceId: req.traceId,
  });
});

const port = Number(process.env.PORT || 3100);
app.listen(port, '0.0.0.0', () => {
  console.log(`工途服务已启动: http://0.0.0.0:${port}`);
  console.log(`内存占用: ${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`);
  startWorker();
});
