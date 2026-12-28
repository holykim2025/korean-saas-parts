---
name: tls-chain-fetch
description: '브라우저에서는 열리는데 서버(Node, Vercel)에서만 UNABLE_TO_VERIFY_LEAF_SIGNATURE 오류로 막히는 사이트를 읽는다. 빠진 중간 인증서를 채우고 보안 검증은 켠 채로 읽는다. 크롤링, 링크 미리보기, 사이트 진단에 쓴다.'
license: MIT
---

# 서버에서만 안 열리는 사이트 읽기

## 쓰는 법

```js
const res = await chainSafeFetch("https://예시.kr"); // 평소엔 그냥 fetch, 이 오류일 때만 보완
const html = await res.text();
```

## 주의

- `NODE_TLS_REJECT_UNAUTHORIZED=0` 이나 `rejectUnauthorized: false` 로 대신하지 않는다. 가짜 사이트도 통과한다.
- 보완해서 읽을 때는 내부망 주소를 막는다. 첫 시도인 일반 `fetch` 는 막지 않으니, 고객이 넣은 주소라면 먼저 따로 검사한다.
- 만료, 도메인 불일치, 자체 서명 인증서는 고치지 않는다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
