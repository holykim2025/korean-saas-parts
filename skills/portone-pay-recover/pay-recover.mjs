// 결제창에서 돌아왔는데 화면이 그대로일 때, 서버에 다시 물어 결과를 확정한다. (포트원 V2 기준)
// 원칙: 돈이 나갔는지 판단은 서버(verify)만 한다. 기기에 남긴 기록은 "무엇을 물어볼지"에만 쓴다.
const MIN = 60_000;

/** 실패 안내 문구를 고르기 위한 이유 분류 */
export function failureReason(message) {
  const m = String(message ?? "");
  if (/한도|잔액|잔고|limit|insufficient/i.test(m)) return "money";
  if (/취소|cancel/i.test(m)) return "cancel";
  return "stopped";
}

/** 지난번에 성공한 수단을 앞으로, 방금 실패한 수단을 뒤로 */
export function orderMethods(methods, { last = "", failed = "" } = {}) {
  const rank = (k) => (k === failed ? 2 : k === last ? 0 : 1);
  return [...methods].sort((a, b) => rank(a) - rank(b));
}

/**
 * verify(paymentId, productId) => "paid" | "unpaid" | "pending" | "error"  (반드시 서버 조회)
 * onPaid({paymentId, productId})            같은 결제에 한 번만 불린다
 * onRetry({paymentId, productId, method, reason})  서버가 미결제로 확인한 경우에만 불린다
 * onUnknown({paymentId, productId})         결과를 모를 때. 새 결제를 열지 말고 문의를 안내한다
 */
export function createPayRecover({
  verify, onPaid, onRetry, onUnknown = () => {},
  storage = globalThis.localStorage, key = "pay_pending", now = () => Date.now(),
  ttlMs = 40 * MIN, minAgeMs = 8_000,
}) {
  const done = new Set();
  let running = null;

  const load = () => { try { return JSON.parse(storage.getItem(key) || "null"); } catch { return null; } };
  const clear = () => { try { storage.removeItem(key); } catch { /* 저장소가 막힌 브라우저 */ } };
  const ask = async (p) => { try { return await verify(p.paymentId, p.productId ?? null); } catch { return "error"; } };

  async function settle(p, message) {
    if (done.has(p.paymentId)) return "paid";
    const r = await ask(p);
    if (r === "paid") {
      done.add(p.paymentId);
      clear();
      await onPaid({ paymentId: p.paymentId, productId: p.productId ?? null });
      return r;
    }
    if (r === "unpaid") {
      clear();
      await onRetry({ paymentId: p.paymentId, productId: p.productId ?? null, method: p.method ?? "", reason: failureReason(message) });
      return r;
    }
    await onUnknown({ paymentId: p.paymentId, productId: p.productId ?? null });
    return r === "pending" ? r : "error";
  }
  // 화면 복귀 이벤트가 연달아 와도 조회는 하나만 돈다
  const once = (fn) => (running ??= fn().finally(() => { running = null; }));

  return {
    /** 결제창을 열기 직전에 부른다 */
    start({ paymentId, productId, method }) {
      try { storage.setItem(key, JSON.stringify({ paymentId, productId, method, at: now() })); } catch { /* noop */ }
    },
    /** 화면이 다시 보일 때: 기록이 있으면 조용히 확인 */
    checkPending: () => once(async () => {
      const p = load();
      if (!p?.paymentId) return "none";
      const age = now() - Number(p.at || 0);
      if (age > ttlMs) { clear(); return "none"; }
      if (age < minAgeMs) return "none"; // 방금 연 결제창
      return settle(p, "");
    }),
    /** 결제창이 주소로 돌려보냈을 때(?paymentId=…&code=…&message=…). 실패 코드가 있어도 서버에 먼저 묻는다 */
    checkReturn: (search) => once(async () => {
      const q = new URLSearchParams(search);
      const paymentId = q.get("paymentId");
      if (!paymentId) return "none";
      const saved = load();
      const p = saved?.paymentId === paymentId ? saved : { paymentId, productId: null };
      return settle(p, q.get("message") || "");
    }),
    clear,
  };
}

/** 브라우저에 붙이기: 돌아온 주소를 먼저 처리하고, 이후 화면이 다시 보일 때마다 확인 */
export function attach(recover, win = window) {
  const first = recover.checkReturn(win.location.search).then((r) => {
    if (r !== "none") win.history.replaceState(null, "", win.location.pathname);
    return r === "none" ? recover.checkPending() : r;
  });
  const again = () => { if (win.document.visibilityState === "visible") recover.checkPending(); };
  win.document.addEventListener("visibilitychange", again);
  win.addEventListener("pageshow", again);
  return first;
}
