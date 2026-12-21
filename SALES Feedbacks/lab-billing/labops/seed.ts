import type {
  BillingRules, Business, Department, Dentist, Group, Invoice, LabId, LabState, Link, OrderTypeMap, Person, Practice, PriceList, Product, RouteStep, Stage, Supplier,
} from './model';

// ── V1 · The two sandbox labs ────────────────────────────────────────────────
// Northfield Dental Lab (Simulation A): an existing lab, already on Smile Genius.
// Coastline Dental Studio (Simulation B): a brand-new lab with nothing connected.
// `buildLab(id, 'live')` is the lab with setup finished, on its first live day.
// `buildLab(id, 'before-setup')` is the lab as the setup checklist first sees it;
// `stepSlice(id, n)` is what confirming setup step n fills in.
// Figures are illustrative (the spec's), and every price is recalculated by the engine.

export type Preset = 'before-setup' | 'live';

// ── Shared bits ──────────────────────────────────────────────────────────────
const step = (name: string, dept: string, extra: Partial<RouteStep> = {}): RouteStep => ({ name, dept, ...extra });
const prod = (p: Omit<Product, 'version' | 'orderTypes' | 'route'> & Partial<Pick<Product, 'orderTypes' | 'route'>>): Product => ({ orderTypes: [], route: [], version: 1, ...p });
const DENTURE_STAGES = (pcts: [number, number, number]): Stage[] => [
  { name: 'Bite block', pct: pcts[0], visit: true }, { name: 'Wax try-in', pct: pcts[1], visit: true }, { name: 'Finish', pct: pcts[2] },
];
const contact = (address: string, invoices = true, statements = true) => ({ address, invoices, statements });
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function practiceOf(p: Partial<Practice> & Pick<Practice, 'id' | 'name' | 'order'>): Practice {
  return {
    emails: [contact(`accounts@${slug(p.name)}.co.uk`)], address: [`1 High Street`, p.name.replace(/ Dental.*| Smiles.*/, '')], terms: null, limit: null, limitCounts: 'overdue', overLimit: 'flag',
    cadence: 'shipment', statementLevel: 'practice', postageOncePerDay: true, postage: 'royal-mail', xeroContact: null, status: 'active', opening: 0, openingPaid: 0, credit: 0,
    reminders: 'lab', ...p,
  };
}
const dentistOf = (id: string, name: string, extra: Partial<Dentist> = {}): Dentist => ({ id, name, emails: [], limit: null, credit: 0, opening: 0, ...extra });
const link = (dentistId: string, practiceId: string, payer: Link['payer'] = 'practice'): Link => ({ dentistId, practiceId, payer, practicePricesApply: true });

// ═════════════════════════════════════════════════════════════════════════════
// Northfield Dental Lab (Simulation A)
// ═════════════════════════════════════════════════════════════════════════════
const NF_DEPTS: Department[] = [
  { id: 'd-intake', name: 'Intake', leadId: 'p-helen' }, { id: 'd-cad', name: 'CAD' }, { id: 'd-mill', name: 'Milling and printing' },
  { id: 'd-cer', name: 'Ceramics' }, { id: 'd-rem', name: 'Removables' }, { id: 'd-qc', name: 'QC and dispatch' },
];
const NF_PEOPLE: Person[] = [
  { id: 'p-owner', name: 'David Marsh', email: 'david@northfieldlab.co.uk', role: 'admin', departments: [], active: true, casesTouched: 1210 },
  { id: 'p-helen', name: 'Helen Price', email: 'helen@northfieldlab.co.uk', role: 'full', departments: ['d-intake'], seesPrices: false, active: true, casesTouched: 1655 },
  { id: 'p-sarah', name: 'Sarah Wells', email: 'sarah@northfieldlab.co.uk', role: 'accounts', departments: [], active: true, casesTouched: 402 },
  { id: 'p-jamie', name: 'Jamie Ross', email: 'jamie@northfieldlab.co.uk', role: 'assigned', departments: ['d-cad'], active: true, casesTouched: 930 },
  { id: 'p-priya', name: 'Priya Shah', email: 'priya@northfieldlab.co.uk', role: 'assigned', departments: ['d-cer', 'd-qc'], active: true, casesTouched: 811 },
  { id: 'p-tom', name: 'Tom Baker', email: 'tom@northfieldlab.co.uk', role: 'assigned', departments: ['d-mill'], active: true, casesTouched: 744 },
  { id: 'p-kate', name: 'Kate Lowe', email: 'kate@northfieldlab.co.uk', role: 'assigned', departments: ['d-rem'], active: true, casesTouched: 520 },
  { id: 'p-omar', name: 'Omar Aziz', email: 'omar@northfieldlab.co.uk', role: 'assigned', departments: ['d-intake', 'd-qc'], active: true, casesTouched: 1180 },
  { id: 'p-nina', name: 'Nina Clarke', email: 'nina@northfieldlab.co.uk', role: 'assigned', departments: ['d-rem'], active: true, casesTouched: 310 },
  { id: 'p-ortho', name: 'Leo Grant', email: 'leo@northfieldlab.co.uk', role: 'assigned', departments: ['d-cad'], active: true, casesTouched: 205 },
  { id: 'p-bench1', name: 'Alan Reid', role: 'assigned', departments: ['d-mill'], pin: '4821', active: true, casesTouched: 390 },
  { id: 'p-bench2', name: 'Joy Okafor', role: 'assigned', departments: ['d-cer'], pin: '7310', active: true, casesTouched: 352 },
  { id: 'p-bench3', name: 'Sam Price', role: 'assigned', departments: ['d-rem'], pin: '2296', active: true, casesTouched: 288 },
  { id: 'p-old1', name: 'Rob Turner (left)', email: 'rob@northfieldlab.co.uk', role: 'assigned', departments: [], active: false, casesTouched: 12 },
];
const NF_SUPPLIERS: Supplier[] = [
  { id: 's-createch', name: 'Createch', does: 'Titanium and zirconia milling', leadDays: 3, sendBy: 'Courier, 3pm' },
  { id: 's-straumann', name: 'Straumann', does: 'Implant parts', leadDays: 2, sendBy: 'Online order' },
  { id: 's-designhub', name: 'DesignHub', does: 'Outsourced design', leadDays: 1, sendBy: 'File upload' },
];
const FIXED_ROUTE = [step('Design', 'd-cad', { who: 'p-jamie', hours: 2 }), step('Mill', 'd-mill', { hours: 3 }), step('Sinter and stain', 'd-cer', { who: 'p-priya', days: 1 }), step('QC', 'd-qc', { hours: 1 })];
const DENTURE_ROUTE = [step('Set up', 'd-rem', { days: 1 }), step('Bite block', 'd-rem', { visit: true, days: 1 }), step('Wax try-in', 'd-rem', { visit: true, days: 1 }), step('Process and finish', 'd-rem', { days: 2 }), step('QC', 'd-qc', { hours: 1 })];
const NF_PRODUCTS: Product[] = [
  prod({ id: 'zc', code: 'ZIR001', name: 'Zirconia crown', discipline: 'Crown and bridge', unit: 'unit', price: 140, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: FIXED_ROUTE, orderTypes: ['iTero: Crown, zirconia', '3Shape: Zirconia full contour', 'Medit: Zirconia crown'] }),
  prod({ id: 'emax', code: 'EMX001', name: 'E.max crown', discipline: 'Crown and bridge', unit: 'unit', price: 165, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: FIXED_ROUTE, orderTypes: ['iTero: Crown, e.max', 'Medit: Lithium disilicate crown'] }),
  prod({ id: 'imp', code: 'IMP001', name: 'Implant crown', discipline: 'Implants', unit: 'unit', price: 346.5, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', addOns: ['abut'],
    route: [step('Design', 'd-cad', { who: 'p-jamie', hours: 4 }), step('Order parts', 'd-mill', { supplier: 's-straumann', days: 2 }), step('Mill titanium', 'd-mill', { supplier: 's-createch', days: 3 }), step('Sinter and stain', 'd-cer', { who: 'p-priya', days: 1 }), step('Bond and QC', 'd-qc', { hours: 2 })],
    orderTypes: ['iTero: Implant crown', '3Shape: Implant crown, screw-retained'] }),
  prod({ id: 'abut', code: 'IMP010', name: 'Straumann abutment', discipline: 'Implants', unit: 'unit', price: 120, nhs: null, vat: 'exempt', discountable: false, billing: 'ship', route: [step('Order parts', 'd-mill', { supplier: 's-straumann', days: 2 }), step('Bond and QC', 'd-qc', { hours: 1 })], orderTypes: ['iTero: Abutment, Straumann'] }),
  prod({ id: 'ng', code: 'SPL001', name: 'Night guard', discipline: 'Splints and guards', unit: 'arch', price: 95, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: [step('Design', 'd-cad', { hours: 1 }), step('Print', 'd-mill', { hours: 2 }), step('Finish and QC', 'd-qc', { hours: 1 })], orderTypes: ['Medit: Night guard', 'iTero: Night guard, hard'] }),
  prod({ id: 'acp', code: 'DEN002', name: 'Acrylic partial denture', discipline: 'Removables', unit: 'arch', price: 320, nhs: 260, vat: 'exempt', discountable: true, billing: 'stages', stages: DENTURE_STAGES([0, 0, 100]), route: DENTURE_ROUTE, orderTypes: ['iTero: Partial denture, acrylic'] }),
  prod({ id: 'fud', code: 'DEN001', name: 'Full upper denture', discipline: 'Removables', unit: 'arch', price: 420, nhs: 290, vat: 'exempt', discountable: true, billing: 'stages', stages: DENTURE_STAGES([0, 0, 100]), route: DENTURE_ROUTE, orderTypes: ['iTero: Full denture'] }),
  prod({ id: 'plan', code: 'ORT001', name: 'Aligner treatment plan', discipline: 'Orthodontics', unit: 'case', price: 150, nhs: null, vat: 'exempt', discountable: true, billing: 'billnow', route: [step('Setup', 'd-cad', { who: 'p-ortho', days: 1 }), step('Approval', 'd-cad', { days: 2 })], orderTypes: ['3Shape: Clear aligner treatment plan'] }),
  prod({ id: 'batch', code: 'ORT002', name: 'Aligner batch', discipline: 'Orthodontics', unit: 'batch', price: 300, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: [step('Print models', 'd-mill', { hours: 3 }), step('Thermoform and trim', 'd-rem', { hours: 4 }), step('QC', 'd-qc', { hours: 1 })], orderTypes: ['3Shape: Clear aligners'] }),
  prod({ id: 'essix', code: 'RET001', name: 'Essix retainer', discipline: 'Retainers', unit: 'arch', price: 65, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: [step('Print model', 'd-mill', { hours: 1 }), step('Form and trim', 'd-rem', { hours: 1 }), step('QC', 'd-qc', { hours: 1 })], orderTypes: ['Medit: Retainer, Essix', 'DS Core: Essix retainer'] }),
  prod({ id: 'repair', code: 'REP001', name: 'Denture repair', discipline: 'Repairs and relines', unit: 'arch', price: 55, nhs: 45, vat: 'exempt', discountable: true, billing: 'ship', route: [step('Assess', 'd-rem', { hours: 1 }), step('Repair', 'd-rem', { hours: 2 }), step('Polish and QC', 'd-qc', { hours: 1 })] }),
  prod({ id: 'guide', code: 'GDE001', name: 'Surgical guide', discipline: 'Guides', unit: 'guide', price: 180, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: [step('Plan', 'd-cad', { hours: 2 }), step('Approval', 'd-cad', { days: 1 }), step('Print', 'd-mill', { hours: 2 }), step('Sleeves and QC', 'd-qc', { hours: 1 })], orderTypes: ['DS Core: Surgical guide'],
    autoAddOns: [{ productId: 'pm', when: 'scan' }] }), // Round 2: a printed model joins every scan case for a guide (no Sim A case uses guides)
  // Round 2: automatic add-on (spec: a printed model on every scan case). VAT standard, not discountable.
  prod({ id: 'pm', code: 'MOD001', name: 'Printed model', discipline: 'Models', unit: 'unit', price: 35, nhs: null, vat: 'standard', discountable: false, billing: 'ship', route: [step('Print', 'd-mill', { hours: 1 })] }),
  prod({ id: 'post', code: 'EXT001', name: 'Royal Mail tracked', discipline: 'Extras', unit: 'shipment', price: 6.5, nhs: null, vat: 'standard', discountable: false, billing: 'ship', extra: 'postage' }),
  prod({ id: 'urgent', code: 'EXT002', name: 'Urgent 48h', discipline: 'Extras', unit: 'case', price: 25, nhs: null, vat: 'exempt', discountable: false, billing: 'ship', extra: 'urgent' }),
  prod({ id: 'round', code: 'EXT003', name: 'Extra design round', discipline: 'Extras', unit: 'case', price: 30, nhs: null, vat: 'exempt', discountable: false, billing: 'ship', extra: 'design' }),
];
const NF_ORDER_TYPES: OrderTypeMap[] = [
  ...NF_PRODUCTS.flatMap(p => p.orderTypes.map(o => ({ orderType: o, scanner: o.split(':')[0], productId: p.id, seen: 20 + (o.length * 7) % 90 }))),
  { orderType: '3Shape: Crown', scanner: '3Shape', productId: 'ask', seen: 64 },
  { orderType: 'DS Core: Inlay, composite', scanner: 'DS Core', productId: null, seen: 0 },
];

// Practices: 46. Order = the month-end run order (Parkside 7th → ST-1207).
const NF_SIM_PRACTICES: Practice[] = [
  practiceOf({ id: 'pr-parkside', name: 'Parkside Dental', order: 7, emails: [contact('accounts@parksidedental.co.uk'), contact('practice.manager@parksidedental.co.uk', false, true)], address: ['14 Park Road', 'Harrogate HG1 5AB'], xeroContact: 'Parkside Dental Ltd', payerNames: ['PARKSIDE DENTAL'] }),
  practiceOf({ id: 'pr-rod-leeds', name: 'Rodericks Leeds', groupId: 'g-rodericks', order: 12, emails: [contact('leeds.accounts@rodericksdental.co.uk')], address: ['220 Kirkstall Road', 'Leeds LS4 2AU'], xeroContact: 'Rodericks Dental Leeds', payerNames: ['RODERICKS LEEDS'] }),
  practiceOf({ id: 'pr-manchester', name: 'Smile Genius Manchester', order: 3, emails: [contact('billing@smilegeniusmanchester.co.uk')], address: ['8 Deansgate', 'Manchester M3 1AZ'], xeroContact: 'Smile Genius Manchester' }),
  practiceOf({ id: 'pr-riverside', name: 'Riverside Dental', order: 20, statementLevel: 'dentist', emails: [contact('accounts@riversidedental.co.uk')], address: ['3 Quay Street', 'York YO1 7AA'], xeroContact: 'Riverside Dental' }),
  practiceOf({ id: 'pr-northgate', name: 'Northgate Dental', order: 25, cadence: 'month-end', postage: 'collection', terms: 'eom', emails: [contact('office@northgatedental.co.uk')], address: ['55 Northgate', 'Wakefield WF1 3BH'], xeroContact: 'Northgate Dental Practice' }),
];
const TOWNS = ['Bradford', 'Halifax', 'Huddersfield', 'Otley', 'Ilkley', 'Selby', 'Ripon', 'Skipton', 'Keighley', 'Pudsey', 'Batley', 'Dewsbury', 'Castleford', 'Pontefract', 'Barnsley', 'Doncaster', 'Rotherham', 'Sheffield', 'Bingley', 'Shipley', 'Wetherby', 'Tadcaster', 'Thirsk', 'Malton', 'Beverley', 'Hull', 'Scarborough', 'Whitby', 'Goole', 'Morley', 'Ossett', 'Brighouse', 'Elland', 'Sowerby', 'Hebden', 'Todmorden', 'Garforth', 'Rothwell', 'Horsforth', 'Guiseley', 'Yeadon'];
const RODERICKS_TOWNS = TOWNS.slice(0, 11);
/** Round 2: account numbers from the old system. Northfield NF- + 4 digits (by month-end order), Coastline CL- + 3. */
const acct = (pre: 'NF-' | 'CL-', n: number) => `${pre}${String(n).padStart(pre === 'NF-' ? 4 : 3, '0')}`;
const NF_OPENINGS: Record<string, number> = { Ripon: 8420, Skipton: 6115, Barnsley: 4230, Malton: 2500 }; // with Manchester's £675: £21,940 owed from before
function nfBackgroundPractices(): Practice[] {
  // Orders 1–6 and 8+ (Parkside is 7); sim practices take 3, 12, 20 and 25.
  const taken = new Set([3, 7, 12, 20, 25]); let o = 0;
  const nextOrder = () => { do o++; while (taken.has(o)); return o; };
  return TOWNS.map((t, k) => {
    const rod = k < 11;
    const name = rod ? `Rodericks ${t}` : `${t} ${['Dental Care', 'Dental Practice', 'Smile Studio', 'Family Dental'][k % 4]}`;
    return practiceOf({ id: `pr-${slug(name)}`, name, order: nextOrder(), groupId: rod ? 'g-rodericks' : undefined, opening: NF_OPENINGS[t] ?? 0, xeroContact: name, emails: rod ? [contact(`${slug(t)}.accounts@rodericksdental.co.uk`)] : [contact(`accounts@${slug(name)}.co.uk`)],
      // Round 2: Castleford pays by a set day (the 28th of the following month); Barnsley's new cases go on hold while over the limit.
      ...(t === 'Castleford' ? { terms: { dayOfNextMonth: 28 } } : {}), ...(t === 'Barnsley' ? { overLimit: 'hold' as const } : {}) });
  });
}
/** Round 2: a new background practice (first case Sept 2026), priced from the Private Premium band. No January activity, so no statement. */
const HARROGATE = (): Practice => practiceOf({ id: 'pr-harrogate', name: 'Harrogate Smile Studio', order: 47, bandId: 'pl-premium', emails: [contact('accounts@harrogatesmilestudio.co.uk')], address: ['9 Montpellier Hill', 'Harrogate HG1 2TF'], xeroContact: 'Harrogate Smile Studio' });
const NF_DENTISTS: Dentist[] = [
  dentistOf('dn-patel', 'Dr Amit Patel', { gdc: '81234', emails: ['amit.patel@rodericksdental.co.uk'] }),
  dentistOf('dn-cole', 'Dr Amy Cole', { gdc: '90211', emails: ['amy.cole@coledental.co.uk'], accountNo: 'NF-0201', delivery: { mode: 'every', printWithCase: false } }),
  dentistOf('dn-webb', 'Dr Webb', { gdc: '77120', emails: ['j.webb@smilegeniusmanchester.co.uk'], limit: 600 }),
  dentistOf('dn-lee', 'Dr Lee', { gdc: '88410', emails: ['lee@riversidedental.co.uk'] }),
  dentistOf('dn-bose', 'Dr Bose', { gdc: '88902', emails: ['bose@riversidedental.co.uk'] }),
  dentistOf('dn-hart', 'Dr Hart', { gdc: '70345' }), dentistOf('dn-khan', 'Dr Khan', { gdc: '70988' }),
  dentistOf('dn-ellis', 'Dr Ellis', { gdc: '71002' }),
  dentistOf('dn-nair', 'Dr Nair', { gdc: '112093', emails: ['priya.nair@harrogatesmilestudio.co.uk'] }), // Round 2: Harrogate Smile Studio
];
const NF_SIM_LINKS: Link[] = [
  link('dn-patel', 'pr-parkside'), link('dn-patel', 'pr-rod-leeds'), link('dn-cole', 'pr-parkside', 'dentist'),
  link('dn-webb', 'pr-manchester'), link('dn-ellis', 'pr-manchester'), link('dn-lee', 'pr-riverside'), link('dn-bose', 'pr-riverside'),
  link('dn-hart', 'pr-northgate'), link('dn-khan', 'pr-northgate'), link('dn-nair', 'pr-harrogate'),
];
const SURNAMES = ['Ahmed', 'Barker', 'Chan', 'Doyle', 'Evans', 'Fox', 'Gill', 'Hughes', 'Iqbal', 'Jones', 'Kerr', 'Lamb', 'Moss', 'Nash', 'Owen', 'Pike', 'Quinn', 'Rao', 'Singh', 'Todd', 'Usman', 'Vale', 'Ward', 'Young', 'Zaman'];
const NF_LISTS = (rodIds: string[]): PriceList[] => [
  { id: 'pl-rodericks', name: 'Rodericks estate', kind: 'practice', pctOff: 10, fixed: { imp: 315 }, appliesTo: rodIds, note: '10% off main; implant crown fixed £315.00' },
  { id: 'pl-parkside', name: 'Parkside', kind: 'practice', pctOff: null, fixed: { ng: 80, zc: 125 }, appliesTo: ['pr-parkside'] },
  { id: 'pl-patel', name: 'Dr Patel', kind: 'dentist', pctOff: 15, fixed: {}, appliesTo: ['dn-patel'], onlyAt: [], note: '15% off main, at every practice' },
  // Round 2: a band. Assigned accounts are priced from it in place of main, even though it's dearer.
  { id: 'pl-premium', name: 'Private Premium', kind: 'main', band: true, pctOff: -15, fixed: {}, appliesTo: [], note: 'Band: main +15%. Assigned to Harrogate Smile Studio.' },
];
const NF_GROUP = (rodIds: string[]): Group => ({ id: 'g-rodericks', name: 'Rodericks estate', headOffice: { name: 'Rodericks Dental Partners (head office)', email: 'ap@rodericksdental.co.uk', pays: false, limit: null }, practiceIds: rodIds });
const NF_BUSINESS: Business = {
  name: 'Northfield Dental Lab', address: ['Unit 4, Northfield Works', 'Leeds LS11 5QR'], phone: '0113 496 0123', email: 'accounts@northfieldlab.co.uk', contact: 'Sarah Wells', companyNo: '08812345',
  vatRegistered: true, vatNumber: 'GB 312 4567 89', damas: 'DAMAS-1182', mhra: 'MHRA CA021733',
  bank: { name: 'Barclays', accountName: 'Northfield Dental Lab Ltd', sortCode: '20-45-77', accountNo: '43218765', iban: 'GB33BARC20457743218765', bic: 'BARCGB22' },
  terms: 30, prefixes: { inv: 'INV-', cn: 'CN-', st: 'ST-', job: 'NF-' }, next: { inv: 2418, cn: 40, st: 1201, job: 5101 },
};
const NF_RULES: BillingRules = {
  onShip: 'ask', partShipped: 'now', photo: 'optional', remake: { lab: 0, shared: 50, practice: 100 }, practicePricesForSelfPaying: true,
  late: { on: true, auto: true, baseRate: 4, margin: 8, afterDays: 30, compensation: true },
  limits: { on: true, practice: 2500, dentist: 0 }, reminders: { on: true, days: [7, 14, 30] }, zeroToXero: false,
};
const DEFAULT_RULES: BillingRules = {
  onShip: 'ask', partShipped: 'now', photo: 'optional', remake: { lab: 0, shared: 50, practice: 100 }, practicePricesForSelfPaying: true,
  late: { on: false, auto: false, baseRate: 4, margin: 8, afterDays: 30, compensation: true },
  limits: { on: false, practice: 0, dentist: 0 }, reminders: { on: true, days: [7, 14, 30] }, zeroToXero: false,
};
function imported(id: string, number: string, practiceId: string, dentistId: string, issuedAt: string, total: number, desc: string, paidAt?: string, disputed?: boolean): Invoice {
  return {
    id, number, payer: { type: 'practice', id: practiceId }, practiceId, dentistId, lines: [{ desc, qty: 1, unit: total, vat: 'exempt' }], discount: null,
    status: paidAt ? 'paid' : 'sent', issuedAt, dueAt: addDaysIso(issuedAt, 30), paid: paidAt ? total : 0, credited: 0, payments: paidAt ? [{ at: paidAt, amount: total, from: 'Bank feed' }] : [],
    imported: true, disputed, xero: 'posted', timeline: [{ at: issuedAt, text: `${number} raised in LabTrack, imported from Xero` }, ...(disputed ? [{ at: '2026-12-21', text: 'Disputed by the practice: shade queried. Late charges paused on it.' }] : [])],
  };
}
function addDaysIso(d: string, n: number) { const [y, m, dd] = d.split('-').map(Number); const x = new Date(y, m - 1, dd + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }

function northfield(): LabState {
  const bg = nfBackgroundPractices();
  const practices = [...NF_SIM_PRACTICES, ...bg, HARROGATE()].sort((a, b) => a.order - b.order).map(p => ({ ...p, accountNo: acct('NF-', p.order) }));
  const rodIds = ['pr-rod-leeds', ...bg.filter(p => p.groupId).map(p => p.id)];
  const bgDentists = bg.map((p, k) => dentistOf(`dn-${slug(SURNAMES[k % SURNAMES.length])}-${k}`, `Dr ${SURNAMES[k % SURNAMES.length]}`, { gdc: String(60000 + k * 37) }));
  const links = [...NF_SIM_LINKS, ...bg.map((p, k) => link(bgDentists[k].id, p.id))];
  // Before go-live, from Xero: Dr Webb's two overdue invoices at Manchester (£675), one Riverside invoice for Dr Bose,
  // and one December invoice per background practice without an opening balance (so each gets a January statement).
  const invoices: Invoice[] = [
    imported('inv-x2352', 'INV-2352', 'pr-manchester', 'dn-webb', '2026-11-19', 280, 'Zirconia crown ×2 (LabTrack)'),
    imported('inv-x2356', 'INV-2356', 'pr-manchester', 'dn-webb', '2026-11-30', 395, 'Implant crown (LabTrack)', undefined, true),
    imported('inv-x2358', 'INV-2358', 'pr-riverside', 'dn-bose', '2026-12-14', 210, 'Essix retainers ×2, night guard (LabTrack)', '2027-01-11'),
  ];
  let n = 2360;
  bg.forEach((p, k) => {
    if (p.opening) return;
    const total = 120 + ((k * 53) % 9) * 35;
    invoices.push(imported(`inv-x${n}`, `INV-${n}`, p.id, bgDentists[k].id, `2026-12-${String(1 + (k % 18)).padStart(2, '0')}`, total, 'December work (LabTrack)', k % 2 === 0 ? `2027-01-${String(12 + (k % 14)).padStart(2, '0')}` : undefined));
    n++;
  });
  return {
    id: 'northfield', name: 'Northfield Dental Lab', today: '2027-01-04', business: structuredClone(NF_BUSINESS), rules: structuredClone(NF_RULES),
    setup: { done: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true }, assigned: { 6: 'p-sarah', 7: 'p-sarah' }, production: { on: true, mode: 'with-current', from: '2027-01-04' }, invoicing: { on: true, from: '2027-01-04' } },
    xero: { connected: true, lockDate: '2026-12-31', queue: 0, log: [{ at: '2026-12-15', text: 'Xero connected: 58 contacts, last invoice INV-2417, £21,940.00 owed from before. Numbering continues at INV-2418.' }] },
    departments: structuredClone(NF_DEPTS), people: structuredClone(NF_PEOPLE), suppliers: structuredClone(NF_SUPPLIERS),
    products: structuredClone(NF_PRODUCTS), orderTypes: structuredClone(NF_ORDER_TYPES), lists: NF_LISTS(rodIds),
    groups: [NF_GROUP(rodIds)], practices, dentists: [...structuredClone(NF_DENTISTS), ...bgDentists], links,
    cases: [], invoices, creditNotes: [], statements: [], moneyIn: [], closedMonths: ['2026-12'], reopened: null, notes: [], played: [],
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// Coastline Dental Studio (Simulation B)
// ═════════════════════════════════════════════════════════════════════════════
const CL_DEPTS: Department[] = [{ id: 'd-fixed', name: 'Fixed' }, { id: 'd-rem', name: 'Removables' }, { id: 'd-dispatch', name: 'Dispatch' }];
const CL_PEOPLE: Person[] = [
  { id: 'p-owner', name: 'Tom Hughes', email: 'tom@coastlinedental.co.uk', role: 'admin', departments: ['d-fixed'], active: true },
  { id: 'p-jess', name: 'Jess Morgan', email: 'jess@coastlinedental.co.uk', role: 'full', seesPrices: true, departments: ['d-dispatch'], active: true },
  { id: 'p-lucy', name: 'Lucy Bell', email: 'lucy@coastlinedental.co.uk', role: 'assigned', departments: ['d-fixed', 'd-dispatch'], active: true },
  { id: 'p-ben', name: 'Ben Carter', email: 'ben@coastlinedental.co.uk', role: 'assigned', departments: ['d-rem'], active: true },
  { id: 'p-ana', name: 'Ana Silva', role: 'assigned', departments: ['d-rem'], pin: '5512', active: true },
  { id: 'p-raj', name: 'Raj Mehta', email: 'raj@coastlinedental.co.uk', role: 'assigned', departments: ['d-fixed'], active: true },
];
const CL_SUPPLIERS: Supplier[] = [
  { id: 's-createch', name: 'Createch', does: 'Zirconia milling', leadDays: 3, sendBy: 'Courier, 3pm' },
  { id: 's-designhub', name: 'DesignHub', does: 'Implant design', leadDays: 1, sendBy: 'File upload' },
];
const POUR = step('Pour model', 'd-rem', { hours: 1 });
const CL_CROWN = [POUR, step('Design', 'd-fixed', { who: 'p-owner', hours: 2 }), step('Mill', 'd-fixed', { supplier: 's-createch', days: 3 }), step('Stain and glaze', 'd-fixed', { who: 'p-raj', hours: 2 }), step('QC', 'd-dispatch', { hours: 1 })];
const CL_DENTURE = [POUR, step('Set up', 'd-rem', { days: 1 }), step('Bite block', 'd-rem', { visit: true, days: 1 }), step('Wax try-in', 'd-rem', { visit: true, days: 1 }), step('Process and finish', 'd-rem', { days: 2 }), step('QC', 'd-dispatch', { hours: 1 })];
const CL_REPAIR = [POUR, step('Repair or reline', 'd-rem', { hours: 2 }), step('Polish', 'd-rem', { hours: 1 }), step('QC', 'd-dispatch', { hours: 1 })];
const CL_PRODUCTS: Product[] = [
  prod({ id: 'fud', code: 'DEN001', name: 'Full upper denture', discipline: 'Removables', unit: 'arch', price: 395, nhs: 210, vat: 'exempt', discountable: true, billing: 'stages', stages: DENTURE_STAGES([20, 30, 50]), route: CL_DENTURE, orderTypes: ['iTero: Full denture, upper'] }),
  prod({ id: 'fld', code: 'DEN002', name: 'Full lower denture', discipline: 'Removables', unit: 'arch', price: 395, nhs: 210, vat: 'exempt', discountable: true, billing: 'stages', stages: DENTURE_STAGES([20, 30, 50]), route: CL_DENTURE }),
  prod({ id: 'pd', code: 'DEN003', name: 'Partial denture, acrylic', discipline: 'Removables', unit: 'arch', price: 276.25, nhs: 180, vat: 'exempt', discountable: true, billing: 'stages', stages: DENTURE_STAGES([20, 30, 50]), route: CL_DENTURE }),
  prod({ id: 'reline', code: 'REL002', name: 'Soft reline', discipline: 'Repairs and relines', unit: 'arch', price: 85, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: CL_REPAIR }),
  prod({ id: 'hreline', code: 'REL001', name: 'Hard reline', discipline: 'Repairs and relines', unit: 'arch', price: 75, nhs: 60, vat: 'exempt', discountable: true, billing: 'ship', route: CL_REPAIR }),
  prod({ id: 'repair', code: 'REP001', name: 'Denture repair', discipline: 'Repairs and relines', unit: 'arch', price: 45, nhs: 38, vat: 'exempt', discountable: true, billing: 'ship', route: CL_REPAIR, orderTypes: ['Medit: Denture repair'] }),
  prod({ id: 'addtooth', code: 'REP002', name: 'Add tooth', discipline: 'Repairs and relines', unit: 'unit', price: 40, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: CL_REPAIR }),
  prod({ id: 'clasp', code: 'REP003', name: 'Gold clasp', discipline: 'Repairs and relines', unit: 'unit', price: 38, nhs: null, vat: 'exempt', discountable: false, billing: 'ship', route: CL_REPAIR }),
  prod({ id: 'zc', code: 'ZIR001', name: 'Zirconia crown', discipline: 'Crown and bridge', unit: 'unit', price: 110, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: CL_CROWN, orderTypes: ['iTero: Crown, zirconia', 'Medit: Zirconia crown'] }),
  prod({ id: 'imp', code: 'IMP001', name: 'Implant crown', discipline: 'Crown and bridge', unit: 'unit', price: 320, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: [POUR, step('Design', 'd-fixed', { supplier: 's-designhub', days: 1 }), step('Mill', 'd-fixed', { supplier: 's-createch', days: 3 }), step('Stain and glaze', 'd-fixed', { hours: 2 }), step('QC', 'd-dispatch', { hours: 1 })], orderTypes: ['iTero: Implant crown'] }),
  prod({ id: 'ng', code: 'SPL001', name: 'Night guard', discipline: 'Splints and guards', unit: 'arch', price: 90, nhs: null, vat: 'exempt', discountable: true, billing: 'ship', route: [POUR, step('Form and trim', 'd-rem', { hours: 2 }), step('QC', 'd-dispatch', { hours: 1 })], orderTypes: ['Medit: Night guard', 'iTero: Splint'] }),
  prod({ id: 'post', code: 'EXT001', name: 'Postage', discipline: 'Extras', unit: 'shipment', price: 5, nhs: null, vat: 'standard', discountable: false, billing: 'ship', extra: 'postage' }),
  prod({ id: 'urgent', code: 'EXT002', name: 'Urgent 48h', discipline: 'Extras', unit: 'case', price: 20, nhs: null, vat: 'exempt', discountable: false, billing: 'ship', extra: 'urgent' }),
];
const CL_ORDER_TYPES: OrderTypeMap[] = [
  ...CL_PRODUCTS.flatMap(p => p.orderTypes.map(o => ({ orderType: o, scanner: o.split(':')[0], productId: p.id, seen: 6 + (o.length * 5) % 30 }))),
  { orderType: 'iTero: Crown', scanner: 'iTero', productId: 'ask', seen: 9 },
];
const CL_TOWNS = ['Whitstable', 'Herne Bay', 'Margate', 'Broadstairs', 'Ramsgate', 'Deal', 'Sandwich', 'Folkestone', 'Hythe', 'Dover', 'Faversham', 'Canterbury', 'Birchington', 'Westgate', 'Minster', 'Walmer'];
function coastline(): LabState {
  const sim: Practice[] = [
    practiceOf({ id: 'pr-harbour', name: 'Harbour Dental', order: 1, opening: 640, emails: [contact('accounts@harbourdental.co.uk')], address: ['2 Harbour Parade', 'Whitstable CT5 1AB'], payerNames: ['HARBOUR DENTAL'] }),
    practiceOf({ id: 'pr-bay', name: 'Bay Smiles', order: 2, terms: 'eom', emails: [contact('hello@baysmiles.co.uk')], address: ['40 Marine Drive', 'Herne Bay CT6 5BX'] }),
  ];
  const bg = CL_TOWNS.map((t, k) => practiceOf({ id: `pr-${slug(t)}-dental`, name: `${t} Dental`, order: 3 + k, emails: k < 4 ? [] : [contact(`reception@${slug(t)}dental.co.uk`)] }));
  [...sim, ...bg].forEach(p => { p.accountNo = acct('CL-', p.order); });
  const dentists = [
    dentistOf('dn-shah', 'Dr Shah', { gdc: '102233', emails: ['r.shah@harbourdental.co.uk'] }),
    dentistOf('dn-oneill', "Dr O'Neill", { gdc: '99871', emails: ['oneill@baysmiles.co.uk'], payerNames: ['C ONEILL'], accountNo: 'CL-101' }),
    dentistOf('dn-park', 'Dr Park', { gdc: '100456' }),
    ...bg.map((p, k) => dentistOf(`dn-cl-${k}`, `Dr ${SURNAMES[(k + 7) % SURNAMES.length]}`)),
  ];
  const links = [link('dn-shah', 'pr-harbour'), link('dn-shah', 'pr-bay'), link('dn-oneill', 'pr-bay', 'dentist'), link('dn-park', 'pr-harbour'), ...bg.map((p, k) => link(`dn-cl-${k}`, p.id))];
  return {
    id: 'coastline', name: 'Coastline Dental Studio', today: '2027-01-11',
    business: {
      name: 'Coastline Dental Studio', address: ['The Old Boathouse, Tower Hill', 'Whitstable CT5 2BW'], phone: '01227 555 0199', email: 'hello@coastlinedental.co.uk', contact: 'Tom Hughes', companyNo: '14455667',
      vatRegistered: false, vatNumber: '', damas: 'DAMAS-2290', mhra: 'MHRA CA044871',
      bank: { name: 'Lloyds', accountName: 'Coastline Dental Studio', sortCode: '30-90-12', accountNo: '11223344', iban: '', bic: '' },
      terms: 30, prefixes: { inv: 'INV-', cn: 'CN-', st: 'ST-', job: 'CD-' }, next: { inv: 1001, cn: 1001, st: 1001, job: 101 },
    },
    rules: { ...structuredClone(DEFAULT_RULES), partShipped: 'now' },
    setup: { done: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true }, assigned: {}, production: { on: true, mode: 'new', from: '2027-01-11' }, invoicing: { on: true, from: '2027-01-11' } },
    xero: { connected: false, lockDate: null, queue: 0, log: [] },
    departments: structuredClone(CL_DEPTS), people: structuredClone(CL_PEOPLE), suppliers: structuredClone(CL_SUPPLIERS),
    products: structuredClone(CL_PRODUCTS), orderTypes: structuredClone(CL_ORDER_TYPES),
    lists: [
      { id: 'pl-harbour', name: 'Harbour Dental', kind: 'practice', pctOff: 10, fixed: {}, appliesTo: ['pr-harbour'] },
      { id: 'pl-shah', name: 'Dr Shah', kind: 'dentist', pctOff: null, fixed: { reline: 70 }, appliesTo: ['dn-shah'], onlyAt: [], note: 'Soft reline £70.00 at every practice' },
    ],
    groups: [], practices: [...sim, ...bg], dentists, links,
    cases: [], invoices: [], creditNotes: [], statements: [], moneyIn: [], closedMonths: [], reopened: null, notes: [], played: [],
  };
}

// ── Presets and setup slices ─────────────────────────────────────────────────
const FULL: Record<LabId, () => LabState> = { northfield, coastline };

/** What confirming setup step n fills in (for a lab that started before setup). */
export function stepSlice(id: LabId, n: number): Partial<LabState> {
  const f = structuredClone(FULL[id]());
  switch (n) {
    case 1: return { products: f.products, orderTypes: f.orderTypes };
    case 2: return { people: f.people, departments: f.departments, suppliers: f.suppliers };
    case 3: return { practices: f.practices.map(p => ({ ...p, opening: 0 })), dentists: f.dentists, links: f.links, groups: f.groups };
    case 4: return { business: { ...f.business, next: { ...f.business.next } } };
    case 5: return { xero: f.xero, invoices: f.invoices };
    case 6: return { lists: f.lists };
    case 7: return { rules: f.rules };
    default: return {};
  }
}
/** Opening balances arrive at step 5 (from Xero, or typed). */
export const openingFor = (id: LabId) => Object.fromEntries(FULL[id]().practices.filter(p => p.opening).map(p => [p.id, p.opening]));

export function buildLab(id: LabId, preset: Preset = 'live'): LabState {
  const l = structuredClone(FULL[id]());
  if (preset === 'live') return l;
  // Before setup: switches off, checklist empty.
  l.setup = { done: {}, assigned: {}, production: { on: false }, invoicing: { on: false } };
  l.lists = []; l.rules = structuredClone(DEFAULT_RULES);
  l.practices.forEach(p => { p.opening = 0; });
  if (id === 'northfield') {
    // The portal already knows scans, practices and dentists; it suggests, the lab confirms.
    l.today = '2026-12-15';
    l.groups = [];
    l.dentists.push({ id: 'dn-amit-patel', name: 'Amit Patel', gdc: '81234', emails: [], limit: null, credit: 0, opening: 0, duplicateOf: 'dn-patel' });
    l.people.forEach(p => { if (p.id !== 'p-owner') { p.role = 'assigned'; p.departments = []; } });
    l.people.push({ id: 'p-old2', name: 'Chris Hale (left)', email: 'chris@northfieldlab.co.uk', role: 'assigned', departments: [], active: true, casesTouched: 4 });
    l.suppliers = []; l.departments = [];
    l.xero = { connected: false, lockDate: null, queue: 0, log: [] };
    l.invoices = [];
    l.business.vatNumber = ''; l.business.damas = ''; l.business.mhra = '';
    l.orderTypes.forEach(o => { o.productId = null; });
  } else {
    // Nothing connected: step 0 first.
    l.products = []; l.orderTypes = []; l.practices = []; l.dentists = []; l.links = [];
    l.people = l.people.filter(p => p.id === 'p-owner'); l.departments = []; l.suppliers = [];
    l.business.bank = { name: '', accountName: '', sortCode: '', accountNo: '', iban: '', bic: '' };
  }
  return l;
}
export const LAB_NAMES: Record<LabId, string> = { northfield: 'Northfield Dental Lab', coastline: 'Coastline Dental Studio' };
export const LAB_BLURB: Record<LabId, string> = {
  northfield: 'An existing lab on Smile Genius for 14 months, VAT registered, Xero connected. Simulation A: 4 Jan to 8 Feb 2027.',
  coastline: 'A brand-new lab: impressions, no VAT, no accounting software yet. Simulation B: 11 Jan to 1 Mar 2027.',
};
/** Who to show the screens as, per role, for each lab. */
export const VIEW_AS: Record<LabId, Record<'admin' | 'full' | 'assigned' | 'accounts', string>> = {
  northfield: { admin: 'p-owner', full: 'p-helen', assigned: 'p-jamie', accounts: 'p-sarah' },
  coastline: { admin: 'p-owner', full: 'p-jess', assigned: 'p-lucy', accounts: 'p-owner' },
};

// ── Round 2 · Insights history (Feb 2026 to Jan 2027) ────────────────────────
// Twelve months per account, dentist and product, so Insights and the release-1
// reports have something to show. Deterministic: the same numbers every time.
// The engine's insightsData(l) pro-rates January to the lab's day and adds the
// live January cases and invoices on top.
// Stories planted (Northfield): Dr Bose at Riverside has gone quiet (last case Nov);
// Smile Genius Manchester is slowing (fewer implants, and money overdue); Harrogate
// Smile Studio is new (first case Sept); Rodericks Leeds is growing (implants up).
// Coastline: small and flat; Seaview arrives new in January (live only).
export interface Series { income: number[]; cases: number[] }
export interface History {
  months: string[];
  byPractice: Record<string, Series & { products: Record<string, number[]> }>;
  byDentist: Record<string, Series & { practiceId: string; usual: string }>;
  byProduct: Record<string, { units: number[]; income: number[] }>;
  remakes: Record<string, { remakes: number; cases: number; reasons: Record<string, number> }>;
}
export const HISTORY_MONTHS = ['2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'];
const hashOf = (s: string) => { let h = 2166136261; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); } return Math.abs(h); };
/** ±5% month-to-month wobble. */
const wobble = (key: string, k: number) => 0.95 + (hashOf(`${key}:${k}`) % 1000) / 10000;
/** Cases a month for the planted pairs (dentist@practice); background pairs get 3 to 11. */
const PAIR_SIZE: Record<string, number> = {
  'dn-patel@pr-parkside': 4, 'dn-patel@pr-rod-leeds': 9, 'dn-cole@pr-parkside': 5, 'dn-webb@pr-manchester': 8, 'dn-ellis@pr-manchester': 6,
  'dn-lee@pr-riverside': 6, 'dn-bose@pr-riverside': 4, 'dn-hart@pr-northgate': 7, 'dn-khan@pr-northgate': 6, 'dn-nair@pr-harrogate': 6,
  'dn-shah@pr-harbour': 6, 'dn-park@pr-harbour': 3, 'dn-shah@pr-bay': 2, 'dn-oneill@pr-bay': 3,
};
const USUAL: Record<string, string> = {
  'dn-patel@pr-parkside': 'ng', 'dn-patel@pr-rod-leeds': 'imp', 'dn-cole@pr-parkside': 'zc', 'dn-webb@pr-manchester': 'zc', 'dn-ellis@pr-manchester': 'imp',
  'dn-lee@pr-riverside': 'batch', 'dn-bose@pr-riverside': 'essix', 'dn-hart@pr-northgate': 'zc', 'dn-khan@pr-northgate': 'emax', 'dn-nair@pr-harrogate': 'emax',
  'dn-shah@pr-harbour': 'fud', 'dn-park@pr-harbour': 'zc', 'dn-shah@pr-bay': 'reline', 'dn-oneill@pr-bay': 'repair',
};
const MIX: Record<LabId, string[]> = { northfield: ['zc', 'emax', 'ng', 'essix', 'acp', 'fud', 'repair', 'imp'], coastline: ['fud', 'fld', 'pd', 'reline', 'repair', 'zc', 'ng'] };
/** The story for a pair: a factor per month index (0 = Feb 2026 … 11 = Jan 2027). */
function story(dentistId: string, practiceId: string, k: number): number {
  if (dentistId === 'dn-bose') return k < 9 ? 1 : k === 9 ? 0.25 : 0;                 // stops in November
  if (practiceId === 'pr-manchester') return k < 6 ? 1 : Math.max(0.35, 1 - (k - 5) * (dentistId === 'dn-ellis' ? 0.14 : 0.08)); // slowing from August, implants (Ellis) most
  if (practiceId === 'pr-harrogate') return k < 7 ? 0 : [0.5, 0.75, 0.9, 1, 1.1][k - 7]; // new from September
  if (practiceId === 'pr-rod-leeds') return 0.4 + k * 0.1;                            // growing, implants up
  return 1;
}
const remakeReasons = ['Contacts too light', 'Shade', 'Fit at the margin', 'Bite high'];
const HIST = new Map<LabId, History>();
export function historyFor(id: LabId): History {
  const hit = HIST.get(id); if (hit) return hit;
  const l = FULL[id]();
  const n = HISTORY_MONTHS.length; const zeros = () => Array.from({ length: n }, () => 0);
  const h: History = { months: [...HISTORY_MONTHS], byPractice: {}, byDentist: {}, byProduct: {}, remakes: {} };
  for (const p of l.products.filter(x => !x.extra)) h.byProduct[p.id] = { units: zeros(), income: zeros() };
  for (const pr of l.practices) h.byPractice[pr.id] = { income: zeros(), cases: zeros(), products: {} };
  const best: Record<string, number> = {};
  for (const k of l.links) {
    const key = `${k.dentistId}@${k.practiceId}`; const hs = hashOf(key);
    const size = PAIR_SIZE[key] ?? 3 + (hs % 9);
    const mix = MIX[id].filter(x => l.products.some(p => p.id === x));
    const usual = USUAL[key] ?? mix[hs % mix.length];
    const others = mix.filter(x => x !== usual); const o1 = others[hs % others.length], o2 = others[(hs >> 4) % others.length];
    const P = h.byPractice[k.practiceId]; if (!P) continue;
    const D = h.byDentist[k.dentistId] ??= { income: zeros(), cases: zeros(), practiceId: k.practiceId, usual: l.products.find(p => p.id === usual)?.name ?? usual };
    let total = 0;
    for (let m = 0; m < n; m++) {
      const cases = Math.round(size * story(k.dentistId, k.practiceId, m) * wobble(key, m)); if (!cases) continue;
      const u = Math.round(cases * 0.7), a = Math.round((cases - u) / 2), b = cases - u - a;
      for (const [pid, units] of [[usual, u], [o1, a], [o2, b]] as [string, number][]) {
        if (!units) continue; const price = l.products.find(p => p.id === pid)?.price ?? 0; const inc = Math.round(units * price * 100) / 100;
        h.byProduct[pid].units[m] += units; h.byProduct[pid].income[m] = Math.round((h.byProduct[pid].income[m] + inc) * 100) / 100;
        (P.products[pid] ??= zeros())[m] += units;
        P.income[m] = Math.round((P.income[m] + inc) * 100) / 100; D.income[m] = Math.round((D.income[m] + inc) * 100) / 100;
      }
      P.cases[m] += cases; D.cases[m] += cases; total += cases;
    }
    if (total > (best[k.dentistId] ?? -1)) { best[k.dentistId] = total; D.practiceId = k.practiceId; D.usual = l.products.find(p => p.id === usual)?.name ?? usual; }
    const rate = k.dentistId === 'dn-webb' ? 0.09 : 0.01 + (hs % 5) / 100;
    const R = h.remakes[k.dentistId] ??= { remakes: 0, cases: 0, reasons: {} };
    const r = Math.round(total * rate); R.remakes += r; R.cases += total;
    for (let j = 0; j < r; j++) { const why = k.dentistId === 'dn-webb' && j % 2 === 0 ? remakeReasons[0] : remakeReasons[(hs + j) % remakeReasons.length]; R.reasons[why] = (R.reasons[why] ?? 0) + 1; }
  }
  HIST.set(id, h); return h;
}
