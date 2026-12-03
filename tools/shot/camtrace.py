"""카메라 궤적 그래프 (design-camera 전환 곡선이 매끄러운지 확인용).

tools/shot/camtrace.html 이 src/camera.js director를 렌더링 없이 1/60초씩 돌린 궤적을 받아
높이 y · 시선 pitch · 이동 속도(m/s) · 시선 회전 속도(°/s)를 시간축 그래프 PNG로 그린다.
상태 구간은 배경색, 효과음 훅(swoop·land)은 눈금. 곡선이 매끄러우면 속도 그래프가 0에서 출발해
종 모양으로 0에 도착하고 꺾임·톱니가 없다. 헤드리스 스크린샷은 프레임이 느려 리듬은 이걸로 본다.

실행 (저장소 루트):  python tools/shot/camtrace.py            # flow skip drag orbit 전부
                     python tools/shot/camtrace.py flow
  flow  = INTRO → SELECT 회전 → DROP → SWITCH → RISE
  skip  = INTRO 2초 뒤 클릭 단축
  drag  = SELECT 드래그 플릭 → 스냅
  orbit = 궤도 카메라를 돌려 둔 채 SWITCH · RISE (출발 연속성)
출력: tools/shot/out/camtrace_<scenario>.png + 구간별 최고 속도·출발/도착 속도·프레임 튐 요약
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
W, H, PAD = 1600, 1000, 60
ST = 6  # sample index of state
MOVING = ("INTRO", "DROP", "RISE", "SWITCH")


def derive(S, dt):
    """프레임별 이동 속도(m/s)와 시선 회전 속도(°/s)."""
    def fwd(s):
        p, y = math.radians(s[4]), math.radians(s[5])
        return (math.cos(p) * math.sin(y), -math.sin(p), -math.cos(p) * math.cos(y))
    speed, ang = [0.0], [0.0]
    for a, b in zip(S, S[1:]):
        speed.append(math.dist(a[1:4], b[1:4]) / dt)
        fa, fb = fwd(a), fwd(b)
        dot = max(-1.0, min(1.0, sum(x * y for x, y in zip(fa, fb))))
        ang.append(math.degrees(math.acos(dot)) / dt)
    return speed, ang


def plot(trace, path):
    S = trace["samples"]
    speed, ang = derive(S, trace["dt"])
    t1 = S[-1][0] or 1
    ymax = max(s[2] for s in S) * 1.05
    # 눈금은 전환 구간 기준 (jump·궤도 순간이동 프레임은 위로 잘림)
    moving = [k for k, s in enumerate(S) if s[ST] in MOVING] or range(len(S))
    vmax = max(max(speed[k] for k in moving) * 1.1, 1)
    amax = max(max(ang[k] for k in moving) * 1.1, 1)
    speed = [min(v, vmax) for v in speed]
    ang = [min(v, amax) for v in ang]
    img = Image.new("RGB", (W, H), (24, 24, 24))
    d = ImageDraw.Draw(img)
    X = lambda t: PAD + (W - 2 * PAD) * t / t1  # noqa: E731
    panels = [  # (이름, 값 목록, 최소, 최대, 위, 아래, 색)
        (f"y (m)  max {ymax / 1.05:.0f}", [s[2] for s in S], 0, ymax, 40, 300, (240, 220, 120)),
        ("pitch (deg)", [s[4] for s in S], -10, 95, 330, 520, (130, 200, 255)),
        (f"speed (m/s)  max {vmax / 1.1:.0f}", speed, 0, vmax, 550, 760, (240, 140, 140)),
        (f"view turn (deg/s)  max {amax / 1.1:.0f}", ang, 0, amax, 790, 970, (140, 240, 160)),
    ]
    for i in range(len(S) - 1):
        d.rectangle([X(S[i][0]), 30, X(S[i + 1][0]) + 1, H - 25], fill=STATE_COL.get(S[i][ST], (40, 40, 40)))
    prev = None
    for s in S:
        if s[ST] != prev:
            d.text((X(s[0]) + 3, 12), s[ST], fill=(230, 230, 230))
            prev = s[ST]
    for name, vals, lo, hi, top, bot, col in panels:
        d.line([PAD, bot, W - PAD, bot], fill=(90, 90, 90))
        d.text((6, top), name, fill=col)
        pts = [(X(s[0]), bot - (bot - top) * (v - lo) / (hi - lo)) for s, v in zip(S, vals)]
        d.line(pts, fill=col, width=2)
    for t, name, info in trace["events"]:
        if name.startswith("sfx:"):
            c = (120, 255, 255) if name == "sfx:swoop" else (255, 170, 60)
            d.line([X(t), 30, X(t), 40], fill=c, width=2)
    for k in range(int(t1) + 1):
        d.text((X(k) - 4, H - 20), f"{k}s", fill=(160, 160, 160))
    d.text((W - 420, H - 20), "ticks: cyan=swoop  orange=land", fill=(180, 180, 180))
    img.save(path)


def segments(S, speed, ang, dt):
    """상태 구간별: 길이, 최고 속도, 출발·도착 속도, 최고 시선 회전, 최대 가속도 변화(튐)."""
    out = []
    i = 0
    while i < len(S):
        st = S[i][ST]
        j = i
        while j + 1 < len(S) and S[j + 1][ST] == st:
            j += 1
        if st in MOVING and j > i + 2:
            v = speed[i:j + 2] if j + 1 < len(S) else speed[i:j + 1]
            acc = [(b - a) / dt for a, b in zip(v, v[1:])]
            jerk = max((abs(b - a) for a, b in zip(acc, acc[1:])), default=0)
            out.append((st, S[i][0], S[j][0] - S[i][0] + dt, max(v), v[1], v[-1],
                        max(ang[i:j + 2]), jerk))
        i = j + 1
    return out


def main():
    scenarios = sys.argv[1:] or ["flow", "skip", "drag", "orbit"]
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
                S = tr["samples"]
                print(f"  {sc}: {len(S)} samples, {S[-1][0]:.2f}s -> {out.name}")
                if sc == "drag":  # SELECT 카메라 = polar(h, -back) → heading = atan2(-x, z)
                    hs = [math.degrees(math.atan2(-s_[1], s_[3])) for s_ in S[::6]]
                    print("     heading(deg) every 0.1s:", " ".join(f"{h:.0f}" for h in hs))
                speed, ang = derive(S, tr["dt"])
                for st, t0, dur, vmax, v0, v1, amax, jerk in segments(S, speed, ang, tr["dt"]):
                    print(f"     {st:6s} t={t0:5.2f}s dur {dur:4.2f}s  speed max {vmax:6.1f} m/s"
                          f"  first/last frame {v0:5.2f}/{v1:5.2f}  turn max {amax:5.1f} deg/s"
                          f"  max d(accel)/frame {jerk:6.1f}")
                moving = [k for k in range(1, len(S)) if S[k][ST] in MOVING and S[k - 1][ST] in MOVING]
                if moving:
                    worst = max(moving, key=lambda k: speed[k])
                    print(f"     max frame step in transitions {speed[worst] * tr['dt']:.2f} m"
                          f" at {S[worst][0]:.2f}s ({S[worst][ST]})")
            browser.close()
    finally:
        httpd.shutdown()
    if errors:
        print("console errors:", *errors, sep="\n  ")
        sys.exit(1)
    print("console errors: 0")


if __name__ == "__main__":
    main()
