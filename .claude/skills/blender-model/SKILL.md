---
name: blender-model
description: >-
  한해 농사 Blender CLI 모델 절차 — 생성기 .py, 빌드(Windows·리눅스 bpy), [validate], AO 정점색, 각도 매끈, 결정적 재빌드, glb, 썸네일. Triggers: 모델 만들기, 블렌더, glb, 생성기, AO, 모델 수정, /blender-model. NOT: design-works, design-barn.
---

# Blender CLI 모델 절차 (→ glb)

출처: Farmdefense `blender-model`(2026-12-03 이식). FBX·Unity 임포트 부분 제거, 출력 = glb. 모델 **내용**은 `design-works`·`design-barn`.

## 0. 상태
- `tools/Blender/common/` = Farmdefense 공용 모듈을 glb용으로 바꾼 것(배치 0, 2026-12-03): `export.export_glb`(GLB, +Y Up, 모디파이어 적용, Shape Key 포함, 정점색 = 배치 7부터 활성 색 속성 `ACTIVE` → §0-1, 출력 `models/`) · `run_generator`가 glb로 내보냄 · `check_glb.py`(완성 glb 겹친 면 검사) · `vertex_tint` 기본 끔(Unity 셰이더용이었음)
- 이름 규칙(`naming.py`): `<item>` / `<item>_<part>` (영문·숫자·밑줄, 대소문자 자유). 파일명 = `run_generator` 첫 인자 → `models/<item>.glb` (소문자 권장)
- 색 = `common/palette.py` (이 프로젝트 색으로 교체됨, 런타임 색은 `src/config.js`가 같은 값)
- **축 확인됨** (`generators/calibration.py` → `tools/shot/calibration.html`): 크기 그대로(1 m = 1), 바닥 z0 → y0, Blender −Y(정면) → Three.js **+Z**, +X → +X
- Blender = 4.5.12 LTS. 경로 순서: `$env:YEAROFFARMING_BLENDER_EXE` → `tools/Blender/blender.local.json`(gitignore, `.example` 복사) → `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`.

## 0-1. 배치 7 파이프라인 (wt-c `e7a3143`·`799a604`·`e27a51b`, 계획서 §4 wt-c)
- **정점색 = 굽힌 AO** (`common/shading.py bake_vertex_color`, c1·c2): 코너 FLOAT_COLOR 속성 `Col` 하나(선형 회색) → glb `COLOR_0` → GLTFLoader가 재질 `vertexColors` 켬 = 바탕색 × AO. AO = BVH 반구 레이 16개 + 지면(z 0) 가림 · 세기 0.55 · 바닥값 0.42 · 지면 접촉 0.72배 → 모델 높이의 12 %(0.05~0.6 m)에서 1 · 선택 `tint`(면별 회색 흔들림, `tint_scale` 1/m)·`optional`(가끔만 보이는 부품 = 남을 가리지 않음, 헛간 상태 부품·문짝)·`extra`. `export_all_vertex_colors=False` → `Col` 없는 메시는 `COLOR_0` 없음(가짜 흰 채널 없음). 발광은 안 건드림
  - **한 export 안 메시는 전부 `Col`이 있거나 전부 없어야 함**(validate 검사) — Three.js `mergeGeometries`(12월 헛간 재질별 합침·허브 문)가 같은 속성을 요구
  - 런타임 `src/loader.js rgbVertexColor`: Blender가 내보낸 VEC4(정규화 ushort) → Float32 VEC3로 한 번(캐시 원본에서). 정점색 glb 재질을 색 속성 없는 새 지오메트리에 쓰면 검게 그려짐 → **`m03_seed`는 `ao=False`**(무대가 새싹 지오메트리를 색 없이 복사). **`door`도 AO 없음**(허브가 재질별로 합침)
- **각도 매끈** (c3, `smooth_by_angle`): 모든 면 smooth + 두 면 사이 40° 넘는 간선·열린 가장자리 = sharp(10각 원통까지 둥글게, 상자 모서리·45° 모따기는 각 유지). 부품별 예외 `smooth_overrides`(m03_sprout: 둥근 줄기 + 날카로운 잎맥). validate가 smooth 없거나 sharp 없는 메시를 실패로
- **뒤집힌 닫힌 부품 바로잡기** `generator.orient_islands`(부피 음수인 닫힌 섬 뒤집기 — 뒤집힌 면은 AO에서 "다른 부품 안"으로 어둡게 구워짐)
- **결정적 재빌드** (`e27a51b`): `canonical_order`(정점 = 반올림 위치·이웃·재질 순, 간선·면 정렬, 면의 첫 루프 = 가장 작은 정점 번호) + `quantize_positions`(1e-6 m 격자, Shape Key 포함) → 같은 생성기 = 같은 glb 바이트(6모델 6회 연속 동일). 생성 뒤 정점 번호로 접근하는 생성기는 `finalize_single(..., sort_verts=False)`(m03_seed — Shape Key·잎맥 쌍)
- **`run_generator` 새 인자**: `smooth_angle`(기본 40, None = 평평) · `smooth_overrides` · `ao`·`ao_opts` · `required_nodes`·`required_materials`·`max_materials`·`shape_keys`·`max_total_tris`(→ `validate.validate_export`: 런타임이 `getObjectByName`으로 찾는 이름이 재빌드 뒤에도 있는지, 재질 수 상한 = draw call) · `morph_normals`(Shape Key 법선도 — 펴지는 잎 조명)
- **썸네일** (c5, `common/thumbs.py`): `YEAROFFARMING_THUMB=1`이면 export 뒤 `tools/Blender/out/thumbs/<item>.png`(앞 3/4 직교, 320 px, 바탕색 × `Col`). Blender exe = Workbench, GL 없는 리눅스 bpy = Cycles CPU 12샘플(`YEAROFFARMING_THUMB_ENGINE`으로 강제)
- **리눅스 빌드** (Blender exe·PowerShell 없이): `BPY_PYTHON=<bpy 4.5.x 파이썬> tools/Blender/build_linux.sh [item ...]` → `run_bpy.py <item> [--thumb]`(factory settings·sys.path·runpy·실패 시 exit 1 = Windows `build_asset.ps1`과 같은 일), 썸네일 기본 켬(`THUMB=0` 끔). 출력은 Windows 경로와 같은 `models/<item>.glb`. 한 프로세스에 한 모델(bpy가 데이터블록을 남김)
- **배치 7 모델 (커밋 메시지 기준 tris)**: `m10_workbench` 500 → 2920(판자 상판·모따기·공구·반쯤 만든 상자, AO + 판자 틴트, bbox·`m10_light` 그대로, 상한 3000·재질 ≤ 6) · `m03_seed` 씨앗 80 → 288(매끈 + 솔기)·새싹 98 → 146(잎 12점 윤곽 + 잎맥 접힘, 모양 키 법선, 정점색 없음) · `m11_plow` 296 → 1280(굽은 볏·보습칼·쇠띠·볼트, 상한 2500) · `barn` AO(상태 부품·문짝은 남을 안 가림, 이름·재질 그대로, 재질 ≤ 29·전체 ≤ 8000) · `m11_oldcrop` AO만(이삭 뒤집힌 법선 바로잡음) · `m04_lantern` 모따기 기둥 + AO. 노드 이름·원점·배율은 안 바꿈(무대가 의존)

## 1. 시작 전에 정할 것 (없으면 질문)
| 정할 것 | 메모 |
|---|---|
| 쓰는 곳 | 어느 밭(mXX) / 헛간 / 공용(울타리·팻말) |
| 치수 | 미터 단위. 부채꼴 안에 들어가는지 (`design-overview` §2-3) |
| Origin | 땅에 놓이는 것 = 바닥면 중심(z 0) · 도는 부품 = 회전축 |
| tri 예산 | 밭 오브젝트 ≤ 5,000 / 헛간 ≤ 8,000 (초안 — 웹 성능 기준, 필요하면 조정) |
| 재질 | Principled BSDF만, 색 = `common/palette.py` 상수 (새 색은 팔레트에 먼저) |
| 이름 규칙 | 런타임이 이름으로 찾는 부품 = `<item>_<part>` (예: `barn_door_L`, `m03_sprout`) |
| 애니메이션 | Shape Key(새싹·작물 성장) 또는 런타임 회전 |

## 2. 순서
1. 생성기 `tools/Blender/generators/<snake_case>.py` — 상단 docstring(쓰는 곳·Origin·축·Run 줄), `from common.generator import ...`, 기하 = `common/geo.py`(모따기 상자 = `detail.chamfer_box`), 불리언 없음. `run_generator`에 런타임이 찾는 이름 `required_nodes`, 재질 상한 `max_materials`, AO 여부(§0-1 — 합치거나 색 없이 복사되는 모델은 `ao=False`)
2. 빌드: Windows `powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item <name>`(전부 = `tools/Blender/build_all.sh`) · 리눅스 bpy `BPY_PYTHON=… tools/Blender/build_linux.sh <name>`
3. 검증 줄: exit 0 + `[validate] ... tris` · `dimensions` · `smooth by angle` · `vertex color 'Col' (AO)`(ao일 때) · `all checks passed` · **`overlap 0`** · `[export] wrote models/<name>.glb` (+ `[thumb]`). `[VALIDATION FAILED]`이면 파일을 안 씀
4. Three.js에서 로드 확인(`python tools/shot/shot.py`, 보정 예시 = `tools/shot/calibration.html`) — 방향(앞), 크기, 땅에 닿음, 재질 색
5. 다시 빌드해서 내용이 같은데 바이트만 바뀐 glb는 커밋에서 되돌림 (내가 바꾼 모델만). 배치 7 결정적 재빌드 뒤로는 같은 생성기면 바이트가 같아야 정상 — 바뀌면 생성기에 비결정 요소(해시 순서·`random` 시드 없음)가 들어온 것

## 3. 가이드 PDF 체크리스트 (수업 Ch.2)
- 불필요 메시·중복 제거 · Apply All Transforms · Principled BSDF만(복잡한 셰이더 노드 X) · UV 확인 · 정면·원점·실제 크기 확인 · glTF 2.0 Binary(.glb) · +Y Up · Shape Keys / Animation 체크

## 4. 자주 틀리는 것 (Farmdefense 함정 중 glb에도 해당)
- **겹친 면(z-fighting)**: 같은 평면·같은 방향 면 두 장 → `common/overlap.py` 자동 해결, `overlap 0`이어야 병합
- **exit 0인데 실패**: `--python-exit-code 1` 인자를 지우지 말 것
- **BMesh 정점 참조가 조용히 무효**: create_icosphere/cone·레이어 추가 뒤 옛 `BMVert` 참조 금지
- **bevel 뒤 정점 목록은 죽은 정점**: 칠하기·흔들기는 bevel 전에
- **원뿔 노멀이 안쪽**: `detail.chamfer_cylinder` 사용(노멀 재계산 먼저)
- **Git Bash에서 `C:/…:x` 인자가 바뀜**: `MSYS2_ARG_CONV_EXCL="*"` 또는 PowerShell
- Blender가 없는 환경(클라우드)에서는 생성기만 쓰고 glb는 못 만든다 — 빌드 안 한 것을 검증됨으로 보고하지 않음, 자리표시 도형 유지. 단 bpy 파이썬 모듈이 있으면 `build_linux.sh`로 빌드 가능(배치 7)
- **bevel 결과 순서는 실행마다 다름**(메모리 주소 해시) → `canonical_order` 없이 내보내면 같은 생성기도 glb 바이트·삼각 분할이 바뀜 (배치 7)
- **정점색 glb 재질 + 색 없는 지오메트리 = 검게** (loader.js 주석) — 무대가 glb 재질을 다른 지오메트리에 쓰면 그 모델은 `ao=False`

## 5. 보고
생성기·glb 이름 · tris/예산 · 치수 · Origin · 재질 · 이름 붙은 부품 · Shape Key · `[validate]`·overlap 결과 · Three.js 로드 스크린샷

<!-- provenance: Farmdefense blender-model (2026-12-03 이식) · 배치 7 wt-c 커밋 e7a3143·799a604·e27a51b / synced_date: 2026-12-11 (배치 8 hub: 배치 7 Blender 파이프라인 따라잡기) -->
