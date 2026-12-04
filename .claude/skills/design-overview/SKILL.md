---
name: design-overview
description: >-
  한해 농사 쇼룸 개요 SoT — 콘셉트, 감정 키워드 8개, 원 그래프 배치, 범위, 파일 구조, 기술 스택, 작품 모듈 계약. Triggers: 개요, 콘셉트, 배치, 범위, 파일 구조, 계약, /design-overview. NOT: design-works, design-camera.
---

# Design: 개요

## 0. 언제
- 쓴다: 전체 콘셉트·공간 배치·범위·폴더 구조·작품 모듈 계약을 정하거나 확인할 때
- 안 쓴다: 개별 작품(→ `design-works`), 카메라(→ `design-camera`), 하늘(→ `design-sky-season`)

## 1. SoT 고지
- 원본: `reference/기획서_v2.md`(2026-12-03, 동결), `reference/레퍼런스_정리.md`
- 수업: Visual Poetry with Algorithm 기말 대체 과제. 1단계 손글씨(월별 키워드·묘사) 제출 완료(2026-11-30). 이 프로젝트 = 2단계 AI 아트워크
- 수업 자료: Three.js 쇼룸 가이드 PDF(Ch.1 소개·환경, Ch.2 Blender glb 내보내기, Ch.3 쇼룸 완성) — 지시 체크리스트는 CLAUDE.md §4

## 2. CONFIRMED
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

### 2-3. 공간 치수 (초안 수치 — 구현 시 `src/config.js`에)
- **밭 확대 (사용자 2026-12-03, 배치 2)**: 밭 바깥 반지름 **60 → 160 m** (부채꼴 면적 약 7배). 울타리 = 160 m 호. 9월만 그 너머 지평선까지(끝없음 유지). 밭 중심(작품 원점) 반지름 37.5 → **87.5 m**. 카메라 거리·안개·풀·날씨 범위가 같이 바뀜(`design-camera`·`design-sky-season`)
- **작품은 부채꼴 전체를 쓴다 (사용자 2026-12-03)**: 가운데 소품 하나가 아니라 각 달의 알고리즘이 `sector.contains(x,z)` 영역 전체에 펼쳐짐 (`design-works` §2)
- 마당 반지름 15 m, 밭 바깥 반지름 160 m(배치 2 계약 7fc138b — 배치 1은 60), 부채꼴 45°, 경계 = 방사형 흙길(길가 풀) + 바깥 호의 낮은 나무 울타리(배치 1 wt-b, `src/world.js`), 입구에 팻말(wt-c `src/signs.js`)
- 9월 부채꼴만 바깥 울타리 없음 — 바깥 땅에 9월 계절색이 이어짐(지평선 고랑은 m09 작품)

### 2-4. 기술 스택
- Three.js **0.187.0**(r187, jsDelivr importmap — `index.html`·`tools/shot/calibration.html` 두 곳), 빌드 도구 없음
- 배포 = **GitHub Pages** (사용자 2026-12-03, 저장소 `woosung03/YearOfFarming`)
- 파일: `index.html` / `style.css` / `main.js` · `src/`(공용 모듈) · `works/m03.js … m12.js` · `models/*.glb` · `tools/Blender/`(생성기) · `tools/shot/`(스크린샷 검증, 배치 0에서 생성)

### 2-5. 작품 모듈 계약 (배치 0 계약 커밋에서 확정, 2026-12-03 — 원문 = `src/ctx.js` 머리 주석)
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

## 3. UNRESOLVED
- 제목 확정(가제 「한해 농사」 — `index.html` `<title>`·입구에 이미 씀), 마감일, 사운드 여부 → `project-state`

## 4. 충돌 주의
- v1 "밭길 따라 걷기" 구조 폐기(2026-12-03) · 트랙터 직접 운전 보류
- 「여명까지」 가제 폐기 → 「한해 농사」

## 5. 코드 위치
- `index.html`·`style.css`·`main.js`(렌더러·루프·입력 배선·작품 로드)
- `src/config.js`(수치 전부) · `src/months.js`(키워드·서술 원문·카드 알고리즘 줄 `algo`) · `src/algo/`(배치 2 공용 순수 함수: `noise.js` simplex·fBm·curl·`mulberry32`, `poisson.js` `PoissonSampler`(Bridson, `contains` 판정·`addNear`)) · `works/_tree.js`(배치 3 계약: 1학기 공용 씨앗·나무껍질·잎·가지 인스턴싱, 수치 `config.tree`) · `src/layout.js`(heading·부채꼴·작품 로컬 좌표) · `src/ctx.js`(계약) · `src/loader.js`(glb 캐시)
- `src/world.js`·`src/sky.js`·`src/barn.js`·`src/ui.js`·`src/camera.js` — 각 design-* §5
- `works/mXX.js` + `works/_placeholder.js` · 검증 `tools/shot/`

## 6. 알려진 함정
- GitHub Pages는 Jekyll이 `_`로 시작하는 파일을 뺀다 → 루트 `.nojekyll` 유지 (지우면 `works/_placeholder.js` 404로 작품 전부 로드 실패)
- `?shot` URL = 스크린샷 전용(입구 생략 + `window.__yof`). `?shot&flow` = 입구부터 실제 입력

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-works` | 밭별 작품 |
| `design-camera` | 관람 동선 |
| `project-state` | 열린 질문·다음 배치 |

<!-- provenance: reference/기획서_v2.md · 손글씨 제출본 2022218001 / synced_date: 2026-12-03 (배치 2 기획: 밭 160 m) -->
