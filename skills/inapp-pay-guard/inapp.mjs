// 카카오톡·인스타그램 같은 앱 안 브라우저를 알아내고, 결제 전에 바깥 브라우저로 넘긴다.
const NAMES = {
  kakaotalk: "카카오톡", naver: "네이버 앱", instagram: "인스타그램", facebook: "페이스북",
  line: "라인", band: "밴드", daum: "다음 앱", other: "앱 안 브라우저",
};
const currentUa = () => globalThis.navigator?.userAgent ?? "";

/** 앱 안 브라우저면 종류, 일반 브라우저면 null */
export function inAppKind(ua = currentUa()) {
  if (/KAKAOTALK/i.test(ua)) return "kakaotalk";
  if (/NAVER\(inapp|NAVER\b.*inapp/i.test(ua)) return "naver";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
  if (/\bLine\//i.test(ua)) return "line";
  if (/\bBAND\//i.test(ua)) return "band";
  if (/DaumApps|DaumDevice/i.test(ua)) return "daum";
  if (/Android/i.test(ua) && /\bwv\b/i.test(ua)) return "other";
  return null;
}
export const inAppName = (ua) => NAMES[inAppKind(ua)] ?? "";
export const isAndroid = (ua = currentUa()) => /Android/i.test(ua);

/**
 * 바깥 브라우저를 여는 주소. 열 방법이 없으면 null (아이폰의 카카오톡 외 앱: 주소 복사를 안내해야 한다)
 */
export function externalOpenUrl(target, ua = currentUa()) {
  const u = new URL(target);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("http(s) 주소만 열 수 있습니다");
  const kind = inAppKind(ua);
  if (!kind) return null;
  if (kind === "kakaotalk") return "kakaotalk://web/openExternal?url=" + encodeURIComponent(u.href);
  if (!isAndroid(ua)) return null;
  // intent 주소는 # 뒤를 설정값으로 읽는다. 원래 주소의 # 부분은 빼야 깨지지 않는다
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};package=com.android.chrome;end`;
}

/**
 * 결제창을 열기 직전에 부른다.
 * { action: "pay" }                    그대로 결제창을 연다
 * { action: "open", url, app }         url 로 이동시켜 바깥 브라우저에서 이어서 결제
 * { action: "copy", url, app }         자동으로 열 수 없음. 주소 복사와 Safari 안내
 */
export function planPayment({ amount, resumeUrl, ua = currentUa(), limit = 300_000 }) {
  const kind = inAppKind(ua);
  if (!kind) return { action: "pay" };
  // 카카오톡은 금액과 관계없이 넘긴다. 나머지는 앱카드 인증이 흔한 금액부터
  if (kind !== "kakaotalk" && !(Number(amount) >= limit)) return { action: "pay" };
  const url = externalOpenUrl(resumeUrl, ua);
  return url ? { action: "open", url, app: NAMES[kind] } : { action: "copy", url: resumeUrl, app: NAMES[kind] };
}
