---
name: korean-og-card
description: '글 제목으로 한글 공유 카드(OG 이미지, 1200x630)를 서버에서 그린다. 어절 단위로 줄을 나누고 길면 줄인다. 자동으로 늘어나는 블로그 글의 썸네일, Vercel 에서 한글이 네모로 나오거나 빠지는 문제에 쓴다.'
license: MIT
---

# 한글 공유 카드 만들기

## 쓰는 법

```bash
npm i @resvg/resvg-js
```
```js
const svg = ogCardSvg({ title: post.title, label: "가이드", brand: "내 서비스", footer: "2026.12.28", font: "Pretendard" });
const png = await renderPng(svg, { fontFiles: [join(process.cwd(), "fonts/Pretendard-Bold.otf")], fontFamily: "Pretendard" });
return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" } });
```

## 주의

- 글꼴 파일은 들어 있지 않다. 재배포가 허용된 글꼴을 직접 넣고, 배포 묶음에 포함되는지 확인한다(Vercel 은 `outputFileTracingIncludes`).
- `font` 와 `fontFamily` 는 글꼴 파일 안의 이름과 똑같아야 한다.
- 그림을 고쳤으면 주소 뒤에 `?v=2` 를 붙인다. 메신저가 옛 그림을 오래 기억한다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
