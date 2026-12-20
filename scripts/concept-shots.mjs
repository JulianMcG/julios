// Preview only: a screenshot of the Featured row for each card concept.
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.SHOTS_BASE || 'http://localhost:4173';
fs.mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist'] });
for (const [vw, vh, tag] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: tag === 'phone' ? 2 : 1.25 });
  await ctx.addInitScript(() => { try { localStorage.setItem('julios-welcomed', '1'); for (const k of ['welcome', 'welcomed', 'seen-welcome']) localStorage.setItem(k, '1'); } catch {} });
  const page = await ctx.newPage();
  for (const concept of ['a', 'c', 's1', 's3', 's2', 's4', 's5', 's6']) {
    for (const games of ['banners', 'today']) {
      if (tag === 'phone' && games === 'today') continue;
      await page.goto(`${BASE}/?concept=${concept}&games=${games}`, { waitUntil: 'networkidle' }).catch(() => {});
      await page.waitForSelector('.flow-card.on img.flow-bg', { timeout: 15000 }).catch(() => {});
      // hold the row still on its first card
      await page.hover('.flow-stage').catch(() => {});
      await page.waitForTimeout(2500);
      const box = await page.locator('.flow').boundingBox();
      const clip = box ? { x: 0, y: Math.max(0, box.y - 10), width: vw, height: Math.min(box.height + 30, vh) } : undefined;
      await page.screenshot({ path: `shots/${tag}-${concept}-${games}.png`, clip });
      console.log('shot', tag, concept, games);
    }
  }
  await ctx.close();
}
await browser.close();
