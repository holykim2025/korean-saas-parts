// 솔라피 웹훅을 받자마자 200 으로 답하고, 처리는 뒤에서 한다.
// 대량 발송 결과는 한 요청에 백 줄 넘게 온다. 줄마다 DB 를 조회하면 응답이 늦어 실패로 기록될 수 있다.
const pick = (o, keys) => {
  for (const k of keys) if (o?.[k] !== undefined && o[k] !== null && String(o[k]).trim() !== "") return String(o[k]);
  return "";
};
export function phoneDigits(raw) {
  const d = String(raw ?? "").replace(/\D/g, "");
  return d.startsWith("82") ? "0" + d.slice(2) : d;
}
export function rowsOf(body) {
  if (Array.isArray(body)) return body;
  for (const k of ["messages", "messageList", "data", "list", "result"]) if (Array.isArray(body?.[k])) return body[k];
  return body && typeof body === "object" ? [body] : [];
}
/** 한 묶음을 발송 결과(reports)와 받은 문자(inbound)로 나눈다. 같은 messageId 는 마지막 것만 */
export function splitRows(rows) {
  const reports = new Map(), inbound = [];
  for (const m of rows) {
    const messageId = pick(m, ["messageId", "msgId", "id"]);
    const code = pick(m, ["statusCode", "status_code"]);
    if (code) {
      if (messageId) reports.set(messageId, {
        messageId, code, delivered: code === "4000",
        reason: code === "4000" ? null : pick(m, ["statusMessage", "reason"]) || `statusCode ${code}`,
      });
      continue;
    }
    const from = phoneDigits(pick(m, ["from", "sender", "phoneNumber"]));
    const text = pick(m, ["text", "message", "content", "body"]);
    if (from || text) inbound.push({ messageId: messageId || null, from, to: phoneDigits(pick(m, ["to", "receiver", "recipient"])), text });
  }
  return { reports: [...reports.values()], inbound };
}
/**
 * fetch 방식 핸들러(Request → Response). Next.js 라우트, Supabase Edge, Cloudflare 에서 그대로 쓴다.
 * token      내가 정한 긴 문자열. 웹훅 주소 끝에 ?token=… 으로 등록
 * onReports  (reports[]) 한 번에 묶어서 갱신할 것 (where message_id in …)
 * onInbound  (inbound[]) messageId 로 중복 저장을 막을 것
 * waitUntil  플랫폼의 waitUntil / after. 없으면 처리가 끝난 뒤 답한다
 */
export function createSolapiWebhook({ token, onReports, onInbound = async () => {}, waitUntil, onError = console.error }) {
  if (!token) throw new Error("token 이 필요합니다");
  const reply = (b) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
  return async (req) => {
    if (req.method !== "POST") return reply({ ok: true });
    if (new URL(req.url).searchParams.get("token") !== token) return reply({ ok: false }); // 재전송이 쌓이지 않게 200
    const raw = await req.text();
    let body;
    try { body = JSON.parse(raw); } catch { body = Object.fromEntries(new URLSearchParams(raw)); }
    const rows = rowsOf(body);
    const work = (async () => {
      const { reports, inbound } = splitRows(rows);
      if (reports.length) await onReports(reports);
      if (inbound.length) await onInbound(inbound);
    })().catch(onError);
    if (waitUntil) waitUntil(work); else await work;
    return reply({ ok: true, accepted: rows.length });
  };
}
/** 솔라피 그룹 조회의 count 로 실제 도착 결과를 판정. 문자로 대신 간 것은 실패가 아니다(재발송 금지) */
export function classifyGroup(count = {}) {
  const n = (k) => Number(count[k] ?? 0);
  if (n("sentReplacement") > 0) return "sms_replaced";
  if (n("sentSuccess") > 0) return "delivered";
  if (n("sentPending") > 0) return "pending";
  if (n("sentFailed") > 0) return "failed";
  return "pending";
}
