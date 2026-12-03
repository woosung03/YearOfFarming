---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 결과, 브라우저 확인 대기, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-04)
- **배치 2 완료·main 병합·push (merge fa93778)**. 배포 https://woosung03.github.io/YearOfFarming/ · 검사 `python tools/shot/shot.py --base <주소>` (+ `--flow`)
- 대기: **사용자 GitHub Pages 브라우저 확인** → 피드백은 `browser-feedback-round`
  - 확인 항목: ① 카메라 DROP·RISE·SWITCH 멀미 없는지(RISE 2.0 s 속도) ② 실제 GPU fps(가장 큰 위험) ③ 9월 대지 끝(통합 수정 829e7df)이 끝없어 보이는지 ④ 3월 FIELD 옅은 사각 띠(공용 안개 판)·비 농도 ⑤ 12월 SELECT 금빛 안개가 짙어 밭이 잘 안 보임 ⑥ 11월 서리 자람·6월 헛간 연기 ⑦ 달별 손맛(3 가지 자람·4 웅덩이 합쳐짐·5 무너짐·6 누르기/짧은 밤·9 바람 결·10 Boids ≈25 s·11 쟁기/되감기·12 소원 → 씨앗)
  - 사용자 선택 대기(지금 ★안 적용): 안개 ①×2 / **②×2.5★** / ③×3.25 · 그림자 **①따라감★** / ②원점 고정 · 5월 무너짐 **①startLoad 1.8★** / ②미루기=알 여러 개 / ③+1 그대로(대칭, 수백 클릭)
  - Claude 판단 확인 대기: INTRO 시작 높이 560 · SELECT 시선 r57 · FIELD 높이 62 · 3월 L-System 마디 고정·공리 5갈래 · 9월 대지 정적 fBm · 12월 작은 밭 r26~68·씨앗은 밭 바깥 · 6월 첫 누름 `ctx.view` 유지 여부
- 배치 기록: `C:\Game\YearOfFarming-wt\_archive_2026-12-03\`(배치 1) · `_archive_2026-12-04\`(배치 2 PLAN·브리프·보고란·wt-c/wt-f 인터랙션 스크린샷)

## 2. 배치 결과
- 배치 0 (merge 1f7556b): 계약·자리표시 흐름·Blender glb 파이프라인·`tools/shot`·Pages
- 배치 1 계약 (d1d5994): `ctx.view` (FIELD 안 시점 이동)
- 배치 1 (a1d0af0): wt-a 카메라 연출(`tools/shot/camtrace.py`) · wt-b 파노라마 하늘 A안·날씨(`src/weather.js`)·풀·울타리·그림자 · wt-c 헛간 glb·월별 상태·밭 팻말(`src/signs.js`)·UI(Pretendard) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12 · 통합: flow 4월 화분 클릭(`__yof.project`), Clock→Timer, PCFSoft→PCF
- 결정(사용자 2026-12-03): 12월 = 작은 새 헛간 · 손글씨 판독은 지금 문장 · 하늘 A안 · INTRO 끝 시선각 29°
- 배치 2 계약 (7fc138b): 밭 160 m(`MID_R` 87.5) · 카드 `algo` 줄 · `src/algo/` noise·poisson
- 배치 2 (fa93778): wt-a 부드러운 곡선 전환·160 m 포즈·far 2400·shot.py 대기열 128 · wt-b 안개 ×2.5·그림자 따라감·하늘 돔 카메라 따라감·Poisson 풀·DLA 서리(`src/frost.js`)·Curl 연기 · wt-c 3 L-System+Curl / 4 Metaballs·Marching Squares+Random Walk · wt-d 5 Sandpile+CA / 6 해바라기 Phyllotaxis+Particle(톱니 폐기) · wt-e 9 fBm+Flow Field+Poisson / 10 Boids+Easing · wt-f 11 WFC+Voronoi / 12 Space Colonization+Shape Morphing · 통합 829e7df: 9월 대지 끝 평지로 잦아듦
- 결정(사용자 2026-12-04): 공용 노이즈·Poisson = `src/algo/` · `_lib_d/_lib_e` 배치 2 동결 · 작품 wt 4 × 2달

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

<!-- synced_date: 2026-12-04 (배치 2 병합) -->
