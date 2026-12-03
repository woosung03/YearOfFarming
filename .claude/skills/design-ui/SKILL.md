---
name: design-ui
description: >-
  한해 농사 UI SoT — 입구 화면, 하단 달 안내, HTML 작품 카드, 수확 도장, 헛간 요약, 엔딩, 텍스트 톤. Triggers: 입구, 카드, 텍스트, 도장, 엔딩, 안내 문구, /design-ui. NOT: design-camera, design-works.
---

# Design: UI·텍스트

## 0. 언제
- 쓴다: HTML+CSS 오버레이 전부 (수업 지시: 정보 텍스트는 HTML+CSS)
- 안 쓴다: 3D 팻말 모델(→ `design-works`/`blender-model`), 카메라 타이밍(→ `design-camera`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §3 · 수업 갤러리 공통 패턴(제목 + 한 줄 안내 + 클릭 시작, SOUND ON)

## 2. CONFIRMED
| 요소 | 내용 |
|---|---|
| 입구 | 제목 「한해 농사」, 부제(미정), 안내 "← → 로 밭을 고르고 Enter로 내려가세요", (사운드 넣으면) SOUND ON, "클릭하여 입장". INTRO 하강 동안 서서히 사라짐 |
| SELECT 하단 | "N월 · 키워드" 큰 글자 + "Enter로 내려가기" |
| 작품 카드 (FIELD) | 우측 슬라이드 인: 월 · 키워드 · 손글씨 서술 원문 · 농사 단계 · 인터랙션 안내 한두 줄 · "마당으로(Esc)" |
| 수확 도장 | 8칸. 작품 인터랙션을 한 번 끝내면 그 달 칸에 도장 + 밭 입구 3D 팻말에도 도장 |
| 헛간 요약 | 헛간 클릭 → 8개 키워드 한 줄씩 + 도장 현황 |
| 엔딩 | 도장 8개 → 12월 방향에서 해가 떠 마당 전체 밝아짐, 8밭 부감 + 마무리 문구 + "처음으로(R)" |
- 텍스트 톤: 짧은 시적 문장. 서술 원문은 그대로 인용

## 3. UNRESOLVED
- 부제, 마무리 문구(사용자 작성 권장), 폰트(상업 이용 가능한 무료 폰트만)

## 4. 충돌 주의
- 없음

## 5. 코드 위치
- 아직 없음 (예정: `index.html`, `style.css`, `src/ui.js`)

## 6. 알려진 함정
- 없음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-camera` | 카드 등장·퇴장 타이밍 |
| `design-works` | 도장 조건 |

<!-- provenance: reference/기획서_v2.md §3 / synced_date: 2026-12-03 -->
