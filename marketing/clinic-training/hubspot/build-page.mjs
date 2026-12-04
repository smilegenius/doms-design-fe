// Fills page.src.html with the logo and settings and writes:
//   dist/page.hubl.html  the source for the HubSpot custom template (real form + video URLs)
//   dist/test.html       a local copy that posts to the test server instead of HubSpot
//   FORM_GUID=... VIDEO_URL=... SRT_URL=... node build-page.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(HERE, 'page.src.html'), 'utf8');
const logo = fs.readFileSync(path.join(HERE, '..', 'site', 'index.html'), 'utf8').match(/<svg viewBox="0 0 171 40"[\s\S]*?<\/svg>/)[0];
const fill = (s, map) => Object.entries(map).reduce((a, [k, v]) => a.split(`@@${k}@@`).join(v), s);
const out = path.join(HERE, 'dist');
fs.mkdirSync(out, { recursive: true });

const hubl = fill(src, {
  LOGO: logo,
  FORM_GUID: process.env.FORM_GUID || 'FORM_GUID_MISSING',
  VIDEO_URL: process.env.VIDEO_URL || 'VIDEO_URL_MISSING',
  SRT_URL: process.env.SRT_URL || 'SRT_URL_MISSING',
}).replace('</head>', '{{ standard_header_includes }}\n</head>').replace('</body>', '{{ standard_footer_includes }}\n</body>');
// HubL treats {# as a comment and {{ / {% as tags: make sure the page's own code has none
const body = hubl.replace(/\{\{ standard_(header|footer)_includes \}\}/g, '');
if (/\{[#%{]/.test(body)) throw new Error('page source contains HubL delimiters');
fs.writeFileSync(path.join(out, 'page.hubl.html'), hubl);

fs.writeFileSync(path.join(out, 'test.html'), fill(src, {
  LOGO: logo, FORM_GUID: 'test', VIDEO_URL: '/site/going-paperless-training.mp4', SRT_URL: '/site/going-paperless-training.srt',
}));
console.log('wrote', path.join(out, 'page.hubl.html'), 'and test.html');
