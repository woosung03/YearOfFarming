---
name: blender-model
description: >-
  한해 농사 Blender CLI 모델 절차 — 생성기 .py, 빌드, [validate], 겹친 면 검사, glb 내보내기, Three.js 로드 확인. Triggers: 모델 만들기, 블렌더, 로우폴리, glb, 생성기, 모델 수정, /blender-model. NOT: design-works, design-barn.
---

# Blender CLI 모델 절차 (→ glb)

출처: Farmdefense `blender-model`(2026-12-03 이식). FBX·Unity 임포트 부분 제거, 출력 = glb. 모델 **내용**은 `design-works`·`design-barn`.

## 0. 상태
- `tools/Blender/common/` = Farmdefense 공용 모듈을 glb용으로 바꾼 것(배치 0, 2026-12-03): `export.export_glb`(GLB, +Y Up, 모디파이어 적용, Shape Key 포함, 버텍스 컬러 끔, 출력 `models/`) · `run_generator`가 glb로 내보냄 · `check_glb.py`(완성 glb 겹친 면 검사) · `vertex_tint` 기본 끔(Unity 셰이더용이었음)
- 이름 규칙(`naming.py`): `<item>` / `<item>_<part>` (영문·숫자·밑줄, 대소문자 자유). 파일명 = `run_generator` 첫 인자 → `models/<item>.glb` (소문자 권장)
- 색 = `common/palette.py` (이 프로젝트 색으로 교체됨, 런타임 색은 `src/config.js`가 같은 값)
- **축 확인됨** (`generators/calibration.py` → `tools/shot/calibration.html`): 크기 그대로(1 m = 1), 바닥 z0 → y0, Blender −Y(정면) → Three.js **+Z**, +X → +X
- Blender = 4.5.12 LTS. 경로 순서: `$env:YEAROFFARMING_BLENDER_EXE` → `tools/Blender/blender.local.json`(gitignore, `.example` 복사) → `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`.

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
1. 생성기 `tools/Blender/generators/<snake_case>.py` — 상단 docstring(쓰는 곳·Origin·축·Run 줄), `from common.generator import ...`, 기하 = `common/geo.py`, 불리언 없음
2. 빌드: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item <name>`
3. 검증 줄: exit 0 + `[validate] ... tris` · `dimensions` · `all checks passed` · **`overlap 0`** · `[export] wrote models/<name>.glb`. `[VALIDATION FAILED]`이면 파일을 안 씀
4. Three.js에서 로드 확인(`python tools/shot/shot.py`, 보정 예시 = `tools/shot/calibration.html`) — 방향(앞), 크기, 땅에 닿음, 재질 색
5. 다시 빌드해서 내용이 같은데 바이트만 바뀐 glb는 커밋에서 되돌림 (내가 바꾼 모델만)

## 3. 가이드 PDF 체크리스트 (수업 Ch.2)
- 불필요 메시·중복 제거 · Apply All Transforms · Principled BSDF만(복잡한 셰이더 노드 X) · UV 확인 · 정면·원점·실제 크기 확인 · glTF 2.0 Binary(.glb) · +Y Up · Shape Keys / Animation 체크

## 4. 자주 틀리는 것 (Farmdefense 함정 중 glb에도 해당)
- **겹친 면(z-fighting)**: 같은 평면·같은 방향 면 두 장 → `common/overlap.py` 자동 해결, `overlap 0`이어야 병합
- **exit 0인데 실패**: `--python-exit-code 1` 인자를 지우지 말 것
- **BMesh 정점 참조가 조용히 무효**: create_icosphere/cone·레이어 추가 뒤 옛 `BMVert` 참조 금지
- **bevel 뒤 정점 목록은 죽은 정점**: 칠하기·흔들기는 bevel 전에
- **원뿔 노멀이 안쪽**: `detail.chamfer_cylinder` 사용(노멀 재계산 먼저)
- **Git Bash에서 `C:/…:x` 인자가 바뀜**: `MSYS2_ARG_CONV_EXCL="*"` 또는 PowerShell
- Blender가 없는 환경(클라우드)에서는 생성기만 쓰고 glb는 못 만든다 — 빌드 안 한 것을 검증됨으로 보고하지 않음, 자리표시 도형 유지

## 5. 보고
생성기·glb 이름 · tris/예산 · 치수 · Origin · 재질 · 이름 붙은 부품 · Shape Key · `[validate]`·overlap 결과 · Three.js 로드 스크린샷
