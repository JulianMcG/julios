// Paints the header walls away from the page, so loading them never stutters scrolling.
import { paintWall } from './heroPaint.js';

const makeCanvas = (w, h) => new OffscreenCanvas(w, h);
const toBlob = (c) => c.convertToBlob({ type: 'image/webp', quality: 0.9 });

self.onmessage = async (e) => {
  const { id, wall } = e.data;
  try {
    self.postMessage({ id, blob: await paintWall(wall, makeCanvas, toBlob) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
