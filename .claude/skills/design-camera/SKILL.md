---
name: design-camera
description: >-
  한해 농사 카메라 SoT — 항공뷰 하강, 방향키 회전 선택, GTA5식 끊김 하강, 밭 뷰, 상승, 옆 달 전환, 입력. Triggers: 카메라, 시점, 하강, 회전, GTA, 전환, 방향키, /design-camera. NOT: design-sky-season, design-ui.
---

# Design: 카메라

## 0. 언제
- 쓴다: 카메라 상태·전환·입력 처리
- 안 쓴다: 전환 중 하늘 보간 값(→ `design-sky-season`), 카드·안내 문구(→ `design-ui`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §3 (사용자 확정 2026-12-03: "항공뷰에서 서서히 내려오고, 방향키로 회전하며 밭을 순서대로 보여주고, 고르면 GTA5 캐릭터 변경처럼 그 장소로 내려감")

## 2. CONFIRMED
### 상태 흐름
```
INTRO --자동--> SELECT --Enter/클릭--> DROP --> FIELD
FIELD --Esc--> RISE --> SELECT(같은 달)
FIELD --←/→--> SWITCH(RISE → 하늘 이동 → DROP) --> 옆 달 FIELD
```
### INTRO
- 시작 = 정수리 부감 y≈320, 시선 수직 아래(원 전체가 원 그래프로 보임)
- 6초 ease-in-out: y 320 → 70, 시선각 90° → 35°, 3월 정면에서 멈춤 → SELECT
- 클릭/아무 키 = 1초로 단축

### SELECT
- 마당 중심 축, 반지름 R≈90, 높이 70, 정면 부채꼴을 비스듬히 내려봄, 헛간이 화면 아래 가운데
- → 다음 달 / ← 이전 달 (3→4→5→6→9→10→11→12→3 순환), 45° 회전 1.2초 ease-in-out
- 회전 중 하늘·헛간 상태를 다음 달로 보간. 완료 후 정면 밭 하이라이트 + 하단 "N월 · 키워드" + "Enter로 내려가기"
- 드래그 회전 → 놓으면 가장 가까운 45°로 스냅. 부채꼴 클릭 = 그 달로 회전 후 바로 DROP

### DROP (GTA5 캐릭터 전환식, 총 ≈2.4초)
1. 준비 0.4초: 살짝 위로 빠지며 시선을 밭 중심 수직 아래로. 화면 탈색(채도 1 → 0.25) + 약한 블러
2. 끊김 하강 3단 × (0.2초 급하강 + 0.3초 정지): 높이 70 → 40 → 18 → 7, 단계마다 "휙" + 미세 흔들림
3. 착지 0.6초: 수직 시선 → 작품을 보는 눈높이(y 2~3)로 스윕, 채도·선명도 복원, HTML 카드 슬라이드 인

### FIELD
- OrbitControls(작품 중심, 회전·줌 제한), 작품 인터랙션 활성
- Esc / "마당으로" = RISE(DROP 역순, 7 → 18 → 40 → 70, 탈색) → SELECT
- ← / → = SWITCH: RISE 3단 → y≈140에서 수평 45° 이동 0.8초(탈색 유지, 계절 전환) → DROP 3단

### 공통
- 구현 = 카메라 키프레임 배열 `[{pos, lookAt, dur, ease, hold}]` 순차 재생
- 탈색·블러 = 캔버스 CSS `filter: saturate() blur()` 트랜지션
- 전환 중 입력 무시(큐잉 없음)

## 3. UNRESOLVED
- 효과음 사용 여부(사운드 미정)

## 4. 충돌 주의
- 밭길 따라 걷기·트랙터 운전 이동 폐기/보류

## 5. 코드 위치
- 아직 없음 (예정: `src/camera.js`)

## 6. 알려진 함정
- 없음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-sky-season` | 회전·SWITCH 중 계절 보간 |
| `design-ui` | 하단 안내·카드 |
| `design-works` | FIELD 진입 시 onEnter/onExit |

<!-- provenance: reference/기획서_v2.md §3 / synced_date: 2026-12-03 -->
