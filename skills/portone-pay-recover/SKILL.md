---
name: portone-pay-recover
description: '결제창에서 돌아왔는데 화면이 그대로인 문제를 고친다. 포트원 V2 결제 후 결과를 서버에 다시 확인하고, 미결제로 확인된 경우에만 다른 수단으로 재시도하게 한다. "결제했는데 안 열려요", 모바일 결제 복귀, 결제 이탈, 이중결제 방지, PortOne redirect 처리에 쓴다.'
license: MIT
---

# 결제 복귀 확인

## 쓰는 법

1. `pay-recover.mjs` 는 브라우저, `verify-server.mjs` 는 서버에 복사한다.
2. 서버에 확인 주소를 만든다. 결제번호로 **내 DB의 주문 금액**을 찾아 `verifyPortone` 에 넣고 결과 글자만 돌려준다.
3. 결제창을 열기 직전에 `recover.start({ paymentId, productId, method })` 를 부른다.
4. 화면이 열릴 때 `attach(recover)` 를 한 번 부른다.

```js
const recover = createPayRecover({
  verify: (paymentId) => fetch("/api/pay/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ paymentId }) }).then((r) => r.json()).then((j) => j.status),
  onPaid: ({ productId }) => openProduct(productId),
  onRetry: ({ reason, method }) => showRetrySheet(reason, method),
  onUnknown: () => showMessage("결제 결과를 확인하고 있어요. 다시 결제하지 말고 잠시만 기다려 주세요."),
});
attach(recover);
```

## 주의

- 결과를 모를 때(`error`, `pending`) 새 결제창을 열지 않는다. 이중결제가 난다.
- 상품을 실제로 열어 주는 처리는 서버에서 한 번만 되게 한다. 화면 쪽 중복 방지만으로는 부족하다.
- 포트원 웹훅도 함께 쓴다. 이 부품은 손님이 화면으로 돌아왔을 때를 맡는다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
