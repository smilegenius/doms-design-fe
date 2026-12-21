// Fill an SCG training email template with real values.
//   node fill.mjs dentist-welcome.html values.json   > out.html
//   node fill.mjs pm-dentist-logins.html values.json > out.html
// values.json: flat {{key}} values. The PM email has 10 numbered dentist rows:
//   dentist_1_name, dentist_1_email, dentist_1_password … dentist_10_*
// or pass a "dentists" array instead: [{ "name": "Olivia Reed", "email": "...", "password": "..." }].
// Rows left without a name are removed, so a practice with 4 dentists gets a 4-row table.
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
(v.dentists || []).forEach((d, i) => {
  const n = i + 1;
  v[`dentist_${n}_name`] = d.name; v[`dentist_${n}_email`] = d.email; v[`dentist_${n}_password`] = d.password;
});
// drop numbered rows with no dentist name
html = html.replace(/<!--ROW (\d+)-->[\s\S]*?<!--\/ROW \1-->\n?/g, (row, n) => (String(v[`dentist_${n}_name`] || '').trim() ? row : ''));
html = html.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? esc(v[k]) : m));
const left = html.match(/\{\{\w+\}\}/g);
if (left) { console.error('Unfilled placeholders: ' + [...new Set(left)].join(', ')); process.exit(2); }
process.stdout.write(html);
