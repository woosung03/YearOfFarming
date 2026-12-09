# CLAUDE.md — 「한해 농사」 Three.js 쇼룸 (YearOfFarming) 작업 규칙

이 문서는 기획서가 아니라 Claude Code용 **Task Router**다. 기획 원본은 `design-*` 스킬, 절차는 나머지 스킬. 기획 내용을 여기 복제하지 않는다.

## 1. 프로젝트 한 줄
Visual Poetry with Algorithm 기말 대체 과제. 2026년 8개월(3·4·5·6·9·10·11·12월)의 감정 키워드를 "한해 농사"로 묶은 **Three.js 쇼룸 사이트 1개**. 중앙 원형 마당 + 헛간(=프로젝트), 바깥 8개 부채꼴 밭(원 그래프). 3D 모델 = Blender CLI 생성기 → glb.

## 2. Source of Truth 우선순위
1. 사용자 직접 지시 2. `design-*` 스킬 3. 현재 코드(구현 사실) 4. `reference/`(기획서 v2·레퍼런스 정리 — 동결, 스킬과 다르면 스킬이 이김)
- 감정 키워드·서술 원문 = 사용자 손글씨 제출본. `design-works`에 옮겨 둔 문장을 바꾸지 않는다.
- 기획이 없거나 모호하면 그 작업 터미널에서 사용자에게 묻고(번호 + ★추천, plain text), 답을 스킬에 바로 적는다.

## 3. Task Router
| 작업 | 스킬 |
|---|---|
| 콘셉트·범위·키워드 표·원 그래프 배치·파일 구조·기술 스택·작품 모듈 계약 | `design-overview` |
| 카메라 상태(INTRO 항공 하강·SELECT 회전·DROP 곡선 하강·무대 진입/이탈·FIELD·RISE·SWITCH)·입력 | `design-camera` |
| 하늘·조명·안개·계절 지면 색·날씨(봄비·아지랑이·낙엽·서리·눈) | `design-sky-season` |
| 헛간(=프로젝트) 모델·월별 상태·헛간 클릭 요약 | `design-barn` |
| 8개 밭 작품(오브젝트·인터랙션) — 월별 보조 파일 `m03.md`…`m12.md` | `design-works` |
| 입구 화면·HTML 카드·수확 도장·엔딩·텍스트 | `design-ui` |

**절차 스킬**: `worktree-task-split`(wt 분리안·모델/effort) · `worktree-batch`(병렬 워크트리 배치·통합·정리) · `feature-branch-merge`(브랜치 → main) · `browser-feedback-round`(사용자 브라우저 피드백 한 라운드) · `blender-model`(Blender CLI 생성기 → glb) · `skill-sync`(코드 변경 → 스킬 갱신) · `project-state`(대기·다음 배치·열린 질문).
`.claude/`는 숨김 폴더라 Grep 기본 검색에서 빠진다 → `path: .claude/skills`.

## 4. 개발 Workflow
`Understand → Router 스킬 Read → Scope Lock(MUST / MAY / OUT OF SCOPE) → 승인 대기 → Implement → Validate(§5) → Report`
- 수업 지시(Three.js 가이드 PDF): html·css·js 분리, 정보 텍스트는 HTML+CSS, OrbitControls, 3점 조명, glb 로드, 파티클·기본 조형, 마우스 인터랙션.
- **빌드 도구 없음**: ES 모듈 + importmap(CDN, 버전 고정). npm 번들러·프레임워크 금지 (GitHub Pages에 그대로 올라가야 함).
- 작품은 `works/mXX.js` 모듈 하나 = 밭 하나. 계약(`design-overview` §작품 모듈 계약) 밖의 전역 상태를 건드리지 않는다.
- 수치(반지름·높이·시간)는 `src/config.js`와 `src/config/` 아래(달 무대 `src/config/stages/mXX.js`)에만. 하드코딩 금지.
- 디버그 로그는 `[DBG:<시스템>]` 형식만, 병합 전 0줄.

## 5. 검증
- 로컬 서버(`python -m http.server` 등)로 열고 **헤드리스 브라우저 스크린샷**(INTRO·SELECT 각 달·FIELD 각 달) + **콘솔 에러 0**. 스크립트는 배치 0에서 `tools/shot/`에 만든다.
- 직접 본 화면이 아니면 "확인됨"이라고 보고하지 않는다. 사용자 눈 확인 항목은 보고에 목록으로.

## 6. Git
- 작업 전 `git status`. commit/push는 사용자 지시가 있을 때만. 작업은 feature 브랜치, 병렬은 `worktree-batch` (워크트리 폴더 `C:\Game\YearOfFarming-wt\`).
- 원격·배포(GitHub Pages)는 아직 없음 → `project-state`.
