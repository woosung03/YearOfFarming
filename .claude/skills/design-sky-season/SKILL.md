---
name: design-sky-season
description: >-
  한해 농사 하늘·계절 SoT — 방향별 하늘색·안개·태양, 계절 지면 색, 날씨(봄비·아지랑이·낙엽·서리·눈), 3점 조명. Triggers: 하늘, 계절, 조명, 안개, 날씨, 눈, 낙엽, /design-sky-season. NOT: design-camera, design-works.
---

# Design: 하늘·계절

## 0. 언제
- 쓴다: 하늘·조명·안개·지면 계절 색·날씨 파티클
- 안 쓴다: 카메라 타이밍(→ `design-camera`), 밭 작품 고유 효과(→ `design-works`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §4 · 레퍼런스: Bruno Simon 2025판 낮밤·계절·비/눈/낙엽 (`reference/레퍼런스_정리.md` A)

## 2. CONFIRMED
### 방향별 키프레임 (SELECT 회전 각도·현재 달로 보간)
| 방향 | 월 | 계절/시간 | 하늘 | 날씨 |
|---|---|---|---|---|
| 0° | 3 | 봄 아침 | 복숭아 #F6C9A8 → 하늘 #BFD6E8 | 봄비, 옅은 안개 |
| 45° | 4 | 흐린 봄 | 회색 #9AA0A6 | 무풍, 먼지 |
| 90° | 5 | 늦봄 오후 | 탁한 호박 #D9A86C | 건조, 약한 아지랑이 |
| 135° | 6 | 한여름 한낮 | 흰 열기 #FFE9C2 | 땡볕, 강한 아지랑이 |
| 180° | 9 | 초가을 황혼 | #E07B4C → #5A4A7A | 마른 풀 바람 |
| 225° | 10 | 가을 저녁 | 보라 노을 #6E4A8E | 낙엽 |
| 270° | 11 | 늦가을 밤 | 남색 #0E1A33 | 서리 |
| 315° | 12 | 겨울 새벽 | #1B2A55 → #F2A6A0 → #FFD98A | 눈 |
- 12월 해 뜨는 쪽 = **12월 밭 너머 지평선**(heading 315°)이 #FFD98A, 그 위 #F2A6A0, 천정 #1B2A55 (3색 원본 복원, 배치 1)
- 하늘 = **방향 파노라마**: 돔의 각 방향에 그 방향 달의 [천정·가운데·지평선] 3색, 달 사이 smoothstep 보간 → 회전하면 하늘이 같이 돌고 옆 달 하늘이 화면 끝에 미리 보인다. 조명·안개·태양은 바라보는 방향으로 같은 보간 (배치 1)
- **하늘 섬 (사용자 2026-12-09)**: 바깥 땅·풀·울타리 삭제 → SELECT 위쪽 = 구름 바다(`src/hub/island.js`, 밝은 면 = 지평선색 → 흰빛 55%, 그늘 = 가운데색 × 0.58, 260~900 m에서 `BACKDROP`색으로). 그림자 = 원점 고정·반폭 46(섬 전체). 날씨는 섬 위 부채꼴(15~38) 안
  - **배치 7 d4**: 구름 바다 색 출처 = 달 표 직접 보간이 아니라 **sky.js가 이번 프레임 실제로 쓴 허브 하늘색** `sky.colors` { hor, mid }(바라보는 쪽 3색 보간 → `override`(엔딩 금빛) 반영 → INTRO 중립 새벽색 #3A4660 쪽으로 introMix만큼). 그래서 INTRO 부감에선 구름도 중립색, 엔딩에선 금빛. `island.update(dt, sky.colors)`
  - **배치 7 d6 부채꼴 고랑**: 허브 부채꼴 지면 셰이더(재질·draw 그대로, onBeforeCompile — 11월 서리 주입 뒤에 이어 붙임)에 달별 고랑 줄무늬 + fbm 4옥타브 얼룩. 줄 = 중심선과 나란한 줄(ring 0) 또는 동심 호(ring 1, 11월), 마당 쪽 안쪽 호에서 3 m에 걸쳐 나타남, 멀리서는 `fwidth`로 평균(깜박임 방지). 달별 gap·depth·ring·stain·stainScale = `CONFIG.hubUi.furrow`(3 고른 이랑 · 4 흐림+얼룩 · 5 마른 얼룩 · 6 짙은 이랑 · 9 옅음+마름 · 10 거의 지워짐 · 11 새로 판 동심 고랑 · 12 눈 밑 희미). 코드 `src/world.js applyFurrow`
  - **엔딩 금빛 새벽 (배치 7 d3)**: `sky.override({ top #F2C99A, bottom #FFD98A, sunElev 22, sunIntensity 1.7, weather 0, weight })`, weight 0 → 1을 엔딩 3.6 s부터 5 s(`CONFIG.ending.sky`·`rise`, `hubUi.ending.dawnAt`) — 전체 순서 `design-ui` 엔딩 줄
- (옛) SELECT 부감은 화면 위쪽이 하늘이 아니라 바깥 땅 → 바깥 땅이 반지름 따라 안개색 → 하늘 가운데색으로 번져 하늘 그라디언트를 대신한다 (배치 1)
- **무대 하늘 파스텔 (v3 §10 결정 2, 사용자 2026-12-10)**: 무대 돔·안개 3색 = 그 달 색을 `CONFIG.stage.mood.pastel`(천정 #C7B9E6 · 가운데 #E4D6EE · 지평선 #F5E9D8) 쪽으로 0.22 (`stages/_stage.js` `skyColors`). 조명 색은 그 달 원색 그대로. 허브 하늘은 안 바뀜
- 밤 쪽(10·11·12) 하늘에 별 (FIELD에서 보임)
- INTRO 시작 하늘 = 중립 새벽색
- 지면: 마당은 공통 흙색. 부채꼴만 계절색(3 새싹 연두 · 4 마른 흙 · 5 탁한 초록 · 6 진초록 · 9 황금 · 10 낙엽 갈색 · 11 서리 · 12 눈) → 부감에서 계절이 도는 원 그래프
- 조명 = 3점(키·필·림) + 계절 태양광(고도·색온도 보간)
- 바람에 흔들리는 풀 = 인스턴싱 (마당 둘레·길가). 풀색·흔들림 세기는 달별(9월 가장 셈, 4월 무풍)
- 날씨 = 각 밭 위에만. 세기는 정면(SELECT 회전 각도)일 때 1, 멀어지면 낮은 기본값, INTRO 부감·FIELD에선 줄임. 작품은 `ctx.sky.override({ weather: 0..1 })`로 공용 날씨를 줄이거나 끌 수 있음 (배치 1)
- 바깥 울타리 = 부채꼴 바깥 호, 9월 제외 (`design-overview` §2-3)
- **수치 확정 = 비교안 A 「손글씨 원색」** (사용자 2026-12-03, 스크린샷 `tools/shot/out/sky_{A,B,C}_sheet.png` 비교): 지면 hex = `config.ground.sectors` 그대로(palette.py와 같음), 안개 80~420(달별 배율 `fogScale`), 태양 고도 [25,35,45,70,8,4,-10,2]°(그림자는 최소 14°), INTRO 중립 새벽 #3A4660. 폐기안 B(파스텔·안개 55~300)·C(진한 색·안개 120~600) → §4

### C안 (사용자 승인 2026-12-09, v3 §2 — 배치 5 구현: `weather.base` 0.18 → 0 + INTRO도 정면만(`weather.js strength`), `sky.shadow.mapSize` 2048 → 1024, 픽셀 비율 `CONFIG.render.maxPixelRatio` 1.5, 무대 = `stages/_stage.js` `applyFog`·`createSkyDome`·`createLights`(`CONFIG.stage`))
- 허브: 공용 날씨는 **SELECT 정면 부채꼴 하나만** 켬(날씨 1개 시스템, GPU). 허브 그림자 1장 1024, 픽셀 비율 ≤ 1.5 (`design-overview` §2-7)
- 무대: 무대 밖 = 그 달 하늘 + 안개 + 먼 배경 실루엣. 조명 = 키 + 림 + 하늘 반사광, 그림자 1장 2048(무대 크기에 맞춤), 달마다 색보정. 프리셋 = `stages/_stage.js`(배치 5). 무대 날씨(봄비·눈 등)는 분위기 효과로 그 무대가 가짐

### 배치 2 변경 (사용자 2026-12-03)
- 밭 바깥 반지름 60 → 160 m (`design-overview` §2-3) → 안개 거리·풀 인스턴싱 범위·날씨 파티클 범위·그림자 카메라 범위·울타리 반지름을 밭 크기에 맞춰 다시 잡음 [초안: 안개 ×2.5 정도, 구현 때 스크린샷 조정]. 9월 바깥 땅은 160 m 너머부터
- 11월 서리 = **DLA (#14)** 성에 무늬가 지면에 자람(무작위 보행 입자가 붙어 가지 침, 미리 계산한 텍스처/정점 색으로 가볍게) — 수업 알고리즘 카드 (`design-works/algorithms.md`)
- 풀·소품 배치 = **Poisson Disk (#20)** (뭉침 없는 분포)
- **구현 (배치 2 wt-b, 2026-12-04)** — 수치 = config, [초안]은 사용자 눈 확인 후 조정
  - 안개 ×2.5 = 200~1050 (달별 `fogScale` 그대로) — 비교안 ×2(160~840)·×3.25(260~1365) 스크린샷 비교, ★×2.5 기본값 [사용자 선택 대기]
  - 그림자 카메라가 **바라보는 밭을 따라감** (중심 = heading 방향 80 m, 반폭 92 → 텍셀 ≈ 9 cm). 비교안 "원점 고정 반폭 172"(텍셀 17 cm)는 고랑 그림자가 계단처럼 거칠어 ★따라감 [사용자 선택 대기]. SELECT 옆 밭 바깥쪽 절반은 그림자 없음
  - 하늘 돔이 카메라를 따라다님 → SELECT에서 화면 위가 검게 잘리던 문제 해결 (원인 = 원점 고정 돔이 `camera.far` 밖)
  - 바깥 땅 반지름 1150, 번짐 130→260(안개색)→900(배경색). 울타리는 `layout.outerR`(160) + 0.4 호 그대로
  - 풀 = Poisson 포기(마당 띠 minDist 0.42 · 흙길 한쪽 1.5 m 띠 minDist 0.62) × 포기당 잎 2~5장 → 약 25.4k 잎(예산 40k). 9월 쪽 길가 풀은 마당에서 10 m까지만
  - 날씨 개수 ≈ ×5 (면적 ≈ 7.6배, 멀리서 보는 SELECT 기준), 최소 점 크기 1.6 px(작으면 그만큼 옅게), 기둥 높이 18 m. 안개·아지랑이는 크기↑ 개수 적게(채움 비용)
  - 11월 서리 DLA: 씨앗 = **밭 가장자리 선(울타리·양옆 흙길)**, 보행 입자가 가장자리 쪽으로 살짝 기울며(drift) 걸어 성에가 가장자리에서 손가락처럼 자라 들어옴. 격자 0.4 m, 칸의 12 %. 붙은 순서 텍스처 + 지면 셰이더 임계값 → 11월을 바라볼 때(SELECT 정면·FIELD)만 자람(40 s에 끝까지), 처음 20 %, 다른 때 정지. 흩뿌린 `frost` 반짝이 점은 **성에 가지 위 반짝이로 대체**

## 3. UNRESOLVED
- 한 색만 정해진 달(4·5·6·10·11)의 천정·지평선 색, 별 세기, 달별 안개 배율, 날씨 개수·세기 = Claude [초안]
- 배치 2 안개 배율(★×2.5 / ×2 / ×3.25)·그림자 방식(★따라감 / 원점 고정) = 사용자 선택 대기 (비교 스크린샷 wt-b 보고)

## 4. 충돌 주의
- v1의 "한 해 = 하루, 길 진행도로 보간" 폐기 → 방향(각도) 보간
- 배치 0의 "하늘 2색(위·아래)" 폐기 → 3색 파노라마 (배치 1)
- 하늘 비교안 B(안개 낀 수채화)·C(선명한 원 그래프) 폐기 → A (2026-12-03)
- 아지랑이를 화면 왜곡(포스트 프로세스)으로 하려면 main.js 렌더러 변경 필요 → 지금은 반투명 가산 스프라이트로 흉내

## 5. 코드 위치
- `src/sky.js` — 방향 파노라마 돔(셰이더: 3색 × 8방향 uniform 배열, smoothstep 보간, 별, 지평선 아래 = `BACKDROP`색, **onBeforeRender로 카메라 위치를 따라감**) + Fog(바라보는 쪽 지평선색, 달별 배율, 카메라가 select.y보다 높으면 `fogHeightGain`만큼 멀리) + 반구광 + 키(=태양)·필·림, `setBlend(연속 인덱스, introMix)`, `override({ top, bottom, sunElev, sunIntensity, weather, weight })`(작품용), `setCameraHeight(y)`(다음 setBlend에 반영). 날씨를 만들고 setBlend 안에서 갱신 (main.js 수정 없음)
- 그림자: 그림자 중심 = heading 방향 `MID_R × shadow.follow`(텍셀 단위로 맞춤), 키 라이트 = 그 중심에서 `shadow.dist` 거리, 그림자 카메라 ±`extent` · near/far = dist ∓ depth, 태양 고도는 그림자용으로 `lightMinElev`(14°) 아래로 안 내려감
- `src/weather.js` — `createWeather(scene)` → `update(f, intro, camY, mult)`. 시스템 하나 = `THREE.Points` 하나(종류 = 셰이더 define: rain·mist·dust·haze·straw·leaf·frost·snow), 움직임은 전부 정점 셰이더(시간 uniform) → CPU 갱신 없음. 위치 = 밭 부채꼴 극좌표(결정적 난수라 스크린샷 고정), 점 크기 하한 `minPx`. 11월 서리 자람(`updateFrost`)·성에 반짝이도 여기서
- `src/frost.js` (배치 2) — 11월 서리 DLA: `runDLA` 제너레이터를 `sliceMs`씩 setTimeout으로 나눠 계산(로드·화면 안 막음) → 텍스처(R 성에, G 붙은 순서) + 월드→uv 행렬. `applyFrost(재질)` = world.js 11월 부채꼴 MeshStandardMaterial onBeforeCompile(색 섞기 + 막 붙은 끝 발광), `createFrostSparkles()`, `updateFrost(f, intro, dt)`
- (하늘 섬 이후) `src/world.js` = 흰 돌 마당·부채꼴·경계 돌 줄눈만, 섬 나머지 = `src/hub/island.js`. 아래는 옛 구성: `src/world.js` — 마당·부채꼴(정점 색 노이즈, 11월은 `applyFrost`)·흙길(polygonOffset)·바깥 땅 고리(밭과 안 겹침, 반지름 따라 안개색 → `BACKDROP`색, 9월 쐐기는 계절색이 바깥으로 이어짐)·풀(`poissonDisk` 포기 → InstancedMesh, project_vertex에 바람 주입)·울타리(기둥·가로대 InstancedMesh). `BACKDROP` uniform은 sky.js가 매 프레임 채움
- 배치 7: `sky.colors` = 마지막 `setBlend`의 { hor, mid }(읽기 전용 THREE.Color — 구름 바다용). 무대 쪽 지평선색(덮개·문빛)은 `src/hub/doors.js` `stageHorizonColor`가 `stages/_stage.js skyColors`와 같은 식으로 계산(`design-camera` 덮개 색 줄)
- 값 = `src/config.js` `sky`(colors 3색·stars·fogNear/Far·fogHeightGain·fogScale·sunElev·sunIntensity·lightMinElev·intro*·backdropY·shadow{follow·extent·dist·depth})·`ground`·`lights`·`weather`(systems·minPx·frost{DLA·자람·반짝이})·`world2`(바깥 땅·풀{yard·path·tuft·sparse·maxBlades}·울타리)

## 6. 알려진 함정
- 부감(INTRO) 밭 경계 줄무늬의 원인은 그림자가 아니라 **지면 층 z-fighting**: 지평선 바닥(y −0.05)이 부채꼴(y 0) 아래 겹쳐 있었고, 높이 320 / near 0.1에서 깊이 해상도(~0.06 m)가 그 간격보다 거칠었음 → 바깥 땅을 밭 바깥 고리로 바꾸고 흙길은 polygonOffset (배치 1). 지면을 새로 겹쳐 깔 때 같은 함정
- 낮은 태양(9·10·11·12월 고도 2~8°)을 그대로 쓰면 그림자가 밭을 가로지르는 긴 줄 → `lightMinElev`
- 셰이더 문자열에 실제 줄바꿈을 넣을 땐 백틱 템플릿 사용 (작은따옴표 문자열 안 줄바꿈 = 모듈 파싱 실패 → 화면 전체가 안 뜸)
- 날씨·풀·돔 추가로 헤드리스(swiftshader) fps가 약 8 → 4~5. 실제 GPU에선 사용자 눈 확인 필요
- 배치 2 (밭 160 m): 하늘 돔을 원점에 두면 SELECT(마당 중심에서 ~250 m)에서 반대쪽 돔이 `camera.far`를 넘어 화면 위가 검게 잘림 → 돔이 카메라를 따라감. 바깥 땅도 `camera.far` 안쪽(1150)까지만, 그 너머는 돔의 지평선 아래 색(=`BACKDROP`)이 이어 줌
- DLA를 동기 계산하면 헤드리스에서 1~3 s 멈춤(node ≈ 0.3 s) → 프레임에 나눠 계산. 헤드리스 shot은 계산이 끝나기 전이면 서리가 안 보일 수 있음
- DLA 씨앗을 Poisson 점(부채꼴 안 여기저기)이나 '최근 붙은 칸' 출발로 하면 눈송이 덩어리/한 덩어리가 됨 → 가장자리 선 씨앗 + 앞선 띠 출발 + 약한 drift가 성에 손가락 모양. 출발 띠 샘플이 실패할 때 앞선을 밀면 입자가 성에에서 멀어져 거의 안 붙음(버그였음)
- 배치 2 헤드리스 fps ≈ 2 (다른 wt 병렬 부하 포함, 배치 2 직전 코드도 ≈ 2.2) → shot.py `--flow`의 30 s 대기가 INTRO에서 끝나기 전에 초과할 수 있음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-camera` | 보간 트리거 |
| `design-works` | 밭 안 효과와 겹치지 않게 |

<!-- provenance: 기획서_v3_C안.md §2·§5 · reference/기획서_v2.md §4 / synced_date: 2026-12-11 (배치 8 hub: 배치 7 d4 구름 바다 = sky.colors·d6 부채꼴 고랑·엔딩 금빛 새벽 따라잡기) -->
