// Local check for the gated page: serves marketing/clinic-training and records what the page
// would send to HubSpot. GET /__log shows the recorded submissions.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 5190;
const log = [];
const types = { '.html': 'text/html', '.mp4': 'video/mp4', '.srt': 'text/plain', '.js': 'text/javascript' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__submit' && req.method === 'POST') {
    let b = ''; req.on('data', c => (b += c)); req.on('end', () => {
      const j = JSON.parse(b); log.push(j.fields);
      console.log('submit', JSON.stringify(j.fields));
      res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"inlineMessage":"ok"}');
    });
    return;
  }
  if (url.pathname === '/__log') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(log)); }
  const file = path.join(ROOT, url.pathname === '/' ? 'hubspot/dist/test.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  const size = fs.statSync(file).size, type = types[path.extname(file)] || 'application/octet-stream';
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {
    const start = +range[1] || 0, end = range[2] ? +range[2] : size - 1;
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`http://localhost:${PORT}/?test=1`));
