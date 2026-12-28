---
name: supabase-rls-auto-enable
description: 'Supabase 에서 새 표를 만들 때마다 RLS(행 단위 접근 제한)를 자동으로 켠다. AI 가 만든 표나 백업 표가 공개 키로 노출되는 것을 막는다. Supabase 보안 경고, RLS 켜는 걸 잊는 문제, 바이브코딩 보안 점검에 쓴다.'
license: MIT
---

# Supabase 새 표 자동 잠금

## 쓰는 법

1. `rls_auto_enable.sql` 전체를 Supabase 의 SQL Editor 에 붙여 넣고 실행한다.
2. 결과에 나오는 `잠기지 않은 표` 는 이전에 만든 표다. 하나씩 확인해 정책을 만든 뒤 잠근다.

## 주의

- 새 표는 잠긴 채 시작한다. 앱이 직접 읽는 표에 정책을 만들지 않으면 오류 없이 빈 목록만 나온다.
- 기존 표와 `public` 이 아닌 스키마는 건드리지 않는다.

막히면 1:1로 봐 드립니다: https://x-jump.kr/pt?utm_source=github&utm_medium=skill&utm_campaign=korean-saas-parts
