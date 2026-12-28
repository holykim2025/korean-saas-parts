#!/usr/bin/env python3
"""PPTX 의 한글 단어가 줄 끝에서 중간에 잘리지 않게 고친다. 원본은 그대로 두고 새 파일을 만든다.
사용: python fix_linebreak.py 입력.pptx [출력.pptx] [--heading-font 이름] [--body-font 이름]"""
import argparse, re, sys, zipfile
from pathlib import Path
from xml.sax.saxutils import quoteattr
import xml.dom.minidom as minidom

PART = re.compile(r"ppt/(slides|slideLayouts|slideMasters|notesSlides)/[^/]+\.xml$")
THEME = re.compile(r"ppt/theme/theme\d+\.xml$")
PPR = re.compile(r"<a:(pPr|lvl[1-9]pPr|defPPr)\b([^>]*?)(/?)>")

def set_ppr(m):
    attrs = re.sub(r'\s(?:eaLnBrk|latinLnBrk)="[^"]*"', "", m[2]).rstrip()
    return f'<a:{m[1]}{attrs} eaLnBrk="0" latinLnBrk="0"{m[3]}>'

def set_lang(m):
    tag = m[0]
    if 'lang="en-US"' not in re.sub(r'altLang="[^"]*"', "", tag):
        return tag
    tag = re.sub(r'\saltLang="[^"]*"', "", tag)  # 같은 속성이 두 번 들어가면 파일이 깨진다
    return re.sub(r'\slang="en-US"', ' lang="ko-KR" altLang="en-US"', tag, count=1)

def fix_part(x):
    x = PPR.sub(set_ppr, x)
    x = re.sub(r"<a:p>(?!\s*<a:pPr)", '<a:p><a:pPr eaLnBrk="0" latinLnBrk="0"/>', x)
    return re.sub(r"<a:(?:rPr|endParaRPr|defRPr)\b[^>]*>", set_lang, x)

def set_font(x, kind, name):
    pat = re.compile(rf'(<a:{kind}Font>.*?<a:ea typeface=)"[^"]*"', re.S)
    return pat.sub(lambda m: m[1] + quoteattr(name), x, count=1)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("dst", nargs="?")
    ap.add_argument("--heading-font"); ap.add_argument("--body-font")
    a = ap.parse_args()
    src = Path(a.src)
    dst = Path(a.dst) if a.dst else src.with_name(src.stem + "_줄바꿈.pptx")
    if src.resolve() == dst.resolve():
        sys.exit("입력과 출력이 같습니다. 다른 이름을 주세요")
    n = 0
    with zipfile.ZipFile(src) as zi, zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zo:
        for it in zi.infolist():
            data = zi.read(it.filename)
            new = None
            if PART.match(it.filename):
                new = fix_part(data.decode("utf-8")); n += 1
            elif THEME.match(it.filename) and (a.heading_font or a.body_font):
                new = data.decode("utf-8")
                if a.heading_font: new = set_font(new, "major", a.heading_font)
                if a.body_font: new = set_font(new, "minor", a.body_font)
            if new is not None:
                data = new.encode("utf-8")
                minidom.parseString(data)  # 깨진 결과는 저장하지 않는다
            zo.writestr(it, data)
    print(f"완료: {n}개 화면·틀 수정 -> {dst}")

if __name__ == "__main__":
    main()
