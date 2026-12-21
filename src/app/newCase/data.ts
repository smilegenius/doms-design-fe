// ─── New Case Flow · demo data ───────────────────────────────────────────────
// Elmfield Dental Practice, its three approved labs with their price lists,
// the signed-in users and the demo patients. Every name, price and number is a
// placeholder (see the requirements, §15 and §19).

export type ProductId =
  | 'crown' | 'bridge' | 'implant' | 'veneer' | 'inlay' | 'nightguard' | 'denture'
  | 'partial' | 'reline' | 'retainer' | 'aligner' | 'whitening' | 'other';
export type Funding = 'private' | 'nhs';
export type Arch = 'upper' | 'lower' | 'both';
export type UserId = 'khan' | 'ellery' | 'jess' | 'patel' | 'bennett' | 'labtech';
export type LabId = 'northfield' | 'harbour' | 'pennine';
export type Scanner = 'Medit' | 'iTero' | '3Shape' | 'DS Core';

/** [private price, NHS price, turnaround in working days]; null = not offered. */
export type PriceEntry = [number | null, number | null, number];

export interface Lab {
  id: LabId;
  name: string;
  initials: string;
  city: string;
  /** Street address shown in the lab picker (demo). */
  address: string;
  mhra: string;
  cutoffMin: number;
  nhs: boolean;
  /** Tile colours — same avatar idiom as the existing lab grid. */
  avatar: string;
  fastTrack?: { products: ProductId[]; materials: string[]; daysFaster: number; perUnit: number };
  /** key `${product}:${option}` */
  prices: Record<string, PriceEntry>;
}

export const LABS: Lab[] = [
  {
    id: 'northfield',
    name: 'Northfield Dental Lab',
    initials: 'ND',
    city: 'Sheffield',
    address: '14 Kelham Island Works, Alma Street, Sheffield S3 8RY',
    mhra: 'DEMO-1001',
    cutoffMin: 15 * 60,
    nhs: true,
    avatar: 'bg-[#E3F2FD] text-[#1565C0]',
    fastTrack: { products: ['crown'], materials: ['mono', 'emax'], daysFaster: 2, perUnit: 20 },
    prices: {
      'crown:mono': [95, 68, 7], 'crown:emax': [120, null, 8], 'crown:layered': [135, null, 10],
      'crown:pbc': [85, 62, 9], 'crown:metal': [70, 55, 7],
      'bridge:mono': [95, 68, 7], 'bridge:emax': [120, null, 8], 'bridge:layered': [135, null, 10],
      'bridge:pbc': [85, 62, 9], 'bridge:metal': [70, 55, 7],
      'bridge:rbb-metal': [150, 110, 9], 'bridge:rbb-zirc': [180, null, 9],
      'veneer:emax': [125, null, 8], 'veneer:composite': [70, null, 6],
      'inlay:emax': [110, null, 7], 'inlay:composite': [75, 60, 6],
      'nightguard:hard': [55, 55, 5], 'nightguard:soft': [40, 40, 5], 'nightguard:dual': [65, null, 5],
      'retainer:essix': [40, 40, 4], 'retainer:hawley': [60, 60, 5],
      // Clear aligners are private work, and the set is planned before it's made: a longer lead than a retainer.
      'aligner:clear': [450, null, 10],
      'whitening:trays': [25, null, 4],
      'other:tbc': [null, null, 10],
    },
  },
  {
    id: 'harbour',
    name: 'Harbour Ceramics Studio',
    initials: 'HC',
    city: 'Bristol',
    address: 'Unit 6, Wapping Wharf, Gaol Ferry Steps, Bristol BS1 6WP',
    mhra: 'DEMO-1002',
    cutoffMin: 14 * 60,
    nhs: false,
    avatar: 'bg-[#F3E5F5] text-[#6A1B9A]',
    prices: {
      'crown:mono': [99, null, 6], 'crown:emax': [118, null, 7], 'crown:layered': [140, null, 9],
      'bridge:mono': [99, null, 6], 'bridge:emax': [118, null, 7], 'bridge:layered': [135, null, 9],
      'veneer:emax': [120, null, 7], 'veneer:feldspathic': [165, null, 9],
      'implant:mono': [240, null, 12], 'implant:layered': [285, null, 12], 'implant:cement': [310, null, 14],
      'aligner:clear': [480, null, 12],
    },
  },
  {
    id: 'pennine',
    name: 'Pennine Denture Lab',
    initials: 'PD',
    city: 'Huddersfield',
    address: '3 Lockside Mills, Firth Street, Huddersfield HD1 3BL',
    mhra: 'DEMO-1003',
    cutoffMin: 12 * 60,
    nhs: true,
    avatar: 'bg-[#FFF3E0] text-[#E65100]',
    prices: {
      'nightguard:hard': [50, 50, 5], 'nightguard:soft': [38, 38, 5], 'nightguard:dual': [60, null, 5],
      'retainer:essix': [38, 38, 4],
      'whitening:trays': [24, null, 4],
      'denture:tray': [18, 15, 5], 'denture:blocks': [22, 18, 5], 'denture:tryin': [35, 28, 5], 'denture:retry': [35, 28, 5],
      'denture:finish': [135, 95, 5], 'denture:stf': [160, 115, 7], 'denture:immediate': [150, 110, 7],
      'partial:acrylic': [120, 85, 5], 'partial:chrome': [260, 190, 5], 'partial:flexible': [180, null, 5],
      'reline:repair': [35, 28, 1], 'reline:addtooth': [40, 32, 1], 'reline:addclasp': [45, 35, 1],
      'reline:hard': [60, 48, 1], 'reline:soft': [75, null, 2],
    },
  },
];
export const labById = (id: string) => LABS.find(l => l.id === id) ?? LABS[0];

export const CLINIC = {
  name: 'Elmfield Dental Practice',
  city: 'Leeds',
  /** Where the lab sends the work back (the order form's Ship to). */
  address: '22 Elmfield Road, Headingley, Leeds LS6 2AB',
  disinfectant: 'ImpressSafe',
  usualLab: 'northfield' as LabId,
  defaultFunding: 'private' as Funding,
  nhsContract: true,
  courierDays: 1,
  practiceManager: 'Karen Moss',
};

export interface User {
  id: UserId;
  name: string;
  /** "Dr Khan" */
  short: string;
  first: string;
  /** 'lab': lab staff creating a case for a practice (2-Dec, the lab side of the flow). */
  role: 'dentist' | 'nurse' | 'lab';
  gdc?: string;
  /** The dentist lets staff send in their name. */
  delegation?: boolean;
  /** How teeth read for this user (FDI, Universal or Palmer); stored teeth are always FDI. */
  notation: 'fdi' | 'universal' | 'palmer';
  /** The practice a dentist or nurse works at (left out: Elmfield, the clinic side's own practice). */
  practice?: string;
}
export const USERS: User[] = [
  { id: 'khan', name: 'Dr Sarah Khan', short: 'Dr Khan', first: 'Sarah', role: 'dentist', gdc: '999101', delegation: true, notation: 'fdi' },
  { id: 'ellery', name: 'Dr Tom Ellery', short: 'Dr Ellery', first: 'Tom', role: 'dentist', gdc: '999102', delegation: false, notation: 'palmer' },
  { id: 'jess', name: 'Jess Ward', short: 'Jess Ward', first: 'Jess', role: 'nurse', notation: 'fdi' },
  // 2-Dec · the lab side: dentists at the lab's other practices, and the lab's own user (Northfield).
  { id: 'patel', name: 'Dr Amir Patel', short: 'Dr Patel', first: 'Amir', role: 'dentist', gdc: '999201', notation: 'fdi', practice: 'riverside' },
  { id: 'bennett', name: 'Dr Laura Bennett', short: 'Dr Bennett', first: 'Laura', role: 'dentist', gdc: '999301', notation: 'fdi', practice: 'oakwood' },
  { id: 'labtech', name: 'Mia Clarke', short: 'Mia Clarke', first: 'Mia', role: 'lab', notation: 'fdi' },
];

// ─── The lab side (2-Dec) ────────────────────────────────────────────────────
// The lab creates a case for one of the practices it works with (the product's lab Create Case: Practice first,
// then that practice's patient and dentist). The lab is Northfield, so a lab case is never sent to another lab.
export const LAB_HOME: LabId = 'northfield';
export interface Practice { id: string; name: string; city: string; address: string; email: string; code?: string }
export const PRACTICES: Practice[] = [
  { id: 'elmfield', name: CLINIC.name, city: CLINIC.city, address: CLINIC.address, email: 'hello@elmfielddental.example', code: 'ELM-01' },
  { id: 'riverside', name: 'Riverside Dental Care', city: 'Manchester', address: '8 Quay Street, Manchester M3 3JE', email: 'team@riversidedental.example', code: 'RIV-02' },
  { id: 'oakwood', name: 'Oakwood Smiles', city: 'Sheffield', address: '41 Oakwood Road, Sheffield S10 2QD', email: 'reception@oakwoodsmiles.example', code: 'OAK-03' },
];
const PRACTICE_KEY = 'newCaseFlow.addedPractices';
try {
  (JSON.parse(localStorage.getItem(PRACTICE_KEY) ?? '[]') as Practice[]).forEach(p => { if (!PRACTICES.some(x => x.id === p.id)) PRACTICES.push(p); });
} catch { /* blocked or corrupt: none added */ }
export const practiceById = (id?: string) => PRACTICES.find(p => p.id === (id ?? 'elmfield')) ?? PRACTICES[0];
export const getPractice = practiceById;
/** A practice added from the lab's Practice step (the product's Add New Practice). Returns its id. */
export function addPractice(p: Omit<Practice, 'id'>): string {
  const id = `added-${Date.now().toString(36)}`;
  const practice = { ...p, id };
  PRACTICES.push(practice);
  try {
    const kept = JSON.parse(localStorage.getItem(PRACTICE_KEY) ?? '[]') as Practice[];
    localStorage.setItem(PRACTICE_KEY, JSON.stringify([...kept, practice]));
  } catch { /* this visit only */ }
  return id;
}
/** A practice's dentists (the clinic side's are Elmfield's). */
export const dentistsAt = (practice?: string) => USERS.filter(u => u.role === 'dentist' && (u.practice ?? 'elmfield') === (practice ?? 'elmfield'));
// The tooth numbering each user picked in the demo (kept in the store), applied wherever a user is looked up.
// One object per user and numbering, so a lookup only gives a new object when the numbering changes.
let notationFor: (id: UserId) => User['notation'] | undefined = () => undefined;
export function setNotationLookup(fn: (id: UserId) => User['notation'] | undefined) { notationFor = fn; }
const withNotation = new Map<string, User>();
export function userById(id?: string): User | undefined {
  const u = USERS.find(x => x.id === id);
  const n = u && notationFor(u.id);
  if (!u || !n || n === u.notation) return u;
  const key = `${u.id}:${n}`;
  if (!withNotation.has(key)) withNotation.set(key, { ...u, notation: n });
  return withNotation.get(key);
}
export const DENTISTS = USERS.filter(u => u.role === 'dentist');

// 2-Dec: dentists added from the Doctor step ("no option to add dentist"). Kept in this browser and registered
// with the built-in ones at load, so a draft that names one still finds them.
const ADDED_KEY = 'newCaseFlow.addedDentists';
function registerDentist(u: User) {
  if (USERS.some(x => x.id === u.id)) return;
  USERS.push(u);
  DENTISTS.push(u);
}
try {
  (JSON.parse(localStorage.getItem(ADDED_KEY) ?? '[]') as User[]).forEach(registerDentist);
} catch { /* blocked or corrupt: none added */ }

/** A dentist invited from the Doctor step (name, and the code the prescription carries). Returns their id. */
export function addDentist(name: string, gdc: string, practice?: string): UserId {
  const clean = name.trim().replace(/\s+/g, ' ');
  const bare = clean.replace(/^dr\.?\s+/i, '');
  const first = bare.split(' ')[0] ?? bare;
  const last = bare.split(' ').slice(1).pop() ?? '';
  const id = `added-${gdc.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}` as UserId;
  const u: User = {
    id, name: /^dr\.?\s/i.test(clean) ? clean.replace(/^dr\.?/i, 'Dr') : `Dr ${clean}`, short: `Dr ${last || first}`, first,
    role: 'dentist', gdc: gdc.trim(), delegation: false, notation: 'fdi', practice: practice && practice !== 'elmfield' ? practice : undefined,
  };
  registerDentist(u);
  try {
    const kept = (JSON.parse(localStorage.getItem(ADDED_KEY) ?? '[]') as User[]).filter(x => x.id !== id);
    localStorage.setItem(ADDED_KEY, JSON.stringify([...kept, u]));
  } catch { /* this visit only */ }
  return id;
}

/** Scanner logins Smile Genius already knows. Learned links are added in the store. */
export const SCANNER_LOGINS: Record<string, UserId | undefined> = {
  'Medit:skhan': 'khan',
  'iTero:surgery2': undefined,
};

export interface PriorWork {
  caseId: string;
  product: ProductId;
  teeth?: string[];
  arch?: Arch;
  option?: string;
  shade?: string;
  lab: LabId;
  /** ISO date delivered (or sent, for open cases). */
  date: string;
  open?: boolean;
  /** A staged denture: each stage made on this case, when it was ordered and needed back (the order form's history). */
  stages?: { id: string; created: string; due: string }[];
  /** What the case asked for: as the New case flow takes it, one instruction for all the stages it ordered. */
  note?: string;
}
export interface ImplantRecord { tooth: string; system: string; platform: string; diameter: string; placed: string }
export interface Patient {
  id: string;
  first: string;
  last: string;
  /** dd/mm/yyyy */
  dob: string;
  sex: 'F' | 'M' | 'X';
  funding: Funding;
  practiceId?: string;
  /** 2-Dec · the practice the patient belongs to (left out: Elmfield). A lab case picks from the practice's own. */
  practice?: string;
  /** 2-Dec: the product's patient details (Create Lab Work's drawer): email and phone. */
  email?: string;
  phone?: string;
  missing?: string[];
  implants?: ImplantRecord[];
  lastShade?: string;
  history?: PriorWork[];
  /** A denture stage that's due next: the stages before it were done on `caseId` (see seedDenturePlan). */
  nextStage?: { product: 'denture'; arch: Arch; stage: string; lab: LabId; caseId: string; note: string };
  /** Arch-level work to repeat. */
  repeat?: { product: ProductId; arch: Arch; option: string; date: string; label: string };
  /** Shown in the launcher's Recent Patients. */
  lastLabel?: string;
}

export const PATIENTS: Patient[] = [
  {
    id: 'P-2025-031', first: 'Amelia', last: 'Clarke', dob: '12/03/1984', sex: 'F', funding: 'private',
    lastShade: 'A2',
    history: [{ caseId: 'CAS-2026-061', product: 'crown', teeth: ['26'], option: 'emax', shade: 'A2', lab: 'northfield', date: '2026-03-18' }],
    lastLabel: 'Crown 26 · UL6, Mar 2026',
  },
  {
    id: 'P-2025-044', first: 'Priya', last: 'Shah', dob: '03/02/1990', sex: 'F', funding: 'private',
    repeat: { product: 'nightguard', arch: 'upper', option: 'soft', date: '2025-06-12', label: 'Soft night guard · Upper · Jun 2025' },
    history: [{ caseId: 'CAS-2025-212', product: 'nightguard', arch: 'upper', option: 'soft', lab: 'northfield', date: '2025-06-12' }],
    lastLabel: 'Night guard · UPPER, Jun 2025',
  },
  {
    id: 'P-2025-018', first: 'William', last: 'Grant', dob: '07/06/1981', sex: 'M', funding: 'private',
    lastShade: 'A3',
    history: [{
      caseId: 'CAS-2026-098', product: 'crown', teeth: ['46'], option: 'mono', shade: 'A3', lab: 'northfield', date: '2026-10-03',
      note: 'Please match the shade of 45 and keep the occlusal contact light. The preparation margin is chamfered all round.',
    }],
    lastLabel: 'Crown 46 · LR6, Oct 2026',
  },
  {
    id: 'P-2025-027', first: 'Grace', last: "O'Neill", dob: '12/05/1986', sex: 'F', funding: 'private',
    implants: [{ tooth: '46', system: 'Straumann BLT', platform: 'RC', diameter: 'Ø4.1', placed: '2026-07-14' }],
    lastLabel: 'Implant placed 46 · LR6, Jul 2026',
  },
  {
    id: 'P-2025-009', first: 'Edward', last: 'Thomas', dob: '19/08/1955', sex: 'M', funding: 'nhs',
    // Special Tray and Bite Registration were made on CAS-2026-117: a new upper denture at Pennine continues it.
    nextStage: { product: 'denture', arch: 'upper', stage: 'tryin', lab: 'pennine', caseId: 'CAS-2026-117', note: 'bite registration back 12 Oct' },
    history: [{
      caseId: 'CAS-2026-117', product: 'denture', arch: 'upper', option: 'blocks', lab: 'pennine', date: '2026-10-12',
      // Both stages ordered together on this case, with one instruction for the two.
      stages: [
        { id: 'tray', created: '2026-09-28', due: '2026-10-05' },
        { id: 'blocks', created: '2026-09-28', due: '2026-10-12' },
      ],
      note: 'Please make a special tray for the upper arch from the primary impression, spaced 2 mm, with a handle, then an upper bite block on the master model to record the jaw relationship. Mark the centre line and smile line.',
    }],
    lastLabel: 'Full denture · UPPER bite registration, Oct 2026',
  },
  {
    id: 'P-2025-052', first: 'Hannah', last: 'Lowe', dob: '30/01/2010', sex: 'F', funding: 'private',
    lastLabel: 'No lab work yet',
  },
  {
    id: 'P-2025-060', first: 'Ben', last: 'Ortiz', dob: '14/11/1996', sex: 'M', funding: 'nhs',
    missing: ['36'],
    history: [{ caseId: 'CAS-2026-131', product: 'nightguard', arch: 'upper', option: 'hard', lab: 'northfield', date: '2026-10-20', open: true }],
    lastLabel: 'Night guard · UPPER, Oct 2026',
  },
  {
    // A7 · Medit's form arrives with "36 · Crown · Zirconia".
    id: 'P-2025-071', first: 'Daniel', last: 'Hughes', dob: '21/09/1977', sex: 'M', funding: 'private',
    lastLabel: 'No lab work yet',
  },
  {
    // The order form walkthrough's crown + full denture order (orderFormDemo, CAS-2026-128): a crown on 45 and a
    // new upper full denture with all five stages ordered at once, one instruction for them all.
    id: 'P-2025-083', first: 'Margaret', last: 'Hill', dob: '04/11/1951', sex: 'F', funding: 'nhs',
    lastLabel: 'Crown 45 + Full denture · UPPER, Oct 2026',
  },
  // 2-Dec · the lab side: patients at the lab's other practices (picked after their practice).
  { id: 'P-2025-101', first: 'Noah', last: 'Fletcher', dob: '15/04/1979', sex: 'M', funding: 'private', practice: 'riverside', lastLabel: 'No lab work yet' },
  { id: 'P-2025-102', first: 'Sofia', last: 'Marsh', dob: '22/09/1992', sex: 'F', funding: 'nhs', practice: 'riverside', lastLabel: 'No lab work yet' },
  { id: 'P-2025-111', first: 'Oliver', last: 'Reed', dob: '03/12/1968', sex: 'M', funding: 'private', practice: 'oakwood', lastLabel: 'No lab work yet' },
  { id: 'P-2025-112', first: 'Chloe', last: 'Dawson', dob: '28/02/1988', sex: 'F', funding: 'private', practice: 'oakwood', lastLabel: 'No lab work yet' },
];

export const IMPLANT_SYSTEMS: { name: string; platforms: string[]; scanBodies: string[] }[] = [
  { name: 'Straumann BLT', platforms: ['NC', 'RC'], scanBodies: ['Straumann CARES Mono Scanbody', 'Elos Accurate IO 2B', 'Dess scan body'] },
  { name: 'Nobel Biocare NobelActive', platforms: ['NP', 'RP'], scanBodies: ['Nobel Elos scan body', 'Elos Accurate IO 2B', 'Dess scan body'] },
  { name: 'Astra Tech EV', platforms: ['3.6', '4.2'], scanBodies: ['Atlantis FLO-S', 'Elos Accurate IO 2B'] },
  { name: 'Neodent GM', platforms: ['GM'], scanBodies: ['Neodent GM scan body', 'Elos Accurate IO 2B'] },
];

export interface Preferences {
  occlusal: string;
  proximal: string;
  staining: string;
  anatomy: string;
  clearance: string;
  pbcMargin?: string;
  pontic?: string;
}

export interface Usuals {
  crownBack: [string, string];
  crownFront: [string, string];
  bridgeBack: string;
  bridgeFront: string;
  nightguard: string;
  retainer: string;
  prefs: Preferences;
  shades: string[];
}
const KHAN_PREFS: Preferences = { occlusal: 'Light', proximal: 'Medium', staining: 'Light', anatomy: 'Follow adjacent teeth', clearance: 'Call me' };
export const USUALS: Record<'khan' | 'ellery' | 'group', Usuals> = {
  khan: {
    crownBack: ['mono', 'mono'], crownFront: ['emax', 'pbc'], bridgeBack: 'mono', bridgeFront: 'layered',
    nightguard: 'hard', retainer: 'essix', prefs: KHAN_PREFS, shades: ['A2', 'A3', 'A1', 'B1', 'A3.5'],
  },
  ellery: {
    crownBack: ['emax', 'pbc'], crownFront: ['layered', 'pbc'], bridgeBack: 'mono', bridgeFront: 'layered',
    nightguard: 'soft', retainer: 'essix',
    prefs: { occlusal: 'Medium', proximal: 'Tight', staining: 'None', anatomy: 'Ideal anatomy', clearance: 'Reduce the opposing tooth' },
    shades: ['A3', 'A2', 'B2', 'A3.5', 'B1'],
  },
  group: {
    crownBack: ['mono', 'mono'], crownFront: ['emax', 'pbc'], bridgeBack: 'mono', bridgeFront: 'emax',
    nightguard: 'hard', retainer: 'essix', prefs: KHAN_PREFS, shades: ['A2', 'A3', 'A1', 'B1', 'A3.5'],
  },
};
