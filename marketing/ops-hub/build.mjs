// Builds the Growth Hub page (https://claude.ai/artifact/6Mjsam6ihRGHp61BYZHeTX).
// Card images: node marketing/ops-hub/render-cards.mjs first (300 dpi PNG, PDF and previews).
// node marketing/ops-hub/build.mjs
// In:  links.json (folders, kinds, items), hub.template.html, ../brand/design-system.html (Manrope + wordmark), ../brand/icons/icons.json
// Out: site/index.html; card images live in site/cards/ (publish index.html and every cards/*.png)
// To add a link: add an item to links.json (folder and kind must match an id), bump "updated", rebuild, republish.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const ds = readFileSync(join(DIR, '..', 'brand', 'design-system.html'), 'utf8');
const tpl = readFileSync(join(DIR, 'hub.template.html'), 'utf8');
const data = JSON.parse(readFileSync(join(DIR, 'links.json'), 'utf8'));
const icons = JSON.parse(readFileSync(join(DIR, '..', 'brand', 'icons', 'icons.json'), 'utf8'));

const ids = new Set();
for (const it of data.items) {
  if (ids.has(it.id)) throw new Error('duplicate id ' + it.id);
  ids.add(it.id);
  if (!data.folders.some((f) => f.id === it.folder)) throw new Error(`${it.id}: unknown folder ${it.folder}`);
  if (!data.kinds.some((k) => k.id === it.kind)) throw new Error(`${it.id}: unknown kind ${it.kind}`);
  if (it.image) { for (const f of [it.image, it.preview, it.pdf]) if (!f || !existsSync(join(DIR, 'site', f))) throw new Error(`${it.id}: missing ${f}`); }
  else if (!/^https:\/\//.test(it.url || '')) throw new Error(`${it.id}: url must be https`);
}

const fonts = (ds.match(/@font-face\s*\{[^}]+\}/g) || []).join('\n');
if (!fonts) throw new Error('no fonts found');
const m = /<img src="data:image\/svg\+xml;base64,([^"]+)" alt="smile genius wordmark"/.exec(ds);
if (!m) throw new Error('wordmark not found');
const wm = Buffer.from(m[1], 'base64').toString('utf8').replace(/<\?xml[^>]*>\s*/, '').replace(/fill="#(434343|3C3C3C)"/g, 'fill="currentColor"');
const inner = wm.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const defs = (inner.match(/<defs>[\s\S]*?<\/defs>/) || [''])[0];
const symbol = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${defs}<symbol id="wordmark" viewBox="0 0 171 40">${inner.replace(defs, '')}</symbol></svg>`;

const need = new Set(data.folders.map((f) => f.icon).filter(Boolean));
const iconMap = Object.fromEntries(icons.icons.filter((i) => need.has(i.name)).map((i) => [i.name, i.outline.replace('<svg ', '<svg aria-hidden="true" ')]));
for (const n of need) if (!iconMap[n]) throw new Error('unknown icon ' + n);

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const out = tpl.replace('/*@FONTS*/', fonts).replace('<!--@WORDMARK-->', symbol).replace('/*@DATA*/', json(data)).replace('/*@ICONS*/', json(iconMap));
mkdirSync(join(DIR, 'site'), { recursive: true });
writeFileSync(join(DIR, 'site', 'index.html'), out);
console.log(`site/index.html ${(out.length / 1024).toFixed(0)} KB, ${data.items.length} links`);
