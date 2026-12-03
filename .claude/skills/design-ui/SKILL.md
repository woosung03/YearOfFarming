---
name: design-ui
description: >-
  한해 농사 UI SoT — 입구 화면, 하단 달 안내, HTML 작품 카드, 수확 도장, 헛간 요약, 엔딩, 텍스트 톤. Triggers: 입구, 카드, 텍스트, 도장, 엔딩, 안내 문구, /design-ui. NOT: design-camera, design-works.
---

# Design: UI·텍스트

## 0. 언제
- 쓴다: HTML+CSS 오버레이 전부 (수업 지시: 정보 텍스트는 HTML+CSS)
- 안 쓴다: 3D 팻말 모델(→ `design-works`/`blender-model`), 카메라 타이밍(→ `design-camera`)

## 1. SoT 고지
- 원본 `reference/기획서_v2.md` §3 · 수업 갤러리 공통 패턴(제목 + 한 줄 안내 + 클릭 시작, SOUND ON)

## 2. CONFIRMED
| 요소 | 내용 |
|---|---|
| 입구 | 제목 「한해 농사」, 부제(미정 — 지금은 빈 칸, 비면 숨김), 안내 "← → 로 밭을 고르고 Enter로 내려가세요", (사운드 넣으면) SOUND ON, "클릭하여 입장". INTRO 하강 동안 서서히 사라짐 |
| SELECT 하단 | "N월 · 키워드" 큰 글자 + "Enter로 내려가기" |
| 작품 카드 (FIELD) | 우측 슬라이드 인·아웃(내용 한 줄씩 늦게): 월 · 키워드 · 손글씨 서술 원문 · 농사 단계 · 인터랙션 안내 한두 줄 · **"알고리즘 · <주> + <보조>" 한 줄(배치 2, 사용자 승인 2026-12-03 — 이름은 수업 사이트 카드 영문명 그대로, `design-works/algorithms.md`)** · "마당으로(Esc)" · 그 달 도장(우상단 원형 "수확") |
| 수확 도장 | 8칸. 작품 인터랙션을 한 번 끝내면 그 달 칸에 도장(찍히는 애니메이션 + 번지는 고리) + 카드 도장 + 밭 입구 3D 팻말에도 도장 |
| 밭 입구 팻말 | 각 부채꼴 안쪽 호 바로 바깥(중심선에서 시계방향 15°, SELECT 때 헛간에 덜 가리게), 마당을 향함. 나무판에 "N월 · 키워드", 도장 받으면 붉은 원형 "수확"이 찍히듯 나타남 |
| 헛간 요약 | 헛간 클릭 → 제목 "한해" · "수확 n / 8" · 8개 키워드 한 줄씩(차례로 떠오름) + 각 줄 끝 원형 도장(없으면 빈 원) |
| 엔딩 | 도장 8개 → 12월 방향에서 해가 떠 마당 전체 밝아짐, 8밭 부감 + 마무리 문구 + "처음으로(R)" |
- 텍스트 톤: 짧은 시적 문장. 서술 원문은 그대로 인용

## 3. UNRESOLVED
- 부제, 마무리 문구(사용자 작성 권장)
- 도장 저장(localStorage) — 지금은 메모리만

## 4. 충돌 주의
- 없음

## 5. 코드 위치
- `index.html`(마크업) · `style.css`(`.ui-*` + 오버레이 id) · `src/ui.js` (배치 1) — 입구·하단 안내·카드(`#card-seal`, 알고리즘 줄 `#card-algo` = `months.js` `algo` — 배치 2 계약)·도장 8칸(좌상단)·헛간 요약(`#summary-count`). 도장은 메모리만(새로고침하면 초기화). 엔딩 = 배치 2
- 도장 알림: `ui.stamp(m)` → `document`에 `CustomEvent('yof:stamp', {detail:{month}})` → `src/signs.js`(팻말, `createBarn`이 생성)
- 팻말 모델 `tools/Blender/generators/barn_sign.py` → `models/barn_sign.glb` (48 tris, 빈 노드 `barn_sign_face` = 캔버스 면 자리). 수치 = `CONFIG.signs`
- 폰트 = **Pretendard** (SIL OFL 1.1, 상업 이용 무료) — `index.html`에서 jsDelivr CDN `pretendard@v1.3.9` variable dynamic-subset. 팻말 캔버스 글씨도 같은 폰트(`document.fonts.ready` 뒤 다시 그림)

## 6. 알려진 함정
- 없음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-camera` | 카드 등장·퇴장 타이밍 |
| `design-works` | 도장 조건 |

<!-- provenance: reference/기획서_v2.md §3 / synced_date: 2026-12-03 (배치 2 기획: 카드 알고리즘 줄) -->
