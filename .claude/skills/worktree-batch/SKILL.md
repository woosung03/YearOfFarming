---
name: worktree-batch
description: >-
  한해 농사 병렬 워크트리 배치 절차 — 분리안·계약 커밋·브리프(PLAN.md·wt-x.md), 통합 브랜치 병합·스크린샷 검증, main 병합·정리. Triggers: 워크트리로 작업, 워크트리 배치, 통합, 배치 병합. NOT: feature-branch-merge.
---

# Worktree Batch — 병렬 워크트리 작업

출처: Farmdefense `worktree-batch`(2026-12-03 이식). Unity 부분(씬 빌더·.meta·EditMode)을 브라우저 검증으로 교체.

## 0. 3단계
| 단계 | 언제 | 산출물 |
|---|---|---|
| P1 분석·셋업 | 태스크 목록이 있고 `C:\Game\YearOfFarming-wt\wt-*`가 없다 | 분리안(`worktree-task-split`) → 승인 → 계약 커밋 → 워크트리·브리프 |
| P2 통합 | "다 돌았다" / "통합해줘" | 각 브랜치 커밋 → 통합 브랜치 병합 → 스크린샷·콘솔 검사 → 보고 |
| P3 병합·정리 | 사용자가 브라우저 확인 후 "머지해줘" | main 병합·push → 스킬 동기화 → 브랜치·워크트리 정리 → 브리프 보관 |

배치 폴더 `C:\Game\YearOfFarming-wt\` (저장소 밖): `PLAN.md`(조율표) · `_common_rules.md` · `wt-<n>.md`(브리프 + 보고란) · `wt-<n>/` · `_archive_<날짜>/` · `NEXT.md`

## P1
1. 태스크마다 Router 스킬 관련 절을 읽고, 주장하는 파일을 실제로 연다.
2. **접점 매트릭스**(태스크 × 파일). 핫스팟 = `main.js` · `src/config.js` · `src/ctx.js` · `src/camera.js` · `src/sky.js` · `index.html` · `style.css` · `tools/Blender/common/*`. 한 wt에 소유권, 나머지는 새 파일로. 작품 wt는 `works/mXX.js`·`generators/mXX_*.py`·`models/mXX_*.glb`만.
   - `config.js` 값 추가는 "끝에 추가"만, 같은 키 이름 중복 주의(통합 때 grep).
   - `style.css`는 wt마다 자기 접두사 클래스(`.cam-*`, `.ui-*`, `.w03-*`)만.
3. **계약**: 서로의 API를 호출하면 분기 전 main에 인터페이스만 담은 계약 커밋.
4. 설계 포크·미정은 옵션 A/B + ★추천, plain text로 묻고 **승인 대기**.
5. 승인 후:
```bash
cd /c/Game/YearOfFarming; mkdir -p /c/Game/YearOfFarming-wt
for x in a:feature/<slug-a> b:feature/<slug-b>; do n="${x%%:*}"; br="${x##*:}"
  git worktree add -b "$br" "/c/Game/YearOfFarming-wt/wt-$n" main; done
grep -q "PARKED.md" .git/info/exclude || printf "\nWORKTREE_TASK.md\nPARKED.md\n" >> .git/info/exclude
```
6. `_common_rules.md`:
```markdown
# 배치 <날짜> 공통 규칙
- 분기: main `<tip>` (계약 커밋 포함). CLAUDE.md 편집 금지 → 보고란에.
- 다른 wt 폴더·소유 아닌 핫스팟 수정 금지. 계약 시그니처 변경 금지(부족하면 보고란에 제안).
- 기획 SoT = design-* 스킬. 코드를 바꾸면 같은 커밋에서 스킬 갱신(skill-sync). 미정은 그 터미널에서 사용자에게 질문.
- 빌드 도구·npm 번들러 금지(ES 모듈 + importmap). 수치는 src/config.js. 디버그 로그 [DBG:<시스템>]만.
- 검증: 로컬 서버 + tools/shot 스크린샷 + 콘솔 에러 0. 보지 않은 것을 확인됨이라 하지 않음.
- 커밋은 이 브랜치에 자유롭게, push 금지.
```
7. 브리프 `wt-<n>.md`: 목표 · 확정 결정 · SoT(갱신할 스킬) · 이미 있는 것 · MUST/MAY/OUT · 소유 파일·경계 · 검증(스크린샷 항목) · 보고란(커밋 해시, 스크린샷 경로, 갱신 스킬, 사용자 확인 항목).
8. 사용자에게: PLAN 요약 + wt별 시작 명령(`worktree-task-split` §4 형식).

## P2
```bash
for n in a b c; do cd "/c/Game/YearOfFarming-wt/wt-$n"; echo "== wt-$n"; git status --porcelain; git log --oneline main..HEAD; done
cd /c/Game/YearOfFarming; git checkout -B integration/wt-batch-<날짜> main
for br in <병합 순서>; do git merge --no-ff --no-edit "$br" || break; done
```
- 병합 순서: 계약 구현 기반(월드·카메라) → UI → 작품.
- 병합 후 `config.js` 키 중복·`style.css` 선택자 충돌 grep, 각 태스크 핵심 편집 생존 확인.
- `tools/shot`으로 INTRO·SELECT 8방향·FIELD 8개 스크린샷 + 콘솔 에러 0. **각 브랜치가 멀쩡해도 합치면 깨질 수 있다.**
- 태스크 하나를 빼야 하면: 백업 브랜치 → 통합 브랜치를 main에서 다시 만들고 남은 것만 재병합.
- 보고: 통합 로그·충돌·스크린샷·사용자 확인 목록 → 승인 대기.

## P3
- `feature-branch-merge` §3~ 적용 → push(원격 생기면). 
- `git worktree remove --force …; git worktree prune; git branch -d <병합된 브랜치>` (거부되면 강제 삭제 안 함)
- `skill-sync` 스윕 + `project-state` 갱신 → 커밋. 브리프는 `_archive_<날짜>/`로.

## 공통
- Scope Lock 우선 — 승인 전 워크트리·계약 커밋·구현 금지. commit/push는 지시가 있을 때만.
- 질문은 plain text(번호 · ★추천). 세션 시작 뒤 브리프를 고쳤으면 그 세션에 직접 알린다.
