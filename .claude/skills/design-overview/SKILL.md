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
- 마당 반지름 15 m, 밭 바깥 반지름 60 m, 부채꼴 45°, 경계 = 방사형 흙길 + 낮은 나무 울타리, 입구에 팻말
- 9월 부채꼴만 바깥 경계 없음(지평선까지)

### 2-4. 기술 스택
- Three.js(CDN importmap, 버전 고정 — 수업 자료 기준 r187), 빌드 도구 없음, GitHub Pages 배포 예정
- 파일: `index.html` / `style.css` / `main.js` · `src/`(공용 모듈) · `works/m03.js … m12.js` · `models/*.glb` · `tools/Blender/`(생성기) · `tools/shot/`(스크린샷 검증, 배치 0에서 생성)

### 2-5. 작품 모듈 계약 (배치 0 계약 커밋에서 확정 — 아래는 초안)
```js
// works/mXX.js
export const month = 3;
export function createWork(ctx) {
  // ctx: { THREE, scene, sector: { angle, innerR, outerR, center: Vector3 }, loadGLB(path),
  //        config, sky, barn, ui: { card, stamp(month) }, audio? }
  return {
    group,               // THREE.Group — sector 로컬 좌표, ctx가 배치
    update(dt, t, state),// state: 'idle' | 'focus' | 'field'
    onEnter(), onExit(), // FIELD 진입·이탈
    onPointer(ev),       // FIELD에서만 호출 (down/up/move, 좌·우 버튼, 레이캐스트 결과)
    onKey?(ev),
    dispose(),
  };
}
```
- 작품은 자기 group 밖을 건드리지 않는다. 하늘·헛간·카드는 `ctx` 호출로만

## 3. UNRESOLVED
- 제목 확정(가제 「한해 농사」), 마감일, 사운드 여부, 배포처 → `project-state`

## 4. 충돌 주의
- v1 "밭길 따라 걷기" 구조 폐기(2026-12-03) · 트랙터 직접 운전 보류
- 「여명까지」 가제 폐기 → 「한해 농사」

## 5. 코드 위치
- 아직 없음 (배치 0 계약 커밋 전)

## 6. 알려진 함정
- 없음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-works` | 밭별 작품 |
| `design-camera` | 관람 동선 |
| `project-state` | 열린 질문·다음 배치 |

<!-- provenance: reference/기획서_v2.md · 손글씨 제출본 2022218001 / synced_date: 2026-12-03 -->
