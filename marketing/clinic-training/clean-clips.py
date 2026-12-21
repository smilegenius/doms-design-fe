"""Crops Clueso's black stage and glowing arc out of each source clip, frame by frame, so the app fills
the picture. When Clueso zooms in, the crop follows the zoom; title cards are left untouched.

  <venv with numpy + opencv-python-headless>/bin/python clean-clips.py [names...]

Reads source/hd/<name>.mp4 (1080p YouTube originals) or, if missing, source/<name>.mp4, and writes
source/clean/<name>.mp4 at 1920x1080, same length and frame times, so script.json cut seconds still apply.
"""
import os, sys, subprocess, json
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, HD, OUT = (os.path.join(HERE, 'source', d) for d in ('', 'hd', 'clean'))
os.makedirs(OUT, exist_ok=True)
W, H = 1920, 1080
BG = np.array([0xF8, 0xF6, 0xF4], np.uint8)   # BGR of #F4F6F8, the app's page background

def probe(f):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                   'stream=width,height', '-of', 'json', f])
    s = json.loads(out)['streams'][0]
    return s['width'], s['height']

def frames(f, w, h, scale=None):
    vf = ['-vf', f'scale={scale[0]}:{scale[1]}:flags=area,format=gray'] if scale else ['-vf', 'format=bgr24']
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f, *vf, '-r', '30', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    ch = 1 if scale else 3
    fw, fh = scale or (w, h)
    n = fw * fh * ch
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        yield np.frombuffer(b, np.uint8).reshape((fh, fw) if ch == 1 else (fh, fw, 3))

def bbox(g):
    """App window in a small grey frame: rows/columns that are mostly bright (the app is light UI; the stage is black)."""
    bright = g > 88
    rows = bright.mean(1) > 0.45
    if rows.sum() < g.shape[0] * 0.25: return None
    ys = np.where(rows)[0]
    # the longest run of app rows (skips the arc below the window)
    runs, s = [], ys[0]
    for a, b in zip(ys, ys[1:]):
        if b != a + 1: runs.append((s, a)); s = b
    runs.append((s, ys[-1]))
    y0, y1 = max(runs, key=lambda r: r[1] - r[0])
    cols = bright[y0:y1 + 1].mean(0) > 0.35
    xs = np.where(cols)[0]
    if len(xs) < g.shape[1] * 0.3: return None
    return [int(xs[0]), int(y0), int(xs[-1]) + 1, int(y1) + 1]

def smooth(boxes, n):
    """Median over 9 frames, then hold steady unless the box really moves (no jitter)."""
    out, held = [], None
    for i in range(n):
        win = [b for b in boxes[max(0, i - 4):i + 5] if b]
        if not win or boxes[i] is None: out.append(None); held = None; continue
        m = [int(np.median([b[k] for b in win])) for k in range(4)]
        if held and max(abs(a - b) for a, b in zip(m, held)) <= 3: m = held
        held = m; out.append(m)
    return out

def clean(name):
    src = os.path.join(HD, name) if os.path.exists(os.path.join(HD, name)) else os.path.join(SRC, name)
    w, h = probe(src)
    sw, sh = 480, 270
    boxes = [bbox(g) for g in frames(src, w, h, (sw, sh))]
    k = w / sw
    boxes = smooth(boxes, len(boxes))
    full = [0, 0, sw, sh]
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', os.path.join(OUT, name)],
                           stdin=subprocess.PIPE)
    stats = {'cropped': 0, 'full': 0}
    for i, f in enumerate(frames(src, w, h)):
        b = boxes[i] if i < len(boxes) else None
        if not b or b == full or (b[2] - b[0]) > sw - 4 and (b[3] - b[1]) > sh - 4:
            out = f if (w, h) == (W, H) else cv2.resize(f, (W, H), interpolation=cv2.INTER_LANCZOS4)
            stats['full'] += 1
        else:
            # a little inside the detected edge, so no dark border survives
            x0, y0, x1, y1 = (int(round(v * k)) for v in b)
            x0, y0, x1, y1 = x0 + 3, y0 + 3, x1 - 3, y1 - 3
            crop = f[y0:y1, x0:x1]
            s = min(W / crop.shape[1], H / crop.shape[0])
            nw, nh = round(crop.shape[1] * s), round(crop.shape[0] * s)
            r = cv2.resize(crop, (nw, nh), interpolation=cv2.INTER_LANCZOS4 if s > 1 else cv2.INTER_AREA)
            if s > 1.05:  # gentle unsharp mask to offset the upscale
                blur = cv2.GaussianBlur(r, (0, 0), 1.0)
                r = cv2.addWeighted(r, 1.35, blur, -0.35, 0)
            out = np.empty((H, W, 3), np.uint8); out[:] = BG
            ox, oy = (W - nw) // 2, (H - nh) // 2
            out[oy:oy + nh, ox:ox + nw] = r
            stats['cropped'] += 1
        enc.stdin.write(out.tobytes())
    enc.stdin.close(); enc.wait()
    print(name, stats, flush=True)

if __name__ == '__main__':
    names = sys.argv[1:] or sorted(f for f in os.listdir(SRC) if f.endswith('.mp4'))
    for n in names: clean(n)
