// Builds the Graphy discovery workflow one-pager (1920x1080 at 3x).
// node marketing/sales/graphy/build.mjs  ->  graphy-workflow.html + graphy-workflow.png
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const BRAND = join(DIR, '..', '..', 'brand');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ds = readFileSync(join(BRAND, 'design-system.html'), 'utf8');
let html = readFileSync(join(DIR, 'workflow.template.html'), 'utf8');
const fonts = (ds.match(/@font-face\s*\{[^}]+\}/g) || []).join('\n');
if (!fonts) throw new Error('no fonts found');
const m = /<img src="data:image\/svg\+xml;base64,([^"]+)" alt="smile genius wordmark"/.exec(ds);
if (!m) throw new Error('wordmark not found');
const wm = Buffer.from(m[1], 'base64').toString('utf8').replace(/<\?xml[^>]*>\s*/, '').replace(/fill="#(434343|3C3C3C)"/g, 'fill="currentColor"');
const inner = wm.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const defs = (inner.match(/<defs>[\s\S]*?<\/defs>/) || [''])[0];
const symbol = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${defs}<symbol id="wordmark" viewBox="0 0 171 40">${inner.replace(defs, '')}</symbol></svg>`;
html = html.replace('/*FONTS*/', fonts).replace('<!--SYMBOL-->', symbol);
const page = join(DIR, 'graphy-workflow.html');
writeFileSync(page, html);
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=3', '--window-size=1920,1080', '--virtual-time-budget=3000', `--screenshot=${join(DIR, 'graphy-workflow.png')}`, 'file://' + page], { stdio: 'ignore' });
console.log('graphy-workflow.png written');
