"""카메라 궤적 그래프 (design-camera 연출 리듬 확인용).

tools/shot/camtrace.html 이 src/camera.js director를 렌더링 없이 1/60초씩 돌린 궤적을 받아
높이 y · 시선 pitch · 채도/블러를 시간축 그래프 PNG로 그린다. 상태 구간은 배경색, 효과음 훅은 눈금.
헤드리스 스크린샷은 프레임이 느려 0.2초 단계가 뭉개지므로 리듬은 이걸로 본다.

실행 (저장소 루트):  python tools/shot/camtrace.py            # flow skip drag 전부
                     python tools/shot/camtrace.py flow
출력: tools/shot/out/camtrace_<scenario>.png + 프레임 간 최대 이동량 요약
준비: pip install playwright pillow
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shot  # noqa: E402

STATE_COL = {
    "ENTRY": (60, 60, 60), "INTRO": (70, 60, 100), "SELECT": (50, 80, 60), "DROP": (110, 70, 50),
    "FIELD": (60, 90, 110), "RISE": (110, 100, 50), "SWITCH": (110, 60, 100),
}
W, H, PAD = 1600, 900, 60


def plot(trace, path):
    S = trace["samples"]
    t1 = S[-1][0] or 1
    img = Image.new("RGB", (W, H), (24, 24, 24))
    d = ImageDraw.Draw(img)
    X = lambda t: PAD + (W - 2 * PAD) * t / t1  # noqa: E731
    panels = [  # (이름, 값 함수, 최소, 최대, 위, 아래, 색)
        ("y (m, log)", lambda s: math.log10(max(s[2], 1)), 0, math.log10(340), 40, 420, (240, 220, 120)),
        ("pitch (deg)", lambda s: s[4], -10, 95, 450, 680, (130, 200, 255)),
        ("sat x100 / blur x20", lambda s: s[5] * 100, 0, 110, 710, 870, (240, 140, 140)),
    ]
    # 상태 배경
    for i in range(len(S) - 1):
        d.rectangle([X(S[i][0]), 30, X(S[i + 1][0]) + 1, H - 25], fill=STATE_COL.get(S[i][7], (40, 40, 40)))
    prev = None
    for i, s in enumerate(S):
        if s[7] != prev:
            d.text((X(s[0]) + 3, 12), s[7], fill=(230, 230, 230))
            prev = s[7]
    for name, f, lo, hi, top, bot, col in panels:
        d.line([PAD, bot, W - PAD, bot], fill=(90, 90, 90))
        d.text((6, top), name, fill=col)
        pts = [(X(s[0]), bot - (bot - top) * (f(s) - lo) / (hi - lo)) for s in S]
        d.line(pts, fill=col, width=2)
        if name.startswith("sat"):
            pts = [(X(s[0]), bot - (bot - top) * (s[6] * 20 - lo) / (hi - lo)) for s in S]
            d.line(pts, fill=(140, 240, 160), width=2)
    for y in (7, 18, 40, 70, 140, 320):  # 높이 눈금
        yy = 420 - 380 * math.log10(y) / math.log10(340)
        d.text((PAD - 34, yy - 6), str(y), fill=(160, 160, 160))
        d.line([PAD, yy, W - PAD, yy], fill=(70, 70, 70))
    for t, name, info in trace["events"]:
        if name.startswith("sfx:"):
            c = (255, 255, 255) if name == "sfx:whoosh" else (255, 170, 60) if name == "sfx:thud" else (120, 255, 255)
            d.line([X(t), 30, X(t), 40], fill=c, width=2)
    for k in range(int(t1) + 1):
        d.text((X(k) - 4, H - 20), f"{k}s", fill=(160, 160, 160))
    d.text((W - 520, H - 20), "ticks: white=whoosh  orange=thud  cyan=swoop/land", fill=(180, 180, 180))
    img.save(path)


def summary(trace):
    S = trace["samples"]
    worst = []
    for a, b in zip(S, S[1:]):
        step = math.dist(a[1:4], b[1:4])
        worst.append((step, b[0], a[2], b[2], b[7]))
    worst.sort(reverse=True)
    return worst[:5]


def main():
    scenarios = sys.argv[1:] or ["flow", "skip", "drag"]
    shot.OUT.mkdir(parents=True, exist_ok=True)
    httpd, base = shot.serve()
    errors = []
    try:
        with sync_playwright() as p:
            browser = shot.launch(p)
            page = browser.new_page()
            shot.attach_log(page, errors)
            for sc in scenarios:
                page.goto(f"{base}/tools/shot/camtrace.html?s={sc}")
                page.wait_for_function("window.__trace !== undefined", timeout=60000)
                tr = page.evaluate("window.__trace")
                out = shot.OUT / f"camtrace_{sc}.png"
                plot(tr, out)
                print(f"  {sc}: {len(tr['samples'])} samples, {tr['samples'][-1][0]:.2f}s -> {out.name}")
                if sc == "drag":  # SELECT 카메라 = polar(h, -dist) → heading = atan2(-x, z)
                    hs = [(s_[0], math.degrees(math.atan2(-s_[1], s_[3]))) for s_ in tr["samples"][::6]]
                    print("     heading(deg) every 0.1s:", " ".join(f"{h:.0f}" for _, h in hs))
                for step, t, y0, y1, st in summary(tr):
                    print(f"     max frame step {step:6.2f} m at {t:5.2f}s  y {y0:6.1f}->{y1:6.1f}  {st}")
            browser.close()
    finally:
        httpd.shutdown()
    if errors:
        print("console errors:", *errors, sep="\n  ")
        sys.exit(1)
    print("console errors: 0")


if __name__ == "__main__":
    main()
