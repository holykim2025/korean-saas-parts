---
name: solapi-health-check
description: '솔라피(SOLAPI) 계정 상태를 읽기 전용으로 한 번에 점검한다. 잔액, 발신번호 만료, 알림톡 템플릿 반려 사유, 최근 발송 100건의 결과 코드를 정리한다. "문자가 안 가요", 알림톡 심사 확인, 발송 실패 원인 찾기에 쓴다.'
license: MIT
---

# 솔라피 계정 점검

## 쓰는 법

```bash
node check.mjs .env solapi-out.json
```

`.env` 에 `SOLAPI_API_KEY`, `SOLAPI_API_SECRET` 이 필요하다. `SOLAPI_PFID` 를 넣으면 그 채널의 템플릿만 본다.
결과를 읽을 때는 잔액 → 발신번호 상태 → 템플릿 상태와 `lastComment`(반려 사유) → `recentSummary` 순서로 본다. `4000` 은 도착이다.

## 주의

- 읽기만 한다. 발송, 충전, 템플릿 수정은 하지 않는다.
- 전화번호 가운데는 가리고 문자 본문은 남기지 않는다. 그래도 결과 파일은 공개 저장소에 올리지 않는다.
- 솔라피에서 허용 IP 를 설정했다면 실행하는 곳의 IP 가 들어 있어야 한다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
