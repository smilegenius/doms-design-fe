// Records the Nurture Groups cut (9:16, ~30 s): outcomes first, very little product.
// Big outcome cards with short glimpses of the clinic side of Go (/go/lite), then a book-demo card.
// Needs the dev server on :5173.
//   REC_DIR=<...> OUT_DIR=<...> VO_DIR=<...> MUSIC=<...> node record-groups.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, recorder, stage, voiceover, wait, QR } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'groups');
const lines = JSON.parse(fs.readFileSync(path.join(HERE, '../vo.json'), 'utf8')).groups;
const vo = voiceover('groups', lines, path.join(process.env.OUT_DIR, 'vo'));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'vo.json'), JSON.stringify(vo, null, 2));

const DEMO_URL = 'smilegeniusdental.com/book-demo';
const qr = await QR.toString('https://www.' + DEMO_URL, { type: 'svg', margin: 0, color: { dark: '#030213', light: '#FFFFFF' } });

const { browser, page } = await open({ html: fs.readFileSync(path.join(HERE, 'compose.html'), 'utf8') });
const rec = await recorder(page, OUT);
const s = stage(page, rec, vo);
const appFrame = () => page.frames().find(f => f.url().includes('/go/'));
const app = page.frameLocator('#app');
const set = (sel, html) => page.evaluate(([sel, html]) => { document.querySelector(sel).innerHTML = html; }, [sel, html]);
const cls = (sel, c, on) => page.evaluate(([sel, c, on]) => document.querySelector(sel).classList.toggle(c, on), [sel, c, on]);
const go = u => appFrame().evaluate(u => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, u);
const ICON = `<div class="appicon"><img src="/favicon.svg"></div>`;

// Outcome card styles
await page.evaluate(() => {
  const st = document.createElement('style');
  st.textContent = `
  #card .big{font-size:50px;line-height:1.12;font-weight:800;letter-spacing:-1.5px;margin:0;color:#030213}
  #card .big b{background:linear-gradient(90deg,#4D8EF7,#8F7BFF);-webkit-background-clip:text;background-clip:text;color:transparent}
  #card .kick{font-size:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#6A4BE0;margin-bottom:22px}
  #card .chips{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:36px;max-width:440px} #card .chips span{background:#F0EBFF;color:#5B3FD0;font-weight:600;font-size:18px;padding:10px 18px;border-radius:999px}
  #card .st{background:#F6F7FB;border:1px solid #E8E9F0;border-radius:22px;padding:18px 20px;min-width:140px;text-align:left}
  #card .st b{display:block;font-size:30px;font-weight:800;color:#1565C0} #card .st span{font-size:14px;color:#5A5568;font-weight:500}
  #card .btn{margin-top:30px;background:linear-gradient(90deg,#4D8EF7,#8F7BFF);color:#fff;font-weight:700;font-size:22px;padding:16px 34px;border-radius:999px;box-shadow:0 12px 28px rgba(77,142,247,.35)}
  #card .in{animation:rise .7s cubic-bezier(.2,.9,.3,1) both} #card .in2{animation:rise .7s .25s cubic-bezier(.2,.9,.3,1) both} #card .in3{animation:rise .7s .5s cubic-bezier(.2,.9,.3,1) both}
  @keyframes rise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}`;
  document.head.appendChild(st);
});

// Sign in before recording; nothing of this is seen
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); document.getElementById('app').src = '/go/lite/signin'; });
await page.waitForFunction(() => document.getElementById('app').contentDocument?.body?.innerText.includes('Welcome back'));
const email = app.locator('input[type="email"]').first(); await email.fill('ops@brightsmilegroup.co.uk');
const pw = app.locator('input[type="password"]').first(); await pw.fill('group2026'); await pw.press('Enter');
await page.waitForFunction(() => document.getElementById('app').contentDocument?.body?.innerText.includes('All my practices'));
await page.evaluate(() => document.getElementById('app').contentDocument.activeElement?.blur());

await set('#card', `<div class="kick in">For dental groups</div><p class="big in2">Every practice.<br>Every lab case.<br><b>One clear picture.</b></p>`);
await cls('#card', 'hide', false);
await wait(600);

await rec.start();
await wait(300);

await s.scene('hook', '', async () => { await wait(1800); });
await cls('#card', 'hide', true);

await s.scene('send', 'Cases sent in <b>under a minute</b>, straight from the prescription.', async () => {
  await wait(600);
  await go('/go/lite/new'); await wait(300);
  await app.getByRole('button', { name: 'Take photo' }).click();
  await app.getByRole('button', { name: /Ready for Dispatch/ }).waitFor({ timeout: 15000 });
  await wait(700);
  await app.getByRole('button', { name: /Ready for Dispatch/ }).click();
});

await go('/go/lite/deliveries?tab=arriving');
await s.scene('track', 'Know what’s <b>going out</b>, what’s <b>coming back</b>, and what’s late.', async () => {
  await wait(1200);
  await app.getByRole('button', { name: /^To dispatch/ }).first().click().catch(() => {});
});

await set('#card', `<p class="big in">No more calls<br>to <b>chase the lab</b>.</p>
  <div class="chips in3"><span>Every case tracked</span><span>Late work flagged</span><span>Chair to lab and back</span></div>`);
await cls('#card', 'hide', false);
await s.scene('calls', '', async () => { await wait(400); });

await set('#card', `${ICON}<h1 class="in">See it for your group</h1><p class="in2">A short demo, built around how your practices work.</p>
  <div class="btn in3">Book a demo</div><div class="url" style="margin-top:18px">${DEMO_URL}</div><div class="qr">${qr}</div>`);
await s.scene('cta', '', async () => { await wait(400); });
await wait(1200);

const r = await rec.stop();
console.log(JSON.stringify(r));
await browser.close();
