// 솔라피 계정 점검(읽기 전용): 잔액, 발신번호, 카카오 채널, 알림톡 템플릿 심사 결과, 최근 발송 100건
// 사용: node check.mjs [.env 파일] [결과파일]
// 필요: SOLAPI_API_KEY, SOLAPI_API_SECRET / 선택: SOLAPI_PFID(이 채널의 템플릿만)
import { readFileSync, writeFileSync } from "node:fs";
import { createHmac, randomBytes } from "node:crypto";

const [envFile, outFile = "solapi-out.json"] = process.argv.slice(2);
const env = { ...process.env };
if (envFile) for (const l of readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const m = /^([A-Z_]+)=(.*)$/.exec(l);
  if (m) env[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
}
const { SOLAPI_API_KEY: KEY, SOLAPI_API_SECRET: SECRET, SOLAPI_PFID: PFID } = env;
const BASE = env.SOLAPI_BASE || "https://api.solapi.com";
if (!KEY || !SECRET) { console.error("SOLAPI_API_KEY / SOLAPI_API_SECRET 이 없습니다"); process.exit(1); }
const mask = (p) => String(p ?? "").replace(/^(\d{3})\d+(\d{4})$/, "$1****$2");

async function get(path) {
  const date = new Date().toISOString(), salt = randomBytes(16).toString("hex");
  const signature = createHmac("sha256", SECRET).update(date + salt).digest("hex");
  try {
    const r = await fetch(BASE + path, {
      headers: { Authorization: `HMAC-SHA256 apiKey=${KEY}, date=${date}, salt=${salt}, signature=${signature}` },
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { j } : { error: `${r.status} ${j.errorCode ?? ""} ${j.errorMessage ?? ""}`.trim() };
  } catch (e) { return { error: String(e.message) }; }
}
const [bal, snd, ch, tp, ms] = await Promise.all([
  get("/cash/v1/balance"),
  get("/senderid/v1/numbers"), // limit 를 붙이면 400 이 난다
  get("/kakao/v2/channels?limit=20"),
  get("/kakao/v2/templates?limit=100"),
  get("/messages/v4/list?limit=100"),
]);
const use = (r, f) => (r.error ? { error: r.error } : f(r.j));
const list = ms.error ? [] : Object.values(ms.j.messageList ?? {});
const summary = {};
for (const m of list) { const k = `${m.type}:${m.statusCode}`; summary[k] = (summary[k] ?? 0) + 1; }
const out = {
  checkedAt: new Date().toISOString(),
  balance: use(bal, (j) => ({ balance: j.balance, point: j.point, lowBalanceAlert: j.lowBalanceAlert })),
  senders: use(snd, (j) => (j.senderIds ?? j.senderIdList ?? []).map((s) => ({ phone: mask(s.phoneNumber), status: s.status, expireAt: s.expireAt }))),
  channels: use(ch, (j) => (j.channelList ?? []).map((c) => ({ searchId: c.searchId }))),
  templates: use(tp, (j) => (j.templateList ?? []).filter((t) => !PFID || t.channelId === PFID).map((t) => ({
    name: t.name, status: t.status, updated: t.dateUpdated,
    lastComment: String((t.comments ?? []).at(-1)?.content ?? "").replace(/\s+/g, " ").slice(0, 200),
  }))),
  // 문자 본문은 고객 이름이 섞일 수 있어 남기지 않는다
  recent: use(ms, () => list.map((m) => ({ at: m.dateCreated, type: m.type, to: mask(m.to), code: m.statusCode, reason: m.reason ?? m.statusMessage }))),
  recentSummary: summary,
};
writeFileSync(outFile, JSON.stringify(out, null, 1), "utf8");
console.log(`잔액 ${out.balance.balance ?? "확인 실패"} · 최근 발송 ${JSON.stringify(summary)} → ${outFile}`);
const errors = ["balance", "senders", "channels", "templates", "recent"].filter((k) => out[k].error);
if (errors.length) { console.error("조회 실패: " + errors.map((k) => `${k}(${out[k].error})`).join(", ")); process.exitCode = 2; }
