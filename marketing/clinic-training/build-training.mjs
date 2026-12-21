// Builds the clinic training film from script.json, the voiceover in vo/, music/music.mp3,
// the one-pager still and the source clips. 1920x1080, 30 fps, H.264 + AAC, burned-in captions,
// plus an .srt and YouTube chapter list.
//   REC_DIR=<folder with playwright> OUT_DIR=<scratch> node build-training.mjs
// (run render-onepager.mjs first, with the same OUT_DIR)
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.OUT_DIR;
const WORK = path.join(OUT, 'build');
const PNG = path.join(WORK, 'png');
const SEG = path.join(WORK, 'seg');
for (const d of [PNG, SEG]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
const DIST = path.join(HERE, 'dist');
fs.mkdirSync(DIST, { recursive: true });

const script = JSON.parse(fs.readFileSync(path.join(HERE, 'script.json'), 'utf8'));
const boxes = JSON.parse(fs.readFileSync(path.join(OUT, 'onepager', 'boxes.json'), 'utf8'));
const ONEPAGER = path.join(OUT, 'onepager', 'onepager.png');
const LOGO = fs.readFileSync(path.join(HERE, 'onepager.html'), 'utf8').match(/<svg[\s\S]*?<\/svg>/)[0];
const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const probe = f => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

const GAP = 0.6;        // silence after each line
const VO_IN = 0.15;     // voice starts this long into its scene
const CARD = 3.2;       // chapter title card
const LEAD = 1.6;       // music-only lead-in before the first line
// BURN_CAPTIONS=0 leaves captions out of the picture (the web page shows them as a track viewers can turn off);
// BURN_LABELS=0 drops the corner chapter label, which can cover what's on screen.
const BURN_CAPS = process.env.BURN_CAPTIONS !== '0';
const BURN_LABELS = process.env.BURN_LABELS !== '0';
const ENC = ['-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-video_track_timescale', '30000', '-an'];

const LABELS = {
  why: "Why we're going paperless", create: 'Dentists · Create a case', files: 'Dentists · Add clinical files',
  dispatch: 'Reception · Print and dispatch', received: 'Reception · Mark as received', chat: 'Everyone · Chat with your lab',
};
const WHO = { why: 'Everyone', create: 'Dentists', files: 'Dentists', dispatch: 'Reception', received: 'Reception', chat: 'Everyone' };
const RECAP_ITEMS = [
  'Shared scanner account? <b>Your name</b> in the scanner\'s comment box',
  'Clinical files go in the <b>order timeline</b>',
  'Reception: print the label or form, then <b>mark as dispatched</b>',
  'Work back? <b>Mark as received</b>',
];

// ── Captions: split each line into short chunks timed from ElevenLabs' character alignment
function chunks(s) {
  const al = JSON.parse(fs.readFileSync(path.join(HERE, 'vo', `${s.id}.json`), 'utf8'));
  const text = al.characters.join('');
  const parts = [];
  const re = /[^.!?]+[.!?]+["')]*\s*|[^.!?]+$/g;
  let m;
  while ((m = re.exec(text))) {
    let p = m[0], off = m.index;
    while (p.trim().length > 78) {  // split long sentences near the middle, at a comma or space
      const mid = Math.floor(p.length / 2);
      let cut = -1;
      for (let d = 0; d < mid; d++) {
        for (const i of [mid - d, mid + d]) if (cut < 0 && /[,;:]/.test(p[i]) && p[i + 1] === ' ') cut = i + 1;
        if (cut >= 0) break;
      }
      if (cut < 0 || cut < 20 || p.length - cut < 20) cut = p.lastIndexOf(' ', mid) + 1;
      parts.push({ t: p.slice(0, cut), off });
      p = p.slice(cut); off += cut;
    }
    if (p.trim()) parts.push({ t: p, off });
  }
  const show = x => x.replace(/support at smile genius dental dot com/gi, 'support@smilegeniusdental.com').replace(/HIPPA/g, 'HIPAA');
  return parts.map(p => ({ text: show(p.t.trim()), start: al.character_start_times_seconds[p.off + (p.t.length - p.t.trimStart().length)] }));
}

// Captions sit at the bottom unless that would cover the part being talked about.
function captionPos(seg) {
  if (seg.kind === 'card' && seg.scene.card === 'end') return 'raised';
  if (seg.kind === 'onepager' && seg.scene.show === 'favour') return 'top';
  return 'bottom';
}

// a cut is [from, to] or [from, to, {clip, hold}]: hold freezes its last frame for that many seconds
const cutLen = s => s.cuts.reduce((n, [a, b, o]) => n + b - a + (o?.hold || 0), 0);

// ── Screen/voice sync. A scene's `sync` lists [phrase, clip second] pairs: the clip is retimed piecewise so
// each action is on screen SCREEN_LEAD seconds before the voice says its phrase.
const SCREEN_LEAD = 0.3;
const MAX_SPEED = 1.15;   // never fast-forward the app more than this; slack becomes a freeze-frame instead
const align = {};
function wordAt(s, phrase) {
  const al = align[s.id] ||= JSON.parse(fs.readFileSync(path.join(HERE, 'vo', `${s.id}.json`), 'utf8'));
  const i = al.characters.join('').toLowerCase().indexOf(phrase.toLowerCase());
  if (i < 0) throw new Error(`${s.id}: "${phrase}" not in the voiceover`);
  return al.character_start_times_seconds[i];
}
// clip second -> position in the joined cuts (holds included)
function virt(s, src) {
  let acc = 0;
  for (const [a, b, o] of s.cuts) {
    if (src >= a - 1e-6 && src <= b + 1e-6) return acc + src - a;
    acc += b - a + (o?.hold || 0);
  }
  throw new Error(`${s.id}: sync second ${src} is outside its cuts`);
}
function syncPoints(seg) {
  const s = seg.scene, base = seg.lead + VO_IN;
  const pts = [{ out: 0, v: 0 }];
  for (const [ph, src] of s.sync) {
    const p = { out: Math.max(base + wordAt(s, ph) - SCREEN_LEAD, 0.1), v: virt(s, src), ph };
    const last = pts[pts.length - 1];
    if (p.out <= last.out + 0.05 || p.v <= last.v) throw new Error(`${s.id}: sync "${ph}" is out of order`);
    pts.push(p);
  }
  return pts;
}

// ── Timeline
const timeline = [];   // {kind, dur, scene?, chapter, ...}
script.chapters.forEach((c, ci) => {
  if (c.id !== 'hook' && c.id !== 'setup') {
    const n = script.chapters.filter((x, i) => i < ci && !['hook', 'setup', 'recap'].includes(x.id)).length + 1;
    timeline.push({ kind: 'chapter', dur: CARD, chapter: c, part: c.id === 'recap' ? 'Recap' : `Part ${n}`, who: WHO[c.id] });
  }
  c.scenes.forEach((s, si) => {
    const vo = probe(path.join(HERE, 'vo', `${s.id}.mp3`));
    const lead = ci === 0 && si === 0 ? LEAD : 0;
    let dur = lead + VO_IN + vo + GAP + (si === c.scenes.length - 1 && c.id === 'recap' ? 2.5 : 0);
    // never play a clip faster than 1.3x: hold the scene longer instead, so no action is cut off
    const seg = { kind: s.still ? 'still' : c.visual, chapter: c, scene: s, vo, lead, dur };
    if (s.cuts && s.sync) {
      const pts = syncPoints(seg), last = pts[pts.length - 1];
      seg.dur = Math.max(dur, last.out + (cutLen(s) - last.v) / MAX_SPEED);
    } else if (s.cuts) seg.dur = Math.max(dur, cutLen(s) / MAX_SPEED);
    timeline.push(seg);
  });
});
let t = 0;
for (const seg of timeline) { seg.at = t; t += seg.dur; }
const TOTAL = t;
console.log(`${timeline.length} segments, ${(TOTAL / 60).toFixed(2)} min`);

// ── Stills: cards, captions, labels (one browser session)
const { chromium } = createRequire(path.join(process.env.REC_DIR, 'x.js'))('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('file://' + path.join(HERE, 'cards.html'));
await page.evaluate(() => document.fonts.load('600 40px Poppins'));
const shot = async (file, kind, data) => {
  await page.evaluate(([k, d]) => window.render(k, d), [kind, { logo: LOGO, ...data }]);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: kind === 'caption' || kind === 'label' });
  return file;
};
for (const [i, seg] of timeline.entries()) {
  const id = String(i).padStart(3, '0');
  if (seg.kind === 'chapter') seg.png = await shot(path.join(PNG, `${id}-chapter.png`), 'chapter', { part: seg.part, title: seg.chapter.title, who: seg.who });
  if (seg.kind === 'card') {
    const s = seg.scene;
    seg.png = await shot(path.join(PNG, `${id}-card.png`), s.card, { items: s.card === 'recap' ? RECAP_ITEMS : s.items, step: s.step });
  }
  if (LABELS[seg.chapter.id] && seg.kind !== 'chapter') seg.label = await shot(path.join(PNG, `${id}-label.png`), 'label', { text: LABELS[seg.chapter.id] });
  if (seg.scene) {
    seg.caps = chunks(seg.scene);
    for (const [k, c] of seg.caps.entries()) {
      c.png = await shot(path.join(PNG, `${id}-cap${k}.png`), 'caption', { text: c.text, pos: captionPos(seg) });
      c.from = seg.lead + VO_IN + c.start;
      c.to = k + 1 < seg.caps.length ? seg.lead + VO_IN + seg.caps[k + 1].start : seg.lead + VO_IN + seg.vo + 0.25;
    }
  }
}
await browser.close();

// ── Segments
const overlays = (seg, firstIdx) => {
  // returns [extra inputs, filter suffix] overlaying the label and captions onto [base]
  const inputs = [], fc = [];
  let last = 'base', n = firstIdx;
  if (seg.label && BURN_LABELS) { inputs.push('-i', seg.label); fc.push(`[${last}][${n}:v]overlay=0:0[l${n}]`); last = `l${n}`; n++; }
  for (const c of BURN_CAPS ? seg.caps || [] : []) {
    inputs.push('-i', c.png);
    fc.push(`[${last}][${n}:v]overlay=0:0:enable='between(t,${c.from.toFixed(3)},${c.to.toFixed(3)})'[l${n}]`);
    last = `l${n}`; n++;
  }
  return { inputs, fc, last };
};

const SCALE = 2.4; // one-pager still is 1600x900 page px at 2.4x
function onepagerCrop(name) {
  if (name === 'why' || name === 'full') {
    const b = name === 'why' ? boxes.left : boxes.full;
    if (name === 'full') return { x: 0, y: 0, w: 3840, h: 2160 };
    return fit(b, 0.5);
  }
  if (name === 'benefitsAll') return fit(boxes.benefits, 0.95);  // the four benefits, inside the right column
  return fit(boxes[name], 0.62);
}
function unionBox(names) {
  const bs = names.map(n => boxes[n]);
  const x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y));
  return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y };
}
// a 16:9 crop around box b (page px) that the box fills to about `fill` of the width/height
function fit(b, fill) {
  let w = Math.max(b.w / fill, (b.h / fill) * 16 / 9, 640);
  w = Math.min(w, 1600);
  const h = w * 9 / 16;
  let x = b.x + b.w / 2 - w / 2, y = b.y + b.h / 2 - h / 2;
  x = Math.max(0, Math.min(1600 - w, x)); y = Math.max(0, Math.min(900 - h, y));
  const r = v => Math.round(v * SCALE / 2) * 2;
  return { x: r(x), y: r(y), w: r(w), h: r(h) };
}

for (const [i, seg] of timeline.entries()) {
  const out = path.join(SEG, `${String(i).padStart(3, '0')}.mp4`);
  seg.file = out;
  const D = seg.dur.toFixed(3);
  if (seg.kind === 'chapter' || seg.kind === 'card') {
    const { inputs, fc, last } = overlays(seg, 1);
    const base = `[0:v]scale=1920:1080,setsar=1,fps=30,fade=t=in:st=0:d=0.35[base]`;
    ff(['-loop', '1', '-t', D, '-i', seg.png, ...inputs, '-filter_complex', [base, ...fc].join(';'), '-map', `[${last}]`, '-t', D, ...ENC, out]);
  } else if (seg.kind === 'onepager') {
    const s = seg.scene;
    const c = onepagerCrop(s.show);
    const k = 1920 / c.w;
    const hl = !['why', 'benefitsAll'].includes(s.show) ? boxes[s.show] : null;
    let base = `[0:v]crop=${c.w}:${c.h}:${c.x}:${c.y},scale=1920:1080:flags=lanczos,setsar=1`;
    if (hl) {
      const pad = 10;
      const bx = Math.round((hl.x * SCALE - c.x) * k - pad), by = Math.round((hl.y * SCALE - c.y) * k - pad);
      const bw = Math.round(hl.w * SCALE * k + pad * 2), bh = Math.round(hl.h * SCALE * k + pad * 2);
      base += `,drawbox=x=${bx}:y=${by}:w=${bw}:h=${bh}:color=0xA59DFF@0.95:t=8`;
    }
    base += ',fade=t=in:st=0:d=0.25[base]';
    const { inputs, fc, last } = overlays(seg, 1);
    ff(['-loop', '1', '-t', D, '-i', ONEPAGER, ...inputs, '-filter_complex', [base, ...fc].join(';'), '-map', `[${last}]`, '-t', D, ...ENC, out]);
  } else if (seg.kind === 'still') {
    // a hi-res still (screens/*.png, 2x) with eased moves between focus boxes, each landing before its phrase
    const st = seg.scene.still;
    const img = path.join(HERE, 'screens', st.image + '.png');
    const B = JSON.parse(fs.readFileSync(path.join(HERE, 'screens', st.image + '.boxes.json'), 'utf8'));
    const IW = 4000, IH = 2250, K = 2;  // image px per CSS px
    const view = name => {
      if (name === 'full') return { cx: IW / 2, cy: IH / 2, w: IW };
      const bs = [].concat(name).map(n => B[n]);
      const x0 = Math.min(...bs.map(b => b.x)), y0 = Math.min(...bs.map(b => b.y));
      const x1 = Math.max(...bs.map(b => b.x + b.w)), y1 = Math.max(...bs.map(b => b.y + b.h));
      let w = Math.max((x1 - x0) / 0.9, ((y1 - y0) / 0.86) * 16 / 9) * K;
      w = Math.min(w, IW);
      const h = w * 9 / 16;
      const cx = Math.min(Math.max((x0 + x1) / 2 * K, w / 2), IW - w / 2), cy = Math.min(Math.max((y0 + y1) / 2 * K, h / 2), IH - h / 2);
      return { cx, cy, w };
    };
    const base0 = seg.lead + VO_IN;
    const keys = st.keys.map(k => ({ ...view(k.view), at: k.at === undefined ? 0 : Math.max(0, base0 + wordAt(seg.scene, k.at) - SCREEN_LEAD) }));
    const MOVE = 1.1;
    // value of one property over time: hold, then ease (smoothstep) into the next key, arriving at its time
    const ex = prop => {
      let e = keys[keys.length - 1][prop].toFixed(2);
      for (let j = keys.length - 1; j > 0; j--) {
        const a = keys[j - 1][prop], b = keys[j][prop], t1 = keys[j].at, t0 = Math.max(keys[j - 1].at, t1 - MOVE);
        const p = `clip((t-${t0.toFixed(3)})/${(t1 - t0).toFixed(3)},0,1)`;
        e = `if(lt(t,${t1.toFixed(3)}),${a.toFixed(2)}+(${(b - a).toFixed(2)})*${p}*${p}*(3-2*${p}),${e})`;
      }
      return e;
    };
    // zoom z = output px per image px; scale the still by z every frame, then cut a fixed 1920x1080 window
    const Z = `(1920/(${ex('w')}))`;
    const base = `[0:v]scale=w='trunc(${IW}*${Z}/2)*2+2':h='trunc(${IH}*${Z}/2)*2+2':eval=frame:flags=lanczos,` +
      `crop=1920:1080:x='(${ex('cx')})*${Z}-960':y='(${ex('cy')})*${Z}-540',setsar=1,fps=30,fade=t=in:st=0:d=0.25[base]`;
    const { inputs, fc, last } = overlays(seg, 1);
    ff(['-loop', '1', '-framerate', '30', '-t', D, '-i', img, ...inputs, '-filter_complex', [base, ...fc].join(';'), '-map', `[${last}]`, '-t', D, ...ENC, out]);
  } else if (seg.kind === 'clip') {
    const s = seg.scene;
    // the cleaned clips (app cropped to fill the frame, from the 1080p originals); see clean-clips.py
    const src = o => { const n = o?.clip || s.clip || seg.chapter.clip; const c = path.join(HERE, 'source', 'clean', n); return fs.existsSync(c) ? c : path.join(HERE, 'source', n); };
    const ins = s.cuts.flatMap(([a, b, o]) => ['-ss', String(a), '-t', String(b - a), '-i', src(o)]);
    const C = cutLen(s);
    const f = Math.min(MAX_SPEED, Math.max(0.6, C / seg.dur));  // speed factor; the rest is a freeze or a trim
    const cat = s.cuts.map(([, , o], j) => `[${j}:v]setpts=PTS-STARTPTS,fps=30,scale=1920:1080:flags=lanczos,setsar=1${o?.hold ? `,tpad=stop_mode=clone:stop_duration=${o.hold}` : ''}[c${j}]`).join(';');
    const joined = `${s.cuts.map((_, j) => `[c${j}]`).join('')}concat=n=${s.cuts.length}:v=1:a=0`;
    let join;
    if (s.sync) {
      // piecewise retime: each stretch between sync points plays at its own speed, freezes if it's early
      const pts = [...syncPoints(seg), { out: seg.dur, v: C }];
      const parts = [];
      seg.syncReport = [];
      for (let k = 0; k + 1 < pts.length; k++) {
        const p = pts[k], q = pts[k + 1];
        const dout = q.out - p.out;
        let v0 = p.v, v1 = q.v, r = (v1 - v0) / dout;
        if (r > MAX_SPEED) { r = MAX_SPEED; v0 = v1 - dout * r; }      // too much footage: jump ahead, keep the action
        else if (r < 0.85) r = 1;                                       // too little: play it, then hold the frame
        const hold = Math.max(0, dout - (v1 - v0) / r);
        parts.push(`trim=start=${v0.toFixed(3)}:end=${v1.toFixed(3)},setpts=(PTS-STARTPTS)/${r.toFixed(4)}${hold > 0.02 ? `,tpad=stop_mode=clone:stop_duration=${hold.toFixed(3)}` : ''}`);
        if (q.ph) seg.syncReport.push({ phrase: q.ph, screen: +q.out.toFixed(2), word: +(q.out + SCREEN_LEAD).toFixed(2) });
      }
      join = `${joined},split=${parts.length}${parts.map((_, k) => `[s${k}]`).join('')};` +
        parts.map((p, k) => `[s${k}]${p}[r${k}]`).join(';') + ';' +
        `${parts.map((_, k) => `[r${k}]`).join('')}concat=n=${parts.length}:v=1:a=0,tpad=stop_mode=clone:stop_duration=1,trim=0:${D},setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.2[base]`;
    } else {
      join = `${joined},setpts=PTS/${f.toFixed(4)},tpad=stop_mode=clone:stop_duration=${seg.dur.toFixed(3)},trim=0:${D},setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.2[base]`;
    }
    const { inputs, fc, last } = overlays(seg, s.cuts.length);
    seg.speed = f;
    ff([...ins, ...inputs, '-filter_complex', [cat, join, ...fc].join(';'), '-map', `[${last}]`, '-t', D, ...ENC, out]);
  }
  process.stdout.write(`\rsegment ${i + 1}/${timeline.length}`);
}
console.log();

// ── Join video
const list = path.join(WORK, 'segments.txt');
fs.writeFileSync(list, timeline.map(s => `file '${s.file}'`).join('\n'));
const video = path.join(WORK, 'video.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);

// ── Audio: voice at each scene, music bed ducked under it, loudness normalised
const voSegs = timeline.filter(s => s.scene);
const ain = [];
let afc = '';
voSegs.forEach((s, j) => {
  ain.push('-i', path.join(HERE, 'vo', `${s.scene.id}.mp3`));
  const ms = Math.round((s.at + s.lead + VO_IN) * 1000);
  afc += `[${j + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[v${j}];`;
});
const T = TOTAL.toFixed(3);
afc += `${voSegs.map((_, j) => `[v${j}]`).join('')}amix=inputs=${voSegs.length}:normalize=0,apad,atrim=0:${T}[vo];[vo]asplit[vo1][vo2];`;
const mi = voSegs.length + 1;
afc += `[${mi}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${T},volume=${process.env.MUSIC_VOL || 0.2}[bed];`;
afc += `[bed][vo1]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=600[duck];`;
afc += `[duck]afade=t=in:d=0.8,afade=t=out:st=${(TOTAL - 3).toFixed(2)}:d=3[bedf];`;
afc += `[bedf][vo2]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]`;
const audio = path.join(WORK, 'audio.m4a');
ff(['-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${T}`, ...ain, '-stream_loop', '-1', '-i', path.join(HERE, 'music', 'music.mp3'),
  '-filter_complex', afc.replace(/\[(\d+):a\]/g, (m, n) => `[${n}:a]`), '-map', '[a]', '-c:a', 'aac', '-b:a', '160k', '-t', T, audio]);

const final = path.join(DIST, 'clinic-training.mp4');
ff(['-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', '-shortest', final]);

// ── Subtitles + chapters
const ts = (x, sep = ',') => { const h = Math.floor(x / 3600), m = Math.floor(x / 60) % 60, s = Math.floor(x % 60), ms = Math.round((x % 1) * 1000); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms).padStart(3, '0')}`; };
let n = 0;
const srt = timeline.flatMap(s => (s.caps || []).map(c => `${++n}\n${ts(s.at + c.from)} --> ${ts(s.at + c.to)}\n${c.text}\n`)).join('\n');
fs.writeFileSync(path.join(DIST, 'clinic-training.srt'), srt);
// cue placement follows captionPos, so a caption never sits over the part of the screen being talked about
const cueAt = { top: ' line:6%', raised: ' line:62%', bottom: '' };
const vtt = 'WEBVTT\n\n' + timeline.flatMap(s => (s.caps || []).map(c => `${ts(s.at + c.from, '.')} --> ${ts(s.at + c.to, '.')}${cueAt[captionPos(s)]}\n${c.text}\n`)).join('\n');
fs.writeFileSync(path.join(DIST, 'clinic-training.vtt'), vtt);
const chapters = [];
for (const s of timeline) if (!chapters.find(c => c.id === s.chapter.id)) chapters.push({ id: s.chapter.id, at: s.at, title: s.chapter.title });
fs.writeFileSync(path.join(DIST, 'chapters.txt'), chapters.map(c => `${ts(c.at).slice(3, 8)} ${c.title}`).join('\n') + '\n');
fs.writeFileSync(path.join(DIST, 'sync-report.json'), JSON.stringify(timeline.filter(s => s.syncReport).map(s => ({ scene: s.scene.id, at: +s.at.toFixed(2), anchors: s.syncReport })), null, 1));
fs.writeFileSync(path.join(WORK, 'timeline.json'), JSON.stringify(timeline.map(({ chapter, scene, caps, ...s }) => ({ ...s, chapter: chapter.id, scene: scene?.id })), null, 2));
console.log(final, (fs.statSync(final).size / 1e6).toFixed(1) + ' MB', (TOTAL / 60).toFixed(2) + ' min');
