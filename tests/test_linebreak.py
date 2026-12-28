import subprocess, sys, zipfile, re, tempfile
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches
R = Path(__file__).resolve().parent.parent / "skills/pptx-korean-linebreak/fix_linebreak.py"
d = Path(tempfile.mkdtemp()); src = d / "가.pptx"
p = Presentation(); s = p.slides.add_slide(p.slide_layouts[1]); s.shapes.title.text = "한글 제목"
r = s.placeholders[1].text_frame; r.text = "본문 첫 줄"; q = r.add_paragraph(); q.text = "둘째"; q.level = 1
rp = r.paragraphs[0].runs[0]._r.get_or_add_rPr(); rp.set("lang", "en-US"); rp.set("altLang", "ko-KR")
r.paragraphs[0]._p.get_or_add_pPr().set("eaLnBrk", "1")
t = s.shapes.add_table(2, 2, Inches(1), Inches(4), Inches(4), Inches(1)).table; t.cell(0, 0).text = "표 안 글자"
p.save(src); before = src.read_bytes()
def run(*a): return subprocess.run([sys.executable, str(R), *map(str, a)], capture_output=True, text=True)
o = run(src, "--heading-font", "Paperlogy 7 Bold", "--body-font", "A&B"); assert o.returncode == 0, o.stderr
out = d / "가_줄바꿈.pptx"; assert src.read_bytes() == before
p2 = Presentation(out); assert p2.slides[0].shapes.title.text == "한글 제목"
x = zipfile.ZipFile(out).read("ppt/slides/slide1.xml").decode()
tags = re.findall(r"<a:pPr[^>]*>", x); assert tags and all('eaLnBrk="0"' in t and 'latinLnBrk="0"' in t for t in tags); assert x.count("<a:p>") == len(tags), (x.count("<a:p>"), len(tags))
assert 'eaLnBrk="1"' not in x and x.count('altLang') == x.count('lang="ko-KR"')
m = zipfile.ZipFile(out).read("ppt/slideMasters/slideMaster1.xml").decode(); assert 'eaLnBrk="1"' not in m
th = zipfile.ZipFile(out).read("ppt/theme/theme1.xml").decode(); assert '<a:ea typeface="Paperlogy 7 Bold"' in th and "A&amp;B" in th
o2 = run(out, d / "b.pptx"); assert o2.returncode == 0; assert zipfile.ZipFile(d / "b.pptx").read("ppt/slides/slide1.xml") == zipfile.ZipFile(out).read("ppt/slides/slide1.xml")
assert run(src, src).returncode != 0
print("pptx ok", len(tags))
