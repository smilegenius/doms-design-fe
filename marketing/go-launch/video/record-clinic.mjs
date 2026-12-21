// Records the clinic video (9:16): Smile Genius Go for practices, from the real Go prototype at
// /go/lite (clinic side), inside compose.html. Intro → install → sign in → dashboard, then
// dentists (create a case from a prescription photo, add files, check status) and reception
// (search a case, print the order form, dispatch, mark as received). Needs the dev server on :5173.
// "Add files to an existing case" isn't in the app yet: it's drawn here in the compose layer.
//   REC_DIR=<...> OUT_DIR=<...> VO_DIR=<...> MUSIC=<...> node record-clinic.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, recorder, stage, voiceover, wait, QR } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'clinic');
const lines = JSON.parse(fs.readFileSync(path.join(HERE, '../vo.json'), 'utf8')).clinic;
const vo = voiceover('clinic', lines, path.join(process.env.OUT_DIR, 'vo'));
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
const go = u => appFrame().evaluate(u => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, u);

// ── Mock screens (Safari install page, share sheet, Add to Home Screen, home screen): same as record-go.mjs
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

// ── Extra compose layers: persona label, the "Add files" sheet, a toast
await page.evaluate(() => {
  const st = document.createElement('style');
  st.textContent = `
  #who{display:inline-block;margin-left:10px;padding:5px 14px;border-radius:999px;font-size:15.5px;font-weight:700;vertical-align:1px;opacity:0;transition:opacity .35s}
  #who.on{opacity:1} #who.d{background:#F0EBFF;color:#6A4BE0} #who.r{background:#EAF1FF;color:#1565C0}
  #af{position:absolute;inset:0;z-index:30;pointer-events:none;visibility:hidden;transition:visibility 0s .6s;font-family:Poppins,sans-serif}
  #af.on{visibility:visible;transition:none}
  #af .dimbg{position:absolute;inset:0;background:rgba(20,20,30,.45);opacity:0;transition:opacity .4s}
  #af.on .dimbg{opacity:1}
  #af .sh{position:absolute;left:0;right:0;bottom:0;background:#fff;border-radius:28px 28px 0 0;padding:10px 18px 30px;transform:translateY(110%);transition:transform .5s cubic-bezier(.3,.9,.3,1)}
  #af.on .sh{transform:none}
  #af .hd{width:40px;height:5px;border-radius:3px;background:#D9DAE3;margin:0 auto 14px}
  #af h3{margin:0;font-size:21px;font-weight:700;color:#030213} #af .sub{font-size:13.5px;color:#717182;margin:2px 0 16px}
  #af .op{display:flex;align-items:center;gap:14px;padding:14px;border:1px solid #E8E9F0;border-radius:18px;margin-bottom:10px}
  #af .op i{width:42px;height:42px;border-radius:13px;background:#EEF3FF;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px}
  #af .op b{display:block;font-size:15.5px;font-weight:600;color:#030213} #af .op span{font-size:12.5px;color:#8b8a99}
  #af .cn{text-align:center;font-weight:600;color:#1565C0;padding-top:6px;font-size:15px}
  #tst{position:absolute;left:14px;right:14px;top:58px;z-index:35;background:#14151F;color:#fff;border-radius:16px;padding:13px 16px;font:500 14px Poppins,sans-serif;display:flex;gap:10px;align-items:center;transform:translateY(-140px);transition:transform .45s cubic-bezier(.3,1.2,.4,1)}
  #tst.on{transform:none} #tst i{width:20px;height:20px;border-radius:50%;background:#2DBE7E;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:12px}`;
  document.head.appendChild(st);
  document.querySelector('.brand').insertAdjacentHTML('beforeend', '<span id="who"></span>');
  document.getElementById('phone').insertAdjacentHTML('beforeend', `
    <div id="af"><div class="dimbg"></div><div class="sh"><div class="hd"></div><h3>Add files</h3><div class="sub">Amelia Taylor · SG-28491 · Northstar Dental Lab</div>
      <div class="op" id="af-photo"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#1565C0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></i><div><b>Take a photo</b><span>Shade, bite or prep photos</span></div></div>
      <div class="op"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#1565C0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg></i><div><b>Choose from Photos</b><span>From your phone’s library</span></div></div>
      <div class="op"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#1565C0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg></i><div><b>Upload a scan</b><span>STL, PLY or OBJ</span></div></div>
      <div class="cn">Cancel</div></div></div>
    <div id="tst"><i>✓</i><span id="tst-t"></span></div>`);
});
const who = (t, c) => page.evaluate(([t, c]) => { const w = document.getElementById('who'); w.className = t ? `on ${c}` : ''; if (t) w.textContent = t; }, [t, c]);
const toast = async t => { await page.evaluate(t => { document.getElementById('tst-t').textContent = t; document.getElementById('tst').classList.add('on'); }, t); await wait(1500); await cls('#tst', 'on', false); };
// The Files tab gets an "Add files" tile (mock), then the new photo appears beside the others
const addTile = () => appFrame().evaluate(() => {
  const scan = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Intraoral scan'));
  if (!scan || document.getElementById('addtile')) return;
  const t = scan.cloneNode(true); t.id = 'addtile';
  t.style.cssText = 'border:2px dashed #9DB8F2;background:#F5F8FF';
  t.querySelector('span').innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#1565C0" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  t.querySelector('span').style.background = '#E3ECFF';
  t.querySelector('p').textContent = 'Add files'; t.querySelector('p').style.color = '#1565C0'; t.querySelector('p').style.fontWeight = '600';
  scan.after(t);
});
const newPhoto = () => appFrame().evaluate(() => {
  const shade = [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Shade photo'));
  const add = document.getElementById('addtile');
  if (!shade || !add) return;
  const n = shade.cloneNode(true); n.querySelector('p').textContent = 'Bite photo · just now';
  n.style.cssText = 'box-shadow:0 0 0 2px #4D8EF7;transition:box-shadow 1s'; add.before(n);
  setTimeout(() => { n.style.boxShadow = 'none'; }, 1600);
  const tab = [...document.querySelectorAll('button')].find(b => /^Files\s*3$/.test(b.textContent.trim()));
  if (tab) tab.innerHTML = tab.innerHTML.replace('>3<', '>4<');
});

// ── Preload the sign-in screen behind the mocks
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await page.evaluate(() => { document.getElementById('app').src = '/go/lite/signin'; });
await page.waitForFunction(() => { const d = document.getElementById('app').contentDocument; return d && d.body && d.body.innerText.includes('Welcome back'); });
await app.locator('input[type="email"]').first().fill('');
await page.evaluate(() => document.getElementById('app').contentDocument.activeElement?.blur());
await set('#mock', safari); await cls('#mock', 'hide', false);
await card(`${ICON}<h1>Smile Genius Go</h1><p>Your practice’s lab work,<br>sorted from your phone.</p>`); await cls('#card', 'hide', false);
await wait(800);

await rec.start();
await wait(300);

await s.scene('hook', '', async () => { await wait(2400); });
await cls('#card', 'hide', true);

await s.scene('install', 'No app store. Open <b>go.smilegenius.app/install</b> and add it to your home screen.', async () => {
  await wait(900);
  await s.tap(page.locator('#share'), { click: false });
  await cls('#dim', 'on', true); await cls('#sheet', 'up', true); await wait(800);
  await s.tap(page.locator('#a2h'), { click: false });
  await page.evaluate(() => { document.getElementById('addpage').style.transform = 'none'; }); await wait(900);
  await s.tap(page.locator('#add'), { click: false });
  await s.hideTap();
  await set('#mock', home); await wait(1300);
});

await s.scene('signin', 'Sign in with your <b>Smile Genius account</b>.', async () => {
  await s.tap(page.locator('#sgicon i'), { click: false, hold: 150 });
  await s.hideTap();
  await cls('#mock', 'hide', true); await wait(500);
  const email = app.locator('input[type="email"]').first();
  await s.tap(email); await email.pressSequentially('reception@camdendental.co.uk', { delay: 12 });
  const pw = app.locator('input[type="password"]').first();
  await s.tap(pw, { hold: 60 }); await pw.pressSequentially('camden2026', { delay: 14 });
  await pw.press('Enter');
  await s.hideTap();
});

await s.scene('home', 'Your home screen shows <b>what needs doing today</b>.', async () => {
  await wait(500);
  await s.tap(app.getByText('Overdue', { exact: true }).first(), { click: false, hold: 700 });
  await s.tap(app.getByText('To dispatch', { exact: true }).first(), { click: false, hold: 700 });
  await s.tap(app.getByText('On hold', { exact: true }).first(), { click: false, hold: 500 });
  await s.hideTap();
});

// ── Dentists
await who('For dentists', 'd');
await s.scene('create', 'Snap the prescription. <b>Go fills in the case</b> for you.', async () => {
  await s.tap(app.getByText('Create lab work').first(), { hold: 500 });
  await s.tap(app.getByRole('button', { name: 'Take photo' }));
  await s.hideTap();
  await app.getByRole('button', { name: /Ready for Dispatch/ }).waitFor({ timeout: 15000 });
  await wait(1700);
  await s.tap(app.getByRole('button', { name: /Ready for Dispatch/ }), { hold: 600 });
  await s.hideTap();
});

await go('/go/lite/work/SG-28491');
await s.scene('files', 'Missed a photo or a scan? <b>Add it at any time</b>.', async () => {
  await wait(300);
  await s.tap(app.getByRole('button', { name: /^Files/ }).first(), { hold: 300 });
  await addTile(); await wait(300);
  await s.tap(app.locator('#addtile'), { click: false, hold: 100 });
  await cls('#af', 'on', true); await wait(700);
  await s.tap(page.locator('#af-photo'), { click: false, hold: 100 });
  await cls('#af', 'on', false); await s.hideTap(); await wait(400);
  await newPhoto(); await toast('Bite photo added to SG-28491');
});

await go('/go/lite/work/SG-28520');
await s.scene('status', 'See <b>where every case is</b>, from the lab to your surgery.', async () => {
  await wait(900);
  await s.tap(app.getByRole('button', { name: 'Activity', exact: true }), { hold: 1200 });
  await s.hideTap();
});

// ── Reception
await go('/go/lite/work');
await who('For reception', 'r');
await s.scene('search', 'Search for any patient. <b>Their case is right there</b>.', async () => {
  await wait(300);
  const sb = app.getByPlaceholder('Search patient, dentist or lab');
  if (!(await sb.isVisible())) await s.tap(app.getByRole('button', { name: /search/i }).first(), { hold: 200 });
  await s.tap(sb); await sb.pressSequentially('Amelia', { delay: 70 });
  await page.evaluate(() => document.getElementById('app').contentDocument.activeElement?.blur());
  await wait(500);
  await s.tap(app.getByText('SG-28491', { exact: true }).first(), { hold: 300 });
  await s.hideTap();
});

await s.scene('print', '<b>Print the order form</b> in one tap.', async () => {
  await wait(200);
  await s.tap(app.getByText('Order form', { exact: true }).first(), { hold: 600 });
  await s.tap(app.getByRole('button', { name: 'Print order form' }), { hold: 200 });
  await s.hideTap();
});

await s.scene('dispatch', 'Print the label and <b>mark it dispatched</b>.', async () => {
  await wait(200);
  await s.tap(app.getByRole('button', { name: 'Dispatch', exact: true }), { hold: 400 });
  await s.tap(app.getByRole('button', { name: 'Print label' }), { hold: 200 });
  await s.tap(app.getByRole('button', { name: /Mark as dispatched/ }).first(), { hold: 300 });
  await s.tap(app.getByRole('button', { name: 'DPD', exact: true }), { hold: 150 });
  await s.tap(app.getByRole('button', { name: /Mark as dispatched/ }).last(), { hold: 200 });
  await s.hideTap();
});

await go('/go/lite/deliveries?tab=arriving');
await s.scene('received', 'Work arrived? <b>Mark it as received</b>. Done.', async () => {
  await wait(500);
  await s.tap(app.getByRole('button', { name: 'Mark as received' }).first(), { hold: 400 });
  await s.tap(app.getByRole('button', { name: 'Yes, received' }), { hold: 200 });
  await s.hideTap();
});

await who('', '');
await card(`${ICON}<h1>Smile Genius Go</h1><p>Your practice’s lab work, sorted.</p><div class="url">${INSTALL_URL}</div><div class="qr">${qr}</div><div class="small">Scan to install on your phone</div>`);
await cls('#card', 'hide', false);
await s.scene('cta', '', async () => { await wait(400); });
await wait(900);

const r = await rec.stop();
console.log(JSON.stringify(r));
await browser.close();
