// Builds the Smile Genius icon pack from src/icons.mjs.
// node marketing/brand/icons/build-icons.mjs
// Out: outline/, duotone/, duotone-dark/, sprite.svg, icons.json, contact-sheet.html, smile-genius-icons.zip
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONS, GROUPS } from './src/icons.mjs';

const OUT = dirname(fileURLToPath(import.meta.url));
const INK = { light: '#030213', dark: '#F4F6FD' };
const GRAD = ['#3291FF', '#A59DFF'];

const el = (e, attrs = '') => {
  const { d, t, dash, solid } = typeof e === 'string' ? { d: e } : e;
  return `<path d="${d}"${t ? ` transform="${t}" vector-effect="non-scaling-stroke"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}${solid && !attrs ? ` fill="${solid}"` : ''}${attrs}/>`;
};
const closed = (e) => /z\s*$/i.test(typeof e === 'string' ? e : e.d);

export function outline(ic) {
  const body = [...ic.k, ...ic.a].map((e) => el(typeof e === 'object' && e.solid ? { ...e, solid: 'currentColor' } : e)).join('');
  const dot = ic.o ? `<circle cx="${ic.o[0]}" cy="${ic.o[1]}" r="1.25" fill="currentColor" stroke="none"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="sg-icon sg-${ic.name}">${body}${dot}</svg>`;
}

export function duotone(ic, ink = 'currentColor') {
  const id = `sg-g-${ic.name}`;
  const fills = ic.f.length ? ic.f : ic.k.filter(closed).slice(0, 1);
  const tint = fills.map((e) => el(e, ` fill="url(#${id})" fill-opacity=".16" stroke="none"`)).join('');
  const ink_ = ic.k.map((e) => el(typeof e === 'object' && e.solid ? { ...e, solid: `url(#${id})` } : e)).join('');
  const arc = ic.a.map((e) => el(e, ` stroke="url(#${id})" stroke-width="2.25"`)).join('');
  const dot = ic.o ? `<circle cx="${ic.o[0]}" cy="${ic.o[1]}" r="1.5" fill="url(#${id})" stroke="none"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="sg-icon sg-duo sg-${ic.name}"><defs><linearGradient id="${id}" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse"><stop stop-color="${GRAD[0]}"/><stop offset="1" stop-color="${GRAD[1]}"/></linearGradient></defs>${tint}${ink_}${arc}${dot}</svg>`;
}

function build() {
  const names = new Set();
  for (const ic of ICONS) {
    if (names.has(ic.name)) throw new Error('duplicate ' + ic.name);
    names.add(ic.name);
    if (!ic.a.length) throw new Error('no smile arc on ' + ic.name);
  }
  for (const d of ['outline', 'duotone', 'duotone-dark']) { rmSync(join(OUT, d), { recursive: true, force: true }); mkdirSync(join(OUT, d)); }
  const manifest = [];
  for (const ic of ICONS) {
    const o = outline(ic), du = duotone(ic);
    writeFileSync(join(OUT, 'outline', ic.name + '.svg'), o + '\n');
    writeFileSync(join(OUT, 'duotone', ic.name + '.svg'), duotone(ic, INK.light) + '\n');
    writeFileSync(join(OUT, 'duotone-dark', ic.name + '.svg'), duotone(ic, INK.dark) + '\n');
    manifest.push({ name: ic.name, group: ic.group, label: ic.label, aka: ic.aka, note: ic.note || undefined, outline: o, duotone: du });
  }
  const sym = ICONS.map((ic) => outline(ic).replace(/^<svg[^>]*>/, `<symbol id="sg-${ic.name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`).replace(/<\/svg>$/, '</symbol>')).join('\n');
  writeFileSync(join(OUT, 'sprite.svg'), `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${sym}\n</svg>\n`);
  writeFileSync(join(OUT, 'icons.json'), JSON.stringify({ version: '1.0.0', groups: GROUPS, icons: manifest }));
  writeFileSync(join(OUT, 'README.md'), `# Smile Genius icon pack\n\n${ICONS.length} icons, 24px grid. Each icon carries one smile arc taken from the wordmark.\n\n- \`outline/\`: product UI. 2px round stroke, \`currentColor\`. Sits next to Lucide.\n- \`duotone/\`: marketing on light grounds. #030213 ink, brand-gradient arc and tint.\n- \`duotone-dark/\`: marketing on dark grounds. #F4F6FD ink.\n- \`sprite.svg\`: outline symbols, use as \`<svg><use href="sprite.svg#sg-crown"/></svg>\`.\n- \`icons.json\`: names, groups, labels and industry synonyms.\n\nRules: outline at 16/20/24px in product; duotone at 32px or larger in marketing; keep 2px clear space; never recolour the arc gradient.\n`);
  // contact sheet for review (16px silhouette test + 48px duotone)
  const rows = GROUPS.map(([g, label]) => `<h2>${label}</h2><div class="g">${ICONS.filter((i) => i.group === g).map((i) => `<figure><span class="s16">${outline(i)}</span><span class="s24">${outline(i)}</span><span class="s48">${duotone(i)}</span><figcaption>${i.name}</figcaption></figure>`).join('')}</div>`).join('');
  writeFileSync(join(OUT, 'contact-sheet.html'), `<!DOCTYPE html><meta charset="utf-8"><title>Icon contact sheet</title><style>body{font:12px system-ui;margin:20px;color:#030213}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}figure{margin:0;border:1px solid #E0E0E6;border-radius:8px;padding:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}.s16 svg{width:16px;height:16px}.s48 svg{width:48px;height:48px}figcaption{width:100%;color:#717182}</style>${rows}`);
  rmSync(join(OUT, 'smile-genius-icons.zip'), { force: true });
  execFileSync('zip', ['-qr', 'smile-genius-icons.zip', 'outline', 'duotone', 'duotone-dark', 'sprite.svg', 'icons.json', 'README.md'], { cwd: OUT });
  console.log(`built ${ICONS.length} icons in ${GROUPS.length} groups`);
}
build();
