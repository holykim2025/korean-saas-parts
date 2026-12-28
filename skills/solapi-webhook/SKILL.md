---
name: solapi-webhook
description: '솔라피(SOLAPI) 문자·알림톡 발송 결과와 받은 문자를 웹훅으로 받는다. 바로 200 으로 답하고 뒤에서 묶어 처리해 대량 발송 때 웹훅이 실패로 기록되는 것을 막는다. 알림톡이 문자로 대신 간 경우를 실패와 구분한다.'
license: MIT
---

# 솔라피 웹훅 빠른 응답

## 쓰는 법

```js
// Next.js: app/api/solapi/route.js
import { after } from "next/server";
export const POST = createSolapiWebhook({
  token: process.env.SOLAPI_WEBHOOK_TOKEN,
  waitUntil: (p) => after(() => p),
  onReports: (reports) => updateMessages(reports), // where message_id in (...) 로 한 번에
  onInbound: (rows) => saveInbound(rows),
});
```

Supabase Edge 는 `Deno.serve(createSolapiWebhook({ …, waitUntil: (p) => EdgeRuntime.waitUntil(p) }))`.
솔라피 콘솔에는 `https://내주소/api/solapi?token=정한문자열` 로 등록한다.

## 주의

- 한 솔라피 계정을 여러 서비스가 쓰면 다른 서비스의 결과도 온다. 내 DB에 없는 `messageId` 는 넘긴다.
- `classifyGroup` 이 `sms_replaced` 면 손님은 문자로 받은 것이다. 다시 보내지 않는다.
- 토큰은 주소에 들어가 접속 기록에 남을 수 있다. 이 용도로만 쓰는 값을 만든다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
