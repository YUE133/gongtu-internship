# -*- coding: utf-8 -*-
"""将工作室入驻申请报告生成为排版好的 Word 文档"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "工途-工作室入驻申请报告.docx")

SONG = "宋体"
HEI = "黑体"
KAI = "楷体"

doc = Document()

# ---------- 页面设置 ----------
sec = doc.sections[0]
sec.page_width = Cm(21.0)
sec.page_height = Cm(29.7)
sec.top_margin = Cm(2.54)
sec.bottom_margin = Cm(2.54)
sec.left_margin = Cm(3.0)
sec.right_margin = Cm(2.6)


def set_run_font(run, cn=SONG, size=12, bold=False, color=None):
    run.font.name = "Times New Roman"
    run.font.size = Pt(size)
    run.bold = bold
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:eastAsia"), cn)
    rfonts.set(qn("w:ascii"), "Times New Roman")
    rfonts.set(qn("w:hAnsi"), "Times New Roman")
    if color:
        run.font.color.rgb = color


def para(text="", cn=SONG, size=12, bold=False, align=None, indent=True,
         space_before=0, space_after=6, line=1.5, color=None):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line
    if indent:
        pf.first_line_indent = Pt(size * 2)
    if align is not None:
        p.alignment = align
    if text:
        r = p.add_run(text)
        set_run_font(r, cn, size, bold, color)
    return p


def h1(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(14)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.5
    pf.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, HEI, 15, True)
    return p


def h2(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(8)
    pf.space_after = Pt(4)
    pf.line_spacing = 1.5
    pf.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, HEI, 12.5, True)
    return p


def bullet(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Pt(24)
    pf.first_line_indent = Pt(0)
    pf.space_after = Pt(3)
    pf.line_spacing = 1.5
    r = p.add_run("· " + text)
    set_run_font(r, SONG, 12)
    return p


def note(text):
    """灰色提示块，楷体"""
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Pt(18)
    pf.right_indent = Pt(12)
    pf.space_before = Pt(4)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.25
    r = p.add_run(text)
    set_run_font(r, KAI, 10.5, False, RGBColor(0x80, 0x80, 0x80))
    return p


def table(headers, rows, widths=None):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    hdr = t.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = ""
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.space_before = Pt(2)
        r = p.add_run(h)
        set_run_font(r, HEI, 10.5, True)
        # 表头浅灰底
        shd = OxmlElement("w:shd")
        shd.set(qn("w:fill"), "EFEFEF")
        hdr[i]._tc.get_or_add_tcPr().append(shd)
    for row in rows:
        cells = t.add_row().cells
        for i, val in enumerate(row):
            cells[i].text = ""
            p = cells[i].paragraphs[0]
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.line_spacing = 1.15
            if i == 0:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(str(val))
            set_run_font(r, SONG, 10.5)
    if widths:
        for i, w in enumerate(widths):
            for row in t.rows:
                row.cells[i].width = Cm(w)
    # 表后空一行
    para("", indent=False, space_after=0, line=1.0)
    return t


def add_page_number(paragraph):
    run = paragraph.add_run()
    set_run_font(run, SONG, 9)
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "end")
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)


# ---------- 页脚页码 ----------
footer_p = sec.footer.paragraphs[0]
footer_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_page_number(footer_p)

# ==================== 封面 ====================
for _ in range(5):
    para("", indent=False, space_after=0)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("“工途”项目")
set_run_font(r, HEI, 26, True)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(6)
r = p.add_run("入驻创新创业工作室申请报告")
set_run_font(r, HEI, 22, True)

para("", indent=False, space_after=0)
para("", indent=False, space_after=0)

cover_items = [
    ("申请团队", "【团队名称】"),
    ("项目负责人", "【姓名】"),
    ("所在学院", "【学院 / 专业 / 班级】"),
    ("指导教师", "【姓名 / 职称 / 部门】"),
    ("申请日期", "2026 年 11 月"),
]
for k, v in cover_items:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(10)
    r1 = p.add_run(k + "：")
    set_run_font(r1, HEI, 13, True)
    r2 = p.add_run(v)
    set_run_font(r2, SONG, 13)

for _ in range(4):
    para("", indent=False, space_after=0)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("二〇二六年十一月")
set_run_font(r, SONG, 12)

doc.add_page_break()

# ==================== 正文 ====================
note("使用说明：本文档用于校内申请，需填写真实姓名、学院、校名。"
     "大赛提交材料必须匿名，两套材料请分开存档，不要混用。")

# 一、项目概述
h1("一、项目概述")
para("“工途”是面向高职院校顶岗实习环节的 AI 过程管理与安全预警系统。它用大模型读懂学生实习周报，"
     "识别情绪、权益、安全三类早期风险信号，并为企业导师提供 AI 助手，把目前“Excel + 微信群”的粗放管理，"
     "升级为可留痕、可预警、可追溯的数字化管理。")
para("项目源于团队成员亲身经历的实习痛点，已具备产品原型，计划于 2027 年参加中国国际大学生创新大赛职教赛道，"
     "并争取在 2027 年内完成本校试点与首批院校签约。")

# 二、项目背景
h1("二、项目背景：本校顶岗实习管理的现实痛点")
note("写作提示：这一段必须写本校的真实情况，校内评委最反感空谈全国数据。以下四点请逐条替换。")
para("1. 管理半径过大：我校每年有【X】名学生进入【X】余家合作企业实习，实习指导老师人均负责【X】名学生，"
     "只能靠电话和微信群抽查，过程基本“看不见”。")
para("2. 周报流于形式：学生周报普遍复制粘贴，教师无精力逐份批阅，实习指导质量难以评估，也无法形成教学诊改材料。")
para("3. 安全与权益风险：加班、岗位不符、补贴拖欠等问题缺乏早期发现机制，一旦出事，学校处于被动追责地位。")
para("4. 数据无法沉淀：实习数据散落在各专业、各老师的表格里，无法支撑专业建设、双高验收、教学成果奖申报。")
para("一句话概括：学校花了很多精力管实习，但管的是“有没有交表”，不是“学生过得好不好”。", bold=True)

# 三、解决方案
h1("三、解决方案与产品进展")
h2("3.1 核心功能（当前聚焦四项）")
table(
    ["功能", "解决的问题"],
    [
        ["AI 周报批改与成长画像", "周报没人看 → 每份都有反馈"],
        ["异常语义预警", "出事才知道 → 事前识别情绪/权益/安全风险"],
        ["企业导师 AI 助手", "企业不愿带 → 降低带教成本"],
        ["校方驾驶舱", "数据散乱 → 一键生成管理报告"],
    ],
    widths=[5.0, 10.0],
)

h2("3.2 当前进展")
bullet("已完成需求调研：【X】名实习生、【X】名指导老师访谈")
bullet("已完成产品原型设计（可现场演示）")
bullet("开发中：周报批改与预警模块，预计【2027 年 X 月】完成 MVP")
bullet("待启动：本校【X】专业试点")
note("诚实原则：如果原型还没做出来，就写“设计中”，不要写“已完成”。校内答辩一问就露馅，"
     "而且会连累指导老师。")

# 四、团队
h1("四、团队构成与分工")
table(
    ["姓名", "学院 / 专业", "分工", "每周投入"],
    [
        ["【】", "【】", "项目负责人，产品与对外合作", "【10】小时"],
        ["【】", "【】", "技术开发", "【15】小时"],
        ["【】", "【】", "教育研究与课程衔接", "【8】小时"],
        ["【】", "【】", "数据标注与用户运营", "【8】小时"],
        ["【企业导师】", "【合作企业】", "企业端需求与资源", "按需"],
    ],
    widths=[2.6, 4.0, 5.4, 3.0],
)
para("指导教师：【姓名】老师，【部门】，负责政策指导与校内资源协调。", bold=True)

# 五、工作室使用规划
h1("五、工作室使用规划")
note("这是申请办公区的核心章节，必须写清楚“这个空间你们打算怎么用”，否则学校会担心占着地方不用。")

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(4)
p.paragraph_format.line_spacing = 1.5
r = p.add_run("申请面积：")
set_run_font(r, HEI, 12, True)
r = p.add_run("约【15–25】平方米，可容纳【4–6】个工位")
set_run_font(r, SONG, 12)

p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(8)
p.paragraph_format.line_spacing = 1.5
r = p.add_run("使用时段：")
set_run_font(r, HEI, 12, True)
r = p.add_run("工作日【18:00–22:00】+ 周末全天（不与课程冲突）")
set_run_font(r, SONG, 12)

table(
    ["区域", "用途"],
    [
        ["研发工位", "团队日常开发、代码协作"],
        ["讨论区", "每周例会、需求评审、用户访谈"],
        ["演示角", "路演排练、校企来访接待、原型演示"],
    ],
    widths=[4.0, 11.0],
)
para("空间使用承诺：", bold=True, indent=False)
bullet("每周至少【4】天有人在岗，实行排班制；")
bullet("每月提交一次《工作室使用与项目进展简报》；")
bullet("保持卫生与安全，遵守工作室各项管理规定；")
bullet("若连续【1】个月未使用或项目终止，主动退还空间。")

# 六、里程碑
h1("六、阶段目标与里程碑")
table(
    ["时间", "目标", "可验证成果"],
    [
        ["2027.01", "完成 MVP", "可演示的系统 + 软著申请受理"],
        ["2027.03", "本校试点启动", "教务处试点支持函 + 【1】个专业【X】名学生使用"],
        ["2027.05", "参加校赛", "校赛入围 / 获奖"],
        ["2027.07", "参加省赛", "省赛参赛材料完整提交"],
        ["2027.12", "首批客户", "【2–3】所院校签约或试用协议"],
    ],
    widths=[2.4, 4.2, 8.4],
)
note("里程碑要“可验证”。学校最怕“我们会努力”，最喜欢“某月某日交付什么”。")

# 七、预期成果
h1("七、预期成果与对学校的价值")
note("这一节决定评审老师给不给你签字，要写得让学校觉得“支持你们是笔划算的买卖”。")
items = [
    ("1. 为学校争取双创荣誉", "项目瞄准中国国际大学生创新大赛职教赛道，目标省赛奖项。学校双创工作有明确的获奖考核指标，这是最直接的贡献。"),
    ("2. 形成可复制的实习管理方案", "试点跑通后，可向全校推广，直接服务学校顶岗实习管理规范化，为教学诊改、双高验收提供数据材料。"),
    ("3. 产出知识产权", "计划申请软件著作权【1–2】项，丰富学校科研成果。"),
    ("4. 打造校企合作案例", "项目一端连学校、一端连企业，可作为产教融合、校企协同育人的典型案例对外宣传。"),
    ("5. 培育学生创业典型", "团队成员以本校学生为主，可形成“学生创业带动就业”的示范效应。"),
    ("6. 支撑教学成果奖申报", "实习过程数据与育人模式，可作为教学成果奖的支撑材料。"),
]
for title, body in items:
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.5
    r = p.add_run(title)
    set_run_font(r, HEI, 12, True)
    para(body)

# 八、资源需求
h1("八、资源需求")
table(
    ["项目", "需求", "说明"],
    [
        ["办公空间", "【15–25】㎡", "见第五节"],
        ["设备", "【电脑 X 台 / 白板 / 投影】", "自备【X】台，申请支持【X】台"],
        ["经费", "【X】元", "服务器与 API 费用、软著申请费、参赛差旅"],
        ["校内协调", "教务处 / 校企合作办对接", "试点落地需要"],
    ],
    widths=[3.4, 5.6, 6.0],
)
note("如果不需要经费，就写“暂不需要经费支持”，反而加分。")

# 九、管理制度
h1("九、管理制度与风险承诺")
commit_items = [
    "遵守规定：严格执行工作室管理办法，服从统一管理；",
    "安全责任：指定【姓名】为安全责任人，负责用电、消防、门禁；",
    "学习优先：项目不影响成员正常学业，成员学业预警时主动缩减投入；",
    "成果归属：项目知识产权归属按学校相关规定执行，团队不擅自对外转让；",
    "退出机制：项目终止或团队解散时，主动交还空间与设备。",
]
for i, it in enumerate(commit_items, 1):
    para(f"{i}. {it}")
note("重要提醒：第 4 条是很多团队踩坑的地方。知识产权归属一定要提前和指导老师、创新创业学院谈清楚："
     "哪些算学生个人成果，哪些算职务成果，将来商业化时学校占不占股。提前把规则说清楚，"
     "后面才不会扯皮。")

# 十、结语
h1("十、结语")
para("“工途”不是凭空想出来的点子，而是团队成员在自己实习时踩过的坑。我们希望把这个坑填上，"
     "先让自己学校的学生受益，再推广到更多职业院校。")
para("恳请学校批准入驻，我们愿意用具体成果来证明这个空间用得值。")

para("", indent=False, space_after=16)

p = doc.add_paragraph()
p.paragraph_format.line_spacing = 1.8
r = p.add_run("申请人：")
set_run_font(r, HEI, 12, True)
r = p.add_run("【姓名】")
set_run_font(r, SONG, 12)

p = doc.add_paragraph()
p.paragraph_format.line_spacing = 1.8
r = p.add_run("指导教师意见：")
set_run_font(r, HEI, 12, True)

p = doc.add_paragraph()
p.paragraph_format.line_spacing = 1.8
p.paragraph_format.left_indent = Pt(72)
r = p.add_run("（签字）　　　　年　　月　　日")
set_run_font(r, SONG, 12)

# 附
h1("附：申请前要确认的 5 件事")
tips = [
    ("先问清楚模板", "多数学校有固定的申请表、答辩流程和评分表，先用学校的表，再附这份报告，不要反过来。"),
    ("找对推荐人", "指导教师最好是教务处或校企合作办的老师，项目就是他们的工作抓手，推荐力度完全不同。"),
    ("答辩准备 3 分钟", "校内评审一般让你讲 3–5 分钟，核心三句话：解决什么问题、已经做了什么、能给学校带来什么。"),
    ("承诺写保守", "校赛获奖、省赛入围这类承诺要留余地，学校怕“吹了牛没兑现”。"),
    ("两套材料分开", "这份写真实校名和人名；大赛 BP 和 PPT 必须匿名，别搞混。"),
]
for i, (t, b) in enumerate(tips, 1):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.5
    r = p.add_run(f"{i}. {t}——")
    set_run_font(r, HEI, 12, True)
    r = p.add_run(b)
    set_run_font(r, SONG, 12)

doc.save(OUT)
print("已生成:", OUT)
print("大小:", os.path.getsize(OUT), "bytes")
