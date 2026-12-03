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
| 12 | 옆에 작은 새 헛간(온실 아님 — 사용자 확정 2026-12-03), 새 헛간 창에 첫 햇빛 |
- 굴뚝 연기(6월 중심) = **Curl Noise (#07)** 장을 따라 오르는 입자 (배치 2, 사용자 승인 2026-12-03 — `design-works/algorithms.md` 공용). 구현(배치 2 wt-b): 입자 90개·수명 7.5 s, 위로 뜨는 속도 + `curl3` 장(시간에 따라 아래로 흐름 → 같은 자리도 모양이 바뀜, 높이 오를수록 세게) + 나이에 비례한 옅은 바람, 크기 1 → 6 m·색 흰 → 회색 [초안]
- 구현: 헛간 glb 1개 + 상태 부품(문 회전, 자물쇠, 상자, 해체 판자, 굴뚝 연기 파티클, 창 발광, 새 헛간)을 켜고 끔. 상태별 glb 8개 아님
- Blender 이름 규칙(확정, 배치 1): `barn_body`(벽 재질 `barn_red` = 9월 바램 대상) · `barn_door_L/R`(앞 박공 = 12시) · `barn_door_BL/BR`(뒤 박공) — 원점 = 경첩 · `barn_window_0..7`(0-2 +X 벽, 3-5 -X 벽, 6 앞 박공, 7 뒤 박공) · `barn_glow`(문 안쪽 빛) · `barn_crates` · `barn_lock` · `barn_leaves` · `barn_planks_loose` · `barn_blueprint` · `barn_new`(재질 `barn_new_glow` = 창) · 빈 노드 `barn_smoke`(굴뚝 끝) · `barn_newlight`(새 헛간 앞) — 런타임이 이름으로 찾음
- **문은 양쪽 박공에**: SELECT 카메라는 늘 고른 밭의 반대편에서 헛간을 보므로 3월(뒤 박공)·9월(앞 박공) 모두 문이 보이게. 9월 "혼자 켜진 창" = 앞 박공 창(9월 카메라 쪽)
- 12월 새 헛간·11월 청사진 = 같은 자리(Three.js x 7.5, z −8.5, 4월 쪽) — 11·12월 SELECT 카메라에서 헛간에 가리지 않는 곳. 청사진 → 다음 달 그 자리에 새 헛간
- 월별 부품 표(문 각도·창 밝기·등장 0..1·바램·연기·새 헛간 빛) = `CONFIG.barnModel` [초안]. 부품 누적: 자물쇠 10–12, 낙엽 10–11, 해체 판자 11–12, 상자 5–9, 청사진 11, 연기 6
- 헛간 클릭 = 한해 요약 카드(8개 키워드 한 줄씩 + 수확 도장 현황)

## 3. UNRESOLVED
- 없음 (월별 수치는 [초안] — 사용자 눈 확인 후 조정)

## 4. 충돌 주의
- 없음

## 5. 코드 위치
- `tools/Blender/generators/barn.py` → `models/barn.glb` (2,796 tris / 20 메시, overlap 0, 원점 = 바닥 중심)
- `src/barn.js` (배치 1) — glb 로드 → 부품 이름으로 rig. `setBlend(연속 인덱스)`가 매 프레임 두 달 사이 보간: 문 `rotation.y`, 창·문안 빛 `emissiveIntensity`, 부품 등장(`scale.y` = 피벗에서 자람, `barn_leaves`만 투명도), `barn_red` 색 → `fadeColor`, 굴뚝 연기 `createSmoke` = `THREE.Points` + ShaderMaterial(나이 attribute로 크기·투명도·색), 위치 적분만 CPU(`createNoise(seed).curl3`, dt는 `performance.now()`로 자체 계산, 6월 아니면 입자가 다 사라진 뒤 숨김), 새 헛간 `PointLight`(늘 씬에 두고 세기만 — 켜고 끄면 재컴파일). 모든 메시 `userData.pick='barn'`, 연기는 레이캐스트 제외. 클릭 → `ui.showSummary()`(main.js)
- 밭 입구 팻말 `src/signs.js`도 `createBarn` 안에서 만든다 (main.js 무수정 — 배치 1 경계)
- `CONFIG.barn`(자리표시 치수)은 더 안 씀 — 통합 때 정리 후보

## 6. 알려진 함정
- 상태 부품을 헛간의 "고른 밭 쪽"에 두면 그 달 SELECT에서 헛간 뒤에 가린다 — 카메라 쪽이나 옆에

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `blender-model` | 헛간 glb 생성 |
| `design-ui` | 요약 카드 |

<!-- provenance: reference/기획서_v2.md §2 / synced_date: 2026-12-04 (배치 2 wt-b 구현: Curl Noise 연기) -->
