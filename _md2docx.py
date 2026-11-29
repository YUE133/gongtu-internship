# -*- coding: utf-8 -*-
"""简易 Markdown → Word 转换器（支持标题/段落/表格/代码块/列表/粗体/行内代码/引用）"""
import os
import re
import sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

SONG, HEI, KAI, MONO = "宋体", "黑体", "楷体", "Consolas"


def set_font(run, cn=SONG, size=10.5, bold=False, color=None, mono=False):
    run.font.name = MONO if mono else "Times New Roman"
    run.font.size = Pt(size)
    run.bold = bold
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:eastAsia"), cn)
    rfonts.set(qn("w:ascii"), MONO if mono else "Times New Roman")
    rfonts.set(qn("w:hAnsi"), MONO if mono else "Times New Roman")
    if color:
        run.font.color.rgb = color


def shade(element, fill="F4F4F4"):
    pPr = element.get_or_add_pPr() if hasattr(element, "get_or_add_pPr") else element
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    pPr.append(shd)


def add_rich(p, text, size=10.5, cn=SONG, base_bold=False):
    tokens = re.split(r"(\*\*.+?\*\*|`[^`]+`)", text)
    for tok in tokens:
        if not tok:
            continue
        if tok.startswith("**") and tok.endswith("**") and len(tok) > 4:
            r = p.add_run(tok[2:-2])
            set_font(r, cn, size, True)
        elif tok.startswith("`") and tok.endswith("`") and len(tok) > 2:
            r = p.add_run(tok[1:-1])
            set_font(r, MONO, size - 1, base_bold, RGBColor(0xC0, 0x39, 0x2B), mono=True)
        else:
            r = p.add_run(tok)
            set_font(r, cn, size, base_bold)


def add_code_block(doc, lines):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Pt(12)
    pf.space_before = Pt(4)
    pf.space_after = Pt(8)
    pf.line_spacing = 1.05
    pf.keep_together = True
    shade(p._p, "F2F2F2")
    r = p.add_run("\n".join(lines))
    set_font(r, MONO, 8.5, mono=True)


def add_table(doc, rows):
    if not rows:
        return
    ncol = max(len(r) for r in rows)
    t = doc.add_table(rows=0, cols=ncol)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = True
    for idx, row in enumerate(rows):
        cells = t.add_row().cells
        for i in range(ncol):
            val = row[i] if i < len(row) else ""
            cells[i].text = ""
            p = cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.1
            if idx == 0:
                add_rich(p, val, 9.5, HEI, base_bold=True)
                shade(cells[i]._tc.get_or_add_tcPr(), "EFEFEF")
            else:
                add_rich(p, val, 9.5, SONG)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def is_table_line(s):
    s = s.strip()
    return s.startswith("|") and s.endswith("|") and len(s) > 1


def split_row(s):
    s = s.strip()
    s = s[1:-1]
    return [c.strip() for c in s.split("|")]


def convert(md_path, out_path, title):
    with open(md_path, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
    sec.top_margin = sec.bottom_margin = Cm(2.2)
    sec.left_margin = Cm(2.4)
    sec.right_margin = Cm(2.2)

    # 页脚页码
    fp = sec.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = fp.add_run()
    set_font(run, SONG, 9)
    f1 = OxmlElement("w:fldChar"); f1.set(qn("w:fldCharType"), "begin")
    it = OxmlElement("w:instrText"); it.set(qn("xml:space"), "preserve"); it.text = "PAGE"
    f2 = OxmlElement("w:fldChar"); f2.set(qn("w:fldCharType"), "end")
    run._r.append(f1); run._r.append(it); run._r.append(f2)

    i = 0
    n = len(lines)
    table_buf = []

    def flush_table():
        nonlocal table_buf
        if table_buf:
            add_table(doc, table_buf)
            table_buf = []

    while i < n:
        line = lines[i]
        stripped = line.strip()

        # 代码块
        if stripped.startswith("```"):
            flush_table()
            i += 1
            code = []
            while i < n and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            add_code_block(doc, code)
            continue

        # 表格
        if is_table_line(stripped):
            row = split_row(stripped)
            if re.match(r"^[\s\-:|]+$", "|".join(row)):
                i += 1
                continue
            table_buf.append(row)
            i += 1
            continue
        else:
            if table_buf:
                add_table(doc, table_buf)
                table_buf = []

        if not stripped:
            i += 1
            continue

        # 分割线
        if re.match(r"^(-{3,}|\*{3,})$", stripped):
            i += 1
            continue

        # 标题
        m = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if m:
            level = len(m.group(1))
            text = re.sub(r"\*\*", "", m.group(2))
            sizes = {1: 18, 2: 15, 3: 12.5, 4: 11.5}
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.space_before = Pt(14 if level <= 2 else 9)
            pf.space_after = Pt(6 if level <= 2 else 4)
            pf.keep_with_next = True
            r = p.add_run(text)
            set_font(r, HEI, sizes[level], True)
            i += 1
            continue

        # 引用
        if stripped.startswith(">"):
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.left_indent = Pt(18)
            pf.space_after = Pt(6)
            pf.line_spacing = 1.25
            add_rich(p, stripped.lstrip("> ").strip(), 9.5, KAI)
            for r in p.runs:
                r.font.color.rgb = RGBColor(0x70, 0x70, 0x70)
            i += 1
            continue

        # 列表
        m = re.match(r"^([-*])\s+(.*)$", stripped)
        if m:
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.left_indent = Pt(20)
            pf.space_after = Pt(2)
            pf.line_spacing = 1.35
            add_rich(p, "• " + m.group(2), 10.5)
            i += 1
            continue

        m = re.match(r"^(\d+[.)])\s+(.*)$", stripped)
        if m:
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.left_indent = Pt(20)
            pf.space_after = Pt(2)
            pf.line_spacing = 1.35
            add_rich(p, m.group(1) + " " + m.group(2), 10.5)
            i += 1
            continue

        # 普通段落
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_after = Pt(5)
        pf.line_spacing = 1.4
        add_rich(p, stripped, 10.5)
        i += 1

    if table_buf:
        add_table(doc, table_buf)

    doc.save(out_path)
    return out_path


if __name__ == "__main__":
    base = os.path.dirname(os.path.abspath(__file__))
    tech = os.path.join(base, "技术方案")
    jobs = [
        (os.path.join(tech, "接口清单.md"), os.path.join(tech, "接口清单.docx")),
        (os.path.join(tech, "AI-Prompt模板.md"), os.path.join(tech, "AI-Prompt模板.docx")),
        (os.path.join(base, "产品需求文档-PRD.md"), os.path.join(base, "产品需求文档-PRD.docx")),
    ]
    for src, dst in jobs:
        if not os.path.exists(src):
            print("跳过（不存在）:", src)
            continue
        convert(src, dst, os.path.basename(src))
        print("已生成:", dst, os.path.getsize(dst), "bytes")
