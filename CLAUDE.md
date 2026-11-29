# 工途项目 · 工作规范

## 项目概况

- 产品：工途 —— 高职顶岗实习 AI 过程管理平台
- 仓库：https://github.com/YUE133/gongtu-internship
- 技术栈：Node.js + Express + MySQL 8 + Vue 3（由服务器 1613MB 内存倒推，禁止改用 Java/Docker）

## 仓库边界（重要）

**这是一个技术仓库，只放代码与技术文档。**

- ✅ 可提交：`code/`、`技术方案/`、`deploy/`、`产品需求文档-PRD.md`、README、CHANGELOG、VERSIONING
- ❌ 禁止提交：商业计划书、参赛材料、校内申请材料、汇报材料 —— 全部放在 `_private/`（已被 .gitignore 忽略）
- ❌ 禁止出现参赛、大赛、赛道等字样

## Git 工作流（每次改动必须遵守）

**每完成一个可交付的部分，立即提交并推送，不要攒。**

顺序：

1. 更新 `CHANGELOG.md`（新增一节，写清新增/变更/修复/已知限制）
2. `git status` 和 `git diff --stat` 确认范围
3. `git add -A`
4. `git commit -m "vX.Y.Z: 摘要"`，正文写清改动与影响文件
5. `git push`
6. 次版本及以上执行 `git tag -a vX.Y.Z -m "说明" && git push origin vX.Y.Z`

### 提交信息模板

```
v0.2.0: 新增 Excel 批量导入

新增：
- 学生/教师/企业导师三类导入模板
- 导入结果异步通知与失败明细

变更：
- gt_user.student_no 增加唯一约束校验

影响范围：
- code/server/src/routes/users.js
- 技术方案/接口清单.md
```

### 禁止事项

- ❌ `git push --force`（必须保留历史）
- ❌ 提交 `node_modules`、`dist`、`.env`
- ❌ 一次提交混合多个不相关改动
- ❌ 提交信息只写 "update" / "修改"
- ❌ 把服务器 IP、密码、密钥写入仓库

## 版本号

见 `VERSIONING.md`：主版本.次版本.修订号。开发期主版本保持 0。

## 敏感信息

公开仓库，以下内容必须脱敏：

| 内容 | 替换 |
|---|---|
| 服务器 IP | `<SERVER_IP>` |
| 数据库密码 | 环境变量 `DB_PASS` |
| JWT 密钥 | `openssl rand -hex 32` 生成后写入本地 `.env` |
| 公众号 AppID/Secret | 空值，本地配置 |
| 学生真实姓名/学号 | 演示数据 |

## 目录

| 路径 | 内容 | 是否入库 |
|---|---|---|
| `产品需求文档-PRD.md` | 需求基线 | ✅ |
| `技术方案/` | SQL、接口、Prompt | ✅ |
| `code/server/` | 后端 | ✅ |
| `code/web/` | 前端 | ✅ |
| `deploy/` | 部署文件 | ✅ |
| `_private/` | 商业计划、申请材料、汇报文档 | ❌ 本地保留 |

## 提交前自检

```bash
git status
git diff --stat
git diff --cached --name-only | grep -E '\.env$|node_modules|dist/' && echo "有敏感文件！"
```
