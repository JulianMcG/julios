import fs from 'node:fs';
import { chromium } from 'playwright';
const BASE = 'http://localhost:4173';
fs.mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
const runs = [
  ['dec20-dark-top', '2026-12-20T17:00:00', 'dark', 'top'],
  ['dec20-light-top', '2026-12-20T17:00:00', 'light', 'top'],
  ['dec22-dark-left', '2026-12-22T17:00:00', 'dark', 'left'],
  ['dec22-light-left', '2026-12-22T17:00:00', 'light', 'left'],
  ['dec26-dark-top', '2026-12-26T17:00:00', 'dark', 'top'],
  ['jan01-dark-top', '2027-01-01T17:00:00', 'dark', 'top'],
];
for (const [name, when, theme, nav] of runs) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, timezoneId: 'America/New_York' });
  await ctx.addInitScript(() => { localStorage.setItem('julios-welcomed', '1'); });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(when) });
  await page.goto(`${BASE}/?theme=${theme}&nav=${nav}`, { waitUntil: 'load' }).catch(() => {});
  await page.clock.runFor(4000);
  await page.waitForTimeout(3000);
  await page.clock.runFor(2000);
  await page.screenshot({ path: `shots/${name}.png` });
  const info = await page.evaluate(() => ({
    logo: [...document.querySelectorAll('.nav-logo img')].map((i) => i.getAttribute('src')),
    rows: [...document.querySelectorAll('.row h2, .row .row-title, section.row')].slice(0, 6).map((e) => (e.querySelector('h2,h3')?.textContent || e.textContent).slice(0, 40)),
    picks: [...new Set([...document.querySelectorAll('.fc-title')].map((e) => e.textContent))],
  }));
  console.log('DBG', name, JSON.stringify(info));
  await ctx.close();
}
await browser.close();
