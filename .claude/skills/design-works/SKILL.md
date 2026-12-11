---
name: design-works
description: >-
  한해 농사 달 무대 8개 SoT — 달마다 주인공 1·알고리즘 1(C안)·그림 한 장·인터랙션·재사용 코드, 보조 파일 m03~m12·algorithms. Triggers: 작품, 무대, 밭, N월, 인터랙션, 알고리즘, 주인공, /design-works. NOT: design-barn, design-overview.
---

# Design: 달 무대 8개 (배치 4까지: 밭 작품)

## 0. 언제
- 쓴다: `stages/mXX.js`(C안 무대)·허브 미리보기 소품·`tools/Blender/generators/mXX_*.py` 작업. 옛 `works/mXX.js`에서 코드를 가져올 때
- 안 쓴다: 헛간(→ `design-barn`), 무대 공용 계약·성능 예산(→ `design-overview` §2-0·2-6·2-7), 하늘 공통 날씨(→ `design-sky-season`)

## 1. SoT 고지
- **원본 = 기획서 v3 C안 §4** (`C:\Game\YearOfFarming-wt\기획서_v3_C안.md`, 사용자 승인 2026-12-09). 옛 원본 `reference/기획서_v2.md` §5 · 키워드 원문 = `design-overview` §2-2 (수정 금지)
- 해석 규칙: 무대 설계는 손글씨 서술에서만 끌어낸다. 서술에 없는 사건·감정을 추가하지 않는다 (예외: 6월 "커밋 1000" 숫자 = 사용자 직접 결정 2026-12-04)
- 표기: [B] = Blender glb, [T] = Three.js 코드

| 보조 파일 | 언제 읽나 |
|---|---|
| `m03.md` … `m12.md` | 그 달 무대를 구현할 때 (그 달 것만). **맨 위 §C안 무대가 정본**, 아래 배치 1~4 절은 재사용 코드의 구현 기록 |
| `algorithms.md` | 수업 사이트 알고리즘 카드 47개. 알고리즘 이름(영문 카드명)을 확인할 때 — 월별 배정은 아래 §2 표가 이김 |

## 2. CONFIRMED — C안 달별 무대 (사용자 승인 2026-12-09, v3 §4 — 아래 표가 정본)
- 원칙(`design-overview` §2-0): **주인공 하나 + 알고리즘 하나**(카드 줄도 하나) · 분위기 효과(날씨·빛 입자·조각 흩어짐 등)는 알고리즘으로 세지 않음 · 넓이보다 밀도 · 정지 한 장이 포스터처럼 · 성능 예산
- 무대 = **그 달 땅을 가꾸는 모습**(가운데 밭 반지름 17 m + 계절 둘레가 지평선까지, 달마다 높낮이·지면이 다름 — `design-overview` §2-0, 사용자 2026-12-09). 쐐기 디오라마·옆면 흙 단면 폐기. 달마다 = **무대 + 카드 텍스트**(`design-ui` §2 C안). ~~허브 미리보기 소품~~ → 하늘 섬 허브에서 폐기(사용자 2026-12-09, `design-overview` §2-0)
- 1학기(3~6) = 한 그루 이야기 유지 — 같은 시드·같은 나무가 무대마다 자람 (`stages/_tree.js`, ← `works/_tree.js` 이동)
- 모든 무대: 인터랙션을 한 번 끝내면 `ui.stamp(month)` (수확 도장)

| 월 | 주인공 | 알고리즘 (카드) | 그림 한 장 | 인터랙션 | 지금 코드 재사용 |
|---|---|---|---|---|---|
| 3 설렘 | 씨앗과 뿌리 | L-System | 밭 한쪽 구덩이(도랑) 벽 단면 너머로 빛나는 씨앗에서 뿌리가 갈라져 내려감, 윗면엔 떡잎 둘, 봄비 | 윗면 클릭 = 씨앗 심기 → 카메라가 옆면 단면으로 → 뿌리가 세대마다 자람 → 떡잎 → 도장 | m03 뿌리 L-System·물기 입자 |
| 4 공허함 | 돌보지 못한 어린 나무 + 랜턴 두 개 | Random Walk | 흐린 회색 묵은 밭 한가운데 기운 어린 나무, 마른 잎 뭉치(종이 조각 금지 — 덩어리 잎), 발치에 꺼져 가는 랜턴 둘 | 랜턴에 마우스를 올린 동안만 빛 반경 안의 벌레 길(Random Walk로 파먹힌 잎·갈라진 땅)이 드러남, 둘 다 켜 보면 도장 | m04 랜턴 드러남 셰이더·벌레 마스크 |
| 5 인내의 시간 | 나무를 감는 덩굴 | Differential Growth | 갈라진 가뭄 땅 위 나무를 굵은 덩굴(튜브)이 사방에서 감아 오름, 덩굴 몇 줄에 크게 핀 붉은 꽃 | 좌클릭 = 붉은 꽃 덩굴(급한 일)만 끊김, 나머지는 계속 감아 오름 → 급한 덩굴 5개 끊으면 도장 | m05 Differential Growth(두께·꽃 크기 키움, 가뭄 CA는 정지 텍스처로) |
| 6 열의 | 폭발 성장하는 나무 | Space Colonization | 한여름 땡볕, 누르는 동안 나무가 빛나는 유인점(= 커밋) 쪽으로 폭발하듯 뻗어 밭을 넘어 하늘로 | 누르고 있기 = 성장, 열이 차면 짧은 밤(1.5시간) → 새벽에 다시. 안내 "커밋 n / 1000", ≈970에서 도장. 나무가 무대를 넘으면 카메라가 물러남 | m06 Space Colonization, 배치 4 세계수 크기 사다리 |
| 9 고뇌 | 끝없는 대지 위 허수아비 하나 | TSP Art | 황혼, 밭 너머로 끝없이 출렁이는 대지(9월 땅 = waves), 바람결 선(분위기), 허수아비에서 지평선으로 이어지는 가는 한붓 고랑 | 클릭마다 한붓 고랑이 한 구간씩, "고랑 n m / 끝없음", 10구간 도장, 카메라가 천천히 물러남 | m09 거의 전부(가장 나음) |
| 10 해탈 | 멈춘 작업대와 쌓인 상자 탑 | Boids | 보라 노을, 작업대 뒤로 그려지지 않은 에셋 상자(단단한 나무 상자 + 빈 캔버스 면)가 탑처럼 쌓임 — 점 노이즈 금지 | 길게 눌러 놓아주기 → 상자들이 새 떼처럼 무리 지어 하늘로, 남는 건 작업대 위 작은 빛 → 도장 | m10 Boids(상자 모델 교체) |
| 11 쇄신 | 쟁기와 새 고랑 | Wave Function Collapse | 밤·서리, 밭 전체가 시든 옛 밭(피드백 1라운드 2026-12-10), 쟁기가 지나간 뒤로 입체 고랑 타일이 칸칸이 맞물려 새 밭이 결정됨 | 클릭 = 쟁기 출발, 지나간 칸부터 WFC 타일이 솟아 결정(타일은 입체 흙 둔덕, 격자 선 금지), 옛 작물은 쟁기 줄에서 밭 전체로 번지며 조각나 흙으로(분위기 효과), 일부 조각은 끝내 남아 반짝이다 사라짐 → 도장 | m11 WFC 풀이기·Voronoi 조각(효과로 강등) |
| 12 여명 | 작은 새 헛간과 작은 밭 | Reaction-Diffusion | (피드백 1라운드 2026-12-10 기획 변경) 폭설 — 어두운 하늘·짙은 안개·굵고 빠르게 비스듬히 내리는 눈, 쌓여 가는 눈 속 작은 밭, 뒤에 작은 새 헛간 실루엣 → 녹은 한 뙈기의 미로 무늬와 3월 새싹, 눈이 잦아든 분홍 새벽빛 | 눈 속 한 곳 클릭 → 그 자리에서 반응확산 무늬가 번지며 녹음 → 3월 새싹이 튀어나옴(녹은 칸마다 작은 새싹도) → 일정 비율 녹으면 눈이 잦아들고 빛 → 도장 | m12 Gray-Scott → **GPU 핑퐁 렌더 타깃**으로 교체(무늬 해상도 ↑), 씨앗 Shape Morphing(효과) |

- 진단(배포판 2026-12-09)에서 나온 금지: 4월 종이 같은 잎·갈라진 바닥 타일 / 5월 실 같은 덩굴 / 10월 화면 덮는 점 노이즈·와이어 상자 / 11월 파란 격자 선 / 12월 검은 구멍 원형 배치 / 모든 달 빈 평면이 화면 절반 이상
- 6월 허브 부채꼴 나무만 크게(1학기 세계수가 농장 위로 — 배치 4 의도). 6월 무대 크기 사다리·커밋 1000 = `m06.md` §배치 4 재기획을 무대 스케일로 다시 잡음
- 배치 6 분담 (사용자 2026-12-09 ★ 승인, v3 §7 대체): 1단계 3월 먼저(메인 저장소, 구도 기준) → 2단계 wt-a 4·5·6(`_tree.js` 소유) · wt-b 9·10 · wt-c 11·12. 달 수치 = `src/config/stages/mXX.js`

## 3. UNRESOLVED
- 무대 반지름·카메라 대표 구도 수치 = 달마다 배치 6에서 [초안]
- 각 보조 파일 §미정 중 C안에서 아직 유효한 것

## 4. 충돌 주의 (C안 이전 기획 — v3와 다르면 v3가 이김)
- **배치 2 퀄업**(2026-12-03): 달마다 주 + 보조 알고리즘 2개 · 작품이 부채꼴 전체(15~160 m) 사용 · SELECT focus 미리보기 · 카드 "주 + 보조" → C안에서 **폐기**(주인공 1·알고리즘 1, 무대 따로, 허브는 정지 미리보기)
  - 배치 2 배정: 3 L-System/Curl · 4 Metaballs·Marching Squares/Random Walk · 5 Sandpile/CA · 6 해바라기 Phyllotaxis/Particle(톱니 폐기) · 9 fBm/Flow Field · 10 Boids/Easing · 11 WFC/Voronoi · 12 Space Colonization/Shape Morphing
- **배치 3 재기획**(2026-12-04): 1학기 한 그루 이야기(유지) · 3 L-System+Curl · 4 L-System+Random Walk · 5 Differential Growth+CA · 6 Space Colonization+Particle · 9 fBm·Flow Field+TSP · 10 Boids+Easing · 11 WFC+Voronoi 쟁기 따라가기 · 12 Reaction-Diffusion+Shape Morphing → C안 표의 알고리즘 하나만 카드에, 나머지는 효과로 강등하거나 버림
- **배치 4 재기획 — 세계수**(2026-12-04, 사용자 "나무가 성장하는 크기가 너무 작아 거의 세계수 마냥 커져야 함 커밋 기록이 1000개 가까이 되니까"): 크기 사다리 3 ×4 → 4 ≈15 m → 5 ≈40 m → 6 150~200 m · 커밋 1000 · 도장 ≈970 → **배치 4 취소(2026-12-09)**, 내용은 6월 무대(커밋 1000·≈970 도장·물러나는 카메라)와 허브 6월 큰 나무에 흡수. 160 m 밭 기준 수치는 무대 스케일로 다시. 부분 구현 = 브랜치 `feature/m06-tree-4x` cd5c240(6월 나무 4배, main 미병합)
- v1 작품 설계(밭길 전시대·모래시계 단독 등) 폐기 · 6월 톱니 기계안 폐기(2026-12-03)

## 5. 코드 위치
- **C안 무대 (배치 5)**: `stages/m03~m12.js` = 자리표시 한 줄(`export { load } from './_placeholder.js'`) — 배치 6에서 이 파일을 그 달 무대로 교체. **3월 = 교체됨**(배치 6 1단계: `stages/m03.js` + `stages/m03/fx.js`, 수치 `src/config/stages/m03.js` — `m03.md` §배치 6 구현, 구도 기준 = `design-overview` §2-0) · **4·5·6월 = 교체됨**(배치 6 wt-a: `stages/m04~m06.js`, 수치 `src/config/stages/m04~m06.js` — 각 mXX.md §배치 6 구현. 1학기 한 그루 = `CONFIG.stages[4].oneTree` 골격 하나를 `_tree.js treeSkeleton`·`treeAt`이 나이만 다르게 — 4월 2.45 · 5월 3.4 · 6월 4.0 + Space Colonization. 피드백 1라운드(2026-12-10): 밭 이랑 자리에 같은 골격을 줄인 작은 나무 InstancedMesh — `_tree.js fieldSpots`·`fieldMatrices`·`mergeBranches`·`mergeClumps`, 4월 64그루(등불 드러남 공유) · 5월 56그루(덩굴 감김, 미리 만든 나선) · 6월 48그루(커밋과 함께 자람, 셰이더 uniform) — 각 mXX.md §피드백 1라운드. 피드백 2라운드(2026-12-10): 착지 = 앞 달 끝 → `buildStage` intro k로 이 달 — 밭 자람 셰이더·덩굴을 `_tree.js fieldGrow*`·`vineGeometry`·`vineMaterial`로 옮겨 공용, 땅 위 층·균열 섞기 = `stages/_intro1.js`(wt-a 소유) — 각 mXX.md §피드백 2라운드. 피드백 3라운드(2026-12-10): 변화를 단계로 — `intro.raw` 구간 · 환경 섞기 시점 = `_intro1.js envIntro` · 6월 초록 물결 = `landWave` · 덩굴 떨어짐·자라는 끝 = `vineMaterial` — 각 mXX.md §피드백 3라운드) · **9·10월 = 교체됨**(배치 6 2단계 wt-b: `stages/m09.js`·`m10.js`, 수치 `src/config/stages/m09.js`·`m10.js` — `m09.md`·`m10.md` §배치 6 구현 · 피드백 2라운드: 9월 한붓 균열을 `stages/m09/fx.js`로 떼어 10월 착지(9월 끝)도 같이 씀) 공용 = `stages/_stage.js`(`buildStage` 등, `design-overview` §5), 계약 = `src/stage-ctx.js` 머리 주석. 허브 미리보기 소품 = `src/hub/previews.js` + `CONFIG.previews`(배치 6에서 glb로). 텍스트 = `src/months.js`(배치 6 wt는 안 건드림)
  - **11·12월 = 교체됨**(배치 6 2단계 wt-c: `stages/m11.js`·`stages/m12.js`, 수치 `src/config/stages/m11.js`·`m12.js` — 각 `m11.md`·`m12.md` §배치 6 구현). 12월 Gray-Scott = GPU 핑퐁 렌더 타깃(무대 안, `works/m12.js` CPU 격자는 그대로)
  - **배치 7 3단계 wt-b (9~12월)**: 9월 균열 단면·마른 후광·클릭 먼지 = `stages/m09/fx.js`(`buildCrack` aim·sun·`headAt`·`haloField`, `crackBurst`) · 10월 `crateGeometry` 정점색·차오르는 금빛 · 11월 13 m 카메라·착지 미리 갈기(`furrowPlan().tPre`)·타일/작물 깊이 재질 · 12월 헛간 `mergeByMaterial` — 각 mXX.md §배치 7 3단계
- `_tree.js` = **`stages/_tree.js`**(배치 5 이동, 소유 wt-a)
- 배치 7 wt-a: 1학기 빛 부품 `stages/_fx.js`(`glowTexture`·`createGlowPoints` — `m03/fx.js`에서 옮김, 3·4·6월) · `_tree.js roundCapGeometry`·`roundCapMaterial`(5월 덩굴 둥근 끝 마디) · 4·5월 도장 장면 보상 = 달 config `stampFx` — 각 mXX.md §배치 7

### C안 이전 `works/` (main이 로드하지 않음 — 배치 6에서 `stages/`로 옮길 재사용 원천)
- 3·4·5·6월 = `works/m03.js`~`m06.js` (상세 = 각 mXX.md §파일) · 배치 3 (wt-a): 3월 = 단면 판 셰이더 + 뿌리 L-System(`_tree.js` turtle·pipeRadii → createBranches) + 물기 Curl 입자, `ctx.view` 지면 바로 아래 시점 · 4월 = L-System 2세대 나무 + 잎 마스크 아틀라스(벌레 Random Walk가 파먹음) + 랜턴 드러남 셰이더(`onBeforeCompile`, 잎·가지·땅 공통 uniform) (`m03.md`·`m04.md` §결정 (배치 3 구현)) · 배치 2: 3·4월 밭 전체 고랑 = `m03_ridge`·`m04_ridge` 토막 InstancedMesh · wt-d 공용 헬퍼 `works/_lib_d.js` (가산 빛 스프라이트·입자·glb 부품·InstancedMesh·dispose)
- `works/_tree.js` (배치 3 계약): `loadSeed` · `barkMaterial`/`leafMaterial`(fresh·dry·dead) · `createBranches`(선분 → 원통 InstancedMesh) · `createLeaves` · 추가 API `lsystem`·`turtle`·`pipeRadii`·`revealSegments`·`leafSpots` · 수치 `config.tree`
- 배치 3 (wt-b): 5월 = 나무 + Differential Growth 덩굴(공간 해시·점 예산·활성 구간·줄기 나선 감기) + CA 가뭄 셰이더 지면 · 6월 = 같은 나무 + Space Colonization 두 가지(덩어리별 유인점) + 입자·짧은 밤. 둘 다 glb 없음, 클릭 판정은 광선 계산으로 직접
- 9~12월: `works/m09.js`~`m12.js`, 공용 헬퍼 `works/_lib_e.js`(난수·쐐기 폭·클릭 판정·빛 텍스처·glb→인스턴스·dispose), 수치 `config.js` `w09`…`w12` · m09 = fBm 대지 메시·Flow Field 유선 셰이더·Poisson 말뚝 + TSP(가까운 점 + 2-opt) 고랑 리본 · m10 = 인스턴싱 선 상자·Boids(격자 버킷)·Easing · m11 = WFC 풀이기 + 바닥 셰이더(`texelFetch`) + 작물 3D Voronoi 조각 정점 셰이더 + 흙 파도·먼지 + 매 프레임 `ctx.view(dur 0)` 쟁기 따라가기 · m12 = Gray-Scott CPU 격자(`createGrayScott`) → R8 DataTexture → 눈 덮개 `discard` + 새싹 InstancedMesh + 3월 씨앗 Shape Morphing 점 셰이더
- `works/_placeholder.js`는 남아 있으나 쓰는 작품 없음

## 6. 알려진 함정
- 헤드리스 스크린샷은 ~6 fps + main의 dt 상한 0.1 s → 시뮬 시간이 실제보다 느림. 인터랙션 촬영 때 기다리는 시간을 넉넉히. fps·성능은 헤드리스로 판단 불가 → `tools/shot` 성능 모드 수치 + 사용자 PC
- 가는 것(5월 덩굴)은 레이캐스트로 맞히기 어려움 → 광선 ↔ 점 근접 고르기 (`m05.js` pick). C안 5월은 덩굴을 굵은 튜브로
- `_tree.createLeaves().setAt`은 부를 때마다 색 흔들림을 새로 뽑음 → 매 프레임 다시 쓰는 잎은 `mesh.setMatrixAt`·`setColorAt`을 직접 (5·6월)
- Differential Growth는 촘촘한 곳에서 반발 → 마디 늘어남 → 쪼개기 되먹임으로 폭증함 → 점 예산·활성 구간 필요 (`m05.md`)
- R8 `DataTexture` 아틀라스 칸은 정수 px로 — 칸 크기를 64 / 3처럼 나누면 소수 index 쓰기가 무시돼 마스크가 0(4월 잎이 다 뚫려 보였음). `stages/m04.js`는 잎 칸 = round(tile / cols) × round(tile / rows)
- 땅에 붙이는 판(4월 균열)은 `heightAt`으로 새 격자를 만들면 땅 격자 사이 굴곡에 묻힘·감는 방향을 틀리면 위에서 안 보임 → 땅 메시 삼각형을 복사해 + 몇 cm (`stages/m04.js`)
- `ctx.view` 이동이 끝나면 camera.js가 이동 **시작 때** 궤도 상태로 되돌림 → 이동 중 누르기 시작했으면 `then`에서 `ctx.orbit(!holding)` 다시 (`stages/m06.js`)
- `--perf`의 tri는 그림자 패스까지 셈(renderer.info) → 밭에 수십 그루 InstancedMesh는 그림자 드리우면 tri × 2. 잎 수·잔가지 둘레를 줄이거나 붙은 것(5월 밭 덩굴)은 그림자 끔 (피드백 1라운드)
- 정점을 셰이더(`onBeforeCompile` begin_vertex)로 옮기는 InstancedMesh는 그림자도 `customDepthMaterial`에 같은 패치(장면 추적기가 못 봄 → dispose 직접) + 경계 구가 틀림 → `frustumCulled = false` (`stages/m06.js` 밭 나무)
- `onBeforeCompile`에서 `'#include <begin_vertex>'` → `'#include <begin_vertex>\nX'` 바꾸기를 여러 번 하면 **나중에 넣은 X가 먼저 돎**(바로 뒤에 끼므로) → 정점을 옮기는 자람 패치는 마지막에 불러야 드러남·휨 패치보다 먼저 적용 (`stages/m04.js revealify`, 피드백 2라운드)
- 공용 intro(`buildStage` intro)는 load 때 하늘 돔·안개를 **앞 달 색**으로 칠해 둠 → 무대가 load 때 돔 uniform을 읽어 "이 달 하늘"로 저장하면 앞 달 색이 됨. 이 달 색은 `skyColors(ctx)`로 계산하고, load 때 하늘을 직접 칠하지 않기 (`stages/m06.js` 한낮 하늘)
- MeshStandard 정점 셰이더는 `#include <color_vertex>`가 `begin_vertex`보다 **앞** → color_vertex 패치에서 쓰는 변수는 그 패치에서 선언 (`_intro1.js tuftIntro`, 피드백 3라운드)
- GLSL `smoothstep(e0, e1, x)`는 e0 ≥ e1이면 정의 안 됨 → 폭을 0까지 줄이는 애니메이션(균열 벌어짐)은 폭을 작은 값에서 멈추고 그 아래는 세기로 (`_intro1.js landCracks open`)
- 공용 intro 섞기 시점을 무대 단계에 맞추려고 `intro.apply()`를 k만 바꿔 부름(`_intro1.js envIntro`) — 공용 `createIntro` 내부 함수라 없어지면 조용히 공용 k로 돌아감 (공용 `envK` 옵션 제안 중, 피드백 3라운드)
- InstancedMesh 인스턴스에 음수 배율(x 뒤집기)을 넣으면 그 인스턴스만 안팎이 뒤집혀 검게 보임 — 뒤집기 대신 회전으로 변화
- 헤드리스 `shot.py` 로컬 서버가 가끔 glb 요청을 `ERR_CONNECTION_REFUSED`로 놓침 → `__yof.ready` 타임아웃. 다시 돌리면 됨
- `loadGLB`는 clone(true) → 같은 glb를 두 번 쓰면 재질이 공유됨. 색을 따로 바꾸려면 `_lib_d.ownMaterials`. C안 `dispose()`에서 공유 재질·캐시 glb를 지우면 다음 로드가 깨짐 → 무대가 만든 것만 해제

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-overview` | 무대 모듈 계약·원칙·성능 예산 |
| `blender-model` | [B] 주인공·미리보기 소품 생성 |
| `design-ui` | 카드 텍스트·도장 |

<!-- provenance: 기획서_v3_C안.md §4 (YearOfFarming-wt) · reference/기획서_v2.md §5 / synced_date: 2026-12-10 (배치 6 피드백 1라운드: 4·5·6월 밭 작은 나무 · 9·10월 · 11·12월 / 피드백 2라운드: 4·5·6월 앞 달 → 이 달 / 피드백 3라운드 2026-12-11: 4·5·6월 단계 변화) -->
