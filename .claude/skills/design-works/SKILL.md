---
name: design-works
description: >-
  한해 농사 밭 작품 8개 SoT — 월별 농사 단계·오브젝트·인터랙션·알고리즘(수업 카드 47개)·출처 패턴, 보조 파일 m03~m12·algorithms. Triggers: 작품, 밭, N월, 인터랙션, 알고리즘, 씨앗, 해바라기, 허수아비, /design-works. NOT: design-barn, design-overview.
---

# Design: 밭 작품 8개

## 0. 언제
- 쓴다: `works/mXX.js`·`tools/Blender/generators/mXX_*.py` 작업
- 안 쓴다: 헛간(→ `design-barn`), 하늘 공통 날씨(→ `design-sky-season`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §5 · 키워드 원문 = `design-overview` §2-2 (수정 금지)
- 해석 규칙: 작품 설계는 손글씨 서술에서만 끌어낸다. 서술에 없는 사건·감정을 추가하지 않는다
- 표기: [B] = Blender glb, [T] = Three.js 코드

| 보조 파일 | 언제 읽나 |
|---|---|
| `m03.md` … `m12.md` | 그 달 작품을 구현·수정할 때 (그 달 것만) — §배치 2 퀄업이 앞 절보다 우선 |
| `algorithms.md` | 수업 사이트 알고리즘 카드 47개 + 월별 배정표. 알고리즘을 고르거나 바꿀 때 |

## 2. CONFIRMED (요약 — 상세는 보조 파일)
### 배치 2 퀄업 원칙 (사용자 승인 2026-12-03)
- **알고리즘**: 수업 사이트 「Coding Art with Algorithms」 카드(`algorithms.md`)에서 달마다 **주 1 + 보조 1**. 알고리즘이 손글씨 서술의 뜻을 시각화하고, 관람자 인터랙션이 알고리즘 변수를 직접 움직인다(장식으로 얹지 않음)
- **밭 전체 사용**: 작품이 부채꼴 전체(반지름 15~160 m, `sector.contains`)에 펼쳐진다. 가운데 소품 하나 금지 — 소품(glb)은 알고리즘 장면 안의 초점으로만
- **focus 미리보기**: SELECT 정면(`state === 'focus'`)에서 알고리즘이 느리게 미리 돎(부감에서 밭 전체가 읽히게). idle은 정지 또는 최소
- **카드**: "알고리즘 · <주 이름> + <보조 이름>" 한 줄 (`design-ui`)
- 성능: 8개 밭이 동시에 씬에 있음 → 인스턴싱·셰이더·격자 텍스처 우선, FIELD 아닌 밭은 갱신 최소

| 월 | 키워드 | 농사 단계 | 주 / 보조 알고리즘 | 핵심 인터랙션 | 출처 패턴 |
|---|---|---|---|---|---|
| 3 | 설렘 | 파종 | L-System / Curl Noise | 씨앗 클릭 = 한 세대씩 가지가 밭 전체로 뻗음, 꽃가루 빛 | — |
| 4 | 공허함 | 싹이 안 남 → 배치 3: 돌보지 못한 어린 나무 | SDF·Metaballs + Marching Squares / Random Walk | 두 랜턴 빛 웅덩이가 줄어 떨어짐, 호버하면 커져 합쳐짐, 화분 들여다보기 | — |
| 5 | 인내의 시간 | 김매기·가뭄 | Abelian Sandpile / Cellular Automata | 좌클릭 = 급한 잡초만 / 우클릭 = 미루기 → 쌓이다 무너져 번짐 | 수업 갤러리 9 |
| 6 | 열의 | 한여름 노동 | Phyllotaxis / Particle System | **재기획**: 해바라기 두 송이, 누르고 있으면 꽃판이 나선 씨앗으로 채워짐·과열 → 짧은 밤(1.5시간) | 수업 갤러리 4 |
| 9 | 고뇌 | 혼자 짓는 넓은 농사 | fBm / Flow Field (+Poisson Disk) | 클릭마다 씨 한 알, "심은 칸 n / 끝없음" | 수업 갤러리 2 |
| 10 | 해탈 | 휴경 | Boids / Easing | 길게 눌러 놓아주기 → 상자들이 무리 지어 하늘로 | 수업 갤러리 4 |
| 11 | 쇄신 | 갈아엎기·새 밭 | Wave Function Collapse / Voronoi | 클릭 → 옛 작물이 조각나 흙으로, 새 고랑 청사진이 결정됨, 재클릭 되감기 | — |
| 12 | 여명 | 겨울 새벽 작은 새 밭 | Space Colonization / Shape Morphing | 마우스 위로 = 해, 빠른 성장, 소원 글자 → 씨앗 | 수업 갤러리 5 |
- 모든 작품: 인터랙션을 한 번 끝내면 `ctx.ui.stamp(month)` (수확 도장)
- ~~6월 기계 = 1학기 「111번의 커밋」 톱니~~ → 폐기(사용자 2026-12-03: "6월 톱니 연출이 다른 월별 연출이랑 상이") → 해바라기 재기획 (`m06.md`)

### 배치 3 재기획 (사용자 승인 2026-12-04 — 배치 2 브라우저 확인 후, 위 표와 다르면 이 표가 이김)
- **1학기(3·4·5·6) = 한 그루 이야기**: 씨앗·뿌리 → 방치된 어린 나무 → 가뭄·덩굴 → 한여름 폭발 성장. 씨앗·나무껍질·잎 재질 공용(`works/_tree.js`, 배치 3 계약). 2학기(9~12)는 달마다 따로
- 배치 3 계약: `works/_tree.js` (`loadSeed` · `barkMaterial`/`leafMaterial`(fresh·dry·dead) · `createBranches`(선분 → 원통 InstancedMesh) · `createLeaves`(잎 InstancedMesh, 인스턴스 색)) · 수치 `config.tree` · 카드 `algo`·안내 3·5·6·9월, 4월 stage "돌보지 못한 어린 나무" (사용자 2026-12-04)
  - wt-a 추가(기존 계약 불변, 머리 주석 "추가 API"): `lsystem`(다시 쓰기) · `turtle`(3D 거북이 → 선분, 마디 고정 + 상태 해시 → 이전 세대 그림 유지) · `pipeRadii`(파이프 모델 굵기) · `revealSegments`(경로 거리까지 성장 표시 → `createBranches.set`) · `leafSpots`(가는 가지 둘레 잎 자리)
- 3월은 밭 전체 사용 원칙의 예외 — 지상·지하 **단면 블록**이 주인공

| 월 | 바뀜 | 주 / 보조 알고리즘 | 핵심 |
|---|---|---|---|
| 3 | 트리 로직 | L-System(뿌리) / Curl Noise(흙 속 물기) | 클릭해 심기 → `ctx.view`로 단면 시점 → 시간이 지나며 뿌리 자동 성장 → 도장 |
| 4 | 장면 교체 | L-System(왜소한 나무) / Random Walk(벌레 길) | 방치된 어린 나무(죽은 잎·벌레 구멍·메마른 땅), 랜턴 두 개 호버로 드러남 |
| 5 | 연출 교체 | Differential Growth(덩굴) / Cellular Automata(가뭄) | 급한(붉은 꽃) 덩굴만 끊김, 넘긴 덩굴이 나무를 감아 오름 |
| 6 | 연출 교체 | Space Colonization(수관) / Particle System | 누르는 동안 두 큰 가지가 할 일 쪽으로 폭발 성장, 과열 → 짧은 밤 |
| 9 | 심기 교체 | fBm + Flow Field / TSP Art | 클릭마다 한붓 고랑이 이어짐, 광활한 대지 위 선 하나 |
| 10 | 유지 | Boids / Easing | — |
| 11 | 보이게 | WFC / Voronoi (유지) | 카메라가 쟁기를 따라감, 흙 뒤집힘 파도·먼지, 쟁기 크게·느리게 |
| 12 | 연출 교체 | Reaction-Diffusion(눈 녹음) / Shape Morphing(씨앗) | 해를 올리면 작은 밭 눈이 무늬로 녹고 새싹, 마지막에 3월 씨앗으로 모여 심김(순환) |

## 3. UNRESOLVED
- 각 보조 파일 §미정 참고

## 4. 충돌 주의
- v1 작품 설계(밭길 전시대·모래시계 단독 등) 중 v2에 없는 것은 폐기
- 배치 1 작품은 밭 가운데 소품 위주 — 배치 2에서 밭 전체 + 알고리즘으로 확장. 각 mXX.md 앞 절(배치 1 결정)은 §배치 2 퀄업과 다르면 퀄업이 이김

## 5. 코드 위치
- 3·4·5·6월 = `works/m03.js`~`m06.js` (상세 = 각 mXX.md §파일) · 배치 3 (wt-a): 3월 = 단면 판 셰이더 + 뿌리 L-System(`_tree.js` turtle·pipeRadii → createBranches) + 물기 Curl 입자, `ctx.view` 지면 바로 아래 시점 · 4월 = L-System 2세대 나무 + 잎 마스크 아틀라스(벌레 Random Walk가 파먹음) + 랜턴 드러남 셰이더(`onBeforeCompile`, 잎·가지·땅 공통 uniform) (`m03.md`·`m04.md` §결정 (배치 3 구현)) · 배치 2: 3·4월 밭 전체 고랑 = `m03_ridge`·`m04_ridge` 토막 InstancedMesh, 지면 빛·등고선·가지 = 작품 안 셰이더 · wt-d 공용 헬퍼 `works/_lib_d.js` (가산 빛 스프라이트·입자·glb 부품·InstancedMesh·dispose)
- 배치 3 (wt-b): 5월 = 나무 + Differential Growth 덩굴(공간 해시·점 예산·활성 구간·줄기 나선 감기) + CA 가뭄 셰이더 지면 (`m05.md` §배치 3 구현 결정) · 6월 = 같은 나무 × 1.2 + Space Colonization 두 가지(덩어리별 유인점) + 입자·짧은 밤 (`m06.md` §배치 3 구현 결정). 둘 다 glb 없음, 클릭 판정은 광선 계산으로 직접 하고 메시 `raycast`를 끔. ~~배치 2 Sandpile·해바라기~~ 폐기
- 배치 1 wt-e: `works/m09.js`·`m10.js`·`m11.js`·`m12.js` 구현됨 (각 보조 파일 §파일). 배치 2 wt-e: m09 = fBm 대지 메시·Flow Field 유선 셰이더·Poisson Bridson 한 걸음, m10 = 인스턴싱 선 상자·Boids(격자 버킷)·Easing 고요 (`m09.md`·`m10.md` §구현). 9~12월 공용 헬퍼 = `works/_lib_e.js`(난수·쐐기 폭·클릭 판정·빛 텍스처·glb→인스턴스·dispose). 수치 = `src/config.js` `w09`…`w12`
- 모든 달 구현됨 (배치 1). `works/_placeholder.js`는 남아 있으나 쓰는 작품 없음
- 배치 2 wt-f: `m11.js` = WFC 풀이기 + 바닥 셰이더(데이터 텍스처 `texelFetch`) + 작물 3D Voronoi 조각 정점 셰이더 — 상세 `m11.md` §알고리즘·§파일
- 배치 3 wt-c: `m09.js` = Poisson 말뚝 + TSP(가까운 점 + 2-opt) 경로 + 고랑 리본 셰이더(거리 비례 최소 폭) · `m11.js` = 흙 파도 띠·흙먼지(tau 셰이더) + 매 프레임 `ctx.view(dur 0)` 쟁기 따라가기 — 상세 `m09.md`·`m11.md` §배치 3 구현 결정
- ~~배치 2 wt-f: `m12.js` = Space Colonization + 소원 글자 → 씨앗~~ → 배치 3 wt-d: `m12.js` = Gray-Scott CPU 격자(`createGrayScott`) → R8 DataTexture → 눈 덮개 셰이더 `discard` + 새싹 InstancedMesh + 새싹 끝 빛 점 → 3월 씨앗(`_tree.js` `loadSeed`) Shape Morphing 점 셰이더 — 상세 `m12.md` §배치 3 구현

## 6. 알려진 함정
- 헤드리스 스크린샷은 ~6 fps + main의 dt 상한 0.1 s → 시뮬 시간이 실제보다 느림 (ctx.view 2.4 s 이동 ≈ 실제 4 s). 인터랙션 촬영 때 기다리는 시간을 넉넉히
- 가는 것(5월 덩굴)은 레이캐스트로 맞히기 어려움 → 광선 ↔ 점 근접 고르기 (`m05.js` pick)
- `_tree.createLeaves().setAt`은 부를 때마다 색 흔들림을 새로 뽑음 → 매 프레임 다시 쓰는 잎은 `mesh.setMatrixAt`·`setColorAt`을 직접 (5·6월)
- Differential Growth는 촘촘한 곳에서 반발 → 마디 늘어남 → 쪼개기 되먹임으로 폭증함 → 점 예산·활성 구간 필요 (`m05.md`)
- InstancedMesh 인스턴스에 음수 배율(x 뒤집기)을 넣으면 그 인스턴스만 안팎이 뒤집혀 검게 보임 (three는 오브젝트 단위로만 면 방향을 뒤집음) — 뒤집기 대신 회전으로 변화
- 헤드리스 `shot.py` 로컬 서버가 가끔 glb 요청을 `ERR_CONNECTION_REFUSED`로 놓침(소켓 대기열 5) → `__yof.ready` 타임아웃. 다시 돌리면 됨
- `loadGLB`는 clone(true) → 같은 glb를 두 번 쓰면 재질이 공유됨. 색을 따로 바꾸려면 `_lib_d.ownMaterials`

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-overview` | 작품 모듈 계약 |
| `blender-model` | [B] 오브젝트 생성 |
| `design-ui` | 카드·도장 |

<!-- provenance: reference/기획서_v2.md §5 / synced_date: 2026-12-04 (배치 3 wt-a m03·m04·_tree.js · wt-b m05·m06) -->
