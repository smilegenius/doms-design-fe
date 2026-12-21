// Fill the post-call follow-up email with real values.
//   node fill.mjs post-call-followup.html values.json > out.html
// values.json: { "first_name": "...", "sender_name": "...",
//                "sender_title": "...", "sender_phone": "..." }
// The FAQ video link is built in (build.mjs FAQ_VIDEO). If a template still has {{faq_video_url}} and it is given a
// YouTube link, the branded still is swapped for the video's own thumbnail.
// Values are HTML-escaped. Exits with an error if any {{placeholder}} is left unfilled.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [tplName, valuesFile] = process.argv.slice(2);
if (!tplName || !valuesFile) { console.error('usage: node fill.mjs <template.html> <values.json>'); process.exit(1); }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let html = fs.readFileSync(path.resolve(HERE, tplName), 'utf8');
const v = JSON.parse(fs.readFileSync(valuesFile, 'utf8'));

const id = (v.faq_video_url || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1];
if (id) {
  const thumb = `<a href="{{faq_video_url}}" target="_blank" style="text-decoration:none;display:block;"><img src="https://img.youtube.com/vi/${id}/hqdefault.jpg" width="536" alt="Watch: 5 questions labs ask us" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:16px;"></a>
<div style="margin-top:8px;font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;line-height:20px;font-weight:600;"><a href="{{faq_video_url}}" target="_blank" style="color:#3291FF;text-decoration:none;">&#9654;&nbsp; Watch the video (1 min 35)</a></div>`;
  html = html.replace(/<!--VIDEO_STILL-->[\s\S]*?<!--\/VIDEO_STILL-->/, thumb);
}
for (const [k, val] of Object.entries(v)) html = html.split(`{{${k}}}`).join(esc(val));
const left = [...new Set(html.match(/\{\{[^}]+\}\}/g) || [])];
if (left.length) { console.error('Unfilled: ' + left.join(', ')); process.exit(2); }
process.stdout.write(html);
