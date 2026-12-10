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
출력: tools/shot/out/*.png (gitignore)
"""
import argparse
import functools
import http.server
import json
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
VIEW = {"width": 1280, "height": 720}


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


def attach_log(page, errors):
    def on_console(msg):
        if msg.type == "error":
            errors.append(f"console: {msg.text}")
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
                page.screenshot(path=str(OUT / f"{name}_from.png"))
                print(f"  shot {name}_from")
                page.wait_for_function("window.__yof.introK === null || window.__yof.introK >= 1", timeout=90000)
        settle(page)
        page.screenshot(path=str(OUT / f"{name}.png"))
        print(f"  shot {name}")
    if only in (None, "door"):
        # 문 진입: SELECT에서 Enter → 문이 열리고 덮개가 아직 옅을 때 (문 앞 눈높이) → 무대 착지까지 기다림
        for m in months:
            page.evaluate(f"window.__yof.goto('SELECT', {m})")
            settle(page, 300)
            page.keyboard.press("Enter")
            i = f"window.__yof.config.layout.months.indexOf({m})"
            page.wait_for_function(f"window.__yof.state !== 'DROP' || (window.__yof.doors[{i}] > 0.6 && window.__yof.veil < 0.25)", timeout=120000)
            page.screenshot(path=str(OUT / f"door_m{m:02d}.png"))
            print(f"  shot door_m{m:02d}")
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
    # 4월 무대: 등불 둘에 차례로 마우스를 올림 = 도장 (stages/m04.js, CONFIG.stages[4].lanterns)
    pts = page.evaluate("""() => { const L = window.__yof.config.stages[4].lanterns;
      return L.pos.map(([x, z]) => window.__yof.project(4, [x, L.hitY * L.scale, z])); }""")
    for pt in pts:
        page.mouse.move(pt[0], pt[1])
        settle(page, 5000)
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
        errors.append(f"flow: stamp after hovering 4월 lanterns = {stamps}, expected ['4']")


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

    hub(3)
    settle(page, 1500)
    rows.append({"scene": "hub", **measure(page, secs)})
    page.screenshot(path=str(OUT / "perf_hub.png"))
    for m in months:
        stage(m)
        settle(page, 1000)
        rows.append({"scene": f"m{m:02d}", **measure(page, secs)})
        if m == months[0]:
            page.screenshot(path=str(OUT / f"perf_m{m:02d}.png"))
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
    print("  | scene | fps | 최악 ms | draw | tri | geo | tex | cpu ms |")
    print("  |---|---|---|---|---|---|---|---|")
    for r in rows:
        lim = b["hub"] if r["scene"] == "hub" else b["stage"]
        over = []
        if r["calls"] > lim["calls"]:
            over.append("draw")
        if r["triangles"] > lim["triangles"]:
            over.append("tri")
        cpu = ", ".join(f"{k} {v}" for k, v in r["cpu"].items()) or "-"
        print(f"  | {r['scene']} | {r['fps']} | {r['worstMs']} | {r['calls']} | {r['triangles']} | {r['geometries']} | {r['textures']} | {cpu} |"
              + (f"  ▲ {'/'.join(over)}" if over else ""))
        if over:
            errors.append(f"perf: {r['scene']} over budget ({', '.join(over)})")
    print(f"  leak after {cycles} × enter/leave {months[:2]}: geometries {leak['geometries']:+d}, textures {leak['textures']:+d}"
          f"  (hub geo {base_mem['geometries']} → {after['geometries']}, tex {base_mem['textures']} → {after['textures']})")
    if leak["geometries"] > 0 or leak["textures"] > 0:
        errors.append(f"perf: leak geometries {leak['geometries']:+d} textures {leak['textures']:+d}")
    (OUT / "perf.json").write_text(json.dumps({"rows": rows, "leak": leak, "base": base_mem, "after": after}, ensure_ascii=False, indent=1), encoding="utf-8")


def run_calibration(page, base, errors):
    page.goto(f"{base}/tools/shot/calibration.html")
    page.wait_for_function("window.__cal !== undefined", timeout=30000)
    result = page.evaluate("window.__cal")
    page.screenshot(path=str(OUT / "calibration.png"))
    print(f"  calibration: {json.dumps(result)}")
    if not result.get("ok"):
        errors.append(f"calibration check failed: {result}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["intro", "select", "field", "door", "calibration", "ending"])
    ap.add_argument("--months", type=int, nargs="*", default=MONTHS)
    ap.add_argument("--flow", action="store_true")
    ap.add_argument("--perf", action="store_true")
    ap.add_argument("--gpu", action="store_true", help="swiftshader 대신 실제 GPU(d3d11)로 — --perf 수치용")
    ap.add_argument("--base", help="로컬 서버 대신 이 주소를 검사 (예: 배포된 GitHub Pages)")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)

    httpd, base = (None, a.base.rstrip("/")) if a.base else serve()
    errors = []
    try:
        with sync_playwright() as p:
            browser = launch(p, a.gpu)
            print(f"browser: {browser.browser_type.name} {browser.version}")
            page = browser.new_page(viewport=VIEW)
            attach_log(page, errors)
            try:
                if a.flow:
                    run_flow(page, base, errors)
                elif a.perf:
                    run_perf(page, base, a.months, errors)
                else:
                    if a.only in (None, "intro", "select", "field", "door"):
                        run_states(page, base, a.only, a.months, errors)
                    if a.only in (None, "calibration"):
                        run_calibration(page, base, errors)
                    if a.only in (None, "ending"):
                        run_ending(page, base, errors)
            except Exception as e:  # noqa: BLE001 - report timeout together with the console errors that caused it
                errors.append(f"aborted: {type(e).__name__}: {str(e).splitlines()[0]}")
            browser.close()
    finally:
        if httpd:
            httpd.shutdown()

    print(f"out: {OUT}")
    if errors:
        print(f"console errors: {len(errors)}")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("console errors: 0")


if __name__ == "__main__":
    main()
