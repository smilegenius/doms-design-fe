// Records the Bulk Actions video (16:9, 1920x1080) from portal.html, the Lab Portal "All Cases"
// page rebuilt from the live app's screenshots, framed in a browser window with camera moves.
// Order: tick cases → download (one zip, no questions) → print order forms → accept.
//   REC_DIR=<...> OUT_DIR=<...> VO_DIR=<...> MUSIC=<...> node record-bulk.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, recorder, stage, voiceover, wait } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'bulk');
const lines = JSON.parse(fs.readFileSync(path.join(HERE, '../vo.json'), 'utf8')).bulk;
const vo = voiceover('bulk', lines, path.join(process.env.OUT_DIR, 'vo'));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'vo.json'), JSON.stringify(vo, null, 2));

const ORIGIN = 'http://portal.smilegenius.test';
const VW = 1140, VH = 566, IW = 1440, IH = 1200;
const PICK = [0, 2, 3, 4];  // rows to tick (all Received, all with a delivery date)

const { browser, ctx, page } = await open({
  html: fs.readFileSync(path.join(HERE, 'compose-bulk.html'), 'utf8'), origin: ORIGIN, width: 1280, height: 720, scale: 1.5,
});
await ctx.route('**/__portal', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(HERE, 'portal.html'), 'utf8') }));
await ctx.route('**/favicon.svg', r => r.fulfill({ path: path.join(HERE, '../../../public/favicon.svg') }));
const rec = await recorder(page, OUT, { maxWidth: 1920, maxHeight: 1080 });
const s = stage(page, rec, vo, { dom: true });
const app = page.frameLocator('#app');
const cls = (sel, c, on) => page.evaluate(([sel, c, on]) => document.querySelector(sel).classList.toggle(c, on), [sel, c, on]);
const event = type => page.waitForFunction(t => window.events.find(e => e.type === t), type, { timeout: 30000 }).then(h => h.jsonValue());

async function cam(sc, x, y, ms = 1000) {
  x = Math.max(0, Math.min(x, IW - VW / sc)); y = Math.max(0, Math.min(y, IH - VH / sc));
  await page.evaluate(([s, x, y]) => { document.getElementById('cam').style.transform = `translate(${-x * s}px, ${-y * s}px) scale(${s})`; }, [sc, x, y]);
  await wait(ms);
}
const box = loc => loc.evaluate(e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
async function focus(loc, sc, { dx = 0, dy = 0, ms } = {}) {
  const r = await box(loc);
  await cam(sc, r.x + r.w / 2 - VW / (2 * sc) + dx, r.y + r.h / 2 - VH / (2 * sc) + dy, ms);
}
const card = html => page.evaluate(h => { const c = document.getElementById('card'); c.innerHTML = h; c.classList.remove('hide'); }, html);
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg></div>`;

// ── Set up off camera
await cam(VW / IW, 0, 0, 50);
await page.evaluate(() => { document.getElementById('app').src = '/__portal'; });
await page.waitForFunction(() => document.getElementById('app').contentDocument?.querySelector('.row.r'));
await page.evaluate(() => document.getElementById('app').contentDocument.fonts.ready);
await card(`${LOGO}<h1>Bulk Actions</h1><p>New in your Smile Genius Lab Portal</p>`);
await wait(800);

await rec.start();
await wait(300);

await s.scene('hook', 'Monday morning. <b>A pile of new cases</b>, waiting.', async () => {
  await wait(1500);
  await cls('#card', 'hide', true);
  await wait(500);
  await cam(0.82, 0, 120, 1400);
});

const rows = app.locator('.row.r');
await s.scene('select', 'With <b>Bulk Actions</b>, just tick the cases you want.', async () => {
  for (const i of PICK) await s.tap(rows.nth(i).locator('.cb'), { hold: 200 });
  await s.hideTap();
  await wait(300);
  await cam(1.05, 20, (await box(app.locator('#bar'))).y - 150, 900);
});

await s.scene('download', '<b>1. Download files</b>. Every scan, photo and order form, in <b>one zip</b>, a folder per case.', async () => {
  await s.tap(app.locator('#dl'));
  await s.hideTap();
  const ev = await event('downloaded');
  const day = '2026-12-03';
  const name = `Case_files_${ev.n}_cases_${day}`;
  await page.evaluate(([name]) => {
    document.getElementById('dlname').textContent = name + '.zip';
    document.getElementById('dlsub').textContent = 'Done · 214 MB';
    document.getElementById('dlb').classList.remove('hide');
  }, [name]);
  await wait(900);
  // The zip's real layout: one folder per case (CaseID_Patient), with the order form, Rx, scans and photos.
  const items = [];
  ev.cases.forEach((c, i) => {
    items.push(`<div class="it"><span class="fd"></span><b style="font-weight:600">${c.id}_${c.p}</b><span class="k">${i === 0 ? '' : '21 items'}</span></div>`);
    if (i === 0) [[`${c.id}_Order_Form.pdf`, 'pdf', 'hl'], [`017_Rx_${c.scid}.pdf`, 'pdf'], [`018_${c.scid}_shell_occlusion_u.stl`, 'stl'], [`019_${c.scid}_shell_occlusion_l.stl`, 'stl'], ['001_gallery_penta_upper_m.jpg', 'jpg'], ['002_gallery_penta_patientright_m.jpg', 'jpg']]
      .forEach(([f, k, hl]) => items.push(`<div class="it f ${hl || ''}"><span class="fi ${k}"></span>${f}</div>`));
  });
  await page.evaluate(([name, html]) => {
    document.getElementById('zipname').textContent = name;
    document.getElementById('ziplist').innerHTML = html;
    document.getElementById('zip').classList.remove('hide');
    document.querySelectorAll('#ziplist .it').forEach((el, i) => setTimeout(() => el.classList.add('in'), 250 + i * 110));
  }, [name, items.join('')]);
  await wait(2800);
});
await cls('#zip', 'hide', true); await cls('#dlb', 'hide', true);

await s.scene('print', '<b>2. Print every order form</b> in one go. Pick the form and order, and <b>save it for your lab</b>.', async () => {
  await s.tap(app.locator('#pr'));
  await s.hideTap();
  await wait(300);
  await focus(app.locator('#modal'), 0.94, { dy: 10, ms: 800 });
  await s.tap(app.locator('#s-form .v'), { hold: 500 });
  await app.locator('#s-form li').nth(2).evaluate(e => e.classList.add('hov')); await wait(350);
  await app.locator('#s-form li').nth(2).evaluate(e => e.classList.remove('hov'));
  await s.tap(app.locator('#s-form li').nth(0), { hold: 250 });
  await s.tap(app.locator('#s-order .v'), { hold: 450 });
  await s.tap(app.locator('#s-order li').nth(3), { hold: 250 });
  await s.tap(app.locator('#save'), { hold: 350 });
  await s.tap(app.locator('#doprint'));
  await s.hideTap();
  const ev = await event('print');
  await page.evaluate(cases => {
    document.getElementById('pages').innerHTML = window.forms(cases);
    document.getElementById('pvn').textContent = `· ${cases.length} order forms · by delivery date`;
    const pg = document.getElementById('pages'); pg.style.transition = 'none'; pg.style.transform = 'none';
    document.getElementById('pv').classList.remove('hide');
    setTimeout(() => { pg.style.transition = 'transform 3.2s ease-in-out'; pg.style.transform = `translateX(${-(pg.scrollWidth - 1140 + 40)}px)`; }, 700);
  }, ev.cases);
  await wait(3600);
});
await cls('#pv', 'hide', true);

await s.scene('accept', '<b>3. Accept them all at once</b>. Every practice is notified.', async () => {
  await cam(0.82, 0, 160, 900);
  await s.tap(app.locator('#ac'));
  await s.hideTap();
  const ev = await event('accepted');
  await page.evaluate(n => { document.getElementById('tt').innerHTML = `<b>${n} cases accepted</b> · each practice has been notified`; document.getElementById('toast').classList.remove('hide'); }, ev.n);
  await wait(2000);
});

await card(`${LOGO}<h1>Bulk Actions</h1><p>Live now in your Smile Genius Lab Portal</p>
  <div class="chips"><div class="chip"><i>⤓</i>Download files</div><div class="chip"><i>⎙</i>Print order forms</div><div class="chip"><i>✓</i>Accept cases</div></div>`);
await s.scene('cta', '', async () => { await wait(300); });
await wait(1000);

const r = await rec.stop();
console.log(JSON.stringify(r));
await browser.close();
