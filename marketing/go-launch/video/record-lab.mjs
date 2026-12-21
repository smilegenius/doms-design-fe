// Records the "lab app" video (9:16): Smile Genius Go for labs, from lab-app.html (the app rebuilt
// in its real style): dashboard → new cases → order form → 3D scan → accept in one tap → change status.
// No dev server needed.
//   REC_DIR=<...> OUT_DIR=<...> VO_DIR=<...> MUSIC=<...> node record-lab.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, recorder, stage, voiceover, wait, QR } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'lab');
const lines = JSON.parse(fs.readFileSync(path.join(HERE, '../vo.json'), 'utf8')).lab;
const vo = voiceover('lab', lines, path.join(process.env.OUT_DIR, 'vo'));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'vo.json'), JSON.stringify(vo, null, 2));

const INSTALL_URL = 'go.smilegenius.app/install';
const qr = await QR.toString('https://' + INSTALL_URL, { type: 'svg', margin: 0, color: { dark: '#030213', light: '#FFFFFF' } });

const { browser, ctx, page } = await open({ html: fs.readFileSync(path.join(HERE, 'compose.html'), 'utf8'), origin: 'http://go.smilegenius.test' });
await ctx.route('**/__labapp', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(HERE, 'lab-app.html'), 'utf8') }));
await ctx.route('**/favicon.svg', r => r.fulfill({ path: path.join(HERE, '../../../public/favicon.svg') }));
const rec = await recorder(page, OUT);
const s = stage(page, rec, vo);
const app = page.frameLocator('#app');
const inApp = (fn, arg) => page.frames().find(f => f.url().includes('__labapp')).evaluate(fn, arg);
const set = (sel, html) => page.evaluate(([sel, html]) => { document.querySelector(sel).innerHTML = html; }, [sel, html]);
const cls = (sel, c, on) => page.evaluate(([sel, c, on]) => document.querySelector(sel).classList.toggle(c, on), [sel, c, on]);
const ICON = `<div class="appicon"><img src="/favicon.svg"></div>`;

await page.evaluate(() => { document.getElementById('app').src = '/__labapp'; });
await page.waitForFunction(() => document.getElementById('app').contentDocument?.querySelector('.case'));
await page.evaluate(() => document.getElementById('app').contentDocument.fonts.ready);
await page.waitForFunction(() => [...document.images].every(i => i.complete));
await set('#card', `${ICON}<h1>Smile Genius Go</h1><p>Every new case,<br>right on your phone.</p>`); await cls('#card', 'hide', false);
await wait(800);

await rec.start();
await wait(300);

await s.scene('hook', '', async () => { await wait(2400); });
await cls('#card', 'hide', true);

await s.scene('home', 'Start on your <b>dashboard</b>. New cases, work due and anything overdue, <b>at a glance</b>.', async () => {
  await wait(1200);
  await s.tap(app.locator('.tile.amb'), { click: false, hold: 700 });
  await s.tap(app.locator('.tile.red'), { click: false, hold: 600 });
  await s.hideTap();
});

await s.scene('list', 'Tap <b>New cases</b>, and they’re all in one list.', async () => {
  await s.tap(app.locator('#newcases'), { hold: 150 });
  await s.hideTap();
});

await s.scene('form', 'Open the <b>order form</b> straight from the list. Teeth, shade, material, instructions.', async () => {
  await wait(200);
  await s.tap(app.locator('#form0'));
  await s.hideTap();
  await wait(900);
  await inApp(() => window.highlight(true));
  await wait(900);
  await inApp(() => window.zoomForm('scale(1.18)'));
  await wait(1500);
  await inApp(() => { window.zoomForm(''); window.highlight(false); });
  await wait(500);
});
await inApp(() => window.closeSheets());

await s.scene('scan', 'Tap the scan to see it in <b>3D</b>. Zoom in, and <b>turn it round</b>.', async () => {
  await wait(450);
  await s.tap(app.locator('#scan0'), { hold: 120 });
  await s.hideTap();
  await cls('#scan', 'on', true); await wait(900);
  const jaw = t => page.evaluate(t => { document.getElementById('jaw').style.transform = t; }, t);
  await s.tapAt(446, 652); await jaw('scale(1.45)'); await wait(900);
  await s.tapAt(446, 735); await jaw('perspective(700px) rotateX(24deg) rotate(-14deg) scale(1.5)'); await wait(1000);
  await jaw('perspective(700px) rotateX(10deg) rotate(10deg) scale(1.3)'); await wait(700);
  await s.hideTap();
});
await cls('#scan', 'on', false);
await page.evaluate(() => { document.getElementById('jaw').style.transform = ''; });

await s.scene('accept', 'Happy with it? <b>Accept in one tap</b>, and the clinic is notified straight away.', async () => {
  await wait(500);
  await s.tap(app.locator('#acc0'), { hold: 300 });
  await s.hideTap();
});

await s.scene('status', 'As the work moves on, <b>change the status</b> in a couple of taps.', async () => {
  await wait(200);
  await s.tap(app.locator('#pill0'), { hold: 500 });
  await s.tap(app.locator('#st button[data-s="In Production"]'), { hold: 250 });
  await s.tap(app.locator('#ss-go'), { hold: 200 });
  await s.hideTap();
});

await set('#card', `${ICON}<h1>Smile Genius Go</h1><p>Every new case, right on your phone.</p><div class="url">${INSTALL_URL}</div><div class="qr">${qr}</div><div class="small">Scan to install on your phone</div>`);
await cls('#card', 'hide', false);
await s.scene('cta', '', async () => { await wait(400); });
await wait(900);

const r = await rec.stop();
console.log(JSON.stringify(r));
await browser.close();
