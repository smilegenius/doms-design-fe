import { addDays, daysBetween, endOfMonth, monthOf, parse, iso } from '../format';
import type {
  Case, CreditNote, Dentist, Fault, Invoice, InvLine, Kind, LabState, Line, Link, MatchedBy, MoneyIn, Payer, Person, Practice,
  PriceList, Product, Question, Role, StRow, Statement, Terms, VatCode, Viewer, Why,
} from './model';
import { historyFor } from './seed';

// ── V1 · Lab operations: the rules ───────────────────────────────────────────
// Part 1 reads a LabState and answers questions (prices, totals, what ships,
// what's overdue, who sees what). Part 2 (`M`) changes a LabState in place; the
// store wraps every M call, and the simulation script calls M directly.
// Prices are worked out in pence, half up, so £294.525 is £294.53.

// ── Money and dates ──────────────────────────────────────────────────────────
export const r2 = (n: number) => Math.round((n + (n >= 0 ? 1e-9 : -1e-9)) * 100) / 100;
const pence = (pounds: number) => Math.round(pounds * 100);
/** Half up, to the penny, from pence × a fraction. */
const halfUp = (p: number) => Math.floor(p + 0.5 + 1e-9);
export const gbp = (n: number) => `${n < 0 ? '−' : ''}£${Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** £675 rather than £675.00 for round amounts (flags, limits). */
export const gbpShort = (n: number) => gbp(n).replace(/\.00$/, '');
export const isWeekend = (d: string) => [0, 6].includes(parse(d).getDay());
/** A working day on or before d (closures: weekends). */
export const workingDayOnOrBefore = (d: string) => { let x = d; while (isWeekend(x)) x = addDays(x, -1); return x; };
export function addWorkingDays(d: string, n: number) { let x = d; let k = 0; while (k < n) { x = addDays(x, 1); if (!isWeekend(x)) k++; } return x; }
export const fmtD = (d: string) => parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const monthName = (ym: string) => parse(`${ym}-01`).toLocaleDateString('en-GB', { month: 'long' });

// ── Lookups ──────────────────────────────────────────────────────────────────
export const product = (l: LabState, id: string | null | undefined) => l.products.find(p => p.id === id);
export const practice = (l: LabState, id: string) => l.practices.find(p => p.id === id);
export const dentist = (l: LabState, id: string) => l.dentists.find(d => d.id === id);
export const person = (l: LabState, id: string) => l.people.find(p => p.id === id);
export const caseOf = (l: LabState, id: string) => l.cases.find(c => c.id === id);
export const lineOf = (l: LabState, lineId: string): { c: Case; ln: Line } | undefined => { for (const c of l.cases) { const ln = c.lines.find(x => x.id === lineId); if (ln) return { c, ln }; } return undefined; };
export const linkOf = (l: LabState, dentistId: string, practiceId: string): Link | undefined => l.links.find(k => k.dentistId === dentistId && k.practiceId === practiceId);
export const groupOf = (l: LabState, practiceId: string) => l.groups.find(g => g.practiceIds.includes(practiceId));
export const invoiceByNumber = (l: LabState, n: string) => l.invoices.find(i => i.number === n);
export function payerName(l: LabState, p: Payer): string {
  if (p.type === 'practice') return practice(l, p.id)?.name ?? p.id;
  if (p.type === 'dentist') return dentist(l, p.id)?.name ?? p.id;
  const g = l.groups.find(x => x.id === p.id); return g ? `${g.headOffice.name}` : p.id;
}
export const samePayer = (a: Payer, b: Payer) => a.type === b.type && a.id === b.id;
export const payerKey = (p: Payer) => `${p.type}:${p.id}`;
/** Who pays for a dentist's work at a practice. */
export function payerFor(l: LabState, practiceId: string, dentistId: string): Payer {
  const k = linkOf(l, dentistId, practiceId);
  if (k?.payer === 'dentist') return { type: 'dentist', id: dentistId };
  const g = groupOf(l, practiceId);
  if (g && (k?.payer === 'group' || g.headOffice.pays)) return { type: 'group', id: g.id };
  return { type: 'practice', id: practiceId };
}
export function termsFor(l: LabState, practiceId: string): Exclude<Terms, null> { return practice(l, practiceId)?.terms ?? l.business.terms; }
/** Due date: days after issue, end of the following month ('eom'), or a set day of the following month (round 2, e.g. the 28th). */
export function dueFrom(l: LabState, practiceId: string, issued: string) {
  const t = termsFor(l, practiceId);
  if (t === 'eom') { const next = addDays(endOfMonth(issued), 1); return endOfMonth(next); }
  if (typeof t === 'object') { const next = addDays(endOfMonth(issued), 1); const last = Number(endOfMonth(next).slice(8)); return `${next.slice(0, 8)}${String(Math.min(Math.max(1, t.dayOfNextMonth), last)).padStart(2, '0')}`; }
  return addDays(issued, t);
}
/** Plain words for terms (round 2). */
export function termsText(t: Terms, labDays: number): string {
  if (t == null) return `${labDays} days (lab default)`;
  if (t === 'eom') return 'End of the following month';
  if (typeof t === 'object') { const n = t.dayOfNextMonth; return `By the ${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'} of the following month`; }
  return `${t} days`;
}

// ── Pricing: lowest wins ─────────────────────────────────────────────────────
const SPECIFIC: Record<string, number> = { dentist: 3, practice: 2, main: 1 };
/** One list's price for a product, in pence, or why it doesn't apply. */
function listPrice(list: PriceList, p: Product): { pence: number; how: string } | { skipped: string } {
  if (list.fixed[p.id] != null) return { pence: pence(list.fixed[p.id]), how: 'fixed price' };
  if (list.pctOff != null && list.pctOff > 0) {
    if (!p.discountable) return { skipped: 'not discountable' };
    return { pence: halfUp(pence(p.price) * (100 - list.pctOff) / 100), how: `${list.pctOff}% off main` };
  }
  return { skipped: 'not on this list' };
}
export interface PriceQuery { productId: string; practiceId: string; dentistId: string; kind: Kind; payer?: Payer }
export interface PriceResult { unit: number; why: Why; vatOverride: VatCode | null; listId: string | null }
/** The lists that apply to a line: the practice's (unless a self-paying dentist has it turned off) and the dentist's. */
export function listsFor(l: LabState, practiceId: string, dentistId: string, payer?: Payer): PriceList[] {
  const out: PriceList[] = [];
  const k = linkOf(l, dentistId, practiceId);
  const selfPaying = (payer?.type ?? (k?.payer === 'dentist' ? 'dentist' : 'practice')) === 'dentist';
  const practiceOk = !selfPaying || (l.rules.practicePricesForSelfPaying && (k?.practicePricesApply ?? true));
  if (practiceOk) out.push(...l.lists.filter(x => x.kind === 'practice' && x.appliesTo.includes(practiceId)));
  out.push(...l.lists.filter(x => x.kind === 'dentist' && x.appliesTo.includes(dentistId) && (!x.onlyAt?.length || x.onlyAt.includes(practiceId))));
  return out;
}
export function priceFor(l: LabState, q: PriceQuery): PriceResult {
  const p = product(l, q.productId);
  if (!p) return { unit: 0, why: { source: 'unmapped', label: 'Not mapped yet', text: '£0.00 · Not mapped yet. Map the order type to price it.', candidates: [] }, vatOverride: null, listId: null };
  if (q.kind === 'NHS' && p.nhs != null) {
    return { unit: p.nhs, why: { source: 'nhs', label: 'NHS price', text: `${gbp(p.nhs)} · NHS price. Lists don't change NHS prices.`, candidates: [{ label: 'NHS price', price: p.nhs }] }, vatOverride: null, listId: null };
  }
  type C = { label: string; how: string; pence: number; spec: number; list: PriceList | null; source: Why['source'] };
  const skipped: { label: string; price: number; skipped?: string }[] = [];
  // Round 2: an assigned band replaces the main list, even when dearer (dentist's band beats the practice's).
  const band = bandFor(l, q.practiceId, q.dentistId);
  const bp = band ? bandPrice(band, p) : null;
  const cands: C[] = bp
    ? [{ label: band!.name, how: bp.how, pence: bp.pence, spec: 1, list: band!, source: 'main' }]
    : [{ label: 'main', how: 'main list', pence: pence(p.price), spec: 1, list: null, source: 'main' }];
  if (bp) skipped.push({ label: 'Main list', price: p.price, skipped: `replaced by band ${band!.name}` });
  for (const list of listsFor(l, q.practiceId, q.dentistId, q.payer)) {
    const r = listPrice(list, p);
    if ('skipped' in r) { if (r.skipped !== 'not on this list') skipped.push({ label: list.name, price: p.price, skipped: r.skipped }); continue; }
    cands.push({ label: list.name, how: r.how, pence: r.pence, spec: SPECIFIC[list.kind], list, source: list.kind === 'dentist' ? 'dentist' : 'practice' });
  }
  cands.sort((a, b) => a.pence - b.pence || b.spec - a.spec);
  const win = cands[0];
  const others = cands.slice(1).sort((a, b) => b.spec - a.spec);
  const unit = win.pence / 100;
  const winText = win.list ? `${win.label}, ${win.how}` : 'Main list';
  const also = others.map(o => `${o.list ? o.label : 'main'} ${gbp(o.pence / 100)}`);
  const skip = skipped.map(s => `${s.label} skipped (${s.skipped})`);
  const tail = [also.length ? `Also checked: ${also.join(', ')}.` : '', skip.length ? `${skip.join('; ')}.` : ''].filter(Boolean).join(' ');
  return {
    unit,
    why: { source: win.source, label: win.list ? win.label : 'Main list', text: `${gbp(unit)} · ${win.list?.band ? `Band ${win.label}, ${win.how}` : winText}.${tail ? ` ${tail}` : ''}`, candidates: [...cands.map(c => ({ label: c.list ? c.label : 'Main list', price: c.pence / 100 })), ...skipped] },
    vatOverride: win.list?.vat === 'none' ? 'exempt' : null, listId: win.list?.id ?? null,
  };
}
/** Round 2: the band a line is priced from, if any. A self-paying dentist's band, else the dentist's, else the practice's. */
export function bandFor(l: LabState, practiceId: string, dentistId: string): PriceList | undefined {
  const id = dentist(l, dentistId)?.bandId ?? practice(l, practiceId)?.bandId;
  return id ? l.lists.find(x => x.id === id && x.band) : undefined;
}
/** A band's price: fixed, else main ± its %. Percentages skip products that aren't discountable (they stay at main). */
function bandPrice(band: PriceList, p: Product): { pence: number; how: string } | null {
  if (band.fixed[p.id] != null) return { pence: pence(band.fixed[p.id]), how: 'fixed price' };
  if (band.pctOff != null && band.pctOff !== 0 && p.discountable) return { pence: halfUp(pence(p.price) * (100 - band.pctOff) / 100), how: band.pctOff < 0 ? `main +${-band.pctOff}%` : `${band.pctOff}% off main` };
  return null;
}
/** Price check (customer Prices tab, setup step 6): every candidate and the winner. */
export const priceCheck = (l: LabState, practiceId: string, dentistId: string, productId: string, kind: Kind = 'Private') => priceFor(l, { productId, practiceId, dentistId, kind, payer: payerFor(l, practiceId, dentistId) });
/** Remake by fault, after the list price. */
export const remakeUnit = (l: LabState, unit: number, fault: Fault) => halfUp(pence(unit) * l.rules.remake[fault] / 100) / 100;

// ── Stages ───────────────────────────────────────────────────────────────────
/** Each stage's amount; the last stage takes the rounding remainder. */
export function stageAmounts(total: number, pcts: number[]): number[] {
  const t = pence(total); let used = 0;
  return pcts.map((p, k) => { if (k === pcts.length - 1) return (t - used) / 100; const a = halfUp(t * p / 100); used += a; return a / 100; });
}
export const lineTotal = (ln: Line) => r2(ln.unit * ln.qty);
export function stagesOf(l: LabState, ln: Line) { const p = product(l, ln.productId); return p?.billing === 'stages' && p.stages?.length ? p.stages : null; }

// ── Totals and VAT ───────────────────────────────────────────────────────────
export const vatRate = (l: LabState, code: VatCode) => (l.business.vatRegistered && code === 'standard' ? 20 : 0);
export function invoiceTotals(l: LabState, i: Pick<Invoice, 'lines' | 'discount'>) {
  const gross = i.lines.map(x => r2(x.qty * x.unit));
  const sub = r2(gross.reduce((n, g) => n + g, 0));
  const base = r2(i.lines.reduce((n, x, k) => n + (x.noDiscount || x.late ? 0 : gross[k]), 0));
  const d = i.discount;
  const disc = d ? r2(Math.min(base, d.mode === 'amount' ? d.value : base * d.value / 100)) : 0;
  const nets = i.lines.map((x, k) => (x.noDiscount || x.late || !base ? gross[k] : gross[k] - disc * gross[k] / base));
  const vat = r2(i.lines.reduce((n, x, k) => n + nets[k] * vatRate(l, x.vat) / 100, 0));
  const net = r2(sub - disc);
  return { sub, discount: disc, net, vat, total: r2(net + vat) };
}
export const invTotal = (l: LabState, i: Invoice) => invoiceTotals(l, i).total;
export const isOpenStatus = (i: Invoice) => i.status === 'sent' || i.status === 'part-paid';
export const owedOn = (l: LabState, i: Invoice) => (isOpenStatus(i) ? Math.max(0, r2(invTotal(l, i) - i.paid - i.credited)) : 0);
export const isOverdue = (l: LabState, i: Invoice, on = l.today) => owedOn(l, i) > 0 && !!i.dueAt && i.dueAt < on;
export const invoicesOf = (l: LabState, p: Payer) => l.invoices.filter(i => samePayer(i.payer, p));
export const openingLeft = (l: LabState, practiceId: string) => { const p = practice(l, practiceId); return p ? Math.max(0, r2(p.opening - p.openingPaid)) : 0; };
/** Everything a payer owes: open invoices plus what's left of the opening balance. */
export const owedBy = (l: LabState, p: Payer) => r2(invoicesOf(l, p).reduce((n, i) => n + owedOn(l, i), 0) + (p.type === 'practice' ? openingLeft(l, p.id) : 0));
export const overdueBy = (l: LabState, p: Payer, on = l.today) => r2(invoicesOf(l, p).filter(i => isOverdue(l, i, on)).reduce((n, i) => n + owedOn(l, i), 0) + (p.type === 'practice' ? openingLeft(l, p.id) : 0));
/** A dentist's overdue on a practice's account (their cases there), plus anything they pay for themselves. */
export const overdueByDentist = (l: LabState, practiceId: string, dentistId: string, on = l.today) => r2(l.invoices.filter(i => i.dentistId === dentistId && (i.practiceId === practiceId || i.payer.type === 'dentist') && isOverdue(l, i, on)).reduce((n, i) => n + owedOn(l, i), 0));
const unpaidByDentist = (l: LabState, practiceId: string, dentistId: string) => r2(l.invoices.filter(i => i.dentistId === dentistId && (i.practiceId === practiceId || i.payer.type === 'dentist')).reduce((n, i) => n + owedOn(l, i), 0));

// ── Credit control ───────────────────────────────────────────────────────────
export interface LimitHit { who: 'practice' | 'dentist'; name: string; amount: number; limit: number; counts: 'overdue' | 'all'; text: string }
/** Over the limit? Practice first, then dentist. */
export function overLimit(l: LabState, practiceId: string, dentistId?: string): LimitHit | null {
  if (!l.rules.limits.on) return null;
  const pr = practice(l, practiceId); if (!pr) return null;
  const counts = pr.limitCounts;
  const payer: Payer = { type: 'practice', id: practiceId };
  const pAmt = counts === 'all' ? owedBy(l, payer) : overdueBy(l, payer);
  const pLim = pr.limit ?? l.rules.limits.practice;
  const word = counts === 'all' ? 'unpaid' : 'overdue';
  if (pLim > 0 && pAmt > pLim) return { who: 'practice', name: pr.name, amount: pAmt, limit: pLim, counts, text: `${pr.name} owes ${gbpShort(pAmt)} ${word} against a ${gbpShort(pLim)} limit` };
  if (dentistId) {
    const d = dentist(l, dentistId);
    const dLim = d?.limit ?? l.rules.limits.dentist;
    const dAmt = counts === 'all' ? unpaidByDentist(l, practiceId, dentistId) : overdueByDentist(l, practiceId, dentistId);
    if (d && dLim > 0 && dAmt > dLim) return { who: 'dentist', name: d.name, amount: dAmt, limit: dLim, counts, text: `${d.name} owes ${gbpShort(dAmt)} ${word} against a ${gbpShort(dLim)} limit` };
  }
  return null;
}

// ── Late payment (Late Payment of Commercial Debts (Interest) Act 1998) ──────
export const compensationFor = (debt: number) => (debt < 1000 ? 40 : debt < 10000 ? 70 : 100);
export interface LateFee { inv: Invoice; from: string; to: string; days: number; interest: number; comp: number; paidOff: boolean; base: number }
const lateLinesTotal = (i: Invoice) => r2(i.lines.filter(x => x.late).reduce((n, x) => n + x.qty * x.unit, 0));
function principalOn(l: LabState, i: Invoice, d: string) {
  const paid = i.payments.filter(p => p.at <= d).reduce((n, p) => n + p.amount, 0);
  return Math.max(0, r2(invTotal(l, i) - i.credited - paid - lateLinesTotal(i)));
}
function interestBetween(l: LabState, i: Invoice, from: string, to: string, rate: number) {
  const cuts = [...new Set(i.payments.map(p => p.at).filter(d => d > from && d < to))].sort();
  const pts = [from, ...cuts, to]; let n = 0;
  for (let k = 0; k < pts.length - 1; k++) n += principalOn(l, i, pts[k]) * rate * daysBetween(pts[k], pts[k + 1]) / 365;
  return r2(n);
}
/**
 * Late payment charges due for a payer today.
 * - Interest runs from N days after issue until paid, simple and per day, on what's owed each day; each charge covers the days since the last.
 * - The fixed sum is once per invoice. Late payment invoices and late lines never earn interest. Disputed invoices are never charged.
 * - Automatic charges come at most once a month per invoice (`auto`); Charge now can charge any day.
 */
export function lateFees(l: LabState, p: Payer, opts: { on?: string; auto?: boolean } = {}): LateFee[] {
  const L = l.rules.late; const on = opts.on ?? l.today;
  if (!L.on) return [];
  if (p.type === 'practice' && practice(l, p.id)?.lateOff) return [];
  const rate = (L.baseRate + L.margin) / 100; const out: LateFee[] = [];
  for (const i of invoicesOf(l, p)) {
    if (i.late || !i.issuedAt || !i.number || i.disputed || ['void', 'draft', 'ready', 'no-invoice', 'month-end', 'credited'].includes(i.status)) continue;
    const start = addDays(i.issuedAt, L.afterDays); if (start >= on) continue;
    const owed = owedOn(l, i); const paidOff = owed <= 0;
    const lastPay = i.payments.length ? i.payments.map(x => x.at).sort().slice(-1)[0] : null;
    const to = paidOff ? lastPay : on; if (!to || to <= start) continue;
    const from = i.lateCharged?.to ?? start;
    if (opts.auto && i.lateCharged && !paidOff && daysBetween(i.lateCharged.to, on) < 30) continue;
    const days = Math.max(0, daysBetween(from, to));
    const interest = days ? interestBetween(l, i, from, to, rate) : 0;
    const comp = L.compensation && !i.compCharged ? compensationFor(principalOn(l, i, start)) : 0;
    if (interest + comp > 0) out.push({ inv: i, from, to, days, interest, comp, paidOff, base: principalOn(l, i, from) });
  }
  return out;
}
export const lateTotal = (f: LateFee[]) => r2(f.reduce((n, x) => n + x.interest + x.comp, 0));
function lateLines(l: LabState, fees: LateFee[]): InvLine[] {
  const pct = l.rules.late.baseRate + l.rules.late.margin; const out: InvLine[] = [];
  for (const f of fees) {
    const period = `${fmtD(f.from)}–${fmtD(f.to)}`;
    if (f.interest > 0) out.push({ desc: `Late payment interest: ${f.inv.number}, ${gbp(f.base)} × ${pct}% a year × ${f.days} days (${period}${f.paidOff ? ', to the day it was paid' : ''})`, qty: 1, unit: f.interest, vat: 'outside', late: true, noDiscount: true });
    if (f.comp > 0) out.push({ desc: `Late payment compensation: ${f.inv.number} (fixed sum, once per invoice)`, qty: 1, unit: f.comp, vat: 'outside', late: true, noDiscount: true });
  }
  return out;
}
function markLateCharged(l: LabState, fees: LateFee[], on: string) {
  for (const f of fees) {
    const src = l.invoices.find(x => x.id === f.inv.id)!;
    src.lateCharged = { to: f.to, interest: r2((src.lateCharged?.interest ?? 0) + f.interest) };
    if (f.comp) src.compCharged = true;
    src.timeline.push({ at: l.today, text: `Late payment charges ${gbp(f.interest + f.comp)} (${fmtD(f.from)}–${fmtD(f.to)}) added to ${on}` });
  }
}

// ── Production: at risk, supplier late ───────────────────────────────────────
export const internalDue = (c: Case) => (c.due ? workingDayOnOrBefore(addDays(c.due, -1)) : null);
/** Whole working days of route left (steps of a few hours fit in a day). */
export function remainingDays(l: LabState, ln: Line): number {
  const p = product(l, ln.productId); if (!p) return 0;
  return Math.floor(p.route.slice(ln.stepIdx).reduce((n, s) => n + (s.days ?? (s.hours ? s.hours / 8 : 0)), 0));
}
/** Not back by the end of its back-by day (the day is checked as it closes). */
export const supplierLate = (l: LabState, ln: Line) => !!ln.supplier && !ln.supplier.back && ln.supplier.backBy <= l.today;
export function atRisk(l: LabState, c: Case, ln: Line): boolean {
  if (['Shipped', 'Delivered', 'Cancelled', 'Not Approved'].includes(ln.status) || !c.due) return false;
  if (supplierLate(l, ln)) return true;
  let d = l.today; let n = 0; while (d < c.due) { d = addDays(d, 1); if (!isWeekend(d)) n++; }
  return !ln.ready && ln.status !== 'Received' && remainingDays(l, ln) > n;
}
export const lineLabel = (l: LabState, c: Case, ln: Line): Line['label'] => (ln.label === 'At practice' ? 'At practice' : ln.supplier && !ln.supplier.back ? (supplierLate(l, ln) ? 'At risk' : 'With supplier') : atRisk(l, c, ln) ? 'At risk' : null);

// ── The ship plan (what the prompt shows) ────────────────────────────────────
export interface PlanLine { lineId: string; caseId: string; caseNo: string; patient: string; desc: string; qty: number; unit: number; amount: number; stage?: string; why: string; vat: VatCode; noDiscount?: boolean; dentist: string }
export interface PlanInvoice { payer: Payer; payerName: string; practiceId: string; caseIds: string[]; lines: PlanLine[]; extras: InvLine[]; late: InvLine[]; lateFees: LateFee[]; credit: number; total: number; monthEnd?: string; dentistId?: string }
export interface PlanStay { lineId: string; caseNo: string; desc: string; reason: string }
export interface ShipPlan { invoices: PlanInvoice[]; staying: PlanStay[]; questions: Question[]; monthEnd: string[]; held: string[]; needsPrompt: boolean; canNoInvoice: boolean; total: number }
const ENDED: Line['status'][] = ['Shipped', 'Delivered', 'Cancelled', 'Not Approved'];
const lineDone = (ln: Line) => ENDED.includes(ln.status);
/** Lines that would bill if this case shipped now (default: every open line that bills at ship or a stage). */
export function shippableLines(l: LabState, c: Case): Line[] {
  return c.lines.filter(ln => !lineDone(ln) && !ln.noInvoice && product(l, ln.productId)?.billing !== 'billnow' && product(l, ln.productId)?.extra !== 'urgent');
}
/** The amount a line bills if it ships now: the whole price, or the next stage's share. */
export function shipAmount(l: LabState, ln: Line): { amount: number; stage?: string; stageIdx?: number; last: boolean } {
  const st = stagesOf(l, ln);
  if (!st) return { amount: lineTotal(ln), last: true };
  const amts = stageAmounts(lineTotal(ln), st.map(x => x.pct));
  const k = Math.min(ln.stagesBilled, st.length - 1);
  return { amount: amts[k], stage: `Stage ${k + 1} of ${st.length}: ${st[k].name}`, stageIdx: k, last: k === st.length - 1 };
}
export interface ShipOpts { lines?: string[]; part?: 'now' | 'hold'; useCredit?: boolean; dropLate?: string | null; billNow?: boolean }
export function shipPlan(l: LabState, caseIds: string[], opts: ShipOpts = {}): ShipPlan {
  const plan: ShipPlan = { invoices: [], staying: [], questions: [], monthEnd: [], held: [], needsPrompt: false, canNoInvoice: caseIds.length === 1, total: 0 };
  const part = opts.part ?? l.rules.partShipped;
  // Postage: once per address per day. Addresses already charged today:
  const chargedToday = new Set(l.invoices.filter(i => i.issuedAt === l.today || (i.status === 'ready' && i.timeline.some(t => t.at === l.today))).flatMap(i => i.lines.filter(x => x.desc.startsWith('Postage')).map(() => i.practiceId)));
  const byPayer = new Map<string, PlanInvoice>();
  const postageFor = new Map<string, { practiceId: string; payers: string[] }>();
  for (const id of caseIds) {
    const c = caseOf(l, id); if (!c) continue;
    const pr = practice(l, c.practiceId)!;
    const all = opts.billNow ? c.lines.filter(x => opts.lines?.includes(x.id)) : shippableLines(l, c);
    const shipping = opts.lines && !opts.billNow ? all.filter(x => opts.lines!.includes(x.id)) : all;
    // Lines shipped earlier and held until the case is complete:
    const held = opts.billNow ? [] : c.lines.filter(x => x.ready && !x.billed.length && x.status === 'Shipped' && !x.noInvoice && !shipping.includes(x));
    const staying = opts.billNow ? [] : c.lines.filter(x => !lineDone(x) && !shipping.includes(x) && product(l, x.productId)?.extra !== 'urgent');
    for (const s of staying) {
      const st = stagesOf(l, s);
      const reason = product(l, s.productId)?.billing === 'billnow' ? 'Billed when you choose (Bill now)' : st ? `Stage ${Math.min(s.stagesBilled + 1, st.length)} of ${st.length}, not ready` : s.status;
      plan.staying.push({ lineId: s.id, caseNo: c.caseNo, desc: s.desc, reason });
    }
    const holdAll = !opts.billNow && part === 'hold' && staying.some(s => product(l, s.productId)?.billing !== 'billnow');
    if (holdAll) { plan.held.push(...shipping.map(x => x.id)); continue; }
    plan.questions.push(...c.questions.filter(q => !q.answer && (!q.lineId || shipping.some(x => x.id === q.lineId))));
    const billing = [...held, ...shipping];
    // Urgent: once per case, with the line that was rushed.
    const urgent = c.lines.find(x => product(l, x.productId)?.extra === 'urgent' && !x.billed.length && !x.noInvoice);
    if (urgent && !opts.billNow && billing.length) billing.push(urgent);
    const billedHere: Line[] = [];
    for (const ln of billing) {
      const sa = held.includes(ln) || product(l, ln.productId)?.extra === 'urgent' ? { amount: lineTotal(ln), last: true } as ReturnType<typeof shipAmount> : shipAmount(l, ln);
      if (sa.amount === 0 && stagesOf(l, ln) && !sa.last) continue; // a 0% stage opens no prompt
      const me = pr.cadence === 'month-end' && ln.payer.type === 'practice';
      const key = payerKey(ln.payer) + (me ? ':me' : '');
      let inv = byPayer.get(key);
      if (!inv) {
        inv = { payer: ln.payer, payerName: payerName(l, ln.payer), practiceId: c.practiceId, caseIds: [], lines: [], extras: [], late: [], lateFees: [], credit: 0, total: 0, monthEnd: me ? monthOf(l.today) : undefined, dentistId: c.dentistId };
        byPayer.set(key, inv);
      }
      if (!inv.caseIds.includes(c.id)) inv.caseIds.push(c.id);
      if (inv.dentistId !== c.dentistId) inv.dentistId = undefined;
      const p = product(l, ln.productId);
      billedHere.push(ln);
      inv.lines.push({ lineId: ln.id, caseId: c.id, caseNo: c.caseNo, patient: c.patient, desc: ln.desc + (ln.teeth ? ` ${ln.teeth}` : ''), qty: sa.stage ? 1 : ln.qty, unit: sa.stage ? sa.amount : ln.unit, amount: sa.amount, stage: sa.stage, why: ln.why.text, vat: ln.vatOverride ?? p?.vat ?? 'exempt', noDiscount: p ? !p.discountable : false, dentist: dentist(l, c.dentistId)?.name ?? '' });
    }
    if (!opts.billNow && billedHere.length && pr.postage === 'royal-mail') {
      const addr = c.practiceId;
      const e = postageFor.get(addr) ?? { practiceId: c.practiceId, payers: [] };
      for (const ln of billedHere) { const k = payerKey(ln.payer) + (pr.cadence === 'month-end' && ln.payer.type === 'practice' ? ':me' : ''); if (!e.payers.includes(k)) e.payers.push(k); }
      if (!pr.postageOncePerDay) e.payers.push(`case:${c.id}`);
      postageFor.set(addr, e);
    }
  }
  // Postage lines.
  for (const [addr, e] of postageFor) {
    if (chargedToday.has(addr) && practice(l, addr)?.postageOncePerDay) continue;
    const post = l.products.find(p => p.extra === 'postage' && !p.archived); if (!post) continue;
    const keys = e.payers.filter(k => !k.startsWith('case:'));
    const target = keys.find(k => k.startsWith('practice:')) ?? keys[0];
    const inv = byPayer.get(target); if (!inv) continue;
    const pr = priceFor(l, { productId: post.id, practiceId: e.practiceId, dentistId: inv.dentistId ?? '', kind: 'Private', payer: inv.payer });
    const n = practice(l, addr)?.postageOncePerDay === false ? e.payers.filter(k => k.startsWith('case:')).length || 1 : 1;
    if (pr.unit > 0) inv.extras.push({ desc: `Postage: ${post.name}`, qty: n, unit: pr.unit, vat: post.vat, noDiscount: !post.discountable });
  }
  // Late charges (automatic), credit, totals.
  for (const inv of byPayer.values()) {
    if (inv.monthEnd) { plan.monthEnd.push(inv.payerName); }
    if (!inv.monthEnd && l.rules.late.on && l.rules.late.auto && !opts.dropLate) {
      const fees = lateFees(l, inv.payer, { auto: true });
      if (fees.length) { inv.lateFees = fees; inv.late = lateLines(l, fees); }
    }
    const lines = toInvLines(inv);
    const caseDisc = inv.caseIds.length === 1 ? caseOf(l, inv.caseIds[0])?.discount ?? null : null;
    const t = invoiceTotals(l, { lines, discount: caseDisc ? { mode: caseDisc.mode, value: caseDisc.value, reason: caseDisc.reason } : null }).total;
    const avail = inv.payer.type === 'practice' ? practice(l, inv.payer.id)?.credit ?? 0 : inv.payer.type === 'dentist' ? dentist(l, inv.payer.id)?.credit ?? 0 : 0;
    inv.credit = !inv.monthEnd ? r2(Math.min(avail, t)) : 0;
    inv.total = t;
    plan.invoices.push(inv);
  }
  plan.total = r2(plan.invoices.reduce((n, i) => n + i.total, 0));
  plan.needsPrompt = plan.invoices.some(i => !i.monthEnd && i.lines.some(x => x.amount > 0));
  return plan;
}
function toInvLines(inv: PlanInvoice): InvLine[] {
  return [
    ...inv.lines.map(x => ({ desc: x.desc, caseId: x.caseId, caseNo: x.caseNo, patient: x.patient, dentist: x.dentist, lineId: x.lineId, stage: x.stage, qty: x.qty, unit: x.unit, vat: x.vat, noDiscount: x.noDiscount })),
    ...inv.extras, ...inv.late,
  ];
}

// ── Allocation ───────────────────────────────────────────────────────────────
export interface AllocItem { id: string; label: string; date: string; owed: number; include: boolean; pays: number; after: 'paid' | 'part' | 'owed'; disputed?: boolean; opening?: boolean }
export const RULES = {
  reference: 'The reference names invoices, so those come first.', balance: 'The amount equals the whole balance, so everything is ticked.', exact: 'The amount equals one item exactly, so that one is paid first.', oldest: 'Oldest first, until the money runs out.',
  /** Round 2 */ name: 'The practice or dentist was recognised by name, so oldest first, until the money runs out.',
  /** Round 2 */ account: 'The reference carries the account number, so oldest first on that account, until the money runs out.',
  /** Round 2 */ unmatched: 'No invoice number, name or account number matched. It waits on To do: choose who paid, then allocate.',
} as const;
/** Round 2: who paid? Invoice numbers in the reference, then names (remembered bank names, practice, dentist), then the account number. */
export function identifyPayer(l: LabState, payerText: string, ref: string): { to: Payer; by: MatchedBy } | null {
  const R = ref.toUpperCase(); const N = payerText.toUpperCase().trim(); const both = `${N} ${R}`;
  const nums = R.match(/[A-Z]+-\d+/g) ?? [];
  for (const n of nums) { const i = l.invoices.find(x => x.number?.toUpperCase() === n && isOpenStatus(x)) ?? l.invoices.find(x => x.number?.toUpperCase() === n); if (i) return { to: i.payer, by: 'invoice-no' }; }
  const d = l.dentists.find(x => x.payerNames?.some(n => n.toUpperCase() === N)); if (d) return { to: { type: 'dentist', id: d.id }, by: 'payer-name' };
  const p = l.practices.find(x => x.payerNames?.some(n => n.toUpperCase() === N) || x.name.toUpperCase() === N); if (p) return { to: { type: 'practice', id: p.id }, by: 'payer-name' };
  const word = (hay: string, w: string) => new RegExp(`(^|[^A-Z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Z0-9]|$)`).test(hay);
  const pr = [...l.practices].sort((a, b) => b.name.length - a.name.length).find(x => word(both, x.name.toUpperCase()));
  if (pr) return { to: { type: 'practice', id: pr.id }, by: 'payer-name' };
  const dn = l.dentists.find(x => { const full = x.name.toUpperCase().replace(/^DR\.? /, ''); return !x.duplicateOf && full.length >= 4 && word(both, full); });
  if (dn) { const k = l.links.find(x => x.dentistId === dn.id); return { to: k?.payer === 'dentist' ? { type: 'dentist', id: dn.id } : { type: 'practice', id: k?.practiceId ?? '' }, by: 'payer-name' }; }
  const ap = l.practices.find(x => x.accountNo && word(R, x.accountNo.toUpperCase())); if (ap) return { to: { type: 'practice', id: ap.id }, by: 'account-no' };
  const ad = l.dentists.find(x => x.accountNo && word(R, x.accountNo.toUpperCase())); if (ad) return { to: { type: 'dentist', id: ad.id }, by: 'account-no' };
  return null;
}
export function openItems(l: LabState, p: Payer): AllocItem[] {
  const out: AllocItem[] = [];
  if (p.type === 'practice' && openingLeft(l, p.id) > 0) out.push({ id: 'opening', label: 'Balance from before go-live', date: '0000', owed: openingLeft(l, p.id), include: true, pays: 0, after: 'owed', opening: true });
  for (const i of invoicesOf(l, p).filter(x => owedOn(l, x) > 0).sort((a, b) => (a.issuedAt ?? '').localeCompare(b.issuedAt ?? '') || (a.number ?? '').localeCompare(b.number ?? ''))) {
    out.push({ id: i.id, label: i.number!, date: i.issuedAt ?? '', owed: owedOn(l, i), include: true, pays: 0, after: 'owed', disputed: i.disputed });
  }
  return out;
}
export function allocationPlan(l: LabState, paymentId: string, excluded: string[] = [], leftover: 'part' | 'credit' = 'part') {
  const m = l.moneyIn.find(x => x.id === paymentId);
  if (!m || !m.to) return { rows: [] as AllocItem[], left: m?.amount ?? 0, rule: (m ? 'unmatched' : 'oldest') as keyof typeof RULES };
  const items = openItems(l, m.to).map(r => ({ ...r, include: !excluded.includes(r.id) }));
  const ref = m.ref.toUpperCase();
  const named = items.filter(r => !r.opening && ref.includes(r.label.toUpperCase()));
  const balance = r2(items.filter(r => r.include).reduce((n, r) => n + r.owed, 0));
  const rule: keyof typeof RULES = named.length ? 'reference' : Math.abs(balance - m.amount) < 0.005 ? 'balance' : items.some(r => r.include && Math.abs(r.owed - m.amount) < 0.005) ? 'exact' : m.matchedBy === 'account-no' ? 'account' : m.matchedBy === 'payer-name' ? 'name' : 'oldest';
  const order = rule === 'reference' ? [...named, ...items.filter(r => !named.includes(r))] : rule === 'exact' ? [...items.filter(r => r.include && Math.abs(r.owed - m.amount) < 0.005).slice(0, 1), ...items.filter(r => !(r.include && Math.abs(r.owed - m.amount) < 0.005))] : items;
  let left = m.amount;
  for (const r of order) {
    if (!r.include || left <= 0.004) continue;
    if (rule === 'exact' && r !== order[0]) break;
    if (left >= r.owed - 0.004) { r.pays = r.owed; r.after = 'paid'; left = r2(left - r.owed); continue; }
    if (leftover === 'part') { r.pays = r2(left); r.after = 'part'; left = 0; }
    break;
  }
  return { rows: items, left: r2(left), rule };
}

// ── Statements ───────────────────────────────────────────────────────────────
interface Mv { date: string; ref: string; desc: string; caseRef?: string; dentist?: string; debit: number; credit: number }
function movements(l: LabState, p: Payer, dentistId: string | null): Mv[] {
  const out: Mv[] = [];
  const pr = p.type === 'practice' ? practice(l, p.id) : undefined;
  for (const i of l.invoices) {
    if (!samePayer(i.payer, p) || (dentistId && i.dentistId !== dentistId) || !i.number || !i.issuedAt) continue;
    const dn = i.dentistId ? dentist(l, i.dentistId)?.name : undefined;
    const cases = [...new Set(i.lines.filter(x => x.caseNo).map(x => `${x.caseNo} ${x.patient ?? ''}`.trim()))];
    out.push({ date: i.issuedAt, ref: i.number, desc: i.late ? 'Late payment charges' : i.monthEnd ? `Month-end invoice, ${monthName(i.monthEnd)}` : i.imported ? 'Invoice (from Xero, before go-live)' : 'Invoice', caseRef: cases.join(', ') || undefined, dentist: dn, debit: invTotal(l, i), credit: 0 });
    if (i.status === 'void') out.push({ date: i.timeline.find(t => t.text.includes('Voided'))?.at ?? i.issuedAt, ref: i.number, desc: 'Voided (reissued)', dentist: dn, debit: 0, credit: invTotal(l, i) });
    for (const pay of i.payments) out.push({ date: pay.at, ref: pay.from === 'Account credit' ? 'Credit used' : 'Payment', desc: `${pay.from === 'Account credit' ? 'Account credit used' : `Received, ${pay.from}`} → ${i.number}`, dentist: dn, debit: 0, credit: pay.amount });
  }
  for (const c of l.creditNotes) {
    if (!samePayer(c.payer, p)) continue;
    const inv = c.invoiceId ? l.invoices.find(i => i.id === c.invoiceId) : null;
    if (dentistId && inv?.dentistId !== dentistId) continue;
    out.push({ date: c.at, ref: c.number, desc: `Credit note · ${c.reason}${inv ? ` (${inv.number})` : ' (on account)'}`, debit: 0, credit: c.total });
    if (c.apply === 'refund') out.push({ date: c.at, ref: 'Refund', desc: `Refund paid for ${c.number}`, debit: c.total, credit: 0 });
  }
  if (pr && !dentistId) for (const pay of openingPayments(l, pr.id)) out.push({ date: pay.at, ref: 'Payment', desc: `Received, ${pay.from} → balance from before go-live`, debit: 0, credit: pay.amount });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));
}
/** Payments allocated to a practice's opening balance (kept in its timeline of money in). */
export function openingPayments(l: LabState, practiceId: string) {
  return l.moneyIn.filter(m => m.status === 'allocated' && m.to?.type === 'practice' && m.to.id === practiceId && m.result?.includes('opening'))
    .map(m => ({ at: m.at, amount: Number(/opening:([0-9.]+)/.exec(m.result ?? '')?.[1] ?? 0), from: m.payer }));
}
export function buildStatement(l: LabState, p: Payer, dentistId: string | null, from: string, to: string, kind: Statement['kind']): Statement {
  const mv = movements(l, p, dentistId);
  const pr = p.type === 'practice' ? practice(l, p.id) : undefined;
  const openingField = !dentistId && pr ? pr.opening : p.type === 'dentist' ? dentist(l, p.id)?.opening ?? 0 : 0;
  const opening = r2(openingField + mv.filter(m => m.date < from).reduce((n, m) => n + m.debit - m.credit, 0));
  let bal = opening;
  const rows: StRow[] = mv.filter(m => m.date >= from && m.date <= to).map(m => { bal = r2(bal + m.debit - m.credit); return { ...m, balance: bal }; });
  const aged = { current: 0, d30: 0, d60: 0, d90: 0 };
  for (const i of l.invoices) {
    if (!samePayer(i.payer, p) || (dentistId && i.dentistId !== dentistId) || !i.issuedAt || i.issuedAt > to) continue;
    const o = owedAsOf(l, i, to); if (!o) continue;
    const age = daysBetween(i.dueAt ?? i.issuedAt, to);
    if (age <= 0) aged.current += o; else if (age <= 30) aged.d30 += o; else if (age <= 60) aged.d60 += o; else aged.d90 += o;
  }
  if (pr && !dentistId) { const left = r2(pr.opening - openingPayments(l, pr.id).filter(x => x.at <= to).reduce((n, x) => n + x.amount, 0)); if (left > 0) aged.d90 += left; }
  (Object.keys(aged) as (keyof typeof aged)[]).forEach(k => { aged[k] = r2(aged[k]); });
  return { id: uid('st'), number: '', payer: p, dentistId, month: monthOf(from), kind, from, to, at: l.today, opening, closing: rows.length ? rows[rows.length - 1].balance : opening, rows, aged, status: 'draft', sentTo: [] };
}
function owedAsOf(l: LabState, i: Invoice, d: string) {
  if (!i.number || i.status === 'void') return 0;
  const paid = i.payments.filter(p => p.at <= d).reduce((n, p) => n + p.amount, 0);
  const cred = l.creditNotes.filter(c => c.invoiceId === i.id && c.at <= d && c.apply === 'invoice').reduce((n, c) => n + c.total, 0);
  return Math.max(0, r2(invTotal(l, i) - paid - Math.min(cred, i.credited)));
}
export const statementSig = (s: Statement) => JSON.stringify([s.opening, s.closing, s.rows.map(r => [r.date, r.ref, r.debit, r.credit])]);
/** Who gets a statement this month, in run order. */
export function statementTargets(l: LabState): { payer: Payer; dentistId: string | null; label: string }[] {
  const out: { payer: Payer; dentistId: string | null; label: string }[] = [];
  const seenDentists = new Set<string>();
  for (const pr of [...l.practices].sort((a, b) => a.order - b.order)) {
    const g = groupOf(l, pr.id);
    if (!(g?.headOffice.pays)) {
      if (pr.statementLevel === 'practice') out.push({ payer: { type: 'practice', id: pr.id }, dentistId: null, label: pr.name });
      else {
        const ds = [...new Set(l.invoices.filter(i => samePayer(i.payer, { type: 'practice', id: pr.id }) && i.dentistId).map(i => i.dentistId!))];
        for (const d of ds) out.push({ payer: { type: 'practice', id: pr.id }, dentistId: d, label: `${pr.name} · ${dentist(l, d)?.name}` });
      }
    }
    for (const k of l.links.filter(x => x.practiceId === pr.id && x.payer === 'dentist')) {
      if (seenDentists.has(k.dentistId)) continue; seenDentists.add(k.dentistId);
      out.push({ payer: { type: 'dentist', id: k.dentistId }, dentistId: null, label: `${dentist(l, k.dentistId)?.name} (pays own bills)` });
    }
  }
  for (const g of l.groups.filter(x => x.headOffice.pays)) out.push({ payer: { type: 'group', id: g.id }, dentistId: null, label: g.headOffice.name });
  return out;
}
export function statementEmails(l: LabState, p: Payer): string[] {
  if (p.type === 'practice') return (practice(l, p.id)?.emails ?? []).filter(e => e.statements).map(e => e.address);
  if (p.type === 'dentist') return dentist(l, p.id)?.emails ?? [];
  const g = l.groups.find(x => x.id === p.id); return g ? [g.headOffice.email] : [];
}
export const invoiceEmails = (l: LabState, p: Payer): string[] => (p.type === 'practice' ? (practice(l, p.id)?.emails ?? []).filter(e => e.invoices).map(e => e.address) : statementEmails(l, p));

// ── Who sees what (permissions matrix) ───────────────────────────────────────
export type Can = 'prices' | 'billing' | 'shipPrompt' | 'editDraft' | 'send' | 'monthEnd' | 'accept' | 'pickUp' | 'reassign' | 'changeProduct' | 'ship'
  | 'customerMoney' | 'catalogEdit' | 'catalogView' | 'listsEdit' | 'teamEdit' | 'teamView' | 'setup' | 'billingSettings' | 'allCases' | 'overdue';
export function canSee(v: Viewer, what: Can, l?: LabState): boolean {
  const r: Role = v.role;
  const prices = r === 'admin' || r === 'accounts' || (r === 'full' && v.seesPrices);
  switch (what) {
    case 'prices': case 'shipPrompt': return prices;
    case 'billing': return r === 'admin' || r === 'accounts' || (r === 'full' && v.seesPrices);
    case 'editDraft': case 'send': case 'monthEnd': case 'customerMoney': case 'listsEdit': case 'billingSettings': case 'overdue': return r === 'admin' || r === 'accounts';
    case 'accept': case 'reassign': case 'changeProduct': return r === 'admin' || r === 'full';
    case 'pickUp': return r !== 'accounts';
    case 'ship': { if (r !== 'assigned') return true; const p = l ? person(l, v.personId) : undefined; return !!p && p.departments.some(d => /dispatch/i.test(l?.departments.find(x => x.id === d)?.name ?? '')); }
    case 'catalogEdit': case 'teamEdit': return r === 'admin';
    case 'catalogView': return r !== 'assigned';
    case 'teamView': return r === 'admin' || r === 'full';
    case 'setup': return r === 'admin' || r === 'accounts';
    case 'allCases': return r !== 'assigned';
  }
}
/** The lines a viewer can see (Assigned: theirs + their departments' unassigned, or only theirs with "department only"). */
export function visibleLine(l: LabState, v: Viewer, ln: Line): boolean {
  if (v.role !== 'assigned') return true;
  const me = person(l, v.personId); if (!me) return false;
  const p = product(l, ln.productId); const step = p?.route[ln.stepIdx];
  if (step?.who === me.id) return true;
  return !v.deptOnly && !!step && me.departments.includes(step.dept) && !step.who;
}

// ── Part 2: changes to a LabState (M) ────────────────────────────────────────
let seq = 0;
export const uid = (p: string) => `${p}-${(Date.now() % 1e8).toString(36)}${(seq++).toString(36)}`;
const log = (c: { timeline: { at: string; text: string; by?: string }[] }, l: LabState, text: string, by?: string) => c.timeline.push({ at: l.today, text, ...(by ? { by } : {}) });
const xero = (l: LabState, text: string) => { l.xero.log.unshift({ at: l.today, text: l.xero.connected ? text : `Not yet in Xero (not connected): ${text}` }); if (!l.xero.connected) l.xero.queue++; };
const nextNo = (l: LabState, k: 'inv' | 'cn' | 'st') => { const n = l.business.next[k]++; return `${l.business.prefixes[k]}${k === 'cn' ? String(n).padStart(4, '0') : n}`; };
export interface ArriveInput {
  practiceId?: string; practiceName?: string; dentistId?: string; dentistName?: string; patient: string; scanner?: string; input?: 'scan' | 'impression';
  /** Scanner order types (scan) or products (paper book-in). kind '?' = not clear, asks. */
  items: { orderType?: string; productId?: string; qty?: number; teeth?: string; kind?: Kind | '?' }[];
  due?: string | null; urgentLine?: number; at?: string; caseNo?: string; id?: string;
}
function newLine(l: LabState, c: Case, productId: string | null, desc: string, qty: number, kind: Kind, teeth?: string): Line {
  const n = c.lines.length + 1;
  const payer = payerFor(l, c.practiceId, c.dentistId);
  const p = product(l, productId);
  const pr = productId ? priceFor(l, { productId, practiceId: c.practiceId, dentistId: c.dentistId, kind, payer }) : priceFor(l, { productId: '', practiceId: c.practiceId, dentistId: c.dentistId, kind, payer });
  return {
    id: uid('ln'), jobNo: `${c.caseNo}-${n}`, productId, desc, qty, teeth, kind, unit: pr.unit, why: p?.extra ? { ...pr.why, source: 'extra' } : pr.why, payer,
    status: 'Received', step: p?.route[0]?.name ?? '—', stepIdx: 0, label: null, stagesBilled: 0, billed: [], ready: false,
    productVersion: p?.version ?? 1, vatOverride: pr.vatOverride,
  };
}
function ensurePractice(l: LabState, input: ArriveInput): Practice {
  let pr = input.practiceId ? practice(l, input.practiceId) : l.practices.find(p => p.name.toLowerCase() === (input.practiceName ?? '').toLowerCase());
  if (!pr) {
    pr = { id: `pr-${(input.practiceName ?? 'new').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: input.practiceName ?? 'New practice', emails: [], address: [], terms: null, limit: null, limitCounts: 'overdue', overLimit: 'flag', cadence: 'shipment', statementLevel: 'practice', postageOncePerDay: true, postage: 'royal-mail', xeroContact: null, status: 'new', opening: 0, openingPaid: 0, credit: 0, reminders: 'lab', order: 1000 + l.practices.length, accountNo: nextAccountNo(l) };
    l.practices.push(pr);
  }
  return pr;
}
/** Round 2: the next account number in the lab's pattern (NF-0047, CL-019). */
export function nextAccountNo(l: LabState): string | undefined {
  let best: { pre: string; n: number; w: number } | null = null;
  for (const x of [...l.practices, ...l.dentists]) { const m = /^([A-Z]+-)(\d+)$/.exec(x.accountNo ?? ''); if (m && (!best || Number(m[2]) > best.n) && Number(m[2]) < 100) best = { pre: m[1], n: Number(m[2]), w: m[2].length }; }
  return best ? `${best.pre}${String(best.n + 1).padStart(best.w, '0')}` : undefined;
}
function ensureDentist(l: LabState, pr: Practice, input: ArriveInput): Dentist {
  let d = input.dentistId ? dentist(l, input.dentistId) : l.dentists.find(x => x.name.toLowerCase() === (input.dentistName ?? '').toLowerCase());
  if (!d) { d = { id: `dn-${(input.dentistName ?? 'new').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: input.dentistName ?? 'Dentist', emails: [], limit: null, credit: 0, opening: 0 }; l.dentists.push(d); }
  if (!linkOf(l, d.id, pr.id)) l.links.push({ dentistId: d.id, practiceId: pr.id, payer: 'practice', practicePricesApply: true });
  return d;
}

export const M = {
  /** A case arrives (scanner, clinic portal) or is booked in (paper). Prices every line, sets flags and questions. */
  arrive(l: LabState, input: ArriveInput): Case {
    const pr = ensurePractice(l, input); const d = ensureDentist(l, pr, input);
    const at = input.at ?? l.today;
    const jobN = l.business.next.job++;
    const c: Case = {
      id: input.id ?? uid('case'), caseNo: input.caseNo ?? `${l.business.prefixes.job}${jobN}`, practiceId: pr.id, dentistId: d.id, patient: input.patient,
      due: null, requested: input.due ?? null, input: input.input ?? 'scan', scanner: input.scanner, receivedAt: at, accepted: false, lines: [], questions: [],
      discount: null, note: '', timeline: [], flags: {},
    };
    if (input.due) {
      c.due = workingDayOnOrBefore(input.due);
      if (c.due !== input.due) log(c, l, `Due date ${fmtD(input.due)} is a closure day: moved to ${fmtD(c.due)}, the working day before. Clinic told.`);
    }
    log(c, l, input.input === 'impression' ? 'Booked in (paper prescription with impressions). Docket printed.' : `${input.scanner ?? 'Scanner'} case arrived. Booked itself in and priced every line.`);
    input.items.forEach((it, k) => {
      let pid: string | null = it.productId ?? null; let ask: string[] | null = null; let unmapped = false;
      if (!pid && it.orderType) {
        const m = l.orderTypes.find(o => o.orderType === it.orderType);
        if (!m || m.productId === null) unmapped = true; else if (m.productId === 'ask') { const w = (it.orderType.split(':').pop() ?? '').trim().toLowerCase(); ask = l.products.filter(p => !p.extra && !p.archived && p.name.toLowerCase().includes(w)).slice(0, 4).map(p => p.name); }
        else pid = m.productId;
        if (m) m.seen++;
      }
      const p = product(l, pid);
      const kind: Kind = it.kind === 'NHS' ? 'NHS' : 'Private';
      const ln = newLine(l, c, pid, p?.name ?? it.orderType ?? 'Item', it.qty ?? 1, kind, it.teeth);
      if (unmapped) { ln.why = { source: 'unmapped', label: 'Not mapped yet', text: `£0.00 · "${it.orderType}" isn't mapped to a product yet. Map it once and every waiting case is priced.`, candidates: [] }; c.questions.push({ id: uid('q'), lineId: ln.id, type: 'map', text: `"${it.orderType}" isn't mapped yet. Which product is it?`, options: l.products.filter(x => !x.extra && !x.archived).slice(0, 6).map(x => x.name) }); }
      if (ask) c.questions.push({ id: uid('q'), lineId: ln.id, type: 'ask', text: `"${it.orderType}" can mean several products. Which one is this?`, options: ask.length ? ask : l.products.filter(x => !x.extra).slice(0, 4).map(x => x.name) });
      if (it.kind === '?' && p?.nhs != null) c.questions.push({ id: uid('q'), lineId: ln.id, type: 'nhs', text: `NHS or private for ${p.name}? The order doesn't say.`, options: ['NHS', 'Private'] });
      c.lines.push(ln);
      if (input.urgentLine === k) { const u = l.products.find(x => x.extra === 'urgent'); if (u) { const ul = newLine(l, c, u.id, u.name, 1, 'Private'); c.lines.push(ul); c.urgent = true; } }
    });
    // Round 2: automatic add-ons (e.g. a printed model on every scan case), once per case.
    const via = input.input ?? 'scan';
    for (const ln of [...c.lines]) {
      for (const a of product(l, ln.productId)?.autoAddOns ?? []) {
        if (a.when !== 'always' && a.when !== via) continue;
        const ap = product(l, a.productId); if (!ap || ap.archived || c.lines.some(x => x.productId === ap.id)) continue;
        const al = newLine(l, c, ap.id, ap.name, 1, 'Private'); al.autoAdded = true; c.lines.push(al);
        log(c, l, `${ap.name} added automatically with ${ln.desc} (${a.when === 'always' ? 'every case' : `${a.when} cases`}), ${gbp(al.unit)}. Remove it if it isn't needed.`);
      }
    }
    // Checks on arrival.
    const hit = pr.overLimit === 'none' ? null : overLimit(l, pr.id, d.id);
    if (hit) { c.flags.overLimit = hit.text; log(c, l, `Flagged on arrival: ${hit.text}`); }
    if (hit && pr.overLimit === 'confirm') c.flags.waitingConfirm = true;
    if (hit && pr.overLimit === 'hold') {
      c.flags.held = hit.text; c.lines.forEach(x => { x.status = 'On Hold (Lab)'; });
      log(c, l, `On hold (lab) for overdue money: ${hit.text}. The practice isn't told. Accounts can release it; it releases itself when the balance drops under the limit.`);
    }
    if (pr.onStop) { c.flags.waitingConfirm = true; log(c, l, `Account on stop (${pr.onStop}): accepting needs confirmation`); }
    if (pr.status === 'new') c.flags.newPractice = true;
    if (!pr.emails.some(e => e.invoices)) c.flags.noEmail = true;
    const dup = l.cases.find(o => o.practiceId === pr.id && o.patient === c.patient && daysBetween(o.receivedAt, at) <= 7 && o.lines.some(x => c.lines.some(y => y.productId && y.productId === x.productId)));
    if (dup) c.flags.duplicateOf = dup.id;
    l.cases.unshift(c);
    return c;
  },
  accept(l: LabState, caseId: string, firstStep = 0, by = 'Lab'): string | null {
    const c = caseOf(l, caseId); if (!c) return 'No such case';
    if (c.flags.waitingConfirm) return 'Waiting for accounts to confirm';
    if (c.flags.held) return 'On hold for overdue money: Accounts release it first';
    c.accepted = true;
    for (const ln of c.lines) {
      if (lineDone(ln)) continue;
      const p = product(l, ln.productId);
      if (p?.extra) { ln.status = 'Accepted'; continue; }
      ln.stepIdx = Math.min(firstStep, Math.max(0, (p?.route.length ?? 1) - 1)); ln.step = p?.route[ln.stepIdx]?.name ?? '—'; ln.status = 'In Queue';
    }
    log(c, l, firstStep ? `Accepted, starting at ${c.lines[0]?.step} (earlier steps skipped)` : 'Accepted. Each line entered step 1 of its route.', by);
    return null;
  },
  confirmAccept(l: LabState, caseId: string, by = 'Accounts') { const c = caseOf(l, caseId); if (!c) return; c.flags.waitingConfirm = false; log(c, l, `Confirmed by ${by} despite the overdue balance`); M.accept(l, caseId, 0, by); },
  notApproved(l: LabState, caseId: string) { const c = caseOf(l, caseId); if (!c) return; c.lines.forEach(x => { x.status = 'Not Approved'; }); log(c, l, 'Not approved: lines closed, draft invoice removed'); },
  doneNext(l: LabState, lineId: string, by = 'Lab') {
    const f = lineOf(l, lineId); if (!f) return; const { c, ln } = f; const p = product(l, ln.productId); if (!p) return;
    if (ln.stepIdx < p.route.length - 1) { ln.stepIdx++; ln.step = p.route[ln.stepIdx].name; ln.status = 'In Production'; }
    else { ln.status = 'Quality Control'; ln.step = 'Ready to ship'; ln.ready = true; }
    log(c, l, `${ln.jobNo}: done → ${ln.step}`, by);
  },
  sendToSupplier(l: LabState, lineId: string, supplierId: string) {
    const f = lineOf(l, lineId); const s = l.suppliers.find(x => x.id === supplierId); if (!f || !s) return;
    f.ln.supplier = { id: s.id, backBy: addWorkingDays(l.today, s.leadDays) }; f.ln.label = 'With supplier';
    log(f.c, l, `${f.ln.jobNo}: sent to ${s.name}, back by ${fmtD(f.ln.supplier.backBy)}`);
  },
  markBack(l: LabState, lineId: string, date?: string) {
    const f = lineOf(l, lineId); if (!f?.ln.supplier) return; f.ln.supplier.back = date ?? l.today; f.ln.label = null;
    const p = product(l, f.ln.productId); if (p && f.ln.stepIdx < p.route.length - 1) { f.ln.stepIdx++; f.ln.step = p.route[f.ln.stepIdx].name; f.ln.status = 'In Production'; }
    log(f.c, l, `${f.ln.jobNo}: back from ${l.suppliers.find(x => x.id === f.ln.supplier!.id)?.name} on ${fmtD(f.ln.supplier.back)}`);
  },
  addLine(l: LabState, caseId: string, productId: string, qty = 1, kind: Kind = 'Private') { const c = caseOf(l, caseId); const p = product(l, productId); if (!c || !p) return; const ln = newLine(l, c, productId, p.name, qty, kind); if (c.accepted && !p.extra) ln.status = 'In Queue'; c.lines.push(ln); log(c, l, `Added ${p.name}, priced ${gbp(ln.unit)}`); return ln; },
  removeLine(l: LabState, lineId: string, chargeFor?: { price: number; reason: string }) {
    const f = lineOf(l, lineId); if (!f) return;
    if (chargeFor) { f.ln.unit = chargeFor.price; f.ln.typed = { by: 'Lab', reason: chargeFor.reason }; f.ln.why = { source: 'typed', label: 'Typed', text: `${gbp(chargeFor.price)} · Charge for work done: ${chargeFor.reason}`, candidates: [] }; f.ln.status = 'Quality Control'; f.ln.ready = true; log(f.c, l, `${f.ln.jobNo} removed; charging ${gbp(chargeFor.price)} for work done`); return; }
    f.ln.status = 'Cancelled'; log(f.c, l, f.ln.autoAdded ? `${f.ln.jobNo} ${f.ln.desc} (added automatically) removed: not needed on this case` : `${f.ln.jobNo} removed`);
  },
  answer(l: LabState, caseId: string, qid: string, answer: string, by = 'Lab') {
    const c = caseOf(l, caseId); const q = c?.questions.find(x => x.id === qid); if (!c || !q) return;
    q.answer = answer; q.by = by;
    const ln = c.lines.find(x => x.id === q.lineId);
    if (ln && (q.type === 'map' || q.type === 'ask')) {
      const p = l.products.find(x => x.name === answer); if (p) {
        if (q.type === 'map') { const ot = ln.desc; const m = l.orderTypes.find(o => o.orderType === ot); if (m) m.productId = p.id; else l.orderTypes.push({ orderType: ot, scanner: c.scanner ?? 'Scanner', productId: p.id, seen: 1 }); M.repriceWaiting(l, ot, p.id); }
        ln.productId = p.id; ln.desc = p.name; ln.step = p.route[0]?.name ?? '—'; reprice(l, c, ln);
      }
    }
    if (ln && q.type === 'nhs') { ln.kind = answer as Kind; reprice(l, c, ln); }
    if (ln && q.type === 'units') { const n = Number(/\d+/.exec(answer)?.[0] ?? ln.qty); if (answer.startsWith('Bill')) ln.qty = n; }
    log(c, l, `${q.text.split('?')[0]}? ${answer}`, by);
  },
  /** Mapping an order type once prices every waiting case (typed prices left alone). */
  repriceWaiting(l: LabState, orderType: string, productId: string) {
    for (const c of l.cases) for (const ln of c.lines) if (!ln.productId && ln.desc === orderType && !ln.typed && !lineDone(ln)) { ln.productId = productId; ln.desc = product(l, productId)!.name; reprice(l, c, ln); const q = c.questions.find(x => x.lineId === ln.id && !x.answer); if (q) { q.answer = ln.desc; q.by = 'Mapping'; } }
  },
  /** Change a line's product: the only thing that clears a typed price (with a note). */
  changeProduct(l: LabState, lineId: string, productId: string, by = 'Lab') {
    const f = lineOf(l, lineId); const p = product(l, productId); if (!f || !p) return;
    const had = f.ln.typed; f.ln.typed = undefined; f.ln.productId = p.id; f.ln.desc = p.name; f.ln.productVersion = p.version;
    reprice(l, f.c, f.ln);
    log(f.c, l, `${f.ln.jobNo} changed to ${p.name}, priced ${gbp(f.ln.unit)}${had ? ` (typed price ${had.reason} cleared)` : ''}`, by);
  },
  /** Connect Xero: open invoices and their contacts are posted; numbering carries on from the portal. */
  connectXero(l: LabState, from = l.today) {
    l.xero.connected = true; l.xero.lockDate = null;
    const open = l.invoices.filter(i => isOpenStatus(i));
    for (const i of open) i.xero = 'posted';
    l.xero.queue = 0;
    l.xero.log.unshift({ at: l.today, text: `Xero connected from ${fmtD(from)}: ${open.length} open invoice(s) and their contacts posted. Earlier months stay as exports for the accountant. Numbering carries on from ${l.business.prefixes.inv}${l.business.next.inv}.` });
  },
  typePrice(l: LabState, lineId: string, price: number, reason: string, by = 'Sarah') { const f = lineOf(l, lineId); if (!f) return; f.ln.unit = price; f.ln.typed = { by, reason }; f.ln.why = { source: 'typed', label: 'Typed', text: `${gbp(price)} · Typed by ${by}: ${reason}. Never re-priced.`, candidates: f.ln.why.candidates }; log(f.c, l, `${by} typed ${gbp(price)} on ${f.ln.desc} (${reason})`, by); },
  setKind(l: LabState, lineOrCaseId: string, kind: Kind) {
    const c = caseOf(l, lineOrCaseId); const lines = c ? c.lines.filter(x => !product(l, x.productId)?.extra) : [lineOf(l, lineOrCaseId)?.ln].filter(Boolean) as Line[];
    const cc = c ?? lineOf(l, lineOrCaseId)?.c; if (!cc) return;
    for (const ln of lines) { ln.kind = kind; reprice(l, cc, ln); }
    log(cc, l, `${c ? 'All lines' : lines[0]?.desc} set to ${kind}`);
  },
  setDiscount(l: LabState, caseId: string, d: Case['discount']) { const c = caseOf(l, caseId); if (!c) return; c.discount = d; log(c, l, d ? `Discount ${d.mode === 'percent' ? `${d.value}%` : gbp(d.value)} (${d.reason})` : 'Discount removed'); },
  addCharge(l: LabState, caseId: string, charge: string | { desc: string; price: number; vat: VatCode }) {
    const c = caseOf(l, caseId); if (!c) return;
    if (typeof charge === 'string') { const p = product(l, charge); if (!p) return; if (p.extra === 'urgent') { c.urgent = true; } const ln = newLine(l, c, p.id, p.name, 1, 'Private'); c.lines.push(ln); log(c, l, `Added ${p.name} ${gbp(ln.unit)}`); return; }
    const ln = newLine(l, c, null, charge.desc, 1, 'Private'); ln.unit = charge.price; ln.typed = { by: 'Lab', reason: 'one-off charge' }; ln.vatOverride = charge.vat; ln.why = { source: 'typed', label: 'Typed', text: `${gbp(charge.price)} · One-off charge`, candidates: [] }; ln.status = c.accepted ? 'Quality Control' : 'Received'; ln.ready = true;
    c.lines.push(ln); log(c, l, `Added ${charge.desc} ${gbp(charge.price)}`);
  },
  markUrgent(l: LabState, caseId: string) { const u = l.products.find(x => x.extra === 'urgent'); const c = caseOf(l, caseId); if (u && c && !c.urgent) { M.addCharge(l, caseId, u.id); if (c.due) { c.due = addWorkingDays(l.today, 2); log(c, l, `Urgent: due date moved to ${fmtD(c.due)}`); } } },
  remake(l: LabState, lineId: string, fault: Fault, startStep = 0): Line | undefined {
    const f = lineOf(l, lineId); if (!f) return; const { c, ln } = f; const p = product(l, ln.productId);
    const n = c.lines.length + 1;
    const unit = remakeUnit(l, ln.unit, fault);
    const pct = l.rules.remake[fault];
    const r: Line = { ...structuredClone(ln), id: uid('ln'), jobNo: `${c.caseNo}-${n}`, unit, remakeOf: ln.id, fault, billed: [], stagesBilled: 0, ready: false, status: 'In Queue', stepIdx: startStep, step: p?.route[startStep]?.name ?? '—', label: null, supplier: undefined,
      why: { source: 'remake', label: `Remake, ${fault} fault`, text: `${gbp(unit)} · Remake, ${fault === 'lab' ? 'our' : fault} fault: ${gbp(ln.unit)} × ${pct}%.${fault === 'lab' ? ' Ships as No invoice (Remake, our side).' : ''}`, candidates: [{ label: 'Original', price: ln.unit }] } };
    if (fault === 'lab') r.noInvoice = 'Remake, our side';
    c.lines.push(r); log(c, l, `Remake of ${ln.jobNo} (${fault} fault), starting at ${r.step}. ${ln.billed[0]?.inv ?? 'The original'} stays: the first piece was supplied.`);
    return r;
  },
  cancel(l: LabState, caseId: string, chargeFor?: { price: number; reason: string }) {
    const c = caseOf(l, caseId); if (!c) return;
    for (const ln of c.lines.filter(x => !lineDone(x))) { if (chargeFor && ln === c.lines.find(x => !lineDone(x))) { M.removeLine(l, ln.id, chargeFor); continue; } ln.status = 'Cancelled'; }
    log(c, l, chargeFor ? `Cancelled after work: charging ${gbp(chargeFor.price)} for work done` : 'Cancelled: draft removed');
  },
  /** Ship (or Bill now). Returns the invoice numbers sent and ids made ready. */
  ship(l: LabState, caseIds: string[], o: ShipOpts & { choice: 'now' | 'later' | 'none'; reason?: string; photo?: boolean; tracking?: string; by?: string } = { choice: 'now' }): { sent: string[]; ready: string[]; held: number; blocked?: string; monthEnd: string[] } {
    const plan = shipPlan(l, caseIds, o);
    const res = { sent: [] as string[], ready: [] as string[], held: plan.held.length, monthEnd: [] as string[], blocked: undefined as string | undefined };
    let choice = o.choice;
    if (choice === 'none' && caseIds.length > 1) choice = 'later';
    if (choice === 'now' && plan.questions.length) { res.blocked = `Answer first: ${plan.questions[0].text}`; choice = 'later'; }
    // Mark lines shipped.
    const shippedIds = new Set<string>();
    for (const id of caseIds) {
      const c = caseOf(l, id); if (!c) continue;
      const lines = o.billNow ? [] : (o.lines ? c.lines.filter(x => o.lines!.includes(x.id)) : shippableLines(l, c));
      for (const ln of lines) {
        shippedIds.add(ln.id);
        const st = stagesOf(l, ln);
        if (st && ln.stagesBilled < st.length - 1) { const visit = !!st[ln.stagesBilled].visit; ln.label = visit ? 'At practice' : null; ln.status = visit ? 'On Hold (Practice)' : 'In Production'; ln.ready = false; }
        else { ln.status = 'Shipped'; ln.label = null; ln.ready = true; }
      }
      if (o.tracking) c.tracking = o.tracking; if (o.photo) c.photo = true;
      if (!o.billNow) log(c, l, `Shipped${lines.length < c.lines.length ? ` (${lines.length} of ${c.lines.length} lines)` : ''}${o.tracking ? `, tracking ${o.tracking}` : ''}`, o.by);
    }
    for (const id of plan.held) { const f = lineOf(l, id); if (f) { f.ln.ready = true; log(f.c, l, `${f.ln.jobNo} held on the draft until the case is complete`); } }
    if (choice === 'none') {
      for (const pi of plan.invoices) for (const x of pi.lines) { const f = lineOf(l, x.lineId); if (f) { f.ln.noInvoice = o.reason || 'No invoice'; f.ln.billed.push({ inv: 'No invoice', amount: 0 }); } }
      const c = caseOf(l, caseIds[0]); if (c) log(c, l, `Shipped with no invoice: ${o.reason}`);
      return res;
    }
    for (const pi of plan.invoices) {
      if (!pi.lines.length && !pi.extras.length) continue;
      const lines = toInvLines(pi);
      if (pi.monthEnd) {
        let me = l.invoices.find(i => i.monthEnd === pi.monthEnd && samePayer(i.payer, pi.payer) && i.status === 'month-end');
        if (!me) { me = { id: uid('inv'), number: null, payer: pi.payer, practiceId: pi.practiceId, lines: [], discount: null, status: 'month-end', issuedAt: null, dueAt: null, paid: 0, credited: 0, payments: [], monthEnd: pi.monthEnd, xero: 'none', timeline: [{ at: l.today, text: `Month-end invoice for ${monthName(pi.monthEnd)} started` }] }; l.invoices.push(me); }
        me.lines.push(...lines); log(me, l, `Added ${pi.lines.length} line(s) from ${pi.lines.map(x => x.caseNo).filter((v, k, a) => a.indexOf(v) === k).join(', ')}`);
        res.monthEnd.push(pi.payerName);
        for (const x of pi.lines) { const f = lineOf(l, x.lineId); if (f) { recordBilled(l, f.ln, `${monthName(pi.monthEnd)} month-end`, x.amount, x.stage); if (product(l, f.ln.productId)?.extra) f.ln.status = 'Shipped'; } }
        continue;
      }
      const c0 = caseOf(l, pi.caseIds[0]);
      const inv: Invoice = { id: uid('inv'), number: null, payer: pi.payer, practiceId: pi.practiceId, lines, discount: pi.caseIds.length === 1 && c0?.discount ? { mode: c0.discount.mode, value: c0.discount.value, reason: c0.discount.reason } : null, status: 'ready', issuedAt: null, dueAt: null, paid: 0, credited: 0, payments: [], xero: 'none', timeline: [{ at: l.today, text: o.billNow ? 'Bill now' : 'Shipped' }], dentistId: pi.dentistId };
      l.invoices.push(inv);
      if (pi.lateFees.length) markLateCharged(l, pi.lateFees, 'this invoice');
      if (pi.credit > 0 && o.useCredit) inv.creditUsed = pi.credit;
      for (const x of pi.lines) { const f = lineOf(l, x.lineId); if (f) { f.ln.billed.push({ inv: inv.id, amount: x.amount, stage: shipAmount(l, f.ln).stageIdx }); if (f.ln.billed.length && stagesOf(l, f.ln)) f.ln.stagesBilled = Math.min(f.ln.stagesBilled + 1, stagesOf(l, f.ln)!.length); if (product(l, f.ln.productId)?.billing === 'billnow' || product(l, f.ln.productId)?.extra) f.ln.status = 'Shipped'; } }
      if (choice === 'now') { send(l, inv); res.sent.push(inv.number!); } else res.ready.push(inv.id);
    }
    // Stages at 0% still move on.
    for (const id of caseIds) { const c = caseOf(l, id); if (!c) continue; for (const ln of c.lines) if (shippedIds.has(ln.id) && stagesOf(l, ln) && !plan.invoices.some(pi => pi.lines.some(x => x.lineId === ln.id))) { ln.stagesBilled++; } }
    return res;
  },
  billNow(l: LabState, caseId: string, lineIds: string[], choice: 'now' | 'later' = 'now') { return M.ship(l, [caseId], { choice, lines: lineIds, billNow: true }); },
  /** Advance a staged line to its next visit (bite block, try-in) without billing (0% stages). Used by Done → next on visit steps. */
  sendReady(l: LabState, ids: string[]): string[] { const out: string[] = []; for (const id of ids) { const i = l.invoices.find(x => x.id === id); if (i?.status === 'ready') { send(l, i); out.push(i.number!); } } return out; },
  /** Round 2: release a case held for overdue money. Lines go back to where they were (Received, or In Queue if accepted). */
  release(l: LabState, caseId: string, by = 'Accounts'): boolean {
    const c = caseOf(l, caseId); if (!c?.flags.held) return false;
    c.flags.held = undefined;
    c.lines.forEach(x => { if (x.status === 'On Hold (Lab)') x.status = c.accepted ? 'In Queue' : 'Received'; });
    log(c, l, by === 'Balance under the limit' ? 'Released: the balance is back under the limit' : `Released by ${by}`, by);
    return true;
  },
  /** Round 2: a new invoice on an account, not from a case (typed lines or catalog products). Saved as a draft; sendInvoice numbers it. */
  newInvoice(l: LabState, input: { payer: Payer; practiceId: string; dentistId?: string; lines: { desc: string; qty: number; price: number; vat: VatCode; productId?: string }[]; note?: string }): Invoice {
    const lines: InvLine[] = input.lines.filter(x => x.qty && x.desc.trim()).map(x => { const p = product(l, x.productId); return { desc: x.desc, qty: x.qty, unit: r2(x.price), vat: x.vat, noDiscount: p ? !p.discountable : undefined }; });
    const inv: Invoice = { id: uid('inv'), number: null, payer: input.payer, practiceId: input.practiceId, lines, discount: null, status: 'draft', issuedAt: null, dueAt: null, paid: 0, credited: 0, payments: [], xero: 'none', note: input.note, timeline: [{ at: l.today, text: `New invoice for ${payerName(l, input.payer)} (not from a case)` }], dentistId: input.dentistId };
    l.invoices.push(inv); return inv;
  },
  /** Round 2: send a draft or ready invoice: next number, dated today, emailed, posted. Returns the number. */
  sendInvoice(l: LabState, invId: string): string | null {
    const i = l.invoices.find(x => x.id === invId); if (!i || (i.status !== 'draft' && i.status !== 'ready') || !i.lines.length) return null;
    send(l, i); return i.number;
  },
  voidReissue(l: LabState, invId: string): string | null {
    const i = l.invoices.find(x => x.id === invId); if (!i || i.paid > 0 || i.credited > 0 || !isOpenStatus(i)) return null;
    const copy: Invoice = { ...structuredClone(i), id: uid('inv'), number: null, status: 'ready', issuedAt: null, dueAt: null, paid: 0, credited: 0, payments: [], reissueOf: i.id, xero: 'none', timeline: [{ at: l.today, text: `Reissue of ${i.number}. Change it, then send: it gets the next number.` }] };
    i.status = 'void'; i.reissuedAs = copy.id; log(i, l, `Voided ${i.number} to reissue it`); xero(l, `Invoice ${i.number} voided`);
    l.invoices.push(copy); return copy.id;
  },
  creditNote(l: LabState, input: { invoiceId: string; lines: CreditNote['lines']; reason: string; apply: CreditNote['apply']; at?: string }): { number?: string; error?: string } {
    const i = l.invoices.find(x => x.id === input.invoiceId); if (!i?.number) return { error: 'No such invoice' };
    const at = input.at ?? l.today;
    const err = closedCheck(l, at); if (err) return { error: err };
    const amount = r2(input.lines.reduce((n, x) => n + x.qty * x.price * (1 + vatRate(l, x.vat) / 100), 0));
    const left = r2(invTotal(l, i) - l.creditNotes.filter(c => c.invoiceId === i.id).reduce((n, c) => n + c.total, 0));
    if (amount <= 0 || amount > left + 0.004) return { error: `A credit note can't exceed what's left to credit (${gbp(left)})` };
    const number = nextNo(l, 'cn');
    l.creditNotes.push({ id: uid('cn'), number, invoiceId: i.id, payer: i.payer, practiceId: i.practiceId, at, lines: input.lines, reason: input.reason, apply: input.apply, total: amount });
    const acc = payerCredit(l, i.payer);
    if (input.apply === 'invoice') { const off = Math.min(amount, Math.max(0, r2(invTotal(l, i) - i.paid - i.credited))); i.credited = r2(i.credited + off); const extra = r2(amount - off); if (extra > 0) acc.add(extra); }
    else if (input.apply === 'credit') acc.add(amount);
    if (r2(invTotal(l, i) - i.paid - i.credited) <= 0.004 && i.status !== 'paid') i.status = i.paid > 0 ? 'paid' : 'credited';
    log(i, l, `${number} ${gbp(amount)} (${input.reason})${input.apply === 'refund' ? ', refunded' : ''}`);
    xero(l, `Credit note ${number} ${gbp(amount)}, ${payerName(l, i.payer)}`);
    return { number };
  },
  accountCredit(l: LabState, input: { payer: Payer; dentistId?: string | null; lines: CreditNote['lines']; reason: string; apply: 'credit' | 'refund' }): string | null {
    const amount = r2(input.lines.reduce((n, x) => n + x.qty * x.price * (1 + vatRate(l, x.vat) / 100), 0)); if (amount <= 0) return null;
    const number = nextNo(l, 'cn');
    l.creditNotes.push({ id: uid('cn'), number, invoiceId: null, payer: input.payer, practiceId: input.payer.type === 'practice' ? input.payer.id : '', at: l.today, lines: input.lines, reason: input.reason, apply: input.apply, total: amount });
    if (input.apply === 'credit') payerCredit(l, input.payer).add(amount);
    xero(l, `Credit note ${number} ${gbp(amount)} on account, ${payerName(l, input.payer)}`);
    return number;
  },
  /** Late payment charges as their own invoice, sent now. */
  chargeLate(l: LabState, practiceId: string): string | null {
    const payer: Payer = { type: 'practice', id: practiceId };
    const fees = lateFees(l, payer); if (!fees.length) return null;
    const inv: Invoice = { id: uid('inv'), number: null, payer, practiceId, lines: lateLines(l, fees), discount: null, status: 'ready', issuedAt: null, dueAt: null, paid: 0, credited: 0, payments: [], late: true, xero: 'none', timeline: [{ at: l.today, text: 'Late payment charges' }] };
    l.invoices.push(inv); markLateCharged(l, fees, 'a late payment invoice'); send(l, inv); return inv.number;
  },
  pauseLate(l: LabState, practiceId: string, off: boolean) { const p = practice(l, practiceId); if (p) p.lateOff = off; },
  // Money in.
  addMoneyIn(l: LabState, input: { amount: number; payer: string; ref: string; via?: MoneyIn['via']; at?: string; to?: Payer | null; bankRef?: string }): MoneyIn {
    const found = input.to ? { to: input.to, by: 'manual' as const } : identifyPayer(l, input.payer, input.ref);
    const m: MoneyIn = { id: uid('mi'), at: input.at ?? l.today, amount: input.amount, payer: input.payer, ref: input.ref, via: input.via ?? 'Bank feed', to: found?.to ?? null, status: 'to-allocate' };
    if (found) m.matchedBy = found.by;
    if (input.bankRef) m.bankRef = input.bankRef;
    l.moneyIn.unshift(m); return m;
  },
  importCsv(l: LabState, rows: { date: string; amount: number; payer: string; ref: string }[]) { return rows.map(r => M.addMoneyIn(l, { ...r, at: r.date, via: 'CSV' })); },
  assignPayer(l: LabState, paymentId: string, payer: Payer) {
    const m = l.moneyIn.find(x => x.id === paymentId); if (!m) return; m.to = payer; m.matchedBy = 'manual';
    const rec = payer.type === 'practice' ? practice(l, payer.id) : payer.type === 'dentist' ? dentist(l, payer.id) : undefined;
    if (rec) rec.payerNames = [...new Set([...(rec.payerNames ?? []), m.payer])];
  },
  allocate(l: LabState, paymentId: string, excluded: string[] = [], leftover: 'part' | 'credit' = 'part'): string {
    const m = l.moneyIn.find(x => x.id === paymentId); if (!m?.to) return '';
    const p = allocationPlan(l, paymentId, excluded, leftover);
    const paid: string[] = []; let part = ''; let opening = 0;
    for (const r of p.rows) {
      if (!r.pays) continue;
      if (r.opening) { const pr = practice(l, m.to.id)!; pr.openingPaid = r2(pr.openingPaid + r.pays); opening = r.pays; paid.push('balance from before'); continue; }
      const i = l.invoices.find(x => x.id === r.id)!;
      i.paid = r2(i.paid + r.pays); i.payments.push({ at: m.at, amount: r.pays, from: m.payer });
      i.status = r.after === 'paid' ? 'paid' : 'part-paid';
      log(i, l, `${r.after === 'paid' ? 'Paid' : `Part-paid ${gbp(r.pays)}`} from ${m.payer}`);
      if (r.after === 'paid') paid.push(i.number!); else part = i.number!;
    }
    if (p.left > 0) payerCredit(l, m.to).add(p.left);
    m.status = 'allocated'; m.result = `${paid.join(', ')}${part ? `; part-paid ${part}` : ''}${p.left > 0 ? `; ${gbp(p.left)} credit` : ''}${opening ? ` opening:${opening}` : ''}`;
    xero(l, `Batch payment ${gbp(m.amount)} from ${m.payer}: ${paid.length + (part ? 1 : 0)} item(s). Bank line ready to match`);
    // Round 2: cases held for overdue money release themselves once the account is back under its limit.
    for (const c of l.cases.filter(x => x.flags.held && (m.to!.type === 'practice' ? x.practiceId === m.to!.id : x.dentistId === m.to!.id))) if (!overLimit(l, c.practiceId, c.dentistId)) M.release(l, c.id, 'Balance under the limit');
    return m.result;
  },
  // Statements and months.
  monthEndRun(l: LabState, month: string, sendIt: boolean): { invoices: string[]; statements: string[] } {
    const invs: string[] = [];
    for (const i of l.invoices.filter(x => x.status === 'month-end' && x.monthEnd === month)) { send(l, i); invs.push(i.number!); }
    const from = `${month}-01`, to = endOfMonth(from);
    const sts: string[] = [];
    for (const t of statementTargets(l)) {
      const st = buildStatement(l, t.payer, t.dentistId, from, to, 'month-end');
      if (!st.rows.length && !st.opening && !st.closing) continue;
      st.number = nextNo(l, 'st');
      if (sendIt) { st.sentTo = statementEmails(l, t.payer); st.byPost = !st.sentTo.length; st.status = 'sent'; }
      l.statements.push(st); sts.push(st.number);
    }
    if (!l.closedMonths.includes(month)) l.closedMonths.push(month);
    return { invoices: invs, statements: sts };
  },
  reopenMonth(l: LabState, month: string, reason: string): string | null {
    if (!reason.trim()) return 'Give a reason';
    if (l.xero.lockDate && endOfMonth(`${month}-01`) <= l.xero.lockDate) return `Xero is locked up to ${fmtD(l.xero.lockDate)}: date it today instead`;
    l.closedMonths = l.closedMonths.filter(x => x !== month); l.reopened = { month, reason }; return null;
  },
  closeMonth(l: LabState, month: string) { if (!l.closedMonths.includes(month)) l.closedMonths.push(month); if (l.reopened?.month === month) l.reopened = null; },
  /** Accounts whose statement for a reopened month would change. */
  changedStatements(l: LabState, month: string) {
    return l.statements.filter(s => s.month === month && s.status === 'sent' && s.kind === 'month-end').map(s => {
      const n = buildStatement(l, s.payer, s.dentistId ?? null, s.from, s.to, s.kind);
      return { st: s, next: n, changed: statementSig(n) !== statementSig(s) };
    }).filter(x => x.changed);
  },
  regenerate(l: LabState, statementId: string): { number?: string; error?: string } {
    const s = l.statements.find(x => x.id === statementId); if (!s) return { error: 'No such statement' };
    const n = buildStatement(l, s.payer, s.dentistId ?? null, s.from, s.to, s.kind);
    if (statementSig(n) === statementSig(s)) return { error: `No changes since ${s.number}` };
    n.number = nextNo(l, 'st'); n.replaces = s.number; n.reason = l.reopened?.reason ?? 'Correction'; n.status = 'sent'; n.sentTo = statementEmails(l, s.payer); n.byPost = !n.sentTo.length;
    s.status = 'replaced'; s.replacedBy = n.number;
    l.statements.push(n); return { number: n.number };
  },
  resendStatement(l: LabState, id: string) { const s = l.statements.find(x => x.id === id); if (s) { s.sentTo = statementEmails(l, s.payer); s.at = l.today; s.status = s.status === 'replaced' ? 'replaced' : 'sent'; } },
  statementToDate(l: LabState, payer: Payer, dentistId: string | null = null): Statement { const st = buildStatement(l, payer, dentistId, `${monthOf(l.today)}-01`, l.today, 'month-to-date'); st.number = nextNo(l, 'st'); l.statements.push(st); return st; },
  // Catalog and lists.
  /** How many open drafts a change touches, the money difference, and how many typed prices are left alone. */
  previewChange(l: LabState, mutate: (draft: LabState) => void): { drafts: number; delta: number; typed: number } {
    const after = structuredClone(l); mutate(after);
    let drafts = 0, delta = 0, typed = 0;
    for (const c of l.cases) {
      let touched = false;
      for (const ln of c.lines) {
        if (lineDone(ln) || ln.billed.length || !ln.productId) continue;
        if (ln.typed) { typed++; continue; }
        const np = priceFor(after, { productId: ln.productId, practiceId: c.practiceId, dentistId: c.dentistId, kind: ln.kind, payer: ln.payer }).unit;
        if (Math.abs(np - ln.unit) > 0.004) { touched = true; delta = r2(delta + (np - ln.unit) * ln.qty); }
      }
      if (touched) drafts++;
    }
    return { drafts, delta, typed };
  },
  updateDrafts(l: LabState) { for (const c of l.cases) for (const ln of c.lines) if (!lineDone(ln) && !ln.billed.length && ln.productId && !ln.typed && !ln.remakeOf) reprice(l, c, ln); },
  updateProduct(l: LabState, id: string, patch: Partial<Product>, opts: { alsoUpdateDrafts?: boolean } = {}) {
    const p = product(l, id); if (!p) return; Object.assign(p, patch); p.version++;
    if (opts.alsoUpdateDrafts) M.updateDrafts(l);
  },
  mapOrderType(l: LabState, orderType: string, productId: string | 'ask') {
    const m = l.orderTypes.find(o => o.orderType === orderType); if (m) m.productId = productId; else l.orderTypes.push({ orderType, scanner: orderType.split(':')[0], productId, seen: 0 });
    if (productId !== 'ask') M.repriceWaiting(l, orderType, productId);
  },
  archiveProduct(l: LabState, id: string) { const p = product(l, id); if (p) p.archived = true; },
  createList(l: LabState, input: Omit<PriceList, 'id'>): string { const id = uid('pl'); l.lists.push({ ...input, id }); return id; },
  setListPrice(l: LabState, listId: string, productId: string, price: number | null, alsoUpdateDrafts = false) { const x = l.lists.find(y => y.id === listId); if (!x) return; if (price == null) delete x.fixed[productId]; else x.fixed[productId] = price; if (alsoUpdateDrafts) M.updateDrafts(l); },
  setListPct(l: LabState, listId: string, pct: number | null, alsoUpdateDrafts = false) { const x = l.lists.find(y => y.id === listId); if (!x) return; x.pctOff = pct; if (alsoUpdateDrafts) M.updateDrafts(l); },
  applyList(l: LabState, listId: string, ids: string[]) { const x = l.lists.find(y => y.id === listId); if (x) x.appliesTo = [...new Set(ids)]; },
  // Customers.
  updatePractice(l: LabState, id: string, patch: Partial<Practice>) { const p = practice(l, id); if (p) Object.assign(p, patch); },
  setLink(l: LabState, dentistId: string, practiceId: string, patch: Partial<Link>) { let k = linkOf(l, dentistId, practiceId); if (!k) { k = { dentistId, practiceId, payer: 'practice', practicePricesApply: true }; l.links.push(k); } Object.assign(k, patch); },
  mergeDentists(l: LabState, keepId: string, dropId: string) {
    for (const k of l.links.filter(x => x.dentistId === dropId)) { if (!linkOf(l, keepId, k.practiceId)) k.dentistId = keepId; }
    l.links = l.links.filter(x => x.dentistId !== dropId);
    l.cases.forEach(c => { if (c.dentistId === dropId) c.dentistId = keepId; }); l.invoices.forEach(i => { if (i.dentistId === dropId) i.dentistId = keepId; });
    l.dentists = l.dentists.filter(d => d.id !== dropId);
  },
  setGroup(l: LabState, groupId: string, patch: Partial<LabState['groups'][number]>) { const g = l.groups.find(x => x.id === groupId); if (g) Object.assign(g, patch); },
  putOnStop(l: LabState, practiceId: string, reason: string | null) { const p = practice(l, practiceId); if (p) p.onStop = reason; },
  addNote(l: LabState, practiceId: string, text: string, by = 'Lab', remind?: string) { l.notes.unshift({ at: l.today, by, practiceId, text, remind }); },
};
function payerCredit(l: LabState, p: Payer) {
  const rec = p.type === 'practice' ? practice(l, p.id) : p.type === 'dentist' ? dentist(l, p.id) : undefined;
  return { add(n: number) { if (rec) rec.credit = r2(rec.credit + n); } };
}
function reprice(l: LabState, c: Case, ln: Line) {
  if (ln.typed || !ln.productId) return;
  const pr = priceFor(l, { productId: ln.productId, practiceId: c.practiceId, dentistId: c.dentistId, kind: ln.kind, payer: ln.payer });
  ln.unit = pr.unit; ln.why = pr.why; ln.vatOverride = pr.vatOverride;
}
function recordBilled(_l: LabState, ln: Line, inv: string, amount: number, stage?: string) {
  ln.billed.push({ inv, amount, stage: stage ? Number(/Stage (\d+)/.exec(stage)?.[1] ?? 1) - 1 : undefined });
  if (stage) ln.stagesBilled++;
}
function closedCheck(l: LabState, date: string): string | null {
  const m = monthOf(date);
  if (l.xero.lockDate && date <= l.xero.lockDate) return `Xero is locked up to ${fmtD(l.xero.lockDate)}: date it after that`;
  if (l.closedMonths.includes(m)) return `${monthName(m)} is closed. Reopen ${monthName(m)} first, with a reason`;
  return null;
}
/** Number it, date it, email it, post it. */
function send(l: LabState, i: Invoice) {
  i.number = nextNo(l, 'inv');
  i.issuedAt = l.today; i.dueAt = dueFrom(l, i.practiceId, l.today);
  i.status = 'sent';
  if (i.creditUsed) { i.paid = r2(i.paid + i.creditUsed); i.payments.push({ at: l.today, amount: i.creditUsed, from: 'Account credit' }); const acc = i.payer.type === 'practice' ? practice(l, i.payer.id) : i.payer.type === 'dentist' ? dentist(l, i.payer.id) : undefined; if (acc) acc.credit = r2(acc.credit - i.creditUsed); if (i.paid >= invTotal(l, i) - 0.004) i.status = 'paid'; }
  if (i.monthEnd) i.status = i.status === 'paid' ? 'paid' : 'sent';
  const to = invoiceEmails(l, i.payer);
  // Round 2: £0 invoices stay out of Xero unless the lab turns it on.
  const zeroOut = invTotal(l, i) === 0 && !l.rules.zeroToXero;
  i.xero = zeroOut ? 'none' : l.xero.connected ? 'posted' : 'not-connected';
  const dl = deliveryFor(l, i.payer);
  const where = dl.mode === 'statements-only' ? 'kept for the month-end statement (statements only, not emailed)' : dl.mode === 'group-central' && groupOf(l, i.practiceId) ? `the group's central accounts (${groupOf(l, i.practiceId)!.headOffice.email})` : to.length ? to.join(', ') : 'the practice (no billing email: printed with the case)';
  log(i, l, `${i.number} ${dl.mode === 'statements-only' ? '' : 'sent to '}${where}${dl.printWithCase && to.length ? ', and printed with the case' : ''}${zeroOut ? '. £0.00: not posted to Xero' : l.xero.connected ? ', posted to Xero' : ''}`);
  if (!zeroOut) xero(l, `Invoice ${i.number} ${gbp(invTotal(l, i))}, ${payerName(l, i.payer)}`);
}
/** Round 2: how a payer's invoices are delivered (default: email every invoice). */
export function deliveryFor(l: LabState, p: Payer): NonNullable<Practice['delivery']> {
  const rec = p.type === 'practice' ? practice(l, p.id) : p.type === 'dentist' ? dentist(l, p.id) : undefined;
  return rec?.delivery ?? { mode: 'every', printWithCase: false };
}
/** Round 2: an account's number (practice or self-paying dentist). */
export const accountNoOf = (l: LabState, p: Payer): string | null => (p.type === 'practice' ? practice(l, p.id)?.accountNo : p.type === 'dentist' ? dentist(l, p.id)?.accountNo : undefined) ?? null;
/** Round 2: cases held for overdue money (To do: "N cases held for overdue money"). */
export const heldCases = (l: LabState) => l.cases.filter(c => !!c.flags.held);
/** Round 2: money in with no payer found (To do: "N payments to allocate by hand"). */
export const unmatchedMoney = (l: LabState) => l.moneyIn.filter(m => m.status === 'to-allocate' && !m.to);
// ── Round 2 · Insights (history + live January) ──────────────────────────────
export type Health = 'Growing' | 'Steady' | 'Slowing' | 'Gone quiet' | 'New';
export interface Aged { current: number; d30: number; d60: number; d90: number }
export interface InsightsData {
  months: string[];
  lab: { income: number[]; cases: number[] };
  practices: { id: string; name: string; income: number[]; cases: number[]; owed: number; overdue: number; aged: Aged; health: Health; lastCaseDays: number; reasons: string[] }[];
  dentists: { id: string; name: string; practiceId: string; income: number[]; cases: number[]; health: Health; lastCaseDays: number; usual: string; remakeRate: number; remakes: number; reasons: string[] }[];
  products: { id: string; name: string; discipline: string; units: number[]; income: number[] }[];
  aged: Aged;
}
/** Health from cases a month: New (first case in the last 5 complete months), Gone quiet (no case for 45+ days),
 *  else the last 3 complete months against the 3 before: +20% Growing, −20% Slowing, otherwise Steady. */
export function healthOf(cases: number[], complete: number, lastCaseDays: number): { health: Health; change: number } {
  const first = cases.findIndex(x => x > 0);
  const avg = (a: number, b: number) => cases.slice(Math.max(0, a), Math.max(0, b)).reduce((n, x) => n + x, 0) / 3;
  const recent = avg(complete - 3, complete), prior = avg(complete - 6, complete - 3);
  const change = prior ? Math.round((recent / prior - 1) * 100) : 0;
  if (first < 0 || first >= complete - 5) return { health: 'New', change };
  if (lastCaseDays > 45) return { health: 'Gone quiet', change };
  return { health: change >= 20 ? 'Growing' : change <= -20 ? 'Slowing' : 'Steady', change };
}
function agedOf(l: LabState, invs: Invoice[], opening = 0): Aged {
  const a: Aged = { current: 0, d30: 0, d60: 0, d90: 0 };
  for (const i of invs) { const o = owedOn(l, i); if (!o) continue; const age = daysBetween(i.dueAt ?? i.issuedAt ?? l.today, l.today); if (age <= 0) a.current += o; else if (age <= 30) a.d30 += o; else if (age <= 60) a.d60 += o; else a.d90 += o; }
  a.d90 += opening;
  (Object.keys(a) as (keyof Aged)[]).forEach(k => { a[k] = r2(a[k]); });
  return a;
}
/** Insights: 12 months (Feb 2026 to Jan 2027) of history, January pro-rated to the lab's day, plus the live January cases and invoices. */
export function insightsData(l: LabState): InsightsData {
  const h = historyFor(l.id);
  const months = h.months; const n = months.length; const last = months[n - 1];
  const tm = monthOf(l.today);
  // How much of the last month has happened (history is a whole month).
  const frac = tm > last ? 1 : tm < last ? 0 : Math.min(1, Number(l.today.slice(8)) / Number(endOfMonth(`${last}-01`).slice(8)));
  const complete = months.filter(m => m < tm).length;
  const scale = (a: number[], money: boolean) => a.map((x, k) => (k === n - 1 ? (money ? r2(x * frac) : Math.round(x * frac)) : x));
  const zeros = () => Array.from({ length: n }, () => 0);
  const P = new Map<string, { income: number[]; cases: number[]; products: Record<string, number[]>; lastCase: string | null }>();
  const D = new Map<string, { income: number[]; cases: number[]; practiceId: string; usual: string; lastCase: string | null }>();
  const lastFromHistory = (cases: number[]) => { let k = -1; cases.forEach((x, j) => { if (x > 0 && (j < n - 1 || frac > 0)) k = j; }); return k < 0 ? null : k === n - 1 ? l.today : `${months[k]}-15`; };
  for (const pr of l.practices) { const x = h.byPractice[pr.id]; const cases = x ? scale(x.cases, false) : zeros(); P.set(pr.id, { income: x ? scale(x.income, true) : zeros(), cases, products: Object.fromEntries(Object.entries(x?.products ?? {}).map(([k, v]) => [k, scale(v, false)])), lastCase: lastFromHistory(cases) }); }
  for (const d of l.dentists.filter(x => !x.duplicateOf)) { const x = h.byDentist[d.id]; const cases = x ? scale(x.cases, false) : zeros(); D.set(d.id, { income: x ? scale(x.income, true) : zeros(), cases, practiceId: x?.practiceId ?? l.links.find(k => k.dentistId === d.id)?.practiceId ?? '', usual: x?.usual ?? '', lastCase: lastFromHistory(cases) }); }
  const prod = new Map(l.products.filter(p => !p.extra).map(p => [p.id, { units: scale(h.byProduct[p.id]?.units ?? zeros(), false), income: scale(h.byProduct[p.id]?.income ?? zeros(), true) }]));
  // Live: cases received and invoices issued in the window's months (in practice, January).
  for (const c of l.cases) {
    const k = months.indexOf(monthOf(c.receivedAt)); if (k < 0) continue;
    const pp = P.get(c.practiceId); if (pp) { pp.cases[k]++; if (!pp.lastCase || c.receivedAt > pp.lastCase) pp.lastCase = c.receivedAt; }
    const dd = D.get(c.dentistId); if (dd) { dd.cases[k]++; if (!dd.lastCase || c.receivedAt > dd.lastCase) dd.lastCase = c.receivedAt; if (!dd.practiceId) dd.practiceId = c.practiceId; }
    for (const ln of c.lines) { if (ln.status === 'Cancelled' || ln.status === 'Not Approved') continue; const pid = ln.productId ?? ''; const x = prod.get(pid); if (x) x.units[k] += ln.qty; if (pp && x) (pp.products[pid] ??= zeros())[k] += ln.qty; }
  }
  for (const i of l.invoices) {
    if (!i.issuedAt || i.imported || i.status === 'void') continue;
    const k = months.indexOf(monthOf(i.issuedAt)); if (k < 0) continue;
    const t = invTotal(l, i);
    const pp = P.get(i.practiceId); if (pp) pp.income[k] = r2(pp.income[k] + t);
    for (const x of i.lines) {
      const amt = r2(x.qty * x.unit);
      const f = x.lineId ? lineOf(l, x.lineId) : undefined;
      const did = f?.c.dentistId ?? i.dentistId; const dd = did ? D.get(did) : undefined; if (dd) dd.income[k] = r2(dd.income[k] + amt);
      const pr = f ? prod.get(f.ln.productId ?? '') : undefined; if (pr) pr.income[k] = r2(pr.income[k] + amt);
    }
  }
  const daysSince = (d: string | null) => (d ? Math.max(0, daysBetween(d, l.today)) : 999);
  const remakesLive = (did: string) => l.cases.filter(c => c.dentistId === did).reduce((nn, c) => nn + c.lines.filter(x => x.remakeOf).length, 0);
  const dentists: InsightsData['dentists'] = [...D.entries()].filter(([, x]) => x.cases.some(v => v > 0)).map(([id, x]) => {
    const d = dentist(l, id)!; const lc = daysSince(x.lastCase); const hh = healthOf(x.cases, complete, lc);
    const hr = h.remakes[id]; const remakes = (hr?.remakes ?? 0) + remakesLive(id); const cases = x.cases.reduce((a, b) => a + b, 0);
    const reasons: string[] = [];
    if (hh.health === 'Gone quiet') reasons.push(`No case for ${lc} days (usually ${Math.round(x.cases.slice(0, 8).reduce((a, b) => a + b, 0) / 8)} a month)`);
    if (hh.health === 'Slowing' || hh.health === 'Growing') reasons.push(`Cases ${hh.change > 0 ? 'up' : 'down'} ${Math.abs(hh.change)}% (last 3 months against the 3 before)`);
    const rate = cases ? Math.round(remakes / cases * 1000) / 10 : 0;
    if (rate >= 6) reasons.push(`Remakes ${rate}%${hr ? ` (mostly ${Object.entries(hr.reasons).sort((a, b) => b[1] - a[1])[0]?.[0].toLowerCase()})` : ''}`);
    const lim = overLimit(l, x.practiceId, id); if (lim?.who === 'dentist') reasons.push(lim.text);
    return { id, name: d.name, practiceId: x.practiceId, income: x.income, cases: x.cases, health: hh.health, lastCaseDays: lc, usual: x.usual, remakeRate: rate, remakes, reasons };
  });
  const practices: InsightsData['practices'] = l.practices.filter(p => P.get(p.id)!.cases.some(v => v > 0) || owedBy(l, { type: 'practice', id: p.id }) > 0).map(p => {
    const x = P.get(p.id)!; const lc = daysSince(x.lastCase); const hh = healthOf(x.cases, complete, lc);
    const payer: Payer = { type: 'practice', id: p.id };
    const owed = owedBy(l, payer), overdue = overdueBy(l, payer);
    const reasons: string[] = [];
    if (hh.health === 'New') { const f = x.cases.findIndex(v => v > 0); if (f >= 0) reasons.push(`First case in ${monthName(months[f])} ${months[f].slice(0, 4)}`); }
    if (hh.health === 'Slowing' || hh.health === 'Growing') reasons.push(`Cases ${hh.change > 0 ? 'up' : 'down'} ${Math.abs(hh.change)}% (last 3 months against the 3 before)`);
    if (hh.health === 'Gone quiet') reasons.push(`No case for ${lc} days`);
    for (const [pid, u] of Object.entries(x.products)) {
      const a = u.slice(Math.max(0, complete - 3), complete).reduce((q, v) => q + v, 0) / 3, b = u.slice(Math.max(0, complete - 6), Math.max(0, complete - 3)).reduce((q, v) => q + v, 0) / 3;
      if (Math.abs(a - b) >= 1.5 && b > 0 && Math.abs(a / b - 1) >= 0.25) reasons.push(`${product(l, pid)?.name ?? pid}s ${a > b ? 'up' : 'down'} from ${Math.round(b)} to ${Math.round(a)} a month`);
    }
    for (const dd of dentists.filter(d => d.practiceId === p.id && d.health === 'Gone quiet')) reasons.push(`${dd.name} has gone quiet: no case for ${dd.lastCaseDays} days`);
    if (overdue > 0) { const lim = overLimit(l, p.id); reasons.push(`${gbp(overdue)} overdue${lim?.who === 'practice' ? `, over its ${gbpShort(lim.limit)} limit` : ''}`); }
    if (p.onStop) reasons.push(`On stop: ${p.onStop}`);
    const held = l.cases.filter(c => c.practiceId === p.id && c.flags.held).length; if (held) reasons.push(`${held} case${held > 1 ? 's' : ''} held for overdue money`);
    const rk = l.cases.filter(c => c.practiceId === p.id).reduce((q, c) => q + c.lines.filter(y => y.remakeOf).length, 0); if (rk) reasons.push(`${rk} remake${rk > 1 ? 's' : ''} this month`);
    for (const pl of l.lists.filter(y => y.from && (y.appliesTo.includes(p.id) || p.bandId === y.id) && daysBetween(y.from, l.today) <= 90 && daysBetween(y.from, l.today) >= 0)) reasons.push(`Prices changed on ${fmtD(pl.from!)} (${pl.name})`);
    return { id: p.id, name: p.name, income: x.income, cases: x.cases, owed, overdue, aged: agedOf(l, invoicesOf(l, payer), openingLeft(l, p.id)), health: hh.health, lastCaseDays: lc, reasons };
  });
  const sum = (arrs: number[][], money: boolean) => months.map((_, k) => { const t = arrs.reduce((q, a) => q + a[k], 0); return money ? r2(t) : t; });
  const all = [...P.values()];
  const aged = agedOf(l, l.invoices, l.practices.reduce((q, p) => q + openingLeft(l, p.id), 0));
  return {
    months, lab: { income: sum(all.map(x => x.income), true), cases: sum(all.map(x => x.cases), false) }, practices, dentists,
    products: l.products.filter(p => !p.extra && prod.has(p.id)).map(p => ({ id: p.id, name: p.name, discipline: p.discipline, ...prod.get(p.id)! })), aged,
  };
}
export const dateIso = iso;
export type { Person };
