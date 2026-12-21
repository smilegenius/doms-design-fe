// Builds the light + dark brand guide with the icon pack embedded.
// node marketing/brand/icons/build-icons.mjs && node marketing/brand/build-guide.mjs
// In:  design-system.html (source of the Manrope fonts and the real logo SVGs), guide.template.html, icons/icons.json
// Out: site/index.html (publish to https://claude.ai/artifact/4mbo24WU6M8MDwNZqy7HBJ)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(DIR, 'design-system.html'), 'utf8');
const tpl = readFileSync(join(DIR, 'guide.template.html'), 'utf8');
const icons = JSON.parse(readFileSync(join(DIR, 'icons', 'icons.json'), 'utf8'));

const fonts = (src.match(/@font-face\s*\{[^}]+\}/g) || []).join('\n');
if (!fonts) throw new Error('no fonts found');
const img = (alt) => {
  const m = new RegExp(`<img src="data:image/svg\\+xml;base64,([^"]+)" alt="${alt}"`).exec(src);
  if (!m) throw new Error('logo not found: ' + alt);
  return Buffer.from(m[1], 'base64').toString('utf8').replace(/<\?xml[^>]*>\s*/, '');
};
const uri = (svg) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

const wm = img('smile genius wordmark').replace(/fill="#(434343|3C3C3C)"/g, 'fill="currentColor"');
const inner = wm.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const defs = (inner.match(/<defs>[\s\S]*?<\/defs>/) || [''])[0];
const symbol = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${defs}<symbol id="wordmark" viewBox="0 0 171 40">${inner.replace(defs, '')}</symbol></svg>`;
const app = img('collapsed app mark');
const fav = img('browser favicon');

const out = tpl
  .replace('/*@FONTS*/', fonts)
  .replace('<!--@WORDMARK-->', symbol)
  .replace('<!--@APPMARK-->', [64, 32, 16].map((s) => `<img src="${uri(app)}" alt="app mark at ${s}px" width="${s}" height="${s}">`).join(''))
  .replace('<!--@FAVICON_L-->', `<img src="${uri(fav)}" alt="favicon" style="width:min(100%,180px);height:auto">`)
  .replace('<!--@FAVICON_D-->', `<img src="${uri(fav.replace(/#1a1a1a/i, '#F4F6FD'))}" alt="favicon on dark" style="width:min(100%,180px);height:auto">`)
  .replaceAll('<!--@N-->', String(icons.icons.length))
  .replace('/*@ICONS*/', JSON.stringify(icons).replace(/</g, '\\u003c'));

mkdirSync(join(DIR, 'site'), { recursive: true });
writeFileSync(join(DIR, 'site', 'index.html'), out);
console.log(`site/index.html ${(out.length / 1024).toFixed(0)} KB, ${icons.icons.length} icons`);
