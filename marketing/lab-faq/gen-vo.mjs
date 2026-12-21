// Generates the lab FAQ voiceover with ElevenLabs: vo/faq-<id>.mp3 plus vo/faq-<id>.json (character timings,
// used by record.mjs to land each screen just before its words). Skips clips that exist; delete one to redo it
// (delete vo/raw/faq-<id>.mp3 too).
// Clean-up: ElevenLabs can leave a click or burst after the last word (one sat at 1:27 in the first cut), so
// every clip is cut 0.15 s after its last spoken letter, with a short fade in and out. The untouched download
// is kept in vo/raw/.
//   ELEVENLABS_API_KEY=... node gen-vo.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { voice, faq } = JSON.parse(fs.readFileSync(path.join(HERE, 'vo.json'), 'utf8'));
fs.mkdirSync(path.join(HERE, 'vo', 'raw'), { recursive: true });
for (const [i, l] of faq.entries()) {
  const mp3 = path.join(HERE, 'vo', `faq-${l.id}.mp3`);
  if (fs.existsSync(mp3)) { clean(l.id); continue; }
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice.id}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      text: l.text, model_id: voice.model,
      previous_text: faq[i - 1]?.text, next_text: faq[i + 1]?.text,
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true, speed: Number(process.env.VO_SPEED || 1) },
    }),
  });
  if (!r.ok) throw new Error(`${l.id}: ${r.status} ${await r.text()}`);
  const j = await r.json();
  fs.writeFileSync(mp3, Buffer.from(j.audio_base64, 'base64'));
  fs.writeFileSync(mp3.replace(/\.mp3$/, '.json'), JSON.stringify(j.alignment));
  console.log('vo', l.id);
  clean(l.id);
}

function clean(id) {
  const mp3 = path.join(HERE, 'vo', `faq-${id}.mp3`);
  const raw = path.join(HERE, 'vo', 'raw', `faq-${id}.mp3`);
  if (fs.existsSync(raw)) return;  // already cleaned
  fs.renameSync(mp3, raw);
  const a = JSON.parse(fs.readFileSync(mp3.replace(/\.mp3$/, '.json'), 'utf8'));
  const last = a.characters.map((c, i) => (/\w/.test(c) ? i : -1)).filter(i => i >= 0).pop();
  const end = a.character_end_times_seconds[last] + 0.15;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', `atrim=0:${end.toFixed(3)},afade=t=in:d=0.015,afade=t=out:st=${(end - 0.1).toFixed(3)}:d=0.1`, '-c:a', 'libmp3lame', '-b:a', '160k', mp3]);
  console.log('cleaned', id, end.toFixed(2) + 's');
}
