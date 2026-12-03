---
name: design-barn
description: >-
  한해 농사 헛간 SoT — 헛간=프로젝트, 월별 상태(문·창 불빛·짐·연기·자물쇠·해체·새 헛간), 헛간 클릭 요약. Triggers: 헛간, 프로젝트 건물, 헛간 상태, 마당, /design-barn. NOT: design-works, design-ui.
---

# Design: 헛간

## 0. 언제
- 쓴다: 중앙 헛간 모델·상태 전환·클릭 요약
- 안 쓴다: 밭 작품(→ `design-works`), 카드 레이아웃(→ `design-ui`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §2 · 사용자 확정(2026-12-03): "중앙에 원형 공간과 커다란 헛간(프로젝트)"

## 2. CONFIRMED
| 월 | 헛간 상태 |
|---|---|
| 3 | 새로 지은 붉은 헛간, 문 활짝, 안에서 따뜻한 빛 |
| 4 | 문 반쯤 닫힘, 창 불빛 2개가 흐려짐 |
| 5 | 문 앞에 짐(상자)이 쌓이기 시작 |
| 6 | 굴뚝 연기·창 전부 밝음(밤샘 가동) |
| 9 | 페인트 바램, 혼자 불 켜진 창 1개 |
| 10 | 문 닫힘, 자물쇠, 지붕 위 낙엽 |
| 11 | 판자 일부 해체, 옆에 새 설계 청사진 선 |
| 12 | 옆에 작은 새 헛간(또는 온실), 첫 햇빛 |
- 구현: 헛간 glb 1개 + 상태 부품(문 회전, 자물쇠, 상자, 해체 판자, 굴뚝 연기 파티클, 창 발광, 새 헛간)을 켜고 끔. 상태별 glb 8개 아님
- Blender 이름 규칙(예정): `barn_body`, `barn_door_L/R`, `barn_window_<n>`, `barn_lock`, `barn_crates`, `barn_planks_loose`, `barn_new` — 런타임이 이름으로 찾음
- 헛간 클릭 = 한해 요약 카드(8개 키워드 한 줄씩 + 수확 도장 현황)

## 3. UNRESOLVED
- 12월 = 작은 새 헛간 vs 온실

## 4. 충돌 주의
- 없음

## 5. 코드 위치
- `src/barn.js` (배치 0 자리표시) — 상자 몸통·박공지붕·문(12시 쪽)·창 3개, `setBlend(연속 인덱스)`로 창 밝기만 보간. 클릭 → `ui.showSummary()`
- 배치 1(wt-c): `tools/Blender/generators/barn.py` → `models/barn.glb`, 부품 이름으로 상태 전환

## 6. 알려진 함정
- 없음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `blender-model` | 헛간 glb 생성 |
| `design-ui` | 요약 카드 |

<!-- provenance: reference/기획서_v2.md §2 / synced_date: 2026-12-03 -->
