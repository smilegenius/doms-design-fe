// Records the lab FAQ video ("5 questions labs ask us", 16:9, 1920x1080) from compose.html.
// Each scene starts on its voiceover line; inside a scene, screens and callouts land just before the
// words that name them, using the ElevenLabs character timings in vo/faq-<id>.json.
//   REC_DIR=<playwright dir> OUT_DIR=<scratch> MUSIC=../go-launch/vo/music.mp3 node record.mjs
//   then: SIZE=1920x1080 OUT_DIR=<scratch> MUSIC=… node ../go-launch/video/build.mjs faq dist/lab-faq.mp4
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, recorder, stage, voiceover, wait, QR } from '../go-launch/video/lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(process.env.OUT_DIR, 'faq');
const { faq: lines } = JSON.parse(fs.readFileSync(path.join(HERE, 'vo.json'), 'utf8'));
process.env.VO_DIR = path.join(HERE, 'vo');
const vo = voiceover('faq', lines, path.join(OUT, 'vo'));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'vo.json'), JSON.stringify(vo, null, 2));

// Seconds into a clip where `phrase` starts being spoken.
const align = Object.fromEntries(lines.map(l => [l.id, JSON.parse(fs.readFileSync(path.join(HERE, 'vo', `faq-${l.id}.json`), 'utf8'))]));
const said = (id, phrase) => {
  const i = lines.find(l => l.id === id).text.indexOf(phrase);
  if (i < 0) throw new Error(`"${phrase}" not in ${id}`);
  return align[id].character_start_times_seconds[i];
};

const { browser, ctx, page } = await open({
  html: fs.readFileSync(path.join(HERE, 'compose.html'), 'utf8'), origin: 'http://faq.smilegenius.test', width: 1280, height: 720, scale: 1.5,
});
// This video's screens live in ./screens (registered last, so it wins over lib's ../screens route).
await ctx.route('**/__asset/*', r => {
  const f = path.join(HERE, 'screens', decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()));
  return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 });
});
await page.reload();
await page.evaluate(() => document.fonts.ready);
const qr = await QR.toDataURL('https://www.smilegeniusdental.com/start-free', { margin: 0, width: 300, color: { dark: '#141A33', light: '#FFFFFF' } });
await page.evaluate(src => { document.getElementById('qr').src = src; }, qr);
await page.evaluate(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));

const rec = await recorder(page, OUT, { maxWidth: 1920, maxHeight: 1080 });
const s = stage(page, rec, vo);
const js = (fn, ...a) => page.evaluate(fn, a);
const show = (id, on = true) => js(([id, on]) => window.show(id, on), id, on);
const only = id => js(([id]) => window.only(id), id);
const cls = (id, c, on = true) => js(([id, c, on]) => window.cls(id, c, on), id, c, on);
const css = (id, p, v) => js(([id, p, v]) => window.css(id, p, v), id, p, v);
const cap = html => s.caption(html);

// Inside a scene: run steps at the moment their phrase is spoken, `lead` seconds early.
// The clip plays from the scene mark + 0.35 s (build.mjs).
async function cues(id, steps, lead = 0.35) {
  const t0 = rec.now();
  for (const [phrase, fn] of steps) {
    const at = t0 + 0.35 + (phrase ? said(id, phrase) : 0) - lead;
    const ms = (at - rec.now()) * 1000;
    if (ms > 0) await wait(ms);
    await fn();
  }
}

await only('hook');
await wait(600);
await rec.start();
await wait(400);

await s.scene('hook', '', async () => {
  await cues('hook', [
    ['five questions', () => cap('')],
  ]);
});

await s.scene('q1', '', () => cues('q1', [
  [null, () => only('qc1')],
  ['No.', async () => { await only('v1'); await cap('No. Your dentists <b>change nothing.</b>'); }],
  ['from their scanner', async () => { await css('s1', 'transform', 'translate(-219px,-250px) scale(1.15)'); await wait(1100); await show('r1'); await show('c1a'); }],
  ['The only change', () => cap('The only change is <b>on your side.</b>')],
  ['Every case, from every source', async () => { await show('c1b'); await cap('Every case, every source: <b>one funnel.</b>'); }],
]));

await s.scene('q2', '', () => cues('q2', [
  [null, () => only('qc2')],
  ['Yes.', async () => { await only('v2'); await show('w2'); await cap('Every file, <b>on the case it belongs to.</b>'); }],
  ['Preview any scan', async () => { await cap('Preview scans in 3D, <b>no download needed.</b>'); await css('jawD', 'transform', 'scale(1.35) rotate(-25deg)'); }],
  ['on your computer', () => show('t2a')],
  ['on our mobile app', async () => { await show('p2'); await show('t2b'); await css('jaw', 'transform', 'scale(1.5)'); }],
  ['without downloading', async () => { await css('jaw', 'transform', 'scale(1.3) rotate(-35deg)'); await css('jawD', 'transform', 'scale(1) rotate(0deg)'); }],
  ['And when you do need', async () => { await css('jaw', 'transform', 'scale(1) rotate(0deg)'); await cls('dl', 'hl'); await cap('Need the file? <b>Ready to download.</b>'); }],
]));

await s.scene('q3', '', () => cues('q3', [
  [null, () => only('qc3')],
  ['Yes.', async () => { await only('v3'); await cap('A conformity statement, <b>on every order.</b>'); await show('c3a'); }],
  ['comes with', () => css('of', 'transform', 'translateY(-357px)')],
  ['patient conformity statement', () => show('r3')],
  ['created automatically', () => show('c3b')],
  ['ready to sign', () => show('c3c')],
]));

await s.scene('q4', '', () => cues('q4', [
  [null, () => only('qc4')],
  ['Yes.', async () => { await only('v4'); await cap('Impressions? <b>Enter the case yourself.</b>'); }],
  ['on our mobile app', () => show('p4')],
  ['or on the web', () => show('w4')],
  ['patient, teeth', () => css('wf', 'opacity', '1')],
  ['From then on', async () => { await show('trk4'); await cap('Then tracked to dispatch, <b>like a scan.</b>'); await js(() => document.querySelector('#trk div:nth-child(1)').classList.add('on')); }],
  ['tracked to dispatch', () => js(() => document.querySelector('#trk div:nth-child(2)').classList.add('on'))],
  ['just like a scan', () => js(() => document.querySelector('#trk div:nth-child(3)').classList.add('on'))],
]));

await s.scene('q5', '', () => cues('q5', [
  [null, () => only('qc5')],
  ['No.', async () => { await only('v5'); await show('m1'); await cap('Use the email <b>you already have.</b>'); }],
  ['in a couple of clicks', () => show('m2')],
  ['Emails to your dentists', async () => { await show('m3'); await cap('Sent from <b>your own address.</b>'); }],
]));

await s.scene('cta', '', () => cues('cta', [
  [null, () => only('end')],
  ['Start free', () => show('cta')],
]));
await wait(2200);

await rec.stop();
await browser.close();
console.log('recorded', OUT);
