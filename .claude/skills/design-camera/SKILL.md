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
  - 구현(배치 1): 높이 먼저(inOutSine)·수평은 늦게(inOutCubic) → 원 그래프 부감을 오래 보여 준 뒤 기울어짐. 시작 heading −0.35 rad에서 3월 정면으로 살짝 감아 돎(`intro.twist`, 0 = 끔) [Claude 추가 — 사용자 눈 확인]
  - 실제 끝 시선각 = 29° (SELECT 포즈 y70·거리 127.5 기준). 35°와 차이 → §3
- 클릭/아무 키 = 1초로 단축 (지금 속도를 살려 ease-out 감속 도착, 하늘 intro 색도 그 자리에서 이어서 걷힘)

### SELECT
- 마당 중심 축, 반지름 R≈90, 높이 70, 정면 부채꼴을 비스듬히 내려봄, 헛간이 화면 아래 가운데
- → 다음 달 / ← 이전 달 (3→4→5→6→9→10→11→12→3 순환), 45° 회전 1.2초 ease-in-out(cubic). 마우스 휠도 회전(누적 deltaY 80 = 한 칸)
- 회전 중 하늘·헛간 상태를 다음 달로 보간. 완료 후 정면 밭 하이라이트 + 하단 "N월 · 키워드" + "Enter로 내려가기"
- 드래그 회전 → 놓으면 가장 가까운 45°로 스냅. 부채꼴 클릭 = 그 달로 회전 후 바로 DROP
  - 구현(배치 1): 드래그는 포인터 목표를 시간상수 0.08초로 따라감(무게감). 놓을 때 속도 × 0.12초 앞을 보고 스냅(플릭하면 다음 칸), 스냅 시간 0.35 + 0.35×거리(칸) ≤ 0.8초 ease-out(quint)

### DROP (GTA5 캐릭터 전환식, 총 ≈2.65초 — 배치 1 튜닝)
1. 준비 0.45초: 살짝 위로 빠지며(70 → 최고 ≈80 → 78) 시선을 밭 중심 수직 아래로 — 시선은 밭 중심에 고정한 채 마당 위를 넘어감. 탈색(채도 1 → 0.25) + 약한 블러가 준비 시간 동안 같이 진행
2. 끊김 하강 3단 × (0.2초 급하강 + 0.3초 정지): 높이 78 → 40 → 18 → 7. 급하강은 가속해 들어가 딱 멈춤, 그 0.2초 동안만 블러 펄스(+2.5px). 정지 순간 진행 방향으로 살짝 더 밀렸다 돌아오는 감쇠 바운스(진폭 0.12 + 높이×0.012 m, 5Hz) + 약한 떨림. 단계마다 "휙" 훅
3. 착지 0.7초: 수직 시선 → 눈높이(y 2.5)로 **호** 스윕 — 시선점(작품) 기준 구면 보간, 거리는 늦게 늘려 높이가 되솟지 않음. 블러는 0.25초에 걷히고 채도는 0.7초 동안 복원. HTML 카드 슬라이드 인(착지 완료 시)

### FIELD
- OrbitControls(작품 중심, 회전·줌 제한), 작품 인터랙션 활성
- Esc / "마당으로" = RISE(DROP 역순: 호 0.6초로 밭 위 7 → 끊김 상승 18 → 40 → 70(바운스는 위로) → 마당 정면 복귀 0.6초, 탈색) → SELECT
- ← / → = SWITCH: RISE 3단 → **한 동작 호 비행 1.4초**(heading 45° 이동 + 높이 70 → 140 → 70 sin² 종 모양, 탈색 유지, 계절 전환) → DROP 3단(준비 없음) → 착지

### 공통
- 구현 = 카메라 키프레임 배열 `[{pos, lookAt, dur, ease, hold}]` 순차 재생
- 탈색·블러 = 캔버스 CSS `filter: saturate() blur()` — 배치 1부터 CSS 트랜지션 대신 camera.js가 단계에 맞춰 프레임마다 씀(기본 페이드 300ms, 꺼지면 `none`)
- 전환 중 입력 무시(큐잉 없음)

## 3. UNRESOLVED
- 효과음 사용 여부(사운드 미정) — 자리는 있음: `hooks.onSfx(name, info)` (main.js 빈 함수)
- INTRO 끝 시선각: 기획 35° vs 실제 29°(SELECT 포즈 그대로) — 사용자 확인 대기

## 4. 충돌 주의
- 밭길 따라 걷기·트랙터 운전 이동 폐기/보류

## 5. 코드 위치
- `src/camera.js` — 포즈 `{h, s, y, ls, ly}`(heading 방향 직선 위 카메라·시선 거리, s<0 = 마당 반대편) 세그먼트 큐 재생. 상태 ENTRY(입구 대기) 추가. 세그먼트 3종: 포즈 보간(채널별 ease + `bump` 높이 종 모양) · 호 `arc`(시선점 기준 구면 보간: 착지·상승 시작) · 단계 `dash`(정지 순간 바운스 + 블러 펄스)
- 수치·ease 이름 = `src/config.js` `camera`(`intro`·`drag`·`drop`·`switchDur` 등) · 입력 배선(키·클릭·드래그·휠) = `main.js` · 탈색 = `fadeFilter`·`writeFilter`가 `canvas.style.filter`에 직접 씀(`style.css` `#scene`은 transition none)
- 효과음 훅 `hooks.onSfx(name, info)`: `whoosh`(단계 시작) · `thud`(단계 정지) · `swoop`(info.phase = prep·land·rise·return·switch) · `land`(착지 완료)
- 구현 사실: 착지 후 OrbitControls 좌우 ±1.1 rad·거리 4~22 제한. 드래그 중에도 `busy()` = true(키·휠 회전 무시). 드래그 속도는 director 시계(update dt 누적)로 잼
- FIELD 안 시점 이동 = `director.fieldView(i, opts)` ← 작품은 `ctx.view`로만 (`design-overview` §2-5). 트윈 중엔 `busy()` = true(전환 입력 무시). 시그니처 유지
- 리듬 확인 도구 = `python tools/shot/camtrace.py [flow|skip|drag]` → `tools/shot/out/camtrace_*.png`(높이·pitch·채도/블러 시간 그래프, 렌더링 없이 1/60초 고정 dt)

## 6. 알려진 함정
- 헤드리스 스크린샷은 프레임이 느려(dt 0.1 상한) 시간 기준 대기가 어긋난다 → `tools/shot`은 `window.__yof.state`로 기다림. 같은 이유로 0.2초 단계는 정지 화면·프레임 기록으로 판단 불가 → `camtrace.py`
- 시선점 기준 구면 호는 큰 각도(SELECT ↔ 밭 위 부감, 61°)를 돌면 꼭대기가 96m까지 솟거나 거리 ease에 따라 꺼진다 → 준비·복귀는 포즈 보간 + bump로 둠

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-sky-season` | 회전·SWITCH 중 계절 보간 |
| `design-ui` | 하단 안내·카드 |
| `design-works` | FIELD 진입 시 onEnter/onExit |

<!-- provenance: reference/기획서_v2.md §3 / synced_date: 2026-12-03 (배치 1 wt-a) -->
