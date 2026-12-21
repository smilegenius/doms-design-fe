# Splits order-to-pay.png (5760 x 3240) into overlapping tiles no larger than 2048 px a side,
# because Google Slides shrinks any single image to 2048 px when it converts a deck,
# then lays the tiles edge to edge on one 16:9 slide in order-to-pay.pptx.
# Needs python-pptx:  PYTHONPATH=<dir with python-pptx> python3 tile_pptx.py
import os, subprocess, tempfile
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
from pptx import Presentation
from pptx.util import Emu
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'order-to-pay.png')
W, H, COLS, ROWS, PAD = 5760, 3240, 3, 2, 8
SW, SH = 12192000, 6858000
p = Presentation(); p.slide_width, p.slide_height = Emu(SW), Emu(SH)
s = p.slides.add_slide(p.slide_layouts[6])
tmp = tempfile.mkdtemp()
tw, th = W // COLS, H // ROWS
for r in range(ROWS):
    for c in range(COLS):
        x0, y0 = max(0, c * tw - PAD), max(0, r * th - PAD)
        x1, y1 = min(W, (c + 1) * tw + PAD), min(H, (r + 1) * th + PAD)
        out = os.path.join(tmp, f't{r}{c}.png')
        # Exact pixel crop: show the PNG at 1:1 behind a window the tile's size and screenshot it.
        page = os.path.join(tmp, f't{r}{c}.html')
        open(page, 'w').write(f'<html><body style="margin:0;overflow:hidden"><img src="file://{SRC}" style="display:block;width:{W}px;height:{H}px;margin:{-y0}px 0 0 {-x0}px"></body></html>')
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', f'--window-size={x1 - x0},{y1 - y0}', '--allow-file-access-from-files', f'--screenshot={out}', 'file://' + page], check=True, capture_output=True)
        s.shapes.add_picture(out, Emu(round(x0 * SW / W)), Emu(round(y0 * SH / H)), Emu(round((x1 - x0) * SW / W)), Emu(round((y1 - y0) * SH / H)))
p.save(os.path.join(HERE, 'order-to-pay.pptx'))
print('order-to-pay.pptx written')
