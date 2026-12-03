---
name: design-camera
description: >-
  한해 농사 카메라 SoT — 항공뷰 하강, 방향키 회전 선택, 부드러운 하강(DROP)·밭 뷰·상승·옆 달 전환, 입력. Triggers: 카메라, 시점, 하강, 회전, GTA, 전환, 방향키, /design-camera. NOT: design-sky-season, design-ui.
---

# Design: 카메라

## 0. 언제
- 쓴다: 카메라 상태·전환·입력 처리
- 안 쓴다: 전환 중 하늘 보간 값(→ `design-sky-season`), 카드·안내 문구(→ `design-ui`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §3 (사용자 확정 2026-12-03: "항공뷰에서 서서히 내려오고, 방향키로 회전하며 밭을 순서대로 보여주고, 고르면 그 장소로 내려감")
- **변경 (사용자 2026-12-03, 배치 1 브라우저 확인 후)**: "GTA5식 카메라가 멀미가 남 — 그냥 부드럽게 카메라 전환" → 끊김 하강·탈색·블러·흔들림·바운스 **폐기**. DROP·RISE·SWITCH = 한 번의 부드러운 곡선 이동
- 밭 확대(사용자 2026-12-03): 밭 바깥 반지름 60 → 160 m (`design-overview` §2-3) → SELECT·INTRO·FIELD 거리 다시 잡음

## 2. CONFIRMED
### 상태 흐름
```
INTRO --자동--> SELECT --Enter/클릭--> DROP --> FIELD
FIELD --Esc--> RISE --> SELECT(같은 달)
FIELD --←/→--> SWITCH(마당 둘레 호 하나) --> 옆 달 FIELD
```
### INTRO
- 밭 확대(160 m) 뒤: 시작 높이·끝 포즈는 새 SELECT 포즈에 맞춰 다시 잡음 [초안: 시작 y ≈750] — 아래 수치는 배치 1 기준
- 시작 = 정수리 부감 y≈320, 시선 수직 아래(원 전체가 원 그래프로 보임)
- 6초 ease-in-out: y 320 → 70, 시선각 90° → 29°(= SELECT 포즈 y70·거리 127.5), 3월 정면에서 멈춤 → SELECT — 사용자 확정 2026-12-03: SELECT 포즈 유지, 기획서의 35°는 29°로 정정
  - 구현(배치 1): 높이 먼저(inOutSine)·수평은 늦게(inOutCubic) → 원 그래프 부감을 오래 보여 준 뒤 기울어짐. 시작 heading −0.35 rad에서 3월 정면으로 살짝 감아 돎(`intro.twist`, 0 = 끔) [Claude 추가 — 사용자 눈 확인]
- 클릭/아무 키 = 1초로 단축 (지금 속도를 살려 ease-out 감속 도착, 하늘 intro 색도 그 자리에서 이어서 걷힘)

### SELECT
- 마당 중심 축, 정면 부채꼴(반지름 15~160)을 비스듬히 내려봄, 헛간이 화면 아래 가운데. 거리·높이 = 밭 확대에 맞춰 다시 잡음 [초안: 높이 ≈150, 거리 ≈200 — 정면 밭 전체 + 양옆 밭 일부가 보이게, 구현 때 스크린샷으로 조정]
- → 다음 달 / ← 이전 달 (3→4→5→6→9→10→11→12→3 순환), 45° 회전 1.2초 ease-in-out(cubic). 마우스 휠도 회전(누적 deltaY 80 = 한 칸)
- 회전 중 하늘·헛간 상태를 다음 달로 보간. 완료 후 정면 밭 하이라이트 + 하단 "N월 · 키워드" + "Enter로 내려가기"
- 드래그 회전 → 놓으면 가장 가까운 45°로 스냅. 부채꼴 클릭 = 그 달로 회전 후 바로 DROP
  - 구현(배치 1): 드래그는 포인터 목표를 시간상수 0.08초로 따라감(무게감). 놓을 때 속도 × 0.12초 앞을 보고 스냅(플릭하면 다음 칸), 스냅 시간 0.35 + 0.35×거리(칸) ≤ 0.8초 ease-out(quint)

### DROP (부드러운 하강, 사용자 2026-12-03)
- SELECT → FIELD 기본 시점까지 **곡선 하나** ≈2.5초 [초안], ease-in-out. 위치는 마당 위를 지나 밭 입구 쪽으로 내려가는 베지어/호, 시선은 밭 중심으로 매끄럽게 옮김
- 탈색·블러·흔들림·단계 정지 없음. 도착 직전 감속만. 착지 완료 시 HTML 카드 슬라이드 인

### FIELD
- 기본 시점 = 밭 입구(마당 쪽 안쪽 호) 바로 위에서 **밭 전체가 보이는** 높이·거리 [초안: 시선 = 밭 중심(반지름 ≈87), 카메라 = 반지름 ≈10, 높이 ≈30] — 작품이 밭 전체를 씀(`design-works` §2)
- OrbitControls(밭 중심 기준, 회전·줌 제한): 휠·드래그로 가까이 보기 [초안: 거리 15~110, 좌우 ±1.0 rad, 밭 밖·지면 아래로 못 감]
- 작품 인터랙션 활성. 작품이 시점을 옮기려면 `ctx.view` (m04 화분·m09 물러나기 등)
- Esc / "마당으로" = RISE: DROP의 역방향 곡선 ≈2.0초 → SELECT(같은 달)
- ← / → = SWITCH: 높이를 살짝 올리며 마당 둘레를 따라 **이어지는 호 하나**로 옆 밭 FIELD 기본 시점까지 ≈2.2초 [초안], 계절(하늘·헛간) 보간은 heading으로 자연히. 중간 정지 없음

### 공통
- 구현 = 카메라 키프레임 배열 `[{pos, lookAt, dur, ease, hold}]` 순차 재생
- 전환 이동은 위치·시선 모두 연속(속도 0에서 출발·도착), 가속도 튀지 않게. 캔버스 filter 효과 쓰지 않음
- 전환 중 입력 무시(큐잉 없음)

## 3. UNRESOLVED
- 효과음 사용 여부(사운드 미정) — 자리는 있음: `hooks.onSfx(name, info)` (main.js 빈 함수)

## 4. 충돌 주의
- 밭길 따라 걷기·트랙터 운전 이동 폐기/보류
- GTA5식 끊김 하강(배치 1 구현: 준비·3단 dash·바운스·블러 펄스·탈색) 폐기 2026-12-03 — 배치 2에서 코드 제거. 원래 문구 "GTA5 캐릭터 변경처럼"은 `reference/기획서_v2.md`에만 남음

## 5. 코드 위치
- ⚠ 아래는 배치 1 구현 사실(끊김 하강). 배치 2에서 §2 부드러운 전환으로 교체 예정 — dash·탈색·바운스·`camtrace`의 채도/블러 그래프는 제거 대상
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

<!-- provenance: reference/기획서_v2.md §3 / synced_date: 2026-12-03 (배치 2 기획: 부드러운 전환·밭 확대) -->
