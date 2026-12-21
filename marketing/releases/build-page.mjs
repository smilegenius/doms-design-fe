// Builds the Marketing Releases library page from manifest.json.
//   node build-page.mjs            → writes site/index.html, site/emails/…, site/blogs/…, site/files.json
// Publish site/index.html as the artifact, with site/files.json as its `files` map.
// To add a release: add its folder (audience/feature/email.html, whatsapp.md, emails.json,
// other-assets/…) and an entry in manifest.json, then re-run.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MKT = path.join(HERE, '..');                 // marketing/
const SITE = path.join(HERE, 'site');
const man = JSON.parse(fs.readFileSync(path.join(HERE, 'manifest.json'), 'utf8'));
const files = {};                                   // published path → source file
const mb = f => (fs.statSync(f).size / 1e6).toFixed(1) + ' MB';
const write = (rel, txt) => { const f = path.join(SITE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt); files[rel] = f; };
const media = (dir, src) => { const f = path.join(MKT, src); const p = `${dir}/${path.basename(src)}`; files[p] = f; return { src: p, size: mb(f) }; };

// WhatsApp message = the text between the two --- lines
const waText = md => (md.split(/\n---\n/)[1] || '').trim();
const waAttach = md => (md.match(/\*\*Attach:\*\*\s*`([^`]+)`/) || [])[1] || '';
// posts.md → [{n, title, linkedin, instagram, facebook}]
const parsePosts = md => md.split(/\n## /).slice(1).map(b => {
  const title = b.split('\n')[0].trim();
  const part = h => ((b.split(`\n### ${h}\n`)[1] || '').split(/\n### |\n---/)[0]).trim();
  return { title, linkedin: part('LinkedIn'), instagram: part('Instagram'), facebook: part('Facebook') };
});

const releases = man.releases.map(r => {
  const base = path.join(HERE, r.dir);
  const emails = JSON.parse(fs.readFileSync(path.join(HERE, r.emails), 'utf8')).items;
  const assets = [];
  const add = a => assets.push({ rel: r.id, ...a, id: `${r.id}-${assets.length}` });

  // ── Audience kits
  for (const aud of man.audiences) {
    for (const k of r.kits[aud.id] || []) {
      const fname = man.features[k.feature];
      const common = { aud: aud.id, sec: k.feature };
      const v = r.videos[k.video], g = r.gifs[k.gif];
      add({ ...common, type: 'video', title: v.title, tags: v.tags, length: v.length, ratio: v.ratio, poster: `posters/${v.poster}`, ...media('videos', v.src) });
      add({ ...common, type: 'gif', title: g.title, tags: g.tags, length: g.length, ...media('gifs', g.src) });
      for (const e of emails.filter(e => e.audience === aud.id && e.feature === k.feature)) {
        const srcFile = path.join(base, e.path);
        if (e.channel === 'email') {
          const out = `emails/${r.id}/${aud.id}-${k.feature}.html`;
          let html = fs.readFileSync(srcFile, 'utf8')
            .replace(/(?:\.\.\/)+go-launch\/dist\/([\w.-]+\.gif)/g, '../../gifs/$1')
            .replace(/(?:\.\.\/)+(?:([a-z-]+)\/)?(go|bulk-actions)\/email\.html/g, (_, a, f) => `${a || aud.id}-${f}.html`);
          write(out, html);
          add({ ...common, type: 'email', title: `${fname} email`, subject: e.subject, alt: e.alt_subject, preview: e.preview, href: out, demo: !!(e.cta || '').includes('book-demo') || html.includes('book-demo') });
        } else {
          const md = fs.readFileSync(srcFile, 'utf8');
          add({ ...common, type: 'whatsapp', title: `${fname} WhatsApp`, text: waText(md), attach: waAttach(md) });
        }
      }
    }
  }

  // ── Other assets
  const oa = JSON.parse(fs.readFileSync(path.join(HERE, r.other), 'utf8'));
  const oaDir = path.join(HERE, path.dirname(r.other));
  const posts = parsePosts(fs.readFileSync(path.join(oaDir, 'social/posts.md'), 'utf8'));
  for (const a of oa.assets) {
    const labels = a.labels || [];
    if (a.type === 'gif') add({ aud: 'other', sec: 'social', type: 'socialgif', title: a.title, summary: a.summary, labels, ...media('social', path.relative(MKT, path.join(oaDir, a.path))) });
    if (a.type === 'blog') {
      const raw = fs.readFileSync(path.join(oaDir, a.path), 'utf8');
      const meta = Object.fromEntries([...(raw.match(/<!--([\s\S]*?)-->/) || ['', ''])[1].matchAll(/^\s*([\w-]+):\s*(.+)$/gm)].map(m => [m[1], m[2].trim()]));
      const body = raw.replace(/<!--[\s\S]*?-->\s*/, '');
      const header = (meta['header-image'] || '').split('/').pop();
      const out = `blogs/${r.id}/${a.slug}.html`;
      write(out, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${a.title.replace(/</g, '&lt;')}</title>
<style>body{margin:0;background:#fff;color:#030213;font:17px/1.65 -apple-system,'Segoe UI',Inter,Arial,sans-serif}main{max-width:720px;margin:0 auto;padding:40px max(5vw,16px)}h1{font-size:34px;line-height:1.15;letter-spacing:-.02em}h2{font-size:22px;margin-top:2em}img{max-width:100%;height:auto;border-radius:16px}a{color:#1565C0}.meta{font-size:14px;color:#5A5568;background:#F6F7FB;border-radius:12px;padding:12px 16px}</style></head>
<body><main><p class="meta"><b>Slug:</b> ${meta.slug || ''}<br><b>Meta description:</b> ${(meta['meta-description'] || '').replace(/</g, '&lt;')}</p>${body.replace(/(?:\.\.\/)+social\/gifs\//g, '../../social/')}</main></body></html>`);
      add({ aud: 'other', sec: 'blogs', type: 'blog', title: a.title, summary: a.summary, labels, href: out, slug: a.slug, metaDesc: meta['meta-description'] || '', thumb: header ? `social/${header}` : '', html: body.replace(/(?:\.\.\/)+social\/gifs\//g, '') });
    }
    if (a.type === 'newsletter') add({ aud: 'other', sec: 'newsletter', type: 'newsletter', title: a.title, summary: a.summary, labels, text: fs.readFileSync(path.join(oaDir, a.path), 'utf8').replace(/!\[[^\]]*\]\(([^)]+)\)/g, (m, p) => `![](social/${p.split('/').pop()})`) });
    if (a.type === 'social-post') {
      const n = parseInt(a.path.split('#post-')[1], 10);
      const p = posts[n - 1] || {};
      add({ aud: 'other', sec: 'social', type: 'post', title: a.title, summary: a.summary, labels, gif: a.gif ? `social/${a.gif.split('/').pop()}` : '', linkedin: p.linkedin, instagram: p.instagram, facebook: p.facebook });
    }
  }
  return { id: r.id, name: r.name, short: r.short, date: r.date, summary: r.summary, exec: r.exec, assets };
});

const data = { title: man.title, audiences: man.audiences, features: man.features, releases };
const tpl = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8');
fs.mkdirSync(SITE, { recursive: true });
fs.writeFileSync(path.join(SITE, 'index.html'), tpl.replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c')));
for (const p of fs.readdirSync(path.join(SITE, 'posters'))) files[`posters/${p}`] = path.join(SITE, 'posters', p);
fs.writeFileSync(path.join(SITE, 'files.json'), JSON.stringify(files, null, 1));
console.log(`${releases.reduce((n, r) => n + r.assets.length, 0)} assets, ${Object.keys(files).length} files`);
