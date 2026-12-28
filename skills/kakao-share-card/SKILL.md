---
name: kakao-share-card
description: '결과 카드 그림을 카카오톡으로 공유할 때 그림만 가고 문구와 링크가 빠지는 문제를 고친다. 그림을 카카오에 미리 올려 그림, 문구, 버튼을 한 메시지로 보낸다. 카카오 공유하기, 테스트 결과 공유, 캔버스 이미지 공유에 쓴다.'
license: MIT
---

# 카카오톡 그림 공유

## 쓰는 법

1. 카카오 개발자센터에 사이트 도메인을 등록하고 JS SDK 2.x 를 초기화한다.
2. **공유 창을 여는 순간** `prepare` 를, 버튼을 누를 때 `send` 를 부른다.

```js
const share = createKakaoShareCard({ Kakao: window.Kakao });
share.prepare(canvas, { top: 250, bottom: 1700 }); // 꼭 보여야 할 세로 범위
button.onclick = async () => {
  const ok = await share.send({ title: "내 결과", description: "30초 무료", url: location.href, button: "나도 해보기",
    fallbackImage: { url: "https://내주소/og.png", width: 1200, height: 630 } });
  if (!ok) copyLink();
};
```

## 주의

- 올린 그림은 카카오 서버에 일정 기간 남는다. 이름, 생년월일 같은 개인정보를 그림에 넣지 않는다.
- 세로가 3:4 보다 길면 `bottom` 을 기준으로 위쪽을 자른다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
