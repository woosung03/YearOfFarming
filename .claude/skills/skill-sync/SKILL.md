---
name: skill-sync
description: >-
  한해 농사 스킬 갱신 절차 — 코드 변경 시 같은 커밋에서 design-* 갱신, 결정 기록, 새 스킬 템플릿, 크기 규칙, stale 점검. Triggers: 스킬 갱신, 스킬 동기화, 새 스킬, 문서 정리, /skill-sync. NOT: design-* 내용 자체.
---

# 스킬 동기화

출처: Farmdefense `skill-sync`(2026-12-03 이식). 문서 작업은 스킬로만. `reference/`는 동결(읽기만).

## 1. 언제
- 기능 코드를 바꾼 커밋 → **같은 커밋에서** 그 `design-*` 갱신 (§5 코드 위치, 구현 사실 한마디)
- 사용자 결정·철회 → 결정 내용·날짜를 §2에, §3에서 지움
- 작업 중 추가 결정 필요 → 그 터미널에서 바로 묻고(번호 + ★추천) 답을 적음
- 새 시스템 → 새 `design-*` (§4 템플릿) + CLAUDE.md §3 Router 행

## 2. 규칙
- 기획을 바꾸는 변경은 사용자 승인 후에만. Claude가 넣은 세부는 보고에서 짚음
- 구현 사실이 다르면 코드 확인 후 스킬 수정 / 설계 방향이 다르면 고치지 말고 보고
- 폐기안은 §4 충돌 주의에 한 줄
- 끝의 `synced_date` 갱신
- 손글씨 키워드 원문(`design-overview` §2-2)은 사용자 지시 없이 바꾸지 않음

## 3. 크기
- description `>-` 200자 이하: `한해 농사 <시스템> SoT — <범위>. Triggers: <6~9개>, /<스킬명>. NOT: <2~3개>.`
- SKILL.md 짧게, 길어지면 보조 파일 + "보조 파일 — 언제 읽나" 표

## 4. 새 design-* 템플릿
```markdown
---
name: design-<이름>
description: >-
  한해 농사 <시스템> SoT — <범위>. Triggers: <…>, /design-<이름>. NOT: <…>.
---
# Design: <시스템>
## 0. 언제  ## 1. SoT 고지  ## 2. CONFIRMED  ## 3. UNRESOLVED
## 4. 충돌 주의  ## 5. 코드 위치  ## 6. 알려진 함정  ## 7. 관련 스킬
<!-- provenance: 출처 / synced_date: YYYY-MM-DD -->
```

## 5. stale 점검 (요청 시)
§5 코드 위치 파일 존재 · 구현 사실 줄 = 코드 · §3 중 이미 결정된 것 사용자 확인
