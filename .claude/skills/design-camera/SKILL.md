---
name: design-camera
description: >-
  한해 농사 카메라 SoT — 항공뷰 하강, 방향키 회전 선택, 부드러운 곡선 하강(DROP)·밭 뷰·상승·옆 달 전환, 입력. Triggers: 카메라, 시점, 하강, 회전, GTA, 전환, 방향키, /design-camera. NOT: design-sky-season, design-ui.
---

# Design: 카메라

## 0. 언제
- 쓴다: 카메라 상태·전환·입력 처리
- 안 쓴다: 전환 중 하늘 보간 값(→ `design-sky-season`), 카드·안내 문구(→ `design-ui`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §3 (사용자 확정 2026-12-03: "항공뷰에서 서서히 내려오고, 방향키로 회전하며 밭을 순서대로 보여주고, 고르면 그 장소로 내려감")
- **변경 (사용자 2026-12-03, 배치 1 브라우저 확인 후)**: "GTA5식 카메라가 멀미가 남 — 그냥 부드럽게 카메라 전환" → 끊김 하강·탈색·블러·흔들림·바운스 **폐기**. DROP·RISE·SWITCH = 한 번의 부드러운 곡선 이동
- 밭 확대(사용자 2026-12-03): 밭 바깥 반지름 60 → 160 m (`design-overview` §2-3) → SELECT·INTRO·FIELD 거리 다시 잡음
- **C안 (사용자 승인 2026-12-09, v3 §2)**: 흐름(INTRO·SELECT·DROP·RISE·SWITCH)은 그대로 재사용. 바뀌는 것은 **DROP 끝(무대 진입)과 RISE 시작(무대 이탈)** 뿐. FIELD = 허브 밭 위가 아니라 **달 무대 안** (`design-overview` §2-0)

## 2. CONFIRMED
### C안 — 무대 진입·이탈 (v3 §2, 배치 5 구현)
- Enter 순간 무대 `load()` 시작 → 하강하는 동안 로드가 겹침 → 하강 후반에 허브 지면이 사라지고 무대가 나타남(**크로스페이드**) → 무대 대표 구도에 착지 → 카드
- 로드가 늦으면 착지 직전에서 대기(전환 화면 유지 + 로드 대기 막 — 배치 7부터 "…" 대신 먹색 막·금 고리·"N월 / {키워드}로 가는 중", `design-ui` §배치 7)
- 무대 카메라 = 무대 모듈이 주는 대표 구도 `pose` + `orbit` 제한(좁은 각도·거리). 아래 §FIELD의 허브 밭 수치(반지름 6·높이 62·거리 15~110)는 C안에서 무대 카메라로 대체
- RISE = 무대에서 상승 시작 → 허브로 크로스페이드 → 무대 `dispose()` → SELECT(같은 달). SWITCH(←/→) = 상승 → 하늘에서 옆 달로 → 하강(이전 무대 dispose, 다음 무대 load)
- `ctx.view`(FIELD 안 시점 이동)는 무대 계약에서 다시 정함 — 배치 5 Scope Lock
- **결정 (사용자 2026-12-09, 배치 5 Scope Lock ★ 승인)**:
  - DROP = **부드러운 곡선 하나 유지**(v3 "3단 끊김·탈색" 문장은 쓰지 않음 — 멀미 폐기 유지). 전환은 곡선 후반(높이 ≈40 지점), 로드 대기는 착지 직전
  - 전환 모양 = **그 달 지평선 색으로 걷혔다 나옴**(구름 뚫고 내려가는 느낌, 풀스크린 덮개 하나 — 렌더 타깃 2장 크로스페이드 아님)
  - 무대 착지 = 덮개가 가장 짙은 순간 카메라를 무대 좌표의 대응 포즈로 바꾸고 [초안] 0.8초 미끄러져 대표 구도에 착지. RISE는 거꾸로

- **문 진입 (사용자 2026-12-09 "각 월별에 빛나는 문 하나씩 놓고 문으로 들어가는 연출", ★ 추천안 승인)** — 위 "높이 ≈40에서 덮개" 줄을 대체:
  - DROP = 곡선 하나(2.6 s)로 SELECT → **그 달 문 앞 눈높이**(문에서 8 m, 높이 2.95 — 문간 가운데를 정면으로). 곡선은 헛간 위 ≥ 19 m로 지나 끝에서 수평에 가깝게 들어옴. 곡선 진행 0.72부터 문이 열림(마당 반대쪽으로 100°) → 이어서 **문간 통과 1.0 s**(ease `in` — 속도 0에서 이어 점점 빨라짐, 속도·가속도 끊김 없음), 진행 0.3~0.95에 덮개(= 문빛 색)가 짙어짐 → 문 너머(4 m)에서 무대로. 멈춰 서서 기다리는 단계 없음
  - RISE = 무대 물러남 → 문 너머에서 **뒤로 빠져나옴 1.0 s**(ease `out`, 덮개 1 → 0) → drop 곡선 거꾸로 SELECT 2.2 s (진행 0.4까지 문이 닫힘)
  - SWITCH = 무대 물러남 → 문 너머에서 하늘로(꼭대기 +22 m·마당 쪽 12 m) 옆 달 **문 앞**으로 2.6 s (덮개는 0.3까지 걷힘, 옛 문 닫히고 새 문 열림) → 문간 통과 → 무대
  - 덮개 색 = ~~문빛(`doorLightColor`)~~ → **배치 7 d4: 그 달 무대의 실제 지평선색** — 무대가 보이면 그 무대 하늘 돔 `stage_sky`의 지금 `uHor`(intro·달 연출 반영), 아니면 바라보는 달 무대의 첫 지평선색 `stageHorizonColor(f)`(무대 config sky → 허브 하늘 지평선을 파스텔 쪽으로 그 달 양만큼, 연속 인덱스 보간). 덮개가 짙을수록 천천히 따라감(rate 20 → 2/s). 문빛 = 그 지평선색을 흰빛 #FFF6E2 쪽으로 30%. 평소 문은 살짝 열린 틈(0.3 rad)으로 빛이 샘
  - **구름 통과 (v3 §10, 사용자 2026-12-10 ★ 모든 전환)**: 덮개 위 `#veil-clouds` 두 겹(흰 덩이 + 덮개 색 그늘 덩이, CSS 그라디언트만 — draw 0). 불투명도 = 덮개 × 1.8까지, 크기 = 덮개 **누적 진행**(짙어짐 + 걷힘)만큼 계속 커짐 → 들어갈 때도 걷힐 때도 앞으로 뚫고 지나감. 수치 `CONFIG.veilClouds`, 코드 `ui.js setVeil`

### 배치 7 (wt-d `ee2684e`) — 허브 입력·엔딩 카메라
- **허브 클릭·호버 (d5)**: SELECT 고르기 대상 = 부채꼴 + 문(보이지 않는 고르기 상자 8개 `doors.pickers`, 4.2 × 6.4 × 1.4 m — 씬에 안 넣어 draw 0, glb 전에도 클릭됨) + 헛간. 문·밭 클릭 = `director.rotateTo(i, true)`(그 달로 돌고 바로 DROP, 이미 정면이면 바로 DROP), 헛간 = 요약. 호버 = SELECT에 멈춰 있고 포인터가 움직인 프레임에만 레이캐스트 → 커서 pointer + 밭 밝기 +0.1 + 문 후광 ×1.9(`CONFIG.hubUi.hover`). 드래그·전환·요약·엔딩 중엔 끔
- **배치 8 호버 펄스**: 문을 새로 가리키면 문빛 0.15 s 펄스(`design-ui` §배치 8)
- **엔딩 카메라 (d3)**: camera.js는 그대로, main.js `updateEnding`이 카메라를 직접 놓음(director는 SELECT에 멈춤, 입력 = R만). 출발 = 지금 SELECT 포즈 → 도착 = 12월 heading(가장 짧은 쪽) + hOff −0.38의 높은 부감 {s −64, y 70, ls 4, ly 0}, 5.5 s smoother + 가운데서 8 m 더 오름. 하늘·구름은 hOff 빼고 12월 쪽을 봄. 처음으로 = `director.jump(ENTRY)`. 수치 `CONFIG.hubUi.ending.cam`
- **로드 실패 다시 시도**: 토스트 "다시 시도" → SELECT에 멈추면 그 달로 `rotateTo(i, true)`

### 상태 흐름
```
INTRO --자동--> SELECT --Enter/클릭--> DROP --> FIELD
FIELD --Esc--> RISE --> SELECT(같은 달)
FIELD --←/→--> SWITCH(마당 둘레 호 하나) --> 옆 달 FIELD
```
### INTRO
- 하늘 섬(2026-12-09): 시작 **y 170**(섬 + 둘레 구름) · SELECT **back 58 · y 46 · lookR 20**(정면 문 + 양옆 문, 헛간 아래 가운데) · DROP 곡선 c1 {y 14, s 26}·c2 {y −8, s 16} 2.4 s(헛간 위 ≥ 18 m). 아래 160 m 수치는 옛 기록
- (옛) 시작 = 정수리 부감 **y 560**, 시선 수직 아래 — 160 m 원 + 울타리 전체가 원 그래프로 화면에 들어옴 (배치 2, 스크린샷 `intro.png`로 조정. 브리프 초안 ≈750은 원이 화면의 절반도 안 돼 낮춤)
- 6초 ease-in-out: y 560 → SELECT 포즈(아래), 3월 정면에서 멈춤 → SELECT — 사용자 확정 2026-12-03: INTRO 끝 = SELECT 포즈
  - 구현(배치 1~): 높이 먼저(inOutSine)·수평은 늦게(inOutCubic) → 원 그래프 부감을 오래 보여 준 뒤 기울어짐. 시작 heading −0.35 rad에서 3월 정면으로 살짝 감아 돎(`intro.twist`, 0 = 끔) [Claude 추가 — 사용자 눈 확인]
- 클릭/아무 키 = 1초로 단축. 배치 2: 지금 속도를 그대로 이어받아(5차 에르미트) 속도·가속도 0으로 도착 — 이전 ease-out 재시작의 속도 튐 제거. 하늘 intro 색도 그 자리에서 이어서 걷힘

### SELECT
- 마당 중심 축, 정면 부채꼴(반지름 15~160) 전체 + 양옆 밭 일부, 헛간 = 화면 아래 가운데(하단 "N월 · 키워드" 안내 바로 위), 맨 위에 하늘 띠
  - 수치(배치 2, 스크린샷 조정): 카메라 = 정면 반대쪽으로 **110 m** 물러나 **높이 150**, 시선 = 정면 **반지름 57** 지면 (pitch ≈42°). 시선을 밭 중심(87.5)에 두면 헛간이 하단 안내에 가려져 마당 쪽으로 당김
- → 다음 달 / ← 이전 달 (3→4→5→6→9→10→11→12→3 순환), 45° 회전 1.2초 ease-in-out(cubic). 마우스 휠도 회전(누적 deltaY 80 = 한 칸)
- 회전 중 하늘·헛간 상태를 다음 달로 보간. 완료 후 정면 밭 하이라이트 + 하단 "N월 · 키워드" + "Enter로 내려가기"
- 드래그 회전 → 놓으면 가장 가까운 45°로 스냅. 부채꼴 클릭 = 그 달로 회전 후 바로 DROP
  - 구현(배치 1): 드래그는 포인터 목표를 시간상수 0.08초로 따라감(무게감). 놓을 때 속도 × 0.12초 앞을 보고 스냅(플릭하면 다음 칸), 스냅 시간 0.35 + 0.35×거리(칸) ≤ 0.8초 ease-out(quint)

### DROP (부드러운 하강, 사용자 2026-12-03)
- SELECT → FIELD 기본 시점까지 **곡선 하나 2.5초**, ease = smoother(5차 최소 저크: 속도·가속도 0에서 출발·도착). 위치는 마당 위를 지나 밭 입구로 내려가고 끝에서 수평에 가깝게 미끄러져 들어감(제어점 c1 y+8 · c2 y−24), 시선은 반지름 57 → 밭 중심 87.5로 같은 진행도로 옮김
- 탈색·블러·흔들림·단계 정지 없음. 착지 완료 시 HTML 카드 슬라이드 인 (`onLanded`)
- camtrace(배치 2): 최고 속도 ≈121 m/s(곡선 중간, 높이 ≈100), 시선 회전 ≤ 9°/s, pitch 42° → 37° 거의 그대로

### FIELD
- 기본 시점 = 밭 입구 바로 위: 카메라 **반지름 6 · 높이 62**, 시선 = **밭 중심(반지름 87.5) 지면** (pitch ≈37°, 거리 ≈ 99). 반지름 ≈42 ~ 160 울타리까지 화면에 (입구 쪽 좁은 끝 15~42는 아래로 빠짐 — 면적 ≈5%) — 작품이 밭 전체를 씀(`design-works` §2)
- OrbitControls(밭 중심 기준): 거리 15~110, 좌우 ±1.0 rad, 천정각 0.35~1.4 rad(최대 거리에서도 지면 위 ≈18 m). 정면 기준 ±1.0 rad라 카메라는 늘 마당 쪽 반원 → 바깥 울타리(160) 밖으로 못 나감. 팬 없음
- 작품 인터랙션 활성. 작품이 시점을 옮기려면 `ctx.view` (m04 화분·m09 물러나기 등 — 새 FIELD 포즈에서 flow 통과, `view(null)` 복귀 확인)
- Esc / "마당으로" = RISE: DROP 곡선을 **거꾸로 2.0초** → SELECT(같은 달). 지금 궤도 위치(돌려 본 시점·`ctx.view` 시점)에서 출발해 기본 시점과의 차이를 같은 진행도로 줄여 나감
- ← / → = SWITCH: 마당 둘레를 따라 heading 45°를 **이어서 도는 호 하나 2.2초** — 꼭대기에서 높이 +14 m·마당 쪽으로 6 m 물러남, 시선은 밭 중심 반지름을 따라 옆 밭 중심으로. 중간 정지 없음. 계절(하늘·헛간) 보간은 heading으로 자연히
  - 카메라가 마당 가장자리(반지름 6)에 있어 이동량은 작고(최고 ≈25 m/s) 시선 회전이 주 움직임(최고 ≈29°/s, 종 모양 하나)

### 공통
- 구현 = 카메라 세그먼트 큐 순차 재생. 전환(DROP·RISE·SWITCH) = **포즈 공간 3차 베지어 하나 × ease 하나(smoother)** — 위치·시선 모두 속도·가속도 0에서 출발·도착, 가속도 튀지 않음
- 캔버스 filter 효과·흔들림·바운스·단계 정지 쓰지 않음. FOV 고정 45°
- 전환 중 입력 무시(큐잉 없음). 단 무대 안 `ctx.view` 이동 중의 Esc·← →(이탈)는 받음 — 이동을 끊고 지금 자리에서 물러남 (사용자 2026-12-10)

## 3. UNRESOLVED
- 효과음 사용 여부(사운드 미정) — 자리는 있음: `hooks.onSfx(name, info)` (main.js 빈 함수)

## 4. 충돌 주의
- 밭길 따라 걷기·트랙터 운전 이동 폐기/보류
- GTA5식 끊김 하강(배치 1 구현: 준비·3단 dash·바운스·블러 펄스·탈색) 폐기 2026-12-03 → **배치 2에서 코드 제거 완료**: `dash` 세그먼트·호(arc)·bump·`fadeFilter`/`writeFilter`·config `drop`(steps·dash·shake 키)·`desat`·`blurPx`·`filterMs`·`switchY`·`style.css` `#scene` filter 주석·`__yof.cam` filter 열·camtrace 채도/블러 그래프. 효과음 훅 `whoosh`·`thud` 제거. 원래 문구 "GTA5 캐릭터 변경처럼"은 `reference/기획서_v2.md`에만 남음
- 하늘 돔은 원점 중심 반지름 `camera.far × 0.9`(`src/sky.js`) → 카메라가 원점에서 `0.1 × far` 넘게 떨어지면 반대편 돔이 잘려 검게 보임. SELECT 포즈를 멀리 빼거나 far를 줄일 때 같이 볼 것

## 5. 코드 위치
- **문 진입 (2026-12-09)**: 포즈 `doorFrontPose(h)`(s = r − front, 시선 = 문간 가운데) · `doorThroughPose(h)`(s = r + through, 시선 앞 30 m). `drop()` = 곡선 → `passDoor()`(포즈 보간 ease `in` + 덮개 → `awaitStage`). `hubUp()` = 문 너머 → 문 앞(`back`) → 곡선 SELECT. `switchTo()` = 문 너머(h) → 곡선 → 문 앞(h2) → `passDoor`. 세그먼트 `tick(k)`가 `director.doors[i]`(0 = 평소 틈 .. 1 = 다 열림)를 쓰고 main이 `doors.update`로 넘김(바뀐 문만 행렬 갱신). 수치 = `CONFIG.stageMove`(drop·pass·back·rise·switch) · `CONFIG.door`(r·scale·eyeY·front·through·lookAhead·ajar·open·openFrom·closeTo·light·halo). 아래 C안 줄의 `dropEnd`(높이 40)·`veilFrom`·`rise.veilTo`·`switch.veilIn`은 없어짐. 효과음 훅 `door`(문간 통과 시작). 검증 `shot.py --only door`(8달 문 앞) · `--flow` `flow_4_door_open`·`7b_switch_door`·`8a_rise_door`
- **C안 (배치 5 구현)**: `src/camera.js` 세그먼트 3종(포즈 보간·허브 곡선·무대 직선 `cart`) + 세그먼트별 `veil(k)`. `drop()` = `startLoad()`(hooks.loadStage) + 곡선 SELECT → `dropEnd`(높이 40, 덮개 `veilFrom` 0.5부터) → `awaitStage()`(대기 > `waitDots` 0.25 s면 `waiting` → "…") → hooks.showStage → 접근 포즈(대표 구도 거리 × 1.45 뒤·× 0.18 위)에서 0.8 s 미끄러짐(덮개 1 → 0) → `landStage`(무대 orbit 제한, onLanded). `rise()` = `stageOut`(접근 포즈로 0.8 s, 덮개 0 → 1) → hooks.hideStage → `hubUp`(dropEnd → SELECT 2.0 s, 덮개 0.45까지 걷힘). `switchTo()` = stageOut → hideStage → 하늘 곡선 dropEnd(h) → dropEnd(h±45°)(꼭대기 +55 m·뒤 10 m, 덮개 0.3까지 걷히고 0.7부터 짙어짐) → awaitStage. 로드 실패 = console.error + hubUp. 수치 = `CONFIG.stageMove`(dropEnd·drop·rise·switch·slide·waitDots), 무대 궤도 기본 = `CONFIG.stage.orbit`, `ctx.view` 기본 시간 `CONFIG.stage.viewDur`
- 덮개 그리기 = main.js `veilColor(dt, director.blend, director.veil)`(무대 돔 `uHor` 또는 `doors.js stageHorizonColor` — 위 덮개 색 줄) → `ui.setVeil`·`ui.setLoading(waiting, month)`. 무대가 보이는 동안 허브는 갱신·그리기 멈춤
- 허브 입력(배치 7): main.js `pickSelect`(레이캐스트 대상 `world.sectors`·`doors.pickers`·`barn.group`, `userData.pick` = sector·door·barn)·`updateHover`(hoverDirty일 때만). 엔딩 = main.js `startEnding`·`updateEnding`
- `jump('FIELD', i)`(스크린샷) = 무대 load 후 미끄러짐 없이 바로 착지
- 아래 옛 줄의 `fieldPose`·`camera.field`(허브 밭 위 FIELD)·SWITCH 호(마당 둘레)는 C안에서 쓰지 않음 (`camera.field`·`camera.move` 키는 config에 남음 — `move.ease`만 곡선 ease로 씀)
- `src/camera.js` — 포즈 `{h, s, y, ls, ly}`(heading 방향 직선 위 카메라·시선 거리, s<0 = 마당 반대편) 세그먼트 큐 재생. 상태 ENTRY(입구 대기) 포함. 세그먼트 2종: 포즈 보간(채널별 ease — INTRO·회전·드래그 스냅, INTRO 단축은 `vel` 5차 에르미트) · 곡선 `curve{c1,c2}`(`curvePose` 포즈 공간 3차 베지어, 제어점 = 직선 1/3·2/3 + 오프셋; `fromOrbit`면 출발 오프셋 `offPos`·`offLook`을 (1 − u)로 줄임). `drop()`·`rise()`·`switchTo()`가 곡선 하나씩 push
- 수치·ease 이름 = `src/config.js` `camera`: `introStartY`·`intro`·`select{back,y,lookR}`·`field{camR,eyeY,lookY,minDist,maxDist,minPolar,maxPolar,maxAzimuth,viewDur}`·`move{ease, drop{dur,c1,c2}, rise{dur}, switch{dur,lift,back}}`·`far`. `sky.js`가 `select.y`(안개 기준 높이)·`far`(돔 반지름)를 읽음 → 키 이름 유지. 입력 배선(키·클릭·드래그·휠) = `main.js`
- 효과음 훅 `hooks.onSfx(name, info)`: `swoop`(전환 곡선 시작, info.phase = drop·rise·switch) · `land`(DROP·SWITCH 착지 완료)
- 착지(`land`) 후 OrbitControls 좌우 ±`maxAzimuth`·거리 15~110 제한. 드래그 중에도 `busy()` = true(키·휠 회전 무시). 드래그 속도는 director 시계(update dt 누적)로 잼
- FIELD 안 시점 이동 = `director.fieldView(i, opts)` ← 작품은 `ctx.view`로만 (`design-overview` §2-5). 트윈 중엔 `busy()` = true(무대 클릭·SELECT 입력 등 무시) — 단 `rise`·`switchTo`는 `leaveBlocked()`(= busy에서 view 뺀 것)로 판정해 이동 중에도 이탈 가능, `leaveField`의 `endView(false)`가 이동을 끊고 약속을 resolve (사용자 2026-12-10 ★ 승인 — 3월 무대 보고 제안). 시그니처 유지
- 리듬 확인 도구 = `python tools/shot/camtrace.py [flow|skip|drag|orbit]` → `tools/shot/out/camtrace_*.png`(높이·pitch·이동 속도 m/s·시선 회전 °/s 시간 그래프 + 구간별 최고 속도·출발/도착 속도 요약, 렌더링 없이 1/60초 고정 dt). `orbit` = 궤도 카메라를 돌려 둔 채 SWITCH·RISE (그래프의 FIELD 구간 뾰족한 점 = 시나리오의 순간이동이지 버그 아님)

## 6. 알려진 함정
- C안 camtrace(`camtrace.html` = 가짜 loadStage → 자리표시 무대 카메라, 비동기 `until`): 덮개가 가장 짙은 순간 허브 ↔ 무대 좌표가 바뀌어 속도·시선 그래프에 한 프레임 뾰족한 점(DROP 1·SWITCH 2·RISE 1)이 생김 = 의도. 구간 요약의 최고 속도는 이 점 때문에 크게 나옴 → 곡선 모양은 그래프로 볼 것
- 무대 load는 Promise → 동기 루프에서 돌리면 영영 안 풀림 (camtrace는 한 걸음마다 `await null`)
- 헤드리스 스크린샷은 초당 2~5프레임(dt 0.1 상한) → 6초 INTRO가 실제 30초 넘게 걸림. `tools/shot`은 `window.__yof.state`·`__yof.cam`(높이)으로 기다리고 대기 한도 120초. 곡선 리듬은 정지 화면으로 판단 불가 → `camtrace.py`
- `shot.py` 로컬 서버 listen 대기열 기본 5 → 모듈 수십 개 동시 요청(다른 wt가 동시에 찍을 때)에 ERR_CONNECTION_REFUSED → `request_queue_size = 128`
- SWITCH 이동 속도 그래프는 꼭대기에서 0 근처로 꺼짐(높이·반지름 변화가 꼭대기에서 방향을 바꿈) — 시선 회전이 그때 최고라 화면은 멈추지 않음
- INTRO 단축은 높은 곳(560)에서 1초 안에 끝내므로 최고 ≈560 m/s·시선 회전 ≈90°/s — 사용자가 직접 누른 단축이라 허용, 멀미 나면 `introSkipDur`를 늘림

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-sky-season` | 회전·SWITCH 중 계절 보간 |
| `design-ui` | 하단 안내·카드 |
| `design-works` | FIELD 진입 시 onEnter/onExit |

<!-- provenance: 기획서_v3_C안.md §2 · reference/기획서_v2.md §3 / synced_date: 2026-12-11 (배치 8 hub: 배치 7 d4 덮개 색·d5 허브 클릭/호버·d3 엔딩 카메라 따라잡기) -->
