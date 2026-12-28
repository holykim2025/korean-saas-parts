// 고객이 붙여 넣은 주소를 검사하기 전에 모양만 바로잡는다. "다듬기"이지 "검사"가 아니다.
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/g;
const WIDE_SPACE = /[\u00A0\u2000-\u200A\u3000]/g;
const URL_IN_TEXT = /https?:\/\/[^\s"'<>]+/i;
const BARE_DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d{2,5})?(?:[/?#][^\s"'<>]*)?$/i;
const TRAIL = /[.,;:!?。、，)\]}>」』】〉》'"’”]$/;

/** 모르는 모양이면 그대로 돌려준다. 뒤에서 https 검사를 반드시 할 것 */
export function normalizeUserUrl(raw, { https = true } = {}) {
  let s = String(raw ?? "").replace(INVISIBLE, "").replace(WIDE_SPACE, " ").trim();
  if (!s) return "";
  if (/^(mailto:|tel:)/i.test(s) || (s.startsWith("/") && !s.startsWith("//"))) return s;
  s = s.replace(/^[<"'“‘([]+/, "").replace(/[>"'”’]+$/, "").trim();
  s = s.replace(/^h?t{1,3}p{1,2}(s?):\/{0,3}(?=[^/\s])/i, (_m, sec) => `http${sec ? "s" : ""}://`); // htps:// 같은 오타
  const found = URL_IN_TEXT.exec(s);
  if (found) s = found[0]; // "[네이버 지도] 가게 이름 https://naver.me/…" 처럼 공유 글 통째로
  else if (s.startsWith("//")) s = "https:" + s.split(/\s/)[0];
  else {
    const first = s.split(/\s+/)[0].replace(/[.,]+$/, "");
    if (!BARE_DOMAIN.test(first)) return s;
    s = "https://" + first;
  }
  while (TRAIL.test(s)) {
    if (s.endsWith(")") && (s.match(/\(/g)?.length ?? 0) >= (s.match(/\)/g)?.length ?? 0)) break; // 짝이 맞는 괄호는 주소의 일부
    s = s.slice(0, -1);
  }
  s = s.replace(/^https?:\/\//i, (p) => p.toLowerCase());
  return https ? s.replace(/^http:\/\//, "https://") : s;
}
/** 저장해도 되는 https 주소면 그 주소, 아니면 null */
export function httpsUrlOrNull(raw) {
  const s = normalizeUserUrl(raw);
  if (!/^https:\/\/[^\s"'<>]+$/.test(s)) return null;
  try { const u = new URL(s); return u.hostname.includes(".") && !u.username ? s : null; } catch { return null; }
}

// 카카오 상담 주소는 모양이 자주 바뀐다(open, pf, bizmessage …). 허용 목록 대신 상담이 아닌 곳만 뺀다
const KAKAO_NOT_CHAT = ["map", "m.map", "place.map", "accounts", "kauth", "kapi", "developers", "cs"].map((h) => h + ".kakao.com");
export function isKakaoChatUrl(url) {
  try {
    const u = new URL(String(url).trim()), h = u.hostname.toLowerCase();
    if (!/^https?:$/.test(u.protocol)) return false;
    return h === "kko.to" || (/(^|\.)kakao\.com$/.test(h) && !KAKAO_NOT_CHAT.includes(h));
  } catch { return false; }
}

const SHORT_HOSTS = ["naver.me", "kko.to", "maps.app.goo.gl", "goo.gl", "g.page"];
export function isShortLink(url) { try { return SHORT_HOSTS.includes(new URL(url).hostname.toLowerCase()); } catch { return false; } }
/** 서버 전용. 허용한 짧은 주소만 따라간다. 실패하면 원래 주소 */
export async function expandShortLink(url, { fetchImpl = fetch, maxHops = 4 } = {}) {
  let cur = url;
  for (let i = 0; i < maxHops && isShortLink(cur); i++) {
    try {
      const r = await fetchImpl(cur, { redirect: "manual", signal: AbortSignal.timeout(5000) });
      const loc = r.headers.get("location");
      if (!loc) break;
      cur = new URL(loc, cur).href;
    } catch { break; }
  }
  return cur.startsWith("https://") ? cur : url;
}
