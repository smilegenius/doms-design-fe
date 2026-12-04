// Generates the voiceover (one MP3 + word timings per scene) and the music bed with ElevenLabs.
// Skips files that already exist, so re-running only fills gaps (delete a file to redo it).
//   ELEVENLABS_API_KEY=... node gen-audio.mjs [vo|music]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KEY = process.env.ELEVENLABS_API_KEY;
const script = JSON.parse(fs.readFileSync(path.join(HERE, 'script.json'), 'utf8'));
const only = process.argv[2];
const api = async (url, body) => {
  const r = await fetch('https://api.elevenlabs.io' + url, { method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${url} → ${r.status} ${await r.text()}`);
  return r;
};

if (only !== 'music') {
  const scenes = script.chapters.flatMap(c => c.scenes);
  fs.mkdirSync(path.join(HERE, 'vo'), { recursive: true });
  for (const [i, s] of scenes.entries()) {
    const mp3 = path.join(HERE, 'vo', `${s.id}.mp3`);
    if (fs.existsSync(mp3)) continue;
    const r = await api(`/v1/text-to-speech/${script.voice.id}/with-timestamps?output_format=mp3_44100_128`, {
      text: s.text,
      model_id: script.voice.model,
      previous_text: scenes[i - 1]?.text,
      next_text: scenes[i + 1]?.text,
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: Number(process.env.VO_SPEED || 1) },
    });
    const j = await r.json();
    fs.writeFileSync(mp3, Buffer.from(j.audio_base64, 'base64'));
    fs.writeFileSync(mp3.replace(/\.mp3$/, '.json'), JSON.stringify(j.alignment));
    console.log('vo', s.id);
  }
}

if (only !== 'vo') {
  const out = path.join(HERE, 'music', 'music.mp3');
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const r = await api('/v1/music?output_format=mp3_44100_128', {
      prompt: `${script.music.prompt}. Instrumental, no vocals, modern, clean and confident, light corporate tech feel, steady groove that loops cleanly.`,
      music_length_ms: 150000,
    });
    fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    console.log('music', out);
  }
}
