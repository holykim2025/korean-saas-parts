---
name: inapp-pay-guard
description: '카카오톡, 인스타그램, 네이버 같은 앱 안 브라우저에서 카드 결제가 멈추는 문제를 막는다. 앱 안인지 판별하고 결제 전에 크롬이나 기본 브라우저로 넘긴다. 인앱 브라우저, 웹뷰 결제 실패, 앱카드 인증 후 복귀 실패, kakaotalk openExternal 에 쓴다.'
license: MIT
---

# 앱 안 결제 막힘 방지

## 쓰는 법

결제창을 열기 직전에 부른다. `resumeUrl` 은 로그인이나 신청서를 다시 요구하지 않고 **그 주문의 결제창을 바로 여는 주소**여야 한다.

```js
const plan = planPayment({ amount: 165000, resumeUrl: "https://내서비스/pay/go?order=주문번호" });
if (plan.action === "pay") openPayWindow();
if (plan.action === "open") location.href = plan.url;
if (plan.action === "copy") showCopyGuide(plan.app, plan.url); // "주소를 복사해 Safari에 붙여 넣어 주세요"
```

## 주의

- 아이폰은 카카오톡이 아닌 앱에서 바깥 브라우저를 자동으로 열 수 없다. 주소 복사 안내가 필요하다.
- 바깥 브라우저는 로그인이 따로다. `resumeUrl` 주문번호는 추측할 수 없게 만들고, 금액은 서버가 DB에서 읽는다.
- 30만 원 기준(`limit`)은 앱카드 인증이 흔한 금액으로 잡은 기본값이다. 서비스에 맞게 바꾼다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
