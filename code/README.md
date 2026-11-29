# 工途 · 代码工程

> 技术栈为**服务器条件倒推**的结果：Node.js + Express + MySQL 8 + Vue 3 静态构建。
> 详细决策见 `deploy/部署说明.md` 第二节。

## 目录

```
code/
├── server/                 后端（Node 18+ / ESM）
│   ├── src/
│   │   ├── index.js        入口：路由挂载、静态托管、启动 worker
│   │   ├── db.js           mysql2 连接池
│   │   ├── auth.js         JWT 签发与角色中间件
│   │   ├── routes/         业务路由
│   │   ├── services/ai.js  大模型调用与解析
│   │   └── jobs/worker.js  周报批改 + 风险识别定时任务
│   ├── scripts/seed.js     演示数据
│   └── package.json
└── web/                    前端（Vue 3 + Vite）
    ├── src/
    │   ├── views/          登录 / 学生端 / 教师端
    │   └── api.js          接口封装
    └── package.json
```

## 本地开发

### 1. 数据库

在 MySQL 中执行 `技术方案/数据库建表.sql`，然后建业务账号：

```sql
CREATE USER 'gongtu'@'localhost' IDENTIFIED BY '你的密码';
GRANT ALL PRIVILEGES ON gongtu.* TO 'gongtu'@'localhost';
FLUSH PRIVILEGES;
```

### 2. 后端

```bash
cd server
npm install
cp ../deploy/env.example .env    # 填写 DB_PASS、JWT_SECRET、LLM_*
node scripts/seed.js             # 写入演示数据
npm run dev                      # http://127.0.0.1:3100
```

演示账号：`admin` / `T001` / `2024010101` / `M001`，密码 `Gt@20261234`

> 未配置 `LLM_API_KEY` 时，AI 批改不启动，周报提交后停留在 `submitted` 状态，接口正常。

### 3. 前端

```bash
cd web
npm install
npm run dev                      # http://127.0.0.1:5173
```

Vite 已配置 `/api` 代理到 3100。

### 4. 生产构建

```bash
cd web && npm run build          # 产物在 web/dist，由 Express 直接托管
```

## 已实现（MVP 骨架）

| 模块 | 状态 |
|---|---|
| 登录 / 首次强制改密 / 账号锁定 | ✅ |
| 实习安排查询 | ✅ |
| 周报提交与列表 | ✅ |
| AI 批改（异步 worker） | ✅ |
| 风险识别 + 预警生成 | ✅ |
| 预警列表与确认 | ✅ |
| 定位签到（Haversine 判定） | ✅ |
| 通知中心（公众号/企业微信） | ⬜ 待接 |
| 数据看板 | ⬜ 待做 |
| 批量导入 | ⬜ 待做 |

## 待补的关键能力

1. **批量导入**：Excel 解析 + 生成 `Mdj@学号` 初始密码
2. **通知中心**：先接站内消息，公众号需学校提供已备案域名与 80/443
3. **看板**：直接查 `v_report_overview`、`v_alert_pending` 两个视图
4. **文件上传**：周报附件，存 `/opt/gongtu/uploads`，注意磁盘
5. **家长通知**：仅辅导员/管理员，需审批（PRD M9-4）

## 代码约定

- 全部 ESM（`import`/`export`），不使用 CommonJS
- SQL 手写，与 `技术方案/数据库建表.sql` 字段一一对应
- 所有写操作记 `gt_audit_log`（登录、改密已实现，其余待补）
- 错误统一 `{ code, message, traceId }`
