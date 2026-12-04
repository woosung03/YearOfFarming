"""헤드리스 스크린샷 + 콘솔 에러 검사 (CLAUDE.md §5).

로컬 http 서버를 띄우고 Playwright(설치된 Edge → 없으면 Chrome → 번들 chromium)로
index.html?shot 을 열어 INTRO·SELECT 각 달·FIELD 각 달을 찍는다.
콘솔 error / 페이지 예외 / 실패한 요청이 하나라도 있으면 exit 1.

준비 (한 번):  pip install playwright
실행 (저장소 루트):
  python tools/shot/shot.py                 # intro + select 8 + field 8 + calibration
  python tools/shot/shot.py --only select --months 3 9
  python tools/shot/shot.py --flow          # 실제 입력으로 입구→INTRO→SELECT→DROP→FIELD→RISE 흐름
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


def launch(p):
    args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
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
        settle(page)
        page.screenshot(path=str(OUT / f"{name}.png"))
        print(f"  shot {name}")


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
    """실제 입력 흐름: 입구 → INTRO → SELECT → 회전 → DROP → FIELD → 4월 랜턴 두 개 호버(도장) → SWITCH → RISE.
    intro_mid는 시간 기준, drop_mid는 카메라가 SELECT·FIELD 높이 중간을 지날 때."""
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
    mid_y = page.evaluate("(() => { const c = window.__yof.ctx(4).config.camera; return (c.select.y + c.field.eyeY) / 2; })()")
    page.wait_for_function(f"window.__yof.state !== 'DROP' || window.__yof.cam[1] < {mid_y}", timeout=120000)
    page.screenshot(path=str(OUT / "flow_4_drop_mid.png"))
    wait_state(page, "FIELD")
    settle(page, 600)
    page.screenshot(path=str(OUT / "flow_5_field_m04.png"))
    # 4월 = 랜턴 두 개를 차례로 호버 → 둘 다 켜 보면 도장 (works/m04.js). 착지 뒤 ctx.view로 나무 앞까지 다가가므로
    # 카메라가 config.w04.view 높이까지 내려와 멈춘 뒤 랜턴 좌표(config.w04.lanternPos·lanternHitY)를 화면으로 옮겨 마우스를 올림
    view_y = page.evaluate("(() => { const v = window.__yof.ctx(4).config.w04.view; return v.target[1] + v.height + 1; })()")
    page.wait_for_function(f"window.__yof.cam[1] < {view_y}", timeout=120000)
    wait_still(page)
    for i in (0, 1):
        pt = page.evaluate(f"(() => {{ const c = window.__yof.ctx(4).config.w04; const p = c.lanternPos[{i}]; return window.__yof.project(4, [p[0], c.lanternHitY, p[2]]); }})()")
        page.mouse.move(pt[0], pt[1])
        page.wait_for_function(f"document.querySelector('#card') && document.querySelector('#card').innerText.includes('({i + 1} / 2)')", timeout=120000)
    try:
        page.wait_for_function("document.querySelector('#stamps li.stamped')", timeout=120000)
    except Exception:  # noqa: BLE001 - reported below as a flow error
        pass
    page.mouse.move(VIEW["width"] / 2, VIEW["height"] - 20)
    settle(page, 400)
    page.screenshot(path=str(OUT / "flow_6_field_lanterns.png"))
    page.wait_for_function("!window.__yof.busy", timeout=120000)
    page.keyboard.press("ArrowRight")
    wait_state(page, "SWITCH")
    wait_state(page, "FIELD")
    page.screenshot(path=str(OUT / "flow_7_switch_m05.png"))
    page.keyboard.press("Escape")
    wait_state(page, "RISE")
    wait_state(page, "SELECT")
    page.screenshot(path=str(OUT / "flow_8_rise_select_m05.png"))
    stamps = page.eval_on_selector_all("#stamps li.stamped", "els => els.map(e => e.dataset.month)")
    print(f"  flow stamped months: {stamps}  (expect ['4'])")
    if stamps != ["4"]:
        errors.append(f"flow: stamp after hovering both 4월 lanterns = {stamps}, expected ['4']")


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
    ap.add_argument("--only", choices=["intro", "select", "field", "calibration"])
    ap.add_argument("--months", type=int, nargs="*", default=MONTHS)
    ap.add_argument("--flow", action="store_true")
    ap.add_argument("--base", help="로컬 서버 대신 이 주소를 검사 (예: 배포된 GitHub Pages)")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)

    httpd, base = (None, a.base.rstrip("/")) if a.base else serve()
    errors = []
    try:
        with sync_playwright() as p:
            browser = launch(p)
            print(f"browser: {browser.browser_type.name} {browser.version}")
            page = browser.new_page(viewport=VIEW)
            attach_log(page, errors)
            try:
                if a.flow:
                    run_flow(page, base, errors)
                else:
                    if a.only in (None, "intro", "select", "field"):
                        run_states(page, base, a.only, a.months, errors)
                    if a.only in (None, "calibration"):
                        run_calibration(page, base, errors)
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
