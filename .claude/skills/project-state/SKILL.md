---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 결과, 브라우저 확인 대기, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-04) — 새 터미널 인계
- 배치 2 완료·main 병합·push (merge fa93778, 기록 52be4d3), Pages 배포본 shot·flow 콘솔 에러 0. 배포 https://woosung03.github.io/YearOfFarming/ · 검사 `python tools/shot/shot.py --base <주소>` (+ `--flow`)
- 사용자가 배치 2를 GitHub Pages에서 보고 피드백 → **배치 3 재기획 추천안 전부 승인** (원문·확정안 = 각 `design-works/mXX.md` §배치 3 재기획, 요약 = `design-works` §2 배치 3 표, `algorithms.md` 배치 3 변경)
  - 1학기(3·4·5·6) = **한 그루 이야기**: 3 씨앗 심기 → `ctx.view` 단면(지상·지하) 시점 → 뿌리 L-System 자동 성장 / 4 3월 씨앗이 자란 방치된 어린 나무(죽은 잎·벌레 구멍 Random Walk·메마른 땅), 랜턴 2개 호버 / 5 Differential Growth 덩굴이 나무를 감음 + CA 가뭄, 급한(붉은 꽃) 덩굴만 끊김 / 6 Space Colonization 두 큰 가지 폭발 성장 + Particle, 과열 → 짧은 밤
  - 9 씨앗 → TSP Art 한붓 고랑 · 11 쟁기 따라가는 카메라·흙 뒤집힘 파도·쟁기 크게·느리게 · 12 Reaction-Diffusion 눈 녹음 + Shape Morphing 3월 씨앗(소원 입력칸 폐기) · 10 유지
- 배치 3 기획 스킬 변경 10개 파일 커밋됨 (사용자 허락 2026-12-04)
- **배치 3 P1 완료 (2026-12-04)**: 계약 d2aa46d (`works/_tree.js`·`config.tree`·카드 algo·안내·4월 stage) · 워크트리 `wt-a`~`wt-d` 분기 d2aa46d · 조율표 `C:\Game\YearOfFarming-wt\PLAN.md` · **다음 = 사용자가 4개 터미널 실행 → "다 돌았다" → P2 통합** (`integration/wt-batch-2026-12-04b`, 순서 a → b → c → d)
- 배치 2 사용자 선택 미응답(지금 ★ 적용 중, 그대로 두면 됨): 안개 ×2.5 · 그림자 따라감. Claude 판단 수치(INTRO 560·SELECT 시선 r57·FIELD 높이 62)도 이의 없음
- 배치 기록: `C:\Game\YearOfFarming-wt\_archive_2026-12-03\`(배치 1) · `_archive_2026-12-04\`(배치 2)

## 2. 배치 결과
- 배치 0 (merge 1f7556b): 계약·자리표시 흐름·Blender glb 파이프라인·`tools/shot`·Pages
- 배치 1 계약 (d1d5994): `ctx.view` (FIELD 안 시점 이동)
- 배치 1 (a1d0af0): wt-a 카메라 연출(`tools/shot/camtrace.py`) · wt-b 파노라마 하늘 A안·날씨(`src/weather.js`)·풀·울타리·그림자 · wt-c 헛간 glb·월별 상태·밭 팻말(`src/signs.js`)·UI(Pretendard) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12 · 통합: flow 4월 화분 클릭(`__yof.project`), Clock→Timer, PCFSoft→PCF
- 결정(사용자 2026-12-03): 12월 = 작은 새 헛간 · 손글씨 판독은 지금 문장 · 하늘 A안 · INTRO 끝 시선각 29°
- 배치 2 계약 (7fc138b): 밭 160 m(`MID_R` 87.5) · 카드 `algo` 줄 · `src/algo/` noise·poisson
- 배치 3 계약 (d2aa46d): 1학기 공용 나무 키트 `works/_tree.js`·`config.tree` · 카드 algo 3·4·5·6·9·12 · 안내 3·5·6·9 · 4월 stage
- 배치 2 (fa93778): wt-a 부드러운 곡선 전환·160 m 포즈·far 2400·shot.py 대기열 128 · wt-b 안개 ×2.5·그림자 따라감·하늘 돔 카메라 따라감·Poisson 풀·DLA 서리(`src/frost.js`)·Curl 연기 · wt-c 3 L-System+Curl / 4 Metaballs·Marching Squares+Random Walk · wt-d 5 Sandpile+CA / 6 해바라기 Phyllotaxis+Particle(톱니 폐기) · wt-e 9 fBm+Flow Field+Poisson / 10 Boids+Easing · wt-f 11 WFC+Voronoi / 12 Space Colonization+Shape Morphing · 통합 829e7df: 9월 대지 끝 평지로 잦아듦
- 결정(사용자 2026-12-04): 공용 노이즈·Poisson = `src/algo/` · `_lib_d/_lib_e` 배치 2 동결 · 작품 wt 4 × 2달

## 3. 배치 3 분리안 (승인 2026-12-04, 진행 중 — 상세 = `PLAN.md`)
- **계약 커밋(main, Claude)**:
  - `months.js`: 카드 `algo` 3·4·5·6·9·12월 (`algorithms.md` 배치 3 변경 표) · 안내 3 "밭을 클릭해 씨앗을 심어 보세요." / 5 "붉은 꽃이 핀 덩굴을 끊어 보세요." / 6 "나무를 누르고 있어 보세요." / 9 "클릭할 때마다 고랑을 이어 냅니다." · 4월 stage(미정 1)
  - 새 `works/_tree.js` (1학기 공용 나무 키트): 씨앗 로드(`m03_seed`) · 나무껍질·잎 재질(싱싱/마름/죽음) · 가지 선분 → 원통 InstancedMesh · 잎 InstancedMesh. 색 = config 새 `tree` 절. 소유 wt-a(추가만, 시그니처 불변), wt-b·d는 import만
- wt-a 작품 3·4 + `_tree.js` + `shot.py --flow` 4월 단계(화분 클릭 → 랜턴 2개 호버 도장) — Opus / high · `feature/b3-works-34`
- wt-b 작품 5·6 (둘 다 새로 작성, `m06_sunflower` 삭제) — Opus / high · `feature/b3-works-56`
- wt-c 작품 9 TSP 고랑 + 11 갈아엎기 보이게 — Opus / medium · 막히면 ↑ · `feature/b3-works-911`
- wt-d 작품 12 Reaction-Diffusion(CPU 격자 128² + DataTexture — ctx에 renderer 없음) + Shape Morphing, `.w12-wish` 제거 — Opus / medium · 막히면 ↑ · `feature/b3-works-12`
- 충돌주의: `_tree.js`(a 소유) · `config.js` 자기 절만(a: w03·w04·tree, b: w05·w06, c: w09·w11, d: w12) · `_lib_e.js` c·d import만 · `shot.py` a만 · 카메라·월드·하늘·10월·`src/*` 안 건드림
- 병합 순서 a → b → c → d · xhigh 없음
- **결정 (사용자 2026-12-04)**: 1. 4월 카드 stage = "돌보지 못한 어린 나무" · 2. wt 4개 · 3. 스킬 10개 파일 + 계약 커밋 main 커밋 허락

## 4. 열린 질문
1. 마감일 · 리포트 제출 여부
2. 사운드 넣을지 (훅 = main.js `hooks.onSfx`)
3. 제목 「한해 농사」 확정 여부, 입구 부제(지금 빈 칸)
4. ~~12월 씨앗을 3월 씨앗 모양과 맞출지~~ → 맞춤 (12월 재기획: 마지막에 3월 씨앗으로 모여 심김, 사용자 2026-12-04)
5. 생성기 지역 색 상수 → `palette.py` 이관 여부 · 쓰지 않는 `CONFIG.barn` 삭제
6. 도장 localStorage 저장 여부 (지금 메모리만)
- 배치 3 후보: 엔딩(Harmonograph), 사운드, 위 정리, 리포트
- ~~12월 새 헛간 vs 온실~~ → 새 헛간 · ~~손글씨 판독~~ → 지금 문장 · ~~하늘 수치~~ → A안 (사용자 2026-12-03) · ~~m06 톱니 자료~~ → 6월 해바라기 재기획으로 불필요

## 5. 환경
- Blender 4.5.12 LTS (Farmdefense 파이프라인과 같은 버전, 업그레이드 안 함 — 사용자 2026-12-03)
- Three.js 0.187.0 (jsDelivr)
- 사용자 PC: Windows, VS Code + Claude Code, worktree 병렬, Python 3.12 + playwright

<!-- synced_date: 2026-12-04 (배치 3 기획·인계) -->
