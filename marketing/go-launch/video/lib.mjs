// Shared helpers for recording the launch videos: Playwright page set-up,
// CDP screencast capture, tap animation, captions and voiceover timing.
// Run with REC_DIR pointing at a folder that has `playwright` and `qrcode` installed.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const req = createRequire(path.join(process.env.REC_DIR || process.cwd(), 'x.js'));
export const { chromium } = req('playwright');
export const QR = req('qrcode');
export const wait = ms => new Promise(r => setTimeout(r, ms));

/** Voiceover clips: uses VO_DIR/<video>-<id>.(mp3|wav|aiff) if present (e.g. ElevenLabs exports), else macOS `say`. */
export function voiceover(video, lines, outDir) {
  const voDir = process.env.VO_DIR;
  const voice = process.env.SAY_VOICE || 'Daniel';
  fs.mkdirSync(outDir, { recursive: true });
  return lines.map(l => {
    let file = voDir && ['mp3', 'wav', 'aiff', 'm4a'].map(e => path.join(voDir, `${video}-${l.id}.${e}`)).find(f => fs.existsSync(f));
    if (!file) {
      file = path.join(outDir, `${video}-${l.id}.aiff`);
      execSync(`say -v ${JSON.stringify(voice)} -r ${process.env.SAY_RATE || 178} -o ${JSON.stringify(file)} ${JSON.stringify(l.text)}`);
    }
    const dur = parseFloat(execSync(`afinfo ${JSON.stringify(file)}`).toString().match(/estimated duration: ([\d.]+)/)[1]);
    return { ...l, file, dur };
  });
}

export async function open({ html, width = 600, height = 1067, scale = 1.8, origin = 'http://localhost:5173', init }) {
  // Screencast frames come out at device pixels only when the scale is forced at launch.
  const browser = await chromium.launch({ channel: 'chrome', args: [`--force-device-scale-factor=${scale}`] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: true });
  // The Go prototype collapses to 0 width below 640px (phone wrapper); give it full width for the recording.
  await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    if (!location.pathname.startsWith('/go')) return;
    const s = document.createElement('style');
    s.textContent = '.items-center.gap-3 > .relative{width:100%} ::-webkit-scrollbar{display:none}';
    document.head.appendChild(s);
  }));
  if (init) await ctx.addInitScript(init);
  await ctx.route('**/__compose', r => r.fulfill({ contentType: 'text/html', body: html }));
  // Real-app screenshots and cut-outs live in ../screens
  const SCREENS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../screens');
  await ctx.route('**/__asset/*', r => {
    const f = path.join(SCREENS, decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()));
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 });
  });
  const page = await ctx.newPage();
  await page.goto(`${origin}/__compose`);
  await page.evaluate(() => document.fonts.ready);
  return { browser, ctx, page };
}

/** Records every painted frame (CDP screencast) with its timestamp. */
export async function recorder(page, outDir, { maxWidth = 1080, maxHeight = 1920 } = {}) {
  const dir = path.join(outDir, 'frames');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const marks = [];
  cdp.on('Page.screencastFrame', async f => {
    const name = `${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(f.data, 'base64'));
    frames.push({ name, t: f.metadata.timestamp });
    try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {}
  });
  let t0 = null;
  return {
    async start() {
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: Number(process.env.SCREENCAST_Q || 92), maxWidth, maxHeight, everyNthFrame: 1 });
      // Nudge a repaint so the first frame arrives immediately
      await page.evaluate(() => { document.body.style.outline = '0 solid transparent'; });
      while (!frames.length) await wait(20);
      t0 = frames[0].t;
    },
    mark(id) { marks.push({ id, t: Date.now() / 1000 - t0 }); },
    /** Seconds since the first recorded frame (the video's timeline). */
    now() { return t0 == null ? 0 : Date.now() / 1000 - t0; },
    async stop() {
      const end = Date.now() / 1000;
      await cdp.send('Page.stopScreencast');
      const lines = [];
      frames.forEach((f, i) => {
        const next = i + 1 < frames.length ? frames[i + 1].t : end;
        lines.push(`file 'frames/${f.name}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
      });
      lines.push(`file 'frames/${frames[frames.length - 1].name}'`);
      fs.writeFileSync(path.join(outDir, 'frames.txt'), lines.join('\n'));
      fs.writeFileSync(path.join(outDir, 'marks.json'), JSON.stringify({ length: end - t0, marks }, null, 2));
      return { length: end - t0, marks };
    },
  };
}

/** Beat grid of MUSIC (video time, music trimmed so beat 0 = 0 s), from music-beats.json next to it. */
export function beatGrid() {
  const m = process.env.MUSIC;
  const f = m && path.join(path.dirname(m), 'music-beats.json');
  return f && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).beats : null;
}

export function stage(page, rec, vo, opts = {}) {
  const byId = Object.fromEntries(vo.map(v => [v.id, v]));
  const beats = opts.beats || beatGrid();
  // Wait until the next beat (every `every` beats) at or after video time t.
  const toBeat = async (t, every = 1) => {
    if (!beats) return;
    const next = beats.filter((_, i) => i % every === 0).find(b => b >= t);
    if (next != null) { const ms = (next - rec.now()) * 1000; if (ms > 0) await wait(ms); }
  };
  const caption = async html => {
    await page.evaluate(h => {
      const c = document.getElementById('cap');
      c.classList.add('out');
      setTimeout(() => { c.innerHTML = h; c.classList.remove('out'); }, 350);
    }, html);
  };
  const tapAt = async (x, y) => {
    await page.evaluate(([x, y]) => { const t = document.getElementById('tap'); t.classList.add('on'); t.style.left = x + 'px'; t.style.top = y + 'px'; }, [x, y]);
    await wait(480);
    await toBeat(rec.now());  // taps land on the beat
    await page.evaluate(() => { const t = document.getElementById('tap'); t.classList.remove('press'); void t.offsetWidth; t.classList.add('press'); });
    await wait(170);
  };
  return {
    caption,
    toBeat,
    /** Starts a scene: caption = the VO line (with optional <b> highlights), waits out the VO after `fn`. */
    async scene(id, html, fn) {
      const v = byId[id];
      const start = Date.now();
      rec.mark(id);
      await caption(html ?? v.text);
      if (fn) await fn();
      const left = (v.dur + 0.45) * 1000 - (Date.now() - start);
      if (left > 0) await wait(left);
      await toBeat(rec.now(), 2);  // scene changes land on every other beat
    },
    async tap(loc, { click = true, hold = 260 } = {}) {
      if (!opts.dom) await loc.scrollIntoViewIfNeeded().catch(() => {});
      const bb = await loc.boundingBox();
      if (!bb) throw new Error('No box for tap target');
      await tapAt(bb.x + bb.width / 2, bb.y + bb.height / 2);
      if (click) await (opts.dom ? loc.evaluate(e => e.click()) : loc.click());
      await wait(hold);
    },
    tapAt,
    async hideTap() { await page.evaluate(() => document.getElementById('tap').classList.remove('on')); },
  };
}
