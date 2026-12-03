---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 0 결과, 배치 1 분리안 초안, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-03)
- **배치 0 완료·main 병합·push** (2026-12-03, merge 1f7556b). origin = https://github.com/woosung03/YearOfFarming. `_setup/`은 gitignore (사용자 승인)
- **배포 중**: https://woosung03.github.io/YearOfFarming/ (저장소 public 전환·Pages 켬 = 사용자 2026-12-03, `main` / root). 배포본 검사 = `python tools/shot/shot.py --base <주소>` → 에러 0·flow 통과 확인
- 대기: 사용자 브라우저 확인(카메라 리듬·그림자 줄무늬), 배치 1 분리안 승인

## 2. 배치 0 결과
1. ✅ 최초 커밋 + push · GitHub Pages (무료 = public 저장소만 → public 전환)
2. ✅ Blender glb 파이프라인: `export_glb` · `YEAROFFARMING_BLENDER_EXE` · palette 교체 · `models/calibration.glb` 빌드(48 tris, overlap 0) · Three.js 축 확인 (`blender-model` §0)
3. ✅ 계약 커밋 내용: `index.html`/`style.css`/`main.js`, `src/`(config·months·layout·ctx·loader·world·sky·barn·ui·camera), 자리표시 큐브 8개 + 헛간 상자로 INTRO→SELECT→DROP→FIELD→RISE/SWITCH 흐름이 돈다. 계약 = `design-overview` §2-5
4. ✅ `tools/shot/shot.py` (Playwright, 설치된 Edge/Chrome 사용, `pip install playwright`) — 상태별 17장 + calibration + `--flow`(실제 입력 흐름, 도장 확인). 콘솔 에러 0
5. ✅ 스킬 갱신 (design-overview·camera·sky-season·barn·ui·works·blender-model §5)

## 3. 배치 1 분리안 초안 (승인 전 — `worktree-task-split` 형식으로 다시 출력)
- wt-a 카메라 4상태 연출 다듬기 + 입력 (선행이라 high) · wt-b 월드(마당·부채꼴·울타리·풀·하늘·날씨·그림자) · wt-c 헛간 glb + 상태 + UI(입구·카드·도장·밭 팻말) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12
- 배치 2: 통합 다듬기, 엔딩, 사운드, 배포, 리포트

## 4. 열린 질문
1. 마감일 · 리포트 제출 여부
2. 사운드 넣을지
3. 제목 「한해 농사」 확정 여부(지금 입구·`<title>`에 씀), 부제
4. 손글씨 판독: 6월 "아트 디렉팅", 9월 "광활한 대지에 혼자 농사짓는 기분"
5. 12월 = 작은 새 헛간 vs 온실
6. Claude [초안] 수치 확인: 하늘 2색 축약·태양 고도·안개 거리·지면 hex (`design-sky-season` §5) — 배치 1 wt-b 때 화면 보고 결정 권장
- ~~배포처~~ → GitHub Pages (사용자 2026-12-03)

## 5. 환경
- Blender 4.5.12 LTS (Farmdefense 파이프라인과 같은 버전, 업그레이드 안 함 — 사용자 2026-12-03)
- Three.js 0.187.0 (jsDelivr)
- 사용자 PC: Windows, VS Code + Claude Code, worktree 병렬, Python 3.12 + playwright

<!-- synced_date: 2026-12-03 (배치 0) -->
