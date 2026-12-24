# Cuts Julio (public/games/julios-chess/julio.webp: the logo, public/logo.png, cropped to
# x 662..859, y 28..402, with the L of the wordmark that peeks in at the bottom left removed) into three layers for the animated Julio
# in Julio's Chess: the back of his can, his head (with a body under it, hidden in the can
# until he rises), and the front of the can. Run from the repo root:
#   python3 scripts/julio-voice/julio-layers.py
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, math
D = 'public/games/julios-chess/'
src = Image.open(D + 'julio.webp').convert('RGBA'); a = np.array(src).astype(np.float32)
H, W = a.shape[:2]
R, G, B, A = [a[..., i] for i in range(4)]
CX, CY, RX, RY = 99.0, 133.0, 96.0, 20.5          # the can's opening (an ellipse)
front = lambda x: CY + RY * math.sqrt(max(0, 1 - ((x - CX) / RX) ** 2))
back = lambda x: CY - RY * math.sqrt(max(0, 1 - ((x - CX) / RX) ** 2))
yellow = (A > 60) & (R > 110) & (R - B > 60)
for x in range(W): yellow[int(front(x)) - 1:, x] = False
# his eyes and shadows aren't yellow: below the hair, he's solid from his left edge to his right
head = yellow.copy()
for y in range(36, H):
    xs = np.where(yellow[y])[0]
    if len(xs) > 8: head[y, xs.min():xs.max() + 1] = True
head = np.array(Image.fromarray(np.where(head, 255, 0).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
for x in range(W): head[int(front(x)) - 1:, x] = False
# the head layer, 270 tall: the face, then a body going down into the can
HH, EXT = 160, 110
out = np.zeros((HH + EXT, W, 4), np.float32)
out[:HH] = np.where(head[:HH, :, None], a[:HH], 0)
# (the logo's edges run red; pull them toward his orange so the cut-out doesn't show a red ring)
red = (out[..., 0] - out[..., 1] > 55) & (out[..., 3] > 0)
out[..., 1] = np.where(red, np.maximum(out[..., 1], out[..., 0] * 0.66), out[..., 1])
row = 147
cols = [x for x in range(W) if yellow[row, x]]
x0, x1 = min(cols), max(cols)
for x in range(x0, x1 + 1):
    ys = np.where(head[:HH, x])[0]
    ly = int(ys.max()) if len(ys) else row
    base = a[min(ly - 2, H - 1), x].copy()
    if not (base[0] - base[2] > 60): base = np.array([214, 170, 24, 255], np.float32)
    for y in range(ly - 1, HH + EXT):
        k = max(0, (y - ly) / (HH + EXT - ly))
        c = base.copy(); c[:3] *= (1 - 0.3 * k); c[3] = 255
        e = min(x - x0, x1 - x)
        if e < 5: c[:3] *= 0.72 + 0.056 * e
        out[y, x] = c
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(D + 'julio-head.webp', lossless=True)
# the front of the can: everything below the lip
fr = a.copy()
for x in range(W): fr[:int(front(x)) - 1, x] = 0
Image.fromarray(fr.astype(np.uint8)).save(D + 'julio-can-front.webp', lossless=True)
# the back of the can: the rim behind him, and a dark inside where he was
bk = a.copy()
for x in range(W): bk[int(front(x)) - 1:, x] = 0
# behind his head the can's inside (the back rim and the inner wall) is hidden: rebuild it from
# the columns just beside him, stretched to fit the opening at each column, blended left to right
rows = range(int(CY - RY) - 6, int(CY + RY) + 2)
cols = [x for x in range(W) if any(head[y, x] for y in rows)]
xl, xr = max(0, min(cols) - 2), min(W - 1, max(cols) + 2)
def sample(xref, x, y):
    k = (y - (back(x) - 3)) / ((front(x) - back(x)) + 3)
    yy = (back(xref) - 3) + k * ((front(xref) - back(xref)) + 3)
    y0 = int(math.floor(yy)); f = yy - y0
    return a[y0, xref] * (1 - f) + a[min(H - 1, y0 + 1), xref] * f
for x in range(xl + 1, xr):
    t = (x - xl) / (xr - xl)
    for y in range(int(back(x)) - 4, int(front(x)) - 1):
        c = sample(xl, x, y) * (1 - t) + sample(xr, x, y) * t
        bk[y, x] = c
for x in range(W): bk[:max(0, int(back(x)) - 4), x, 3] = 0   # (nothing of his edges left above the rim)
Image.fromarray(bk.clip(0, 255).astype(np.uint8)).save(D + 'julio-can-back.webp', lossless=True)
print('body', x0, x1)
