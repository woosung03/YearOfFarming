---
name: worktree-task-split
description: >-
  한해 농사 병렬 작업 분리 출력 — 작업을 wt로 쪼개 모델·effort·브랜치·범위·충돌주의 목록. Triggers: 작업 나눠줘, 워크트리 목록, 병렬 작업 정리, 모델 추천, effort 추천, /worktree-task-split. NOT: worktree-batch.
---

# Worktree Task Split

출처: Farmdefense `worktree-task-split`(2026-12-03 이식). `worktree-batch` P1의 분리안 출력 형식.

## 1. 절차
1. 작업 목록 읽기 (8개 초과 → 상위 8개, 나머지 `NEXT.md`)
2. 작업마다 Router 스킬·주장 파일 확인
3. 접점 매트릭스 (핫스팟 = `worktree-batch` P1 #2)
4. §3 분할 규칙 → §2 모델·effort → §4 형식 출력 + 설계 포크(번호 · ★추천) → 승인 대기

## 2. 모델 / effort
| 작업 성격 | 모델 / effort |
|---|---|
| 값 조정·텍스트·CSS 배치·단순 반복 | Sonnet / low~medium |
| 일반 기능(작품 1~2개·UI·헛간 상태) | Opus / medium |
| 애매함 | Opus / high |
| 어려움 — 카메라 상태기계 전체·셰이더·다중 시스템 설계·원인 불명 버그 | Opus / xhigh |
| 다른 wt가 기다리는 선행(계약·공용 API) | Opus / high (`선행이라 high`) |
| xhigh 실패 | Fable / high (`실패 시 ↑Fable`, 배치당 1개) |
- 애매하면 한 단계 낮게 + `막히면 ↑`. effort는 시작 명령 `--effort`로 (모델 이름에 붙이지 않음).

## 3. 분할 규칙
| 상황 | 처리 |
|---|---|
| 같은 파일을 두 작업이 건드림 | 합치거나 한 wt 소유 + 다른 wt `충돌주의` |
| 핫스팟(`main.js`·`config.js`·`ctx.js`·`camera.js`·`sky.js`·`index.html`) | 한 wt만 소유 |
| 서로의 API 호출 | 계약 커밋 먼저 |
| 작품 | 월 단위로 묶어 wt 하나에 2~4개 (서로 독립) |
| 새 기획 필요 | "승인 게이트 — 첫 산출물 = 스킬 초안" |

## 4. 출력 형식
```
[wt-a] <작업명> — <모델> / <effort>[ · 막히면 ↑]
  브랜치: feature/<slug>
  범위: <파일·폴더>
  시작: cd C:\Game\YearOfFarming-wt\wt-a; claude --model <sonnet|opus> --effort <low|medium|high|xhigh>
  프롬프트: C:\Game\YearOfFarming-wt\wt-a.md 를 읽고 그 범위대로 작업해줘. CLAUDE.md 는 편집하지 마.
  충돌주의: <겹치는 파일 — wt-x>
```
끝에: 충돌 위험 조합 · 순서 의존성 · xhigh 목록 · 다음 배치.
