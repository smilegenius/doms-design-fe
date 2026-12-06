// Renders the print cards from the Clinic Go-Live Print Kit canvas as high-res assets.
// node marketing/ops-hub/render-cards.mjs
// In:  cards-src/<Name>.dc.html + cards-src/qr/*.png (copied from the canvas artifact 9DaMdRkJWnpBzKu9SdMqFW)
// Out: site/cards/<slug>.png (A4 at 300 dpi: 2481 x 3509), site/cards/<slug>.pdf (vector A4),
//      site/cards/previews/<slug>.png (900 px tall, for the hub's grid)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const SRC = join(DIR, 'cards-src');
const OUT = join(DIR, 'site', 'cards');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CARDS = [
  ['QuickCard', 'chairside-quick-card'],
  ['LabQuickCard', 'lab-quick-card'],
  ['LabSOP', 'lab-sop'],
];
const SCALE = 3.125; // 794 x 1123 CSS px → 2481 x 3509 px ≈ A4 at 300 dpi

mkdirSync(join(OUT, 'previews'), { recursive: true });
for (const [name, slug] of CARDS) {
  const dc = readFileSync(join(SRC, name + '.dc.html'), 'utf8');
  const helmet = (dc.match(/<helmet>([\s\S]*?)<\/helmet>/) || ['', ''])[1];
  const body = (dc.match(/<x-dc>([\s\S]*?)<\/x-dc>/) || ['', ''])[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  if (!body.trim()) throw new Error('no content in ' + name);
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">${helmet}<style>@page{size:794px 1123px;margin:0}html,body{margin:0;width:794px;height:1123px;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${body}</body></html>`;
  const page = join(SRC, `_${slug}.html`);
  writeFileSync(page, html);
  const url = 'file://' + page;
  const common = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw'];
  execFileSync(CHROME, [...common, `--force-device-scale-factor=${SCALE}`, '--window-size=794,1123', `--screenshot=${join(OUT, slug + '.png')}`, url], { stdio: 'ignore' });
  execFileSync(CHROME, [...common, '--no-pdf-header-footer', `--print-to-pdf=${join(OUT, slug + '.pdf')}`, url], { stdio: 'ignore' });
  execFileSync('sips', ['-Z', '1100', join(OUT, slug + '.png'), '--out', join(OUT, 'previews', slug + '.png')], { stdio: 'ignore' });
  rmSync(page);
  console.log('rendered', slug);
}
