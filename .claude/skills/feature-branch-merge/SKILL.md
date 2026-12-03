---
name: feature-branch-merge
description: >-
  한해 농사 feature/fix 브랜치 하나를 main에 병합 — 사전 확인, 스크린샷·콘솔 검사, --no-ff 메시지, push, 브랜치 정리. Triggers: main에 병합, 머지해줘, 브랜치 정리, /feature-branch-merge. NOT: worktree-batch.
---

# Feature Branch Merge

출처: Farmdefense `feature-branch-merge`(2026-12-03 이식). EditMode를 브라우저 검사로 교체.

## 0. 조건
- commit/push는 사용자 "머지/병합/푸시" 지시가 있을 때만
- 저장소·원격이 없으면 먼저 사용자에게 확인

## 1. 사전 확인
```bash
git status; git branch --show-current
git log --oneline main..<branch>; git log --oneline <branch>..main
git diff --stat main...<branch>
```
- 커밋 안 된 변경 = 보고(임의 커밋·stash 금지). main이 앞서면 브랜치에서 `git merge main` 먼저
- `grep -rn "\[DBG:" main.js src works` = 0줄
- 사용자가 브라우저로 확인했는지 묻기 — 안 했으면 확인 항목 정리

## 2. 검사
- 로컬 서버 + `tools/shot` 스크린샷 + 콘솔 에러 0 (병합 대상 브랜치에서)

## 3. 병합
```bash
git checkout main
git merge --no-ff <branch> -m "Merge branch '<branch>': <요약>"
```
- 본문: 바뀐 것 한 줄씩 + `스크린샷·콘솔 확인 · 브라우저 확인(사용자)`
- push(원격 있을 때). 실패 시 로컬 병합은 두고 "push 미완료" 보고

## 4. 정리
- `git branch -d <branch>` (거부 = 미병합, 강제 삭제 금지)
- 스킬 동기화(`skill-sync`)·`project-state` 갱신
