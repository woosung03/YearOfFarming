---
name: design-overview
description: >-
  한해 농사 쇼룸 개요 SoT — 콘셉트, 키워드 8개, 허브·달 무대 구조(C안), 원칙, 무대 모듈 계약, 성능 예산, 파일 구조. Triggers: 개요, 콘셉트, 구조, 무대, 계약, 성능 예산, /design-overview. NOT: design-works, design-camera.
---

# Design: 개요

## 0. 언제
- 쓴다: 전체 콘셉트·허브/무대 구조·원칙·폴더 구조·무대 모듈 계약·성능 예산을 정하거나 확인할 때
- 안 쓴다: 달별 무대 내용(→ `design-works`), 카메라(→ `design-camera`), 하늘(→ `design-sky-season`)

## 1. SoT 고지
- **원본 우선순위: 기획서 v3 C안 > v2.** v3 = `C:\Game\YearOfFarming-wt\기획서_v3_C안.md`(사용자 승인 2026-12-09 "추천안 승인" — 배포판 직접 관람 진단 후 방향 A·B·C 중 C). v2·배치 2~4 재기획과 다르면 v3가 이김
- 옛 원본: `reference/기획서_v2.md`(2026-12-03, 동결), `reference/레퍼런스_정리.md`
- 보류(사용자 2026-12-09): 마음글. `reference/마음글_초안.md`는 옛 기획 기준 → 쓰지 않음
- 수업: Visual Poetry with Algorithm 기말 대체 과제. 1단계 손글씨(월별 키워드·묘사) 제출 완료(2026-11-30). 이 프로젝트 = 2단계 AI 아트워크
- 수업 자료: Three.js 쇼룸 가이드 PDF(Ch.1 소개·환경, Ch.2 Blender glb 내보내기, Ch.3 쇼룸 완성) — 지시 체크리스트는 CLAUDE.md §4

## 2. CONFIRMED
### 2-0. C안 — 원 그래프 허브 + 달마다 독립 무대 (사용자 승인 2026-12-09, v3 §0~2)
- 진단(배포판 2026-12-09): 160 m 부채꼴을 알고리즘으로 채우려다 밀도 부족·주인공이 작음 / 달마다 알고리즘 2개 "시연"이 목적이 됨 / 8개 밭 동시 존재 + 밭마다 인스턴싱·입자·CPU 시뮬 → 렉(30~37 fps, 최악 200 ms — 창 숨김 상태라 참고값). 9월이 가장 나음(유지 기준)
- **원칙 (모든 작업의 판정 기준)**
  1. **지금 보는 장면만 존재한다.** 허브에 있을 때 달 무대는 메모리에 없다. 들어갈 때 `load()`, 나올 때 `dispose()`
  2. **달마다 주인공 하나 + 알고리즘 하나.** 카드 알고리즘 줄도 하나. 분위기 효과(날씨·빛 입자)는 알고리즘으로 세지 않고 카드에 안 씀
  3. **넓이보다 밀도.** 무대는 작게, 카메라는 가깝게. 빈 평면이 화면 절반을 넘으면 실패
  4. **그림으로 먼저 완성.** 정지 스크린샷 한 장이 포스터처럼 읽혀야 함. 알고리즘은 그 그림을 움직이는 엔진
  5. **성능 예산 지킴**(§2-7). 넘는 연출은 깎는다
- 흐름:
```
[입구] → [허브: 원 그래프 부감·SELECT 회전] --Enter--> [하강 → 그 달 문 통과 + 무대 로드] → [무대(그 달만)]
                    ^                                                     |
                    +------------- Esc (상승 + 무대 dispose) ---------------+
[무대] --←/→--> 상승 → 하늘에서 옆 달 문 앞으로 → 문 통과 (이전 무대 dispose, 다음 무대 로드)
```
- **달마다 빛나는 문 (사용자 2026-12-09 "각 월별에 빛나는 문 하나씩 놓고 문으로 들어가는 연출", ★ 추천안 승인)**: 부채꼴 중심선 위 반지름 32 m에 문 하나, 앞면이 마당을 봄. 평소 살짝 열린 틈 + 문간에 그 달 문빛(지평선색 → 흰빛) + 후광. 문간에 무대는 비치지 않음(원칙 1). 모델 = Blender 생성기 `door.glb` 하나 공용, 달마다 빛 색만 다름. 카메라 연출 = `design-camera` §2 문 진입
- 이웃 달 미리 불러오기: 무대에 있는 동안 여유 프레임에 ±1달 **glb만** 캐시(장면 생성 안 함)
- **허브 = 하늘 섬 (사용자 2026-12-09 "문과 문 밑 공간만 남기고 뒤를 지우자" ★ 추천안 승인 + "메인 섬은 메이플스토리 시간의 신전에서 디자인 따오자")**: 구름 바다 위에 떠 있는 흰 돌 원형 제단. 윗면 = 흰 돌 마당 + 헛간(월별 상태 유지, `design-barn`) + 8개 부채꼴(계절 지면 색 = 원 그래프, 반지름 15~38) + 팻말 + **빛나는 문**(반지름 32). 가장자리 = 돌 테두리(38~40) + 부채꼴 경계 위 돌기둥 8개(금빛 기둥머리). 아래 = 좁아지는 바위 밑동(깊이 46) + 둘레에 떠 있는 바위 7개 + 구름 바다(높이 −30, GPU fbm). 매 프레임 CPU = 구름 유니폼·문짝(전환 중)뿐. 공용 날씨는 SELECT 정면 부채꼴 하나만. `works/mXX.js`는 허브에서 안 씀
  - **디자인 한계**: 특정 게임 장소(「시간의 신전」)의 형태·시계탑·색 배합·장식을 그대로 옮기지 않는다 — "구름 위 하늘 섬·흰 돌 제단·돌기둥·떠 있는 바위"라는 일반 분위기만 가져와 새로 디자인
  - **아트 디렉션 v3 §10 결정 (사용자 2026-12-10 ★ 추천안 승인, "시간 남으면 남은 작업 진행")**: ① 허브 시계 문자판(12칸) = 안 함 → 하늘 섬 유지 + 돌 테두리 금빛 눈금 12개(`CONFIG.island.ticks`, heading 0부터 30°, 3칸마다 길게) ② 무대 바탕 = 지평선 땅 유지(떠 있는 섬 조각·쐐기 안 함), 분위기만 = 하늘 3색 파스텔 쪽으로(`CONFIG.stage.mood.pastel` 0.22, 안개 같은 색) · 떠다니는 빛 입자(GPU, 360개, 최대 6 px) · 먼 하늘 떠 있는 바위 실루엣 6개(−Z 쪽 260~360 m, 안개 안 받고 지평선색과 섞음) — 공용 `stages/_stage.js` `createMood`, 달마다 `buildStage(ctx, { mood: false | { pastel, motes, rocks } })` ③ 툰 재질·CSS 금테·구름 통과 전환·톱니 실루엣 = 배치 7, 시간 남으면 (2단계 wt는 기다리지 않음)
  - 폐기(같은 날): 반지름 38~160 밭·바깥 땅·풀·울타리·**정지 미리보기 소품**(`src/hub/previews.js` 삭제, 6월 70 m 나무 포함 — 배치 6 "허브 미리보기 소품" 범위에서 빠짐)
- **무대 = 그 달 땅을 가꾸는 모습 (사용자 2026-12-09 "원을 자른 일부분이 아니라 그냥 땅을 가꾸는 모습을 월별로" ★ 추천안 승인 + "평지 말고 월별 상태에 따라 다르게, 계절이 변하는 것처럼")**: 가운데 = 가꾸는 밭(반지름 17 m, 이랑, 가장자리 들쭉날쭉), 둘레 = 그 달 땅이 안개 속 지평선까지 — 잘린 단면 없음. 원 그래프는 허브에만. 달마다 높낮이 모양·이랑·지면 색·풀/작물·먼 나무 잎색·눈/서리/균열이 다름(`stages/_land.js`, 수치 `CONFIG.land.months`):
  - 3 완만한 언덕 + 갓 간 이랑·새싹(이랑 새싹은 3월 무대가 숨겼다가 씨앗을 심은 뒤 돋게 함 — 사용자 2026-12-10), 먼 언덕 꼭대기 잔설, 연두·꽃눈 나무 · 4 울퉁불퉁 묵은 밭 + 잡초, 잿빛 나무 · 5 가뭄 골짜기(ridged) + 균열(셰이더 Voronoi), 마른 풀 · 6 큰 구릉 + 이랑 따라 무성한 작물, 짙은 숲 · 9 출렁이는 대지(waves) + 황금 풀 · 10 다락 단(terrace) + 그루터기, 단풍 · 11 단단한 골 + 깊은 새 이랑·서리, 앙상한 나무 · 12 눈 언덕(drift) 눈 덮임, 눈 쌓인 침엽수
  - 사람(농부) 없음 — 일하는 모습은 농기구·흔적으로(배치 6 주인공 몫). 달별 주인공·알고리즘·인터랙션(`design-works` §2)은 그대로, 땅은 그 밑에 깔림
  - 원점 = 밭 가운데 지면(y ≈ 0, 높이는 `land.heightAt`) — 둘레 높낮이는 반지름 9 m부터 커짐
  - **무대 구도 기준 (배치 6, 사용자 2026-12-09 ★ 승인)**: 대표 구도에서 주인공이 화면 높이 1/3~1/2 · 카드가 오른쪽 위를 가리므로 주인공은 화면 가운데~왼쪽 · 주인공 발밑 = `land.heightAt(x, z)` · 주인공 자리는 `clear`로 풀·작물 비움 · 땅 모양을 바꿀 땐 `_land.js`를 고치지 않고 `buildStage(ctx, { land: { height, tint, clear, tufts, … } })` · 도장 = 인터랙션을 한 번 끝냈을 때 `ctx.ui.stamp()`
  - **기준 실제 값 (3월 첫 구현 2026-12-10, `stages/m03.js` — [초안] 사용자 눈 확인 전, 1280×720 기준)**: 나머지 7달은 이 값에서 출발해 달마다 조정
    - 대표 구도: FOV 45°(공용 `CONFIG.camera.fov`, 무대가 안 바꿈) · 카메라 높이 ≈ 4.6 m · 주인공까지 수평 ≈ 14~15 m · 내려다보는 각 ≈ 15° · 시선 높이 ≈ 주인공 가운데(0.5~1 m) → 지평선 ≈ 화면 위 1/5. **카메라 x = 시선 x**(정면 +Z)로 두면 `ctx.view`가 대상을 똑바로 봄(`ctx.view`는 지금 수평 방향을 유지 — 궤도로 돌아갔으면 먼저 `ctx.view(null)`)
    - 주인공 크기·자리: 대표 구도 ≈ 화면 높이 1/2(3월 = 공중 씨앗 꼭대기 ~ 벽 단면 바닥 ≈ 50 % — **배치 7 a1: 공중 씨앗 하나만 ≥ 1/3**, ×9 at (0, 0.6, 0.4) ≈ 0.35, 씨앗 + 벽 안 유령 뿌리 ≈ 0.57 · 1920×1080 계산값, `m03.md` §배치 7) · 가까운 시점(`ctx.view`) ≈ 55~60 % · 주인공 가운데 ≈ 화면 가로 44~46 %(카드 = 오른쪽 31 %: 폭 360 px + 여백)
    - 궤도 제한(`camera.orbit`): 거리 8~22 · 극각 0.95~1.42 rad · 좌우 ±0.55 rad. 가까운 시점에서는 `ctx.orbit(false)`(극각 제한 밖이면 켜는 순간 튐) → 대표 구도로 돌아온 뒤 켬
    - 밝기·후처리: 블룸 공용 기본 그대로(세기 0.55 · 반경 0.4 · **문턱 0.9**) · 비네트 0.38. 빛나는 주인공 emissive ≈ 0.45 + 1.3 박동(멀리), **가까이(4~6 m)는 0.2 + 0.55**(넘으면 하얀 원반으로 탐) · 가산 스프라이트 불투명도 ≤ 0.5(가까이 ≤ 0.25) · 무대 셰이더는 OutputPass가 ACES 톤 매핑 → 흙·바탕색은 실제보다 어둡게 시작해 스크린샷으로 맞춤. 많은 작은 빛 점(입자·끝 빛)은 0.05 m·불투명도 ≤ 0.5(점 노이즈 금지)
    - 안내 문구 흐름: 착지 = 카드 관람 줄(`months.js` hint) → 인터랙션 중 `ctx.ui.setHint('… (n / N)')` → 끝 `'…습니다. (N / N)'` + **같은 프레임에** `ctx.ui.stamp()`. 이탈(`onExit`) 뒤에는 도장·시점 약속을 무시. 다시 들어오면 처음부터(무대 dispose — 도장은 남음)
    - `ctx.view` 쓰는 법: 이동 중에도 Esc·← → 이탈은 받음(사용자 2026-12-10, `design-camera`) → 무대는 `onExit`에서 시점 약속(then)을 무효로(토큰). 이동은 짧게(≤ 2.8 s)·적게(3월 = 내려가기 1번 + 물러나기 1번) — 이동 중엔 `busy()`라 무대 클릭은 무대가 직접 무시. 매 프레임 `ctx.view(dur 0)` 따라가기는 피함(이동이 끝나지 않아 다른 시점 이동과 겹침)
    - 성능 표 형식(보고 필수): `python tools/shot/shot.py --perf --months <그 달> <옆 달>` 출력 그대로 `| scene | fps | 최악 ms | draw | tri | geo | tex | 새 셰이더 | cpu ms |` + spike 줄 + 누수 줄(`geometries +0, textures +0`). CPU 시뮬은 `ctx.perf.time('mXX')`로 감쌈. 헤드리스 fps는 참고값
  - 카메라 = 주인공이 화면 1/3~1/2인 **대표 구도** 하나 + OrbitControls(좁은 각도·거리 제한)
  - 조명 = 키 + 림 + 하늘 반사광, 그림자 맵 1장(무대 크기에 맞춤), 달마다 색보정(후처리 톤). 후처리(블룸 — 빛나는 것만 + 비네트)는 무대 안에서만, 예산 안 — 넣음(사용자 2026-12-09)
- 범위 밖: 엔딩 Harmonograph 등(도장 8개 = 허브에서 12월 쪽 해가 뜨고 마무리 문구), 사운드

### 2-1. 콘셉트 (사용자 2026-12-03)
- 전체 느낌 = **한해 농사**. 8개월 = 농사 달력 8단계
- 쇼룸 사이트 **1개**에 작품 8개
- 공간 = **원 그래프형**: 중앙 원형 마당 + 커다란 헛간(=프로젝트), 바깥으로 45° 부채꼴 밭 8개. 12시 = 3월, 시계방향 3·4·5·6·9·10·11·12월
- 제작 = Three.js + Blender CLI(→ glb)

### 2-2. 감정 키워드 (손글씨 정본 — 문장 수정 금지)
| 월 | 키워드 | 서술 원문 |
|---|---|---|
| 3 | 설렘 | 새 프로젝트나 새 학기의 씨앗을 심어서 막연하게 긍정적인 느낌 |
| 4 | 공허함 | 중간고사 기간과 겹치면서 팀원과 내가 피곤해지고 작업 속도도 느려져서 프로젝트 관리를 못함 |
| 5 | 인내의 시간 | 팀원 일정 관리와 프로젝트 운영에 있어서 자기 자신의 한계가 보여서 급한 일들만 우선 처리하고 넘기는 기억 |
| 6 | 열의 | 단기간에 다량의 작업을 끝내고 방학이 오기 전에 버그 수정 및 아트 디렉팅도 같이 진행. 열정이 넘쳐서 1.5시간 자고 일어나서 작업함 |
| 9 | 고뇌 | 2학기가 시작되었지만 설렘은 없고 팀 프로젝트를 빨리 끝내고 싶었음. 광활한 대지에 혼자 농사짓는 기분 |
| 10 | 해탈 | 개발과 필요한 아트 에셋은 점점 늘어나는데 진전이 없어서 프로젝트 중단 |
| 11 | 쇄신 | 프로젝트를 정리하고 새로운 프로젝트를 기획. 새롭게 시작해서 이전 프로젝트는 아깝지만 버림 |
| 12 | 여명 | 새 프로젝트는 팀원이 줄었기 때문에 할 일은 늘었지만 개발 항목도 줄어서 실질적 진행 속도는 빨라짐 |
(판독 확인 대기: 6월 "아트 디렉팅", 9월 "광활한 대지에 혼자 농사짓는 기분" — `project-state`)

### 2-3. 허브 공간 치수 (초안 수치 — 구현 시 `src/config.js`에)
- C안(2026-12-09): 아래 치수는 **허브(원 그래프)** 에만 적용. 달 무대는 별도 씬·별도 좌표(§2-0, §2-6). "작품이 부채꼴 전체를 쓴다"는 폐기(§4)
- **하늘 섬 (사용자 2026-12-09)**: 밭 바깥 반지름 **160 → 38 m**(밭 중심 MID_R 26.5), 섬 테두리 40. 아래 160 m 관련 줄은 옛 기록
- (옛) **밭 확대 (사용자 2026-12-03, 배치 2)**: 밭 바깥 반지름 **60 → 160 m** (부채꼴 면적 약 7배). 울타리 = 160 m 호. 9월만 그 너머 지평선까지(끝없음 유지). 밭 중심(작품 원점) 반지름 37.5 → **87.5 m**. 카메라 거리·안개·풀·날씨 범위가 같이 바뀜(`design-camera`·`design-sky-season`)
- 마당 반지름 15 m, 밭 바깥 반지름 38 m(하늘 섬 — 배치 2~5는 160, 배치 1은 60), 부채꼴 45°, 경계 = 방사형 흙길(길가 풀) + 바깥 호의 낮은 나무 울타리(배치 1 wt-b, `src/world.js`), 입구에 팻말(wt-c `src/signs.js`)
- (옛, 하늘 섬에서 폐기) 9월 부채꼴만 바깥 울타리 없음 — 바깥 땅에 9월 계절색이 이어짐

### 2-4. 기술 스택
- Three.js **0.187.0**(r187, jsDelivr importmap — `index.html`·`tools/shot/calibration.html` 두 곳), 빌드 도구 없음
- 배포 = **GitHub Pages** (사용자 2026-12-03, 저장소 `woosung03/YearOfFarming`)
- 파일: `index.html` / `style.css` / `main.js` · `src/`(공용 모듈) · `works/m03.js … m12.js` · `models/*.glb` · `tools/Blender/`(생성기) · `tools/shot/`(스크린샷 검증, 배치 0에서 생성)
- C안 추가(v3 §3, 배치 5 계약 커밋에서 확정): `stages/mXX.js`(달 무대) · `stages/_stage.js`(무대 공용: 하늘·조명·그림자·후처리 프리셋, 땅 = `stages/_land.js`) · `stages/_tree.js`(← `works/_tree.js` 이동, 재질·골격·L-System·Space Colonization) · 허브 = 지금 `src/world.js`·`signs.js`·`barn.js`·`sky.js` 재사용(자리 그대로) + 새 허브 코드 `src/hub/`(정지 미리보기 소품)

### 2-5. 작품 모듈 계약 — 배치 0~3 (C안에서 **대체 예정**: 배치 5 무대 계약 → 배치 6에서 달마다 `stages/`로 옮기며 `works/` 은퇴. 원문 = `src/ctx.js` 머리 주석)
```js
// works/mXX.js
export const month = 3;
export function createWork(ctx) {   // async 가능 (main이 await)
  return {
    group,                // THREE.Group — 작품 로컬 좌표. ctx(main)가 밭 중심·방향에 놓는다
    update(dt, t, state), // 'idle'(멀리) | 'focus'(SELECT 정면) | 'field'(FIELD 안)
    onEnter(), onExit(),  // FIELD 착지 완료 / RISE·SWITCH 시작
    onPointer(ev),        // FIELD에서만: { type 'down'|'up'|'move', button 0|2|-1, hit, point(로컬), ndc, ray, native }
    onKey(ev),            // (선택) FIELD에서만. 예약 키 Esc ← → Enter R은 오지 않음
    dispose(),
  };
}
```
- **ctx** = `{ THREE, month, info{month,keyword,text,stage,hint}, sector{index,month,heading,span,innerR,outerR,center,rotationY,contains(x,z)}, config(읽기 전용), loadGLB(path), sky.override(params|null), ui.stamp() / ui.hasStamp() / ui.setHint(text), orbit(enabled), view(opts|null), audio:null }`. scene은 주지 않는다
- **ctx.view** (배치 1 계약, 2026-12-03 사용자 승인 — m04 화분 들여다보기·m09 뒤로 물러나기용): `view({ target:[x,y,z](작품 로컬), distance?, height?, dur? })` → Promise. 그 작품이 FIELD일 때만 동작(아니면 바로 resolve). 이동 중 궤도 카메라 꺼짐·끝나면 이전 상태, 거리 제한은 distance를 담도록 넓혀짐. `view(null)` = 착지 시점 복귀. FIELD 이탈 시 자동 정리(다음 착지는 기본 시점). 기본 시간 `config.camera.field.viewDur`
- 스크린샷 도구용: `?shot`에서 `__yof.ctx(month)`로 그 달 ctx를 얻는다, `__yof.project(month, [x,y,z])` = 작품 로컬 좌표 → 화면 픽셀 (`tools/shot` flow가 4월 화분 클릭에 씀)
- **작품 로컬 좌표**: 원점 = 밭 중심(반지름 37.5 → 배치 2부터 87.5) 지면, **+Z = 마당 쪽(관람자)**, +X = 관람자 오른쪽, +Y = 위. glb 정면(+Z, Blender −Y)이 그대로 관람자를 본다. 쓸 수 있는 영역 = `sector.contains(x, z)`
- **방향 규칙**: heading h = 위에서 볼 때 −Z(12시)에서 시계방향. 밭 i 중심 = i×45°, 3월 = 0
- 작품은 자기 group 밖을 건드리지 않는다. 하늘·카드·도장은 `ctx` 호출로만. `sky.override`는 onExit에서 main이 null로 되돌린다
- 좌드래그는 OrbitControls도 받는다 → 작품이 드래그를 써야 하면 `ctx.orbit(false)`
- 배치 0 자리표시 = `works/_placeholder.js`(받침 + 큐브, 클릭 → 도장)

### 2-6. 무대 모듈 계약 (배치 5에서 확정 — **원문 = `src/stage-ctx.js` 머리 주석**, 아래는 v3 §3 초안 요약)
- 확정에서 늘어난 것: `camera.pose = { position:[x,y,z], target:[x,y,z] }`(무대 좌표) · `camera.orbit = { minDistance, maxDistance, minPolar, maxPolar, azimuth(±rad), enabled }`(빠진 값 = `CONFIG.stage.orbit`) · 선택 `onEnter/onExit`·`render(renderer, camera)`·`resize(w,h)` · 선택 `export const assets = [glb…]`(이웃 달 미리 받기) · ctx에 `month`·`info`·`camera`(읽기)·`orbit(enabled)`·`view(opts)`(무대 좌표)·`sky.palette{top,mid,horizon,stars,sunElev,sunIntensity}`·`perf.time(label)/cpu(label,ms)` · `ctx.audio = null`
- 무대 좌표: 원점 = 가꾸는 밭 가운데 지면(y ≈ 0), +Z = 관람자 쪽. `buildStage` → `{ scene, land, lights, post, tracker }`, `land = { heightAt(x,z), fieldMask, contains, fieldR, state }` (쐐기 `createWedge` 폐기 2026-12-09) · 땅 손질 고리 `createLand` opts `height(x,z,h)`·`tint(x,z,color,h)`·`clear[{x,z,r}]` · 땅을 만들기 전 밭 경계 = `_land.js createFieldMask(ctx)`(11월) · **이전 달 → 이 달 (사용자 2026-12-10 ★, 피드백 2라운드)** = `buildStage` opts `intro: { from?, dur?, delay?, tintFrom? }` → `st.intro`(k 0 → 1, 무대가 onEnter `start()`·update `update(dt)`, load 결과에 `intro` 넣으면 `__yof.introK`·shot이 변화 뒤 촬영 + `_from` 샷) — 땅색(`land.setFrom`)·하늘 돔·안개는 공용이 섞고(opt-in: `crowns: true` 먼 나무 수관 색 · `lights: true` 빛 세기·색·해 위치, 무대가 빛을 바꾸면 `intro.relight()`) 무대 오브젝트 변화는 그 달이 `intro.k`로, 수치 `CONFIG.stage.intro` · 달 무대 수치 = `src/config/stages/mXX.js` → `ctx.config.stages[month]` (달마다 파일 하나 — 병렬 wt 충돌 없음)
- 배치 5 = 8달 모두 `stages/mXX.js` 한 줄 파일 → `stages/_placeholder.js`(그 달 땅만 — 빛나는 큐브는 사용자 2026-12-09 "네모 박스 지우자"로 삭제, 밭 클릭 = 도장). 배치 6에서 wt마다 자기 달 파일만 교체 → 충돌 없음
```js
// stages/mXX.js
export const month = 3;
export async function load(ctx) {      // DROP 시작에 호출, 끝나면 resolve
  // ctx: { THREE, renderer, sky, ui, config, loadGLB, audio?, perf }
  return {
    scene,                // 무대 전용 THREE.Scene (허브 scene과 분리)
    camera: { pose, orbit },   // 대표 구도 + 회전 제한
    update(dt, t),        // 무대에 있을 때만 호출
    onPointer(ev), onKey?(ev),
    dispose(),            // 지오메트리·재질·텍스처·렌더 타깃 전부 해제
  };
}
```
- 1학기(3~6) = 한 그루 이야기 유지: 같은 시드·같은 나무가 무대마다 자람 (`stages/_tree.js`)

### 2-7. 성능 예산 (v3 §5 — 사용자 PC: Windows, RX 6600 XT, 1080p 기준)
| 항목 | 허브 | 무대 |
|---|---|---|
| 목표 | 60 fps, 최악 프레임 < 33 ms | 60 fps, 최악 프레임 < 33 ms |
| draw call | ≤ 120 | ≤ 150 |
| 삼각형 | ≤ 300k | ≤ 600k |
| 입자 | 날씨 1개 시스템(GPU) | ≤ 20k, GPU 셰이더 이동 |
| CPU 시뮬 | 0 | ≤ 2 ms/프레임 (넘으면 프레임 분할 또는 GPU) |
| 그림자 | 1장 1024 | 1장 2048, 무대 크기에 맞춤 |
| 픽셀 비율 | min(devicePixelRatio, 1.5) | 같음 |
- `ctx.perf`: `?perf`면 화면 구석에 fps·draw call·삼각형·메모리(geometries·textures 수). 무대 진입·이탈을 반복해도 geometries·textures 수가 늘지 않아야 함(누수 검사)
- `tools/shot` 성능 모드: 무대마다 5초 fps·`renderer.info` 기록 → 보고에 표로. 배치 6 각 wt 보고에 무대 성능 표 필수
- 배치 8 §2 끊김 찾기: 표의 `새 셰이더` = 창 동안 새로 생긴 프로그램 수, 아래 `spike` 줄 = 25 ms 넘은 프레임마다 `progs`(그 프레임 셰이더 컴파일)·`geo/tex`(첫 업로드)·`render`(그리기 ms)·`cpu`(무대 라벨). progs가 늘면 예열 빠진 재질, 0이면 CPU·GC·GPU 부하
- 예열 (`stage-host.js` `warm`): 덮개 동안 ① `compileAsync(무대 장면)` ② 무대 `warm?(renderer)` — 장면 밖 재질(12월 RD 패스) ③ `warmDraw` — 숨은 물체를 잠깐 보이게·컬링 끔 → 1×1 타깃에 한 번 그림(그림자 깊이 변형·지오메트리·모프 텍스처 업로드). 빛은 그때 보이는 것만 켬(빛 수가 바뀌면 모든 재질 재컴파일). **빛을 visible로 켜고 끄지 말 것** — 세기 0으로

## 3. UNRESOLVED
- 제목 확정(가제 「한해 농사」 — `index.html` `<title>`·입구에 이미 씀), 마감일, 사운드 여부 → `project-state`
- 무대 계약 세부(카메라 pose 형식·ctx 항목) → 배치 5 계약 커밋에서 확정

### 배치 5 결정 (사용자 2026-12-09, Scope Lock ★ 승인)
- `src/hub/` = **새 허브 코드만**(정지 미리보기 등). 기존 `world.js`·`barn.js`·`sky.js`·`signs.js`는 `src/`에 그대로
- `works/` = main에서 로드만 끊고 파일은 배치 6 재사용 원천으로 남김. `works/_tree.js`만 배치 5에서 `stages/_tree.js`로 이동
- 후처리 = **넣음**(블룸 — 빛나는 것만 + 비네트, 무대 안에서만, 예산 안). 배치 5는 `_stage.js`에 프리셋 자리
- 카드 텍스트 8달분(v3 §6 초안)은 배치 5에서 `months.js`에 다 넣음 → 배치 6 wt는 `months.js`를 안 건드림

## 4. 충돌 주의
- C안(2026-12-09)으로 폐기: "작품은 부채꼴 전체(`sector.contains`)를 쓴다"(배치 2) · 8개 밭 작품이 항상 동시에 씬에 있음 · 달마다 주 + 보조 알고리즘 2개 · focus 미리보기(SELECT에서 알고리즘이 돎) → 허브는 정지 미리보기
- 배치 4(세계수, wt 하나) 취소(2026-12-09) → 6월 무대에 흡수. 브랜치 `feature/m06-tree-4x`(cd5c240)는 main 미병합
- v1 "밭길 따라 걷기" 구조 폐기(2026-12-03) · 트랙터 직접 운전 보류
- 「여명까지」 가제 폐기 → 「한해 농사」

## 5. 코드 위치
- `index.html`·`style.css`·`main.js`(렌더러·루프·입력 배선·작품 로드)
- `src/config.js`(수치 전부) · `src/months.js`(키워드·서술 원문·카드 알고리즘 줄 `algo`) · `src/algo/`(배치 2 공용 순수 함수: `noise.js` simplex·fBm·curl·`mulberry32`, `poisson.js` `PoissonSampler`(Bridson, `contains` 판정·`addNear`)) · `works/_tree.js`(배치 3 계약: 1학기 공용 씨앗·나무껍질·잎·가지 인스턴싱, 수치 `config.tree`) · `src/layout.js`(heading·부채꼴·작품 로컬 좌표) · `src/ctx.js`(계약) · `src/loader.js`(glb 캐시)
- `src/world.js`·`src/sky.js`·`src/barn.js`·`src/ui.js`·`src/camera.js` — 각 design-* §5
- `works/mXX.js` + `works/_placeholder.js` — 배치 5부터 **main이 로드하지 않음**(배치 6 재사용 원천, `_tree.js` import 경로만 `../stages/_tree.js`로) · 검증 `tools/shot/`
- C안 (배치 5): `src/stage-ctx.js`(계약 원문·`createStageCtx`·`skyPalette`) · `src/stage-host.js`(load·show·hide(dispose)·이웃 glb 프리페치·포인터 레이캐스트 — `ev.hit`·`ev.point`를 읽을 때만 계산·render) · `src/perf.js`(`?perf` 오버레이·`__yof.perf.reset/read`) · `src/hub/island.js`(하늘 섬: 돌 테두리·돌기둥 InstancedMesh·바위 밑동·떠 있는 바위·구름 바다 셰이더, 수치 `CONFIG.island`) · `src/hub/doors.js`(문 8개: 문틀 재질별 합침·문짝 InstancedMesh·문빛/후광 정점색 메시 1개씩 — 허브 draw +10, 덮개 색은 배치 7 d4부터 그 달 무대 지평선색 — design-camera) · `models/door.glb`(`tools/Blender/generators/door.py`, 106 tris, `door_frame`·`door_leaf`(경첩 원점)·`door_glow`) · `stages/_land.js`(`createLand` — 그 달 땅, 2026-12-09 쐐기 대체) · `stages/_stage.js`(`createTracker`·`skyColors`(파스텔)·`createMood`(빛 입자·먼 바위)·`createSkyDome`·`applyFog`·`createLights`·`createPost`(블룸 + 곱셈 비네트)·`buildStage`) · `stages/_placeholder.js` · `stages/m03~m12.js` · `stages/_tree.js` · 수치 `CONFIG.render`·`stageMove`·`door`·`island`·`stage`·`placeholder`·`perf`
- 텍스트 = `src/months.js`(`desc`·`hint`=관람·`algo`·`algoNote`, `ENTRY` 부제·안내)

## 6. 알려진 함정
- GitHub Pages는 Jekyll이 `_`로 시작하는 파일을 뺀다 → 루트 `.nojekyll` 유지 (지우면 `works/_placeholder.js` 404로 작품 전부 로드 실패)
- `?shot` URL = 스크린샷 전용(입구 생략 + `window.__yof`). `?shot&flow` = 입구부터 실제 입력. `?perf` = 성능 오버레이 (같이 써도 됨)
- `__yof.goto('FIELD', m)`은 무대 load가 끝나야 `state === 'FIELD'` → `__yof.stageMonth === m`까지 기다릴 것
- `renderer.info.memory`는 처음 그려질 때 올라감 → 누수 검사는 같은 달로 한 번 예열한 뒤 기준을 잼 (`shot.py --perf`). 무대 그림자 맵은 `light.shadow.dispose()` 해야 빠짐 (`createTracker`가 함)
- `stages/_stage.js` 하늘 돔도 후처리 OutputPass에서 톤 매핑을 받음 → 덮개(CSS 지평선색)와 무대 하늘 색이 아주 조금 다름 (사용자 눈 확인)

- 블룸 문턱(공용 `stage.post.bloom.threshold` 0.9)은 HDR 장면 밝기(선형 luminance)로 자름. 하늘 돔·안개색이 문턱을 넘으면 화면 전체가 흰 막으로 번짐(배치 8 6월: 지평선 0.89 + 열기 흰빛 → 0.92). 밝은 하늘 달은 하늘·안개 밝기를 문턱 아래로 두거나 달 config `bloomThreshold`(6월 1.02)로 올림. 진단 = `?off=heatpass,warm,stepped,lod,warmdraw` + `shot.py --poster --months N --ab …`

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-works` | 달별 무대 (주인공·알고리즘) |
| `design-camera` | 관람 동선·무대 진입/이탈 |
| `project-state` | 열린 질문·다음 배치 |

<!-- provenance: 기획서_v3_C안.md (YearOfFarming-wt) · reference/기획서_v2.md · 손글씨 제출본 2022218001 / synced_date: 2026-12-10 (배치 6 1단계: 무대 구도 기준 실제 값 — 3월) -->
