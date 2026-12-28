// 글 제목으로 공유 카드(1200x630) 그림을 서버에서 그린다. 한글 줄바꿈을 어절 단위로 맞춘다.
// 그리기: npm i @resvg/resvg-js   글꼴: 한글 글꼴 파일(TTF/OTF)을 직접 준비해 함께 배포
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** 글꼴에 없는 이모지는 빈칸이나 네모로 나오므로 뺀다 */
export const stripEmoji = (s) => String(s ?? "").replace(/(?![0-9#*])\p{Emoji_Presentation}|\p{Extended_Pictographic}|[\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]/gu, "").replace(/\s+/g, " ").trim();
const cw = (ch) => (/[\x00-\x7F]/.test(ch) ? 0.58 : 1);
const width = (s) => [...s].reduce((a, ch) => a + cw(ch), 0);

/** 한글 1칸, 영문·숫자 0.58칸으로 세어 max 칸 안에서 어절 단위로 나눈다 */
export function wrapKorean(text, max) {
  const lines = [];
  let cur = "";
  for (let word of stripEmoji(text).split(" ").filter(Boolean)) {
    while (width(word) > max) { // 한 줄보다 긴 단어만 중간에서 자른다
      if (cur) { lines.push(cur); cur = ""; }
      const cs = [...word];
      let k = 0, acc = 0;
      while (k < cs.length && acc + cw(cs[k]) <= max) acc += cw(cs[k++]);
      k = Math.max(1, k);
      lines.push(cs.slice(0, k).join(""));
      word = cs.slice(k).join("");
    }
    if (!word) continue;
    if (!cur) cur = word;
    else if (width(cur + " " + word) <= max) cur += " " + word;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}
export const clampLines = (lines, n) => (lines.length <= n ? lines : [...lines.slice(0, n - 1), [...lines[n - 1]].slice(0, -1).join("") + "…"]);

export function ogCardSvg({ title, label = "", brand = "", footer = "", colors = ["#1F3A8A", "#0F766E"], accent = "#FDE68A", font = "sans-serif" }) {
  let size = 76, lines = wrapKorean(title, 13.6);
  if (lines.length > 3) { size = 62; lines = clampLines(wrapKorean(title, 16.8), 4); }
  const lh = size * 1.25, top = 322 - ((lines.length - 1) * lh) / 2 + size * 0.35;
  const t = (x, y, s, w, txt, extra = "") => `<text x="${x}" y="${Math.round(y)}" font-family="${esc(font)}" font-size="${s}" font-weight="${w}" fill="#fff" ${extra}>${esc(txt)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${esc(colors[0])}"/><stop offset="1" stop-color="${esc(colors[1])}"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/>${
    label ? t(72, 104, 28, 700, stripEmoji(label), 'fill-opacity=".85"') : ""}${lines.map((l, i) => t(72, top + i * lh, size, 700, l)).join("")
    }<rect x="72" y="532" width="72" height="6" fill="${esc(accent)}"/>${t(72, 582, 30, 700, stripEmoji(brand))}${footer ? t(1128, 582, 26, 400, stripEmoji(footer), 'text-anchor="end" fill-opacity=".8"') : ""}</svg>`;
}
/** fontFiles 는 파일 경로로 넘길 것. 버퍼로 넘기면 일부 리눅스 서버에서 글자가 빠진 일이 있었다 */
export async function renderPng(svg, { fontFiles, fontFamily, width: w = 1200 }) {
  if (!fontFiles?.length) throw new Error("한글 글꼴 파일 경로(fontFiles)가 필요합니다");
  const { existsSync } = await import("node:fs");
  const missing = fontFiles.filter((f) => !existsSync(f));
  if (missing.length) throw new Error("글꼴 파일이 없습니다: " + missing.join(", "));
  const { Resvg } = await import("@resvg/resvg-js");
  return new Resvg(svg, { fitTo: { mode: "width", value: w }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: fontFamily } }).render().asPng();
}
