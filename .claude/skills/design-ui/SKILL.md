---
name: design-ui
description: >-
  한해 농사 UI SoT — 로딩 막, 입구, 하단 안내, 카드, 도장 인장, 금테, 헛간 요약, 엔딩, 텍스트 톤. Triggers: 입구, 카드, 텍스트, 도장, 엔딩, 로딩 막, 금테, 안내 문구, /design-ui. NOT: design-camera, design-works.
---

# Design: UI·텍스트

## 0. 언제
- 쓴다: HTML+CSS 오버레이 전부 (수업 지시: 정보 텍스트는 HTML+CSS)
- 안 쓴다: 3D 팻말 모델(→ `design-works`/`blender-model`), 카메라 타이밍(→ `design-camera`)

## 1. SoT 고지
- **원본 = 기획서 v3 C안 §6** (`C:\Game\YearOfFarming-wt\기획서_v3_C안.md`, 구조 승인 2026-12-09 — **텍스트는 확정 전 초안, 사용자 수정**). 옛 원본 `reference/기획서_v2.md` §3 · 수업 갤러리 공통 패턴(제목 + 한 줄 안내 + 클릭 시작, SOUND ON)

## 2. CONFIRMED
### C안 텍스트 (v3 §6 초안 — 아래 옛 표와 다르면 이것이 이김. 손글씨 원문 줄은 `design-overview` §2-2 그대로)
**입구**: 제목 「한해 농사」 · 부제 "2026년, 여덟 달의 마음을 한 해 농사로" · 안내 "← → 로 밭을 고르고 Enter로 내려가세요 · 밭에서는 Esc로 마당, ← → 로 옆 달" · 버튼 "클릭하여 입장"
**허브 하단**: "N월 · 키워드" + "Enter로 내려가기"
**무대 카드** 순서 = 월 · 농사 단계 / 키워드 / 손글씨 원문 / **설명**(새 줄) / 관람 / **알고리즘 하나**(이름 — 한두 문장 풀이). 옛 "알고리즘 · 주 + 보조" 줄은 폐기

| 월 · 단계 — 키워드 | 설명 | 관람 | 알고리즘 |
|---|---|---|---|
| 3월 · 파종 — 설렘 | 무엇이 될지 모르는 씨앗 하나를 묻었습니다. 땅 위는 아직 조용하지만, 흙 속에서는 뿌리가 갈래갈래 길을 찾기 시작합니다. | 밭을 클릭해 씨앗을 심어 보세요. | L-System — 짧은 규칙을 되풀이해 다시 쓰면 가지가 갈라지는 모양이 자랍니다. 뿌리는 세대마다 한 번씩 그 규칙을 따라 뻗습니다. |
| 4월 · 돌보지 못한 어린 나무 — 공허함 | 싹은 났지만 돌봐 줄 손이 없었습니다. 잎은 마르고 벌레가 지나간 자리만 남았습니다. 나무 발치의 두 등불은 팀원과 나, 둘 다 점점 흐려집니다. | 등불에 마우스를 올려 나무를 비춰 보세요. | Random Walk — 매 걸음 방향을 무작위로 고르는 걸음. 벌레가 잎 위를 그렇게 헤매며 남긴 길이 구멍이 됩니다. |
| 5월 · 김매기와 가뭄 — 인내의 시간 | 사방에서 덩굴이 나무를 감아 옵니다. 다 걷어 낼 수는 없어서 붉게 핀 급한 덩굴만 끊어 냅니다. 넘긴 덩굴은 오늘도 조금씩 나무를 타고 오릅니다. | 붉은 꽃이 핀 덩굴을 클릭해 끊어 보세요. | Differential Growth — 이웃은 당기고 너무 가까운 것은 밀어내며 곡선에 점을 끼워 넣으면, 덩굴처럼 구불구불 자라는 선이 됩니다. |
| 6월 · 한여름 노동 — 열의 | 하늘에 떠 있는 빛 하나하나가 해야 할 일, 커밋입니다. 나무는 그 빛을 향해 쉬지 않고 가지를 뻗습니다. 너무 뜨거워지면 짧은 밤이 오고, 한 시간 반 뒤 다시 해가 뜹니다. | 나무를 누르고 있어 보세요. | Space Colonization — 가지 끝이 주변의 목표 점들을 향해 자라고, 닿은 점은 사라집니다. 목표가 모두 사라질 때까지 나무는 자랍니다. |
| 9월 · 혼자 짓는 넓은 농사 — 고뇌 | 밭은 지평선까지 이어집니다. 물을 주지 못한 새싹이 말라 가고 땅은 한 줄로 갈라지는데, 고개를 들면 끝은 아까보다 멉니다. | 클릭할 때마다 땅이 한 단계씩 마릅니다. | TSP Art — 흩어진 점들을 한 번씩만 지나는 가장 짧은 한붓 길을 찾습니다. 땅을 가르는 균열 한 줄이 그 길입니다. |
| 10월 · 휴경 — 해탈 | 그려지지 않은 상자들이 작업대 뒤로 쌓여 갑니다. 무너뜨리는 대신, 손을 펴서 놓아줍니다. | 화면을 길게 눌러 보세요. | Boids — 가까운 무리와 떨어지고, 방향을 맞추고, 가운데로 모이는 세 규칙만으로 새 떼처럼 함께 나는 움직임이 생깁니다. |
| 11월 · 갈아엎기 — 쇄신 | 봄부터 키운 밭을 갈아엎습니다. 손으로 그은 줄마다 새 고랑이 한 칸씩 정해지고, 끝내 가져가지 못한 조각은 서리 위에서 잠깐 반짝이다 사라집니다. | 밭을 끌어 고랑을 세 줄 그으세요. | Wave Function Collapse — 이웃과 이어질 수 있는 조각만 남기며, 가능성이 가장 적은 칸부터 하나씩 정해 나갑니다. 새 계획이 그렇게 칸칸이 결정됩니다. |
| 12월 · 겨울 새벽 — 여명 | 밭은 작아졌고 눈은 그칠 줄 모릅니다. 그래도 한 곳이 녹으면 그 자리부터 무늬가 번지고, 3월의 새싹이 다시 올라옵니다. | 눈 속 한 곳을 클릭해 보세요. | Reaction-Diffusion — 두 물질이 서로 번지고 반응하며 얼룩과 줄무늬를 만듭니다. 눈이 녹는 모양이 그 무늬를 따릅니다. |

**엔딩**(도장 8개): 허브에서 12월 쪽 해가 뜨고 마무리 문구 "씨앗 하나로 시작한 한 해가, 다시 씨앗 하나로 돌아왔습니다." (v3 §8-3 확정, `months.js` `ENDING`). Harmonograph 등 엔딩 연출은 범위 밖
- **엔딩 구현 (사용자 2026-12-10 ★, 배치 7 d3 연출로 교체)**: 8번째 도장 → 다음에 마당(SELECT)에 멈춘 순간 시작(무대 안에서는 안 함). 시각 = 엔딩 시작부터: 0 ~ 5.5 s 높은 3/4 부감으로 곡선 이동(12월 쪽, `design-camera` §배치 7) · 0.3 s부터 문빛 전부 0.22로 낮춤 → 1.5 s부터 0.42 s 간격으로 3 → 12월 문빛 하나씩 2.4까지 켜졌다 1.5로 · 3.6 s부터 `sky.override` 금빛 새벽(weight 0 → 1, `CONFIG.ending.rise` 5 s) · 5.3 s부터 도장 8칸 0.16 s 간격 순차 펄스(`ui.pulseStamps`) · 8.4 s(`CONFIG.ending.textDelay`) 화면 아래 문구 + "처음으로 (R)". 엔딩 중 입력 = R(또는 버튼)만. **처음으로 = 도장 비움(`ui.resetStamps` → `yof:reset`, 팻말 도장도) + 입구 화면**. 수치 `CONFIG.ending`(month·sky·rise·textDelay) + `CONFIG.hubUi.ending`(cam·doors·stamps·dawnAt), 코드 = main.js `startEnding`·`updateEnding`(camera.js 무변경), 검사 `shot.py --only ending`
- **금테 (v3 §10, 사용자 2026-12-10 ★)**: 입구 안쪽 상자·카드·헛간 요약·엔딩 = `.ui-frame`(금색 반투명 1 px 테두리 + 위 가장자리 시계 눈금 12개, 3칸마다 긴 금 눈금). 카드 왼쪽 흰 띠 없앰. 색 `--gold` #D9B45A (= 허브 테두리 눈금)
  - **금테 B (배치 7 §12-2, 사용자 2026-12-11 "추천안 그대로")**: 바깥 1 px `--gold-edge` rgba(217,180,90,.85) + 안쪽 `outline` 1 px `--gold-inner` .35 (offset −6 px) + 네 모서리 18 px L자와 마름모(`::after` SVG). 판 배경 `--panel` rgba(20,17,14,.8). 작은 판 `.ui-frame-s`(도장 8칸·`#hint`) = 눈금 없음. 자르는 판 `.ui-frame-clip`(카드) = 모서리 장식을 안쪽에. 주 버튼 `.ui-btn-primary` = 금색 채움 #d9b45a·글자 #14110e·높이 44
### 배치 7 (wt-d `ee2684e`, 계획서 §4 wt-d · §12-2)
- **첫 로딩 막 `#gate` (d1, 로딩 B)**: 입구 전에 헛간·문·팻말 glb + `document.fonts.ready`를 `Promise.all`로 기다림(main.js 게이트, 진행 막대 = 끝난 일 / 전체). 막 = 먹색 `--curtain` rgba(20,17,14,.84) + 금 고리 64 px(트랙 .22, 호 dasharray 48/116, 1.4 s 회전, reduced-motion이면 정지) + "한해 농사" / "마당으로 가는 중" + 160×2 막대. 실패·25 s 초과(`data-timeout`, index.html 인라인 감시 — Three CDN 모듈 실패도 잡음) = 안내 문구 + "다시 시도"(새로고침). `<noscript>` 안내. 끝나면 0.6 s 페이드 → 0.7 s 뒤 `display:none`. `?shot`이면 바로 사라짐. `__yof.ready` = 게이트 끝
- **무대 로드 대기 `#loading` (로딩 B)**: 옛 "…" 대신 같은 막 + "N월" + "{키워드}로/으로 가는 중"(받침 판정 `months.js` `euro`) + 막대(진행을 몰라 시간으로 0.92 × (1 − e^(−t/3.5)), `CONFIG.hubUi.load`). 로드 실패(A11) = 토스트 "이 달을 불러오지 못했어요." + 같은 자리 "다시 시도" → 마당 복귀 뒤 그 달로 다시 내려감(main.js `retryIndex`)
- **도장 B (d2)**: SVG 둥근 인장 `ui.js sealSVG(month, {big})`. 거친 가장자리·인주 얼룩 = index.html `<filter id="yof-seal-l|s">`(feTurbulence fractalNoise .8 + feDisplacementMap 4~5 + 저주파 얼룩 마스크). 달마다 기울기 `CONFIG.hubUi.seal.rot` [−9, 4, −3, 6, −6, 2, −8, 5]°. 큰 인장(카드) = 겹 원(stroke 6/120 + 1.6) + 한자 달(三月…十二月) + 키워드, 줄 도장(도장 8칸·헛간 요약) = 굵은 원 + "N월". 인주 어두운 줄 위 #d2563f, 밝은 배경 위 #b8402f. blend normal
- 텍스트(`months.js`): `ENTRY.guide2` "마우스: 밭이나 문을 클릭 · 끌거나 휠로 돌리기 · 헛간을 누르면 한 해 요약" · `HINT.sub` "Enter로 내려가기"(index.html 하드코딩에서 옮김) · `LOADING`(gate·gateFail·stage·stageFail·retry — `#gate` 기본 문구는 JS 전에 보여야 해서 index.html에도 한 번 더)
- 허브 클릭·호버(d5) = `design-camera` §배치 7. 카드 `scrollbar-color` 금색
### 배치 8 (`feature/b8-hub`)
- **문 호버 펄스** (소리 대신 시각 피드백): 문 또는 그 밭을 새로 가리키면 그 문의 문간 빛·후광 밝기 배율이 `hubUi.hover.halo` 1.9에서 반 사인으로 + `pulse.peak` 1.4까지 솟았다가 `pulse.dur` 0.15 s에 1.9로. `doors.js` `setHover`·`tickPulse`(`doors.update` 안, `performance.now` — `?shot&freeze`면 가상 시계)
- **문 인장 (MAY) [초안]**: 도장 찍힌 달 문의 박공(지붕 삼각) 앞면에 작은 붉은 인장(굵은 원 + "N월", 달별 기울기 = `hubUi.seal.rot`, 인주 빠진 점). 지름 0.34 m × 문 배율 2.2 ≈ 0.75 m. 무대 안에서 찍히면 허브가 다시 그려질 때(RISE로 문 너머에서 빠져나올 때) 0.35 s 동안 1.7배 → 1배로 눌리며 나타남. 처음으로(R)·`yof:reset`이면 지움. 문 8개 = 메시 1개(허브 draw +1, 처음부터 붙어 있고 알파 0이면 discard — 예열 규칙). 수치 `CONFIG.hubUi.doorSeal`, 코드 `doors.js drawSealAtlas`·`tickSeal`. 밭 팻말 도장(`signs.js`)과 별개
- **로딩 막 → 허브 전환**: `ui.gateDone`이 막을 바로 걷지 않고 `hubUi.gate.holdFrames` 2프레임 더 그린 뒤 걷음(방금 붙은 glb 재질의 첫 컴파일 멈춤이 막이 다 덮은 동안 끝나게). index.html `<meta name="color-scheme" content="dark">` + 스타일시트 앞 인라인 `html, body { background: #111 }` — CDN 글꼴 CSS가 첫 칠하기를 미루는 동안 흰 바탕 대신 어두운 바탕
- 6월 안내의 "커밋 n / 1000"(무대가 `setHint`로 바꿈)은 사용자 직접 결정(2026-12-04)

### C안 이전 (배치 0~3, 지금 코드)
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
- C안 §6 텍스트 전체 수정 여부 · 엔딩 문장(사용자 작성 권장) — v3 §8-3
- 도장 저장(localStorage) — 지금은 메모리만 (OUT, 사용자 2026-12-10)

## 4. 충돌 주의
- 카드 "알고리즘 · <주> + <보조>" 한 줄(배치 2) → C안에서 알고리즘 하나 + 풀이로 바뀜
- 입구 부제 빈 칸 → C안 초안 부제 있음

## 5. 코드 위치
- **C안 (배치 5)**: 텍스트 = `src/months.js`(`desc`·`hint`(관람)·`algo`·`algoNote`, 입구 `ENTRY.sub`·`ENTRY.guide` → `ui.js`가 `#entry-sub`·`#entry-guide`에 넣음). 카드 = `#card-desc`(설명) · `#card-algo`(`#card-algo-name` 굵게 — `#card-algo-note`), 카드 길면 세로 스크롤(`max-height 86vh`). 전환 덮개 `#veil`(+ 구름 `#veil-clouds`) + 로드 대기 막 `#loading` = `ui.setVeil(a, color)`·`ui.setLoading(on, month)`. 첫 로딩 막 `#gate` = `ui.gateProgress`·`gateDone`·`gateFail`(+ index.html 인라인 감시 `__yofGateFail`). 토스트 = `ui.toast(text, ms, {label, run})`. 엔딩 펄스 = `ui.pulseStamps(start, step)`. 수치 `CONFIG.hubUi`(seal·load·ending·hover·doorPick·furrow·gate). `?perf` 오버레이 `#perf` = `src/perf.js`
- 팻말 glb는 그림자를 던지지 않음 (C안 허브 draw call 예산, 배치 5)
- `index.html`(마크업) · `style.css`(`.ui-*` + 오버레이 id) · `src/ui.js` (배치 1) — 입구·하단 안내·카드(`#card-seal`, 알고리즘 줄 `#card-algo` = `months.js` `algo` — 배치 2 계약)·도장 8칸(좌상단)·헛간 요약(`#summary-count`). 도장은 메모리만(새로고침하면 초기화). 엔딩 = 배치 2
- 도장 알림: `ui.stamp(m)` → `document`에 `CustomEvent('yof:stamp', {detail:{month}})` → `src/signs.js`(팻말, `createBarn`이 생성)
- 팻말 모델 `tools/Blender/generators/barn_sign.py` → `models/barn_sign.glb` (48 tris, 빈 노드 `barn_sign_face` = 캔버스 면 자리). 수치 = `CONFIG.signs`
- 폰트 = **Pretendard** (SIL OFL 1.1, 상업 이용 무료) — `index.html`에서 jsDelivr CDN `pretendard@v1.3.9` variable dynamic-subset. 팻말 캔버스 글씨도 같은 폰트(`document.fonts.ready` 뒤 다시 그림)

## 6. 알려진 함정
- `.ui-curtain`(#gate·#loading) 배경은 반투명(.84) → 막 뒤 캔버스가 16 % 비침. 막 뒤 허브는 INTRO 중립 새벽색(#3A4660)이라 어둡게 보이지만, 막 색을 바꿀 때 밝은 장면이 비치는지 볼 것
- 스타일시트 두 개(jsDelivr Pretendard CSS + style.css)는 첫 칠하기를 막는다 → 첫 화면 바탕은 index.html `color-scheme`·인라인 `<style>`이 정함 (배치 8). Pretendard CSS를 비동기로 바꾸면 `document.fonts.ready`가 글꼴 CSS 전에 풀려 입구가 대체 글꼴로 먼저 뜰 수 있음

## 7. 관련 스킬
| 스킬 | 왜 |
|---|---|
| `design-camera` | 카드 등장·퇴장 타이밍 |
| `design-works` | 도장 조건 |

<!-- provenance: 기획서_v3_C안.md §6 · reference/기획서_v2.md §3 / synced_date: 2026-12-11 (배치 8 hub: 배치 7 wt-d 로딩 B·도장 B·금테 B·엔딩 d3 따라잡기 + 호버 펄스·게이트 전환) -->
