// Records the Smile Genius Go launch video (lab side, 9:16) from the real Go
// prototype at /go/lite/lab, inside compose.html. Needs the dev server on :5173.
//   REC_DIR=<node_modules dir parent> OUT_DIR=<scratch> node record-go.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, recorder, stage, voiceover, wait, QR } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'go');
const lines = JSON.parse(fs.readFileSync(path.join(HERE, '../vo.json'), 'utf8')).go;
const vo = voiceover('go', lines, path.join(process.env.OUT_DIR, 'vo'));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'vo.json'), JSON.stringify(vo, null, 2));

const INSTALL_URL = 'go.smilegenius.app/install';
const qr = await QR.toString('https://' + INSTALL_URL, { type: 'svg', margin: 0, color: { dark: '#030213', light: '#FFFFFF' } });

const { browser, page } = await open({ html: fs.readFileSync(path.join(HERE, 'compose.html'), 'utf8') });
const rec = await recorder(page, OUT);
const s = stage(page, rec, vo);
const appFrame = () => page.frames().find(f => f.url().includes('/go/'));
const app = page.frameLocator('#app');
const set = (sel, html) => page.evaluate(([sel, html]) => { document.querySelector(sel).innerHTML = html; }, [sel, html]);
const cls = (sel, c, on) => page.evaluate(([sel, c, on]) => document.querySelector(sel).classList.toggle(c, on), [sel, c, on]);

// ── Mock screens (Safari install page, share sheet, Add to Home Screen, home screen)
const SB = `<div class="island"></div><div class="sb"><span>9:41</span><span style="letter-spacing:2px">▂▄▆ ◔</span></div>`;
const ICON = `<div class="appicon"><img src="/favicon.svg"></div>`;
const shareSvg = `<svg width="24" height="28" viewBox="0 0 24 28" fill="none" stroke="#1a73e8" stroke-width="2"><path d="M12 2v15M7 7l5-5 5 5"/><path d="M8 11H4v15h16V11h-4"/></svg>`;
const safari = `<div class="ios">${SB}
  <div class="url"><span style="font-size:12px">🔒</span> go.smilegenius.app</div>
  <div class="page">${ICON}
    <h2 style="font-family:Poppins;margin:22px 0 6px;font-size:26px">Get Smile Genius Go</h2>
    <p style="color:#5A5568;font-family:Poppins;font-size:15px;margin:0">Add Go to your home screen.<br>No app store needed.</p>
    <ol style="text-align:left;font-family:Poppins;font-size:15px;line-height:2.2;margin:28px auto 0;max-width:260px;color:#333;padding-left:22px">
      <li>Tap <b>Share</b> ${shareSvg.replace('width="24" height="28"', 'width="13" height="15" style="vertical-align:-2px"')}</li><li>Tap <b>Add to Home Screen</b></li><li>Tap <b>Add</b></li></ol>
  </div>
  <div class="sfbar"><span>‹</span><span style="color:#bbb">›</span><span id="share">${shareSvg}</span><span>□</span><span>⧉</span></div>
  <div class="dim" id="dim"></div>
  <div class="sheet" id="sheet">
    <div style="display:flex;gap:12px;align-items:center;padding:4px 4px 14px"><div class="appicon" style="width:46px;height:46px;border-radius:11px;margin:0"><img src="/favicon.svg" style="width:30px"></div>
      <div><div style="font-weight:600;font-size:15px">Get Smile Genius Go</div><div style="color:#888;font-size:13px">go.smilegenius.app</div></div></div>
    <div class="row" style="margin-bottom:10px"><div>Copy <span>⧉</span></div><div>Add to Reading List <span>∞</span></div><div>Add Bookmark <span>□</span></div></div>
    <div class="row"><div>Add to Favourites <span>☆</span></div><div id="a2h">Add to Home Screen <span>⊞</span></div><div>Find on Page <span>⌕</span></div></div>
  </div>
  <div class="ios" id="addpage" style="transform:translateY(105%);transition:transform .45s cubic-bezier(.3,.8,.3,1);z-index:7;background:#F2F2F7">${SB}
    <div style="display:flex;justify-content:space-between;padding:8px 16px 18px;font-size:16px"><span style="color:#007AFF">Cancel</span><b>Add to Home Screen</b><span id="add" style="color:#007AFF;font-weight:600">Add</span></div>
    <div class="row" style="margin:0 14px"><div style="justify-content:flex-start;gap:14px"><div class="appicon" style="width:58px;height:58px;border-radius:14px;margin:0"><img src="/favicon.svg" style="width:38px"></div>
      <div style="flex:1"><div style="border-bottom:1px solid #e6e6ea;padding-bottom:8px">SG Go</div><div style="color:#888;font-size:13px;padding-top:8px">https://go.smilegenius.app/</div></div></div></div>
  </div>
</div>`;
const apps = ['Mail', 'Calendar', 'Photos', 'Camera', 'Maps', 'Clock', 'Notes', 'Reminders', 'Weather', 'Files', 'Settings', 'Phone'];
const home = `<div class="home">${SB.replace('class="sb"', 'class="sb" style="color:#fff"')}<div class="grid">
  ${apps.map(a => `<div class="gi"><i></i>${a}</div>`).join('')}
  <div class="gi sg pop" id="sgicon"><i><img src="/favicon.svg"></i>SG Go</div></div></div>`;
const card = (body) => set('#card', body);

// ── Preload the sign-in screen behind the mocks
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await page.evaluate(() => { document.getElementById('app').src = '/go/lite/lab/signin'; });
await page.waitForFunction(() => { const d = document.getElementById('app').contentDocument; return d && d.body && d.body.innerText.includes('Welcome back'); });
await app.locator('input[type="email"], input[autocomplete="email"], input[name="email"]').first().fill('');
await page.evaluate(() => document.getElementById('app').contentDocument.activeElement?.blur());
await set('#mock', safari); await cls('#mock', 'hide', false);
await card(`${ICON}<h1>Smile Genius Go</h1><p>Your whole lab,<br>in your pocket.</p>`); await cls('#card', 'hide', false);
await wait(800);

await rec.start();
await wait(300);

await s.scene('hook', '', async () => { await wait(2200); });
await cls('#card', 'hide', true);

await s.scene('install', 'No app store. Open <b>go.smilegenius.app/install</b> and add it to your home screen.', async () => {
  await wait(900);
  await s.tap(page.locator('#share'), { click: false });
  await cls('#dim', 'on', true); await cls('#sheet', 'up', true); await wait(800);
  await s.tap(page.locator('#a2h'), { click: false });
  await page.evaluate(() => { document.getElementById('addpage').style.transform = 'none'; }); await wait(900);
  await s.tap(page.locator('#add'), { click: false });
  await s.hideTap();
  await set('#mock', home); await wait(1600);
});

await s.scene('signin', 'Sign in with your <b>Smile Genius account</b> and switch on notifications.', async () => {
  await s.tap(page.locator('#sgicon i'), { click: false, hold: 150 });
  await s.hideTap();
  await cls('#mock', 'hide', true); await wait(700);
  const email = app.locator('input[type="email"], input[autocomplete="email"], input[name="email"]').first();
  await s.tap(email); await email.pressSequentially('maya@northstarlab.co.uk', { delay: 16 });
  const pw = app.locator('input[type="password"]').first();
  await s.tap(pw); await pw.pressSequentially('northstar2026', { delay: 18 });
  await s.tap(app.getByRole('button', { name: 'Sign in', exact: true }));
  await s.hideTap();
  await wait(650);
  await cls('#alert', 'on', true); await wait(700);
  await s.tap(page.locator('#allow'), { click: false });
  await cls('#alert', 'on', false); await s.hideTap();
});

await s.scene('home', 'Your home screen shows <b>what needs you today</b>.', async () => {
  await wait(500);
  await s.tap(app.getByText('Review new cases').first(), { click: false, hold: 900 });
  await s.tap(app.getByText('Ship overdue work').first(), { click: false, hold: 900 });
  await s.tap(app.getByText('Due within 3 days').first(), { click: false, hold: 600 });
  await s.hideTap();
});

await s.scene('notify', 'When a practice sends a case, <b>you’ll know straight away</b>.', async () => {
  await page.evaluate(() => {
    document.getElementById('bt').textContent = 'New case to accept';
    document.getElementById('bb').textContent = 'Camden Dental Studio · Crown UR6 · Amelia Taylor';
  });
  await wait(300); await cls('#banner', 'on', true); await wait(1500);
  await s.tap(page.locator('#banner'), { click: false, hold: 100 });
  await cls('#banner', 'on', false); await s.hideTap();
  await appFrame().evaluate(() => { history.pushState({}, '', '/go/lite/lab/cases/SG-L101'); dispatchEvent(new PopStateEvent('popstate')); });
});

await s.scene('scan', 'Open the <b>3D scan</b> right on your phone. Zoom in, turn it round, <b>check every detail</b>.', async () => {
  await wait(500);
  const fs3d = app.getByRole('button', { name: /^Files/ }).first();
  await s.tap(fs3d, { click: false, hold: 120 });
  await s.hideTap();
  await cls('#scan', 'on', true); await wait(1000);
  const jaw = t => page.evaluate(t => { document.getElementById('jaw').style.transform = t; }, t);
  await s.tapAt(446, 652); await jaw('scale(1.45)'); await wait(1100);           // zoom in
  await s.tapAt(446, 735); await jaw('perspective(700px) rotateX(24deg) rotate(-14deg) scale(1.5)'); await wait(1100);  // turn it round
  await jaw('perspective(700px) rotateX(10deg) rotate(10deg) scale(1.3)'); await wait(900);
  await s.hideTap();
});
await cls('#scan', 'on', false);

await s.scene('accept', 'Happy with it? <b>Accept in two taps</b>. The practice is told instantly.', async () => {
  await wait(700);
  await s.tap(app.getByRole('button', { name: 'Start review' }));
  await wait(700);
  await s.tap(app.getByRole('button', { name: 'Accept case' }).first());
  await wait(600);
  await s.tap(app.getByRole('button', { name: 'Accept case' }).last());
  await s.hideTap();
});

await s.scene('ship', 'Ready? Add the <b>courier and tracking number</b>, so the practice knows where their case is.', async () => {
  await wait(400);
  await s.tap(app.getByRole('button', { name: 'Ship', exact: true }));
  await wait(600);
  await s.tap(app.getByRole('button', { name: 'DPD', exact: true }));
  const tr = app.getByPlaceholder('Enter tracking ID');
  await s.tap(tr); await tr.pressSequentially('15501 234 5678', { delay: 45 });
  await s.tap(app.getByRole('button', { name: 'Save', exact: true }));
  await s.hideTap();
});

await s.scene('notes', 'Message the practice from any case, and <b>every change is logged</b>.', async () => {
  await wait(600);
  await s.tap(app.getByRole('button', { name: 'Activity', exact: true }), { hold: 1600 });
  await s.tap(app.getByRole('button', { name: 'Comments', exact: true }), { hold: 900 });
  await s.hideTap();
});

await card(`${ICON}<h1>Smile Genius Go</h1><p>Free for every Smile Genius lab.</p><div class="url">${INSTALL_URL}</div><div class="qr">${qr}</div><div class="small">Scan to install on your phone</div>`);
await cls('#card', 'hide', false);
await s.scene('cta', '', async () => { await wait(400); });
await wait(900);

const r = await rec.stop();
console.log(JSON.stringify(r));
await browser.close();
