// 서버 전용. 포트원 V2 결제 단건 조회로 상태와 금액을 확인한다. API 시크릿을 브라우저에 두지 말 것.
// expectedAmount 는 반드시 내 DB 의 주문 금액. 브라우저가 보낸 금액을 넣으면 확인하는 의미가 없다.
export async function verifyPortone({ paymentId, expectedAmount, secret, currency = "KRW", fetchImpl = fetch }) {
  if (!paymentId || !secret || !Number.isFinite(expectedAmount)) return "error";
  let r;
  try {
    r = await fetchImpl(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `PortOne ${secret}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch { return "error"; }
  if (r.status === 404) return "unpaid"; // 결제창만 열고 시도하지 않은 경우
  if (!r.ok) return "error";
  const p = await r.json().catch(() => null);
  if (!p) return "error";
  if (p.status === "PAID") {
    return p.amount?.total === expectedAmount && p.currency === currency ? "paid" : "error"; // 금액이 다르면 사람이 볼 일
  }
  if (p.status === "PENDING" || p.status === "VIRTUAL_ACCOUNT_ISSUED") return "pending";
  if (["READY", "FAILED", "CANCELLED"].includes(p.status)) return "unpaid";
  return "error";
}
