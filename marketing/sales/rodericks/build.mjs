// Builds the Rodericks "lab order to paid" coverage slide as a 5760 x 3240 PNG for Google Slides.
// node marketing/sales/rodericks/build.mjs
// In:  matrix.json (every cell), slide.template.html, ../../brand/design-system.html (Manrope + wordmark), ../../brand/icons/icons.json
// Out: order-to-pay.html (self-contained page) and order-to-pay.png (1920 x 1080 at 3x)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const BRAND = join(DIR, '..', '..', 'brand');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ds = readFileSync(join(BRAND, 'design-system.html'), 'utf8');
const icons = JSON.parse(readFileSync(join(BRAND, 'icons', 'icons.json'), 'utf8'));
let html = readFileSync(join(DIR, 'slide.template.html'), 'utf8');

const fonts = (ds.match(/@font-face\s*\{[^}]+\}/g) || []).join('\n');
if (!fonts) throw new Error('no fonts found');
const m = /<img src="data:image\/svg\+xml;base64,([^"]+)" alt="smile genius wordmark"/.exec(ds);
if (!m) throw new Error('wordmark not found');
const wm = Buffer.from(m[1], 'base64').toString('utf8').replace(/<\?xml[^>]*>\s*/, '').replace(/fill="#(434343|3C3C3C)"/g, 'fill="currentColor"');
const inner = wm.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const defs = (inner.match(/<defs>[\s\S]*?<\/defs>/) || [''])[0];
const symbol = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${defs}<symbol id="wordmark" viewBox="0 0 171 40">${inner.replace(defs, '')}</symbol></svg>`;

// Generate the master journey row and the vendor blocks from matrix.json (one place to change a cell).
const mx = JSON.parse(readFileSync(join(DIR, 'matrix.json'), 'utf8'));
const N = mx.steps.length;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const phaseOf = { order: ['o', 'Order & receive'], pay: ['p', 'Invoice & pay'], insight: ['i', 'Insight'] };
const phases = Object.entries(phaseOf).map(([k, [c, t]]) => (mx.steps.some((s) => s.phase === k) ? `<div class="phase ${c}">${t}</div>` : '')).join('');
const steps = mx.steps.map((s, i) => `<div class="step" style="grid-column:${i + 3}"><div class="ic">{{${s.icon}}}</div><b>${esc(s.title)}</b><span>${esc(s.line)}</span></div>`).join('');
const master = `${phases}<div class="jl"><b>The journey</b><span>What procurement needs, from order to paid</span></div>${steps}`;
const pills = (row, p, r) => row.map((st, i) => {
  if (!['full', 'none', 'proposed'].includes(st)) throw new Error(`${p.id}: bad state ${st}`);
  return `<div class="p ${st} ${p.id}" style="grid-column:${i + 3};grid-row:${r}" data-step="${mx.steps[i].id}"></div>`;
}).join('');
const blocks = mx.products.map((p) => {
  if (p.lab.length !== N || p.nonlab.length !== N) throw new Error(`${p.id}: expected ${N} cells per row`);
  const name = p.isSG ? '<svg aria-label="smile genius"><use href="#wordmark"/></svg>' : `<b>${esc(p.name)}</b>`;
  return `<section class="block grid ${p.id === 'sg' ? 'sg' : ''}" data-product="${p.id}">
    <div class="who">${name}<span>${esc(p.sub)}</span><em class="tag ${p.tagKind}" style="font-style:normal">${esc(p.tag)}</em></div>
    <div class="lane r1"><i>▲</i>Lab</div>${pills(p.lab, p, 1)}
    <div class="flat"></div>
    <div class="lane r3"><i>▼</i>Non-lab</div>${pills(p.nonlab, p, 3)}
  </section>`;
}).join('\n');
const it = mx.integrations;
const note = `<div class="intg"><h4>${esc(it.title)}</h4><table><tr><th></th>${it.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${it.rows.map((r) => `<tr><td>${esc(r.who)}</td>${r.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table><div class="src2">Sources: crownbeam.com and help centre; p2dgroup.com; Rodericks calls 12 Nov, 16 Nov, 9 Dec. Not listed = shown as not covered.</div></div>`;
html = html.replace('<!--NOTE-->', note);
html = html.replace('<!--MASTER-->', master).replace('<!--BLOCKS-->', blocks).replace('<!--FOOTNOTES-->', mx.footnotes.map(esc).join(' · '));

html = html.replace('/*FONTS*/', fonts).replace('<!--SYMBOL-->', symbol).replace(/\{\{([a-z0-9-]+)\}\}/g, (_, n) => {
  const i = icons.icons.find((x) => x.name === n);
  if (!i) throw new Error('unknown icon ' + n);
  return i.outline.replace('<svg ', '<svg aria-hidden="true" ');
});
const page = join(DIR, 'order-to-pay.html');
writeFileSync(page, html);
const png = join(DIR, 'order-to-pay.png');
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=3', '--window-size=1920,1080', '--virtual-time-budget=3000', `--screenshot=${png}`, 'file://' + page], { stdio: 'ignore' });
console.log('order-to-pay.png written');
