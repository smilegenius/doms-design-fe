# Smile Genius — brand kit for email design

Everything a developer needs to build Smile Genius emails that match the product: logo files, colours, type, the email layout we already use, and ready-to-paste building blocks.

Source of truth: the Smile Genius web app (`doms-design-fe`) and the live emails in `email-templates/`. When something here disagrees with the app, the app wins.

---

## 1. Logo

All files are in [`assets/`](assets/).

| File | Use it for | Size |
|------|-----------|------|
| `smile-genius-logo.png` | **Emails**, light backgrounds | 684 × 160, transparent (@4x of 171 × 40) |
| `smile-genius-logo-white.png` | Emails on dark or brand-blue backgrounds | 684 × 160, transparent |
| `smile-genius-logo.svg` | Web, print, design tools | vector, 171 × 40 viewBox |
| `smile-genius-logo-white.svg` | Web/print on dark backgrounds | vector |
| `smile-genius-mark.png` / `.svg` | The smile + dot on its own (favicon, avatars, small spaces) | 438 × 154 / vector |

The logo is the lowercase wordmark **smile genius.** with a blue-to-lavender **smile** under "ius" and a dot at the end.

**Rules**
- Use the PNG in emails. Gmail, Outlook and many other clients don't show SVG.
- Show it at **140–180 px wide** in an email header (the PNG is 4x, so it stays sharp on retina). Always set `width` and `height` attributes: `width="160" height="37"`.
- Leave clear space around it of at least the height of the "s".
- Don't recolour the smile, stretch it, add shadows, or put the dark logo on a dark or busy background (use the white one).
- Always write the alt text: `alt="Smile Genius"`.

**Hosting:** email images must be on a public HTTPS URL. Upload the PNGs to your CDN or ESP (Mailchimp, SendGrid, HubSpot…) and use that URL. The current emails use this square app icon, already hosted:
`https://framerusercontent.com/images/7JUGPbPdEKu2IPOU9rA9xr9Bpw.jpg` (shown at 40 × 40, `border-radius:10px`).

---

## 2. Colour

### Brand

| Token | Hex | Use |
|-------|-----|-----|
| **Brand blue** | `#4D8EF7` | Primary buttons, accents, checkmarks, focus, left half of the brand bar |
| **Lavender** | `#A59DFF` | Gradient end, right half of the brand bar |
| **Brand gradient** | `#4D8EF7 → #A59DFF` | The smile; hero accents (not body text) |
| Link blue | `#1565C0` | Text links (underlined) and chips |
| Deep blue | `#0D2F66` | Text inside blue callouts |
| Violet | `#5B4FD6` / `#7C3AED` | Secondary accent (sparingly) |

> Email clients have patchy support for CSS gradients. Where you'd use the gradient, use two solid cells (`#4D8EF7` | `#A59DFF`) or a PNG.

### Text and surfaces

| Token | Hex | Use |
|-------|-----|-----|
| Ink | `#030213` | Headings, bold names, key figures |
| Body | `#3A3646` | Paragraph text |
| Muted | `#5A5568` | Secondary text, signatures, captions |
| Faint | `#717182` | Meta text, footers, placeholders |
| Wordmark grey | `#3C3C3C` | The logo text only |
| Border | `#E0E0E6` | Card borders, dividers |
| Page background | `#F6F7FB` | Behind the email card |
| Card | `#FFFFFF` | The email card |
| Blue tint | `#EEF4FF` (border `#C8D8FC`) | Info callouts, chips |
| Lavender tint | `#F3F1FF` (border `#DDD6FE`) | Secondary callouts |

### Status (from the app's case statuses)

Use them for notification emails about a case; keep the same colour for the same meaning.

| Meaning | Text | Background | Border |
|---------|------|-----------|--------|
| Success / Shipped | `#2E7D32` | `#F0FDF4` | `#BBF7D0` |
| Completed | `#15803D` | `#DCFCE7` | `#BBF7D0` |
| Info / Submitted | `#1565C0` | `#EEF4FF` | `#C8D8FC` |
| In production | `#7C3AED` | `#F5F3FF` | `#EDE9FE` |
| Warning / Draft | `#B45309` (accent `#D97706`, text `#6B4205`) | `#FFF8E1` | `#FDE68A` |
| Quality check | `#E65100` | `#FFF7ED` | `#FED7AA` |
| Delivered | `#00838F` | `#E0F7FA` | `#B2EBF2` |
| Error / On hold | `#BE123C` | `#FFF1F2` | `#FECACA` |
| Refinement | `#BE185D` | `#FDF2F8` | `#FBCFE8` |

---

## 3. Typography

- **Font:** [Poppins](https://fonts.google.com/specimen/Poppins) — weights 400, 500, 600, 700.
- **Email stack:** `font-family:'Poppins',Arial,Helvetica,sans-serif;` Most clients (Outlook, Gmail) won't load web fonts and fall back to Arial, which is fine. Apple Mail and iOS will use Poppins if you add:
  ```html
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet">
  ```

| Role | Size / line height | Weight | Colour |
|------|-------------------|--------|--------|
| Email headline | 19–22 px / 27–30 px | 700 | `#030213` |
| Section title | 16 px / 24 px | 700 | `#030213` |
| Body | 14–15 px / 22–23 px | 400 | `#3A3646` |
| Small / meta | 12–13 px / 18 px | 400 | `#5A5568` |
| Eyebrow label | 11 px, `letter-spacing:1px`, UPPERCASE | 700 | accent colour |

---

## 4. Email layout

What our existing emails do (see `email-templates/lab-sop-signoff-email.html` and `lab-pricing-emails.html`):

- **Table-based**, inline styles only, `role="presentation"` on layout tables.
- **Page:** `#F6F7FB` background, 24 px top/bottom padding.
- **Card:** 600 px wide (`max-width:600px`), white, `1px solid #E0E0E6`, `border-radius:14px`.
- **Padding inside the card:** 28–32 px left/right.
- **Header:** logo (or app icon + "smile genius") on the left, an optional pill chip on the right (e.g. "Lab partner update").
- **Brand bar:** a 4 px strip under the header, half `#4D8EF7` and half `#A59DFF`.
- **Buttons:** pill-shaped, brand blue, white bold text.
- **Callouts:** tinted box with a 4 px coloured left border, `border-radius:10px`.
- **Sign-off:** "Thanks," + bold name, muted role line, support email.
- **Corners and pills:** cards 14 px, callouts 10 px, buttons/chips 999 px (fully round).

### Building blocks (copy-paste)

**Header with logo and brand bar**
```html
<tr><td style="padding:24px 32px 20px 32px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="middle"><img src="https://YOUR-CDN/smile-genius-logo.png" width="160" height="37" alt="Smile Genius" style="display:block;border:0;"></td>
    <td valign="middle" align="right">
      <span style="display:inline-block;background-color:#EEF4FF;border:1px solid #C8D8FC;border-radius:999px;padding:4px 12px;font-family:'Poppins',Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;color:#1565C0;white-space:nowrap;">Lab partner update</span>
    </td>
  </tr></table>
</td></tr>
<tr><td style="padding:0;font-size:0;line-height:0;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td width="50%" height="4" bgcolor="#4D8EF7" style="height:4px;background-color:#4D8EF7;font-size:0;line-height:0;">&nbsp;</td>
    <td width="50%" height="4" bgcolor="#A59DFF" style="height:4px;background-color:#A59DFF;font-size:0;line-height:0;">&nbsp;</td>
  </tr></table>
</td></tr>
```

**Primary button**
```html
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
  <td bgcolor="#4D8EF7" style="background-color:#4D8EF7;border-radius:999px;">
    <a href="https://…" target="_blank" style="display:inline-block;padding:11px 22px;font-family:'Poppins',Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:999px;">Book 15 minutes &rarr;</a>
  </td>
</tr></table>
```

**Info callout** (swap colours from the status table for warning/success)
```html
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EEF4FF" style="background-color:#EEF4FF;border:1px solid #C8D8FC;border-left:4px solid #4D8EF7;border-radius:10px;">
  <tr><td style="padding:12px 16px;font-family:'Poppins',Arial,Helvetica,sans-serif;font-size:14px;line-height:21px;color:#0D2F66;">
    Still on this week: <b>first month free</b>, then <b>50% off for 3 months</b>.
  </td></tr>
</table>
```

**Sign-off**
```html
<p style="margin:0;">Thanks,<br><b style="color:#030213;">The Smile Genius team</b><br>
<a href="mailto:support@smilegeniusdental.com" style="color:#1565C0;text-decoration:none;">support@smilegeniusdental.com</a></p>
```

### Checklist before sending
- Test in Gmail (web + app), Outlook (Windows), Apple Mail / iOS. Litmus or Email on Acid helps.
- All images hosted on HTTPS, with `width`, `height`, `alt` and `style="display:block;border:0;"`.
- Text stays readable with images off.
- Links: product login `https://dental.smilegeniusapp.com/login`, help centre `https://help.smilegeniusapp.com`, website `https://www.smilegeniusdental.com` (Terms: `/terms-conditions`, Privacy: `/privacy-policy`).

---

## 5. Icons

The app uses [Lucide](https://lucide.dev) icons (outline, 2 px stroke). The full list and raw SVGs are in `icons-handoff/` at the repo root. Email clients don't render SVG, so export any icon you need as a PNG (24 px icon → 48 px PNG) in the colour you'll show it in, or use simple characters (`&#10003;` ✓ in `#4D8EF7`, `&rarr;` →).

Other product images you may want (scanner logos, 3D teeth, tooth chart) are in `public/` and `icons-handoff/public-assets/`.

---

## 6. Voice

- **UK English** (colour, centre, organise).
- Plain and short: say what changed and what the reader should do. One main action per email.
- Friendly, not salesy: "Reply with a day that suits", "Book 15 minutes".
- Name things the way the product does: *case*, *lab*, *practice*, *dentist*, *order form*, *scanner*.
- Sign as a person (name + role) for sales and partner emails, or "The Smile Genius team" for product notices.

**Company name:** Smile Genius (in running text). The legal name is Smile Genius Dental. The logo is lowercase; text is not.
