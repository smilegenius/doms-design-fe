// SCG paperless-readiness emails (Dec 2026).
//   node build.mjs  → dentist-welcome.html, pm-dentist-logins.html (send-ready templates with {{placeholders}})
//                     and preview.html (copy page, publish as an artifact).
// Fill + send:  node fill.mjs <template> <values.json>  → filled HTML on stdout.
// Email-safe: tables + inline styles only, one hosted image (logo), no CSS the email needs to look right.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOGO = 'https://framerusercontent.com/images/7JUGPbPdEKu2IPOU9rA9xr9Bpw.jpg';
const LOGIN = 'https://dental.smilegeniusapp.com/login';
const MEET = 'https://meet.google.com/vyj-koot-xrv';
const COURSE = 'https://www.smilegeniusdental.com/scg-sg-ct-7k3f9q';

// Brand tokens (SMG brand guidelines)
const C = { ink: '#030213', body: '#5A5568', muted: '#717182', line: '#E0E0E6', lineLt: '#F0EFF6', bg: '#F8F9FC', bgDk: '#F4F6FD', blue: '#3291FF', lilac: '#A59DFF', navy: '#000C28', blueTint: '#EEF5FF', lilacTint: '#F4F3FF' };
const F = "font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif;";
const T = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

const row = (inner, pad = '0 32px 16px 32px') => `<tr><td style="padding:${pad};">${inner}</td></tr>`;
const p = (html, extra = '') => `<p style="margin:0 0 14px 0;${F}font-size:15px;line-height:24px;color:${C.body};${extra}">${html}</p>`;
const b = s => `<b style="color:${C.ink};font-weight:700;">${s}</b>`;
const label = (s, color = C.blue) => `<div style="${F}font-size:11px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${color};">${s}</div>`;
const a = (href, text) => `<a href="${href}" target="_blank" style="color:${C.blue};text-decoration:none;font-weight:600;">${text}</a>`;

// Primary button: gradient where supported, solid blue fallback (bgcolor) everywhere else.
const btn = (href, text, kind = 'gradient') => {
  const solid = kind === 'navy' ? C.navy : C.blue;
  const grad = kind === 'gradient' ? `background-image:linear-gradient(120deg,${C.blue} 0.92%,${C.lilac} 103.39%);` : '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${solid}" style="border-radius:12px;background-color:${solid};${grad}"><a href="${href}" target="_blank" style="display:inline-block;padding:12px 22px;${F}font-size:14px;line-height:16px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:12px;">${text}</a></td></tr></table>`;
};
const btnOutline = (href, text) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="border-radius:12px;border:1.6px solid ${C.blue};"><a href="${href}" target="_blank" style="display:inline-block;padding:10px 20px;${F}font-size:14px;line-height:16px;font-weight:600;color:${C.blue};text-decoration:none;border-radius:12px;">${text}</a></td></tr></table>`;

const header = tag => `<tr><td style="padding:24px 32px 20px 32px;"><table ${T}><tr>
<td valign="middle" width="40" style="width:40px;padding:0 10px 0 0;"><img src="${LOGO}" width="32" height="32" alt="" style="display:block;width:32px;height:32px;border:0;border-radius:8px;"></td>
<td valign="middle" style="${F}font-size:19px;line-height:24px;font-weight:700;letter-spacing:-0.3px;color:${C.ink};">smile genius</td>
<td valign="middle" align="right" style="${F}font-size:12px;line-height:16px;font-weight:600;color:${C.muted};white-space:nowrap;">${tag}</td>
</tr></table></td></tr>
<tr><td style="padding:0 32px;"><table ${T}><tr><td height="3" bgcolor="${C.blue}" style="height:3px;font-size:0;line-height:0;border-radius:3px;background-color:${C.blue};background-image:linear-gradient(90deg,${C.blue},${C.lilac});">&nbsp;</td></tr></table></td></tr>`;

const headline = (eyebrow, h) => row(`${label(eyebrow)}<div style="margin-top:6px;${F}font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.4px;color:${C.ink};">${h}</div>`, '28px 32px 18px 32px');

// The two training routes, side by side (stack on phones via .col).
const trainingChoice = () => `<table ${T}><tr>
<td class="col" width="50%" valign="top" style="padding:0 6px 0 0;">
 <table ${T} style="background-color:${C.blueTint};border-radius:16px;"><tr><td style="padding:18px 18px 18px 18px;">
  ${label('Option 1 · Live webinar')}
  <div style="margin:6px 0 4px 0;${F}font-size:17px;line-height:23px;font-weight:700;color:${C.ink};">Join us on Google Meet</div>
  <div style="${F}font-size:14px;line-height:21px;color:${C.body};">Every day until <b style="color:${C.ink};">Tue 15 December</b>, UK time. Pick either session:</div>
  <table ${T} style="margin:10px 0 14px 0;"><tr>
   <td width="50%" style="padding:0 4px 0 0;"><table ${T} style="background-color:#FFFFFF;border-radius:10px;border:1px solid ${C.line};"><tr><td style="padding:8px 10px;${F}"><div style="font-size:11px;line-height:14px;font-weight:700;color:${C.muted};">SESSION 1</div><div style="font-size:15px;line-height:20px;font-weight:700;color:${C.ink};white-space:nowrap;">1:00–1:30 pm</div></td></tr></table></td>
   <td width="50%" style="padding:0 0 0 4px;"><table ${T} style="background-color:#FFFFFF;border-radius:10px;border:1px solid ${C.line};"><tr><td style="padding:8px 10px;${F}"><div style="font-size:11px;line-height:14px;font-weight:700;color:${C.muted};">SESSION 2</div><div style="font-size:15px;line-height:20px;font-weight:700;color:${C.ink};white-space:nowrap;">1:30–2:00 pm</div></td></tr></table></td>
  </tr></table>
  ${btn(MEET, 'Join the webinar &rarr;', 'blue')}
 </td></tr></table>
</td>
<td class="col" width="50%" valign="top" style="padding:0 0 0 6px;">
 <table ${T} style="background-color:${C.lilacTint};border-radius:16px;"><tr><td style="padding:18px 18px 18px 18px;">
  ${label('Option 2 · On your own time', '#6B61E0')}
  <div style="margin:6px 0 4px 0;${F}font-size:17px;line-height:23px;font-weight:700;color:${C.ink};">Complete the online training</div>
  <div style="margin:0 0 14px 0;${F}font-size:14px;line-height:21px;color:${C.body};">Can&rsquo;t make a live session? Work through the short training videos whenever suits you, at your own pace.</div>
  ${btn(COURSE, 'Start the training &rarr;', 'navy')}
 </td></tr></table>
</td></tr></table>`;

const tracked = () => `<table ${T} style="margin-top:12px;"><tr><td style="padding:12px 16px;background-color:${C.bg};border-radius:12px;${F}font-size:13px;line-height:20px;color:${C.body};">&#10003;&nbsp; We record attendance for both options, so either one counts as completing your training.</td></tr></table>`;

const signoff = () => row(`${p('If anything is unclear, just reply to this email. We&rsquo;re always happy to help.', 'margin-bottom:18px;')}
<div style="${F}font-size:15px;line-height:22px;color:${C.body};">Warm regards,</div>
<div style="margin-top:6px;${F}font-size:15px;line-height:22px;font-weight:700;color:${C.ink};">Anas Siddiqui</div>
<div style="${F}font-size:13px;line-height:20px;color:${C.muted};">Partnerships &amp; Customer Success · Smile Genius Dental</div>
<div style="${F}font-size:13px;line-height:20px;">${a('https://www.smilegeniusdental.com', 'smilegeniusdental.com')}</div>`, '6px 32px 28px 32px');

const footer = () => `<tr><td style="padding:16px 32px;background-color:${C.bg};border-top:1px solid ${C.lineLt};border-radius:0 0 20px 20px;${F}font-size:12px;line-height:18px;color:${C.muted};text-align:center;">Smile Genius · lab ordering for Smile Clinic Group practices</td></tr>`;

const shell = (preheader, rows) => `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<style>@media (max-width:600px){.col{display:block!important;width:100%!important;padding:0 0 12px 0!important}.px{padding-left:20px!important;padding-right:20px!important}}</style>
</head><body style="margin:0;padding:0;background-color:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table ${T} bgcolor="${C.bg}" style="background-color:${C.bg};"><tr><td align="center" style="padding:24px 12px;">
<table id="em" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#FFFFFF;border:1px solid ${C.line};border-radius:20px;">
${rows}
</table></td></tr></table></body></html>`;

// ── Email 1: dentist welcome + login + training
const loginCard = () => `<table ${T} style="border:1px solid ${C.line};border-radius:16px;"><tr><td style="padding:18px 20px 6px 20px;">${label('Your login')}</td></tr>
<tr><td style="padding:6px 20px 0 20px;"><table ${T}>
 <tr><td width="130" valign="top" style="padding:8px 0;border-bottom:1px solid ${C.lineLt};${F}font-size:13px;line-height:20px;color:${C.muted};">Login page</td><td style="padding:8px 0;border-bottom:1px solid ${C.lineLt};${F}font-size:14px;line-height:20px;word-break:break-all;">${a(LOGIN, 'dental.smilegeniusapp.com/login')}</td></tr>
 <tr><td valign="top" style="padding:8px 0;border-bottom:1px solid ${C.lineLt};${F}font-size:13px;line-height:20px;color:${C.muted};">Email</td><td style="padding:8px 0;border-bottom:1px solid ${C.lineLt};${F}font-size:14px;line-height:20px;font-weight:600;color:${C.ink};word-break:break-all;">{{dentist_email}}</td></tr>
 <tr><td valign="top" style="padding:8px 0;${F}font-size:13px;line-height:20px;color:${C.muted};">Temporary password</td><td style="padding:8px 0;"><span style="display:inline-block;padding:3px 10px;background-color:${C.bgDk};border-radius:8px;font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:14px;line-height:20px;font-weight:600;color:${C.ink};letter-spacing:0.3px;">{{temp_password}}</span></td></tr>
</table></td></tr>
<tr><td style="padding:14px 20px 18px 20px;">${btn(LOGIN, 'Log in to Smile Genius &rarr;')}</td></tr>
<tr><td style="padding:12px 20px;background-color:${C.bg};border-radius:0 0 16px 16px;${F}font-size:13px;line-height:20px;color:${C.body};"><b style="color:${C.ink};">Two quick things:</b> bookmark the login page so it&rsquo;s always one click away, and change your temporary password the first time you log in, for security.</td></tr></table>`;

const dentist = shell('Two easy ways to get trained, plus your Smile Genius login, before practices go paperless on 20 January.', [
  header('Welcome'),
  headline('{{practice_name}}', 'Welcome to Smile Genius, Dr {{dentist_last_name}}'),
  row(p(`Hi Dr {{dentist_last_name}},`) + p(`Your Smile Genius account for ${b('{{practice_name}}')} is ready. With head office&rsquo;s recent announcement that all practices go ${b('paperless from 20 January')}, starting today gives you time to settle in well before the switch. Everything you need is below.`, 'margin-bottom:4px;'), '0 32px 14px 32px'),
  row(`${label('Step 1', C.muted)}<div style="margin:4px 0 6px 0;${F}font-size:18px;line-height:24px;font-weight:700;color:${C.ink};">Complete your training: choose what suits you</div>${p('It only takes about 30 minutes, and you&rsquo;ll be sending and tracking cases with confidence by the end.', 'margin-bottom:14px;')}${trainingChoice()}${tracked()}`, '8px 32px 22px 32px'),
  row(`${label('Step 2', C.muted)}<div style="margin:4px 0 12px 0;${F}font-size:18px;line-height:24px;font-weight:700;color:${C.ink};">Log in and make it yours</div>${loginCard()}`, '8px 32px 22px 32px'),
  row(p(`I&rsquo;ve copied in {{practice_manager_first_name}}, who has practice-level access, so they know your account is live.`), '0 32px 4px 32px'),
  signoff(), footer(),
].join('\n'));

// ── Email 2: practice manager — dentist logins + training push
const ROW1 = `<!--ROW N--><tr><td style="padding:12px 14px;border-top:1px solid ${C.lineLt};"><div style="${F}font-size:14px;line-height:20px;font-weight:700;color:${C.ink};">Dr {{dentist_N_name}}</div><div style="${F}font-size:13px;line-height:19px;color:${C.body};word-break:break-all;">{{dentist_N_email}}</div></td><td align="right" valign="middle" style="padding:12px 14px;border-top:1px solid ${C.lineLt};"><span style="display:inline-block;padding:3px 9px;background-color:${C.bgDk};border-radius:6px;font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:13px;line-height:20px;font-weight:600;color:${C.ink};white-space:nowrap;">{{dentist_N_password}}</span></td></tr><!--/ROW N-->`;
const ROW = Array.from({ length: 10 }, (_, i) => ROW1.replace(/(ROW |dentist_)N/g, `$1${i + 1}`)).join('\n');
const th = (s, al = 'left') => `<td align="${al}" style="padding:10px 14px;${F}font-size:11px;line-height:16px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${C.muted};">${s}</td>`;
const loginTable = () => `<table ${T} style="border:1px solid ${C.line};border-radius:16px;border-collapse:separate;"><tr style="background-color:${C.bg};">${th('Dentist &amp; login email')}${th('Temporary password', 'right')}</tr>
${ROW}
</table>
<div style="margin-top:10px;${F}font-size:13px;line-height:20px;color:${C.body};">Everyone logs in at ${a(LOGIN, 'dental.smilegeniusapp.com/login')}. Please ask each dentist to bookmark it and change their temporary password the first time they log in.</div>`;

const pm = shell('Start going paperless today: two easy training options and your dentists&rsquo; logins, ahead of the 20 January cutoff.', [
  header('Practice update'),
  headline('{{practice_name}}', 'Getting your dentists ready for 20 January'),
  row(p(`Hi {{practice_manager_first_name}},`) + p(`With head office&rsquo;s recent announcement that all practices go ${b('paperless from 20 January')}, we&rsquo;re making sure every dentist at ${b('{{practice_name}}')} is set up and trained in good time.`) + p(`Honestly, ${b('uptake has been low')}: only a handful of dentists joined training last week. We&rsquo;d really value your help getting your team over the line.`, 'margin-bottom:4px;'), '0 32px 14px 32px'),
  row(`<table ${T} bgcolor="${C.navy}" style="background-color:${C.navy};border-radius:16px;"><tr><td style="padding:20px 22px;">${label('Why start today', C.lilac)}<div style="margin:6px 0 8px 0;${F}font-size:19px;line-height:25px;font-weight:700;color:#FFFFFF;">Go paperless now, so everyone is confident by 20 January</div><div style="${F}font-size:14px;line-height:22px;color:#D5D8E8;"><b style="color:#FFFFFF;">20 January is the cutoff date.</b> Starting today gives your dentists and team a few weeks to get used to sending cases through Smile Genius while there&rsquo;s still time to ask questions. Leaving the switch until after the cutoff is likely to make it a much harder transition for everyone.</div></td></tr></table>`, '0 32px 22px 32px'),
  row(`${label('Training', C.muted)}<div style="margin:4px 0 6px 0;${F}font-size:18px;line-height:24px;font-weight:700;color:${C.ink};">Two ways for dentists to complete training</div>${p('About 30 minutes either way. Please share both options with your dentists.', 'margin-bottom:14px;')}${trainingChoice()}${tracked()}`, '8px 32px 22px 32px'),
  row(`${label('Your dentists&rsquo; logins', C.muted)}<div style="margin:4px 0 12px 0;${F}font-size:18px;line-height:24px;font-weight:700;color:${C.ink};">Accounts are live and ready to use</div>${loginTable()}`, '8px 32px 22px 32px'),
  row(`<table ${T} style="border-left:3px solid ${C.blue};"><tr><td style="padding:2px 0 2px 16px;">${p(`${b('If a dentist hasn&rsquo;t completed training yet, or has questions,')} please ask them to join a live session or complete the online training first.`)}${p(`After that, we&rsquo;re very happy to set up a ${b('dedicated call')} to go through anything in the training videos. Completing one of the two training options is required before booking a call, so we can make the best use of everyone&rsquo;s time.`, 'margin-bottom:0;')}</td></tr></table>`, '0 32px 22px 32px'),
  row(p('Thank you for championing this at the practice. It makes a real difference.'), '0 32px 0 32px'),
  signoff(), footer(),
].join('\n'));

fs.writeFileSync(path.join(HERE, 'dentist-welcome.html'), dentist);
fs.writeFileSync(path.join(HERE, 'pm-dentist-logins.html'), pm);

// ── Preview / copy page (artifact). Logo inlined as data URI for preview; swapped back to hosted URL on copy.
const logoData = fs.readFileSync(path.join(HERE, 'logo.datauri'), 'utf8').trim();
const emailBody = html => html.slice(html.indexOf('<table id="em"'), html.lastIndexOf('</table></td></tr></table></body>') + '</table>'.length).replaceAll(LOGO, logoData);
const emails = [
  { id: 'd', who: 'To the dentist', to: '{{dentist_email}}', cc: '{{practice_manager_email}}', subject: 'Welcome to Smile Genius, Dr {{dentist_last_name}}: your login and training', file: 'dentist-welcome.html', html: emailBody(dentist),
    fields: ['dentist_email', 'dentist_last_name', 'temp_password', 'practice_name', 'practice_manager_first_name', 'practice_manager_email'] },
  { id: 'p', who: 'To the practice manager', to: '{{practice_manager_email}}', cc: '', subject: '{{practice_name}}: your dentists&rsquo; Smile Genius logins and training before 20 January', file: 'pm-dentist-logins.html', html: emailBody(pm),
    fields: ['practice_manager_email', 'practice_manager_first_name', 'practice_name', 'dentist_1…10_name', 'dentist_1…10_email', 'dentist_1…10_password'] },
];
const tpl = fs.readFileSync(path.join(HERE, 'preview.template.html'), 'utf8');
fs.writeFileSync(path.join(HERE, 'preview.html'), tpl.replace('__EMAILS__', emails.map(e => `
<section class="card" id="${e.id}">
 <div class="meta">
  <div class="who">${e.who}</div>
  <div class="line"><span class="k">To</span><code>${e.to}</code>${e.cc ? `<span class="k">Cc</span><code>${e.cc}</code>` : ''}</div>
  <div class="line"><span class="k">Subject</span><span id="s-${e.id}" class="subj">${e.subject}</span><button class="cp" data-t="s-${e.id}">Copy</button></div>
  <div class="line"><span class="k">Fill in</span>${e.fields.map(f => `<code>${f}</code>`).join(' ')}</div>
  <div class="acts"><button class="cp main" data-h="h-${e.id}">Copy email</button><span class="ok" id="ok-h-${e.id}"></span><span class="file">${e.file}</span></div>
 </div>
 <div class="frame"><div id="h-${e.id}">${e.html}</div></div>
</section>`).join('\n')).replace('__LOGO_DATA__', logoData).replace('__LOGO_URL__', LOGO));
console.log('built dentist-welcome.html, pm-dentist-logins.html, preview.html');
