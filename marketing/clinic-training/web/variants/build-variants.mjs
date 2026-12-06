// Builds preview pages for the design variants from dist-test/test.html (run node build.mjs first).
// Each variant is the same page with a CSS override block and the navy SCG wordmark for a light header.
// Preview: http://localhost:5191/web/dist-test/test-a-clean.html?test=1
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEST = path.join(HERE, '..', 'dist-test');
const base = fs.readFileSync(path.join(TEST, 'test.html'), 'utf8');
const navy = 'data:image/png;base64,' + fs.readFileSync(path.join(HERE, '..', 'assets', 'scg-wordmark-navy.png')).toString('base64');

for (const f of fs.readdirSync(HERE).filter(f => f.endsWith('.css'))) {
  const css = fs.readFileSync(path.join(HERE, f), 'utf8');
  const html = base
    .replace(/(<img class="scg" src=")[^"]+/, '$1' + navy)
    .replace('</style>', css + '\n</style>');
  const out = 'test-' + f.replace('.css', '.html');
  fs.writeFileSync(path.join(TEST, out), html);
  console.log('wrote dist-test/' + out);
}
