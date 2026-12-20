import fs from 'node:fs';
import { chromium } from 'playwright';
const BASE = process.env.SHOTS_BASE || 'https://julios.games';
fs.mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((t) => { localStorage.setItem('julios-welcomed', '1'); localStorage.setItem('julios:v1', JSON.stringify({ theme: t })); }, theme);
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'load' }).catch(() => {});
  await page.waitForSelector('.flow-card.on img.flow-bg', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const dots = await page.$$('.dot');
  for (let k = 0; k < dots.length; k++) {
    await dots[k].click().catch(() => {});
    await page.hover('.flow-stage').catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `shots/${theme}-${k + 1}.png`, clip: { x: 300, y: 230, width: 840, height: 420 } });
  }
  console.log('DBG', theme, JSON.stringify(await page.$$eval('.fc', (els) => [...new Set(els.map((e) => e.querySelector('.fc-title')?.textContent + ': ' + e.dataset.dbg))])));
  await ctx.close();
}
await browser.close();
