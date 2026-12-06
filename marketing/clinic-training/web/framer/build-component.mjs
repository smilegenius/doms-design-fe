// Turns web/page.src.html (the tested page) into a Framer code component: ClinicTraining.tsx.
// Styles are scoped under .sgt, the page script runs inside the component, and the video,
// logo and attendance-script URL come from Framer property controls.
//   node build-component.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { vttText } from '../brand-assets.mjs';
// Partner logos uploaded to the Framer project (framerusercontent.com allows CORS, so the
// certificate canvas can still be exported). Re-upload and update these if the logos change.
const ASSETS = {
  SCG_WORDMARK: 'https://framerusercontent.com/images/W9PMEQqf0ibVkgz4NdGdDvtlyg0.png', // web/assets/scg-wordmark-white.png
  SCG_LOGO: 'https://framerusercontent.com/images/YwJsJ8vN3NBApyEfNi1fBMAyEM.png', // web/assets/scg-logo-640.png
  SG_DARK: 'https://framerusercontent.com/images/D3ojnsfk5MjBGryikBQTSBL6oY.svg', // web/assets/smile-genius-logo-navy.svg
  SCG_WORDMARK_NAVY: 'https://framerusercontent.com/images/4bw4xLRjVJsZGMArIxk5iSEc9g0.png', // web/assets/scg-wordmark-navy.png
};

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(HERE, '..', 'page.src.html'), 'utf8');
const pick = (re) => { const m = re.exec(src); if (!m) throw new Error('not found: ' + re); return m[1]; };

// ── CSS: scope every rule under .sgt and use the website's font
let css = pick(/<style>([\s\S]*?)<\/style>/).replace(/\/\*[\s\S]*?\*\//g, '').replace(/Manrope/g, 'Poppins');
const scope = (block) => block.replace(/([^{}]+)\{([^{}]*)\}/g, (_, sel, body) => {
  sel = sel.trim();
  if (sel === ':root' || sel === 'body') return `.sgt{${body}}`;
  if (sel === 'html,body' || sel.startsWith(':root[')) return '';
  return sel.split(',').map((s) => (s.trim() === '*' ? '.sgt,.sgt *' : `.sgt ${s.trim()}`)).join(',') + `{${body}}`;
});
css = css.replace(/@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (_, q, inner) => `@media${q}{${scope(inner)}}`)
  .split(/(@media[^{]+\{(?:[^{}]*\{[^{}]*\})*\})/).map((part) => (part.startsWith('@media') ? part : scope(part))).join('')
  .replace(/\n+/g, '');
css += '.sgt{min-height:100%}.sgt .brand img.sgl{width:150px;height:auto;display:block}';

// ── Markup: the page body, without the script; partner logos come from the Framer CDN
let html = pick(/<body>([\s\S]*?)<script>/)
  .replace('@@LOGO@@', '<img class="sgl" src="__LOGO__" alt="Smile Genius" width="150" height="35">')
  .replace('@@SCG_WORDMARK_NAVY@@', ASSETS.SCG_WORDMARK_NAVY).replace('@@SCG_WORDMARK@@', ASSETS.SCG_WORDMARK).replace('@@SG_DARK@@', ASSETS.SG_DARK).replace('@@SCG_LOGO@@', ASSETS.SCG_LOGO)
  .replace(/\s*<a class="btn sec" id="getSrt"[\s\S]*?<\/a>/, '')
  .replace(/>\s+</g, '><').trim();

// ── Script: run inside the component's root element with settings from props
let js = pick(/<script>\s*\(function \(\) \{([\s\S]*?)\}\)\(\);\s*<\/script>/)
  .replace(/\/\/ ── Settings[\s\S]*?\n\nvar CH/, 'var CH')
  .replace('@@VTT@@', () => JSON.stringify(vttText))
  .replace("var $ = function (id) { return document.getElementById(id); };", "var $ = function (id) { return root.querySelector('#' + id); };")
  .replace(/\s*\$\('getSrt'\)\.href = CONFIG\.srtUrl;/, '')
  .replace("function submit(data) {", "function submit(data) {\n  if (!CONFIG.sheetUrl) return Promise.reject(new Error('attendance script URL not set'));");
for (const bad of ['getSrt', '@@', 'qs.get']) if (js.includes(bad)) throw new Error('script still has ' + bad);
if (/[`]|\$\{/.test(css + html)) throw new Error('template literal hazard');
if (html.includes('@@')) throw new Error('unfilled placeholder in markup');

const tsx = `// @ts-nocheck
// Generated from marketing/clinic-training/web/page.src.html by web/framer/build-component.mjs.
// Edit the page source and regenerate rather than editing this file by hand.
import { useEffect, useRef } from "react"
import { addPropertyControls, ControlType } from "framer"

const CSS = ${JSON.stringify(css)}

const HTML = ${JSON.stringify(html)}

function run(root, CONFIG) {${js}}

const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])

/**
 * Clinic training page: sign-in gate, video with chapters, watch tracking to the attendance sheet.
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight auto
 */
export default function ClinicTraining(props) {
    const { video, logo, sheetUrl, style } = props
    const ref = useRef(null)
    useEffect(() => {
        if (!document.querySelector('link[data-sgt-font]')) {
            const l = document.createElement("link")
            l.rel = "stylesheet"
            l.href = "https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700;800&display=swap"
            l.setAttribute("data-sgt-font", "")
            document.head.appendChild(l)
        }
        const el = ref.current
        if (!el || el.dataset.ran) return // run the page script once, even if React mounts twice
        el.dataset.ran = "1"
        run(el, { sheetUrl: (sheetUrl || "").trim(), videoUrl: video || "" })
    }, [])
    return (
        <div ref={ref} className="sgt" style={{ ...style, width: "100%" }}>
            <style>{CSS}</style>
            <div dangerouslySetInnerHTML={{ __html: HTML.split("__LOGO__").join(esc(logo && logo.src)) }} />
        </div>
    )
}

addPropertyControls(ClinicTraining, {
    video: { type: ControlType.File, title: "Video", allowedFileTypes: ["mp4"] },
    logo: { type: ControlType.ResponsiveImage, title: "Logo" },
    sheetUrl: { type: ControlType.String, title: "Sheet script", placeholder: "https://script.google.com/macros/s/…/exec" },
})
`;
// No backticks or ${ in the output, so the source can be pasted into a String.raw template in a Framer program
if (/`|\$\{/.test(tsx)) throw new Error('component source contains a backtick or ${');
fs.writeFileSync(path.join(HERE, 'ClinicTraining.tsx'), tsx);
console.log('wrote ClinicTraining.tsx', tsx.length, 'chars');
