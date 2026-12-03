---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 결과, 브라우저 확인 대기, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-03)
- **배치 1 완료·main 병합·push** (2026-12-03, merge a1d0af0). 배포 https://woosung03.github.io/YearOfFarming/ (`main` / root). 배포본 검사 = `python tools/shot/shot.py --base <주소>` (+ `--flow`)
- 대기: 사용자 브라우저(Pages) 확인 → 피드백은 `browser-feedback-round`
- 배치 기록: `C:\Game\YearOfFarming-wt\_archive_2026-12-03\` (PLAN.md·wt-a~e.md 보고란 = 사용자 눈 확인 항목 원본)

## 2. 배치 결과
- 배치 0 (merge 1f7556b): 계약·자리표시 흐름·Blender glb 파이프라인·`tools/shot`·Pages
- 배치 1 계약 (d1d5994): `ctx.view` (FIELD 안 시점 이동)
- 배치 1 (a1d0af0): wt-a 카메라 연출(`tools/shot/camtrace.py`) · wt-b 파노라마 하늘 A안·날씨(`src/weather.js`)·풀·울타리·그림자 · wt-c 헛간 glb·월별 상태·밭 팻말(`src/signs.js`)·UI(Pretendard) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12 · 통합: flow 4월 화분 클릭(`__yof.project`), Clock→Timer, PCFSoft→PCF
- 결정(사용자 2026-12-03): 12월 = 작은 새 헛간 · 손글씨 판독은 지금 문장 · 하늘 A안 · INTRO 끝 시선각 29°

## 3. 브라우저 확인 대기 (배치 1)
1. 9월 고랑이 원 그래프 밖 금빛 쐐기(반지름 440)로 INTRO·SELECT에서 크게 보임 — 유지 vs 부감에서 줄이기
2. 카메라 리듬: INTRO·회전·DROP(≈2.65 s, 기획 2.4)·RISE·SWITCH(≈5.9 s)
3. 하늘 보간·날씨 속도, 9·10·11월 역광으로 작품이 어두움
4. 헛간 회전 중 부품 보간, 밭 팻말이 SELECT 거리에서 작음
5. 작품별 손맛(각 mXX.md 결정 [초안] 수치), 12월 한글 입력
6. 실제 GPU fps (헤드리스 5~8)

## 4. 열린 질문
1. 마감일 · 리포트 제출 여부
2. 사운드 넣을지 (훅 = main.js `hooks.onSfx`)
3. 제목 「한해 농사」 확정 여부, 입구 부제(지금 빈 칸)
4. m06 톱니 = 1학기 「111번의 커밋」 모양 자료 (받으면 `m06_machine.py` gear()만 교체)
5. 12월 씨앗을 3월 씨앗 모양과 맞출지 (지금 m12 = 물방울형)
6. 생성기 지역 색 상수 → `palette.py` 이관 여부 · 쓰지 않는 `CONFIG.barn` 삭제
7. 도장 localStorage 저장 여부 (지금 메모리만)
- 배치 2 후보: 브라우저 피드백 반영, 엔딩, 사운드, 위 정리, 리포트
- ~~12월 새 헛간 vs 온실~~ → 새 헛간 · ~~손글씨 판독~~ → 지금 문장 · ~~하늘 수치~~ → A안 (사용자 2026-12-03)

## 5. 환경
- Blender 4.5.12 LTS (Farmdefense 파이프라인과 같은 버전, 업그레이드 안 함 — 사용자 2026-12-03)
- Three.js 0.187.0 (jsDelivr)
- 사용자 PC: Windows, VS Code + Claude Code, worktree 병렬, Python 3.12 + playwright

<!-- synced_date: 2026-12-03 (배치 1) -->
