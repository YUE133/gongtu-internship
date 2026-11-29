/**
 * 演示数据初始化脚本
 * 用法：node scripts/seed.js
 *
 * 注意：
 * 1. 需先执行 技术方案/数据库建表.sql
 * 2. 本脚本生成的账号密码统一为 Gt@20261234，且不强制改密，仅用于演示
 * 3. 正式导入学生名单时，应按 PRD M1-2 生成 Mdj@学号 并设置 must_change_password=1
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { query, pool } from '../src/db.js';

const DEMO_PASSWORD = 'Gt@20261234';

async function main() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // ---------- 组织 ----------
  const schoolId = 1;
  await query(
    `INSERT INTO gt_org (id, parent_id, name, type, code)
     VALUES (1, NULL, '演示学校', 'school', 'DEMO')
     ON DUPLICATE KEY UPDATE name = VALUES(name)`
  );
  await query(
    `INSERT INTO gt_org (id, parent_id, name, type)
     VALUES (2, 1, '机电工程系', 'college')
     ON DUPLICATE KEY UPDATE name = VALUES(name)`
  );
  await query(
    `INSERT INTO gt_org (id, parent_id, name, type)
     VALUES (3, 2, '机电一体化技术', 'major')
     ON DUPLICATE KEY UPDATE name = VALUES(name)`
  );
  await query(
    `INSERT INTO gt_org (id, parent_id, name, type)
     VALUES (4, 3, '机电2401', 'class')
     ON DUPLICATE KEY UPDATE name = VALUES(name)`
  );

  // ---------- 用户 ----------
  async function upsertUser(id, studentNo, name, orgId, role) {
    await query(
      `INSERT INTO gt_user (id, org_id, student_no, name, password_hash, must_change_password, status)
       VALUES (?, ?, ?, ?, ?, 0, 'active')
       ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), org_id = VALUES(org_id)`,
      [id, orgId, studentNo, name, hash]
    );
    await query(
      `INSERT INTO gt_user_role (user_id, role) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE role = VALUES(role)`,
      [id, role]
    );
  }

  await upsertUser(1, 'admin', '系统管理员', schoolId, 'admin');
  await upsertUser(2, 'T001', '李老师', 2, 'school_teacher');
  await upsertUser(3, '2024010101', '张三', 4, 'student');
  await upsertUser(4, 'M001', '王师傅', null, 'enterprise_mentor');

  // ---------- 批次 ----------
  await query(
    `INSERT INTO gt_batch
       (id, org_id, name, start_date, end_date, status, checkin_enabled, checkin_radius, created_by)
     VALUES (1, 2, '2027届顶岗实习（演示批次）', '2027-03-01', '2027-09-30', 'active', 1, 500, 1)
     ON DUPLICATE KEY UPDATE name = VALUES(name), status = 'active'`
  );
  await query(
    `INSERT INTO gt_batch_class (batch_id, class_org_id) VALUES (1, 4)
     ON DUPLICATE KEY UPDATE batch_id = VALUES(batch_id)`
  );

  // ---------- 企业 / 岗位 ----------
  await query(
    `INSERT INTO gt_enterprise (id, name, industry, address, lat, lng, contact_name, contact_phone)
     VALUES (1, '演示机械制造有限公司', '装备制造', '牡丹江市爱民区示例路 1 号', 44.5512345, 129.6123456, '王师傅', '13800000000')
     ON DUPLICATE KEY UPDATE name = VALUES(name), lat = VALUES(lat), lng = VALUES(lng)`
  );
  await query(
    `INSERT INTO gt_position (id, enterprise_id, name, jd, headcount)
     VALUES (1, 1, '设备维护实习生', '负责车间设备日常巡检、保养记录、简单故障排查', 5)
     ON DUPLICATE KEY UPDATE name = VALUES(name)`
  );

  // ---------- 实习安排 ----------
  await query(
    `INSERT INTO gt_placement
       (id, batch_id, student_id, position_id, school_teacher_id, enterprise_mentor_id, start_date, status)
     VALUES (1, 1, 3, 1, 2, 4, '2027-03-01', 'active')
     ON DUPLICATE KEY UPDATE status = 'active'`
  );

  // ---------- 协议 ----------
  await query(
    `INSERT INTO gt_agreement (placement_id, type, status)
     VALUES (1, 'tripartite', 'signed'), (1, 'insurance', 'signed')
     ON DUPLICATE KEY UPDATE status = VALUES(status)`
  );

  console.log('演示数据已写入');
  console.log('账号：admin / T001 / 2024010101 / M001');
  console.log('统一密码：' + DEMO_PASSWORD);
}

main()
  .catch((e) => {
    console.error('初始化失败:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
