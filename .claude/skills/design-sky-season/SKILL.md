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
- SELECT 부감은 화면 위쪽이 하늘이 아니라 바깥 땅 → 바깥 땅이 반지름 따라 안개색 → 하늘 가운데색으로 번져 하늘 그라디언트를 대신한다 (배치 1)
- 밤 쪽(10·11·12) 하늘에 별 (FIELD에서 보임)
- INTRO 시작 하늘 = 중립 새벽색
- 지면: 마당은 공통 흙색. 부채꼴만 계절색(3 새싹 연두 · 4 마른 흙 · 5 탁한 초록 · 6 진초록 · 9 황금 · 10 낙엽 갈색 · 11 서리 · 12 눈) → 부감에서 계절이 도는 원 그래프
- 조명 = 3점(키·필·림) + 계절 태양광(고도·색온도 보간)
- 바람에 흔들리는 풀 = 인스턴싱 (마당 둘레·길가). 풀색·흔들림 세기는 달별(9월 가장 셈, 4월 무풍)
- 날씨 = 각 밭 위에만. 세기는 정면(SELECT 회전 각도)일 때 1, 멀어지면 낮은 기본값, INTRO 부감·FIELD에선 줄임. 작품은 `ctx.sky.override({ weather: 0..1 })`로 공용 날씨를 줄이거나 끌 수 있음 (배치 1)
- 바깥 울타리 = 부채꼴 바깥 호, 9월 제외 (`design-overview` §2-3)

## 3. UNRESOLVED
- 하늘·안개·태양 고도·지면 hex 비교안 A/B/C (2026-12-03 스크린샷 `tools/shot/out/sky_{A,B,C}_sheet.png`) → 사용자 선택 대기. 코드엔 A 적용
  - A 손글씨 원색: 지면 hex 그대로, 안개 80~420, 태양 고도 [25,35,45,70,8,4,-10,2], INTRO #3A4660
  - B 안개 낀 수채화: 지면 파스텔, 안개 55~300, 태양 높게 [35,40,50,70,15,12,-10,10], INTRO #5A6680, 반구광 1.2
  - C 선명한 원 그래프: 지면 진하게, 안개 120~600, 태양 낮게 [20,30,40,65,6,3,-10,2](그림자 최소 10°), INTRO #2A3350
- 한 색만 정해진 달(4·5·6·10·11)의 천정·지평선 색, 별 세기, 달별 안개 배율, 날씨 개수·세기 = Claude [초안]

## 4. 충돌 주의
- v1의 "한 해 = 하루, 길 진행도로 보간" 폐기 → 방향(각도) 보간
- 배치 0의 "하늘 2색(위·아래)" 폐기 → 3색 파노라마 (배치 1)
- 아지랑이를 화면 왜곡(포스트 프로세스)으로 하려면 main.js 렌더러 변경 필요 → 지금은 반투명 가산 스프라이트로 흉내

## 5. 코드 위치
- `src/sky.js` — 방향 파노라마 돔(셰이더: 3색 × 8방향 uniform 배열, smoothstep 보간, 별, 지평선 아래 = `BACKDROP`색) + Fog(바라보는 쪽 지평선색, 달별 배율, 카메라 높이로 멀리) + 반구광 + 키(=태양)·필·림, `setBlend(연속 인덱스, introMix)`, `override({ top, bottom, sunElev, sunIntensity, weather, weight })`(작품용), `setCameraHeight(y)`(다음 setBlend에 반영). 날씨를 만들고 setBlend 안에서 갱신 (main.js 수정 없음)
- 그림자: 키 라이트를 원점에서 `shadow.dist`(160) 거리, 그림자 카메라 ±66 · near/far = dist ∓ 120, 태양 고도는 그림자용으로 `lightMinElev`(14°) 아래로 안 내려감
- `src/weather.js` — `createWeather(scene)` → `update(f, intro, camY, mult)`. 시스템 하나 = `THREE.Points` 하나(종류 = 셰이더 define: rain·mist·dust·haze·straw·leaf·frost·snow), 움직임은 전부 정점 셰이더(시간 uniform) → CPU 갱신 없음. 위치 = 밭 부채꼴 극좌표(결정적 난수라 스크린샷 고정)
- `src/world.js` — 마당·부채꼴(정점 색 노이즈)·흙길(polygonOffset)·바깥 땅 고리(밭과 안 겹침, 반지름 따라 안개색 → `BACKDROP`색, 9월 쐐기는 계절색이 바깥으로 이어짐)·풀(InstancedMesh, project_vertex에 바람 주입)·울타리(기둥·가로대 InstancedMesh). `BACKDROP` uniform은 sky.js가 매 프레임 채움
- 값 = `src/config.js` `sky`(colors 3색·stars·fogScale·sunElev·sunIntensity·lightMinElev·intro*·backdropY·shadow)·`ground`·`lights`·`weather`·`world2`(바깥 땅·풀·울타리)

## 6. 알려진 함정
- 부감(INTRO) 밭 경계 줄무늬의 원인은 그림자가 아니라 **지면 층 z-fighting**: 지평선 바닥(y −0.05)이 부채꼴(y 0) 아래 겹쳐 있었고, 높이 320 / near 0.1에서 깊이 해상도(~0.06 m)가 그 간격보다 거칠었음 → 바깥 땅을 밭 바깥 고리로 바꾸고 흙길은 polygonOffset (배치 1). 지면을 새로 겹쳐 깔 때 같은 함정
- 낮은 태양(9·10·11·12월 고도 2~8°)을 그대로 쓰면 그림자가 밭을 가로지르는 긴 줄 → `lightMinElev`
- 셰이더 문자열에 실제 줄바꿈을 넣을 땐 백틱 템플릿 사용 (작은따옴표 문자열 안 줄바꿈 = 모듈 파싱 실패 → 화면 전체가 안 뜸)
- 날씨·풀·돔 추가로 헤드리스(swiftshader) fps가 약 8 → 4~5. 실제 GPU에선 사용자 눈 확인 필요

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-camera` | 보간 트리거 |
| `design-works` | 밭 안 효과와 겹치지 않게 |

<!-- provenance: reference/기획서_v2.md §4 / synced_date: 2026-12-03 (배치 1 wt-b) -->
