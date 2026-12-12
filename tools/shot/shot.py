"""헤드리스 스크린샷 + 콘솔 에러 검사 (CLAUDE.md §5).

로컬 http 서버를 띄우고 Playwright(설치된 Edge → 없으면 Chrome → 번들 chromium)로
index.html?shot 을 열어 INTRO·SELECT 각 달·FIELD 각 달을 찍는다.
콘솔 error / 페이지 예외 / 실패한 요청이 하나라도 있으면 exit 1.

준비 (한 번):  pip install playwright
실행 (저장소 루트):
  python tools/shot/shot.py                 # intro + select 8 + field 8 + door 8 + calibration
  python tools/shot/shot.py --only select --months 3 9
  python tools/shot/shot.py --flow          # 실제 입력으로 입구→INTRO→SELECT→DROP→무대→SWITCH→RISE 흐름
  python tools/shot/shot.py --perf --gpu    # 같은 표를 실제 GPU로 (fps·rd 판단용)
  python tools/shot/shot.py --perf          # 허브 + 무대마다 5초 fps·renderer.info 표 + 진입·이탈 반복 누수 검사
                                            #  → tools/shot/out/perf.json (헤드리스 fps는 참고값, 사용자 PC ?perf로 확인)
  python tools/shot/shot.py --base https://woosung03.github.io/YearOfFarming   # 배포본 검사

배치 7 (계획서 §2 H1–H6):
  --poster                  달마다 상호작용 스크립트(tools/shot/poster.js) 중간·끝 두 장 (시간 고정 ?shot&freeze&seed)
  --intro-ks 0 .25 .5 .75 1 달마다 이전 달 → 이 달 변화를 k별로 찍어 한 장으로 (intro_mXX.png)
  --size 1920x1080 --dpr 2  창 크기·픽셀 배율 (기본 1920x1080, 1)
  --save-baseline DIR       이번에 찍은 png를 DIR에 기준으로 저장
  --compare DIR             이번 png를 DIR 기준과 비교 → | shot | diff% | 표, out/compare_<shot>.png, out/contact.png
  --perf                    무대마다 idle(intro 뒤) + act(10월 놓아주기·11월 구획·12월 녹임) 창
  기준 저장 예: python tools/shot/shot.py --gpu --poster --save-baseline tools/shot/baseline_b7
출력: tools/shot/out/*.png (gitignore)
"""
import argparse
import functools
import http.server
import json
import shutil
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")  # cp932/cp949 콘솔에서 한글 출력

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / "out"
MONTHS = [3, 4, 5, 6, 9, 10, 11, 12]
VIEW = {"width": 1920, "height": 1080}
POSTER_JS = Path(__file__).resolve().parent / "poster.js"
FREEZE_Q = "shot&freeze&seed=7"   # 시간 고정 + Math.random 고정 (H1)
SHOTS = []                         # 이번 실행에서 찍은 png 이름 (기준 저장·비교용)


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class _Server(socketserver.ThreadingTCPServer):
    # 기본 listen 대기열 5 → 모듈 수십 개를 한꺼번에 받으면(다른 wt가 동시에 찍을 때 특히) ERR_CONNECTION_REFUSED
    request_queue_size = 128
    daemon_threads = True


def serve():
    handler = functools.partial(_Quiet, directory=str(ROOT))
    httpd = _Server(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}"


def launch(p, gpu=False):
    # 기본 = swiftshader(어느 PC나 같음). --gpu = 실제 GPU(d3d11) — 렌더 타깃 시뮬(12월 rd)이 CPU ms로 찍히지 않게 (배치 6 wt-c 제안)
    args = ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"] if gpu else \
        ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    for channel in ("msedge", "chrome", None):
        try:
            return p.chromium.launch(channel=channel, headless=True, args=args) if channel \
                else p.chromium.launch(headless=True, args=args)
        except Exception as e:  # noqa: BLE001 - try the next browser
            last = e
    raise last


def snap(page, name):
    page.screenshot(path=str(OUT / f"{name}.png"))
    SHOTS.append(name)
    print(f"  shot {name}")


def attach_log(page, errors):
    def on_console(msg):
        if msg.type == "error" and "failstage test" in msg.text:
            print("   ", "(의도된 실패) " + msg.text.splitlines()[0])
        elif msg.type == "error":
            errors.append(f"console: {msg.text}")
        elif msg.type == "warning" and ("THREE.WebGLProgram" in msg.text or "shader" in msg.text.lower()):
            errors.append(f"console warn: {msg.text.splitlines()[0]}")   # 셰이더 경고도 오류로 (H6)
        elif msg.text.startswith("[shot]"):
            print("   ", msg.text)
    page.on("console", on_console)
    page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))
    page.on("requestfailed", lambda req: errors.append(f"requestfailed: {req.url} {req.failure}"))
    page.on("response", lambda res: res.status >= 400 and errors.append(f"http {res.status}: {res.url}"))


def settle(page, ms=700):
    page.wait_for_timeout(ms)


def run_states(page, base, only, months, errors):
    page.goto(f"{base}/index.html?shot")
    page.wait_for_function("window.__yof && window.__yof.ready", timeout=90000)
    shots = []
    if only in (None, "intro"):
        shots.append(("intro", "ENTRY", 3))
    if only in (None, "select"):
        shots += [(f"select_m{m:02d}", "SELECT", m) for m in months]
    if only in (None, "field"):
        shots += [(f"field_m{m:02d}", "FIELD", m) for m in months]
    for name, state, m in shots:
        page.evaluate(f"window.__yof.goto('{state}', {m})")
        if state == "FIELD":   # 무대 load가 끝나야 FIELD
            page.wait_for_function(f"window.__yof.state === 'FIELD' && window.__yof.stageMonth === {m}", timeout=120000)
            if page.evaluate("window.__yof.introK") is not None:   # 이전 달 → 이 달: 착지 직후(이전 달)도 한 장, 변화가 끝난 뒤를 본 샷으로
                snap(page, f"{name}_from")
                page.wait_for_function("window.__yof.introK === null || window.__yof.introK >= 1", timeout=90000)
        settle(page)
        snap(page, name)
    if only in (None, "door"):
        # 문 진입: SELECT에서 Enter → 문이 열리고 덮개가 아직 옅을 때 (문 앞 눈높이) → 무대 착지까지 기다림
        for m in months:
            page.evaluate(f"window.__yof.goto('SELECT', {m})")
            settle(page, 300)
            page.keyboard.press("Enter")
            i = f"window.__yof.config.layout.months.indexOf({m})"
            page.wait_for_function(f"window.__yof.state !== 'DROP' || (window.__yof.doors[{i}] > 0.6 && window.__yof.veil < 0.25)", timeout=120000)
            snap(page, f"door_m{m:02d}")
            page.wait_for_function(f"window.__yof.state === 'FIELD' && window.__yof.stageMonth === {m}", timeout=120000)


def run_ending(page, base, errors):
    """구름 덮개(문 진입 중 덮개 ≈ 0.35) + 엔딩(도장 8개 → SELECT → 12월 쪽 새벽 + 문구) + 처음으로(R)"""
    page.goto(f"{base}/index.html?shot")
    page.wait_for_function("window.__yof && window.__yof.ready", timeout=90000)
    page.evaluate("window.__yof.goto('SELECT', 9)")
    settle(page, 300)
    page.keyboard.press("Enter")
    page.wait_for_function("window.__yof.veil > 0.35", timeout=120000)
    page.screenshot(path=str(OUT / "veil_clouds.png"))
    print("  shot veil_clouds")
    page.wait_for_function("window.__yof.state === 'FIELD'", timeout=120000)
    page.evaluate("window.__yof.goto('SELECT', 3); window.__yof.stampAll()")
    page.wait_for_function("window.__yof.ending.shown", timeout=180000)
    settle(page, 2500)
    page.screenshot(path=str(OUT / "ending.png"))
    print("  shot ending")
    page.keyboard.press("r")
    page.wait_for_function("window.__yof.state === 'ENTRY' && window.__yof.stampCount === 0 && !window.__yof.ending.active", timeout=30000)
    settle(page, 1500)
    page.screenshot(path=str(OUT / "ending_restart.png"))
    print("  shot ending_restart (state ENTRY, stamps 0)")


def wait_state(page, state, timeout=120000):
    # 헤드리스는 초당 2~5프레임(dt 0.1 상한) → 6초 INTRO가 실제 30초 넘게 걸릴 수 있음
    page.wait_for_function(f"window.__yof && window.__yof.state === '{state}'", timeout=timeout)
    settle(page, 400)


def wait_still(page, polls=3, timeout=60):
    """카메라가 polls번 연속(0.5 s 간격) 그대로일 때까지 (ctx.view 이동 끝)"""
    prev, same = None, 0
    for _ in range(int(timeout / 0.5)):
        cam = page.evaluate("window.__yof.cam")
        same = same + 1 if prev and max(abs(a - b) for a, b in zip(cam, prev)) < 1e-4 else 0
        if same >= polls:
            return
        prev = cam
        page.wait_for_timeout(500)


def run_flow(page, base, errors):
    """실제 입력 흐름 (C안): 입구 → INTRO → SELECT → 회전 → DROP(덮개·무대 로드) → 4월 무대 → 자리표시 큐브 클릭(도장)
    → SWITCH(5월 무대) → RISE → SELECT. drop_mid = 하강 중 덮개가 반쯤일 때."""
    page.goto(f"{base}/index.html?shot&flow")
    page.wait_for_function("window.__yof && window.__yof.ready", timeout=90000)
    settle(page, 800)
    page.screenshot(path=str(OUT / "flow_0_entry.png"))
    page.click("#entry")
    settle(page, 2000)
    page.screenshot(path=str(OUT / "flow_1_intro_mid.png"))
    wait_state(page, "SELECT")
    page.screenshot(path=str(OUT / "flow_2_select_m03.png"))
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")          # 배치 7 A9: 회전 중 Enter는 무시돼야 (문 사이로 하강하던 버그)
    st = page.evaluate("window.__yof.state")
    print(f"  flow: 회전 중 Enter 뒤 state = {st} (expect SELECT)")
    if st != "SELECT":
        errors.append(f"flow: Enter during rotation → state {st}, expected SELECT")
    page.wait_for_function("!window.__yof.busy", timeout=120000)
    settle(page, 300)
    page.screenshot(path=str(OUT / "flow_3_select_m04.png"))
    page.keyboard.press("Enter")
    page.wait_for_function("window.__yof.state !== 'DROP' || (window.__yof.doors[1] > 0.6 && window.__yof.veil < 0.25)", timeout=120000)
    page.screenshot(path=str(OUT / "flow_4_door_open.png"))
    page.wait_for_function("window.__yof.state !== 'DROP' || window.__yof.veil > 0.4", timeout=120000)
    page.screenshot(path=str(OUT / "flow_4_drop_veil.png"))
    page.wait_for_function("window.__yof.stageMonth === 4", timeout=120000)
    page.screenshot(path=str(OUT / "flow_4b_stage_slide.png"))
    wait_state(page, "FIELD")
    wait_still(page)
    page.screenshot(path=str(OUT / "flow_5_field_m04.png"))
    # 4월 무대 (배치 9): 달린 잎 뭉치를 차례로 스침 = 뭉치 drop.goal개 떨어지면 도장 (stages/m04.js stage.poster.next)
    for _ in range(80):
        st4 = page.evaluate("""() => { const s = window.__yof.poster(4) || {};
          return { stamped: !!s.stamped, pt: s.next ? window.__yof.project(4, s.next) : null }; }""")
        if st4["stamped"] or not st4["pt"]:
            break
        x, y = st4["pt"]
        page.mouse.move(x + 6, y + 3)
        page.mouse.move(x, y, steps=3)
        settle(page, 120)
    try:
        page.wait_for_function("document.querySelector('#stamps li.stamped')", timeout=30000)
    except Exception:  # noqa: BLE001 - reported below as a flow error
        pass
    settle(page, 600)
    page.screenshot(path=str(OUT / "flow_6_field_stamp.png"))
    page.wait_for_function("!window.__yof.busy", timeout=120000)
    page.keyboard.press("ArrowRight")
    wait_state(page, "SWITCH")
    page.wait_for_function("window.__yof.stageMonth === null", timeout=120000)
    page.screenshot(path=str(OUT / "flow_7a_switch_sky.png"))
    page.wait_for_function("window.__yof.state !== 'SWITCH' || (window.__yof.doors[2] > 0.6 && window.__yof.veil < 0.25)", timeout=120000)
    page.screenshot(path=str(OUT / "flow_7b_switch_door.png"))
    wait_state(page, "FIELD")
    wait_still(page)
    page.screenshot(path=str(OUT / "flow_7_switch_m05.png"))
    page.keyboard.press("Escape")
    wait_state(page, "RISE")
    page.wait_for_function("window.__yof.state !== 'RISE' || (window.__yof.stageMonth === null && window.__yof.veil < 0.05)", timeout=120000)
    page.screenshot(path=str(OUT / "flow_8a_rise_door.png"))
    wait_state(page, "SELECT")
    page.screenshot(path=str(OUT / "flow_8_rise_select_m05.png"))
    stamps = page.eval_on_selector_all("#stamps li.stamped", "els => els.map(e => e.dataset.month)")
    print(f"  flow stamped months: {stamps}  (expect ['4'])")
    if stamps != ["4"]:
        errors.append(f"flow: stamp after brushing 4월 leaf clumps = {stamps}, expected ['4']")


def measure(page, secs):
    page.evaluate("window.__yof.perf.reset()")
    page.wait_for_timeout(int(secs * 1000))
    return page.evaluate("window.__yof.perf.read()")


def run_perf(page, base, months, errors, secs=5.0, cycles=10):
    """성능 모드 (design-overview §2-7): 허브 + 무대마다 secs초 창 통계, 진입·이탈 cycles번 반복 누수 검사."""
    page.goto(f"{base}/index.html?shot&perf")
    page.wait_for_function("window.__yof && window.__yof.ready", timeout=90000)
    rows = []

    def hub(m):
        page.evaluate(f"window.__yof.goto('SELECT', {m})")
        page.wait_for_function("window.__yof.state === 'SELECT' && window.__yof.stageMonth === null", timeout=60000)

    def stage(m):
        page.evaluate(f"window.__yof.goto('FIELD', {m})")
        page.wait_for_function(f"window.__yof.state === 'FIELD' && window.__yof.stageMonth === {m}", timeout=120000)

    def after_intro():
        page.wait_for_function("window.__yof.introK === null || window.__yof.introK >= 1", timeout=120000)

    # act 창: 가장 무거운 순간 (계획서 H5) — 입력은 __yof.pointer (OrbitControls 거치지 않음)
    acts = {
        10: "(() => { const c = [innerWidth / 2, innerHeight / 2]; __yof.pointer('down', ...c, 1);"
            " setTimeout(() => __yof.pointer('up', ...c, 0), 3500); })()",
        11: "(() => { const A = __yof.config.stages[11].area; const W = A.cols * A.cell, H = A.rows * A.cell;"
            " const p = (u) => __yof.project(11, [A.x0 + u * W, 0, A.z0 + H * (0.5 + 0.3 * Math.sin(u * 8))]);"
            " let k = 0; const [ax, ay] = p(0); __yof.pointer('down', ax, ay, 1);"
            " const id = setInterval(() => { k++; const [x, y] = p(k / 60); __yof.pointer(k < 60 ? 'move' : 'up', x, y, k < 60 ? 1 : 0);"
            " if (k >= 60) clearInterval(id); }, 16); })()",
        12: "(() => { const P = __yof.config.stages[12].plot; const [x, y] = __yof.project(12, [P.cx, P.raise, P.cz]);"
            " __yof.pointer('down', x, y, 1); __yof.pointer('up', x, y, 0); })()",
    }
    act_wait = {10: 4000, 11: 1500, 12: 1500}

    hub(3)
    settle(page, 1500)
    rows.append({"scene": "hub", **measure(page, secs)})
    page.screenshot(path=str(OUT / "perf_hub.png"))
    for m in months:
        stage(m)
        after_intro()
        settle(page, 1000)
        rows.append({"scene": f"m{m:02d}", **measure(page, secs)})
        if m == months[0]:
            page.screenshot(path=str(OUT / f"perf_m{m:02d}.png"))
        if m in acts:
            page.evaluate(acts[m])
            settle(page, act_wait[m])
            rows.append({"scene": f"m{m:02d} act", **measure(page, secs)})
    pair = months[:2] or [3]
    for m in pair:              # 예열: 허브에서 그 달 쪽 날씨 등이 처음 보일 때 올라가는 지오메트리를 기준에 넣음
        stage(m)                #   (무대 땅 생성이 무거워 헤드리스 프레임이 드묾 → 허브에 1.5 s 머물러 처음 보이는 것까지 올림)
        settle(page, 300)
        hub(m)
        settle(page, 1500)
    hub(3)
    settle(page, 1000)
    base_mem = page.evaluate("window.__yof.perf.read()")
    for _ in range(cycles):
        for m in pair:
            stage(m)
            settle(page, 300)
            hub(m)
            settle(page, 300)
    hub(3)
    settle(page, 800)
    after = page.evaluate("window.__yof.perf.read()")
    leak = {"geometries": after["geometries"] - base_mem["geometries"], "textures": after["textures"] - base_mem["textures"]}

    b = page.evaluate("window.__yof.config.perf.budget")
    print("  | scene | fps | 최악 ms | draw | tri | geo | tex | 새 셰이더 | cpu ms |")
    print("  |---|---|---|---|---|---|---|---|---|")
    for r in rows:
        lim = b["hub"] if r["scene"] == "hub" else b["stage"]   # "mXX act" 줄도 무대 예산
        over = []
        if r["calls"] > lim["calls"]:
            over.append("draw")
        if r["triangles"] > lim["triangles"]:
            over.append("tri")
        cpu = ", ".join(f"{k} {v}" for k, v in r["cpu"].items()) or "-"
        print(f"  | {r['scene']} | {r['fps']} | {r['worstMs']} | {r['calls']} | {r['triangles']} | {r['geometries']} | {r['textures']} | {r.get('newPrograms', '-')} | {cpu} |"
              + (f"  ▲ {'/'.join(over)}" if over else ""))
        if over:
            errors.append(f"perf: {r['scene']} over budget ({', '.join(over)})")
    # 배치 8 §2: 느린 프레임 원인 — progs = 그 프레임에 새로 생긴 셰이더(컴파일), geo/tex = 첫 업로드, render = 그리기 ms, cpu = 무대 라벨
    for r in rows:
        for k in r.get("spikes", []):
            print(f"    spike {r['scene']} @{k['at']}s {k['ms']} ms (render {k['renderMs']}) progs {k['progs']:+d} geo {k['geo']:+d} tex {k['tex']:+d}"
                  f" draw {k['calls']}" + (f" cpu {k['cpu']}" if k['cpu'] else ""))
    print(f"  leak after {cycles} × enter/leave {months[:2]}: geometries {leak['geometries']:+d}, textures {leak['textures']:+d}"
          f"  (hub geo {base_mem['geometries']} → {after['geometries']}, tex {base_mem['textures']} → {after['textures']})")
    if leak["geometries"] > 0 or leak["textures"] > 0:
        errors.append(f"perf: leak geometries {leak['geometries']:+d} textures {leak['textures']:+d}")
    (OUT / "perf.json").write_text(json.dumps({"rows": rows, "leak": leak, "base": base_mem, "after": after}, ensure_ascii=False, indent=1), encoding="utf-8")


def run_failstage(page, base, errors, month=9):
    """배치 7 A11: 무대 로드 실패 → 안내(토스트) 후 SELECT 복귀"""
    page.goto(f"{base}/index.html?shot&failstage={month}")
    page.wait_for_function("window.__yof && window.__yof.ready", timeout=90000)
    page.evaluate(f"window.__yof.goto('SELECT', {month})")
    settle(page, 300)
    page.keyboard.press("Enter")
    page.wait_for_function("document.querySelector('.ui-toast.show')", timeout=120000)
    snap(page, "failstage_toast")
    page.wait_for_function("window.__yof.state === 'SELECT' && !window.__yof.busy", timeout=120000)
    snap(page, "failstage_back")
    print(f"  failstage m{month}: 안내 뒤 SELECT 복귀")


def run_calibration(page, base, errors):
    page.goto(f"{base}/tools/shot/calibration.html")
    page.wait_for_function("window.__cal !== undefined", timeout=30000)
    result = page.evaluate("window.__cal")
    page.screenshot(path=str(OUT / "calibration.png"))
    print(f"  calibration: {json.dumps(result)}")
    if not result.get("ok"):
        errors.append(f"calibration check failed: {result}")


def open_frozen(page, base, extra=""):
    page.goto(f"{base}/index.html?{FREEZE_Q}{extra}")
    page.wait_for_function("window.__yof && window.__yof.ready && window.__yof.freeze", timeout=90000)
    page.add_script_tag(path=str(POSTER_JS))
    page.wait_for_function("window.__yofPoster", timeout=10000)


def run_poster(page, base, months, errors, extra="", suffix=""):
    """H3: 달마다 상호작용 중간·끝 (poster.js, 시간 고정). 같은 명령 = 같은 화면 (H1)."""
    open_frozen(page, base, extra)
    for m in months:
        page.evaluate(f"() => {{ window.__yofPoster.run({m}, 'pause'); }}")
        while True:
            page.wait_for_function("window.__yofPoster.waiting || window.__yofPoster.done", timeout=600000)
            name = page.evaluate("window.__yofPoster.waiting")
            if not name:
                break
            snap(page, f"poster_m{m:02d}_{name}{suffix}")
            page.evaluate("window.__yofPoster.resume()")
        err = page.evaluate("window.__yofPoster.error")
        log = page.evaluate("window.__yofPoster.log")
        print(f"   m{m:02d}: " + ", ".join(f"{e['name']} t={e['t']:.1f}s" for e in log))
        if err:
            errors.append(f"poster m{m:02d}: {err}")


def run_ab(page, base, months, offs, errors):
    """배치 8 진단: 포스터를 ?off= 스위치마다 다시 찍어 장면별로 한 장 (out/ab_mXX_<장면>.png, 칸 = 끈 것 · 'none' = 다 켬)."""
    from PIL import Image, ImageDraw
    variants = ["none"] + offs
    for v in variants:
        print(f"  [ab] off={v}")
        run_poster(page, base, months, errors, "" if v == "none" else f"&off={v}", f"__ab_{v}")
    for m in months:
        names = sorted({f.name.split("__ab_")[0] for f in OUT.glob(f"poster_m{m:02d}_*__ab_none.png")})
        for n in names:
            ims = [(v, OUT / f"{n}__ab_{v}.png") for v in variants]
            ims = [(v, Image.open(f).convert("RGB")) for v, f in ims if f.exists()]
            if not ims:
                continue
            w, h = ims[0][1].size
            tw = w // 2
            th = h * tw // w
            cols = 3
            rows = (len(ims) + cols - 1) // cols
            sheet = Image.new("RGB", (tw * cols, (th + 28) * rows), "black")
            d = ImageDraw.Draw(sheet)
            for i, (v, im) in enumerate(ims):
                x, y = (i % cols) * tw, (i // cols) * (th + 28)
                sheet.paste(im.resize((tw, th)), (x, y + 28))
                d.text((x + 8, y + 6), "all on" if v == "none" else f"off={v}", fill="white")
            out = OUT / f"ab_{n.replace('poster_', '')}.png"
            sheet.save(out)
            print(f"   {out.name} ({len(ims)}칸)")


def run_intro_ks(page, base, months, ks, errors):
    """H4: 이전 달 → 이 달 변화를 introK별로 찍어 달마다 한 장 (out/intro_mXX.png). 3월은 intro 없음."""
    from PIL import Image
    open_frozen(page, base)
    for m in months:
        page.evaluate(f"window.__yof.goto('FIELD', {m})")
        page.evaluate(f"window.__yof.until(() => __yof.state === 'FIELD' && __yof.stageMonth === {m} && !__yof.busy, {{ max: 120 }})")
        if page.evaluate("window.__yof.introK") is None:
            print(f"   m{m:02d}: intro 없음")
            continue
        frames = []
        for k in ks:
            page.evaluate(f"window.__yof.until(() => __yof.introK >= {k}, {{ max: 40, stepSec: 1 / 60 }})")
            name = f"intro_m{m:02d}_k{int(round(k * 100)):03d}"
            snap(page, name)
            frames.append(OUT / f"{name}.png")
        ims = [Image.open(f) for f in frames]
        w, h = ims[0].size
        tw = w // 3
        th = h * tw // w
        sheet = Image.new("RGB", (tw * len(ims), th), "black")
        for i, im in enumerate(ims):
            sheet.paste(im.convert("RGB").resize((tw, th)), (i * tw, 0))
        sheet.save(OUT / f"intro_m{m:02d}.png")
        print(f"   intro_m{m:02d}.png ({len(ims)}칸)")


def save_baseline(dirpath):
    d = Path(dirpath)
    d.mkdir(parents=True, exist_ok=True)
    for name in SHOTS:
        shutil.copy2(OUT / f"{name}.png", d / f"{name}.png")
    print(f"baseline: {len(SHOTS)}장 → {d}")


def compare(dirpath, thresh=8):
    """H2: 이번 png vs 기준. 픽셀 최대 채널 차가 thresh보다 큰 비율 = diff%. 기준 | 지금 | 차이 열지도 몽타주."""
    from PIL import Image, ImageChops
    d = Path(dirpath)
    rows, tiles = [], []
    for name in SHOTS:
        ref = d / f"{name}.png"
        if not ref.exists():
            rows.append((name, None))
            continue
        a = Image.open(ref).convert("RGB")
        b = Image.open(OUT / f"{name}.png").convert("RGB")
        if a.size != b.size:
            b = b.resize(a.size)
        diff = ImageChops.difference(a, b)
        mx = Image.eval(diff.split()[0], lambda v: v)
        for ch in diff.split()[1:]:
            mx = ImageChops.lighter(mx, ch)
        hist = mx.histogram()
        changed = sum(hist[thresh + 1:])
        pct = 100 * changed / (a.size[0] * a.size[1])
        rows.append((name, pct))
        heat = mx.point(lambda v: 0 if v <= thresh else min(255, 64 + v * 4))
        heat = Image.merge("RGB", (heat, Image.new("L", a.size, 0), Image.new("L", a.size, 0)))
        heat = Image.blend(b, heat, 0.6)
        w, h = a.size
        tw, th = w // 3, h // 3
        trip = Image.new("RGB", (tw * 3, th), "black")
        for i, im in enumerate((a, b, heat)):
            trip.paste(im.resize((tw, th)), (i * tw, 0))
        trip.save(OUT / f"compare_{name}.png")
        tiles.append(trip)
    if tiles:
        tw, th = tiles[0].size
        sheet = Image.new("RGB", (tw, th * len(tiles)), "black")
        for i, t in enumerate(tiles):
            sheet.paste(t.resize((tw, th)), (0, i * th))
        cw = 1500
        sheet.resize((cw, sheet.size[1] * cw // tw)).save(OUT / "contact.png")
    print("  | shot | diff% |")
    print("  |---|---|")
    for name, pct in rows:
        print(f"  | {name} | {'기준 없음' if pct is None else f'{pct:.2f}'} |")
    (OUT / "compare.json").write_text(json.dumps(dict(rows), ensure_ascii=False, indent=1), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["intro", "select", "field", "door", "calibration", "ending", "failstage"])
    ap.add_argument("--months", type=int, nargs="*", default=MONTHS)
    ap.add_argument("--flow", action="store_true")
    ap.add_argument("--perf", action="store_true")
    ap.add_argument("--gpu", action="store_true", help="swiftshader 대신 실제 GPU(d3d11)로 — --perf 수치용")
    ap.add_argument("--base", help="로컬 서버 대신 이 주소를 검사 (예: 배포된 GitHub Pages)")
    ap.add_argument("--poster", action="store_true", help="달마다 상호작용 중간·끝 (시간 고정)")
    ap.add_argument("--ab", nargs="+", metavar="OFF", help="배치 8 진단: --poster를 ?off=OFF마다 다시 찍어 한 장으로 (예: --ab heatpass warm stepped lod warmdraw)")
    ap.add_argument("--intro-ks", type=float, nargs="+", help="introK 값들 (예: 0 .25 .5 .75 1)")
    ap.add_argument("--size", default="1920x1080", help="창 크기 WxH")
    ap.add_argument("--dpr", type=float, default=1, help="devicePixelRatio")
    ap.add_argument("--save-baseline", metavar="DIR")
    ap.add_argument("--compare", metavar="DIR")
    a = ap.parse_args()
    w, h = (int(v) for v in a.size.lower().split("x"))
    VIEW.update(width=w, height=h)
    OUT.mkdir(parents=True, exist_ok=True)

    httpd, base = (None, a.base.rstrip("/")) if a.base else serve()
    errors = []
    try:
        with sync_playwright() as p:
            browser = launch(p, a.gpu)
            print(f"browser: {browser.browser_type.name} {browser.version}")
            page = browser.new_page(viewport=VIEW, device_scale_factor=a.dpr)
            attach_log(page, errors)
            try:
                if a.flow:
                    run_flow(page, base, errors)
                elif a.poster or a.intro_ks:
                    if a.poster and a.ab:
                        run_ab(page, base, a.months, a.ab, errors)
                    elif a.poster:
                        run_poster(page, base, a.months, errors)
                    if a.intro_ks:
                        run_intro_ks(page, base, a.months, a.intro_ks, errors)
                elif a.perf:
                    run_perf(page, base, a.months, errors)
                else:
                    if a.only in (None, "intro", "select", "field", "door"):
                        run_states(page, base, a.only, a.months, errors)
                    if a.only in (None, "calibration"):
                        run_calibration(page, base, errors)
                    if a.only in (None, "ending"):
                        run_ending(page, base, errors)
                    if a.only in (None, "failstage"):
                        run_failstage(page, base, errors)
            except Exception as e:  # noqa: BLE001 - report timeout together with the console errors that caused it
                errors.append(f"aborted: {type(e).__name__}: {str(e).splitlines()[0]}")
            browser.close()
    finally:
        if httpd:
            httpd.shutdown()

    if a.save_baseline:
        save_baseline(a.save_baseline)
    if a.compare:
        compare(a.compare)
    print(f"out: {OUT}")
    if errors:
        print(f"console errors: {len(errors)}")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("console errors: 0")


if __name__ == "__main__":
    main()
