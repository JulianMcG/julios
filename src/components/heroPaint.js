// Paints one header wall into a picture. Shared by the background worker
// (heroPaint.worker.js) and the main-thread fallback, so both look the same.
//
// wall: { period, height, step, tile, gap, blur, veil, scale, tiles: [{ r, c, src }] }
// makeCanvas(w, h) → canvas;  toBlob(canvas) → Promise<Blob>

// Some browsers (Safari) ignore canvas blur filters; test once and fall back to
// a smooth shrink-and-grow blur there.
let filterWorks;
function canFilter(makeCanvas) {
  if (filterWorks !== undefined) return filterWorks;
  try {
    const c = makeCanvas(9, 1), g = c.getContext('2d');
    g.filter = 'blur(2px)';
    g.fillStyle = '#fff';
    g.fillRect(4, 0, 1, 1);
    filterWorks = g.getImageData(1, 0, 1, 1).data[3] > 0;
  } catch { filterWorks = false; }
  return filterWorks;
}

function softBlur(makeCanvas, src, px) {
  // shrink then grow twice: close to a gaussian blur of about px pixels
  const f = Math.max(1, px * 0.9);
  const w = Math.max(1, Math.round(src.width / f)), h = Math.max(1, Math.round(src.height / f));
  const small = makeCanvas(w, h), s = small.getContext('2d');
  s.imageSmoothingQuality = 'high';
  s.drawImage(src, 0, 0, w, h);
  const out = makeCanvas(src.width, src.height), o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  o.drawImage(small, 0, 0, src.width, src.height);
  return out;
}

export const loadIcon = async (src, size) => {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    // decode straight to the size it's drawn at: far less memory and work than 350px originals
    return await createImageBitmap(await res.blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
  } catch { return null; }
};

export async function paintWall(wall, makeCanvas, toBlob) {
  const k = wall.scale;
  const pad = Math.ceil(wall.blur * 3);             // room for the blur to spread past the edges
  const W = wall.period, H = wall.height;
  const size = Math.max(1, Math.round(wall.tile * k));
  const icons = new Map(await Promise.all([...new Set(wall.tiles.map((t) => t.src))].map(async (s) => [s, await loadIcon(s, size)])));

  const flat = makeCanvas(Math.round((W + pad * 2) * k), Math.round((H + pad * 2) * k));
  const g = flat.getContext('2d');
  g.scale(k, k);
  g.translate(pad, pad);
  const radius = wall.tile * 0.067;
  for (const t of wall.tiles) {
    const im = icons.get(t.src);
    // drawn one period either side too, so the blur wraps around the seam
    for (const shift of [-W, 0, W]) {
      const x = t.c * wall.step + wall.gap / 2 + shift, y = t.r * wall.step + wall.gap / 2;
      if (x > W + pad || x + wall.tile < -pad) continue;
      g.save();
      g.beginPath();
      g.roundRect(x, y, wall.tile, wall.tile, radius);
      g.clip();
      g.fillStyle = wall.light ? '#ffffff' : '#1a1a20';
      g.fillRect(x, y, wall.tile, wall.tile);
      if (im) g.drawImage(im, x, y, wall.tile, wall.tile);
      g.fillStyle = `rgba(${wall.light ? '245, 245, 247' : '16, 17, 21'}, ${wall.veil})`;   // depth: a veil of the page colour
      g.fillRect(x, y, wall.tile, wall.tile);
      if (wall.vivid && im) {
        // a pale veil washes colour out. Keep the veil's lightness (the depth,
        // and the calm), but take the hue and saturation back from the icon
        g.globalCompositeOperation = 'color';
        if (canFilter(makeCanvas)) g.filter = 'saturate(1.5)';
        g.drawImage(im, x, y, wall.tile, wall.tile);
        g.filter = 'none';
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
      // the same 10% white inner stroke as the game cards
      g.beginPath();
      g.roundRect(x + 0.5, y + 0.5, wall.tile - 1, wall.tile - 1, radius);
      g.strokeStyle = wall.light ? 'rgba(20, 21, 26, 0.06)' : 'rgba(255, 255, 255, 0.1)';
      g.lineWidth = 1;
      g.stroke();
    }
  }
  icons.forEach((im) => im?.close?.());

  let blurred = flat;
  if (wall.blur > 0 && !canFilter(makeCanvas)) blurred = softBlur(makeCanvas, flat, wall.blur * k);
  const out = makeCanvas(Math.round(W * k), Math.round(H * k));
  const o = out.getContext('2d');
  const filters = [];
  if (wall.blur > 0 && blurred === flat) filters.push(`blur(${wall.blur * k}px)`);
  if (wall.saturate != null && canFilter(makeCanvas)) filters.push(`saturate(${wall.saturate})`);
  if (filters.length) o.filter = filters.join(' ');
  o.drawImage(blurred, -pad * k, -pad * k);
  return toBlob(out);
}
