# 한국 서비스 부품 10개

카카오톡 안 결제, 포트원 복귀, 솔라피 웹훅처럼 한국에서 서비스를 만들 때 자주 막히는 곳을 푸는 부품입니다. 실제 서비스를 운영하며 겪은 문제를 바탕으로 정리했습니다. Claude Code, Codex, Cursor처럼 `SKILL.md`를 읽는 도구에서 바로 쓸 수 있습니다.

| 부품 | 푸는 문제 |
|---|---|
| [결제 복귀 확인](skills/portone-pay-recover) | 결제는 됐는데 화면이 안 바뀌는 문제 |
| [앱 안 결제 막힘 방지](skills/inapp-pay-guard) | 카카오톡·인스타 안에서 카드 결제가 멈추는 문제 |
| [솔라피 웹훅 빠른 응답](skills/solapi-webhook) | 대량 발송 뒤 솔라피 웹훅이 실패로 기록되는 문제 |
| [솔라피 계정 점검](skills/solapi-health-check) | 문자·알림톡이 왜 안 가는지 한 번에 보기 |
| [카카오톡 그림 공유](skills/kakao-share-card) | 카카오톡 공유에서 문구와 링크가 빠지는 문제 |
| [붙여 넣은 주소 정리](skills/kr-user-url) | "주소가 올바르지 않습니다" 때문에 고객이 막히는 문제 |
| [한글 공유 카드 만들기](skills/korean-og-card) | 공유 카드에서 한글이 깨지거나 단어가 잘리는 문제 |
| [PPT 한글 줄바꿈](skills/pptx-korean-linebreak) | AI가 만든 PPT에서 한글 단어가 잘리는 문제 |
| [서버에서만 안 열리는 사이트 읽기](skills/tls-chain-fetch) | 브라우저는 되는데 서버에서만 접속이 막히는 문제 |
| [Supabase 새 표 자동 잠금](skills/supabase-rls-auto-enable) | AI가 만든 표가 외부에 공개되는 문제 |

## 설치

```bash
npx skills add holykim2025/korean-saas-parts
```

하나만 쓰려면 `--skill inapp-pay-guard`처럼 이름을 붙입니다. 설치한 뒤 AI에게 "카카오톡에서 결제가 멈춰. 고쳐 줘"라고 말하면 됩니다.

## 확인한 범위

- Node.js 22에서 자동 시험 18개, PPT 파일 시험, PostgreSQL 시험을 통과했습니다. `npm i && npm test`
- 카카오, 포트원, 솔라피는 가짜 응답으로 시험했습니다. 실제 계정으로 작은 금액부터 확인한 뒤 쓰세요.

## 혼자 하다 막히면

코치가 내 화면을 같이 보며 끝까지 만들어 드립니다. [1:1 상담 보기](https://x-jump.kr/pt?utm_source=github&utm_medium=readme&utm_campaign=korean-saas-parts)

MIT 라이선스. 카카오, 포트원, 솔라피, Supabase와 제휴한 프로젝트가 아닙니다.
