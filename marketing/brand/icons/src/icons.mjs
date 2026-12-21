// Smile Genius icon pack — geometry source.
// Grid 24×24. Every icon carries ONE brand "smile arc" (a) — the curve from the wordmark.
//   k = ink strokes, a = the smile arc (gradient in duotone), f = tint fill (duotone only),
//   o = the wordmark "period" dot [cx, cy]. Elements are path strings or {d, t} (t = transform).

const n = (v) => +v.toFixed(2);
export const R = (x, y, w, h, r = 2) =>
  `M${n(x + r)} ${y}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 -${r} ${r}h-${n(w - 2 * r)}a${r} ${r} 0 0 1 -${r} -${r}v-${n(h - 2 * r)}a${r} ${r} 0 0 1 ${r} -${r}z`;
export const C = (cx, cy, r) => `M${n(cx - r)} ${cy}a${r} ${r} 0 1 0 ${n(2 * r)} 0a${r} ${r} 0 1 0 -${n(2 * r)} 0z`;
// smile arc from (x1,y1) to (x2,y2) dipping d below the chord (negative d = frown / arch)
export const S = (x1, y1, x2, y2, d = 2) => `M${x1} ${y1}Q${n((x1 + x2) / 2)} ${n((y1 + y2) / 2 + 2 * d)} ${x2} ${y2}`;
const P = (d, x, y, s) => ({ d, t: `translate(${x} ${y}) scale(${s})` });
const rot = (d, deg) => ({ d, t: `rotate(${deg} 12 12)` });

// ── Shared shapes ─────────────────────────────────────────
const MOLAR = 'M7 3c-2.2 0-3.5 1.8-3.5 4.3 0 2.4.9 4 1.6 5.7.6 1.6.8 3.4 1.1 5.6.3 2 .9 3.4 1.9 3.4 1.1 0 1.5-1.4 1.8-3.2.3-1.6.8-2.7 2.1-2.7s1.8 1.1 2.1 2.7c.3 1.8.7 3.2 1.8 3.2 1 0 1.6-1.4 1.9-3.4.3-2.2.5-4 1.1-5.6.7-1.7 1.6-3.3 1.6-5.7C20.5 4.8 19.2 3 17 3c-1.9 0-3 1-5 1S8.9 3 7 3z';
const PREMOLAR = 'M6.5 6C6.5 3.8 7.8 2.6 9.3 2.6 10.5 2.6 11.2 3.6 12 3.6S13.5 2.6 14.7 2.6C16.2 2.6 17.5 3.8 17.5 6L17.1 10.4C16.9 11.7 16.2 12.6 15.4 13.2 15.2 16 14.8 18.6 14.3 20.3 13.9 21.5 13.1 22 12 22S10.1 21.5 9.7 20.3C9.2 18.6 8.8 16 8.6 13.2 7.8 12.6 7.1 11.7 6.9 10.4z';
const CANINE = 'M7 7.4C7 5.9 9.4 3.4 12 2.2 14.6 3.4 17 5.9 17 7.4L16.7 10.5C16.5 11.7 15.9 12.6 15.4 13.2 15.2 16 14.8 18.6 14.3 20.3 13.9 21.5 13.1 22 12 22S10.1 21.5 9.7 20.3C9.2 18.6 8.8 16 8.6 13.2 8.1 12.6 7.5 11.7 7.3 10.5z';
const INCISOR = 'M8 2.5H16C17.4 2.5 18.2 3.6 17.9 5L17 10.5C16.8 11.7 16.2 12.6 15.4 13.2 15.2 16 14.8 18.6 14.3 20.3 13.9 21.5 13.1 22 12 22S10.1 21.5 9.7 20.3C9.2 18.6 8.8 16 8.6 13.2 7.8 12.6 7.2 11.7 7 10.5L6.1 5C5.8 3.6 6.6 2.5 8 2.5z';
const CROWN = 'M6 13.5V9c0-2.6 1.6-4.5 3.6-4.5 1 0 1.6.6 2.4.6s1.4-.6 2.4-.6C16.4 4.5 18 6.4 18 9v4.5';
const MARGIN = 'M6 13.5Q12 17.5 18 13.5';
const PREP = 'M8.5 16.2 9.5 21h5l1-4.8';
const SMALLCROWN = 'M8.5 13.5v-2.2c0-1.4.9-2.5 2-2.5.5 0 .9.3 1.5.3s1-.3 1.5-.3c1.1 0 2 1.1 2 2.5v2.2';
const SMALLMARGIN = 'M8.5 13.5Q12 15.9 15.5 13.5';
const CLIPBOARD = R(5, 4, 14, 17, 2.5);
const CLIP = 'M9 4V3.5A1.5 1.5 0 0 1 10.5 2h3A1.5 1.5 0 0 1 15 3.5V4';
const CUSPCLIP = 'M9.5 4.5c0-1.5.8-2.5 1.2-2.5.4 0 .6.6 1.3.6s.9-.6 1.3-.6c.4 0 1.2 1 1.2 2.5';
const DOC = 'M6 2.5h8l4.5 4.5v12.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z';
const FOLD = 'M14 2.5V7h4.5';
const PAN = 'M3.5 10h17l-1.5 8.3a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-1.7z';
const RIM = 'M2.5 10h19';
const PANSMILE = 'M8.5 14Q12 16.5 15.5 14';
const HEAD = C(12, 7.5, 3.5);
const SHOULDERS = 'M5 20.5a7 7 0 0 1 14 0';
const MONITOR = [R(3, 3.5, 18, 13, 2), 'M9 21h6M12 16.5V21'];
const CAL = [R(3.5, 5, 17, 15.5, 2.5), 'M8 3v4M16 3v4M3.5 10h17'];
const SPARK = (x, y, s) => P('M0-4c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4z', x, y, s);
const WAND = [rot(R(10.25, 1, 3.5, 22, 1.75), 45), rot(R(11, 3, 2, 3.5, 1), 45)];

const I = (name, group, label, aka, { k = [], a = [], f = [], o = null, note = '' }) =>
  ({ name, group, label, aka, k, a: [].concat(a), f: [].concat(f), o, note });

export const GROUPS = [
  ['anatomy', 'Anatomy & tooth chart'],
  ['restorations', 'Restorations & appliances'],
  ['case', 'Case lifecycle'],
  ['digital', 'Digital workflow'],
  ['lab', 'Lab operations'],
  ['people', 'Clinics, groups & people'],
  ['money', 'Money & admin'],
  ['comms', 'Comms & AI'],
  ['status', 'Status & system'],
];

export const ICONS = [
  // ── Anatomy & tooth chart ──────────────────────────────
  I('molar', 'anatomy', 'Molar', ['back tooth', 'posterior', 'tooth'], { k: [MOLAR], a: S(5.4, 11.5, 18.6, 11.5, 0.8) }),
  I('premolar', 'anatomy', 'Premolar', ['bicuspid', 'posterior'], { k: [PREMOLAR], a: S(6.9, 10.4, 17.1, 10.4, 0.8) }),
  I('canine', 'anatomy', 'Canine', ['cuspid', 'eye tooth'], { k: [CANINE], a: S(7.3, 10.5, 16.7, 10.5, 0.8) }),
  I('incisor', 'anatomy', 'Incisor', ['anterior', 'front tooth'], { k: [INCISOR], a: S(7, 10.5, 17, 10.5, 0.8) }),
  I('upper-arch', 'anatomy', 'Upper arch', ['maxilla', 'maxillary', 'UR UL'], { k: ['M3 19v-4a9 9 0 0 1 18 0v4', 'M3 19h5M16 19h5M3 15h5M16 15h5M15.24 12.65L19.28 9.71M13.24 11.20L14.78 6.44M10.76 11.20L9.22 6.44M8.76 12.65L4.72 9.71'], f: 'M3 19v-4a9 9 0 0 1 18 0v4h-5v-4a4 4 0 0 0-8 0v4H3z', a: 'M8 19v-4a4 4 0 0 1 8 0v4' }),
  I('lower-arch', 'anatomy', 'Lower arch', ['mandible', 'mandibular', 'LR LL'], { k: ['M3 5v4a9 9 0 0 0 18 0V5', 'M3 5h5M16 5h5M3 9h5M16 9h5M15.24 11.35L19.28 14.29M13.24 12.80L14.78 17.56M10.76 12.80L9.22 17.56M8.76 11.35L4.72 14.29'], f: 'M3 5v4a9 9 0 0 0 18 0V5h-5V9a4 4 0 0 1-8 0V5H3z', a: 'M8 5v4a4 4 0 0 0 8 0V5' }),
  I('full-mouth', 'anatomy', 'Full mouth', ['both arches', 'full arch', 'upper and lower'], { k: ['M2.5 10C5.5 7 9 6.3 12 7.3 15 6.3 18.5 7 21.5 10 19 16.5 15.3 19 12 19S5 16.5 2.5 10z', 'M8.5 8v3.6M12 7.3v4.6M15.5 8v3.6M9 12v3.8M12 12.2v4.4M15 12v3.8'], a: 'M3.5 10.5Q12 14.5 20.5 10.5' }),
  I('tooth-chart', 'anatomy', 'Tooth chart', ['FDI', 'odontogram', 'universal numbering', 'palmer'], { k: ['M12 3v18', R(3, 4.5, 3.5, 4.5, 1.2), R(7.5, 4.5, 3.5, 4.5, 1.2), R(13, 4.5, 3.5, 4.5, 1.2), R(17.5, 4.5, 3.5, 4.5, 1.2), R(3, 15, 3.5, 4.5, 1.2), R(7.5, 15, 3.5, 4.5, 1.2), R(13, 15, 3.5, 4.5, 1.2), R(17.5, 15, 3.5, 4.5, 1.2)], a: 'M2.5 11Q12 14 21.5 11' }),
  I('quadrant', 'anatomy', 'Quadrant', ['UR', 'UL', 'LR', 'LL', 'Q1'], { k: ['M3 19v-4a9 9 0 0 1 18 0v4', 'M3 19h5M16 19h5M3 15h5M16 15h5M15.24 12.65L19.28 9.71M13.24 11.20L14.78 6.44M10.76 11.20L9.22 6.44M8.76 12.65L4.72 9.71', { d: 'M12 6a9 9 0 0 1 9 9v4h-5v-4a4 4 0 0 0-4-4z', solid: 1 }], a: 'M8 19v-4a4 4 0 0 1 8 0v4', note: 'The solid half marks the selected quadrant.' }),
  I('tooth-selected', 'anatomy', 'Tooth selected', ['selected tooth', 'chart pick'], { k: [P(MOLAR, 0, 0, 0.75), C(18, 17, 4), 'M16.2 17l1.3 1.3 2.3-2.5'], a: P(S(5.4, 11.5, 18.6, 11.5, 0.8), 0, 0, 0.75) }),
  I('missing-tooth', 'anatomy', 'Missing tooth', ['edentulous space', 'gap', 'extraction site'], { k: [P(INCISOR, -1.1, 2.6, 0.55), P(INCISOR, 11.9, 2.6, 0.55), { ...P(INCISOR, 5.4, 2.6, 0.55), dash: '1.5 2' }], a: 'M2.5 9.6Q12 12.6 21.5 9.6' }),
  I('root-canal', 'anatomy', 'Root canal', ['endo', 'endodontic', 'pulp'], { k: [MOLAR, 'M9.5 12.5l-.8 6M14.5 12.5l.8 6'], a: 'M9 9.5Q12 11.5 15 9.5' }),
  I('gum-line', 'anatomy', 'Gum line', ['gingiva', 'gingival margin', 'soft tissue'], { k: [P(INCISOR, -1.2, 1.5, 0.62), P(INCISOR, 8.6, 1.5, 0.62)], a: 'M2.5 9.5Q7 12.5 12 9.5Q17 12.5 21.5 9.5' }),
  I('occlusion', 'anatomy', 'Occlusion', ['bite', 'curve of spee', 'occlusal plane'], { k: ['M4 4h16v3.5l-2 2.5-2-2.5-2 2.5-2-2.5-2 2.5-2-2.5-2 2.5-2-2.5z', 'M4 20h16v-3.5l-2-2.5-2 2.5-2-2.5-2 2.5-2-2.5-2 2.5-2-2.5-2 2.5z'], a: 'M3 11.5Q12 14.5 21 11.5' }),
  I('smile', 'anatomy', 'Smile', ['smile line', 'aesthetic', 'cosmetic'], { k: ['M3 11c3-2 6-2.5 9-1 3-1.5 6-1 9 1-2.5 5.5-6 8-9 8s-6.5-2.5-9-8z'], a: 'M6.5 12Q12 15.5 17.5 12' }),
  I('jaw-relation', 'anatomy', 'Jaw relation', ['bite registration', 'centric relation', 'CR', 'vertical dimension'], { k: ['M4 8.5Q12 2.5 20 8.5', 'M12 7.5v3M10.5 9.5 12 11l1.5-1.5M12 16.5v-3M10.5 14.5 12 13l1.5 1.5'], a: 'M4 15.5Q12 21.5 20 15.5' }),
  I('tooth-number', 'anatomy', 'Tooth number', ['notation', 'FDI 36', 'UNS'], { k: [R(3, 5, 18, 14, 3), 'M7.5 9v6M10.5 9v6M6 10.5h6M6 13.5h6'], a: 'M14.5 12.5Q16.5 14.5 18.5 12.5', o: [16.5, 9] }),
  I('shade-guide', 'anatomy', 'Shade guide', ['shade tab', 'VITA', 'A2', 'shade match'], { k: [R(3.5, 3, 5, 13, 2.5), R(9.5, 3, 5, 15, 2.5), R(15.5, 3, 5, 13, 2.5)], f: R(9.5, 3, 5, 15, 2.5), a: 'M4 20Q12 23 20 20' }),

  // ── Restorations & appliances ──────────────────────────
  I('crown', 'restorations', 'Crown', ['cap', 'full coverage', 'FCC'], { k: [CROWN, PREP], f: CROWN + 'Q12 17.5 6 13.5z', a: MARGIN }),
  I('zirconia-crown', 'restorations', 'Zirconia crown', ['zirc', 'monolithic', 'full contour zirconia', 'FCZ'], { k: [CROWN, PREP, 'M9.5 8l1.3 2.2L12 8l1.2 2.2L14.5 8'], a: MARGIN }),
  I('pfm-crown', 'restorations', 'PFM crown', ['porcelain fused to metal', 'bonded crown', 'PBM'], { k: [CROWN, PREP, 'M8.6 13V9.8c0-1.5 1-2.8 2.2-2.8h2.4c1.2 0 2.2 1.3 2.2 2.8V13'], a: MARGIN }),
  I('emax-crown', 'restorations', 'Lithium disilicate crown', ['e.max', 'emax', 'glass ceramic', 'all ceramic'], { k: [CROWN, PREP, 'M9 9c.2-1 .9-1.6 1.8-1.7'], a: MARGIN, o: [15.5, 8] }),
  I('veneer', 'restorations', 'Veneer', ['laminate', 'porcelain veneer', 'composite veneer'], { k: [INCISOR], f: 'M8 2.5H16C17.4 2.5 18.2 3.6 17.9 5L17 10.5Q12 13 7 10.5L6.1 5C5.8 3.6 6.6 2.5 8 2.5z', a: S(7, 10.5, 17, 10.5, 0.8), note: 'The tint is the veneer on the front of the crown.' }),
  I('inlay-onlay', 'restorations', 'Inlay / onlay', ['indirect restoration', 'partial coverage'], { k: [R(4, 4, 16, 16, 6), 'M9 8.5h6v4.5H9z'], f: 'M9 8.5h6v4.5H9z', a: 'M7.5 16Q12 19 16.5 16' }),
  I('bridge', 'restorations', 'Bridge', ['FPD', 'fixed partial denture', '3-unit', 'pontic'], { k: ['M2.5 12.5V7.4C2.5 6 3.4 5 4.5 5c.6 0 .9.4 1 .4s.4-.4 1-.4c1.1 0 2 1 2 2.4v5', 'M8.75 12.9V7.4c0-1.4.9-2.4 2-2.4.6 0 .9.4 1.25.4s.65-.4 1.25-.4c1.1 0 2 1 2 2.4v5.5', 'M15.5 12.5V7.4c0-1.4.9-2.4 2-2.4.6 0 .9.4 1 .4s.4-.4 1-.4c1.1 0 2 1 2 2.4v5.1', 'M3.8 14.2l.8 6.3h1.8l.8-6.3M16.8 14.2l.8 6.3h1.8l.8-6.3'], a: 'M2.5 12.5Q12 16.5 21.5 12.5' }),
  I('maryland-bridge', 'restorations', 'Maryland bridge', ['resin bonded bridge', 'adhesive bridge', 'RBB'], { k: [R(8.5, 5, 7, 10, 3), 'M8.5 8.5H4.5a1.5 1.5 0 0 0 0 3h4M15.5 8.5h4a1.5 1.5 0 0 1 0 3h-4'], a: 'M8.5 17.5Q12 20 15.5 17.5' }),
  I('implant', 'restorations', 'Implant', ['fixture', 'titanium implant', 'osseointegrated'], { k: ['M7.5 9V7c0-2 1.3-3.5 2.8-3.5.8 0 1.1.4 1.7.4s.9-.4 1.7-.4c1.5 0 2.8 1.5 2.8 3.5v2', 'M9.5 12.5h5l-.6 8.5h-3.8z', 'M9.6 15.2h4.8M9.8 17.8h4.4'], a: 'M7.5 9Q12 12 16.5 9' }),
  I('implant-crown', 'restorations', 'Implant crown', ['screw retained', 'cement retained', 'implant restoration'], { k: [CROWN, 'M10 16.5h4l-.4 5h-3.2z', 'M10.2 19h3.6'], a: MARGIN }),
  I('abutment', 'restorations', 'Abutment', ['stock abutment', 'Ti base', 'ti-base'], { k: ['M9 4h6l1 8H8z', 'M7 12h10v2H7z', 'M10 14.5h4l-.5 6.5h-3z'], a: 'M6.5 14Q12 17 17.5 14' }),
  I('custom-abutment', 'restorations', 'Custom abutment', ['CAD abutment', 'patient specific', 'angled abutment'], { k: ['M9 5l6-1.5 1 8.5H8z', 'M7 12h10v2H7z', 'M10 14.5h4l-.5 6.5h-3z'], a: 'M6.5 14Q12 17 17.5 14', o: [19, 4.5] }),
  I('full-denture', 'restorations', 'Full denture', ['complete denture', 'F/F', 'full upper', 'CD'], { k: ['M7 18v-6.5a5 5 0 0 1 10 0V18', 'M4.5 14H7M17 14h2.5M6.3 8.6l2 1.4M17.7 8.6l-2 1.4M12 3.5v3'], f: 'M7 18v-6.5a5 5 0 0 1 10 0V18z', a: 'M4 19v-8a8 8 0 0 1 16 0v8' }),
  I('partial-denture', 'restorations', 'Partial denture', ['cobalt chrome', 'Co/Cr', 'RPD', 'P/-'], { k: [R(3, 3.5, 5, 6.5, 2), 'M2.5 8.5c.5 1.5 2.5 2.3 3.5 2.3s3-.8 3.5-2.3', R(15.5, 3.5, 6, 6.5, 2), 'M17.5 3.5v6.5M19.5 3.5v6.5'], f: R(15.5, 3.5, 6, 6.5, 2), a: 'M5.5 13Q12 19 18.5 13' }),
  I('flexible-partial', 'restorations', 'Flexible partial', ['valplast', 'flexi denture', 'nylon partial'], { k: [R(4, 4, 5, 7, 2.5), R(15, 4, 5, 7, 2.5), 'M3 14.5c2.5 0 3 2.5 5.5 2.5S12 14.5 12 14.5s1 2.5 3.5 2.5 3-2.5 5.5-2.5'], a: 'M7 20.5Q12 22.5 17 20.5' }),
  I('immediate-denture', 'restorations', 'Immediate denture', ['immediate', 'imm', 'post extraction'], { k: ['M3 14V9.5a6.5 6.5 0 0 1 13 0V14', C(17.5, 17, 4), 'M17.5 15v2l1.3 1'], a: 'M6 14v-4a3.5 3.5 0 0 1 7 0v4' }),
  I('bite-block', 'restorations', 'Bite block', ['wax rim', 'occlusal rim', 'record block', 'denture stage 1'], { k: [R(4, 8, 16, 7, 2.5), 'M3 19h18M7 15v4M17 15v4'], f: R(4, 8, 16, 7, 2.5), a: 'M4.5 7.5Q12 2 19.5 7.5' }),
  I('wax-try-in', 'restorations', 'Wax try-in', ['try in', 'teeth set up', 'denture stage 2'], { k: ['M5 10h14v4H5z', 'M8.5 10v4M12 10v4M15.5 10v4', 'M4 10q0-4 4-4h8q4 0 4 4'], a: 'M4 15.5Q12 20.5 20 15.5', o: [12, 21] }),
  I('denture-finish', 'restorations', 'Finished denture', ['process', 'finish', 'denture stage 3', 'acrylic'], { k: ['M5 10h14v4H5z', 'M8.5 10v4M12 10v4M15.5 10v4', 'M18.5 2.5v3M17 4h3'], a: 'M4 15.5Q12 20.5 20 15.5' }),
  I('clear-aligner', 'restorations', 'Clear aligner', ['aligner', 'invisible brace', 'tray', 'ortho'], { k: ['M4 8.5c0-1.5 1-2.5 2.2-2.5 1 0 1.6.6 1.8 1.2.2-.6.9-1.2 1.9-1.2s1.7.6 1.9 1.2c.2-.6.9-1.2 1.9-1.2s1.7.6 1.9 1.2c.2-.6.8-1.2 1.8-1.2C19 6 20 7 20 8.5V13H4z'], a: 'M3 13Q12 19.5 21 13' }),
  I('essix-retainer', 'restorations', 'Essix retainer', ['vacuum formed retainer', 'VFR', 'clear retainer'], { k: ['M8 4v8a4 4 0 0 0 8 0V4', 'M5 4h3M16 4h3'], a: 'M5 4v8a7 7 0 0 0 14 0V4' }),
  I('hawley-retainer', 'restorations', 'Hawley retainer', ['wire retainer', 'labial bow', 'removable retainer'], { k: ['M7 4h10v7a5 5 0 0 1-10 0z', 'M5 5a2 2 0 1 0 2 2M19 5a2 2 0 1 1-2 2'], f: 'M7 4h10v7a5 5 0 0 1-10 0z', a: 'M4.5 9Q12 23 19.5 9' }),
  I('night-guard', 'restorations', 'Night guard', ['occlusal splint', 'bruxism', 'Michigan splint', 'bite splint'], { k: ['M3 10h13v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z', 'M20 3.5a3.5 3.5 0 1 0 1.2 4.6A3 3 0 0 1 20 3.5z'], a: 'M4.5 12.5Q9.5 15.5 14.5 12.5' }),
  I('sports-guard', 'restorations', 'Sports guard', ['mouthguard', 'gum shield', 'athletic guard'], { k: ['M3 8q9-4 18 0v3q-9 9-18 0z'], a: 'M4.5 10.5Q12 14 19.5 10.5' }),
  I('sleep-appliance', 'restorations', 'Sleep appliance', ['snore guard', 'MAD', 'mandibular advancement', 'OSA'], { k: ['M3 7h11v2.5A2.5 2.5 0 0 1 11.5 12h-6A2.5 2.5 0 0 1 3 9.5z', 'M3 15h11v2.5a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 3 17.5z', 'M16 3h3l-3 4h3M17.5 10h2.5l-2.5 3.5h2.5'], a: 'M5.5 12.5Q8.5 15 11.5 12.5' }),
  I('whitening', 'restorations', 'Whitening', ['bleaching tray', 'tooth whitening', 'cosmetic'], { k: [P(INCISOR, 3.6, 3.4, 0.7), 'M3 7h2M3.5 3l1.5 1.5M19 7h2M19 4.5 20.5 3'], a: P(S(7, 10.5, 17, 10.5, 0.8), 3.6, 3.4, 0.7) }),

  // ── Case lifecycle ─────────────────────────────────────
  I('new-case', 'case', 'New case', ['create case', 'new order', 'start case'], { k: ['M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z', 'M12 9.5v4M10 11.5h4'], a: 'M9 15.5Q12 18 15 15.5' }),
  I('rx', 'case', 'Prescription (Rx)', ['Rx', 'work order', 'lab slip', 'lab ticket', 'docket'], { k: [CLIPBOARD, CUSPCLIP, 'M9 8.5h2.3a1.7 1.7 0 0 1 0 3.4H9V8.5zm0 3.4v3.4M11 12l3.3 3.3M14.3 12 11 15.3'], a: 'M8.5 18Q12 19.8 15.5 18' }),
  I('intake-form', 'case', 'Intake form', ['patient form', 'questionnaire', 'paperless form'], { k: [CLIPBOARD, CLIP, 'M8.5 8.5h7M8.5 11.5h7M8.5 14.5h4'], a: 'M8.5 17.5Q12 19.5 15.5 17.5' }),
  I('order-form', 'case', 'Order form', ['lab order', 'case form', 'requisition'], { k: [DOC, FOLD, P(MOLAR, 7, 8.5, 0.42)], a: 'M7.5 19Q12 20.5 16.5 19' }),
  I('attachments', 'case', 'Attachments', ['files', 'uploads', 'photos', 'scans attached'], { k: [R(7, 3, 13, 15, 2), R(4, 6, 13, 15, 2), 'M7 10h7'], a: 'M7 15Q10.5 17 14 15' }),
  I('case', 'case', 'Case', ['case pan', 'job', 'work', 'tray'], { k: [PAN, RIM, P(MOLAR, 8.4, 1.5, 0.3)], a: PANSMILE }),
  I('case-accepted', 'case', 'Case accepted', ['accepted', 'received', 'logged in'], { k: [PAN, RIM, 'M9 5.5l2 2 4-4.5'], a: PANSMILE }),
  I('in-production', 'case', 'In production', ['in progress', 'in the lab', 'WIP'], { k: [PAN, RIM, C(12, 5.5, 1.6), 'M12 2.5v1.2M12 7.3v1.2M9 5.5h1.2M13.8 5.5H15M9.9 3.4l.8.8M13.3 6.8l.8.8M9.9 7.6l.8-.8M13.3 4.2l.8-.8'], a: PANSMILE }),
  I('on-hold', 'case', 'On hold', ['paused', 'awaiting info', 'hold'], { k: [PAN, RIM, 'M10 3v4.5M14 3v4.5'], a: PANSMILE }),
  I('query', 'case', 'Query to dentist', ['question', 'clarification', 'lab query', 'needs info'], { k: [PAN, RIM, 'M10 4.2a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2'], a: PANSMILE, o: [12, 8.7] }),
  I('rush-case', 'case', 'Rush case', ['urgent', 'express', 'priority', 'same day'], { k: [PAN, RIM, 'M13 2 9.5 6.5H12l-1 3 3.5-4.5H12z'], a: PANSMILE }),
  I('case-closed', 'case', 'Case closed', ['complete', 'finished', 'archived'], { k: [PAN, 'M3 8.5h18M8 8.5V7a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v1.5'], a: PANSMILE }),
  I('accept-on-print', 'case', 'Accept on print', ['print to accept', 'print ticket', 'auto accept'], { k: ['M6 9V3.5h12V9', 'M6 17H4.5A1.5 1.5 0 0 1 3 15.5v-5A1.5 1.5 0 0 1 4.5 9h15a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H18', 'M7 14h10v7.5H7z'], a: 'M9.5 17Q12 18.8 14.5 17', o: [17.5, 11.8] }),
  I('try-in', 'case', 'Try-in', ['fit check', 'trial fit', 'seat'], { k: ['M6 11V7c0-2.4 1.6-4 3.6-4 1 0 1.6.5 2.4.5s1.4-.5 2.4-.5C16.4 3 18 4.6 18 7v4', 'M8.5 17l1 4h5l1-4', 'M9 15h1M11.5 15h1M14 15h1'], a: 'M6 11Q12 15 18 11' }),
  I('qc-passed', 'case', 'QC passed', ['quality check', 'inspected', 'QA'], { k: [C(10, 10, 6.5), 'M15 15l5.5 5.5', 'M17 4.5l1.5 1.5 3-3'], a: 'M7 10.5Q10 13 13 10.5' }),
  I('qc-failed', 'case', 'QC failed', ['failed inspection', 'reject', 'non conformance'], { k: [C(10, 10, 6.5), 'M15 15l5.5 5.5', 'M17.5 3l3.5 3.5M21 3l-3.5 3.5'], a: 'M7 12Q10 9.5 13 12' }),
  I('remake', 'case', 'Remake', ['redo', 'remake request', 'warranty'], { k: ['M20 12a8 8 0 1 1-2.3-5.6', 'M20 3.5V7h-3.5', SMALLCROWN], a: SMALLMARGIN }),
  I('rescan', 'case', 'Rescan', ['new scan', 'rescan request', 'retake'], { k: [...WAND, 'M21 5.5V9h-3.5'], a: 'M14 3.5A6.5 6.5 0 0 1 20.8 9' }),
  I('adjustment', 'case', 'Adjustment', ['adjust', 'ease', 'chairside tweak'], { k: [SMALLCROWN, 'M4 20h4M12 20h8M8 18v4'], a: SMALLMARGIN }),
  I('due-date', 'case', 'Due date', ['return date', 'delivery date', 'date in'], { k: [...CAL], a: 'M8.5 14.5Q12 17 15.5 14.5' }),
  I('turnaround', 'case', 'Turnaround', ['TAT', 'lead time', 'working days'], { k: [C(12, 12, 9), 'M12 7v5'], a: 'M12 12Q15 12.5 16.5 15', o: [12, 12] }),
  I('case-timeline', 'case', 'Case timeline', ['history', 'audit trail', 'stages'], { k: ['M3 17h18', C(6, 17, 1.5), C(12, 17, 1.5), C(18, 17, 1.5)], a: 'M6 13.5Q9 7.5 12 13.5' }),
  I('related-cases', 'case', 'Related cases', ['linked cases', 'same patient', 'case group'], { k: [R(3, 7, 11, 11, 2.5), R(10, 3, 11, 11, 2.5)], a: 'M6.5 20.5Q12 23 17.5 20.5' }),

  // ── Digital workflow ───────────────────────────────────
  I('intraoral-scanner', 'digital', 'Intraoral scanner', ['IOS', 'scanner', 'iTero', '3Shape TRIOS', 'Medit'], { k: [...WAND], a: 'M16.5 2.5Q21.5 2.5 21.5 7.5' }),
  I('scan-received', 'digital', 'Scan received', ['digital impression', 'scan in', 'STL received'], { k: ['M3 13l2.5-6.5h13L21 13v5.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 13h5M16 13h5', 'M12 2.5v6M9.5 6.5 12 9l2.5-2.5'], a: 'M8 13Q12 17.5 16 13' }),
  I('scanner-reconnect', 'digital', 'Scanner reconnect', ['scanner expired', 'connection', 'integration'], { k: ['M9 3v4M15 3v4M7 7h10v3a5 5 0 0 1-10 0z', 'M12 15v2', 'M5.5 15l-1 2.6M5.5 15l2.7.3'], a: 'M18.5 15a7 7 0 0 1-13 0' }),
  I('stl-file', 'digital', 'STL file', ['3D file', 'PLY', 'OBJ', 'mesh'], { k: [DOC, FOLD, 'M8 16.5l4-7 4 7zM10 13h4M12 16.5V13'], a: 'M7.5 19.3Q12 20.8 16.5 19.3' }),
  I('3d-model', 'digital', '3D model', ['model', 'die', 'printed model', 'cast'], { k: ['M12 2.5l8 4.5v9l-8 4.5-8-4.5v-9z', 'M4 7l8 4.5L20 7M12 11.5v9'], a: 'M8.2 6.5Q12 9.5 15.8 6.5' }),
  I('cad-design', 'digital', 'CAD design', ['design', 'exocad', 'digital design', 'modelling'], { k: [CROWN, PREP, 'M5 6.5h2v2H5zM17 6.5h2v2h-2z', 'M6 6.5V4h3M18 6.5V4h-3'], a: MARGIN }),
  I('design-review', 'digital', 'Design review', ['design check', 'preview', 'proposal'], { k: [...MONITOR, SMALLCROWN.replace('13.5', '12').replace('v2.2', 'v2.2')], a: 'M8.5 12Q12 14.4 15.5 12' }),
  I('design-approved', 'digital', 'Design approved', ['approved', 'sign off', 'go ahead'], { k: [CROWN, PREP, C(19, 5, 3), 'M17.6 5l1 1 1.8-2'], a: MARGIN }),
  I('3d-print', 'digital', '3D print', ['printer', 'additive', 'resin print', 'SLA'], { k: ['M4 21V4h16v17M3 21h18', 'M4 7h16', 'M10.5 7v2.5L12 11l1.5-1.5V7'], a: 'M7 20Q12 13 17 20' }),
  I('milling', 'digital', 'Milling', ['mill', 'CAM', 'subtractive', 'puck'], { k: [C(10, 14, 7), 'M18 2v8M16.5 10h3L18 13z'], a: 'M7 14.5Q10 17 13 14.5' }),
  I('sintering', 'digital', 'Sintering', ['furnace', 'oven', 'firing'], { k: [R(4, 6, 16, 15, 2.5), 'M7.5 10h9v7.5h-9z', 'M9 2.5c-.7.8.7 1.7 0 2.5M12 2.5c-.7.8.7 1.7 0 2.5M15 2.5c-.7.8.7 1.7 0 2.5'], a: 'M9 15.5Q12 17 15 15.5' }),
  I('articulator', 'digital', 'Articulator', ['mounted models', 'virtual articulator', 'hinge'], { k: ['M4 7h13l2.5 2.5V19', 'M3 19h18', 'M7 10.5h8M7 16h8'], a: 'M6 13Q11 15 16 13' }),
  I('clinical-photo', 'digital', 'Clinical photo', ['intraoral photo', 'smile photo', 'image'], { k: ['M4 8h3l1.5-2h7L17 8h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8z', C(12, 14, 3.5)], a: 'M10.2 14.5Q12 15.8 13.8 14.5', o: [18, 11] }),
  I('x-ray', 'digital', 'X-ray', ['radiograph', 'bitewing', 'OPG', 'periapical'], { k: [R(3, 4, 18, 16, 2.5), 'M7 11V8.5c0-1 .8-1.8 1.8-1.8h1.4c1 0 1.8.8 1.8 1.8V11M13 11V8.5c0-1 .8-1.8 1.8-1.8h1.4c1 0 1.8.8 1.8 1.8V11', 'M7 14v2c0 1 .8 1.8 1.8 1.8h1.4c1 0 1.8-.8 1.8-1.8v-2M13 14v2c0 1 .8 1.8 1.8 1.8h1.4c1 0 1.8-.8 1.8-1.8v-2'], a: 'M5 12Q12 14.5 19 12' }),
  I('cbct', 'digital', 'CBCT', ['cone beam', '3D x-ray', 'DICOM', 'volume'], { k: [C(12, 12, 8.5), 'M3.5 12h17', 'M12 3.5c-3 2.5-3 14.5 0 17'], a: 'M12 3.5c3 2.5 3 14.5 0 17' }),
  I('cloud-sync', 'digital', 'Cloud sync', ['upload', 'cloud', 'auto sync'], { k: ['M7 18h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 18z'], a: 'M9.5 13Q12 15 14.5 13' }),
  I('smile-design', 'digital', 'Smile design', ['DSD', 'digital smile design', 'mock up', 'wax up'], { k: [R(3, 4, 18, 16, 2.5), 'M3 9.5h18M9 4v5.5M15 4v5.5'], a: 'M5.5 12Q12 19 18.5 12' }),

  // ── Lab operations ─────────────────────────────────────
  I('lab', 'lab', 'Dental lab', ['laboratory', 'lab', 'DTL'], { k: ['M3 21V10.5l5-3v3l5-3v3l5-3V21', 'M18 7.5V3h2.5v18', 'M2 21h20'], a: 'M9.5 21v-3a2.5 2.5 0 0 1 5 0v3' }),
  I('technician', 'lab', 'Technician', ['dental tech', 'CDT', 'ceramist'], { k: [HEAD, 'M8.5 7.5h7', C(10.3, 7.5, 1), C(13.7, 7.5, 1)], a: SHOULDERS }),
  I('workbench', 'lab', 'Department / bench', ['department', 'ceramics', 'C&B', 'bench'], { k: ['M3 13h18M5 13v8M19 13v8', 'M6 13V8.5l4-4', 'M10 4.5l3.5 1.5-1.5 3.5z'], a: 'M11.5 11.5Q14 13 16.5 11.5' }),
  I('work-ticket', 'lab', 'Work ticket', ['job ticket', 'traveller', 'docket'], { k: ['M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5z', 'M8 9h5M8 12h3'], a: 'M8 14.5Q11 16.5 14 14.5' }),
  I('barcode', 'lab', 'Barcode', ['scan label', 'case barcode', 'tracking'], { k: ['M4 5v13M7 5v13M10 5v9M14 5v9M17 5v13M20 5v13'], a: 'M9.5 17.5Q12 19.5 14.5 17.5' }),
  I('bulk-actions', 'lab', 'Bulk actions', ['batch update', 'multi select', 'select all'], { k: [R(8, 3, 13, 13, 2.5), 'M11 9.5l2 2 4-4'], a: 'M5 7v10.5A2.5 2.5 0 0 0 7.5 20H17' }),
  I('batch', 'lab', 'Batch', ['stack', 'pans', 'workload'], { k: ['M4 8h16l-1 3H5zM4 13h16l-1 3H5zM4 18h16l-1 3H5z'], a: 'M8 4Q12 6.5 16 4' }),
  I('materials', 'lab', 'Materials stock', ['inventory', 'stock', 'zirconia puck', 'consumables'], { k: [R(3.5, 8, 7, 13, 2), 'M4 4.5h6v3.5H4z', C(16.5, 15.5, 4.5), C(16.5, 15.5, 1.2)], a: 'M5 15Q7 16.5 9 15' }),
  I('dispatch-label', 'lab', 'Dispatch label', ['shipping label', 'tag', 'despatch'], { k: ['M3 4.5A1.5 1.5 0 0 1 4.5 3h7.4a1.5 1.5 0 0 1 1 .4l7.7 7.7a1.5 1.5 0 0 1 0 2.1l-7.4 7.4a1.5 1.5 0 0 1-2.1 0L3.4 12.9a1.5 1.5 0 0 1-.4-1z', C(7.5, 7.5, 1.3)], a: 'M9 12.5Q11 15.5 14.5 14' }),
  I('courier', 'lab', 'Courier pickup', ['collection', 'driver', 'van', 'pick up'], { k: ['M2.5 6.5h11v10h-11zM13.5 10h4l3 3.5v3h-7', C(6.5, 17.5, 1.8), C(17, 17.5, 1.8)], a: 'M5 10Q7.5 12 10 10' }),
  I('delivery-route', 'lab', 'Delivery route', ['route', 'drop off', 'run'], { k: ['M18 9c0 3-3 5.5-3 5.5S12 12 12 9a3 3 0 0 1 6 0z', C(5, 19, 2)], a: 'M7 19Q13.5 21 15 15' }),
  I('shipping-box', 'lab', 'Shipping box', ['parcel', 'package', 'outbound'], { k: ['M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z', 'M3.5 7.5 12 12l8.5-4.5M12 12v9'], a: 'M5.5 12.5Q8 15 10.5 15.5' }),
  I('returned-case', 'lab', 'Returned case', ['return', 'sent back', 'inbound'], { k: [PAN, RIM, 'M15 5.5H9.5M11.5 3.5l-2 2 2 2'], a: PANSMILE }),
  I('capacity', 'lab', 'Capacity', ['load', 'utilisation', 'slots'], { k: [R(3, 7, 16, 10, 2.5), 'M21 10.5v3'], f: R(5, 9, 8, 6, 1.5), a: 'M6 12Q9 14 12 12' }),
  I('case-scoring', 'lab', 'Case scoring', ['score', 'quality score', 'rating'], { k: ['M12 17l3.5-4.5', 'M12 9v1.5M6.3 11.3l1 1M17.7 11.3l-1 1'], a: 'M4 17a8 8 0 1 1 16 0', o: [12, 17] }),
  I('case-pan', 'lab', 'Case pan', ['pan', 'tray', 'tote'], { k: [PAN, RIM], a: PANSMILE }),

  // ── Clinics, groups & people ───────────────────────────
  I('clinic', 'people', 'Clinic', ['practice', 'surgery', 'dental office'], { k: ['M3 21V9l9-5.5L21 9v12', 'M2 21h20', 'M10 21v-4h4v4'], a: 'M8.5 12Q12 14.4 15.5 12' }),
  I('dentist', 'people', 'Dentist', ['clinician', 'doctor', 'GDP', 'prescriber'], { k: [HEAD, 'M8.6 8.5h6.8', 'M12 15.5v3M10.5 17h3'], a: SHOULDERS }),
  I('dental-nurse', 'people', 'Dental nurse', ['DCN', 'assistant', 'chairside'], { k: [C(12, 8, 3.5), 'M8.6 6.2h6.8l-.8-2.7H9.4z'], a: SHOULDERS }),
  I('reception', 'people', 'Reception', ['front desk', 'receptionist', 'front of house'], { k: [C(12, 6, 3), R(3, 15, 18, 6, 1.5)], a: 'M6.5 15a5.5 5.5 0 0 1 11 0' }),
  I('practice-manager', 'people', 'Practice manager', ['PM', 'office manager', 'admin'], { k: [HEAD, 'M12 13.5l-1 3 1 3 1-3z'], a: SHOULDERS }),
  I('patient', 'people', 'Patient', ['patient record', 'person', 'smile'], { k: [C(12, 12, 9), 'M9 9.5v.5M15 9.5v.5'], a: 'M8 14Q12 17.5 16 14' }),
  I('dental-chair', 'people', 'Dental chair', ['surgery', 'operatory', 'chairside'], { k: ['M4 3.5v9a2 2 0 0 0 2 2h7.5l4 3.5', 'M9 14.5V20M5.5 20h7', 'M18 3v5'], a: 'M15.5 8Q18 10 20.5 8' }),
  I('appointment', 'people', 'Appointment', ['booking', 'patient appointment', 'fit date'], { k: [...CAL, 'M17 15.2V17l1.2 1'], a: C(17, 17, 4) }),
  I('dental-group', 'people', 'Dental group', ['DSO', 'group', 'corporate', 'multi practice'], { k: ['M3 13l3-2.5 3 2.5v5H3zM9 9l3-2.5L15 9v5H9zM15 13l3-2.5 3 2.5v5h-6z'], a: 'M3 20.5Q12 23.5 21 20.5' }),
  I('head-office', 'people', 'Head office', ['HQ', 'support centre', 'central ops'], { k: [R(7, 3, 10, 18, 2), 'M10 7h1M13 7h1M10 10.5h1M13 10.5h1M10 14h1M13 14h1', 'M11 21v-3h2v3'], a: 'M3.5 21.5Q12 18.5 20.5 21.5' }),
  I('multi-site', 'people', 'Multi-site', ['sites', 'locations', 'estate'], { k: ['M6 10.5S3.5 8.4 3.5 6.5a2.5 2.5 0 0 1 5 0c0 1.9-2.5 4-2.5 4zM18 10.5s-2.5-2.1-2.5-4a2.5 2.5 0 0 1 5 0c0 1.9-2.5 4-2.5 4zM12 21s-2.5-2.1-2.5-4a2.5 2.5 0 0 1 5 0c0 1.9-2.5 4-2.5 4z'], a: 'M6 12.5Q12 18 18 12.5' }),
  I('supplier', 'people', 'Supplier', ['vendor', 'preferred lab', 'store'], { k: ['M3 9l1.5-5h15L21 9', 'M4 9v12h16V9', 'M9 21v-6h6v6'], a: 'M3 9Q5.25 11.5 7.5 9Q9.75 11.5 12 9Q14.25 11.5 16.5 9Q18.75 11.5 21 9' }),
  I('invite-clinic', 'people', 'Invite clinic', ['invite', 'connect clinic', 'onboard'], { k: [R(3, 5, 18, 14, 2.5)], a: 'M3.5 6.5Q12 15 20.5 6.5' }),
  I('staff', 'people', 'Staff', ['team', 'users', 'members'], { k: [C(9, 8, 3), C(16.5, 9, 2.5), 'M15 14.5a5 5 0 0 1 6 4.5'], a: 'M3 20a6 6 0 0 1 12 0' }),
  I('escalation', 'people', 'Escalation', ['escalation matrix', 'raise', 'complaint'], { k: ['M3 20h5v-5h5v-5h5V5h3', 'M11 2l2 1.5-1.7 2'], a: 'M5 11Q6 4 13 3.5' }),

  // ── Money & admin ──────────────────────────────────────
  I('invoice', 'money', 'Invoice', ['bill', 'lab invoice', 'statement line'], { k: ['M5 3h14v18l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21z', 'M8.5 7.5h7M8.5 10.5h7'], a: 'M9 14Q12 16 15 14' }),
  I('invoice-review', 'money', 'Invoice review', ['approve invoice', 'reconcile', 'check bill'], { k: ['M15 9V3H4v18l2-1.3 2 1.3 2-1.3', 'M7 7h5M7 10h3', C(16.5, 16.5, 4), 'M19.5 19.5 22 22'], a: 'M14.8 16.8Q16.5 18.1 18.2 16.8' }),
  I('lab-fee', 'money', 'Lab fee', ['unit price', 'fee', 'cost per unit'], { k: [P(MOLAR, 0, 0, 0.72), C(17, 17, 4.5)], a: 'M15 17Q17 18.6 19 17' }),
  I('price-list', 'money', 'Price list', ['fee schedule', 'tariff', 'rate card'], { k: [R(4, 3, 16, 18, 2.5), 'M8 7.5h8M8 11h8M8 14.5h5'], a: 'M7.5 18Q12 20 16.5 18' }),
  I('discount', 'money', 'Discount', ['offer', 'promo', 'seasonal offer', '%'], { k: [C(8, 8, 2), C(16, 16, 2), 'M18 6 6 18'], a: 'M3.5 14A9 9 0 0 1 14 3.5' }),
  I('vat-hub', 'money', 'VAT hub', ['VAT', 'tax', 'zero rated', 'exempt'], { k: [R(4, 3, 16, 18, 2.5), 'M9 14l6-6', C(9.5, 8.5, 1), C(14.5, 13.5, 1)], a: 'M8 17.5Q12 19.5 16 17.5' }),
  I('gl-code', 'money', 'GL code', ['general ledger', 'nominal code', 'chart of accounts', 'mapping'], { k: ['M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3', 'M10 7 8.5 9l1.5 2M14 7l1.5 2-1.5 2'], a: 'M9 13.5Q12 15.3 15 13.5' }),
  I('statement', 'money', 'Statement', ['monthly statement', 'account', 'ledger'], { k: [R(5, 3, 14, 18, 2.5), 'M8.5 7h7M8.5 10h7M8.5 13h7'], a: 'M8.5 17Q12 18.8 15.5 17' }),
  I('credit-note', 'money', 'Credit note', ['credit', 'refund', 'adjustment'], { k: [DOC, FOLD, 'M9 11h6', 'M8 15.5l.3 2M8 15.5l2 .4'], a: 'M8 15.5Q12 18.5 16 15.5' }),
  I('payment', 'money', 'Payment', ['card', 'pay', 'direct debit'], { k: [R(2.5, 5, 19, 14, 2.5), 'M2.5 9.5h19', 'M6 13.5h3'], a: 'M13 13.5Q15.5 15.5 18 13.5' }),
  I('spend-analytics', 'money', 'Spend analytics', ['spend', 'analytics', 'reporting', 'insights'], { k: ['M3 3v18h18', 'M7 17v-4M11 17v-6M15 17v-5M19 17v-8'], a: 'M6.5 10Q12 9 13 6Q15 3 19.5 3' }),
  I('budget', 'money', 'Budget', ['wallet', 'spend limit', 'allowance'], { k: ['M4 7.5V17a2.5 2.5 0 0 0 2.5 2.5H20V8H6.5A2.5 2.5 0 0 1 4 5.5 2.5 2.5 0 0 1 6.5 3H18v5', R(15, 11, 6, 4, 1.5)], a: 'M7 14.5Q9.5 16.3 12 14.5' }),
  I('purchase-order', 'money', 'Purchase order', ['PO', 'order', 'procurement'], { k: [DOC, FOLD, 'M8 11.5h8l-1 5H9z', 'M10 11.5l2-3 2 3'], a: 'M7.5 19Q12 20.5 16.5 19' }),
  I('export-csv', 'money', 'Export CSV', ['export', 'download data', 'spreadsheet'], { k: ['M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9', 'M7.5 10h9M7.5 13.5h9M11.5 10v7.5', 'M16.5 3H21v4.5M21 3l-5 5'], a: 'M7.5 17.5Q12 19.5 16.5 17.5' }),

  // ── Comms & AI ─────────────────────────────────────────
  I('message', 'comms', 'Message', ['chat', 'note', 'comment'], { k: ['M4 5h16a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 18H9l-4.5 3.5V18H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 5z'], a: 'M8.5 10.5Q12 13.5 15.5 10.5' }),
  I('dentist-chat', 'comms', 'Dentist chat', ['lab to dentist', 'conversation', 'thread'], { k: ['M3.5 3h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H8l-3.5 3v-3h-1a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M18.5 9h1a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-1v3L15 18H9.5a1 1 0 0 1-1-1v-2'], a: 'M6 7Q9 9.5 12 7' }),
  I('notification', 'comms', 'Notification', ['alert', 'bell', 'update'], { k: ['M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z'], a: 'M10 20.5Q12 22.3 14 20.5', o: [18.5, 4.5] }),
  I('email-connect', 'comms', 'Email connect', ['connect inbox', 'forwarded email', 'mailbox'], { k: [R(2.5, 5, 15, 12, 2), 'M17.5 18.5h4M19.5 16.5v4'], a: 'M3 6.5Q10 13 17 6.5' }),
  I('instant-message', 'comms', 'Instant message', ['chat app', 'text', 'messaging'], { k: ['M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z'], a: 'M8.5 11.5Q12 14.5 15.5 11.5' }),
  I('dictation', 'comms', 'Dictation', ['voice note', 'speech to text', 'mic'], { k: [R(9, 3, 6, 11, 3), 'M12 18v3M9 21h6'], a: 'M5.5 11a6.5 6.5 0 0 0 13 0' }),
  I('ai-sparkle', 'comms', 'Smile Genius AI', ['AI', 'magic', 'assist', 'auto fill'], { k: ['M11 3c.5 4 2 5.5 6 6-4 .5-5.5 2-6 6-.5-4-2-5.5-6-6 4-.5 5.5-2 6-6z', 'M18.5 14.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z'], a: 'M4 19Q7.5 21.5 11 19' }),
  I('ai-review', 'comms', 'AI review', ['AI check', 'smart review', 'flagged'], { k: [DOC, FOLD, SPARK(12, 12, 0.75)], a: 'M8.5 18Q12 19.6 15.5 18' }),
  I('smart-suggestion', 'comms', 'Smart suggestion', ['tip', 'recommendation', 'idea'], { k: ['M9 18h6M10 21h4', 'M8.5 14.5A6 6 0 1 1 15.5 14.5c-.6.6-1 1.3-1 2V17h-5v-.5c0-.7-.4-1.4-1-2z'], a: 'M9.8 10Q12 12 14.2 10' }),
  I('sg-go', 'comms', 'Smile Genius Go', ['Go', 'mobile app', 'phone', 'on the go'], { k: [R(6, 2.5, 12, 19, 3), 'M10.5 18.5h3'], a: 'M9 9.5Q12 12.3 15 9.5', o: [16, 8] }),

  // ── Status & system ────────────────────────────────────
  I('on-track', 'status', 'On track', ['healthy', 'on time', 'good'], { k: [C(12, 12, 9)], a: 'M8 13Q12 16.5 16 13', note: 'Smile = good' }),
  I('at-risk', 'status', 'At risk', ['warning', 'slipping', 'amber'], { k: ['M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'], a: 'M9 16Q12 16.8 15 16', o: [12, 11.5], note: 'Flat arc = at risk' }),
  I('late', 'status', 'Late', ['overdue', 'missed date', 'red'], { k: [C(12, 12, 9), 'M12 6.5V10'], a: 'M8.5 16.5Q12 13.5 15.5 16.5', note: 'Frown = late' }),
  I('blocked', 'status', 'Blocked', ['stopped', 'cannot proceed', 'rejected'], { k: [C(12, 12, 9), 'M5.6 5.6l12.8 12.8'], a: 'M8.5 17Q12 14.5 15.5 17' }),
  I('synced', 'status', 'Synced', ['refresh', 'up to date', 'sync'], { k: ['M4 12a8 8 0 0 1 14-5.3', 'M18 3v3.7h-3.7M6 21v-3.7h3.7'], a: 'M20 12a8 8 0 0 1-14 5.3' }),
  I('offline', 'status', 'Offline', ['no connection', 'offline lab', 'disconnected'], { k: ['M5 12.5a10 10 0 0 1 4-2.2M15.5 10.5a10 10 0 0 1 3.5 2', 'M3 3l18 18'], a: 'M8.5 16a5 5 0 0 1 7 0', o: [12, 19.5] }),
  I('downtime', 'status', 'Downtime', ['maintenance', 'outage', 'service window'], { k: [R(3, 4, 18, 7, 2), R(3, 13, 18, 7, 2), 'M7 7.5h.01M7 16.5h.01'], a: 'M11 17.5Q14 15.5 17 17.5' }),
  I('hotfix', 'status', 'Hotfix', ['patch', 'fix', 'bug fix'], { k: [rot(R(2.5, 8, 19, 8, 4), -45), rot('M12 9v.01M12 15v.01M9 12h.01M15 12h.01', -45)], a: rot('M10 13.2Q12 14.6 14 13.2', -45) }),
  I('secure', 'status', 'Secure & private', ['GDPR', 'privacy', 'encrypted', 'patient data'], { k: ['M12 2.5 4.5 5.5v6c0 4.5 3.2 8.4 7.5 10 4.3-1.6 7.5-5.5 7.5-10v-6z'], a: 'M8.5 11.5Q12 14.5 15.5 11.5' }),
  I('settings', 'status', 'Configuration', ['settings', 'preferences', 'setup'], { k: ['M4 7h9M17 7h3M4 17h3M11 17h9', C(15, 7, 2), C(9, 17, 2)], a: 'M5 12Q12 14.5 19 12' }),
];
