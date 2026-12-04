// Renders the one-pager (onepager.html, 1600x900) as a 4K still plus the boxes of each section,
// so the build can pan, zoom and highlight one section at a time.
//   REC_DIR=<folder with playwright> OUT_DIR=<scratch> node render-onepager.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(process.env.REC_DIR, 'x.js'))('playwright');
const OUT = path.join(process.env.OUT_DIR, 'onepager');
fs.mkdirSync(OUT, { recursive: true });

const SCALE = 2.4; // 1600x900 → 3840x2160
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: SCALE });
await page.goto('file://' + path.join(HERE, 'onepager.html'));
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(OUT, 'onepager.png') });

// Section boxes in 1600x900 page px (the build scales them).
const boxes = await page.evaluate(() => {
  const r = el => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const left = document.querySelector('section');
  const right = document.querySelectorAll('section')[1];
  const cards = [...left.children];
  const benefits = [...right.children[1].children];
  const h1 = document.querySelector('h1').parentElement;
  return {
    full: { x: 0, y: 0, w: 1600, h: 900 },
    left: r(left), right: r(right),
    why: r(h1),
    scans: r(cards.find(c => c.textContent.includes('Digital scans'))),
    impressions: r(cards.find(c => c.textContent.includes('Physical impressions'))),
    golden: r(cards.find(c => c.textContent.includes('golden rule'))),
    benefitsHead: r(right.children[0]),
    benefit1: r(benefits[0]), benefit2: r(benefits[1]), benefit3: r(benefits[2]), benefit4: r(benefits[3]),
    benefits: r(right.children[1]),
    favour: r(document.querySelector('footer')),
  };
});
fs.writeFileSync(path.join(OUT, 'boxes.json'), JSON.stringify(boxes, null, 2));
await browser.close();
console.log(OUT);
