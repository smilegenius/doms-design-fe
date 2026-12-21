// Turns a recording (frames.txt + marks.json + vo.json) into a WhatsApp-ready MP4:
// 1080x1920, 30 fps, H.264 + AAC, voiceover placed at each scene start, a soft
// generated music bed ducked under the voice. Use MUSIC=<file> to use a real track.
//   OUT_DIR=<scratch> node build.mjs go ../dist/smile-genius-go.mp4
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const [name, outFile] = process.argv.slice(2);
const [W, H] = (process.env.SIZE || '1080x1920').split('x');
const dir = path.join(process.env.OUT_DIR, name);
const { length, marks } = JSON.parse(fs.readFileSync(path.join(dir, 'marks.json'), 'utf8'));
const vo = JSON.parse(fs.readFileSync(path.join(dir, 'vo.json'), 'utf8'));
const at = Object.fromEntries(marks.map(m => [m.id, m.t]));
const dur = length.toFixed(2);

// Music bed: Cmaj9 · Am9 · Fmaj7 · G6, soft sines, 4 s each, looped, filtered, with echo for space.
const CHORDS = [[130.81, 196.0, 246.94, 293.66, 329.63], [110.0, 164.81, 196.0, 246.94, 261.63], [87.31, 174.61, 220.0, 261.63, 329.63], [98.0, 146.83, 196.0, 246.94, 329.63]];
const music = process.env.MUSIC;
const inputs = ['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'frames.txt')];
vo.forEach(v => inputs.push('-i', v.file));
let fc = '';
const voLabels = vo.map((v, i) => {
  const ms = Math.round((at[v.id] + 0.35) * 1000);
  fc += `[${i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms},volume=1.6[v${i}];`;
  return `[v${i}]`;
}).join('');
fc += `${voLabels}amix=inputs=${vo.length}:normalize=0,apad,atrim=0:${dur}[vo];[vo]asplit[vo1][vo2];`;
if (music) {
  // Trim to the first beat so the beat grid lines up with the recording (see music-beats.json).
  const bf = path.join(path.dirname(music), 'music-beats.json');
  const ss = fs.existsSync(bf) ? JSON.parse(fs.readFileSync(bf, 'utf8')).offset : 0;
  inputs.push('-ss', String(ss), '-stream_loop', '-1', '-i', music);
  fc += `[${vo.length + 1}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${dur},volume=${process.env.MUSIC_VOL || 0.32}[bed];`;
} else {
  const parts = CHORDS.map((ch, ci) => {
    ch.forEach((f, ni) => { fc += `sine=f=${f}:d=4:sample_rate=48000,volume=${(0.16 / (1 + ni * 0.35)).toFixed(3)}[c${ci}n${ni}];`; });
    fc += `${ch.map((_, ni) => `[c${ci}n${ni}]`).join('')}amix=inputs=${ch.length}:normalize=0,afade=t=in:d=0.6,afade=t=out:st=3.2:d=0.8[c${ci}];`;
    return `[c${ci}]`;
  }).join('');
  fc += `${parts}concat=n=4:v=0:a=1,aloop=loop=-1:size=${48000 * 16},atrim=0:${dur},lowpass=f=1400,aecho=0.8:0.6:120|260:0.35|0.2,aformat=channel_layouts=stereo,volume=0.55[bed];`;
}
fc += `[bed][vo1]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=500[duck];`;
fc += `[duck]afade=t=in:d=1,afade=t=out:st=${(length - 2).toFixed(2)}:d=2[bedf];`;
fc += `[bedf][vo2]amix=inputs=2:normalize=0,alimiter=limit=0.95[a];`;
fc += `[0:v]fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p,trim=0:${dur}[v]`;

fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', fc, '-map', '[v]', '-map', '[a]',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', process.env.CRF || '22', '-maxrate', process.env.MAXRATE || '2M', '-bufsize', process.env.BUFSIZE || '4M',
  '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-t', dur, outFile], { stdio: 'inherit' });
console.log(outFile, (fs.statSync(outFile).size / 1e6).toFixed(1) + ' MB');
