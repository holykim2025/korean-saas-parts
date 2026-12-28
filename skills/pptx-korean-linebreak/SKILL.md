---
name: pptx-korean-linebreak
description: 'PPT(.pptx)에서 한글 단어가 줄 끝에서 중간에 잘리는 것을 한 번에 고친다. AI 나 python-pptx, pptxgenjs 로 만든 발표자료의 한글 줄바꿈, 단어 잘림, 교정 언어, 테마 글꼴 정리에 쓴다.'
license: MIT
---

# PPT 한글 줄바꿈

## 쓰는 법

```bash
python fix_linebreak.py 발표.pptx
python fix_linebreak.py 발표.pptx 결과.pptx --heading-font "Pretendard" --body-font "Pretendard"
```

추가 설치가 없다. 원본은 그대로 두고 `발표_줄바꿈.pptx` 를 만든다.

## 주의

- 줄 수가 달라져 글이 상자를 넘을 수 있다. PowerPoint 로 한 번 훑어본다.
- 글꼴 옵션은 테마 글꼴만 바꾼다. 글자마다 따로 지정된 글꼴은 그대로다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
