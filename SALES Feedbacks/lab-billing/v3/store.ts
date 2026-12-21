import { useSyncExternalStore } from 'react';
import { addDays, daysBetween, endOfMonth, monthOf, prevMonth, round2, today } from '../format';

// ── Invoicing V3: the sandbox lab ("Demo Dental Lab") ────────────────────────
// V2's Billing follows the V3 scenario plan (9 Dec 2026):
//   • the invoice is born as a draft when the scan arrives, priced from the
//     right price list, and stays editable on the case until it is sent;
//   • marking a case Shipped asks one question: send now, later, or no invoice;
//   • money in is allocated here, oldest invoice first, then posted to Xero as
//     one batch payment;
//   • What's new runs four guided scenarios on this sandbox.
// Its own data, in this browser only. Nothing is emailed or posted anywhere.

export type Kind = 'NHS' | 'Private';
export type Stage = 'received' | 'accepted' | 'design' | 'mill' | 'qc' | 'shipped';
export const STAGES: { id: Stage; label: string }[] = [
  { id: 'received', label: 'Received' }, { id: 'accepted', label: 'Accepted' }, { id: 'design', label: 'Design' },
  { id: 'mill', label: 'Mill' }, { id: 'qc', label: 'QC' }, { id: 'shipped', label: 'Shipped' },
];

export interface Item { id: string; name: string; dept: string; priv: number; nhs: number | null; extra?: boolean; orderTypes?: string[]; /** VAT % charged on it (dental prostheses are exempt). */ vat: number }
/** An account's own prices. Only the items it lists differ; everything else comes from the main list. Several accounts can share one. */
export interface PriceList { id: string; name: string; prices: Record<string, number>; note?: string }
/** A billing email and what it receives. */
export interface Contact { address: string; invoices: boolean; statements: boolean }
export interface Note { at: string; by: string; text: string; remind?: string }
export interface Account {
  id: string; name: string; kind: 'practice' | 'dentist'; emails: Contact[];
  priceListId: string | null; billing: 'per-case' | 'month-end'; statement: 'practice' | 'dentist';
  /** Owed from before go-live (read from Xero at setup). */
  opening: number; credit: number; payerNames: string[]; notes: Note[];
  health: 'New' | 'Growing' | 'Steady' | 'Slowing' | 'Gone quiet';
  /** Billing address, printed on invoices and statements. */ address?: string[];
  /** Overdue limit for the practice (null = the lab default); and per dentist. */ limit?: number | null; dentistLimits?: Record<string, number>;
  /** Late payment charges paused for this account (a goodwill decision). */ lateOff?: boolean;
}
export interface Line { id: string; itemId: string | null; desc: string; qty: number; price: number; kind: Kind; source: string; extra?: boolean; by?: string; vat: number }
export interface Question { id: string; text: string; options: string[]; answer?: string }
export type InvStatus = 'draft' | 'ready' | 'sent' | 'part-paid' | 'paid' | 'credited' | 'void' | 'no-invoice' | 'month-end';
export interface Invoice {
  id: string; number: string | null; caseId: string; accountId: string; dentist: string; patient: string; what: string;
  scanner: string; stage: Stage; status: InvStatus; receivedAt: string; shippedAt: string | null; sentAt: string | null; dueAt: string | null;
  lines: Line[]; discount: { mode: 'amount' | 'percent'; value: number; reason: string; lineId?: string } | null;
  note: string; questions: Question[]; paid: number; disputed?: boolean; isNew?: boolean; noInvoiceReason?: string;
  /** Credit notes applied against this invoice. */ credited: number;
  payments: { at: string; amount: number; from: string }[];
  reissueOf?: string; reissuedAs?: string;
  timeline: { at: string; text: string }[];
  /** Raised by hand from an account (no case), or the lab's late-payment charges. */ manual?: boolean; late?: boolean;
  /** Late-payment interest already charged on this invoice, up to a date; the fixed sum once. */ lateCharged?: { to: string; interest: number }; compCharged?: boolean;
  /** Every late-payment charge made on this invoice: the period, the interest, the fixed sum, and the invoice it went on. */ lateLog?: LateEntry[];
}
export interface LateEntry { at: string; from: string; to: string; days: number; interest: number; comp: number; on: string }
/** A credit note: raised against a sent invoice, numbered, posted to Xero, emailed. */
export interface CreditNote {
  /** null: given on the account (or to one dentist), not against an invoice. */
  id: string; number: string; invoiceId: string | null; accountId: string; dentist: string; at: string;
  lines: { desc: string; qty: number; price: number; vat: number }[]; reason: string; note: string;
  /** Where the money goes: off this invoice, onto the account as credit, or back to them. */
  apply: 'invoice' | 'credit' | 'refund'; total: number;
}
export interface StRow { date: string; ref: string; desc: string; debit: number; credit: number; balance: number }
/** A statement for an account, or one dentist at it, over a month (or month to date). */
export interface Statement {
  id: string; number: string; accountId: string; dentist: string | null; kind: 'month-end' | 'month-to-date';
  from: string; to: string; at: string; opening: number; invoiced: number; credits: number; paid: number; closing: number;
  rows: StRow[]; aged: { current: number; d30: number; d60: number; d90: number };
  status: 'draft' | 'sent'; sentTo: string[];
}
export interface MoneyIn { id: string; at: string; amount: number; payer: string; ref: string; via: 'Revolut' | 'Recorded'; accountId: string | null; status: 'to-allocate' | 'allocated'; result?: { paid: string[]; part?: { number: string; amount: number }; credit: number } }
export interface ShipSettings { onShip: 'ask' | 'auto' | 'later'; showDiscount: boolean; showExtras: boolean; showNote: boolean; invoiceOn: 'shipped' | 'delivered' | 'completed'; staged: 'end' | 'each' }
/** Everything an invoice from the lab carries. */
export interface LabDetails {
  name: string; address: string[]; phone: string; email: string; contact: string; website: string; companyNo: string;
  /** Dental Appliance Manufacturers Audit Scheme registration. */ damas: string;
  /** MHRA registration as a manufacturer of custom-made devices. */ mhra: string;
  bankName: string; accountName: string; sortCode: string; accountNo: string; iban: string; bic: string;
}
/** Late Payment of Commercial Debts (Interest) Act 1998: statutory interest is the Bank of England base rate + 8% a year, plus a fixed sum per invoice (£40 / £70 / £100). */
export interface LateSettings { on: boolean; auto: boolean; baseRate: number; margin: number; afterDays: number; compensation: boolean }
/** Flag scans from practices or dentists whose overdue balance is over a limit. */
export interface LimitSettings { on: boolean; practice: number; dentist: number }
export interface Setup {
  business: boolean; vatNumber: string; bank: string; terms: number; prefix: string;
  xero: boolean; prices: boolean; matched: boolean; customers: boolean; goLive: string; chosenOnly: boolean;
  lab: LabDetails; late: LateSettings; limits: LimitSettings;
}
export type ScenarioN = 1 | 2 | 3 | 4 | 5 | 6;
export interface Tour { scenario: ScenarioN; step: number }
export interface V3State {
  v: number; live: boolean; setup: Setup; ship: ShipSettings;
  items: Item[]; lists: PriceList[]; accounts: Account[]; invoices: Invoice[]; moneyIn: MoneyIn[];
  creditNotes: CreditNote[]; statements: Statement[];
  next: number; nextCn: number; nextSt: number; xero: { at: string; text: string }[];
  /** Screen state the walkthroughs watch. */
  ui: { alloc: { paymentId: string; excluded: string[]; leftover: 'part' | 'credit' } | null; insightsBy: 'month' | 'service'; ship: string[] | null };
  tour: Tour | null;
}

const KEY = 'salesFeedbacks.invoicingV3';
const VERSION = 5;
export const ME = 'Vikas';
const listeners = new Set<() => void>();
let state: V3State | null = null;
let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;

function load(): V3State {
  try { const raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw) as V3State; if (s.v === VERSION) return s; } } catch { /* fresh */ }
  return seed();
}
export function getV3(): V3State { if (!state) state = load(); return state; }
function commit(next: V3State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* memory only */ }
  listeners.forEach(l => l());
}
function update(fn: (s: V3State) => void) { const s = structuredClone(getV3()); fn(s); commit(s); }
export function useV3(): V3State { return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, getV3); }

// ── Money ────────────────────────────────────────────────────────────────────
export const subtotal = (i: Pick<Invoice, 'lines'>) => round2(i.lines.reduce((n, l) => n + l.qty * l.price, 0));
export function discountOf(i: Pick<Invoice, 'lines' | 'discount'>) {
  const d = i.discount; if (!d) return 0;
  const base = d.lineId ? (() => { const l = i.lines.find(x => x.id === d.lineId); return l ? l.qty * l.price : 0; })() : subtotal(i);
  return round2(Math.min(base, d.mode === 'amount' ? d.value : base * d.value / 100));
}
/** A line after its share of the discount (a whole-invoice discount is shared pro rata). */
export function lineNet(i: Pick<Invoice, 'lines' | 'discount'>, l: Line) {
  const gross = l.qty * l.price; const d = discountOf(i); if (!d || !i.discount) return gross;
  if (i.discount.lineId) return i.discount.lineId === l.id ? gross - d : gross;
  const sub = subtotal(i); return sub ? gross - d * gross / sub : gross;
}
export const net = (i: Pick<Invoice, 'lines' | 'discount'>) => round2(subtotal(i) - discountOf(i));
export const vatOf = (i: Pick<Invoice, 'lines' | 'discount'>) => round2(i.lines.reduce((n, l) => n + lineNet(i, l) * (l.vat ?? 0) / 100, 0));
export const total = (i: Pick<Invoice, 'lines' | 'discount'>) => round2(net(i) + vatOf(i));
export const owedOn = (i: Invoice) => (['sent', 'part-paid'].includes(i.status) ? Math.max(0, round2(total(i) - i.paid - (i.credited ?? 0))) : 0);
/** Who gets what: the account's billing emails ticked for invoices or statements. */
export const sendTo = (a: Account | undefined, what: 'invoices' | 'statements') => (a?.emails ?? []).filter(e => e[what]).map(e => e.address);
export const dentistsOf = (s: V3State, accountId: string) => [...new Set(s.invoices.filter(i => i.accountId === accountId).map(i => i.dentist).filter(Boolean))].sort();
export const isOverdue = (i: Invoice, on = today()) => owedOn(i) > 0 && !!i.dueAt && i.dueAt < on;
export const account = (s: V3State, id: string) => s.accounts.find(a => a.id === id);
export const accountName = (s: V3State, id: string) => account(s, id)?.name ?? id;
export const owedBy = (s: V3State, id: string) => round2(s.invoices.filter(i => i.accountId === id).reduce((n, i) => n + owedOn(i), 0) + (account(s, id)?.opening ?? 0));
export const overdueBy = (s: V3State, id: string) => round2(s.invoices.filter(i => i.accountId === id && isOverdue(i)).reduce((n, i) => n + owedOn(i), 0));
export const overdueByDentist = (s: V3State, id: string, dentist: string) => round2(s.invoices.filter(i => i.accountId === id && i.dentist === dentist && isOverdue(i)).reduce((n, i) => n + owedOn(i), 0));
export const owedByDentist = (s: V3State, id: string, dentist: string) => round2(s.invoices.filter(i => i.accountId === id && i.dentist === dentist).reduce((n, i) => n + owedOn(i), 0));
export const limitFor = (s: V3State, a: Account | undefined) => (a?.limit ?? s.setup.limits.practice);
export const dentistLimitFor = (s: V3State, a: Account | undefined, dentist: string) => (a?.dentistLimits?.[dentist] ?? s.setup.limits.dentist);
/** Over the overdue limit? The practice first, then the dentist. */
export function overLimit(s: V3State, accountId: string, dentist?: string): { who: 'practice' | 'dentist'; overdue: number; limit: number } | null {
  if (!s.setup.limits.on) return null;
  const a = account(s, accountId); if (!a) return null;
  const od = overdueBy(s, accountId), lim = limitFor(s, a);
  if (lim > 0 && od > lim) return { who: 'practice', overdue: od, limit: lim };
  if (dentist) { const dod = overdueByDentist(s, accountId, dentist), dl = dentistLimitFor(s, a, dentist); if (dl > 0 && dod > dl) return { who: 'dentist', overdue: dod, limit: dl }; }
  return null;
}
/** The statutory fixed sum per late invoice. */
export const compensationFor = (debt: number) => (debt < 1000 ? 40 : debt < 10000 ? 70 : 100);
export interface LateFee { inv: Invoice; daysLate: number; from: string; to: string; days: number; interest: number; comp: number; paidOff: boolean; base: number }
const LATE_SRC = 'Late Payment Act';
/** Late-payment lines on an invoice. Interest is never charged on these (no interest on interest). */
export const lateLinesTotal = (i: Invoice) => round2(i.lines.filter(l => l.source.startsWith(LATE_SRC)).reduce((n, l) => n + l.qty * l.price, 0));
/** What the debt was on a day: the invoice less credits and payments made by then, less any late charges on it. */
function principalOn(i: Invoice, d: string) {
  const paid = i.payments.filter(p => p.at <= d).reduce((n, p) => n + p.amount, 0);
  return Math.max(0, round2(total(i) - (i.credited ?? 0) - paid - lateLinesTotal(i)));
}
/** Simple interest, per day, on the balance each day (payments in the period cut it from the day they land). */
function interestBetween(i: Invoice, from: string, to: string, rate: number) {
  const cuts = [...new Set(i.payments.map(p => p.at).filter(d => d > from && d < to))].sort();
  const pts = [from, ...cuts, to];
  let n = 0;
  for (let k = 0; k < pts.length - 1; k++) n += principalOn(i, pts[k]) * rate * daysBetween(pts[k], pts[k + 1]) / 365;
  return round2(n);
}
/**
 * Late-payment charges due on an account today, under the Late Payment of Commercial Debts (Interest) Act 1998:
 * - Interest runs from when the invoice became late (N days after it was issued) until it's paid, at base + margin a year,
 *   simple and per day, on what's still owed each day. Each charge covers the days since the last one, so nothing is charged twice.
 * - The fixed sum is once per invoice, the first time it's charged.
 * - Late-payment invoices (and late lines on other invoices) never earn interest or a fixed sum themselves.
 * - If the invoice is paid, interest stops that day; anything not yet charged up to then is still due once, then nothing more.
 */
export function lateFees(s: V3State, accountId: string, on = today()): LateFee[] {
  const L = s.setup.late; if (!L.on || account(s, accountId)?.lateOff) return [];
  const rate = (L.baseRate + L.margin) / 100;
  const out: LateFee[] = [];
  for (const i of s.invoices) {
    if (i.accountId !== accountId || i.late || !i.sentAt || !i.number || i.disputed || ['void', 'draft', 'ready'].includes(i.status)) continue;
    const start = addDays(i.sentAt, L.afterDays);
    if (start >= on) continue;
    const owed = owedOn(i);
    const lastPay = i.payments.length ? i.payments.map(p => p.at).sort().slice(-1)[0] : null;
    const paidOff = owed <= 0;
    const to = paidOff ? lastPay : on;
    if (!to || to <= start) continue; // paid on time
    const from = i.lateCharged?.to ?? start;
    const days = Math.max(0, daysBetween(from, to));
    const interest = days ? interestBetween(i, from, to, rate) : 0;
    const comp = L.compensation && !i.compCharged ? compensationFor(principalOn(i, start)) : 0;
    if (interest + comp > 0) out.push({ inv: i, daysLate: daysBetween(start, to), from, to, days, interest, comp, paidOff, base: principalOn(i, from) });
  }
  return out;
}
export const lateTotal = (f: LateFee[]) => round2(f.reduce((n, x) => n + x.interest + x.comp, 0));
function chargeLate(s: V3State, target: Invoice, fees: LateFee[]) {
  const L = s.setup.late; const pct = L.baseRate + L.margin;
  for (const f of fees) {
    const src = s.invoices.find(x => x.id === f.inv.id)!;
    const period = `${fmtD(f.from)}–${fmtD(f.to)}`;
    if (f.interest > 0) target.lines.push({ id: uid('ln'), itemId: null, desc: `Late payment interest: ${src.number}, £${f.base.toFixed(2)} × ${pct}% a year × ${f.days} days (${period}${f.paidOff ? ', to the day it was paid' : ''})`, qty: 1, price: f.interest, kind: 'Private', source: `${LATE_SRC}, added automatically`, extra: true, vat: 0 });
    if (f.comp > 0) target.lines.push({ id: uid('ln'), itemId: null, desc: `Late payment compensation: ${src.number} (fixed sum, once per invoice)`, qty: 1, price: f.comp, kind: 'Private', source: `${LATE_SRC}, added automatically`, extra: true, vat: 0 });
    src.lateCharged = { to: f.to, interest: round2((src.lateCharged?.interest ?? 0) + f.interest) };
    if (f.comp) src.compCharged = true;
    src.lateLog = [...(src.lateLog ?? []), { at: today(), from: f.from, to: f.to, days: f.days, interest: f.interest, comp: f.comp, on: target.id }];
    touch(src, `Late payment charges £${(f.interest + f.comp).toFixed(2)} (${period}) added to ${target.number ?? 'a late payment invoice'}`);
  }
}
const fmtD = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** Demo only: move an account's history back N days, as if that time had passed and nobody paid. */
export function passDays(accountId: string, n: number) {
  update(s => {
    const back = (d: string | null | undefined) => (d ? addDays(d, -n) : d);
    for (const i of s.invoices.filter(x => x.accountId === accountId)) {
      i.receivedAt = back(i.receivedAt)!; i.shippedAt = back(i.shippedAt) ?? null; i.sentAt = back(i.sentAt) ?? null; i.dueAt = back(i.dueAt) ?? null;
      i.payments.forEach(p => { p.at = back(p.at)!; }); i.timeline.forEach(t => { t.at = back(t.at)!; });
      if (i.lateCharged) i.lateCharged.to = back(i.lateCharged.to)!;
      i.lateLog?.forEach(e => { e.at = back(e.at)!; e.from = back(e.from)!; e.to = back(e.to)!; });
    }
    s.creditNotes.filter(c => c.accountId === accountId).forEach(c => { c.at = back(c.at)!; });
    s.statements.filter(x => x.accountId === accountId).forEach(x => { x.at = back(x.at)!; });
    const inv = s.invoices.find(x => x.accountId === accountId);
    if (inv) touch(inv, `Demo: ${n} days passed with nothing paid`);
  });
}
export function setLateOff(accountId: string, off: boolean) { update(s => { const a = account(s, accountId); if (a) a.lateOff = off; }); }
export const openQuestions = (i: Invoice) => i.questions.filter(q => !q.answer);
export const openFor = (s: V3State, accountId: string) => s.invoices.filter(i => i.accountId === accountId && owedOn(i) > 0).sort((a, b) => (a.sentAt ?? '').localeCompare(b.sentAt ?? '') || (a.number ?? '').localeCompare(b.number ?? ''));

// ── Pricing (the rule in "How a price is picked") ────────────────────────────
export function priceFor(s: V3State, accountId: string, itemId: string, kind: Kind): { price: number; source: string } {
  const item = s.items.find(i => i.id === itemId)!;
  const acc = account(s, accountId);
  const list = acc?.priceListId ? s.lists.find(l => l.id === acc.priceListId) : null;
  if (list && list.prices[itemId] != null && !(kind === 'NHS' && item.nhs != null)) return { price: list.prices[itemId], source: `From ${list.name}` };
  return { price: kind === 'NHS' && item.nhs != null ? item.nhs : item.priv, source: 'From main price list' };
}
function line(s: V3State, accountId: string, itemId: string, qty = 1, kind: Kind = 'Private', extra?: Partial<Line>): Line {
  const item = s.items.find(i => i.id === itemId)!;
  const p = priceFor(s, accountId, itemId, kind);
  return { id: uid('ln'), itemId, desc: item.name, qty, price: p.price, kind, source: item.extra ? 'Extra' : p.source, extra: item.extra, vat: item.vat, ...extra };
}

// ── Seed ─────────────────────────────────────────────────────────────────────
const ITEMS: Item[] = [
  { id: 'zr-crown', name: 'Zirconia crown', dept: 'Fixed', priv: 150, nhs: 92, orderTypes: ['iTero: Crown, zirconia', '3Shape: Crown – Zirconia'], vat: 0 },
  { id: 'emax-crown', name: 'E.max crown', dept: 'Fixed', priv: 160, nhs: null, orderTypes: ['iTero: Crown, e.max'], vat: 0 },
  { id: 'impl-crown', name: 'Implant crown (screw-retained)', dept: 'Fixed', priv: 320, nhs: null, orderTypes: ['Medit: Implant crown'], vat: 0 },
  { id: 'veneer', name: 'Porcelain veneer', dept: 'Fixed', priv: 185, nhs: null, vat: 0 },
  { id: 'model', name: 'Printed model', dept: 'Fixed', priv: 8, nhs: 8, orderTypes: ['iTero: Model'], vat: 0 },
  { id: 'denture', name: 'Full denture (per arch)', dept: 'Removable', priv: 420, nhs: 260, vat: 0 },
  { id: 'reline', name: 'Denture reline', dept: 'Removable', priv: 73, nhs: 55, vat: 0 },
  { id: 'nightguard', name: 'Night guard', dept: 'Ortho', priv: 95, nhs: null, vat: 0 },
  { id: 'retainer', name: 'Essix retainer', dept: 'Ortho', priv: 85, nhs: null, vat: 0 },
  { id: 'x-urgent', name: 'Urgent 48h', dept: 'Extras', priv: 25, nhs: null, extra: true, vat: 0 },
  { id: 'x-post', name: 'Collection or postage', dept: 'Extras', priv: 6.5, nhs: null, extra: true, vat: 20 },
  { id: 'x-design', name: 'Extra design round', dept: 'Extras', priv: 30, nhs: null, extra: true, vat: 0 },
];

export const LAB: LabDetails = {
  name: 'Demo Dental Lab Ltd', address: ['Unit 4, Fosse Way Business Park', 'Leicester', 'LE19 1WP'], phone: '0116 496 0321', email: 'accounts@demodentallab.co.uk',
  contact: 'Sarah Whitfield, Accounts Manager', website: 'demodentallab.co.uk', companyNo: '09284713', damas: 'DAMAS 2241', mhra: 'MHRA CA012345',
  bankName: 'Barclays Bank UK PLC', accountName: 'Demo Dental Lab Ltd', sortCode: '20-45-77', accountNo: '43819920', iban: 'GB33 BUKB 2045 7743 8199 20', bic: 'BUKBGB22',
};
export const bankLine = (l: LabDetails) => `${l.accountName} · ${l.sortCode} · ${l.accountNo}`;
const C = (address: string, invoices = true, statements = true): Contact => ({ address, invoices, statements });
const ACCS: [string, string, Partial<Account>][] = [
  ['acc-parkside', 'Parkside Dental', { priceListId: 'pl-parkside', emails: [C('accounts@parkside.co.uk'), C('manager@parkside.co.uk', false, true)], health: 'Steady' }],
  ['acc-hilltop', 'Hilltop Dental', { emails: [C('office@hilltopdental.co.uk'), C('bookkeeper@hilltop-accounts.co.uk', true, true)], payerNames: ['HILLTOP DENTAL LTD'], health: 'Steady' }],
  ['acc-riverside', 'Riverside Dental', { emails: [C('manager@riversidedental.co.uk')], statement: 'dentist', health: 'Slowing' }],
  ['acc-northgate', 'Northgate Dental', { emails: [C('accounts@northgate.dental')], billing: 'month-end', health: 'Growing' }],
  ['acc-oakwood', 'Oakwood Smiles', { emails: [], health: 'Slowing' }],
  ['acc-bridge', 'Bridge Street Dental', { emails: [C('hello@bridgestreet.co.uk')], priceListId: 'pl-groups', health: 'Steady' }],
  ['acc-meadow', 'Meadow Lane Dental', { emails: [C('fees@meadowlane.co.uk')], priceListId: 'pl-groups', health: 'Growing' }],
  ['acc-dr-cole', 'Dr Amy Cole (pays own bills)', { kind: 'dentist', emails: [C('amy.cole@me.com')], health: 'New' }],
  // Practices from the real case list, so the case page bills the right account.
  ['acc-sg-bristol', 'Smile Genius Bristol', { emails: [C('accounts@sg-bristol.co.uk'), C('practice.manager@sg-bristol.co.uk', false, true)], priceListId: 'pl-sg', health: 'Growing', statement: 'dentist' }],
  ['acc-sg-manchester', 'Smile Genius Manchester', { emails: [C('accounts@sg-manchester.co.uk')], priceListId: 'pl-sg', health: 'Slowing', dentistLimits: { 'Dr. Webb': 600 } }],
];
const ADDR: Record<string, string[]> = {
  'acc-parkside': ['12 Parkside Road', 'Nottingham', 'NG7 2BB'], 'acc-hilltop': ['Hilltop House, 3 Mill Lane', 'Derby', 'DE1 3AA'], 'acc-riverside': ['88 Riverside Walk', 'Leicester', 'LE2 7QT'],
  'acc-northgate': ['4 Northgate Street', 'Lincoln', 'LN2 1QS'], 'acc-oakwood': ['210 Oakwood Avenue', 'Coventry', 'CV3 5AB'], 'acc-bridge': ['1 Bridge Street', 'Loughborough', 'LE11 1NH'],
  'acc-meadow': ['Meadow Lane Surgery, 7 Meadow Lane', 'Northampton', 'NN1 3PJ'], 'acc-dr-cole': ['Flat 2, 19 Elm Grove', 'Leicester', 'LE3 0DA'],
  'acc-sg-bristol': ['Smile Genius Bristol, 40 Park Street', 'Bristol', 'BS1 5JG'], 'acc-sg-manchester': ['Smile Genius Manchester, 2 Deansgate', 'Manchester', 'M3 2BW'],
};

// Hilltop: 20 unpaid invoices from Oct and Nov, £73 to £185, £2,340 in all.
// The first nine (oldest) total £990.50, so £1,000 leaves £9.50 over.
const HILLTOP: [number, number][] = [
  [2322, 73], [2325, 120], [2327, 125], [2328, 88], [2330, 165], [2334, 96.5], [2339, 140], [2343, 110], [2351, 73],
  [2366, 185], [2371, 110], [2374, 125], [2379, 96], [2383, 140], [2388, 88], [2392, 120], [2396, 155.5], [2401, 73], [2405, 92], [2410, 165],
];
const PATIENTS = ['J. Morgan', 'S. Ali', 'R. Evans', 'K. Byrne', 'L. Novak', 'P. Grant', 'H. Osei', 'M. Reid', 'T. Kaur', 'D. Walsh', 'E. Hart', 'F. Lin', 'G. Shaw', 'A. Brook', 'C. Dunn', 'N. Ross', 'B. Price', 'Y. Chen', 'W. Lowe', 'Z. Hale'];

function inv(p: Partial<Invoice> & Pick<Invoice, 'caseId' | 'accountId' | 'dentist' | 'patient' | 'what' | 'lines' | 'status'>): Invoice {
  return { id: uid('inv'), number: null, scanner: 'iTero', stage: 'shipped', receivedAt: today(), shippedAt: null, sentAt: null, dueAt: null, discount: null, note: '', questions: [], paid: 0, credited: 0, payments: [], timeline: [], ...p };
}

export function seed(opts: { live?: boolean } = {}): V3State {
  const t = today();
  const s: V3State = {
    v: VERSION, live: opts.live ?? true,
    setup: { business: true, vatNumber: 'GB 284 1937 22', bank: 'Demo Dental Lab Ltd · 20-45-77 · 43819920', terms: 30, prefix: 'INV-', xero: true, prices: true, matched: true, customers: true, goLive: addDays(t, -40), chosenOnly: false,
      lab: { ...LAB }, late: { on: true, auto: true, baseRate: 4, margin: 8, afterDays: 30, compensation: true }, limits: { on: true, practice: 1500, dentist: 750 } },
    ship: { onShip: 'ask', showDiscount: true, showExtras: true, showNote: true, invoiceOn: 'shipped', staged: 'end' },
    items: ITEMS,
    lists: [
      { id: 'pl-parkside', name: 'Parkside price list', prices: { 'zr-crown': 165, 'emax-crown': 172, 'impl-crown': 335 }, note: 'Agreed March 2026' },
      { id: 'pl-sg', name: 'Smile Genius group prices', prices: { 'zr-crown': 140, 'emax-crown': 150, 'denture': 395, 'model': 6 }, note: 'Group agreement, Jan 2026' },
      { id: 'pl-groups', name: 'Group practices (5% off)', prices: { 'zr-crown': 142.5, 'emax-crown': 152, 'veneer': 175.75, 'denture': 399, 'nightguard': 90.25, 'retainer': 80.75 }, note: '5% off the main list on the main items' },
    ],
    accounts: ACCS.map(([id, name, p]) => ({ id, name, kind: 'practice', emails: [], priceListId: null, billing: 'per-case', statement: 'practice', opening: 0, credit: 0, payerNames: [name.toUpperCase()], notes: [], health: 'Steady', address: ADDR[id], ...p })),
    invoices: [], moneyIn: [], creditNotes: [], statements: [], next: 2418, nextCn: 40, nextSt: 1201, xero: [],
    ui: { alloc: null, insightsBy: 'month', ship: null }, tour: null,
  };
  if (!s.live) Object.assign(s.setup, { business: false, xero: false, prices: false, matched: false, customers: false, goLive: addDays(t, 1), vatNumber: '', bank: '' });
  const L = (acc: string, item: string, qty = 1, kind: Kind = 'Private') => line(s, acc, item, qty, kind);

  // Hilltop's 20 open invoices.
  HILLTOP.forEach(([n, amount], k) => {
    const sentAt = addDays(t, -68 + k * 2);
    s.invoices.push(inv({
      number: `INV-${n}`, caseId: `CASE-${2900 + k}`, accountId: 'acc-hilltop', dentist: k % 3 ? 'Dr Lee' : 'Dr Hughes', patient: PATIENTS[k], what: 'Crown and bridge work',
      lines: [{ id: uid('ln'), itemId: null, desc: amount === 73 ? 'Denture reline' : amount >= 160 ? 'Zirconia crown + model' : 'Crown and bridge work', qty: 1, price: amount, kind: 'Private', source: 'From main price list', vat: 0 }],
      status: 'sent', receivedAt: addDays(sentAt, -9), shippedAt: sentAt, sentAt, dueAt: addDays(sentAt, 30), disputed: n === 2330,
      timeline: [{ at: sentAt, text: `INV-${n} sent to office@hilltopdental.co.uk, posted to Xero` }],
    }));
  });
  // A few paid and owed invoices elsewhere, so the numbers and accounts table read true.
  const others: [string, string, string, number, number, number][] = [
    // account, dentist, item, qty, days ago sent, paid fraction
    ['acc-parkside', 'Dr Shah', 'zr-crown', 2, 40, 1], ['acc-parkside', 'Dr Shah', 'emax-crown', 1, 22, 0], ['acc-parkside', 'Dr Mills', 'model', 3, 12, 0],
    ['acc-riverside', 'Dr Okoro', 'zr-crown', 1, 35, 1], ['acc-riverside', 'Dr Patel', 'impl-crown', 1, 33, 1], ['acc-riverside', 'Dr Ahmed', 'nightguard', 1, 9, 0],
    ['acc-bridge', 'Dr Fox', 'denture', 1, 45, 0], ['acc-bridge', 'Dr Fox', 'reline', 1, 15, 0],
    ['acc-meadow', 'Dr Grey', 'veneer', 4, 6, 1], ['acc-meadow', 'Dr Grey', 'retainer', 2, 18, 0],
    ['acc-oakwood', 'Dr Iqbal', 'emax-crown', 2, 52, 0],
    ['acc-dr-cole', 'Dr Amy Cole', 'zr-crown', 1, 8, 0],
  ];
  others.forEach(([acc, dentist, item, qty, ago, frac], k) => {
    const sentAt = addDays(t, -ago);
    const lines = [L(acc, item, qty)];
    const i = inv({ number: `INV-${2360 + k * 4 + 1}`, caseId: `CASE-${3000 + k}`, accountId: acc, dentist, patient: PATIENTS[(k + 5) % 20], what: lines[0].desc, lines, status: frac ? 'paid' : 'sent', receivedAt: addDays(sentAt, -8), shippedAt: sentAt, sentAt, dueAt: addDays(sentAt, 30), timeline: [{ at: sentAt, text: 'Sent and posted to Xero' }] });
    i.paid = frac ? total(i) : 0;
    if (frac) i.payments.push({ at: addDays(sentAt, 12), amount: i.paid, from: 'bank transfer' });
    if (frac) i.timeline.push({ at: addDays(sentAt, 12), text: 'Paid (allocated in Smile Genius, batch payment in Xero)' });
    s.invoices.push(i);
  });

  // Smile Genius Manchester: Dr. Webb's three invoices are well overdue (over his £600 limit).
  ([[2352, 'zr-crown', 2, 50], [2356, 'denture', 1, 44], [2363, 'reline', 1, 38]] as const).forEach(([n, item, qty, ago], k) => {
    const sentAt = addDays(t, -ago); const lines = [L('acc-sg-manchester', item, qty)];
    s.invoices.push(inv({ number: `INV-${n}`, caseId: `CASE-${3200 + k}`, accountId: 'acc-sg-manchester', dentist: k === 2 ? 'Dr. Lowe' : 'Dr. Webb', patient: PATIENTS[(k + 7) % 20], what: lines[0].desc, lines, status: 'sent', receivedAt: addDays(sentAt, -8), shippedAt: sentAt, sentAt, dueAt: addDays(sentAt, 30), timeline: [{ at: sentAt, text: `INV-${n} sent to accounts@sg-manchester.co.uk, posted to Xero` }] }));
  });
  // Smile Genius Bristol: paid up.
  ([['Dr. Harper', 'zr-crown', 1, 26], ['Dr. Harper', 'emax-crown', 2, 14], ['Dr. Lin', 'retainer', 1, 11]] as const).forEach(([dentist, item, qty, ago], k) => {
    const sentAt = addDays(t, -ago); const lines = [L('acc-sg-bristol', item, qty)];
    const i = inv({ number: `INV-${2390 + k}`, caseId: `CASE-${3210 + k}`, accountId: 'acc-sg-bristol', dentist, patient: PATIENTS[(k + 2) % 20], what: lines[0].desc, lines, status: 'paid', receivedAt: addDays(sentAt, -8), shippedAt: sentAt, sentAt, dueAt: addDays(sentAt, 30), timeline: [{ at: sentAt, text: 'Sent and posted to Xero' }] });
    i.paid = total(i); i.payments.push({ at: addDays(sentAt, 9), amount: i.paid, from: 'bank transfer' }); i.timeline.push({ at: addDays(sentAt, 9), text: 'Paid (allocated in Smile Genius, batch payment in Xero)' });
    s.invoices.push(i);
  });
  // A new Hilltop scan today: Hilltop is over its overdue limit, so it's flagged on arrival.
  { const lines = [L('acc-hilltop', 'zr-crown', 1)];
    s.invoices.push(inv({ caseId: 'CASE-3120', accountId: 'acc-hilltop', dentist: 'Dr Lee', patient: 'R. Singh', what: lines[0].desc, lines, status: 'draft', stage: 'received', receivedAt: t, isNew: true, timeline: [{ at: t, text: 'Scan arrived. Draft invoice priced automatically' }] }));
    s.invoices[s.invoices.length - 1].timeline.push({ at: t, text: 'Flagged on arrival: Hilltop Dental is over its £1,500 overdue limit' }); }

  // Ready to send: shipped, Send later chosen.
  ([['acc-meadow', 'Dr Grey', 'veneer', 2], ['acc-bridge', 'Dr Fox', 'nightguard', 1], ['acc-parkside', 'Dr Mills', 'emax-crown', 1]] as const).forEach(([acc, dentist, item, qty], k) => {
    const lines = [L(acc, item, qty)];
    s.invoices.push(inv({ caseId: `CASE-${3090 + k}`, accountId: acc, dentist, patient: PATIENTS[(k + 11) % 20], what: lines[0].desc, lines, status: 'ready', receivedAt: addDays(t, -7), shippedAt: addDays(t, -1), timeline: [{ at: addDays(t, -1), text: `Shipped. ${ME} chose Send later` }] }));
  });

  // Drafts: cases in the lab, each already priced.
  const drafts: [string, string, string, Stage, Partial<Invoice>?, Line[]?][] = [
    ['acc-bridge', 'Dr Fox', 'zr-crown', 'design'],
    ['acc-meadow', 'Dr Grey', 'retainer', 'mill'],
    ['acc-northgate', 'Dr Rahman', 'emax-crown', 'qc'],
    ['acc-riverside', 'Dr Okoro', 'denture', 'accepted', { questions: [{ id: 'q-nhs', text: 'NHS or private? The order doesn\'t say. Dr Okoro\'s usual mix is 70% NHS.', options: ['NHS', 'Private'] }] }],
    ['acc-oakwood', 'Dr Iqbal', '', 'received', { scanner: 'Medit', what: 'Medit: Bruxism splint (hard)', questions: [{ id: 'q-map', text: 'New order type "Medit: Bruxism splint (hard)". Which price list item is it? Mapping it once fixes every waiting case.', options: ['Night guard', 'Essix retainer'] }] },
      [{ id: uid('ln'), itemId: null, desc: 'Medit: Bruxism splint (hard)', qty: 1, price: 0, kind: 'Private', source: 'Not mapped yet', vat: 0 }]],
    ['acc-northgate', 'Dr Rahman', 'zr-crown', 'qc'],
  ];
  drafts.forEach(([acc, dentist, item, stage, extra, lines], k) => {
    const ls = lines ?? [L(acc, item, 1, k === 3 ? 'NHS' : 'Private')];
    s.invoices.push(inv({ caseId: `CASE-${3100 + k}`, accountId: acc, dentist, patient: PATIENTS[(k + 3) % 20], what: ls[0].desc, lines: ls, status: 'draft', stage, receivedAt: addDays(t, -(6 - k)), timeline: [{ at: addDays(t, -(6 - k)), text: 'Scan arrived. Draft invoice priced automatically' }], ...extra }));
  });

  // Riverside's note history and Hilltop's £1,000.
  s.moneyIn.push({ id: 'mi-hilltop', at: t, amount: 1000, payer: 'HILLTOP DENTAL LTD', ref: 'HILLTOP DENTAL NOV', via: 'Revolut', accountId: 'acc-hilltop', status: 'to-allocate' });
  // Old balances read from Xero at setup: together £21,940 owed from before go-live... less what's on Smile Genius invoices.
  const onInvoices = s.invoices.reduce((n, i) => n + owedOn(i), 0);
  const fromBefore = Math.max(0, 21940 - onInvoices);
  const split: Record<string, number> = { 'acc-parkside': 0.3, 'acc-bridge': 0.25, 'acc-oakwood': 0.2, 'acc-meadow': 0.15, 'acc-riverside': 0.1 };
  s.accounts.forEach(a => { a.opening = round2(fromBefore * (split[a.id] ?? 0)); });

  // One credit note already raised: goodwill on Bridge Street's denture.
  const bridge = s.invoices.find(i => i.accountId === 'acc-bridge' && i.status === 'sent');
  if (bridge) {
    const at = addDays(bridge.sentAt!, 6);
    s.creditNotes.push({ id: uid('cn'), number: `CN-${String(s.nextCn++).padStart(4, '0')}`, invoiceId: bridge.id, accountId: bridge.accountId, dentist: bridge.dentist, at, lines: [{ desc: 'Goodwill: fitting appointment rebooked', qty: 1, price: 30, vat: 0 }], reason: 'Goodwill', note: '', apply: 'invoice', total: 30 });
    bridge.credited = 30; bridge.timeline.push({ at, text: `CN-0040 £30.00 credited against ${bridge.number} (goodwill), posted to Xero` });
  }
  // Past month-end statements, as they were sent.
  const m1 = prevMonth(monthOf(t)), m2 = prevMonth(m1);
  for (const ym of [m2, m1]) {
    for (const a of s.accounts) {
      const who = a.statement === 'dentist' ? dentistsOf(s, a.id) : [null];
      for (const d of who) {
        const st = buildStatement(s, a.id, d, `${ym}-01`, endOfMonth(`${ym}-01`), 'month-end');
        if (!st.rows.length && !st.opening) continue;
        st.status = 'sent'; st.at = st.to; st.sentTo = sendTo(a, 'statements'); s.statements.unshift(st);
      }
    }
  }
  return s;
}

/** On arrival: note on the case if the practice or dentist is over their overdue limit. */
function flagOnArrival(s: V3State, i: Invoice) {
  const o = overLimit(s, i.accountId, i.dentist);
  if (o) i.timeline.push({ at: today(), text: `Flagged on arrival: ${o.who === 'practice' ? accountName(s, i.accountId) : i.dentist} has £${o.overdue.toFixed(2)} overdue, over the £${o.limit.toFixed(0)} limit` });
}
/** The new Parkside case for Scenario 2: Dr Shah, iTero, zirconia crown UR6. */
function arriveParkside(s: V3State) {
  const lines = [line(s, 'acc-parkside', 'zr-crown'), line(s, 'acc-parkside', 'model')];
  lines[0].desc = 'Zirconia crown, UR6';
  s.invoices.unshift(inv({ caseId: 'CASE-3107', accountId: 'acc-parkside', dentist: 'Dr Shah', patient: 'E. Watson', what: 'Zirconia crown, UR6', lines, status: 'draft', stage: 'received', scanner: 'iTero', receivedAt: today(), isNew: true, timeline: [{ at: today(), text: 'iTero scan arrived. Draft invoice priced from Parkside price list' }] }));
}

// ── Actions ──────────────────────────────────────────────────────────────────
export function resetSandbox(scenario?: ScenarioN) {
  const s = seed({ live: scenario !== 1 });
  if (scenario === 2) arriveParkside(s);
  s.tour = scenario ? { scenario, step: 0 } : null;
  commit(s);
}
export function setTour(t: Tour | null) { update(s => { s.tour = t; }); }
export function setUi(patch: Partial<V3State['ui']>) { update(s => { Object.assign(s.ui, patch); }); }
export function simulateScan() { update(s => { s.invoices = s.invoices.filter(i => i.caseId !== 'CASE-3107'); arriveParkside(s); }); }

const touch = (i: Invoice, text: string) => i.timeline.push({ at: today(), text });
function edit(id: string, fn: (i: Invoice, s: V3State) => void) {
  update(s => { const i = s.invoices.find(x => x.id === id); if (i && ['draft', 'ready'].includes(i.status)) fn(i, s); });
}
export function setStage(id: string, stage: Stage) { update(s => { const i = s.invoices.find(x => x.id === id); if (i) { i.stage = stage; i.isNew = false; touch(i, `Stage: ${STAGES.find(x => x.id === stage)?.label}`); } }); }
export function addCharge(id: string, itemId: string) { edit(id, (i, s) => { const l = line(s, i.accountId, itemId, 1, 'Private', { by: ME }); i.lines.push(l); touch(i, `${ME} added ${l.desc}, £${l.price}`); }); }
export function addLine(id: string, itemId: string) { edit(id, (i, s) => { const l = line(s, i.accountId, itemId); i.lines.push(l); touch(i, `${ME} added ${l.desc}`); }); }
export function removeLine(id: string, lineId: string) { edit(id, i => { const l = i.lines.find(x => x.id === lineId); i.lines = i.lines.filter(x => x.id !== lineId); if (i.discount?.lineId === lineId) i.discount = null; if (l) touch(i, `${ME} removed ${l.desc}`); }); }
export function setQty(id: string, lineId: string, qty: number) { edit(id, i => { const l = i.lines.find(x => x.id === lineId); if (l) l.qty = Math.max(1, qty); }); }
export function setPrice(id: string, lineId: string, price: number, reason: string) {
  edit(id, i => { const l = i.lines.find(x => x.id === lineId); if (l) { l.price = price; l.source = `Typed by ${ME}${reason ? `: ${reason}` : ''}`; touch(i, `${ME} changed ${l.desc} to £${price}${reason ? ` (${reason})` : ''}`); } });
}
export function setKind(id: string, kind: Kind) {
  edit(id, (i, s) => { i.lines.forEach(l => { if (l.itemId && !l.extra && !l.source.startsWith('Typed')) { const p = priceFor(s, i.accountId, l.itemId, kind); l.price = p.price; l.source = p.source; } if (!l.extra) l.kind = kind; }); });
}
export function setDiscount(id: string, d: Invoice['discount']) { edit(id, i => { i.discount = d; touch(i, d ? `${ME} added a discount (${d.reason || 'no reason'})` : `${ME} removed the discount`); }); }
export function setNote(id: string, note: string) { edit(id, i => { i.note = note; }); }
export function setPayer(id: string, accountId: string) { edit(id, (i, s) => { i.accountId = accountId; i.lines.forEach(l => { if (l.itemId && !l.extra && !l.source.startsWith('Typed')) { const p = priceFor(s, accountId, l.itemId, l.kind); l.price = p.price; l.source = p.source; } }); touch(i, `Billed to ${accountName(s, accountId)}`); }); }
export function answer(id: string, qid: string, a: string) {
  edit(id, (i, s) => {
    const q = i.questions.find(x => x.id === qid); if (!q) return;
    q.answer = a;
    if (qid === 'q-nhs') { i.lines.forEach(l => { if (l.itemId && !l.extra) { const p = priceFor(s, i.accountId, l.itemId, a as Kind); l.kind = a as Kind; l.price = p.price; l.source = p.source; } }); }
    if (qid === 'q-map') {
      const item = s.items.find(x => x.name === a)!;
      if (!item.orderTypes?.includes(i.what)) item.orderTypes = [...(item.orderTypes ?? []), i.what];
      const p = priceFor(s, i.accountId, item.id, 'Private');
      i.lines = i.lines.map(l => (l.itemId ? l : { ...l, itemId: item.id, desc: item.name, price: p.price, source: `${p.source} (mapped from ${i.what})` }));
    }
    if (qid === 'q-design' && a.startsWith('Bill')) { const l = i.lines.find(x => x.itemId === 'zr-crown'); if (l) l.qty = 2; }
    touch(i, `${q.text.split('?')[0]}? ${a}`);
  });
}
export function simulateDesignChange(id: string) {
  edit(id, i => { if (i.questions.some(q => q.id === 'q-design')) return; i.questions.push({ id: 'q-design', text: 'The design has 2 units (UR6, UR7); the order says 1. Bill 2 units?', options: ['Bill 2 units', 'Keep 1 unit'] }); touch(i, 'Design differs from the order: question added to the draft'); });
}

// The ship prompt.
/** Settings › When a case ships decides whether the prompt opens at all. */
export function openShip(ids: string[] | null): 'prompt' | 'sent' | 'later' {
  const s = getV3();
  if (ids?.length && s.ship.onShip === 'later') { ship(ids, 'later'); return 'later'; }
  if (ids?.length && s.ship.onShip === 'auto' && s.invoices.filter(i => ids.includes(i.id)).every(i => !openQuestions(i).length)) { ship(ids, 'now'); return 'sent'; }
  setUi({ ship: ids });
  return 'prompt';
}
function send(s: V3State, i: Invoice, how: string) {
  const acc = account(s, i.accountId);
  i.number = `${s.setup.prefix}${s.next++}`;
  if (s.setup.late.on && s.setup.late.auto && !i.late) { const fees = lateFees(s, i.accountId); if (fees.length) { chargeLate(s, i, fees); touch(i, `Late payment charges £${lateTotal(fees).toFixed(2)} added automatically (${fees.length} overdue ${fees.length === 1 ? 'invoice' : 'invoices'})`); } }
  i.status = 'sent'; i.sentAt = today(); i.dueAt = addDays(today(), s.setup.terms); i.isNew = false;
  const to = sendTo(acc, 'invoices');
  touch(i, `${i.number} sent to ${to.length ? to.join(', ') : 'the practice (no billing email: printed with the case)'}, posted to Xero (${how})`);
  s.xero.unshift({ at: today(), text: `Invoice ${i.number} posted, ${acc?.name}, £${total(i).toFixed(2)}` });
}
export type ShipChoice = 'now' | 'later' | 'none';
/** Ship cases from the prompt. Returns the numbers sent. */
export function ship(ids: string[], choice: ShipChoice, reason = ''): string[] {
  const sent: string[] = [];
  update(s => {
    for (const id of ids) {
      const i = s.invoices.find(x => x.id === id); if (!i || !['draft', 'ready'].includes(i.status)) continue;
      i.stage = 'shipped'; i.shippedAt = i.shippedAt ?? today();
      const monthEnd = account(s, i.accountId)?.billing === 'month-end';
      if (choice === 'none') { i.status = 'no-invoice'; i.noInvoiceReason = reason; touch(i, `Shipped with no invoice: ${reason}`); continue; }
      if (monthEnd) { i.status = 'month-end'; touch(i, `Shipped. Added to ${accountName(s, i.accountId)}'s ${new Date().toLocaleDateString('en-GB', { month: 'long' })} invoice`); continue; }
      if (choice === 'later' || openQuestions(i).length) { i.status = 'ready'; touch(i, `Shipped. ${ME} chose Send later`); continue; }
      send(s, i, 'from the ship prompt'); sent.push(i.number!);
    }
    s.ui.ship = null;
  });
  return sent;
}
export function sendReady(ids: string[]): string[] {
  const sent: string[] = [];
  update(s => { for (const id of ids) { const i = s.invoices.find(x => x.id === id); if (i && i.status === 'ready' && !openQuestions(i).length) { send(s, i, 'from Ready to send'); sent.push(i.number!); } } });
  return sent;
}

// Payments.
export function recordPayment(accountId: string, amount: number, at: string, ref: string): string {
  const id = uid('mi');
  update(s => { s.moneyIn.unshift({ id, at, amount, payer: accountName(s, accountId).toUpperCase(), ref, via: 'Recorded', accountId, status: 'to-allocate' }); });
  return id;
}
export function setPaymentAccount(paymentId: string, accountId: string) {
  update(s => { const m = s.moneyIn.find(x => x.id === paymentId); const a = account(s, accountId); if (m && a) { m.accountId = accountId; if (!a.payerNames.includes(m.payer)) a.payerNames.push(m.payer); } });
}
export function simulateMoneyIn(kind: 'known' | 'unknown') {
  update(s => {
    if (kind === 'known') s.moneyIn.unshift({ id: uid('mi'), at: today(), amount: 264, payer: 'BRIDGE STREET DENTAL', ref: 'INV-2389', via: 'Revolut', accountId: 'acc-bridge', status: 'to-allocate' });
    else s.moneyIn.unshift({ id: uid('mi'), at: today(), amount: 240, payer: 'R PATEL PERSONAL', ref: 'LAB FEES', via: 'Revolut', accountId: null, status: 'to-allocate' });
  });
}
export function duplicateOf(s: V3State, m: MoneyIn) {
  return s.moneyIn.find(o => o.id !== m.id && o.amount === m.amount && o.payer === m.payer && Math.abs(new Date(o.at).getTime() - new Date(m.at).getTime()) <= 7 * 86_400_000);
}

/** Which invoices the money ticks first: the reference's numbers, an exact match, else oldest first. */
export function plan(s: V3State, m: MoneyIn, excluded: string[], leftover: 'part' | 'credit') {
  const open = openFor(s, m.accountId ?? '');
  const named = open.filter(i => i.number && m.ref.toUpperCase().includes(i.number));
  const owed = round2(open.reduce((n, i) => n + owedOn(i), 0));
  const rule = named.length ? 'reference' : Math.abs(owed - m.amount) < 0.005 ? 'balance' : open.some(i => Math.abs(owedOn(i) - m.amount) < 0.005) ? 'exact' : 'oldest';
  const order = rule === 'reference' ? [...named, ...open.filter(i => !named.includes(i))] : rule === 'exact' ? [...open.filter(i => Math.abs(owedOn(i) - m.amount) < 0.005).slice(0, 1), ...open.filter(i => Math.abs(owedOn(i) - m.amount) >= 0.005)] : open;
  let left = m.amount;
  const rows = open.map(i => ({ inv: i, include: !excluded.includes(i.id), pays: 0, after: 'owed' as 'paid' | 'part' | 'owed' }));
  for (const i of order) {
    const r = rows.find(x => x.inv.id === i.id)!;
    if (!r.include || left <= 0.004) continue;
    const due = owedOn(i);
    if (left >= due - 0.004) { r.pays = due; r.after = 'paid'; left = round2(left - due); continue; }
    if (leftover === 'part') { r.pays = round2(left); r.after = 'part'; left = 0; }
    break;
  }
  return { rows, left: round2(left), rule };
}
export function allocate(paymentId: string) {
  let summary = '';
  update(s => {
    const m = s.moneyIn.find(x => x.id === paymentId); const a = s.ui.alloc;
    if (!m || !a || !m.accountId) return;
    const p = plan(s, m, a.excluded, a.leftover);
    const paidNums: string[] = []; let part: { number: string; amount: number } | undefined;
    for (const r of p.rows) {
      if (!r.pays) continue;
      const i = s.invoices.find(x => x.id === r.inv.id)!;
      i.paid = round2(i.paid + r.pays); i.status = r.after === 'paid' ? 'paid' : 'part-paid';
      i.payments.push({ at: m.at, amount: r.pays, from: m.payer });
      touch(i, `${r.after === 'paid' ? 'Paid' : `Part-paid £${r.pays.toFixed(2)}`} from ${m.payer} £${m.amount.toFixed(2)}`);
      if (r.after === 'paid') paidNums.push(i.number!); else part = { number: i.number!, amount: r.pays };
    }
    const acc = account(s, m.accountId)!;
    if (p.left > 0) acc.credit = round2(acc.credit + p.left);
    m.status = 'allocated'; m.result = { paid: paidNums, part, credit: p.left };
    s.xero.unshift({ at: today(), text: `Batch payment £${m.amount.toFixed(2)} posted against ${paidNums.length + (part ? 1 : 0)} invoices (${acc.name}). Bank line ready to match` });
    summary = `${paidNums.length} paid${part ? ', 1 part-paid' : ''}`;
  });
  return summary;
}

// Accounts and notes.
export function updateAccount(id: string, patch: Partial<Account>) { update(s => { const a = account(s, id); if (a) Object.assign(a, patch); }); }
export function addNote(id: string, text: string, remind?: string) { update(s => { account(s, id)?.notes.unshift({ at: today(), by: ME, text, remind }); }); }
export function updateShip(patch: Partial<ShipSettings>) { update(s => { Object.assign(s.ship, patch); }); }
export function updatePrice(itemId: string, priv: number) { update(s => { const i = s.items.find(x => x.id === itemId); if (i) i.priv = priv; }); }

// Setup (Scenario 1).
export function updateSetup(patch: Partial<Setup>) { update(s => { Object.assign(s.setup, patch); }); }
export function goLive() { update(s => { s.live = true; s.setup.goLive = s.setup.goLive || today(); }); }

// ── Lines: custom charges and VAT ────────────────────────────────────────────
export function addCustomLine(id: string, desc: string, price: number, vat: number) {
  edit(id, i => { i.lines.push({ id: uid('ln'), itemId: null, desc, qty: 1, price, kind: 'Private', source: `Typed by ${ME}`, extra: true, by: ME, vat }); touch(i, `${ME} added ${desc}, £${price.toFixed(2)}${vat ? ` + ${vat}% VAT` : ''}`); });
}
/** VAT on one line, or on every line (lineId null). */
export function setVat(id: string, lineId: string | null, pct: number) {
  edit(id, i => { i.lines.forEach(l => { if (!lineId || l.id === lineId) l.vat = pct; }); touch(i, lineId ? `${ME} set VAT on ${i.lines.find(l => l.id === lineId)?.desc} to ${pct}%` : `${ME} set VAT on every line to ${pct}%`); });
}

// ── Credit notes, void and reissue ───────────────────────────────────────────
/** What a credit note can still take from an invoice: its total less earlier credit notes. */
export const creditable = (s: V3State, i: Invoice) => round2(total(i) - s.creditNotes.filter(c => c.invoiceId === i.id).reduce((n, c) => n + c.total, 0));
export function createCreditNote(input: { invoiceId: string; lines: CreditNote['lines']; reason: string; note: string; apply: CreditNote['apply'] }): string | null {
  let number: string | null = null;
  update(s => {
    const i = s.invoices.find(x => x.id === input.invoiceId); if (!i || !i.number) return;
    const amount = round2(input.lines.reduce((n, l) => n + l.qty * l.price * (1 + l.vat / 100), 0));
    if (amount <= 0 || amount > creditable(s, i) + 0.004) return;
    number = `CN-${String(s.nextCn++).padStart(4, '0')}`;
    s.creditNotes.unshift({ id: uid('cn'), number, invoiceId: i.id, accountId: i.accountId, dentist: i.dentist, at: today(), lines: input.lines, reason: input.reason, note: input.note, apply: input.apply, total: amount });
    const acc = account(s, i.accountId);
    if (input.apply === 'invoice') {
      const off = Math.min(amount, round2(total(i) - i.paid - i.credited));
      i.credited = round2(i.credited + off);
      const extra = round2(amount - off); if (extra > 0 && acc) acc.credit = round2(acc.credit + extra);
    } else if (input.apply === 'credit' && acc) acc.credit = round2(acc.credit + amount);
    if (round2(total(i) - i.paid - i.credited) <= 0.004 && i.status !== 'paid') i.status = i.paid > 0 ? 'paid' : 'credited';
    touch(i, `${number} ${input.apply === 'refund' ? 'refund' : 'credit'} £${amount.toFixed(2)} (${input.reason})${input.apply === 'invoice' ? ' taken off this invoice' : input.apply === 'credit' ? ` kept as credit on ${acc?.name}` : ', refunded by bank transfer'}. Emailed to ${sendTo(acc, 'invoices').join(', ') || 'the practice'}, posted to Xero`);
    s.xero.unshift({ at: today(), text: `Credit note ${number} posted, ${acc?.name}, £${amount.toFixed(2)}${input.apply === 'invoice' ? `, allocated to ${i.number}` : input.apply === 'refund' ? ', refund recorded' : ', left as account credit'}` });
  });
  return number;
}
/** Void a sent invoice (nothing paid or credited) and open a copy as a draft. Returns the draft's id. */
export function voidAndReissue(id: string): string | null {
  let draft: string | null = null;
  update(s => {
    const i = s.invoices.find(x => x.id === id); if (!i || i.paid > 0 || i.credited > 0 || !['sent', 'part-paid'].includes(i.status)) return;
    const copy: Invoice = { ...structuredClone(i), id: uid('inv'), number: null, status: 'ready', sentAt: null, dueAt: null, paid: 0, credited: 0, payments: [], reissueOf: i.id, timeline: [{ at: today(), text: `Reissue of ${i.number}, opened as a draft. Change it, then send` }] };
    i.status = 'void'; i.reissuedAs = copy.id; touch(i, `${ME} voided ${i.number} to reissue it. Voided in Xero too`);
    s.xero.unshift({ at: today(), text: `Invoice ${i.number} voided (${accountName(s, i.accountId)})` });
    s.invoices.unshift(copy); draft = copy.id;
  });
  return draft;
}

// ── Statements ───────────────────────────────────────────────────────────────
/** Everything that moved an account's (or one dentist's) balance, oldest first. */
function movements(s: V3State, accountId: string, dentist: string | null) {
  const out: { date: string; ref: string; desc: string; debit: number; credit: number }[] = [];
  for (const i of s.invoices) {
    if (i.accountId !== accountId || (dentist && i.dentist !== dentist) || !i.number || !i.sentAt) continue;
    out.push({ date: i.sentAt, ref: i.number, desc: `Invoice · ${i.patient}${dentist ? '' : ` · ${i.dentist}`}`, debit: total(i), credit: 0 });
    if (i.status === 'void') out.push({ date: i.timeline.find(t => t.text.includes('voided'))?.at ?? i.sentAt, ref: i.number, desc: 'Voided (reissued)', debit: 0, credit: total(i) });
    for (const p of i.payments) out.push({ date: p.at, ref: 'Payment', desc: `Received, ${p.from} → ${i.number}`, debit: 0, credit: p.amount });
  }
  for (const c of s.creditNotes) {
    if (c.accountId !== accountId || (dentist && c.dentist !== dentist)) continue;
    const inv = c.invoiceId ? s.invoices.find(i => i.id === c.invoiceId) : null;
    out.push({ date: c.at, ref: c.number, desc: `Credit note · ${c.reason} (${inv ? inv.number : c.dentist ? `on account, ${c.dentist}` : 'on account'})`, debit: 0, credit: c.total });
    if (c.apply === 'refund') out.push({ date: c.at, ref: 'Refund', desc: `Refund paid for ${c.number}`, debit: c.total, credit: 0 });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
export function buildStatement(s: V3State, accountId: string, dentist: string | null, from: string, to: string, kind: Statement['kind']): Statement {
  const acc = account(s, accountId);
  const mv = movements(s, accountId, dentist);
  const before = mv.filter(m => m.date < from).reduce((n, m) => n + m.debit - m.credit, 0);
  const opening = round2((dentist ? 0 : acc?.opening ?? 0) + before);
  let bal = opening;
  const rows = mv.filter(m => m.date >= from && m.date <= to).map(m => { bal = round2(bal + m.debit - m.credit); return { ...m, balance: bal }; });
  const sum = (k: 'debit' | 'credit', f: (r: StRow) => boolean) => round2(rows.filter(f).reduce((n, r) => n + r[k], 0));
  const aged = { current: 0, d30: 0, d60: 0, d90: 0 };
  for (const i of s.invoices) {
    if (i.accountId !== accountId || (dentist && i.dentist !== dentist) || !i.sentAt || i.sentAt > to) continue;
    const o = owedOn(i); if (!o) continue;
    const age = Math.round((new Date(to).getTime() - new Date(i.dueAt ?? i.sentAt).getTime()) / 86_400_000);
    if (age <= 0) aged.current += o; else if (age <= 30) aged.d30 += o; else if (age <= 60) aged.d60 += o; else aged.d90 += o;
  }
  (Object.keys(aged) as (keyof typeof aged)[]).forEach(k => { aged[k] = round2(aged[k]); });
  return {
    id: uid('st'), number: '', accountId, dentist, kind, from, to, at: today(), opening,
    invoiced: sum('debit', r => r.ref !== 'Refund'), credits: sum('credit', r => r.ref !== 'Payment'), paid: sum('credit', r => r.ref === 'Payment'),
    closing: rows.length ? rows[rows.length - 1].balance : opening, rows, aged, status: 'draft', sentTo: [],
  };
}
/** The periods a statement can cover: this month so far, then the last six whole months. */
export function statementPeriods(on = today()) {
  const out: { key: string; label: string; from: string; to: string; kind: Statement['kind'] }[] = [];
  const ym = monthOf(on);
  out.push({ key: `${ym}-mtd`, label: `Month to date (1–${Number(on.slice(8))} ${new Date(on).toLocaleDateString('en-GB', { month: 'short' })})`, from: `${ym}-01`, to: on, kind: 'month-to-date' });
  let m = ym;
  for (let k = 0; k < 6; k++) { m = prevMonth(m); out.push({ key: m, label: `${new Date(`${m}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} (month end)`, from: `${m}-01`, to: endOfMonth(`${m}-01`), kind: 'month-end' }); }
  return out;
}
/** Prepare (and keep) a statement. Returns its id. */
export function prepareStatement(accountId: string, dentist: string | null, periodKey: string): string {
  const p = statementPeriods().find(x => x.key === periodKey)!;
  let id = '';
  update(s => { const st = buildStatement(s, accountId, dentist, p.from, p.to, p.kind); st.number = `ST-${s.nextSt++}`; id = st.id; s.statements.unshift(st); });
  return id;
}
export function sendStatement(id: string): string[] {
  let to: string[] = [];
  update(s => { const st = s.statements.find(x => x.id === id); const a = st && account(s, st.accountId); if (!st || !a) return; to = sendTo(a, 'statements'); st.status = 'sent'; st.sentTo = to; st.at = today(); });
  return to;
}
/** Month-end run: one statement per account, or per dentist where the account wants that. */
export function prepareMonthEnd(periodKey: string, send: boolean): number {
  const p = statementPeriods().find(x => x.key === periodKey)!;
  let n = 0;
  update(s => {
    for (const a of s.accounts) {
      for (const d of a.statement === 'dentist' ? dentistsOf(s, a.id) : [null]) {
        const st = buildStatement(s, a.id, d, p.from, p.to, p.kind);
        if (!st.rows.length && !st.closing) continue;
        st.number = `ST-${s.nextSt++}`;
        if (send) { st.status = 'sent'; st.sentTo = sendTo(a, 'statements'); }
        s.statements.unshift(st); n++;
      }
    }
  });
  return n;
}

// ── Price lists: one main list, optional lists for accounts ─────────────────
export function updateItem(itemId: string, patch: Partial<Pick<Item, 'priv' | 'nhs' | 'vat' | 'name'>>) { update(s => { const i = s.items.find(x => x.id === itemId); if (i) Object.assign(i, patch); }); }
export function createList(name: string, accountIds: string[], from: { mode: 'blank' | 'percent' | 'copy'; pct?: number; copyId?: string }): string {
  const id = uid('pl');
  update(s => {
    const prices: Record<string, number> = {};
    if (from.mode === 'percent' && from.pct) s.items.filter(i => !i.extra).forEach(i => { prices[i.id] = round2(i.priv * (1 - from.pct! / 100)); });
    if (from.mode === 'copy') Object.assign(prices, s.lists.find(l => l.id === from.copyId)?.prices ?? {});
    s.lists.push({ id, name, prices, note: from.mode === 'percent' ? `${from.pct}% off the main list` : from.mode === 'copy' ? `Copied from ${s.lists.find(l => l.id === from.copyId)?.name}` : undefined });
    accountIds.forEach(a => { const acc = account(s, a); if (acc) acc.priceListId = id; });
  });
  return id;
}
export function setListPrice(listId: string, itemId: string, price: number | null) {
  update(s => { const l = s.lists.find(x => x.id === listId); if (!l) return; if (price == null) delete l.prices[itemId]; else l.prices[itemId] = price; });
}
export function renameList(listId: string, name: string) { update(s => { const l = s.lists.find(x => x.id === listId); if (l) l.name = name; }); }
export function deleteList(listId: string) { update(s => { s.lists = s.lists.filter(l => l.id !== listId); s.accounts.forEach(a => { if (a.priceListId === listId) a.priceListId = null; }); }); }
export function setContacts(accountId: string, emails: Contact[]) { update(s => { const a = account(s, accountId); if (a) a.emails = emails; }); }

// ── Invoices for real cases (the case page's Billing tab in V2) ──────────────
export interface RealCase { id: string; practice: string; dentist: string; patient: string; status: string; createdAt: string; scanner: string; services: { name: string; orderType?: string }[] }
const MAP: [RegExp, string][] = [[/implant/i, 'impl-crown'], [/e\.?max/i, 'emax-crown'], [/veneer/i, 'veneer'], [/crown|bridge|zirconia|onlay|inlay/i, 'zr-crown'], [/reline/i, 'reline'], [/denture/i, 'denture'], [/night ?guard|splint|bruxism/i, 'nightguard'], [/retainer|aligner|essix/i, 'retainer'], [/model/i, 'model']];
const STAGE: Record<string, Stage> = { new: 'received', submitted: 'received', 'sent-for-review': 'accepted', 'in-production': 'design', refinement: 'design', 'quality-check': 'qc', 'on-hold': 'accepted', shipped: 'shipped', delivered: 'shipped', completed: 'shipped' };
/** The case's draft invoice, created (and priced) the first time the case is opened. */
/** Case dates come as ISO or "29-Jun-2026"; anything else falls back to today. */
function isoDate(v: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = new Date(v.replace(/-/g, ' '));
  return isNaN(d.getTime()) ? today() : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function ensureCaseInvoice(c: RealCase): string {
  const have = getV3().invoices.find(i => i.caseId === c.id && i.status !== 'void');
  if (have) return have.id;
  const id = uid('inv');
  update(s => {
    let acc = s.accounts.find(a => a.name.toLowerCase() === c.practice.toLowerCase());
    if (!acc) { acc = { id: `acc-${c.practice.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: c.practice, kind: 'practice', emails: [], priceListId: null, billing: 'per-case', statement: 'practice', opening: 0, credit: 0, payerNames: [c.practice.toUpperCase()], notes: [], health: 'New' }; s.accounts.push(acc); }
    const lines: Line[] = []; const questions: Question[] = [];
    for (const sv of c.services) {
      const kind: Kind = /nhs/i.test(sv.orderType ?? '') ? 'NHS' : 'Private';
      const hit = MAP.find(([re]) => re.test(sv.name));
      if (hit) { const l = line(s, acc.id, hit[1], 1, kind); l.desc = sv.name; lines.push(l); }
      else { lines.push({ id: uid('ln'), itemId: null, desc: sv.name, qty: 1, price: 0, kind, source: 'Not mapped yet', vat: 0 }); questions.push({ id: 'q-map', text: `"${sv.name}" isn't on the price list yet. Which item is it?`, options: ['Night guard', 'Essix retainer'] }); }
    }
    const stage = STAGE[c.status] ?? 'received';
    const shipped = stage === 'shipped';
    s.invoices.unshift({ ...inv({ caseId: c.id, accountId: acc.id, dentist: c.dentist, patient: c.patient, what: c.services.map(x => x.name).join(', '), lines, status: shipped ? 'ready' : 'draft', stage, scanner: c.scanner, receivedAt: isoDate(c.createdAt), shippedAt: shipped ? today() : null, questions, timeline: [{ at: isoDate(c.createdAt), text: `Case received. Draft invoice priced from ${acc.priceListId ? s.lists.find(l => l.id === acc!.priceListId)?.name : 'the main price list'}` }] }), id });
    flagOnArrival(s, s.invoices[0]);
  });
  return id;
}

// ── Round 3: account credit notes, manual invoices, per-line NHS/private, settings ──
/** A credit note given on the account (optionally for one dentist), not against an invoice. */
export function createAccountCredit(input: { accountId: string; dentist: string | null; lines: CreditNote['lines']; reason: string; note: string; apply: 'credit' | 'refund' }): string | null {
  let number: string | null = null;
  update(s => {
    const acc = account(s, input.accountId); if (!acc) return;
    const amount = round2(input.lines.reduce((n, l) => n + l.qty * l.price * (1 + l.vat / 100), 0)); if (amount <= 0) return;
    number = `CN-${String(s.nextCn++).padStart(4, '0')}`;
    s.creditNotes.unshift({ id: uid('cn'), number, invoiceId: null, accountId: acc.id, dentist: input.dentist ?? '', at: today(), lines: input.lines, reason: input.reason, note: input.note, apply: input.apply, total: amount });
    if (input.apply === 'credit') acc.credit = round2(acc.credit + amount);
    acc.notes.unshift({ at: today(), by: ME, text: `${number}: £${amount.toFixed(2)} ${input.apply === 'credit' ? 'credit on the account' : 'refunded'}${input.dentist ? ` for ${input.dentist}` : ''} (${input.reason})` });
    s.xero.unshift({ at: today(), text: `Credit note ${number} posted, ${acc.name}${input.dentist ? ` (${input.dentist})` : ''}, £${amount.toFixed(2)}, ${input.apply === 'credit' ? 'left as account credit' : 'refund recorded'}` });
  });
  return number;
}
/** A new invoice raised by hand from an account (work without a case, a one-off charge). Returns its id. */
export function newInvoice(accountId: string, dentist: string): string {
  const id = uid('inv');
  update(s => { s.invoices.unshift({ ...inv({ caseId: '', accountId, dentist, patient: '', what: 'Invoice raised by hand', lines: [], status: 'ready', stage: 'shipped', manual: true, timeline: [{ at: today(), text: `${ME} started an invoice by hand` }] }), id }); });
  return id;
}
/** Late-payment charges as their own invoice, sent now. Returns its number. */
export function chargeLateFees(accountId: string): string | null {
  let number: string | null = null;
  update(s => {
    const fees = lateFees(s, accountId); if (!fees.length) return;
    const i = inv({ caseId: '', accountId, dentist: '', patient: '', what: 'Late payment charges', lines: [], status: 'ready', stage: 'shipped', manual: true, late: true, timeline: [{ at: today(), text: `${ME} charged late payment fees` }] });
    chargeLate(s, i, fees); s.invoices.unshift(i); send(s, i, 'late payment charges'); number = i.number;
  });
  return number;
}
/** NHS or private on one line: re-prices it unless the price was typed. */
export function setLineKind(id: string, lineId: string, kind: Kind) {
  edit(id, (i, s) => { const l = i.lines.find(x => x.id === lineId); if (!l) return; l.kind = kind; if (l.itemId && !l.extra && !l.source.startsWith('Typed')) { const p = priceFor(s, i.accountId, l.itemId, kind); l.price = p.price; l.source = p.source; } touch(i, `${ME} set ${l.desc} to ${kind}`); });
}
export function updateLab(patch: Partial<LabDetails>) { update(s => { Object.assign(s.setup.lab, patch); s.setup.bank = bankLine(s.setup.lab); }); }
export function updateLate(patch: Partial<LateSettings>) { update(s => { Object.assign(s.setup.late, patch); }); }
export function updateLimits(patch: Partial<LimitSettings>) { update(s => { Object.assign(s.setup.limits, patch); }); }
export function setDentistLimit(accountId: string, dentist: string, limit: number | null) { update(s => { const a = account(s, accountId); if (!a) return; a.dentistLimits = { ...(a.dentistLimits ?? {}) }; if (limit == null) delete a.dentistLimits[dentist]; else a.dentistLimits[dentist] = limit; }); }
