// Records gif-go.html and turns it into the email preview GIF (300 px wide, play badge).
//   REC_DIR=<...> OUT_DIR=<...> PLAY=<play badge png> node gif-go.mjs ../dist/go-preview.gif
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { open, recorder, wait } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'gif-go');
const { browser, page } = await open({ html: fs.readFileSync(path.join(HERE, 'gif-go.html'), 'utf8'), width: 400, height: 720, scale: 1.5, origin: 'http://gif.smilegenius.test' });
await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth));
const rec = await recorder(page, OUT, { maxWidth: 600, maxHeight: 1080 });
await rec.start();
await page.evaluate(() => window.play());
await page.waitForFunction(() => window.done, null, { timeout: 30000 });
await rec.stop();
await browser.close();

const out = path.resolve(process.argv[2]);
const badge = process.env.PLAY;
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'frames.txt'), '-i', badge, '-filter_complex',
  '[0:v]fps=12,scale=300:-1:flags=lanczos[v];[1:v]scale=52:-1[b];[v][b]overlay=W-w-12:H-h-12,split[a][c];[a]palettegen=max_colors=128[p];[c][p]paletteuse=dither=bayer:bayer_scale=4', out]);
console.log(out, (fs.statSync(out).size / 1e3).toFixed(0) + ' KB');
