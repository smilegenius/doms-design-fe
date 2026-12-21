// Captures the screens the lab FAQ video uses, at 2x (3x for the phone), into screens/.
// Every name is swapped for the standard marketing names first (Dr. Mary Jones, John Doe,
// ABC Dental Lab, Clinic Alpha/Beta/Gamma).
//   Needs: the prototype (npm run dev, :5173) and Growth designs (SALES Feedbacks vite, :5180).
//   REC_DIR=<folder with playwright> node shots.mjs
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(process.env.REC_DIR, 'x.js'))('playwright');
const OUT = path.join(HERE, 'screens');
fs.mkdirSync(OUT, { recursive: true });
const PORTAL = process.env.PORTAL || 'http://localhost:5173';
const GROWTH = process.env.GROWTH || 'http://localhost:5180';
const LAB_EMAIL = 'cases@abcdentallab.co.uk';
const only = process.argv[2];

const browser = await chromium.launch({ channel: 'chrome' });
async function newPage(viewport, scale = 2) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale });
  await ctx.addInitScript(() => {
    sessionStorage.setItem('smilegenius_user', JSON.stringify({ email: 'demo@smilegenius.co.uk', name: 'Demo', portals: ['supplier', 'admin'] }));
    sessionStorage.setItem('sg-go-auth', '1');
  });
  return ctx.newPage();
}
// Replace text in every text node and input value on the page.
const swap = (page, pairs) => page.evaluate(pairs => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) for (const [a, b] of pairs) if (n.textContent.includes(a)) n.textContent = n.textContent.split(a).join(b);
  document.querySelectorAll('input').forEach(i => { for (const [a, b] of pairs) if (i.value.includes(a)) i.value = i.value.split(a).join(b); });
}, pairs);
const settle = page => page.waitForTimeout(1500);
const want = k => !only || only === k;

// 1. Cases list (web): every patient is John Doe; the scanner banner is hidden so the list starts at the top.
if (want('cases')) {
  const page = await newPage({ width: 1440, height: 900 });
  await page.goto(`${PORTAL}/lab/cases`);
  await settle(page);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('div')].find(d => /Scanner Connection Expired/.test(d.textContent) && d.offsetHeight < 200 && d.offsetHeight > 40);
    if (b) b.style.display = 'none';
  });
  await settle(page);
  await page.evaluate(() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const r = n.parentElement.getBoundingClientRect();
      if (r.left > 1300 && /^[A-Z][a-z]+\.? [A-Z][a-z'-]+$/.test(n.textContent.trim())) n.textContent = 'John Doe';
    }
  });
  await page.screenshot({ path: path.join(OUT, 'lab-cases.png') });
  await page.context().close();
}

// 2. Order form with its conformity statement (Growth designs, sample C: UK statement, typed signature).
if (want('form')) {
  const page = await newPage({ width: 1440, height: 2200 });
  await page.goto(`${GROWTH}/growth/order-form/samples?config=C`);
  await page.waitForTimeout(2500);
  const sheet = page.locator('div.bg-white.shadow-md.rounded-sm').filter({ hasText: 'STATEMENT FOR A CUSTOM-MADE DEVICE' }).first();
  await swap(page, [
    ['Northgate Dental Lab', 'ABC Dental Lab'], ['Smile Genius Manchester', 'Clinic Alpha'],
    ['Dr. Webb', 'Dr. Mary Jones'], ['Isabella Hughes', 'John Doe'],
  ]);
  await sheet.evaluate(el => {
    // The made-up lab's logo says "Northgate": drop it (the lab's name stays in the header).
    el.querySelectorAll('img').forEach(i => { if (!/Smile Genius/i.test(i.alt)) i.style.display = 'none'; });
    // The case URL row points at localhost.
    [...el.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim() === 'Case URL')
      .forEach(e => { e.parentElement.style.display = 'none'; });
  });
  await settle(page);
  await sheet.screenshot({ path: path.join(OUT, 'order-form.png') });
  await page.context().close();
}

// 3. Manual case entry on the web: the Create case form, empty and filled in, without the upload panel.
if (want('web')) {
  const page = await newPage({ width: 1440, height: 900 });
  await page.goto(`${PORTAL}/lab/cases`);
  await settle(page);
  await page.getByRole('button', { name: 'New Case' }).first().click();
  await page.waitForTimeout(2000);
  const shot = async name => {
    const x = 392;
    await page.screenshot({ path: path.join(OUT, name), clip: { x, y: 56, width: 1440 - x, height: 760 } });
  };
  await shot('web-new-empty.png');
  await page.evaluate(() => {
    const set = (el, v) => { el.textContent = v; el.style.color = '#030213'; el.style.fontStyle = 'normal'; };
    const fill = (re, v) => document.querySelectorAll('input').forEach(i => { if (re.test(i.placeholder)) { i.placeholder = ''; i.value = v; } });
    fill(/^Search existing/, 'John Doe'); fill(/pick a clinic/i, 'Clinic Alpha'); fill(/pick a dentist/i, 'Dr. Mary Jones');
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const hits = []; let n;
    while ((n = w.nextNode())) hits.push(n);
    for (const t of hits) {
      const s = t.textContent.trim();
      if (/^Search or pick a clinic/.test(s)) set(t.parentElement, 'Clinic Alpha');
      if (/^Pick a dentist/.test(s)) set(t.parentElement, 'Dr. Mary Jones');
    }
    const ta = document.querySelector('textarea[placeholder^="Any specific"]');
    if (ta) ta.value = 'Impression received, upper arch. Zirconia crown on 16, shade A2. Return by 23 Dec.';
  });
  await settle(page);
  // The clinic picker re-renders its placeholder: fill it again right before the shot.
  await page.evaluate(() => document.querySelectorAll('p').forEach(p => {
    if (/^Search or pick a clinic/.test(p.textContent.trim())) { p.textContent = 'Clinic Alpha'; p.className = ''; p.style.cssText = 'font-size:14px;color:#030213'; }
  }));
  await page.waitForTimeout(150);
  await shot('web-new-filled.png');
  await page.context().close();
}

// 4. Manual case entry on the mobile app (Smile Genius Go), filled in.
if (want('go')) {
  const page = await newPage({ width: 390, height: 844 }, 3);
  await page.goto(`${PORTAL}/go/new/manual`);
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const ins = [...document.querySelectorAll('input')];
    const pat = ins.find(i => /patient/i.test(i.placeholder)); const lab = ins.find(i => /lab/i.test(i.placeholder));
    if (pat) { pat.value = 'John Doe'; pat.placeholder = ''; }
    if (lab) { lab.value = 'ABC Dental Lab'; lab.placeholder = ''; }
    document.activeElement?.blur();
  });
  await swap(page, [['Dr Olivia Reed', 'Dr. Mary Jones'], ['Camden Dental Studio', 'Clinic Alpha']]);
  await page.evaluate(() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const all = []; let n;
    while ((n = w.nextNode())) all.push(n);
    for (const t of all) {
      const s = t.textContent.trim();
      if (/GDC \d+/.test(s) || s === '·') t.textContent = '';
      const dark = v => { t.textContent = v; t.parentElement.style.color = '#030213'; };
      if (s === 'Search name or patient ID') dark('John Doe');
      if (s === 'Search for a lab') dark('ABC Dental Lab');
    }
  });
  await settle(page);
  await page.screenshot({ path: path.join(OUT, 'go-manual.png') });
  await page.context().close();
}

// 5. Email integration: the "connect your own mailbox" choice, then the Google Workspace step with the lab's address.
if (want('email')) {
  const page = await newPage({ width: 1440, height: 900 });
  await page.goto(`${PORTAL}/lab/settings?tab=case-scoring&sub=case-emails`);
  await settle(page);
  await page.getByText('Not Connected', { exact: false }).first().click();
  await settle(page);
  const dlg = page.locator('text=Email Integration').locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
  await dlg.screenshot({ path: path.join(OUT, 'email-connect.png') });
  await page.getByText('Google Workspace', { exact: false }).first().click();
  await page.waitForTimeout(2500);
  await swap(page, [['cases@smilegeniuslab.co.uk', LAB_EMAIL]]);
  const step = page.locator('text=Connect Google Workspace').locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
  await step.screenshot({ path: path.join(OUT, 'email-connected.png') });
  await page.context().close();
}

await browser.close();
console.log(fs.readdirSync(OUT).join('\n'));
