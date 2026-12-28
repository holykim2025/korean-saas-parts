---
name: kr-user-url
description: '고객이 붙여 넣은 주소를 바로잡는다. https 가 빠진 주소, 네이버 지도·카카오 공유 글 통째로, 보이지 않는 글자, 오타, 끝에 붙은 마침표를 처리한다. 카카오 상담 주소 판정과 naver.me, kko.to 짧은 주소 따라가기도 한다. 링크 입력 칸, 가게 정보 폼에 쓴다.'
license: MIT
---

# 붙여 넣은 주소 정리

## 쓰는 법

```js
httpsUrlOrNull("[네이버 지도] 가게 이름 https://naver.me/xAbC12"); // "https://naver.me/xAbC12"
httpsUrlOrNull("pf.kakao.com/_abc");                              // "https://pf.kakao.com/_abc"
isKakaoChatUrl("https://bizmessage.kakao.com/chat/open/@x");      // true
await expandShortLink("https://naver.me/xAbC12");                 // 서버에서만
```

## 주의

- `normalizeUserUrl` 은 다듬기만 한다. 저장할 때는 `httpsUrlOrNull` 을 쓴다.
- `expandShortLink` 가 돌려준 주소를 서버가 다시 읽는다면 내부망 주소인지 따로 막아야 한다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
