// Renders screens/*.html at 2x (4000x2250) with headless Chrome, plus the boxes of the parts the film zooms to.
//   REC_DIR=<folder with playwright> node screens/render.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(process.env.REC_DIR, 'x.js'))('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 2000, height: 1125 }, deviceScaleFactor: 2 });
for (const f of fs.readdirSync(HERE).filter(f => f.endsWith('.html'))) {
  await page.goto('file://' + path.join(HERE, f));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const name = f.replace('.html', '');
  await page.screenshot({ path: path.join(HERE, name + '.png') });
  const boxes = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[id]')].map(e => { const r = e.getBoundingClientRect(); return [e.id, { x: r.x, y: r.y, w: r.width, h: r.height }]; })));
  fs.writeFileSync(path.join(HERE, name + '.boxes.json'), JSON.stringify(boxes, null, 1));
  console.log(name, boxes);
}
await browser.close();
