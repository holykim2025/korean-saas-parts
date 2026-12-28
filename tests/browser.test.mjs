import test from "node:test"; import assert from "node:assert/strict";
import { createPayRecover, failureReason, orderMethods, attach } from "../skills/portone-pay-recover/pay-recover.mjs";
import { verifyPortone } from "../skills/portone-pay-recover/verify-server.mjs";
import { inAppKind, externalOpenUrl, planPayment } from "../skills/inapp-pay-guard/inapp.mjs";
import { cropBox, createKakaoShareCard } from "../skills/kakao-share-card/kakao-share-card.mjs";
import * as U from "../skills/kr-user-url/user-url.mjs";

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const setup = (answer) => { let t = 1e6; const log = []; const storage = mem();
  const r = createPayRecover({ verify: async (...a) => { log.push(["verify", ...a]); if (answer instanceof Error) throw answer; return answer; }, onPaid: (x) => log.push(["paid", x.productId]), onRetry: (x) => log.push(["retry", x.reason, x.method]), onUnknown: () => log.push(["unknown"]), storage, now: () => t });
  return { r, log, storage, tick: (ms) => (t += ms) }; };

test("결제: 연달아 복귀해도 조회 1번, 완료 처리 1번", async () => {
  const s = setup("paid"); s.r.start({ paymentId: "p1", productId: "A", method: "card" }); s.tick(20000);
  await Promise.all([s.r.checkPending(), s.r.checkPending(), s.r.checkPending()]); await s.r.checkPending();
  assert.deepEqual(s.log, [["verify", "p1", "A"], ["paid", "A"]]);
});
test("결제: 방금 연 창과 오래된 기록은 건드리지 않음", async () => {
  const s = setup("paid"); s.r.start({ paymentId: "p1" }); s.tick(3000); assert.equal(await s.r.checkPending(), "none");
  s.tick(41 * 60000); assert.equal(await s.r.checkPending(), "none"); assert.equal(s.log.length, 0);
});
test("결제: 실패 코드로 돌아와도 서버가 완료라면 완료", async () => {
  const s = setup("paid"); s.r.start({ paymentId: "p1", productId: "A" });
  await s.r.checkReturn("?paymentId=p1&code=FAIL&message=한도초과"); assert.deepEqual(s.log.at(-1), ["paid", "A"]);
});
test("결제: 미결제면 이유와 함께 재시도, 모르면 재시도 금지", async () => {
  const s = setup("unpaid"); s.r.start({ paymentId: "p1", productId: "A", method: "card" });
  await s.r.checkReturn("?paymentId=p1&code=X&message=" + encodeURIComponent("카드 한도 초과")); assert.deepEqual(s.log.at(-1), ["retry", "money", "card"]);
  for (const a of ["error", "pending", new Error("net")]) { const e = setup(a); await e.r.checkReturn("?paymentId=p9"); assert.deepEqual(e.log.at(-1), ["unknown"]); }
  assert.equal(failureReason("사용자 취소"), "cancel"); assert.equal(failureReason(null), "stopped");
  assert.deepEqual(orderMethods(["card", "kakao", "toss"], { last: "toss", failed: "card" }), ["toss", "kakao", "card"]);
  assert.deepEqual(orderMethods(["card", "kakao"], { last: "card", failed: "card" }), ["kakao", "card"]);
});
test("결제: 주소로 돌아오면 처리 뒤 주소 정리, 망가진 저장소도 견딤", async () => {
  const s = setup("paid"); let url; const ev = () => {};
  await attach(s.r, { location: { search: "?paymentId=z", pathname: "/pay" }, history: { replaceState: (_a, _b, u) => (url = u) }, document: { addEventListener: ev }, addEventListener: ev });
  assert.equal(url, "/pay");
  const bad = { getItem() { throw 1; }, setItem() { throw 1; }, removeItem() { throw 1; } };
  const r = createPayRecover({ verify: async () => "paid", onPaid() {}, onRetry() {}, storage: bad }); r.start({ paymentId: "a" }); assert.equal(await r.checkPending(), "none");
});
test("서버 확인: 상태·금액·통화", async () => {
  const f = (status, body) => async () => new Response(JSON.stringify(body), { status });
  const v = (fetchImpl, expectedAmount = 1000) => verifyPortone({ paymentId: "p", expectedAmount, secret: "s", fetchImpl });
  const paid = { status: "PAID", amount: { total: 1000 }, currency: "KRW" };
  assert.equal(await v(f(200, paid)), "paid"); assert.equal(await v(f(200, paid), 999), "error"); assert.equal(await v(f(200, paid), NaN), "error");
  assert.equal(await v(f(200, { ...paid, currency: "USD" })), "error"); assert.equal(await v(f(404, {})), "unpaid"); assert.equal(await v(f(500, {})), "error");
  assert.equal(await v(f(200, { status: "READY" })), "unpaid"); assert.equal(await v(f(200, { status: "VIRTUAL_ACCOUNT_ISSUED" })), "pending"); assert.equal(await v(async () => { throw 1; }), "error");
});
const A = "Mozilla/5.0 (Linux; Android 14; SM-S918N; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", I = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
test("인앱: 종류 판별", () => {
  assert.equal(inAppKind(A + " KAKAOTALK/26.7.2 (INAPP)"), "kakaotalk"); assert.equal(inAppKind(I + " Instagram 300.0"), "instagram"); assert.equal(inAppKind(I + " NAVER(inapp; search; 1)"), "naver");
  assert.equal(inAppKind(I + " [FBAN/FBIOS]"), "facebook"); assert.equal(inAppKind(A), "other");
  assert.equal(inAppKind("Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"), null); assert.equal(inAppKind("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36"), null); assert.equal(inAppKind(""), null);
});
test("인앱: 여는 주소", () => {
  assert.equal(externalOpenUrl("https://a.kr/p?x=1&y=2#z", A + " KAKAOTALK"), "kakaotalk://web/openExternal?url=https%3A%2F%2Fa.kr%2Fp%3Fx%3D1%26y%3D2%23z");
  assert.equal(externalOpenUrl("https://a.kr/p?x=1#Intent;package=evil", A), "intent://a.kr/p?x=1#Intent;scheme=https;package=com.android.chrome;end");
  assert.equal(externalOpenUrl("https://a.kr", I + " Instagram"), null); assert.throws(() => externalOpenUrl("javascript:alert(1)", A));
  const p = (ua, amount) => planPayment({ amount, resumeUrl: "https://a.kr/pay/1", ua }).action;
  assert.equal(p(A + " KAKAOTALK", 1000), "open"); assert.equal(p(I + " KAKAOTALK", 1000), "open"); assert.equal(p(A + " Instagram", 1000), "pay"); assert.equal(p(A + " Instagram", 300000), "open"); assert.equal(p(I + " Instagram", 500000), "copy"); assert.equal(p("Chrome", 9e9), "pay");
});
test("카카오 공유: 자르기", () => {
  assert.deepEqual(cropBox({ width: 1080, height: 1920, top: 250, bottom: 1700 }), { x: 0, y: 260, width: 1080, height: 1440 });
  assert.deepEqual(cropBox({ width: 1000, height: 500 }), { x: 0, y: 0, width: 1000, height: 500 }); assert.ok(cropBox({ width: 10, height: 10, top: 99, bottom: 5 }).height > 0);
});
test("카카오 공유: 올린 그림 사용, 늦거나 실패하면 대체 그림, 미초기화면 false", async () => {
  const mk = (uploadImage, init = true) => { const sent = []; return { sent, Kakao: { isInitialized: () => init, Share: { uploadImage, sendDefault: (o) => sent.push(o) } }, createCanvas: () => ({ getContext: () => ({ drawImage() {} }), toBlob: (cb) => cb(new Blob(["x"])) }) }; };
  const msg = { title: "t", description: "d", url: "https://a.kr", fallbackImage: { url: "https://a.kr/og.png", width: 1200, height: 630 } }, cv = { width: 100, height: 100 };
  let k = mk(async () => ({ infos: { original: { url: "https://k/1.png", width: 100, height: 100 } } })), s = createKakaoShareCard(k); await s.prepare(cv); assert.equal(await s.send(msg), true); assert.equal(k.sent[0].content.imageUrl, "https://k/1.png");
  k = mk(() => new Promise(() => {})); s = createKakaoShareCard({ ...k, waitMs: 20 }); s.prepare(cv); assert.equal(await s.send(msg), true); assert.equal(k.sent[0].content.imageUrl, "https://a.kr/og.png");
  k = mk(async () => { throw 1; }); s = createKakaoShareCard(k); await s.prepare(cv); assert.equal(await s.send({ ...msg, fallbackImage: undefined }), false);
  k = mk(null, false); assert.equal(await createKakaoShareCard(k).send(msg), false);
});
test("주소 다듬기", () => {
  const eq = (a, b) => assert.equal(U.normalizeUserUrl(a), b, JSON.stringify(a));
  eq("pf.kakao.com/_abc", "https://pf.kakao.com/_abc"); eq("[네이버 지도]\n가게 이름\n서울 강남구\nhttps://naver.me/xAbC12", "https://naver.me/xAbC12"); eq(" \u200Bhttp://a.kr/ ", "https://a.kr/"); eq("htps://a.kr", "https://a.kr"); eq("https://a.kr/x.", "https://a.kr/x"); eq("(https://a.kr/x)", "https://a.kr/x");
  eq("https://ko.wikipedia.org/wiki/서울_(도시)", "https://ko.wikipedia.org/wiki/서울_(도시)"); eq("https://www.youtube.com/@한글핸들", "https://www.youtube.com/@한글핸들"); eq("//a.kr/x", "https://a.kr/x"); eq("tel:0212345678", "tel:0212345678"); eq("/about", "/about"); eq("우리 가게", "우리 가게"); eq("", ""); eq(null, ""); eq("a.kr, 문의주세요", "https://a.kr");
  assert.equal(U.httpsUrlOrNull("javascript:alert(1)"), null); assert.equal(U.httpsUrlOrNull("우리 가게"), null); assert.equal(U.httpsUrlOrNull("https://a@evil.kr"), null); assert.equal(U.httpsUrlOrNull("a.kr"), "https://a.kr");
  for (const [u, ok] of [["https://open.kakao.com/o/x", 1], ["https://bizmessage.kakao.com/chat/open/@x", 1], ["https://kko.to/x", 1], ["https://map.kakao.com/1", 0], ["https://evilkakao.com", 0], ["https://kakao.com.evil.kr", 0], ["x", 0]]) assert.equal(U.isKakaoChatUrl(u), !!ok, u);
});
test("짧은 주소: 허용한 곳만 따라감", async () => {
  const seen = []; const f = async (u) => { seen.push(u); return new Response(null, { status: 302, headers: { location: "https://map.naver.com/p/1" } }); };
  assert.equal(await U.expandShortLink("https://naver.me/x", { fetchImpl: f }), "https://map.naver.com/p/1"); assert.equal(seen.length, 1);
  assert.equal(await U.expandShortLink("http://169.254.169.254/", { fetchImpl: f }), "http://169.254.169.254/"); assert.equal(seen.length, 1);
  assert.equal(await U.expandShortLink("https://naver.me/x", { fetchImpl: async () => { throw 1; } }), "https://naver.me/x");
});
