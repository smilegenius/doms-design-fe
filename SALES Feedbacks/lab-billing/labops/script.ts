import { M, caseOf, product } from './engine';
import type { LabId, LabState, Line } from './model';
import { buildLab } from './seed';

// ── V1 · The simulations' dated events ──────────────────────────────────────
// Each event is one thing that happens in the lab on a day, played on top of the
// lab's 'live' preset. `playTo(lab, id)` gives the state just after event `id`.
// Simulation A (Northfield): Mon 4 Jan to Mon 8 Feb 2027.
// Simulation B (Coastline): Tue 12 Jan to Mon 1 Mar 2027.

export interface SimEvent {
  id: string; lab: LabId; date: string;
  /** One line, plain: what happens. */ title: string;
  /** The billing result to point at (as in the spec). */ result?: string;
  run: (l: LabState) => void;
}

const lineByProduct = (l: LabState, caseId: string, productId: string): Line => {
  const c = caseOf(l, caseId)!; const ln = c.lines.find(x => x.productId === productId && !['Shipped', 'Cancelled'].includes(x.status)) ?? c.lines.find(x => x.productId === productId);
  if (!ln) throw new Error(`No ${productId} line on ${caseId}`); return ln;
};
/** Work every open line of a case through its route to Ready to ship (bench clicks). */
function finish(l: LabState, caseId: string, productIds?: string[]) {
  const c = caseOf(l, caseId)!;
  for (const ln of c.lines) {
    if (productIds && !productIds.includes(ln.productId ?? '')) continue;
    const p = product(l, ln.productId); if (!p || p.extra || ln.ready || ['Shipped', 'Cancelled'].includes(ln.status)) continue;
    let guard = 0; while (!ln.ready && guard++ < 12) M.doneNext(l, ln.id);
  }
}
/** A denture visit going out (bite block, try-in): ships the staged line only. */
const visit = (l: LabState, caseId: string, productId: string, choice: 'now' | 'later' = 'now') => M.ship(l, [caseId], { choice, lines: [lineByProduct(l, caseId, productId).id] });

// Northgate: month-end account; 9 cases, 14 lines in January (collected by their courier, no postage).
const NORTHGATE: { id: string; day: string; dentist: string; patient: string; items: string[] }[] = [
  { id: 'c-ng-1', day: '2027-01-05', dentist: 'dn-hart', patient: 'R. Allen', items: ['zc', 'zc'] },
  { id: 'c-ng-2', day: '2027-01-05', dentist: 'dn-khan', patient: 'S. Begum', items: ['emax', 'emax'] },
  { id: 'c-ng-3', day: '2027-01-05', dentist: 'dn-hart', patient: 'T. Cooper', items: ['ng'] },
  { id: 'c-ng-4', day: '2027-01-15', dentist: 'dn-khan', patient: 'L. Dunn', items: ['zc', 'emax'] },
  { id: 'c-ng-5', day: '2027-01-15', dentist: 'dn-hart', patient: 'M. Evans', items: ['essix'] },
  { id: 'c-ng-6', day: '2027-01-15', dentist: 'dn-khan', patient: 'P. Ford', items: ['zc', 'zc'] },
  { id: 'c-ng-7', day: '2027-01-26', dentist: 'dn-hart', patient: 'J. Grant', items: ['ng'] },
  { id: 'c-ng-8', day: '2027-01-26', dentist: 'dn-khan', patient: 'K. Hill', items: ['emax', 'zc'] },
  { id: 'c-ng-9', day: '2027-01-26', dentist: 'dn-hart', patient: 'A. Irwin', items: ['essix'] },
];
function northgate(l: LabState, day: string) {
  for (const n of NORTHGATE.filter(x => x.day === day)) {
    M.arrive(l, { id: n.id, practiceId: 'pr-northgate', dentistId: n.dentist, patient: n.patient, scanner: 'iTero', items: n.items.map(p => ({ productId: p })) });
    M.accept(l, n.id); finish(l, n.id);
  }
  M.ship(l, NORTHGATE.filter(x => x.day === day).map(x => x.id), { choice: 'now' });
}
const at = (date: string) => (l: LabState) => { l.today = date; };

export const EVENTS: SimEvent[] = [
  // ── Simulation A · Northfield ──────────────────────────────────────────────
  { id: 'a-0104-patel', lab: 'northfield', date: '2027-01-04', title: 'iTero case from Dr Patel at Rodericks Leeds: implant crown UL6 and a Straumann abutment, due 13 Jan', result: 'Draft £414.53, plus postage at ship',
    run: l => { M.arrive(l, { id: 'c-patel-imp', practiceId: 'pr-rod-leeds', dentistId: 'dn-patel', patient: 'J. Morris', scanner: 'iTero', items: [{ orderType: 'iTero: Implant crown', teeth: 'UL6' }, { orderType: 'iTero: Abutment, Straumann', teeth: 'UL6' }], due: '2027-01-13' }); M.accept(l, 'c-patel-imp'); } },
  { id: 'a-0105-parkside', lab: 'northfield', date: '2027-01-05', title: "Medit cases from Parkside: Dr Patel's night guard, and Dr Cole's zirconia crown (she pays her own bills)", result: 'Two drafts, two payers',
    run: l => {
      M.arrive(l, { id: 'c-park-ng', practiceId: 'pr-parkside', dentistId: 'dn-patel', patient: 'H. Walsh', scanner: 'Medit', items: [{ orderType: 'Medit: Night guard' }], due: '2027-01-08' });
      M.arrive(l, { id: 'c-park-cole', practiceId: 'pr-parkside', dentistId: 'dn-cole', patient: 'B. Sutton', scanner: 'Medit', items: [{ orderType: 'Medit: Zirconia crown', teeth: 'LR6' }], due: '2027-01-08' });
      M.accept(l, 'c-park-ng'); M.accept(l, 'c-park-cole');
    } },
  { id: 'a-0105-northgate', lab: 'northfield', date: '2027-01-05', title: 'Northgate collects three cases (month-end account)', result: 'Lines join the January month-end invoice', run: l => northgate(l, '2027-01-05') },
  { id: 'a-0106-webb', lab: 'northfield', date: '2027-01-06', title: 'Dr Webb at Smile Genius Manchester: acrylic partial (NHS) and a zirconia crown, urgent 48h. Dr Patel sends a zirconia crown from Rodericks Leeds.', result: 'Webb flagged: £675 overdue against a £600 limit. Patel crown £119.00.',
    run: l => {
      M.arrive(l, { id: 'c-webb', practiceId: 'pr-manchester', dentistId: 'dn-webb', patient: 'G. Turner', scanner: 'iTero', items: [{ orderType: 'iTero: Partial denture, acrylic', kind: 'NHS' }, { orderType: 'iTero: Crown, zirconia', teeth: 'UR5' }], urgentLine: 1, due: '2027-01-08' });
      M.arrive(l, { id: 'c-patel-zc', practiceId: 'pr-rod-leeds', dentistId: 'dn-patel', patient: 'D. Hayes', scanner: 'iTero', items: [{ orderType: 'iTero: Crown, zirconia', teeth: 'LL6' }], due: '2027-01-12' });
      M.accept(l, 'c-webb'); M.accept(l, 'c-patel-zc');
      const imp = lineByProduct(l, 'c-patel-imp', 'imp'); M.doneNext(l, imp.id); M.doneNext(l, imp.id); M.sendToSupplier(l, imp.id, 's-createch');
    } },
  { id: 'a-0107-ship-parkside', lab: 'northfield', date: '2027-01-07', title: 'Both Parkside cases ship together: one shipment, two payers', result: 'INV-2418 Parkside £87.80 (postage once) · INV-2419 Dr Cole £125.00',
    run: l => { finish(l, 'c-park-ng'); finish(l, 'c-park-cole'); M.ship(l, ['c-park-ng', 'c-park-cole'], { choice: 'now' }); } },
  { id: 'a-0108-ship-webb', lab: 'northfield', date: '2027-01-08', title: 'Webb crown ships; the denture is at bite block (Stage 1 of 3, not ready)', result: 'INV-2420 £214.64, with £1.84 interest and the £40.00 fixed sum',
    run: l => { finish(l, 'c-webb', ['zc']); M.ship(l, ['c-webb'], { choice: 'now', lines: [lineByProduct(l, 'c-webb', 'zc').id] }); } },
  { id: 'a-0111-ship-patel', lab: 'northfield', date: '2027-01-11', title: "Patel crown ships. Createch hasn't sent the titanium back (due 11 Jan)", result: 'INV-2421 £126.80 · implant line At risk',
    run: l => { finish(l, 'c-patel-zc'); M.ship(l, ['c-patel-zc'], { choice: 'now' }); } },
  { id: 'a-0111-riverside', lab: 'northfield', date: '2027-01-11', title: '3Shape case from Riverside, Dr Lee: clear aligners', result: 'Plan £150.00 and batch £300.00 on the draft',
    run: l => { M.arrive(l, { id: 'c-lee', practiceId: 'pr-riverside', dentistId: 'dn-lee', patient: 'E. Price', scanner: '3Shape', items: [{ orderType: '3Shape: Clear aligner treatment plan' }, { orderType: '3Shape: Clear aligners' }] }); M.accept(l, 'c-lee'); } },
  { id: 'a-0112-back', lab: 'northfield', date: '2027-01-12', title: 'Titanium back from Createch. Webb denture goes out for the bite block (0%, no invoice)',
    run: l => {
      const imp = lineByProduct(l, 'c-patel-imp', 'imp'); M.markBack(l, imp.id, '2027-01-12');
      M.doneNext(l, lineByProduct(l, 'c-webb', 'acp').id); visit(l, 'c-webb', 'acp');
    } },
  { id: 'a-0113-ship-implant', lab: 'northfield', date: '2027-01-13', title: 'Implant crown finished; ships on its due date with the abutment', result: 'INV-2422 £422.33',
    run: l => { finish(l, 'c-patel-imp'); M.ship(l, ['c-patel-imp'], { choice: 'now' }); } },
  { id: 'a-0114-bill-plan', lab: 'northfield', date: '2027-01-14', title: 'Dr Lee approves the plan on WhatsApp; Sarah bills the plan with Bill now', result: 'INV-2423 Riverside (Dr Lee) £150.00',
    run: l => { M.billNow(l, 'c-lee', [lineByProduct(l, 'c-lee', 'plan').id]); } },
  { id: 'a-0115-northgate', lab: 'northfield', date: '2027-01-15', title: 'Northgate collects three more cases', run: l => northgate(l, '2027-01-15') },
  { id: 'a-0119-webb-tryin', lab: 'northfield', date: '2027-01-19', title: 'Webb denture goes out for the wax try-in (0%, no invoice)',
    run: l => { M.doneNext(l, lineByProduct(l, 'c-webb', 'acp').id); visit(l, 'c-webb', 'acp'); } },
  { id: 'a-0120-parkside-pays', lab: 'northfield', date: '2027-01-20', title: 'Parkside pays INV-2418 by bank transfer', result: 'INV-2418 paid',
    run: l => { const m = M.addMoneyIn(l, { amount: 87.8, payer: 'PARKSIDE DENTAL', ref: 'INV-2418' }); M.allocate(l, m.id); } },
  { id: 'a-0121-remake', lab: 'northfield', date: '2027-01-21', title: "Rodericks Leeds returns Dr Patel's crown: contacts too light. Shared fault.", result: 'Remake £119.00 × 50% = £59.50. INV-2421 stays.',
    run: l => { M.remake(l, lineByProduct(l, 'c-patel-zc', 'zc').id, 'shared', 0); } },
  { id: 'a-0122-ship-aligners', lab: 'northfield', date: '2027-01-22', title: 'Aligner batch 1 ships (the plan was already invoiced)', result: 'INV-2424 £307.80',
    run: l => { finish(l, 'c-lee', ['batch']); M.ship(l, ['c-lee'], { choice: 'now' }); } },
  { id: 'a-0125-ship-remake', lab: 'northfield', date: '2027-01-25', title: 'Remake ships, linked back to the original', result: 'INV-2425 £67.30',
    run: l => { finish(l, 'c-patel-zc'); M.ship(l, ['c-patel-zc'], { choice: 'now' }); } },
  { id: 'a-0126-northgate', lab: 'northfield', date: '2027-01-26', title: 'Northgate collects its last three January cases', run: l => northgate(l, '2027-01-26') },
  { id: 'a-0127-ship-denture', lab: 'northfield', date: '2027-01-27', title: "Webb denture finishes after two try-ins; the lab's clock paused while it was at the practice", result: 'Final stage bills 100%: INV-2426 £267.80',
    run: l => { finish(l, 'c-webb', ['acp']); visit(l, 'c-webb', 'acp'); } },
  { id: 'a-0129-month-end', lab: 'northfield', date: '2027-01-29', title: "Month end (last working day): Northgate's month-end invoice, then 48 statements; January closes", result: 'INV-2427 (14 lines, 9 cases) · ST-1201 to ST-1248',
    run: l => { M.monthEndRun(l, '2027-01', true); } },
  { id: 'a-0203-cn', lab: 'northfield', date: '2027-02-03', title: 'Parkside: night guard should have been £75.00 from 1 Jan. Credit note dated 29 Jan, January reopened, statement regenerated', result: 'CN-0040 £5.00 · ST-1249 replaces ST-1207 · £5.00 credit',
    run: l => {
      M.setListPrice(l, 'pl-parkside', 'ng', 75);
      const reason = 'Price correction for the January night guard';
      M.reopenMonth(l, '2027-01', reason);
      const inv = l.invoices.find(i => i.number === 'INV-2418')!;
      M.creditNote(l, { invoiceId: inv.id, lines: [{ desc: 'Night guard: £80.00 → £75.00 (price from 1 Jan)', qty: 1, price: 5, vat: 'exempt' }], reason: 'Price error', apply: 'invoice', at: '2027-01-29' });
      for (const ch of M.changedStatements(l, '2027-01')) M.regenerate(l, ch.st.id);
      M.closeMonth(l, '2027-01');
    } },
  { id: 'a-0208-money', lab: 'northfield', date: '2027-02-08', title: '£616.43 arrives from RODERICKS LEEDS', result: 'Equals the whole balance: INV-2421, INV-2422 and INV-2425 paid; one batch payment to Xero',
    run: l => { const m = M.addMoneyIn(l, { amount: 616.43, payer: 'RODERICKS LEEDS', ref: 'RODERICKS PAYMENT FEB' }); M.allocate(l, m.id); } },
  // Round 2 · Payments simulation. Six lines arrive from the Xero bank feed; none is allocated, so the user reconciles each.
  // What each should do (allocation order: invoice numbers → whole balance → one exact invoice → name / account number → oldest first):
  //  1. SMILE GENIUS MANCHESTER £214.64, ref "INV-2420" → payer by invoice number; rule "reference" → INV-2420 paid.
  //  2. RIVERSIDE DENTAL £150.00 → payer by name; rule "exact" → INV-2423 paid (Riverside also owes INV-2424 £307.80).
  //  3. RDL PAYMENTS LTD £307.80, ref "NF-0020 FEB" → payer by Riverside's account number; rule "exact" (or "balance" once line 2
  //     is allocated) → INV-2424 paid. The name means nothing; the account number finds the payer.
  //  4. NORTHGATE DENTAL PRACTICE £1,000.00, ref "ON ACCOUNT" → payer by name; rule "name" (oldest first) → INV-2427 (£1,820.00)
  //     part-paid £1,000.00, £820.00 left; or choose "keep as credit" → £1,000.00 on account.
  //  5. AMY COLE £200.00, ref "LAB FEB" → Dr Cole by name (she pays her own bills); rule "name" → INV-2419 £125.00 paid, £75.00 credit.
  //  6. BACS 0291 TRF £95.00 → nothing matches: waits on To do as money to allocate by hand (rule "unmatched").
  { id: 'a-0210-feed', lab: 'northfield', date: '2027-02-10', title: 'The Xero bank feed brings in six payments. Each waits for you to allocate it.', result: 'INV-2420 by its number · INV-2423 exact · INV-2424 by account number · Northgate part-pays INV-2427 · Dr Cole £75.00 credit · £95.00 BACS waits on To do',
    run: l => {
      const feed: { amount: number; payer: string; ref: string; bankRef: string }[] = [
        { amount: 214.64, payer: 'SMILE GENIUS MANCHESTER', ref: 'INV-2420', bankRef: 'FP SMILE GENIUS MANCH INV-2420 REF 99812' },
        { amount: 150, payer: 'RIVERSIDE DENTAL', ref: 'LAB PAYMENT', bankRef: 'BGC RIVERSIDE DENTAL LAB PAYMENT' },
        { amount: 307.8, payer: 'RDL PAYMENTS LTD', ref: 'NF-0020 FEB', bankRef: 'FP RDL PAYMENTS LTD NF-0020 FEB' },
        { amount: 1000, payer: 'NORTHGATE DENTAL PRACTICE', ref: 'ON ACCOUNT', bankRef: 'BACS NORTHGATE DENTAL PRACTICE ON ACCOUNT' },
        { amount: 200, payer: 'AMY COLE', ref: 'LAB FEB', bankRef: 'FP DR AMY COLE LAB FEB' },
        { amount: 95, payer: 'BACS 0291 TRF', ref: 'TRF 0291', bankRef: 'BACS 0291 TRF' },
      ];
      for (const f of feed) M.addMoneyIn(l, { ...f, via: 'Xero bank feed', at: '2027-02-10' });
    } },

  // ── Simulation B · Coastline ───────────────────────────────────────────────
  { id: 'b-0112-bookin', lab: 'coastline', date: '2027-01-12', title: 'Jess books in a paper case from Dr Shah at Harbour Dental: full upper denture (NHS) and a soft reline (private). 25 seconds.', result: 'Draft £280.00 (denture £210.00 split £42.00 / £63.00 / £105.00, reline £70.00)',
    run: l => { M.arrive(l, { id: 'c-shah', practiceId: 'pr-harbour', dentistId: 'dn-shah', patient: 'M. Fisher', input: 'impression', items: [{ productId: 'fud', kind: 'NHS' }, { productId: 'reline', kind: 'Private' }], due: '2027-01-28' }); M.accept(l, 'c-shah', 0, 'Jess Morgan'); } },
  { id: 'b-0113-seaview', lab: 'coastline', date: '2027-01-13', title: 'iTero scan from Seaview Dental, a practice not on the list: zirconia crown, due Saturday 23 Jan', result: 'Seaview created as New · due moves to Fri 22 Jan · draft £110.00',
    run: l => {
      M.arrive(l, { id: 'c-seaview', practiceName: 'Seaview Dental', dentistName: 'Dr Mills', patient: 'R. Knight', scanner: 'iTero', items: [{ orderType: 'iTero: Crown, zirconia', teeth: 'UR6' }], due: '2027-01-23' });
      M.accept(l, 'c-seaview');
      const ln = lineByProduct(l, 'c-seaview', 'zc'); M.doneNext(l, ln.id); M.doneNext(l, ln.id); M.sendToSupplier(l, ln.id, 's-createch');
    } },
  { id: 'b-0114-ship-visit1', lab: 'coastline', date: '2027-01-14', title: 'The soft reline ships with the bite blocks (visit 1)', result: 'INV-1001 Harbour £117.00, no VAT',
    run: l => { finish(l, 'c-shah', ['reline']); M.ship(l, ['c-shah'], { choice: 'now', lines: [lineByProduct(l, 'c-shah', 'reline').id, lineByProduct(l, 'c-shah', 'fud').id], by: 'Jess Morgan' }); } },
  { id: 'b-0115-oneill', lab: 'coastline', date: '2027-01-15', title: "Dr O'Neill (pays his own bills) sends a denture repair from Bay Smiles", result: 'Draft £45.00 to Dr O\'Neill',
    run: l => { M.arrive(l, { id: 'c-oneill', practiceId: 'pr-bay', dentistId: 'dn-oneill', patient: 'F. Doyle', scanner: 'Medit', items: [{ orderType: 'Medit: Denture repair' }] }); M.accept(l, 'c-oneill'); } },
  { id: 'b-0118-ship-repair', lab: 'coastline', date: '2027-01-18', title: "Repair ships; only Dr O'Neill pays in this shipment. Seaview's crown back from Createch.", result: 'INV-1002 Dr O\'Neill £50.00',
    run: l => { finish(l, 'c-oneill'); M.ship(l, ['c-oneill'], { choice: 'now', by: 'Jess Morgan' }); M.markBack(l, lineByProduct(l, 'c-seaview', 'zc').id, '2027-01-18'); } },
  { id: 'b-0121-ship-tryin', lab: 'coastline', date: '2027-01-21', title: 'Denture try-in (visit 2) ships', result: 'INV-1003 Harbour £68.00',
    run: l => { visit(l, 'c-shah', 'fud'); } },
  { id: 'b-0122-ship-seaview', lab: 'coastline', date: '2027-01-22', title: 'Seaview crown stained, glazed and shipped on its moved due date; no billing email, so the invoice prints with the case', result: 'INV-1004 Seaview £115.00',
    run: l => { finish(l, 'c-seaview'); M.ship(l, ['c-seaview'], { choice: 'now', by: 'Jess Morgan' }); } },
  { id: 'b-0128-ship-finish', lab: 'coastline', date: '2027-01-28', title: 'Denture finished, ships', result: 'INV-1005 Harbour £110.00',
    run: l => { visit(l, 'c-shah', 'fud'); } },
  { id: 'b-0129-month-end', lab: 'coastline', date: '2027-01-29', title: 'Month-end run: Harbour ST-1001 opens with £640.00 from before; Seaview by post', result: 'ST-1001: £640.00 + £295.00 = £935.00',
    run: l => { M.monthEndRun(l, '2027-01', true); } },
  { id: 'b-0205-csv', lab: 'coastline', date: '2027-02-05', title: '£640.00 arrives by BACS, reference "Dec". The owner uploads the bank statement CSV.', result: 'Allocates to the opening balance exactly; Harbour owes £295.00, none overdue',
    run: l => { const [m] = M.importCsv(l, [{ date: '2027-02-05', amount: 640, payer: 'HARBOUR DENTAL', ref: 'Dec' }]); M.allocate(l, m.id); } },
  { id: 'b-0301-xero', lab: 'coastline', date: '2027-03-01', title: 'Xero connected from 1 Mar: open invoices and their contacts posted', result: 'Numbering carries on from the portal',
    run: l => { M.connectXero(l, '2027-03-01'); } },
];

export const eventsOf = (lab: LabId) => EVENTS.filter(e => e.lab === lab);
export const eventById = (id: string) => EVENTS.find(e => e.id === id);
/** Play one event on a lab (sets the lab's day first). */
export function playEvent(l: LabState, e: SimEvent) { if (l.played.includes(e.id)) return; at(e.date)(l); e.run(l); l.played.push(e.id); }
/** The next event not yet played. */
export const nextEvent = (l: LabState) => eventsOf(l.id).find(e => !l.played.includes(e.id));
/** A fresh 'live' lab with every event up to and including `eventId` played ('end' plays all). */
export function playTo(lab: LabId, eventId: string): LabState {
  const l = buildLab(lab, 'live');
  for (const e of eventsOf(lab)) { playEvent(l, e); if (e.id === eventId) break; }
  return l;
}
/** A fresh lab positioned just BEFORE `eventId` (the walkthrough plays it with the user). */
export function playUntil(lab: LabId, eventId: string): LabState {
  const l = buildLab(lab, 'live');
  for (const e of eventsOf(lab)) { if (e.id === eventId) { l.today = e.date; break; } playEvent(l, e); }
  return l;
}
