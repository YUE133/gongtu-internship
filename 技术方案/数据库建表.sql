-- =============================================================
-- 工途 · 高职顶岗实习 AI 过程管理平台
-- 数据库建表脚本
-- 版本：V0.2   日期：2026-11-29
-- 数据库：MySQL 8.0+（字符集 utf8mb4，引擎 InnoDB）
-- 说明：表统一使用 gt_ 前缀，避免与 MySQL 关键字冲突
-- =============================================================

CREATE DATABASE IF NOT EXISTS gongtu
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE gongtu;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- -------------------------------------------------------------
-- 1. 组织架构：学校 / 院系 / 专业 / 班级
-- -------------------------------------------------------------
CREATE TABLE gt_org (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  parent_id   BIGINT UNSIGNED NULL COMMENT '父级ID，学校为NULL',
  name        VARCHAR(100)    NOT NULL COMMENT '组织名称',
  type        VARCHAR(20)     NOT NULL COMMENT 'school/college/major/class',
  code        VARCHAR(50)     NULL     COMMENT '组织编码（学校代码/专业代码/班号）',
  sort        INT             NOT NULL DEFAULT 0 COMMENT '排序',
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_org_parent_name (parent_id, name),
  KEY idx_org_type (type),
  KEY idx_org_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='组织架构';

-- -------------------------------------------------------------
-- 2. 用户
-- -------------------------------------------------------------
CREATE TABLE gt_user (
  id                    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id                BIGINT UNSIGNED NULL COMMENT '所属班级/院系',
  student_no            VARCHAR(30)     NULL COMMENT '学号（学生必填）',
  phone                 VARCHAR(20)     NULL COMMENT '手机号',
  name                  VARCHAR(50)     NOT NULL COMMENT '姓名',
  password_hash         VARCHAR(120)    NOT NULL COMMENT 'bcrypt/Argon2 哈希',
  must_change_password  TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '1=首次登录需改密',
  status                VARCHAR(20)     NOT NULL DEFAULT 'active' COMMENT 'active/locked/disabled',
  failed_attempts       TINYINT         NOT NULL DEFAULT 0 COMMENT '连续失败次数',
  locked_until          DATETIME(3)     NULL COMMENT '锁定截止时间',
  wechat_openid         VARCHAR(64)     NULL COMMENT '公众号 openid',
  last_login_at         DATETIME(3)     NULL,
  created_at            DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_user_student_no (student_no),
  UNIQUE KEY uk_user_phone (phone),
  UNIQUE KEY uk_user_openid (wechat_openid),
  KEY idx_user_org (org_id),
  KEY idx_user_status (status),
  CONSTRAINT fk_user_org FOREIGN KEY (org_id) REFERENCES gt_org (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户';

-- -------------------------------------------------------------
-- 3. 用户角色（多角色）
-- -------------------------------------------------------------
CREATE TABLE gt_user_role (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  role       VARCHAR(30)     NOT NULL COMMENT 'student/enterprise_mentor/school_teacher/counselor/admin',
  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_role_user (user_id, role),
  KEY idx_role_role (role),
  CONSTRAINT fk_role_user FOREIGN KEY (user_id) REFERENCES gt_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户角色';

-- -------------------------------------------------------------
-- 4. 实习批次
-- -------------------------------------------------------------
CREATE TABLE gt_batch (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id              BIGINT UNSIGNED NULL COMMENT '所属院系，NULL 表示全校',
  name                VARCHAR(100)    NOT NULL,
  start_date          DATE            NOT NULL,
  end_date            DATE            NOT NULL,
  status              VARCHAR(20)     NOT NULL DEFAULT 'draft' COMMENT 'draft/active/closed',
  checkin_enabled     TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '是否开启定位签到',
  checkin_start_time  TIME            NOT NULL DEFAULT '07:00:00',
  checkin_end_time    TIME            NOT NULL DEFAULT '20:00:00',
  checkin_radius      INT             NOT NULL DEFAULT 500 COMMENT '判定半径（米）',
  report_deadline_day TINYINT         NOT NULL DEFAULT 0 COMMENT '周报截止：0=周日',
  created_by          BIGINT UNSIGNED NOT NULL,
  created_at          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_batch_status (status),
  KEY idx_batch_org (org_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='实习批次';

-- 批次与班级关联
CREATE TABLE gt_batch_class (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id    BIGINT UNSIGNED NOT NULL,
  class_org_id BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_batch_class (batch_id, class_org_id),
  CONSTRAINT fk_bc_batch FOREIGN KEY (batch_id) REFERENCES gt_batch (id) ON DELETE CASCADE,
  CONSTRAINT fk_bc_class FOREIGN KEY (class_org_id) REFERENCES gt_org (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='批次-班级关联';

-- -------------------------------------------------------------
-- 5. 企业与岗位
-- -------------------------------------------------------------
CREATE TABLE gt_enterprise (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(150)    NOT NULL,
  credit_code   VARCHAR(30)     NULL COMMENT '统一社会信用代码',
  industry      VARCHAR(50)     NULL,
  address       VARCHAR(255)    NULL,
  lat           DECIMAL(10,7)   NULL COMMENT '岗位所在地纬度（签到判定用）',
  lng           DECIMAL(10,7)   NULL COMMENT '岗位所在地经度（签到判定用）',
  contact_name  VARCHAR(50)     NULL,
  contact_phone VARCHAR(20)     NULL,
  created_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_ent_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='合作企业';

CREATE TABLE gt_position (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  enterprise_id BIGINT UNSIGNED NOT NULL,
  name          VARCHAR(100)    NOT NULL COMMENT '岗位名称',
  jd            TEXT            NULL COMMENT '岗位描述，供 AI 批改参考',
  headcount     INT             NOT NULL DEFAULT 1,
  created_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_pos_ent (enterprise_id),
  CONSTRAINT fk_pos_ent FOREIGN KEY (enterprise_id) REFERENCES gt_enterprise (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='实习岗位';

-- -------------------------------------------------------------
-- 6. 实习安排（学生-岗位）
-- -------------------------------------------------------------
CREATE TABLE gt_placement (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id            BIGINT UNSIGNED NOT NULL,
  student_id          BIGINT UNSIGNED NOT NULL,
  position_id         BIGINT UNSIGNED NOT NULL,
  school_teacher_id   BIGINT UNSIGNED NULL COMMENT '校内指导教师',
  enterprise_mentor_id BIGINT UNSIGNED NULL COMMENT '企业导师',
  start_date          DATE            NOT NULL,
  end_date            DATE            NULL,
  status              VARCHAR(20)     NOT NULL DEFAULT 'active' COMMENT 'active/transferred/finished/cancelled',
  created_at          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_pl_student (student_id, status),
  KEY idx_pl_batch (batch_id, status),
  KEY idx_pl_teacher (school_teacher_id),
  KEY idx_pl_mentor (enterprise_mentor_id),
  CONSTRAINT fk_pl_batch FOREIGN KEY (batch_id) REFERENCES gt_batch (id),
  CONSTRAINT fk_pl_student FOREIGN KEY (student_id) REFERENCES gt_user (id),
  CONSTRAINT fk_pl_position FOREIGN KEY (position_id) REFERENCES gt_position (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='实习安排';

-- -------------------------------------------------------------
-- 7. 协议与保险
-- -------------------------------------------------------------
CREATE TABLE gt_agreement (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  placement_id BIGINT UNSIGNED NOT NULL,
  type         VARCHAR(20)     NOT NULL COMMENT 'tripartite/insurance',
  status       VARCHAR(20)     NOT NULL DEFAULT 'pending' COMMENT 'pending/signed/expired',
  insurance_no VARCHAR(50)     NULL,
  expire_date  DATE            NULL,
  file_key     VARCHAR(255)    NULL COMMENT '附件存储 key',
  updated_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  created_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_agreement (placement_id, type),
  CONSTRAINT fk_ag_pl FOREIGN KEY (placement_id) REFERENCES gt_placement (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='三方协议与保险';

-- -------------------------------------------------------------
-- 8. 监护人信息
-- -------------------------------------------------------------
CREATE TABLE gt_parent_contact (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  name       VARCHAR(50)     NOT NULL,
  relation   VARCHAR(20)     NULL COMMENT '父亲/母亲/其他',
  phone      VARCHAR(20)     NOT NULL,
  source     VARCHAR(30)     NOT NULL DEFAULT 'school' COMMENT '数据来源，学校提供',
  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_pc_student (student_id),
  CONSTRAINT fk_pc_student FOREIGN KEY (student_id) REFERENCES gt_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='监护人联系方式';

-- -------------------------------------------------------------
-- 9. 周报
-- -------------------------------------------------------------
CREATE TABLE gt_weekly_report (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  placement_id BIGINT UNSIGNED NOT NULL,
  week_no      INT             NOT NULL COMMENT '批次内第几周',
  week_start   DATE            NOT NULL COMMENT '周一日期',
  content      TEXT            NOT NULL COMMENT '本周工作内容',
  problem      TEXT            NULL COMMENT '遇到的问题',
  harvest      TEXT            NULL COMMENT '收获与成长',
  plan         TEXT            NULL COMMENT '下周计划',
  word_count   INT             NOT NULL DEFAULT 0,
  status       VARCHAR(20)     NOT NULL DEFAULT 'draft' COMMENT 'draft/submitted/reviewed/overdue',
  submitted_at DATETIME(3)     NULL,
  created_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_report_week (placement_id, week_no),
  KEY idx_report_status (status, submitted_at),
  CONSTRAINT fk_report_pl FOREIGN KEY (placement_id) REFERENCES gt_placement (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='实习周报';

CREATE TABLE gt_report_attachment (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id  BIGINT UNSIGNED NOT NULL,
  file_name  VARCHAR(255)    NOT NULL,
  file_key   VARCHAR(255)    NOT NULL COMMENT '对象存储 key',
  mime_type  VARCHAR(80)     NOT NULL,
  size       BIGINT          NOT NULL COMMENT '字节',
  created_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_att_report (report_id),
  CONSTRAINT fk_att_report FOREIGN KEY (report_id) REFERENCES gt_weekly_report (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='周报附件';

-- -------------------------------------------------------------
-- 10. AI 批改结果
-- -------------------------------------------------------------
CREATE TABLE gt_ai_review (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id      BIGINT UNSIGNED NOT NULL,
  score          DECIMAL(5,2)    NULL COMMENT '总分 0-100',
  dimensions     JSON            NULL COMMENT '{skill_growth,professionalism,problem_solving}',
  highlights     JSON            NULL COMMENT '亮点数组',
  suggestions    JSON            NULL COMMENT '建议数组',
  need_attention TINYINT(1)      NOT NULL DEFAULT 0,
  attention_reason VARCHAR(255)  NULL,
  model          VARCHAR(50)     NULL,
  prompt_version VARCHAR(20)     NULL,
  tokens_in      INT             NULL,
  tokens_out     INT             NULL,
  duration_ms    INT             NULL,
  status         VARCHAR(20)     NOT NULL DEFAULT 'success' COMMENT 'success/failed',
  error_msg      VARCHAR(500)    NULL,
  teacher_action VARCHAR(20)     NULL COMMENT 'accepted/modified/rejected',
  teacher_note   TEXT            NULL,
  reject_reason  VARCHAR(30)     NULL COMMENT 'score_unreasonable/vague/misunderstood/other',
  created_at     DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_review_report (report_id),
  KEY idx_review_status (status),
  CONSTRAINT fk_review_report FOREIGN KEY (report_id) REFERENCES gt_weekly_report (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 批改结果';

-- -------------------------------------------------------------
-- 11. 定位签到
-- -------------------------------------------------------------
CREATE TABLE gt_checkin (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  placement_id BIGINT UNSIGNED NOT NULL,
  checkin_date DATE            NOT NULL,
  checkin_at   DATETIME(3)     NOT NULL,
  lat          DECIMAL(10,7)   NULL,
  lng          DECIMAL(10,7)   NULL,
  accuracy     INT             NULL COMMENT '定位精度（米）',
  distance     INT             NULL COMMENT '距岗位地址距离（米）',
  source       VARCHAR(10)     NOT NULL DEFAULT 'gps' COMMENT 'gps/wifi',
  status       VARCHAR(20)     NOT NULL COMMENT 'on_site/off_site/uncertain',
  auth_granted TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '学生是否授权定位',
  created_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_checkin_day (placement_id, checkin_date),
  KEY idx_checkin_date (checkin_date, status),
  CONSTRAINT fk_ck_pl FOREIGN KEY (placement_id) REFERENCES gt_placement (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='定位签到记录（仅打卡瞬间坐标，不存轨迹）';

-- -------------------------------------------------------------
-- 12. 风险预警
-- -------------------------------------------------------------
CREATE TABLE gt_alert (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id  BIGINT UNSIGNED NOT NULL,
  placement_id BIGINT UNSIGNED NOT NULL,
  report_id   BIGINT UNSIGNED NULL COMMENT '关联周报',
  checkin_id  BIGINT UNSIGNED NULL,
  level       VARCHAR(10)     NOT NULL COMMENT 'high/medium/low',
  types       JSON            NOT NULL COMMENT '["emotion","rights","safety","other"]',
  evidence    JSON            NULL COMMENT '原文证据句数组',
  summary     VARCHAR(500)    NULL COMMENT 'AI 生成的一句话概述',
  confidence  DECIMAL(4,3)    NULL COMMENT '置信度 0-1',
  status      VARCHAR(20)     NOT NULL DEFAULT 'pending' COMMENT 'pending/processing/closed/false_positive',
  handler_id  BIGINT UNSIGNED NULL,
  confirmed_at DATETIME(3)    NULL,
  closed_at   DATETIME(3)     NULL,
  parent_notified_at DATETIME(3) NULL,
  parent_notify_approver BIGINT UNSIGNED NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_alert_status (status, level),
  KEY idx_alert_student (student_id, created_at),
  KEY idx_alert_placement (placement_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='风险预警';

CREATE TABLE gt_alert_action (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  alert_id    BIGINT UNSIGNED NOT NULL,
  action      VARCHAR(30)     NOT NULL COMMENT 'confirm/contact_student/contact_enterprise/notify_parent/close/false_positive/upgrade',
  note        TEXT            NULL,
  operator_id BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_action_alert (alert_id, created_at),
  CONSTRAINT fk_aa_alert FOREIGN KEY (alert_id) REFERENCES gt_alert (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='预警处置记录';

-- -------------------------------------------------------------
-- 13. 企业导师评价
-- -------------------------------------------------------------
CREATE TABLE gt_evaluation (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  placement_id BIGINT UNSIGNED NOT NULL,
  month        CHAR(7)         NOT NULL COMMENT 'YYYY-MM',
  scores       JSON            NOT NULL COMMENT '{attitude,skill,teamwork,discipline}',
  comment      TEXT            NULL,
  mentor_id    BIGINT UNSIGNED NOT NULL,
  created_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_eval (placement_id, month),
  CONSTRAINT fk_eval_pl FOREIGN KEY (placement_id) REFERENCES gt_placement (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='企业导师月度评价';

-- -------------------------------------------------------------
-- 14. 授权日志
-- -------------------------------------------------------------
CREATE TABLE gt_consent_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  type       VARCHAR(30)     NOT NULL COMMENT 'privacy_policy/location/mental_health/guardian',
  version    VARCHAR(20)     NOT NULL COMMENT '协议版本号',
  granted_at DATETIME(3)     NULL,
  revoked_at DATETIME(3)     NULL,
  ip         VARCHAR(45)     NULL,
  user_agent VARCHAR(255)    NULL,
  PRIMARY KEY (id),
  KEY idx_consent_user (user_id, type),
  CONSTRAINT fk_consent_user FOREIGN KEY (user_id) REFERENCES gt_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='授权与同意日志';

-- -------------------------------------------------------------
-- 15. 通知日志
-- -------------------------------------------------------------
CREATE TABLE gt_notification_log (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  channel     VARCHAR(20)     NOT NULL COMMENT 'wechat_mp/wecom/sms/inapp',
  template    VARCHAR(50)     NOT NULL COMMENT '模板编码',
  receiver_id BIGINT UNSIGNED NOT NULL,
  status      VARCHAR(20)     NOT NULL COMMENT 'success/failed/fallback',
  error       VARCHAR(500)    NULL,
  payload     JSON            NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_notify_receiver (receiver_id, created_at),
  KEY idx_notify_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='通知发送日志';

-- 通知渠道配置（企业微信预留）
CREATE TABLE gt_notification_config (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  channel    VARCHAR(20)     NOT NULL COMMENT 'wechat_mp/wecom/sms/inapp',
  enabled    TINYINT(1)      NOT NULL DEFAULT 0,
  config     JSON            NULL COMMENT 'appid/secret/corp_id/webhook_url 等',
  updated_at DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_notify_channel (channel)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='通知渠道配置';

-- -------------------------------------------------------------
-- 16. 审计日志
-- -------------------------------------------------------------
CREATE TABLE gt_audit_log (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  action      VARCHAR(50)     NOT NULL COMMENT 'login/view_report/export_data/update_alert...',
  target_type VARCHAR(30)     NULL,
  target_id   BIGINT UNSIGNED NULL,
  detail      JSON            NULL,
  ip          VARCHAR(45)     NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_audit_user (user_id, created_at),
  KEY idx_audit_target (target_type, target_id),
  KEY idx_audit_action (action, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='审计日志';

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================
-- 初始数据
-- =============================================================

INSERT INTO gt_org (id, parent_id, name, type, code)
VALUES (1, NULL, '学校', 'school', 'SCHOOL');

INSERT INTO gt_notification_config (channel, enabled, config) VALUES
  ('wechat_mp', 0, NULL),
  ('wecom',     0, NULL),
  ('sms',       0, NULL),
  ('inapp',     1, NULL);

-- =============================================================
-- 常用视图
-- =============================================================

-- 学生周报与批改概览
CREATE OR REPLACE VIEW v_report_overview AS
SELECT
  r.id              AS report_id,
  r.placement_id,
  p.student_id,
  u.name            AS student_name,
  b.id              AS batch_id,
  b.name            AS batch_name,
  r.week_no,
  r.week_start,
  r.status          AS report_status,
  r.submitted_at,
  a.score,
  a.teacher_action,
  a.need_attention
FROM gt_weekly_report r
JOIN gt_placement p ON p.id = r.placement_id
JOIN gt_user u      ON u.id = p.student_id
JOIN gt_batch b     ON b.id = p.batch_id;

-- 待处理预警（含学生与教师信息）
CREATE OR REPLACE VIEW v_alert_pending AS
SELECT
  al.id,
  al.level,
  al.types,
  al.summary,
  al.confidence,
  al.status,
  al.created_at,
  u.id    AS student_id,
  u.name  AS student_name,
  p.school_teacher_id,
  b.name  AS batch_name
FROM gt_alert al
JOIN gt_user u      ON u.id = al.student_id
JOIN gt_placement p ON p.id = al.placement_id
JOIN gt_batch b     ON b.id = p.batch_id
WHERE al.status IN ('pending', 'processing');

-- =============================================================
-- 说明
-- 1. 所有时间字段使用 DATETIME(3)，精度到毫秒
-- 2. 软删除未启用：实习数据需完整留存，删除通过归档流程处理
-- 3. 定位只存打卡瞬间坐标，表中无轨迹字段
-- 4. JSON 字段建议在应用层做 schema 校验
-- 5. 生产环境需按实际数据量补充分区（周报、签到、日志表可按月分区）
-- =============================================================
