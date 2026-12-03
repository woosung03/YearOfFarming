---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 0 할 일, 배치 1 분리안 초안, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-03)
- **기본 세팅만 끝남** — 폴더·CLAUDE.md·스킬·Blender 공용 모듈 복사. 코드·계약 커밋·git 커밋은 아직 없음 (사용자: "아직 작업은 시작하지 말고")

## 2. 배치 0 — 단일 세션, 선행 (아직 시작 안 함)
1. 최초 커밋 + GitHub 저장소 `woosung03/YearOfFarming`(사용자 확인 후) + Pages 설정
2. `tools/Blender/common/export.py` → **glb 내보내기** 추가(`export_glb`, glTF 2.0 Binary, +Y Up, 출력 = `models/`) · `run_blender.ps1` 환경변수 이름 `YEAROFFARMING_BLENDER_EXE`로 · `palette.py`를 이 프로젝트 색으로 교체 · 보정 큐브(`generators/calibration.py`)로 Three.js 로드 크기·방향 확인
3. **계약 커밋**: `index.html`/`style.css`/`main.js` 뼈대, `src/config.js`(치수·시간), `src/ctx.js`(작품 ctx API), 부채꼴 배치 상수, 작품 모듈 계약(`design-overview` §2-5) 확정, 자리표시 큐브 8개 + 빈 헛간 상자로 전체 흐름이 도는 상태
4. `tools/shot/` 헤드리스 스크린샷 + 콘솔 에러 검사 스크립트
5. 스킬 갱신(`skill-sync`) — 계약 확정 내용을 `design-overview`에

## 3. 배치 1 분리안 초안 (승인 전 — `worktree-task-split` 형식으로 다시 출력)
- wt-a 카메라 4상태 + 입력 (선행이라 high) · wt-b 월드(마당·부채꼴·울타리·풀·하늘·날씨) · wt-c 헛간 glb + 상태 + UI(입구·카드·도장) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12
- 배치 2: 통합 다듬기, 엔딩, 사운드, 배포, 리포트

## 4. 열린 질문
1. 마감일 · 리포트 제출 여부
2. 사운드 넣을지
3. 제목 「한해 농사」 확정 여부, 부제
4. 손글씨 판독: 6월 "아트 디렉팅", 9월 "광활한 대지에 혼자 농사짓는 기분"
5. 12월 = 작은 새 헛간 vs 온실
6. 배포처 GitHub Pages(추천) vs Netlify

## 5. 환경
- Blender 4.5.12 LTS (Farmdefense 파이프라인과 같은 버전, 업그레이드 안 함 — 사용자 2026-12-03)
- 사용자 PC: Windows, VS Code + Claude Code, worktree 병렬

<!-- synced_date: 2026-12-03 -->
