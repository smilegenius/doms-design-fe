// Builds the deploy folder for the training page:
//   dist/index.html + the video, ready to drop on any static host
//   dist-test/test.html, a local copy for test-server.mjs
//   SHEET_URL=https://script.google.com/macros/s/.../exec node build.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { logoSvg, sgDarkUri, scgUri, scgWordmarkUri, scgWordmarkNavyUri, vttText } from './brand-assets.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, '..', 'site');
const src = fs.readFileSync(path.join(HERE, 'page.src.html'), 'utf8');
const fill = (s, map) => Object.entries(map).reduce((a, [k, v]) => a.split(`@@${k}@@`).join(v), s);
const brand = { LOGO: logoSvg, SG_DARK: sgDarkUri, SCG_LOGO: scgUri, SCG_WORDMARK: scgWordmarkUri, SCG_WORDMARK_NAVY: scgWordmarkNavyUri, VTT: JSON.stringify(vttText) };

const url = process.env.SHEET_URL || '';
if (url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error('SHEET_URL should look like https://script.google.com/macros/s/…/exec');
const out = path.join(HERE, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), fill(src, { ...brand, SHEET_URL: url || 'SHEET_URL_MISSING' }));
fs.copyFileSync(path.join(HERE, '..', 'dist', 'clinic-training.mp4'), path.join(out, 'going-paperless-training.mp4')); // captions come from the text track, not the picture

const test = path.join(HERE, 'dist-test');
fs.mkdirSync(test, { recursive: true });
const testHtml = fill(src, { ...brand, SHEET_URL: '/__submit' });
if (testHtml.includes('@@')) throw new Error('unfilled placeholder in page');
fs.writeFileSync(path.join(test, 'test.html'), testHtml);
console.log(url ? 'wrote dist/ (live) and dist-test/' : 'wrote dist/ WITHOUT a sheet URL, and dist-test/');
