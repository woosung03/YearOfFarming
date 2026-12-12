---
name: project-state
description: >-
  한해 농사 진행 현황 — 지금 단계, 배치 결과, 브라우저 확인 대기, 열린 질문, 대기. Triggers: 현황, 다음 할 일, 배치 0, 열린 질문, 대기, /project-state. NOT: design-*, worktree-batch.
---

# Project State

## 1. 지금 단계 (2026-12-10) — 새 터미널 인계
- **배치 9 4월 잎 떨어짐 (2026-12-12, `feature/b9-m04-leaves` — main 병합은 사용자 "병합해" 뒤)**: 사용자 ★ "4월 등불 연출 → 나무를 건드리면 잎이 우수수". 등불 없앰 · 달린 잎 뭉치를 스치면 떨어지고 낱잎이 흩날려 쌓임 · 뭉치 20개 = 도장 · 벌레 길·균열 늘 보임(조금 흐리게) · 카드 desc·hint 바꿈. SoT = `design-works/m04.md` §배치 9. 클라우드 = 가짜 무대 node 실행 검사(도장 1회·NaN 0·셰이더 패치 잔여 0)만, 렌더 확인은 PC
- **배치 8 월별 퀄리티 업 (2026-12-12, `feature/b8-integrate` — main 병합은 사용자 "병합해" 뒤)**: 계획서 = `docs/plans/배치8_월별퀄리티업_계획서.md`. `b8-perf`(셰이더 예열 warm·warmDraw, perf 스파이크 줄·새 셰이더 열) 위에 3~6월·9~12월·허브 병렬 → 통합 충돌 0. 고친 것: 3월 `wAge` 중복 선언(로드 실패) · 6월 흰 막 = 지평선 밝기가 블룸 문턱 0.9를 넘음 → 6월 `bloomThreshold` 1.02. 사용자 ★ 확정(2026-12-12): 9월 후광 절반 · 5·6월 열 아지랑이 = composer 패스 · 6월 열 3단계 · 9월 바람 = 새싹(허수아비 안 되살림) · 12월 빛 웅덩이 = 옆벽 · 허브 문 인장 = 박공 · 호버 펄스 1.4 · 5월 "끊을수록 나무 회복"은 다음 배치. PC 확인(GPU): 콘솔 에러 0, 새 셰이더 0, 누수 0, fps 162~165. 남은 것: tri 예산 30만 초과(4월 37만·5월 36만·9월 31만·11월 59만 — 11월은 9배 밭), 3월 진입 88 ms 한 번(셰이더 아님). 진단 = `?off=heatpass,warm,stepped,lod,warmdraw` + `shot.py --poster --ab`
- **배치 6 피드백 3라운드 통합 (2026-12-11, `integration/b6-fb3` → main, 사용자 "통합해")**: 공용 intro opt-in `crowns`·`lights`(메인 4274856) · 착지 변화를 단계로 하나씩, 달 키워드대로 — 4월 새싹→초록 나무→마름·등불 솟음 / 5월 가뭄 균열→덩굴 밑동부터 감아 오름→꽃 / 6월 덩굴 마름→잎 입자→초록 물결 / 9월 6월 끝 배치→잎 갈색·떨어짐→나무 가라앉음→안개 걷힘→새싹 / 10월 균열 끝부터 아묾→낙엽→작업대·더미 솟음→탑 / 11월 10월 끝(작업대 빛)→빛 꺼짐→달 / 12월 헛간 실루엣→폭설→눈 윤곽·판자 틀 올라옴, 8~10 s, 변화 중 클릭 = skip(그 클릭 안 셈). 검증: 전체·flow·GPU perf 콘솔 에러 0, 무대 tri 157k~458k, GPU 120~128 fps, 누수 +0, 7달 6컷 몽타주 확인. 남은 공용 제안: intro 채널별 곡선(땅/하늘/빛 k 따로, wt-a·wt-c 같은 제안) · 땅 섞기 물결 옵션 · `--perf` 창을 introK ≥ 1 뒤로 · `tools/shot --intro-ks`(중간 컷, 워크트리 경로 받기) · 첫 등장 컴파일 예열 `renderer.compile` · `stages/_furrow.js` 분리
- **배치 6 피드백 2라운드 통합 (2026-12-10, `integration/b6-fb2` → main, 사용자 "통합해")**: 3월 뿌리 마디 0.085 m·곧은 곁가지 뺌(메인) · 공용 계약 `buildStage` intro(앞 달 땅색·하늘·안개 → 이 달) · 4·5·6월(wt-a, `stages/_intro1.js` 풀 층·균열 섞기) · 9·10월(wt-b, `stages/m09/fx.js` 균열 공유) · 11·12월(wt-c, 12월이 `m11.js` export를 import) — 착지 = 앞 달 끝 → 약 5~6 s 뒤 이 달, 변화 중 입력 = skip. 검증: 전체(`field_mXX_from` + 변화 뒤)·flow·perf 콘솔 에러 0, 무대 tri 157k~451k(swiftshader) · GPU 6월 114 fps / 12월 139 fps, 누수 +0. 남은 공용 제안: 먼 나무·분위기 바위·빛 세기도 intro로 섞기 · 무대 셰이더 땅 손질이 다음 달 착지에 안 남음(`tintFrom`으로 직접) · `stages/_furrow.js` 분리 · shot 중간 컷 옵션
- **공용 손질 (2026-12-10, 메인 터미널 `feature/b6-fb1-text`, 사용자 ★ 승인)**: 9·12월 카드 문구 · 무대 포인터 레이캐스트 = 무대가 `ev.hit`·`ev.point`를 읽을 때만 · `_land.js createFieldMask` export → 11월이 베끼지 않음 · `ctx.view` 연속 호출 순간이동 계약 주석 · `shot.py --gpu`(d3d11). 검증: 전체·flow 콘솔 에러 0, `--perf --gpu --months 11 12` 누수 +0. 다음 = 사용자 Pages 확인 → 배치 7(툰 재질·톱니 실루엣·3월/모델/연출 퀄업, 남은 시간 순) → 리포트 자료(12/13~14) → 정리(`works/`·`feature/m06-tree-4x`·워크트리 — Pages 확인 뒤)
- **배치 6 피드백 1라운드 통합 (2026-12-10, `integration/b6-fb1` → main, 사용자 "병합해")**: 4·5·6월 밭 이랑에 같은 골격의 작은 나무(64·56·48) · 9월 허수아비 삭제 → 새싹 마름·TSP 한붓 균열·황폐 · 10월 이랑 상자 더미가 무리에 합류 · 11월 밭 전체 옛 작물 · 12월 폭설 → 클릭 → Gray-Scott 녹음 → 3월 새싹. wt-a는 커밋 안 된 채 끝나 있어 메인 터미널이 커밋(da4a7f0, 보고란 비어 있음). 검증: 전체·flow(['4'])·perf 콘솔 에러 0, 무대 draw 25~69 / tri 157k~397k, 누수 +0. 9월·12월 카드 문구 = 새 기획으로 교체(사용자 ★ 승인)
- **배치 6 2단계 통합 (2026-12-10, `integration/b6` → main, 사용자 "병합해")**: wt-a 4·5·6월(`_tree.js` 한 그루 골격 나이 2.45/3.4/4.0) · wt-b 9·10월 · wt-c 11·12월 → 8달 무대 전부 교체. 충돌 = `design-works` SKILL §5 한 줄만(합침). `shot.py --flow` 4월 단계 = 등불 둘 호버(wt-a 제안). 검증: 전체(field 8·door 8·ending)·flow(['4'])·perf 콘솔 에러 0, 무대 draw 26~74 / tri 157k~211k, 누수 +0. 12월 `rd` 39 ms = swiftshader 탓(wt-c d3d11 측정 0.17 ms). 눈 확인 = 각 wt 브리프 보고란(`C:\Game\YearOfFarming-wt\wt-a~c.md`) + 엔딩을 실제로 8도장으로. 남은 공용 제안: `stage-host` pointermove 전체 레이캐스트 · `shot --gpu` · 무대 `setSky` 도우미 · `ctx.view` 연속 호출 순간이동 주석
- **공용 다듬기 (메인 터미널 `feature/v3-s10-transition`, 사용자 ★ 승인, main cc62a76 push)**: 구름 통과 덮개(모든 전환) · 금테 + 눈금 12개(입구·카드·요약·엔딩) · 엔딩(도장 8개 → 마당 → 12월 새벽 + 문구 + 처음으로(R) = 도장 비우고 입구). 검증: 전체·flow·perf·`--only ending` 콘솔 에러 0, 허브 draw 113, 누수 +0. 눈 확인: ① 구름이 "구름 뚫고 지나감"으로 읽히는지(정지 샷으로는 판단 어려움) ② 금테 굵기·눈금 ③ 엔딩 새벽 색·문구 위치(헛간 아래) ④ R 뒤 입구
- 모델 effort (사용자 2026-12-10 ★): wt-a·wt-c xhigh · wt-b·메인 high. 3월 = 사용자 확인 "문제 없음"(2026-12-10) · 분위기(b9a5fce) 확인 "문제 없음"
- **배치 6 2단계 분기 (2026-12-10, main 4105d7a)**: wt-a `feature/b6-m04-06` · wt-b `feature/b6-m09-10` · wt-c `feature/b6-m11-12` (`C:\Game\YearOfFarming-wt\wt-a~c`). 진행 = `PLAN.md`
- **기획서 v3 §10 아트 디렉션 결정 (사용자 2026-12-10 ★ 승인)** → `design-overview` §2-0. main b9a5fce 병합·push: 허브 테두리 눈금 12개 + 무대 분위기(파스텔 하늘·빛 입자·먼 떠 있는 바위). 검증: field 8달·select·perf·flow 콘솔 에러 0, 허브 draw 113 / 120, 무대 draw 22~26, 누수 +0. 눈 확인: ① 파스텔 정도(11월 밤이 회색으로 밝아짐) ② 빛 입자가 보이는지(아주 옅음) ③ 먼 바위 크기·위치 ④ 눈금이 보이는지. 남은 것(시간 남으면, 배치 7): 툰 재질·CSS 금테·구름 통과 전환·톱니 실루엣. 기획서 문서 옛 칸에 "대체됨" 표시 완료
- **배치 6 1단계 3월 무대 (2026-12-10, `feature/b6-m03`) main 병합·push (사용자 "추천안 승인 … 원격에 올려줘") → Pages에서 사용자 눈 확인 대기 → 확인 뒤 2단계 wt-a·b·c 분기.** 구덩이 벽 단면 + 뿌리 L-System 4세대 → 떡잎 → 도장, 구도 기준 실제 값 = `design-overview` §2-0. 함께: `ctx.view` 이동 중에도 Esc ← → 이탈(`camera.js` `leaveBlocked`, 사용자 ★ 승인). 검증: field 8달·flow·perf·인터랙션 스크래치 콘솔 에러 0, 3월 draw 25~29 / tri 166k~178k / CPU ≤ 0.64 ms, 누수 +0. 사용자 눈 확인 = `C:\Game\YearOfFarming-wt\m03.md` 보고란 6개(성장 속도·카메라 물러남, 흙 색, 구덩이 모양·공중 씨앗 크기, 봄비·빛 점, 실제 fps) · **피드백 1라운드(2026-12-10) main 3f8d2fd push**: 착지 = 맨 이랑, 심은 뒤 처음 밭 위로 올라갈 때 새싹 물결(사용자 지시) + 다 자라 도장 1.5 s 뒤 저절로 밭 위로(★ 승인) — 눈 확인: 올라가는 타이밍, 새싹 물결 속도·14 m에서 보이는 크기
- **방향 전환: 기획서 v3 C안 승인** (사용자 2026-12-09 "추천안 승인", 배포판 직접 관람 진단 후 A·B·C 중 C) — 원 그래프 허브 + 달마다 독립 무대(쐐기 디오라마), 주인공 1·알고리즘 1, 성능 예산. 원본 `C:\Game\YearOfFarming-wt\기획서_v3_C안.md` → 스킬 반영 완료(2026-12-09): `design-overview` §2-0·2-6·2-7 · `design-camera` §2 C안 · `design-works` §2(v3 §4 표 정본)·`m03`~`m12.md` §C안 무대 · `design-ui` §2 C안 텍스트 · `design-sky-season` §C안
- **배치 4(세계수) 취소** → 6월 무대에 흡수. 부분 구현 브랜치 `feature/m06-tree-4x`(cd5c240 나무 4배, main 미병합) — 버릴지 둘지 미정(§4)
- 보류: 마음글(사용자 2026-12-09). `reference/마음글_초안.md`(미추적) 쓰지 않음
- **배치 5 main 병합·push 완료 (77135a8, 2026-12-09) → Pages에서 사용자 눈 확인 대기.**
- **하늘 섬 허브 (사용자 2026-12-09 "문과 문 밑 공간만 남기고 뒤를 지우자" ★ 승인 + 시간의 신전 분위기 — 형태 복제 아님) 구현 — main 병합·push 완료(사용자 "추천안 승인"), Pages 확인 대기.** 밭 160 → 38 · 바깥 땅·풀·울타리·미리보기 소품 삭제 · `src/hub/island.js`(돌 테두리·기둥·바위 밑동·떠 있는 바위·구름 바다) · SELECT·INTRO·DROP 다시 잡음. 검증: 전체·flow·perf·camtrace 콘솔 에러 0, 허브 draw 112 / tri 15k, 누수 +0. 사용자 눈 확인: ① 섬 분위기(흰 돌·기둥·구름) ② SELECT에서 헛간이 정면 문을 가리는 정도 ③ 정면 날씨 기둥(3월 비·12월 눈)이 문을 흐리게 하는지 ④ 구름 바다 대비·속도 ⑤ 배치 6 "허브 미리보기 소품" 빠짐
- **무대 땅 (사용자 2026-12-09 "원을 자른 일부분이 아니라 그냥 땅을 가꾸는 모습을 월별로" ★ 추천안 승인 + "평지 말고 월별 상태에 따라 다르게, 계절이 변하는 것처럼") 구현 — main 병합·push 완료(사용자 "올려"), Pages 확인 대기.** 쐐기 디오라마 폐기 → `stages/_land.js`(가운데 밭 + 계절 둘레, 달별 높낮이·이랑·풀·나무·눈·서리·균열, 수치 `CONFIG.land`). 검증: 전체·flow·perf 콘솔 에러 0, 무대 draw 22~23 / tri 137k~197k, 누수 +0(perf 예열을 허브 1.5 s로 늘림 — 늦게 올라가는 허브 지오메트리). 사용자 눈 확인: ① 달별 땅이 계절처럼 바뀌는지 ② 11월(밤) 서리가 잘 안 보임 ③ 10월 다락 단 모양 ④ 12월 침엽수 눈이 하늘색 탓에 누렇게 보임 ⑥ 빛나는 큐브 삭제(밭 클릭 = 도장) ⑤ 무대 진입 때 땅 생성이 무거움(헤드리스 기준) — 실제 PC에서 문 통과 뒤 끊김 여부
- **문 진입 (사용자 2026-12-09 "달마다 빛나는 문", ★ 추천안 승인) main 병합·push (2026-12-09, `feature/door-entry`) → Pages에서 사용자 눈 확인 대기.** 검증: `shot.py` 전체·`--only door`·`--flow`·`--perf` 콘솔 에러 0, 허브 draw 114 / 120, 누수 +0. 사용자 눈 확인: ① 문 크기(SELECT에서 작게 보임, `door.scale` 2.2) ② 문빛 색(11월이 회색에 가까움, `door.light.mix`) ③ 문 앞에서 멈칫 → 빨려 들어가는 속도(통과 1.0 s) ④ 눈높이 허브 지면이 빈 평면으로 보이는지 ⑤ SWITCH가 하늘 → 옆 문 앞으로 가는 느낌 검증: `shot.py` 전체·`--flow`·`--perf` 콘솔 에러 0, 진입·이탈 10회 누수 geometries·textures +0, 허브 draw 104 / tri 164k, 자리표시 무대 draw 21 / tri 6k (헤드리스 fps 2~5는 참고값)
- 사용자 눈 확인 대기 (배치 5): ① 허브 `?perf`에서 60 fps·최악 프레임 < 33 ms (RX 6600 XT) ② 하강 → 덮개(지평선 색) → 무대 미끄러짐 느낌·속도(곡선 2.4 s + 0.8 s), 멀미 여부 ③ SWITCH = 하늘로 올라 옆 달로 가는 느낌 ④ 6월 미리보기 자리표시 나무 70 m가 다른 달 SELECT에서 화면을 너무 가리는지 ⑤ 무대 블룸·비네트 세기 ⑥ 카드 길이(설명 줄 추가)
- 배치 5 남은 것: 허브 CPU = 헛간 연기 Curl 입자(90개)·11월 서리 자람이 아직 매 프레임 돎(예산 "CPU 0"과 다름 — 작아서 둠, 사용자 확인) · `works/`는 배치 6 끝나면 삭제
- 배포 https://woosung03.github.io/YearOfFarming/ (배치 5 상태) · 검사 `python tools/shot/shot.py --base <주소>` (+ `--flow`)
- 아래 배치 3 눈 확인 항목은 C안으로 대부분 무효 — 9월(유지 기준) 관련만 배치 6 wt-c 참고
- (옛) 사용자 눈 확인 대기 (배치 3, 상세 = `_archive_2026-12-04b\wt-*.md` 보고란):
  1. ~~1학기 나무 크기 비율~~ → 배치 4 세계수 크기 사다리로 결정 (사용자 2026-12-04)
  2. 3월 단면 시점 구도(지면 바로 아래 카메라)·세대마다 물러나는 카메라 · 흙 무늬 2안 비교 여부
  3. 4월 착지 뒤 나무 앞 자동 이동, 벌레 구멍이 보이는지
  4. 5월 덩굴 속도·붉은 꽃 클릭 쉬움 · 리본안 비교 여부 · 6월 성장 속도·두 가지가 "둘"로 읽히는지·유인점 빛 점 보일지(`w06.attractors.show`)
  5. 9월 부감 고랑 선 · 말뚝 96개(초안 200) 괜찮은지 · 11월 따라가기 부드러움·흙 파도 크기(4.4 m·1.0 m)
  6. 12월 해 높이별 녹는 속도·RD 무늬로 읽히는지(F·k 2안 비교 여부)·눈 덮개 색·씨앗 모임 · 안내 문구 3개 톤
  7. 8개 밭 동시 fps (헤드리스는 판단 불가)
- `_tree.js` 정리 제안 (wt-b, 다음 배치 후보): `buildTree` 사본(m05·m06) 공용화 · `createLeaves.setAt` 색 흔들림을 인덱스 해시로 · `createBranches.set` 경계구 계산 끄기 옵션 · 원통 마디 이음매 띠
- 배치 2 사용자 선택 미응답(지금 ★ 적용 중, 그대로 두면 됨): 안개 ×2.5 · 그림자 따라감
- 배치 기록: `C:\Game\YearOfFarming-wt\_archive_2026-12-03\`(배치 1) · `_archive_2026-12-04\`(배치 2) · `_archive_2026-12-04b\`(배치 3, 스크린샷 `wt-*-shots` 포함)

## 2. 배치 결과
- 배치 0 (merge 1f7556b): 계약·자리표시 흐름·Blender glb 파이프라인·`tools/shot`·Pages
- 배치 1 계약 (d1d5994): `ctx.view` (FIELD 안 시점 이동)
- 배치 1 (a1d0af0): wt-a 카메라 연출(`tools/shot/camtrace.py`) · wt-b 파노라마 하늘 A안·날씨(`src/weather.js`)·풀·울타리·그림자 · wt-c 헛간 glb·월별 상태·밭 팻말(`src/signs.js`)·UI(Pretendard) · wt-d 작품 3·4·5·6 · wt-e 작품 9·10·11·12 · 통합: flow 4월 화분 클릭(`__yof.project`), Clock→Timer, PCFSoft→PCF
- 결정(사용자 2026-12-03): 12월 = 작은 새 헛간 · 손글씨 판독은 지금 문장 · 하늘 A안 · INTRO 끝 시선각 29°
- 배치 2 계약 (7fc138b): 밭 160 m(`MID_R` 87.5) · 카드 `algo` 줄 · `src/algo/` noise·poisson
- 배치 3 계약 (d2aa46d): 1학기 공용 나무 키트 `works/_tree.js`·`config.tree` · 카드 algo 3·4·5·6·9·12 · 안내 3·5·6·9 · 4월 stage
- 배치 2 (fa93778): wt-a 부드러운 곡선 전환·160 m 포즈·far 2400·shot.py 대기열 128 · wt-b 안개 ×2.5·그림자 따라감·하늘 돔 카메라 따라감·Poisson 풀·DLA 서리(`src/frost.js`)·Curl 연기 · wt-c 3 L-System+Curl / 4 Metaballs·Marching Squares+Random Walk · wt-d 5 Sandpile+CA / 6 해바라기 Phyllotaxis+Particle(톱니 폐기) · wt-e 9 fBm+Flow Field+Poisson / 10 Boids+Easing · wt-f 11 WFC+Voronoi / 12 Space Colonization+Shape Morphing · 통합 829e7df: 9월 대지 끝 평지로 잦아듦
- 결정(사용자 2026-12-04): 공용 노이즈·Poisson = `src/algo/` · `_lib_d/_lib_e` 배치 2 동결 · 작품 wt 4 × 2달
- 배치 5 (merge 77135a8, C안 계약): 스킬 v3 반영 8290db1 · 무대 계약 `src/stage-ctx.js` · 호스트 `src/stage-host.js` · `stages/_stage.js`·`_placeholder.js`·`m03~m12.js` · 덮개 전환 카메라 · `src/perf.js` `?perf` · `shot.py --perf` · 허브 미리보기 `src/hub/previews.js` · `_tree.js` → `stages/` · `months.js` v3 텍스트 · 허브 예산(픽셀 1.5·그림자 1024·날씨 정면만·팻말 그림자 끔)
- 배치 3 (0bde926): wt-a 3 씨앗 심기·단면 시점·뿌리 L-System 자동 성장+Curl / 4 방치된 어린 나무 L-System 2세대+Random Walk 벌레 구멍, 랜턴 두 개 호버 도장 · `_tree.js` 추가 API(lsystem·turtle·pipeRadii·revealSegments·leafSpots) · `--flow` 4월 = 랜턴 호버 · wt-b 5 Differential Growth 덩굴+CA 가뭄 / 6 Space Colonization 두 가지+Particle 짧은 밤 (glb 없음) · wt-c 9 TSP 한붓 고랑(말뚝 96) / 11 매 프레임 `ctx.view(dur 0)` 쟁기 따라가기·흙 파도 · wt-d 12 Gray-Scott CPU 격자 137×95 → DataTexture 눈 녹음(작은 밭 46~82 m)+3월 씨앗 Shape Morphing · 삭제 모델 m04_pot·m05_*·m06_sunflower·m12_crops · 통합 충돌 = 스킬 §5 줄 2개만
- 결정(사용자 2026-12-04): 1학기 = 한 그루 이야기(`_tree.js`) · 4월 stage "돌보지 못한 어린 나무" · 작품 wt 4개

## 3. 다음 배치 (v3 §7, 배치 번호는 이어서)
- ~~배치 4 세계수 (`PLAN.md`·`wt-a.md`, wt 하나)~~ → 취소 2026-12-09
- **배치 5 (단일 세션, 선행)**: 계약 커밋 — 무대 모듈 계약 · `stages/_stage.js` 쐐기 디오라마 · 허브/무대 전환(로드 겹치기·dispose) · `ctx.perf` · `tools/shot` 성능 모드 · 허브 정지 미리보기 자리표시 → 허브 60 fps 확인
- **배치 6 (사용자 2026-12-09 ★ 승인, 마감 2026-12-15)**: 준비 커밋(`feature/b6-prep` — 땅 손질 고리 `height`·`tint`·`clear`, 달별 수치 `src/config/stages/mXX.js`, 무대 구도 기준, 브리프) → **1단계 3월** 메인 저장소 `feature/b6-m03`에서 먼저(기준 잡기, Opus xhigh) → Pages 확인 → **2단계** wt-a 4·5·6(`_tree.js` 소유) · wt-b 9·10 · wt-c 11·12 병렬(Opus xhigh, 막히면 그 wt만 Fable) → 통합 `integration/b6` → Pages. 일정·경계·브리프 = `C:\Game\YearOfFarming-wt\PLAN.md`·`_common_rules.md`·`m03.md`·`wt-a~c.md`. 허브 미리보기 소품 = 폐기(안 만듦). 보고에 무대 성능 표 필수
- **다음 배치 후보 (배치 8에서 넘김)**: 5월 끊을수록 나무 회복(MAY) · tri 예산(4·5·9·11월) · 3월 진입 멈칫
- **배치 7**: 통합 다듬기(색보정 통일·후처리·도장·엔딩), 리포트 자료(스크린샷)

## 4. 열린 질문
- (v3 §8) §6 텍스트 수정·엔딩 문장 · 사운드(범위 밖)
- 결정(사용자 2026-12-09, 배치 5 Scope Lock ★ 전부 승인): DROP 곡선 유지 + 후반 지평선 색 걷힘 전환 · 무대 착지 = 대응 포즈 컷 + 0.8초 미끄러짐 · `src/hub/` 새 코드만 · `works/` 로드만 끊고 남김, `_tree.js` → `stages/` · 후처리 넣음 · 카드 텍스트 8달 배치 5에서 · `feature/m06-tree-4x` 병합 안 하고 남김(배치 6 뒤 삭제) · CLAUDE.md Router 카메라 행 수정
1. ~~마감일~~ = **2026-12-15** (사용자 2026-12-09). 리포트 제출 여부는 아직 모름
2. 사운드 넣을지 (훅 = main.js `hooks.onSfx`)
3. 제목 「한해 농사」 확정 여부, 입구 부제(지금 빈 칸)
4. ~~12월 씨앗을 3월 씨앗 모양과 맞출지~~ → 맞춤 (12월 재기획: 마지막에 3월 씨앗으로 모여 심김, 사용자 2026-12-04)
5. 생성기 지역 색 상수 → `palette.py` 이관 여부 · 쓰지 않는 `CONFIG.barn` 삭제
6. 도장 localStorage 저장 여부 (지금 메모리만)
- 다음 배치 후보 = §3
- ~~12월 새 헛간 vs 온실~~ → 새 헛간 · ~~손글씨 판독~~ → 지금 문장 · ~~하늘 수치~~ → A안 (사용자 2026-12-03) · ~~m06 톱니 자료~~ → 6월 해바라기 재기획으로 불필요

## 5. 환경
- Blender 4.5.12 LTS (Farmdefense 파이프라인과 같은 버전, 업그레이드 안 함 — 사용자 2026-12-03)
- Three.js 0.187.0 (jsDelivr)
- 사용자 PC: Windows, VS Code + Claude Code, worktree 병렬, Python 3.12 + playwright

<!-- synced_date: 2026-12-10 (배치 6 2단계 통합·main 병합) -->
