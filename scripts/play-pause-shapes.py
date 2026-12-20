# Prints the pause and play shapes used in src/player/playPauseShapes.js (as JSON, to paste in).
# Usage: node -e "import('@lisse/core/path').then(m => console.log(m.generatePath(3.4, 17, { radius: 1.7, smoothing: 0.6 })))" > capsule.txt
#        python3 scripts/play-pause-shapes.py capsule.txt 2.6

import math, re, sys, json

N = 48

def cubic(p0, p1, p2, p3, n=24):
    out = []
    for i in range(1, n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3*p0[0] + 3*mt*mt*t*p1[0] + 3*mt*t*t*p2[0] + t**3*p3[0]
        y = mt**3*p0[1] + 3*mt*mt*t*p1[1] + 3*mt*t*t*p2[1] + t**3*p3[1]
        out.append((x, y))
    return out

def arc(p0, rx, ry, phi, fa, fs, p1, n=24):
    # endpoint -> center (SVG spec F.6.5), phi = 0 here
    x1, y1 = p0; x2, y2 = p1
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = dx, dy
    lam = (x1p**2) / rx**2 + (y1p**2) / ry**2
    if lam > 1:
        rx *= math.sqrt(lam); ry *= math.sqrt(lam)
    num = rx*rx*ry*ry - rx*rx*y1p*y1p - ry*ry*x1p*x1p
    den = rx*rx*y1p*y1p + ry*ry*x1p*x1p
    co = math.sqrt(max(0, num / den)) * (-1 if fa == fs else 1)
    cxp, cyp = co * rx * y1p / ry, -co * ry * x1p / rx
    cx, cy = cxp + (x1 + x2) / 2, cyp + (y1 + y2) / 2
    def ang(ux, uy, vx, vy):
        a = math.atan2(ux*vy - uy*vx, ux*vx + uy*vy)
        return a
    t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not fs and dt > 0: dt -= 2 * math.pi
    if fs and dt < 0: dt += 2 * math.pi
    return [(cx + rx * math.cos(t1 + dt * i / n), cy + ry * math.sin(t1 + dt * i / n)) for i in range(1, n + 1)]

def parse(d):
    toks = re.findall(r'[MmCcAaLlZz]|-?\d*\.?\d+', d)
    i = 0; cur = (0, 0); pts = []; cmd = None
    def num():
        nonlocal i
        v = float(toks[i]); i += 1; return v
    while i < len(toks):
        if re.match(r'[A-Za-z]', toks[i]):
            cmd = toks[i]; i += 1
        if cmd == 'M':
            cur = (num(), num()); pts.append(cur)
        elif cmd == 'L':
            cur = (num(), num()); pts.append(cur)
        elif cmd == 'c':
            a = [num() for _ in range(6)]
            p1 = (cur[0]+a[0], cur[1]+a[1]); p2 = (cur[0]+a[2], cur[1]+a[3]); p3 = (cur[0]+a[4], cur[1]+a[5])
            pts += cubic(cur, p1, p2, p3); cur = p3
        elif cmd == 'a':
            rx, ry, phi, fa, fs, x, y = [num() for _ in range(7)]
            p1 = (cur[0]+x, cur[1]+y)
            pts += arc(cur, rx, ry, phi, int(fa), int(fs), p1); cur = p1
        elif cmd in 'Zz':
            pass
    return pts

def area(p):
    return sum(p[i][0]*p[(i+1)%len(p)][1] - p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))) / 2

def resample(p, n=N):
    # closed polyline -> n points evenly spaced, starting at the top-left-most point, clockwise on screen
    if area(p) < 0: p = p[::-1]
    # dedupe
    q = [p[0]]
    for pt in p[1:]:
        if math.dist(pt, q[-1]) > 1e-6: q.append(pt)
    if math.dist(q[0], q[-1]) < 1e-6: q.pop()
    s = min(range(len(q)), key=lambda k: (q[k][0] + q[k][1]))
    q = q[s:] + q[:s]
    q.append(q[0])
    seg = [math.dist(q[k], q[k+1]) for k in range(len(q)-1)]
    total = sum(seg)
    out = []; k = 0; acc = 0
    for j in range(n):
        target = total * j / n
        while acc + seg[k] < target:
            acc += seg[k]; k += 1
        t = (target - acc) / seg[k] if seg[k] else 0
        out.append((q[k][0] + (q[k+1][0]-q[k][0])*t, q[k][1] + (q[k+1][1]-q[k][1])*t))
    return out

def rounded_poly(verts, r, n=16):
    # fillet every corner with radius r
    out = []
    m = len(verts)
    for i in range(m):
        p0, p1, p2 = verts[i-1], verts[i], verts[(i+1) % m]
        v1 = ((p0[0]-p1[0]), (p0[1]-p1[1])); v2 = ((p2[0]-p1[0]), (p2[1]-p1[1]))
        l1, l2 = math.hypot(*v1), math.hypot(*v2)
        u1 = (v1[0]/l1, v1[1]/l1); u2 = (v2[0]/l2, v2[1]/l2)
        cosA = u1[0]*u2[0] + u1[1]*u2[1]
        A = math.acos(max(-1, min(1, cosA)))
        t = r / math.tan(A/2)
        a = (p1[0]+u1[0]*t, p1[1]+u1[1]*t); b = (p1[0]+u2[0]*t, p1[1]+u2[1]*t)
        bis = (u1[0]+u2[0], u1[1]+u2[1]); bl = math.hypot(*bis); bis = (bis[0]/bl, bis[1]/bl)
        c = (p1[0]+bis[0]*r/math.sin(A/2), p1[1]+bis[1]*r/math.sin(A/2))
        a0 = math.atan2(a[1]-c[1], a[0]-c[0]); a1 = math.atan2(b[1]-c[1], b[0]-c[0])
        da = a1 - a0
        while da > math.pi: da -= 2*math.pi
        while da < -math.pi: da += 2*math.pi
        for j in range(n + 1):
            ang = a0 + da * j / n
            out.append((c[0] + r*math.cos(ang), c[1] + r*math.sin(ang)))
    return out

def clip(poly, keep):
    # Sutherland-Hodgman against one vertical line; keep(x) -> bool, and line x0
    x0, side = keep
    def inside(p): return p[0] <= x0 if side == 'left' else p[0] >= x0
    out = []
    for i in range(len(poly)):
        a, b = poly[i-1], poly[i]
        if inside(b):
            if not inside(a):
                t = (x0 - a[0]) / (b[0] - a[0]); out.append((x0, a[1] + (b[1]-a[1])*t))
            out.append(b)
        elif inside(a):
            t = (x0 - a[0]) / (b[0] - a[0]); out.append((x0, a[1] + (b[1]-a[1])*t))
    return out

def fmt(p):
    return 'M' + 'L'.join(f'{x:.2f} {y:.2f}'.replace('.00', '') for x, y in p) + 'Z'

cap = parse(open(sys.argv[1]).read())
bar = resample(cap)
left = [(x + 5.8, y + 3.5) for x, y in bar]
right = [(x + 14.8, y + 3.5) for x, y in bar]

# play: a triangle with well rounded corners (visual extent about x 5.6–19.6, y 4–20),
# cut down its middle; the halves overlap a little so no seam shows between them
r = float(sys.argv[2]) if len(sys.argv) > 2 else 2.6
tri = rounded_poly([(5.9, 3.2), (21.0, 12.0), (5.9, 20.8)], r)
xs = [p[0] for p in tri]; ys = [p[1] for p in tri]
X0, X1, Y0, Y1 = 5.1, 20.1, 3.5, 20.5
tri = [(X0 + (x - min(xs)) * (X1 - X0) / (max(xs) - min(xs)), Y0 + (y - min(ys)) * (Y1 - Y0) / (max(ys) - min(ys))) for x, y in tri]
xs = [p[0] for p in tri]; ys = [p[1] for p in tri]
mid = (min(xs) + max(xs)) / 2
lh = resample(clip(tri, (mid + 0.2, 'left')))
rh = resample(clip(tri, (mid - 0.2, 'right')))
print(json.dumps({'extent': [round(min(xs), 2), round(max(xs), 2), round(min(ys), 2), round(max(ys), 2)],
                  'pause': [fmt(left), fmt(right)], 'play': [fmt(lh), fmt(rh)]}, indent=1))
