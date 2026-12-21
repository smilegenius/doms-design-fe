// Post-call follow-up email for sales: sent after the FIRST phone call with a prospect lab.
//   node build.mjs  → post-call-followup.html (send-ready, {{placeholders}}) and preview.html (copy page, artifact)
// Fill:            node fill.mjs post-call-followup.html values.json > out.html
// Email-safe: tables + inline styles, hosted images only (logo, YouTube thumbnails), one 600px column that
// stacks on phones. Same brand kit as ../scg-training/build.mjs (SMG brand guidelines).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOGO = 'https://framerusercontent.com/images/7JUGPbPdEKu2IPOU9rA9xr9Bpw.jpg';
const DEMO = 'https://www.smilegeniusdental.com/book-demo';
const SITE = 'https://www.smilegeniusdental.com';
const TESTIMONIAL = 'https://youtu.be/8aoUnb0BJrM';
const FAQ_VIDEO = 'https://youtu.be/5gxMC4qqlJg';  // "5 questions labs ask us" (1 min 35)
const TESTIMONIAL_THUMB = 'https://img.youtube.com/vi/8aoUnb0BJrM/hqdefault.jpg';

const C = { ink: '#030213', body: '#5A5568', muted: '#717182', line: '#E0E0E6', lineLt: '#F0EFF6', bg: '#F8F9FC', bgDk: '#F4F6FD', blue: '#3291FF', lilac: '#A59DFF', navy: '#000C28', blueTint: '#EEF5FF', lilacTint: '#F4F3FF', lilacInk: '#6B61E0' };
const F = "font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif;";
const T = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const GRAD = `background-image:linear-gradient(120deg,${C.blue} 0.92%,${C.lilac} 103.39%);`;

const row = (inner, pad = '0 32px 16px 32px') => `<tr><td class="px" style="padding:${pad};">${inner}</td></tr>`;
const p = (html, extra = '') => `<p style="margin:0 0 14px 0;${F}font-size:15px;line-height:24px;color:${C.body};${extra}">${html}</p>`;
const b = s => `<b style="color:${C.ink};font-weight:700;">${s}</b>`;
const label = (s, color = C.blue) => `<div style="${F}font-size:11px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${color};">${s}</div>`;
const a = (href, text) => `<a href="${href}" target="_blank" style="${F}color:${C.blue};text-decoration:none;font-weight:600;">${text}</a>`;
const h2 = s => `<div style="margin:4px 0 12px 0;${F}font-size:20px;line-height:27px;font-weight:700;letter-spacing:-0.3px;color:${C.ink};">${s}</div>`;

// Primary button: gradient where supported, solid blue everywhere else; full width on phones.
const btn = (href, text) => `<table role="presentation" class="btnw" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="${C.blue}" style="border-radius:12px;background-color:${C.blue};${GRAD}box-shadow:inset 0 1px 0 rgba(255,255,255,.25);"><a href="${href}" target="_blank" style="display:block;padding:16px 34px;${F}font-size:17px;line-height:22px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${text}</a></td></tr></table>`;

const header = () => `<tr><td class="px" style="padding:24px 32px 18px 32px;"><table ${T}><tr>
<td valign="middle" width="40" style="width:40px;padding:0 10px 0 0;"><img src="${LOGO}" width="32" height="32" alt="" style="display:block;width:32px;height:32px;border:0;border-radius:8px;"></td>
<td valign="middle" style="${F}font-size:19px;line-height:24px;font-weight:700;letter-spacing:-0.3px;color:${C.ink};">smile genius</td>
<td valign="middle" align="right" style="${F}font-size:12px;line-height:16px;font-weight:600;color:${C.muted};white-space:nowrap;">Lab software</td>
</tr></table></td></tr>
<tr><td class="px" style="padding:0 32px;"><table ${T}><tr><td height="3" bgcolor="${C.blue}" style="height:3px;font-size:0;line-height:0;border-radius:3px;background-color:${C.blue};background-image:linear-gradient(90deg,${C.blue},${C.lilac});">&nbsp;</td></tr></table></td></tr>`;

// Hero: navy band with the thank-you and the proof points.
const hero = () => row(`<table ${T} bgcolor="${C.navy}" style="background-color:${C.navy};border-radius:18px;"><tr><td class="pad" style="padding:28px 28px 26px 28px;">
${label('Great to speak with you', C.lilac)}
<div style="margin:8px 0 10px 0;${F}font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.5px;color:#FFFFFF;">Thanks for your time today, {{first_name}}.</div>
<div style="${F}font-size:15px;line-height:24px;color:#C9CCE0;">As promised, here&rsquo;s everything in one place: the quick answers to what labs ask us, what&rsquo;s included, and how to see it on your own cases.</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;"><tr>
<td class="col" valign="top" style="padding:0 8px 8px 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#0F1D42;border-radius:12px;"><tr><td style="padding:10px 14px;${F}font-size:13px;line-height:18px;color:#FFFFFF;"><b style="font-size:20px;line-height:24px;color:${C.lilac};">150+</b>&nbsp; labs run their daily workflow on Smile Genius</td></tr></table></td>
<td class="col" valign="top" style="padding:0 0 8px 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#0F1D42;border-radius:12px;"><tr><td style="padding:10px 14px;${F}font-size:13px;line-height:18px;color:#FFFFFF;"><b style="font-size:13px;color:#5BE3A0;">&#9679; NEW</b>&nbsp; Live WhatsApp &amp; Email clinic messaging</td></tr></table></td>
</tr></table>
</td></tr></table>`, '24px 32px 20px 32px');

// FAQ video card: a branded still with a play button, linking to the FAQ video on YouTube (FAQ_VIDEO).
const videoStill = () => `<!--VIDEO_STILL--><a href="${FAQ_VIDEO}" target="_blank" style="text-decoration:none;display:block;"><table ${T} bgcolor="${C.blue}" style="background-color:${C.blue};${GRAD}border-radius:16px;"><tr><td align="center" style="padding:40px 20px 36px 20px;">
<div style="${F}font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#EAF0FF;">Video &middot; 1 min 35</div>
<div style="margin:8px 0 18px 0;${F}font-size:30px;line-height:36px;font-weight:700;letter-spacing:-0.6px;color:#FFFFFF;">5 questions labs ask us</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="#FFFFFF" style="width:64px;height:64px;border-radius:32px;background-color:#FFFFFF;${F}font-size:24px;line-height:64px;color:${C.blue};">&#9654;</td></tr></table>
</td></tr></table></a><!--/VIDEO_STILL-->`;

const answers = [
  ['Do my dentists need a login?', 'No. They keep sending cases as they do today, and every case lands in one list for you.'],
  ['Can I see all my files, STLs included?', 'Yes. Preview scans in 3D on your computer or our mobile app, no download needed.'],
  ['Does it create a patient statement?', 'Yes. A conformity statement is created automatically for every order.'],
  ['Digital cases for analog work?', 'Yes. Enter the case on the web or mobile app; it&rsquo;s tracked to dispatch like a scan.'],
  ['Do we need a new email account?', 'No. Connect your Google Workspace or Microsoft 365 mailbox.'],
];
const videoCard = () => row(`${label('Your questions, answered')}${h2('Watch: the 5 questions labs ask us first')}
${videoStill()}
<table ${T} style="margin-top:14px;border:1px solid ${C.line};border-radius:16px;border-collapse:separate;">
${answers.map(([q, ans], i) => `<tr><td style="padding:12px 16px;${i ? `border-top:1px solid ${C.lineLt};` : ''}"><table ${T}><tr>
<td valign="top" width="30" style="width:30px;padding-top:1px;"><div style="width:22px;height:22px;border-radius:11px;background-color:${C.blueTint};${F}font-size:12px;line-height:22px;font-weight:700;color:${C.blue};text-align:center;">${i + 1}</div></td>
<td valign="top" style="${F}font-size:14px;line-height:21px;color:${C.body};"><b style="color:${C.ink};">${q}</b><br>${ans}</td>
</tr></table></td></tr>`).join('\n')}
</table>`, '8px 32px 22px 32px');

// Premium features: 2×2 on desktop, stacked on phones.
const tile = (icon, tint, title, text) => `<table ${T} style="background-color:${C.bg};border:1px solid ${C.lineLt};border-radius:16px;"><tr><td style="padding:16px 16px 16px 16px;">
<div style="width:40px;height:40px;border-radius:12px;background-color:${tint};${F}font-size:20px;line-height:40px;text-align:center;">${icon}</div>
<div style="margin:12px 0 4px 0;${F}font-size:16px;line-height:22px;font-weight:700;color:${C.ink};">${title}</div>
<div style="${F}font-size:14px;line-height:21px;color:${C.body};">${text}</div>
</td></tr></table>`;
const tiles = [
  ['&#128229;', C.blueTint, 'Universal intake', '11+ scanner portals (iTero, 3Shape, Medit, DS Core, Shining 3D, Dexis and more) in one dashboard, alongside your existing lab systems.'],
  ['&#9989;', '#E8F7EF', 'Live case scoring', 'Incoming prescriptions are checked automatically and missing details flagged upfront, so you stop chasing clinics.'],
  ['&#128172;', C.lilacTint, 'Unified messaging', 'Talk to clinics on WhatsApp and Email right inside the job sheet. Now live.'],
  ['&#127873;', '#FFF4E5', 'Included free', 'Our new mobile app, plus automated invoicing and reconciliation arriving in Q1 2027, at no extra cost.'],
];
const features = () => row(`${label('What you get with Premium')}${h2('Everything your lab runs on, in one place')}
<table ${T}><tr><td class="col" width="50%" valign="top" style="padding:0 6px 12px 0;">${tile(...tiles[0])}</td><td class="col" width="50%" valign="top" style="padding:0 0 12px 6px;">${tile(...tiles[1])}</td></tr>
<tr><td class="col" width="50%" valign="top" style="padding:0 6px 0 0;">${tile(...tiles[2])}</td><td class="col" width="50%" valign="top" style="padding:0 0 0 6px;">${tile(...tiles[3])}</td></tr></table>`, '8px 32px 24px 32px');

// The offer: one card, easy to edit or delete.
const offer = () => `<!-- OFFER: edit the dates and terms, or delete this whole row once the offer ends -->
${row(`<table ${T} bgcolor="${C.lilacTint}" style="background-color:${C.lilacTint};border:1px solid #E2DEFF;border-radius:16px;"><tr><td class="pad" style="padding:20px 22px;">
<table ${T}><tr><td valign="middle">${label('End-of-year offer', C.lilacInk)}</td><td valign="middle" align="right"><span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#FFFFFF;${F}font-size:12px;line-height:16px;font-weight:700;color:${C.lilacInk};white-space:nowrap;">Until 18 December</span></td></tr></table>
<div style="margin:8px 0 10px 0;${F}font-size:20px;line-height:27px;font-weight:700;color:${C.ink};">1 month free, then 3 months at 50% off</div>
<div style="${F}font-size:14px;line-height:22px;color:${C.body};">Join our Premium platform and your standard rate is locked in for the rest of a 2-year period, with ${b('zero setup or maintenance fees')}.</div>
</td></tr></table>`, '0 32px 24px 32px')}
<!-- /OFFER -->`;

const testimonial = () => row(`${label('Hear it from a lab', C.muted)}
<table ${T} style="margin-top:8px;border:1px solid ${C.line};border-radius:16px;border-collapse:separate;"><tr>
<td class="col tc" width="44%" valign="middle" style="padding:12px 0 12px 12px;"><a href="${TESTIMONIAL}" target="_blank"><img src="${TESTIMONIAL_THUMB}" width="220" alt="Ambridge Ceramics customer story" style="display:block;width:100%;max-width:220px;height:auto;border:0;border-radius:10px;"></a></td>
<td class="col tc" valign="middle" style="padding:12px 16px;">
<div style="${F}font-size:16px;line-height:22px;font-weight:700;color:${C.ink};">Ambridge Ceramics on Smile Genius</div>
<div style="margin:4px 0 10px 0;${F}font-size:14px;line-height:21px;color:${C.body};">How one lab runs its digital workflow with us.</div>
${a(TESTIMONIAL, '&#9654;&nbsp; Watch the customer story')}
</td></tr></table>`, '0 32px 26px 32px');

const cta = () => row(`<table ${T} style="background-color:${C.bgDk};border-radius:18px;"><tr><td align="center" class="pad" style="padding:26px 24px 24px 24px;">
<div style="${F}font-size:21px;line-height:28px;font-weight:700;letter-spacing:-0.3px;color:${C.ink};">See it on your own cases</div>
<div style="margin:6px 0 18px 0;${F}font-size:15px;line-height:23px;color:${C.body};">A quick 30-minute demo of the new updates, built around how your lab works.</div>
${btn(DEMO, 'Book your 30-minute demo &rarr;')}
<div style="margin-top:12px;${F}font-size:13px;line-height:20px;color:${C.muted};">No pressure: just reply with a day that suits you.</div>
</td></tr></table>`, '0 32px 24px 32px');

const signoff = () => row(`<div style="${F}font-size:15px;line-height:22px;color:${C.body};">Best regards,</div>
<div style="margin-top:6px;${F}font-size:15px;line-height:22px;font-weight:700;color:${C.ink};">{{sender_name}}</div>
<div style="${F}font-size:13px;line-height:20px;color:${C.muted};">{{sender_title}} &middot; Smile Genius Dental</div>
<div style="${F}font-size:13px;line-height:20px;color:${C.muted};">{{sender_phone}} &middot; ${a(SITE, 'smilegeniusdental.com')}</div>`, '4px 32px 28px 32px');

const footer = () => `<tr><td style="padding:16px 32px;background-color:${C.bg};border-top:1px solid ${C.lineLt};border-radius:0 0 20px 20px;${F}font-size:12px;line-height:18px;color:${C.muted};text-align:center;">Smile Genius Dental &middot; lab and clinic software in one system &middot; ${a(SITE, 'smilegeniusdental.com')}</td></tr>`;

const SUBJECT = 'Great speaking today, {{first_name}}: your Smile Genius next steps';
const PREHEADER = 'The 90-second answers to what labs ask us, plus our end-of-year offer.';

// Shared page wrapper: one 600px card on the brand ground, with the mobile rules every email uses.
const shell = (subject, preheader, rows) => `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<title>${subject}</title>
<style>
@media (max-width:600px){
 .col{display:block!important;width:100%!important;padding:0 0 12px 0!important}
 .px{padding-left:16px!important;padding-right:16px!important}
 .pad{padding:22px 18px!important}
 .btnw{width:100%!important}
 .tc{padding:12px!important}
}
</style>
</head><body style="margin:0;padding:0;background-color:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table ${T} bgcolor="${C.bg}" style="background-color:${C.bg};"><tr><td align="center" style="padding:24px 10px;">
<table id="em" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#FFFFFF;border:1px solid ${C.line};border-radius:20px;">
${rows.join('\n')}
</table></td></tr></table></body></html>`;

const html = shell(SUBJECT, PREHEADER, [header(), hero(), row(p('Hi {{first_name}},') + p('It was great to learn more about your lab. Below is a short video that answers the questions labs ask us most, followed by what Premium includes and our current offer.'), '0 32px 6px 32px'), videoCard(), features(), offer(), testimonial(), cta(), signoff(), footer()]);

fs.writeFileSync(path.join(HERE, 'post-call-followup.html'), html);

// ── Email 2: demo confirmation (stage "Demo booked"). Sent once a lab books its 30-minute demo.
const DEMO_SUBJECT = 'Confirmed: your 30-minute Smile Genius demo, {{demo_date}}';
const DEMO_PREHEADER = 'Your meeting link, what we&rsquo;ll cover, and how to join for the best view.';

const demoHero = () => row(`<table ${T} bgcolor="${C.navy}" style="background-color:${C.navy};border-radius:18px;"><tr><td class="pad" style="padding:26px 28px 24px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:4px 12px;border-radius:999px;background-color:#0F3B2A;${F}font-size:12px;line-height:16px;font-weight:700;color:#5BE3A0;">&#10003;&nbsp; Demo confirmed</td></tr></table>
<div style="margin:12px 0 8px 0;${F}font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.5px;color:#FFFFFF;">You&rsquo;re booked in, {{first_name}}.</div>
<div style="${F}font-size:15px;line-height:24px;color:#C9CCE0;">Thanks for booking a demo with Smile Genius. We&rsquo;re excited to show you around.</div>
</td></tr></table>`, '24px 32px 20px 32px');

const bookRow = (k, v, last) => `<tr><td width="96" valign="top" style="width:96px;padding:11px 0;${last ? '' : `border-bottom:1px solid ${C.lineLt};`}${F}font-size:13px;line-height:20px;color:${C.muted};">${k}</td><td valign="top" style="padding:11px 0;${last ? '' : `border-bottom:1px solid ${C.lineLt};`}${F}font-size:15px;line-height:20px;font-weight:700;color:${C.ink};">${v}</td></tr>`;
const booking = () => row(`<table ${T} style="border:1px solid ${C.line};border-radius:16px;border-collapse:separate;"><tr><td class="pad" style="padding:18px 22px 22px 22px;">
${label('Your session')}
<table ${T} style="margin:6px 0 18px 0;">
${bookRow('&#128197;&nbsp; Date', '{{demo_date}}')}
${bookRow('&#128339;&nbsp; Time', '{{demo_time}} <span style="font-weight:500;color:' + C.muted + ';">(UK time) &middot; 30 minutes</span>')}
${bookRow('&#128100;&nbsp; With', '{{host_name}} <span style="font-weight:500;color:' + C.muted + ';">&middot; Smile Genius</span>', true)}
</table>
${btn('{{meeting_link}}', 'Join the meeting &rarr;')}
<div style="margin-top:12px;${F}font-size:13px;line-height:20px;color:${C.muted};text-align:center;word-break:break-all;">Or open: ${a('{{meeting_link}}', '{{meeting_link}}')}</div>
<div style="margin-top:4px;${F}font-size:13px;line-height:20px;color:${C.muted};text-align:center;">Need a different time? Just reply and we&rsquo;ll move it.</div>
</td></tr></table>`, '0 32px 22px 32px');

const coverSteps = [
  ['One dashboard', 'Your scanner portals, incoming cases and clinic WhatsApp &amp; Email chats, all in one place.'],
  ['Less daily admin', 'No more portal-hopping, and missing case details flagged before work starts.'],
  ['Full visibility', 'Where every case stands, then plenty of time for your questions.'],
];
const cover = () => row(`${label('What we&rsquo;ll cover')}${h2('Your 30-minute walkthrough')}
<table ${T}>${coverSteps.map(([t, d], i) => `<tr><td valign="top" width="40" style="width:40px;padding:0 0 14px 0;"><div style="width:28px;height:28px;border-radius:14px;background-color:${C.blue};${GRAD}${F}font-size:13px;line-height:28px;font-weight:700;color:#FFFFFF;text-align:center;">${i + 1}</div></td>
<td valign="top" style="padding:3px 0 14px 0;${F}font-size:14px;line-height:21px;color:${C.body};"><b style="color:${C.ink};font-size:15px;">${t}</b><br>${d}</td></tr>`).join('\n')}</table>`, '6px 32px 10px 32px');

const tips = [
  ['&#128187;', 'Join on a laptop or desktop', 'so you can see the demo on a big screen.'],
  ['&#127908;', 'Turn on your camera and microphone', 'so you can hear us and ask questions as we go.'],
  ['&#9200;', 'Join a couple of minutes early', 'using the link above.'],
];
const getMost = () => row(`<table ${T} bgcolor="${C.blueTint}" style="background-color:${C.blueTint};border-radius:16px;"><tr><td class="pad" style="padding:20px 22px 8px 22px;">
${label('Get the most from it')}
<div style="margin:6px 0 14px 0;${F}font-size:18px;line-height:24px;font-weight:700;color:${C.ink};">It&rsquo;s a virtual call, so set up for the best view</div>
<table ${T}>${tips.map(([ic, t, d]) => `<tr><td valign="top" width="36" style="width:36px;padding:0 0 12px 0;${F}font-size:20px;line-height:22px;">${ic}</td><td valign="top" style="padding:0 0 12px 0;${F}font-size:14px;line-height:22px;color:${C.body};"><b style="color:${C.ink};">${t}</b> ${d}</td></tr>`).join('')}</table>
</td></tr></table>`, '8px 32px 22px 32px');

const preWatch = () => row(`<table ${T} style="border:1px solid ${C.line};border-radius:14px;border-collapse:separate;"><tr>
<td valign="middle" width="56" style="width:56px;padding:14px 0 14px 16px;"><div style="width:40px;height:40px;border-radius:20px;background-color:${C.blue};${GRAD}${F}font-size:15px;line-height:40px;color:#FFFFFF;text-align:center;">&#9654;</div></td>
<td valign="middle" style="padding:14px 16px 14px 12px;${F}font-size:14px;line-height:21px;color:${C.body};"><b style="color:${C.ink};">Before the call (optional):</b> the 90-second answers to the 5 questions labs ask us first. ${a(FAQ_VIDEO, 'Watch the video &rarr;')}</td>
</tr></table>`, '0 32px 22px 32px');

const demoHtml = shell(DEMO_SUBJECT, DEMO_PREHEADER, [header(), demoHero(), row(p('Hi {{first_name}},') + p('Here are your confirmed session details. Everything you need to join is below.'), '0 32px 6px 32px'), booking(), cover(), getMost(), preWatch(),
  row(`<div style="${F}font-size:15px;line-height:22px;font-weight:700;color:${C.ink};">Speak soon!</div>`, '0 32px 10px 32px'), signoff(), footer()]);
fs.writeFileSync(path.join(HERE, 'demo-confirmation.html'), demoHtml);


// ── Sales lab emails page (artifact https://claude.ai/artifact/Wavv78jQ3hjpVUgdcgayRB).
// One page for every sales email to labs, in sales-process order. To add an email: build its HTML above
// (or in its own module), add an entry to EMAILS, rebuild, republish preview.html to the same artifact.
// Artifact pages can't load remote images: the logo and YouTube thumbnail are shown as inline stand-ins and
// swapped back to their hosted URLs when the email is copied.
const THUMB_DATA = 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#000C28"/><stop offset="1" stop-color="#1B2A6B"/></linearGradient></defs><rect width="480" height="270" fill="url(#g)"/><text x="32" y="120" font-family="Arial" font-weight="700" font-size="34" fill="#fff">WHY THEY</text><text x="32" y="160" font-family="Arial" font-weight="700" font-size="34" fill="#A59DFF">SWITCHED</text><circle cx="400" cy="200" r="30" fill="#fff"/><path d="M392 186 L392 214 L414 200 Z" fill="#3291FF"/></svg>`).toString('base64');
const logoData = fs.readFileSync(path.join(HERE, '../scg-training/logo.datauri'), 'utf8').trim();
const SWAPS = [[LOGO, logoData], [TESTIMONIAL_THUMB, THUMB_DATA]];
const bodyOf = h => SWAPS.reduce((acc, [url, data]) => acc.replaceAll(url, data), h.slice(h.indexOf('<table id="em"'), h.lastIndexOf('</table></td></tr></table></body>') + '</table>'.length));

const EMAILS = [
  { id: 'post-call', stage: 'After the first call', title: 'Post-call follow-up', when: 'Send the same day as the first phone call with a lab.',
    file: 'post-call-followup.html', subject: SUBJECT, preheader: PREHEADER, fields: ['first_name', 'sender_name', 'sender_title', 'sender_phone'],
    notes: 'Edit or delete the offer card once it ends.', html: bodyOf(html) },
  { id: 'demo-confirmed', stage: 'Demo booked', title: 'Demo confirmation', when: 'Send as soon as a lab books its 30-minute demo.',
    file: 'demo-confirmation.html', subject: DEMO_SUBJECT, preheader: DEMO_PREHEADER, fields: ['first_name', 'demo_date', 'demo_time', 'meeting_link', 'host_name', 'sender_name', 'sender_title', 'sender_phone'],
    notes: 'host_name is whoever runs the demo (usually the sender). To reschedule, the lab can simply reply.', html: bodyOf(demoHtml) },
];
const STAGES = ['After the first call', 'Demo booked', 'After the demo', 'Trial started', 'Win-back'];
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const stages = STAGES.map((st, i) => { const e = EMAILS.find(x => x.stage === st);
  return e ? `<li><a href="#${e.id}"><b>${i + 1}</b><span>${esc(st)}</span><em>${esc(e.title)}</em></a></li>` : `<li class="todo"><b>${i + 1}</b><span>${esc(st)}</span><em>Coming soon</em></li>`; }).join('');
const cards = EMAILS.map(e => `<section class="card" id="${e.id}">
 <div class="meta">
  <div class="who">${esc(e.title)} <span class="st">${esc(e.stage)}</span></div>
  <p class="when">${esc(e.when)}</p>
  <div class="line"><span class="k">Subject</span><span id="s-${e.id}" class="subj">${e.subject}</span><button class="cp" data-t="s-${e.id}">Copy</button></div>
  <div class="line"><span class="k">Preheader</span><span id="p-${e.id}">${e.preheader}</span><button class="cp" data-t="p-${e.id}">Copy</button></div>
  <div class="line"><span class="k">Fill in</span>${e.fields.map(f => `<code>${f}</code>`).join(' ')}</div>
  ${e.notes ? `<p class="tip">${esc(e.notes)}</p>` : ''}
  <div class="acts"><button class="cp main" data-h="h-${e.id}">Copy email</button><span class="ok" id="ok-h-${e.id}"></span>
   <div class="seg" role="group" aria-label="Preview width"><button aria-pressed="true" data-w="">Desktop</button><button aria-pressed="false" data-w="phone">Phone</button></div></div>
 </div>
 <div class="frame"><div class="box"><div id="h-${e.id}">${e.html}</div></div></div>
</section>`).join('\n');

const tpl = fs.readFileSync(path.join(HERE, 'preview.template.html'), 'utf8');
fs.writeFileSync(path.join(HERE, 'preview.html'), tpl.replace('__STAGES__', stages).replace('__EMAILS__', cards)
  .replace('__SWAPS__', JSON.stringify(SWAPS.map(([url, data]) => [data, url])).replace(/</g, '\\u003c')));
console.log('built post-call-followup.html, demo-confirmation.html, preview.html (' + EMAILS.length + ' emails)');
