---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 결과, 브라우저 확인 대기, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-03)
- 배치 1 완료·main 병합·push (merge a1d0af0), Pages 배포 확인(배포본 shot 전체·flow 콘솔 에러 0). 배포 https://woosung03.github.io/YearOfFarming/ · 검사 `python tools/shot/shot.py --base <주소>` (+ `--flow`)
- **사용자 브라우저 확인 결과 (2026-12-03)** → 배치 2 기획 확정, 스킬에 반영됨(코드 미반영):
  1. 월별 콘텐츠 퀄업 = 수업 사이트 「Coding Art with Algorithms」 알고리즘을 달마다 주 1 + 보조 1 (`design-works` §2, `algorithms.md`)
  2. 각 연출이 **밭 전체**를 씀 + 밭 확대 60 → 160 m, 9월만 그 너머 끝없음 (`design-overview` §2-3)
  3. 6월 톱니 기계 폐기 → **해바라기 두 송이 + Phyllotaxis** (`m06.md`)
  4. GTA5식 끊김 하강 = 멀미 → **부드러운 곡선 전환** (DROP·RISE·SWITCH, `design-camera` §2)
  5. 작품 카드에 "알고리즘 · <주> + <보조>" 한 줄 (`design-ui`)
- **배치 2 진행 중 (2026-12-04)**: 분리안 승인(추천안 전부) → 스킬 커밋 4e5a627 · 계약 커밋 7fc138b(밭 160 m·카메라 임시 포즈·카드 `algo` 줄·`src/algo/` noise·poisson) → 워크트리 6개 분기
  - wt-a 카메라 부드러운 전환 · wt-b 월드·하늘 160 m(+Poisson 풀·DLA 서리·Curl 연기) · wt-c 작품 3·4 · wt-d 작품 5·6(6월 해바라기) · wt-e 작품 9·10 · wt-f 작품 11·12(xhigh)
  - 결정: 공용 노이즈·Poisson = `src/algo/`(계약) · `works/_lib_d.js`·`_lib_e.js` 배치 2 동안 동결(새 헬퍼는 각 작품 파일 안) · 작품 wt 4개 × 2달
  - 조율표 `C:\Game\YearOfFarming-wt\PLAN.md` · **P2 통합 완료 2026-12-04** `integration/wt-batch-2026-12-04` (통합 수정: 9월 대지 끝 평지로 잦아듦) → 대기: 사용자 브라우저 확인·선택 항목 → "머지해줘"(P3)
  - 계약 시점에 본 것: SELECT 안개 뿌옇고 하늘 돔 위쪽이 검게 잘림(wt-a·wt-b 브리프에 넣음), 작품은 아직 밭 가운데 소품 크기
- 배치 기록: `C:\Game\YearOfFarming-wt\_archive_2026-12-03\` (배치 1 PLAN·브리프·보고란)

## 2. 배치 결과
- 배치 0 (merge 1f7556b): 계약·자리표시 흐름·Blender glb 파이프라인·`tools/shot`·Pages
- 배치 1 계약 (d1d5994): `ctx.view` (FIELD 안 시점 이동)
- 배치 1 (a1d0af0): wt-a 카메라 연출(`tools/shot/camtrace.py`) · wt-b 파노라마 하늘 A안·날씨(`src/weather.js`)·풀·울타리·그림자 · wt-c 헛간 glb·월별 상태·밭 팻말(`src/signs.js`)·UI(Pretendard) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12 · 통합: flow 4월 화분 클릭(`__yof.project`), Clock→Timer, PCFSoft→PCF
- 결정(사용자 2026-12-03): 12월 = 작은 새 헛간 · 손글씨 판독은 지금 문장 · 하늘 A안 · INTRO 끝 시선각 29°

## 3. 배치 2 분리안 (승인 2026-12-04 — 상세 = PLAN.md)
- **계약 커밋 먼저(main)**: `config.layout.outerR` 160 + `layout.js` 밭 중심 87.5 · `months.js`에 월별 알고리즘 이름(카드 줄) · `ui.js` 카드 알고리즘 줄 — 모든 wt가 새 밭 크기 위에서 작업
- wt-a 카메라 부드러운 전환 + 160 m에 맞춘 INTRO·SELECT·FIELD 포즈, GTA 코드(dash·탈색·바운스) 제거 — 선행이라 high
- wt-b 월드·하늘 160 m 재조정(안개·풀·날씨·그림자·울타리) + Poisson 풀 + DLA 서리 + 헛간 Curl Noise 연기
- 작품 4개 wt × 2개월: 3·4 / 5·6(6월 재작성) / 9·10 / 11·12 — 각 달 `m0X.md` §배치 2 퀄업
- 배치 1 브라우저 확인 항목(아래 이력)은 새 구조에서 다시 봄

### 이력: 배치 1 브라우저 확인 항목 (2026-12-03)
1. 9월 금빛 쐐기 → 밭 160 m 확대 뒤 다시 봄 · 2. 카메라 리듬 → 부드러운 전환으로 교체 · 3. 하늘·날씨·가을 역광 · 4. 헛간 보간·팻말 크기 · 5. 작품별 손맛 · 6. 실제 GPU fps

## 4. 열린 질문
1. 마감일 · 리포트 제출 여부
2. 사운드 넣을지 (훅 = main.js `hooks.onSfx`)
3. 제목 「한해 농사」 확정 여부, 입구 부제(지금 빈 칸)
4. 12월 씨앗을 3월 씨앗 모양과 맞출지 (지금 m12 = 물방울형)
5. 생성기 지역 색 상수 → `palette.py` 이관 여부 · 쓰지 않는 `CONFIG.barn` 삭제
6. 도장 localStorage 저장 여부 (지금 메모리만)
- 배치 3 후보: 엔딩(Harmonograph), 사운드, 위 정리, 리포트
- ~~12월 새 헛간 vs 온실~~ → 새 헛간 · ~~손글씨 판독~~ → 지금 문장 · ~~하늘 수치~~ → A안 (사용자 2026-12-03) · ~~m06 톱니 자료~~ → 6월 해바라기 재기획으로 불필요

## 5. 환경
- Blender 4.5.12 LTS (Farmdefense 파이프라인과 같은 버전, 업그레이드 안 함 — 사용자 2026-12-03)
- Three.js 0.187.0 (jsDelivr)
- 사용자 PC: Windows, VS Code + Claude Code, worktree 병렬, Python 3.12 + playwright

<!-- synced_date: 2026-12-04 (배치 2 통합) -->
