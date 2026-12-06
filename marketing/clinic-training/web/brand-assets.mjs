// Logos shared by build.mjs (static page) and framer/build-component.mjs (Framer component).
// The certificate is drawn on a canvas, so its logos are embedded as data URIs: images from
// another host would block the canvas export.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// White Smile Genius logo for the dark header
export const logoSvg = fs.readFileSync(path.join(HERE, '..', 'site', 'index.html'), 'utf8')
  .match(/<svg viewBox="0 0 171 40"[\s\S]*?<\/svg>/)[0];

// Navy version for the white certificate (width/height so every browser can draw it on a canvas)
const dark = logoSvg
  .replace('<svg viewBox="0 0 171 40"', '<svg xmlns="http://www.w3.org/2000/svg" width="171" height="40" viewBox="0 0 171 40"')
  .replace(/ role="img" aria-label="Smile Genius"/, '')
  .replace(/#FFFFFF/gi, '#000C28');
export const sgDarkUri = 'data:image/svg+xml;base64,' + Buffer.from(dark).toString('base64');

// Smile Clinic Group badge, cropped from the logo on smileclinicgroup.com (assets/scg-logo-orig.png)
// Full badge for the certificate, white-and-teal wordmark (black keyed out) for the dark header.
export const scgUri = 'data:image/png;base64,' + fs.readFileSync(path.join(HERE, 'assets', 'scg-logo-640.png')).toString('base64');
export const scgWordmarkUri = 'data:image/png;base64,' + fs.readFileSync(path.join(HERE, 'assets', 'scg-wordmark-white.png')).toString('base64');
export const scgWordmarkNavyUri = 'data:image/png;base64,' + fs.readFileSync(path.join(HERE, 'assets', 'scg-wordmark-navy.png')).toString('base64'); // light header
// Captions for the film, as WebVTT (copied from ../dist/clinic-training.vtt after a rebuild)
export const vttText = fs.readFileSync(path.join(HERE, 'assets', 'captions.vtt'), 'utf8');
