import { useSyncExternalStore } from 'react';
import { addDays } from '../format';
import { M, allocationPlan as planAlloc, insightsData, priceCheck as check, shipPlan as planShip, workingDayOnOrBefore, type ArriveInput, type ShipOpts } from './engine';
import type { Case, CreditNote, Dentist, Fault, Kind, LabId, LabOpsState, LabState, Link, MoneyIn, Payer, Practice, PriceList, Product, Supplier, Tour, VatCode, Viewer } from './model';
import { eventById, eventsOf, nextEvent, playEvent, playTo } from './script';
import { buildLab, openingFor, stepSlice, VIEW_AS } from './seed';

// ── V1 · Lab operations store ────────────────────────────────────────────────
// One sandbox per lab, kept in this browser (localStorage). Every action runs an
// engine change on the current lab and saves. In-lab actions can be undone for
// 10 seconds; anything sent is corrected with a new document, never undone.

const KEY = 'salesFeedbacks.labopsV1';
const VERSION = 1;
const UNDO_MS = 10_000;
const ls = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

function fresh(): LabOpsState {
  return { v: VERSION, lab: 'northfield', viewer: { role: 'admin', personId: VIEW_AS.northfield.admin, seesPrices: true, deptOnly: false }, labs: { northfield: buildLab('northfield', 'live'), coastline: buildLab('coastline', 'live') }, tour: null, undo: null };
}
function load(): LabOpsState {
  try { const raw = ls()?.getItem(KEY); if (raw) { const s = JSON.parse(raw) as LabOpsState; if (s.v === VERSION && s.labs?.northfield && s.labs?.coastline) return s; } } catch { /* fresh */ }
  return fresh();
}
let state: LabOpsState = load();
const subs = new Set<() => void>();
function commit(next: LabOpsState) { state = next; try { ls()?.setItem(KEY, JSON.stringify(state)); } catch { /* full */ } subs.forEach(f => f()); }
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

export const getLabOps = () => state;
export const getLab = (): LabState => state.labs[state.lab];
export const getViewer = () => state.viewer;
export function useLabOps(): LabOpsState { return useSyncExternalStore(subscribe, getLabOps, getLabOps); }
export function useLab(): LabState { return useSyncExternalStore(subscribe, getLab, getLab); }
export function useViewer(): Viewer { return useSyncExternalStore(subscribe, getViewer, getViewer); }

/** Change the whole state (structuredClone, then commit). */
function update(fn: (s: LabOpsState) => void) { const next = structuredClone(state); fn(next); commit(next); }
/** Run an engine change on the current lab. `undo` keeps a 10-second snapshot first. */
function onLab<T>(fn: (l: LabState) => T, undo?: string): T {
  const next = structuredClone(state);
  const l = next.labs[next.lab];
  if (undo) next.undo = { label: undo, until: Date.now() + UNDO_MS, snapshot: JSON.stringify(state.labs[state.lab]) };
  const out = fn(l);
  commit(next);
  return out;
}

// ── Lab, viewer, time ────────────────────────────────────────────────────────
export function switchLab(id: LabId) {
  update(s => { s.lab = id; const r = s.viewer.role; s.viewer = { ...s.viewer, personId: VIEW_AS[id][r] }; s.undo = null; });
}
export function setViewer(patch: Partial<Viewer>) {
  update(s => {
    const role = patch.role ?? s.viewer.role;
    const personId = patch.personId ?? (patch.role ? VIEW_AS[s.lab][role] : s.viewer.personId);
    const p = s.labs[s.lab].people.find(x => x.id === personId);
    s.viewer = { role, personId, seesPrices: patch.seesPrices ?? (patch.role ? role !== 'assigned' && (role !== 'full' || !!p?.seesPrices) : s.viewer.seesPrices), deptOnly: patch.deptOnly ?? (patch.role ? !!p?.deptOnly : s.viewer.deptOnly) };
  });
}
/** Reset a lab to a preset ('before-setup', 'live', a script event id, or 'end') and make it the current lab. */
export function resetLab(id: LabId, preset: string) {
  const lab = preset === 'before-setup' || preset === 'live' ? buildLab(id, preset) : preset === 'end' ? playTo(id, 'end') : eventById(preset) ? playTo(id, preset) : buildLab(id, 'live');
  update(s => { s.labs[id] = lab; s.lab = id; s.undo = null; s.viewer = { ...s.viewer, personId: VIEW_AS[id][s.viewer.role] }; });
}
export const resetAll = () => commit(fresh());
/** Move the lab's clock on one working day. */
export const nextDay = () => onLab(l => { let d = addDays(l.today, 1); while (workingDayOnOrBefore(d) !== d) d = addDays(d, 1); l.today = d; });
export const setToday = (d: string) => onLab(l => { l.today = d; });
/** Play the lab's next simulation event (or a given one). Returns its id. */
export const playNext = (id?: string) => onLab(l => { const e = id ? eventById(id) : nextEvent(l); if (!e || e.lab !== l.id) return null; playEvent(l, e); return e.id; });
export const labEvents = (id: LabId = state.lab) => eventsOf(id);
export function undoLast(): string | null {
  const u = state.undo; if (!u || Date.now() > u.until) return null;
  update(s => { s.labs[s.lab] = JSON.parse(u.snapshot) as LabState; s.undo = null; });
  return u.label;
}
export const setTour = (t: Tour | null) => update(s => { s.tour = t; });

// ── Setup ────────────────────────────────────────────────────────────────────
/** Confirm a setup step: fills in what that step brings (for a lab before setup), applies any edits, ticks it. */
export const confirmStep = (n: number, patch?: Partial<LabState>) => onLab(l => {
  const opening = Object.fromEntries(l.practices.map(p => [p.id, p.opening]));
  // What the step brings (suggestions confirmed: duplicates merged, groups, lists, rules…).
  Object.assign(l, stepSlice(l.id, n));
  if (n === 3) l.practices.forEach(p => { p.opening = opening[p.id] ?? 0; });
  if (n === 5) { const op = openingFor(l.id); l.practices.forEach(p => { if (op[p.id]) p.opening = op[p.id]; }); }
  if (patch) Object.assign(l, patch);
  l.setup.done[n] = true;
}, `Setup step ${n} confirmed`);
export const assignStep = (n: number, personId: string) => onLab(l => { l.setup.assigned[n] = personId; });
export const switchProduction = (mode: 'new' | 'with-current', from?: string) => onLab(l => { l.setup.production = { on: true, mode, from: from ?? l.today }; });
export const switchInvoicing = (from?: string, chosenOnly?: string[]) => onLab(l => { l.setup.invoicing = { on: true, from: from ?? l.today, chosenOnly }; l.setup.done[8] = true; });
export const hideChecklist = () => onLab(l => { l.setup.hidden = true; });

// ── Catalog and prices ───────────────────────────────────────────────────────
export const updateProduct = (id: string, patch: Partial<Product>, opts: { alsoUpdateDrafts?: boolean } = {}) => onLab(l => M.updateProduct(l, id, patch, opts), 'Product changed');
/** Preview a change before saving: open drafts it touches, money difference, typed prices left alone. */
export function previewChange(kind: 'product' | 'listPrice' | 'listPct', id: string, patch: { productId?: string; price?: number | null; pct?: number | null } & Partial<Product>) {
  return M.previewChange(getLab(), d => {
    if (kind === 'product') Object.assign(d.products.find(p => p.id === id) ?? {}, patch);
    if (kind === 'listPrice' && patch.productId) M.setListPrice(d, id, patch.productId, patch.price ?? null);
    if (kind === 'listPct') M.setListPct(d, id, patch.pct ?? null);
  });
}
export const mapOrderType = (orderType: string, productId: string | 'ask') => onLab(l => M.mapOrderType(l, orderType, productId), 'Order type mapped');
export const archiveProduct = (id: string) => onLab(l => M.archiveProduct(l, id), 'Product archived');
export const createList = (input: Omit<PriceList, 'id'>) => onLab(l => M.createList(l, input), 'Price list created');
export const setListPrice = (listId: string, productId: string, price: number | null, alsoUpdateDrafts = false) => onLab(l => M.setListPrice(l, listId, productId, price, alsoUpdateDrafts), 'Price changed');
export const setListPct = (listId: string, pct: number | null, alsoUpdateDrafts = false) => onLab(l => M.setListPct(l, listId, pct, alsoUpdateDrafts), 'Discount changed');
export const applyList = (listId: string, ids: string[]) => onLab(l => M.applyList(l, listId, ids), 'List applied');
/** Additive (UI builder 2): VAT by price list. 'none' = lines priced from this list carry no VAT. */
export const setListVat = (listId: string, vat: 'none' | null) => onLab(l => { const x = l.lists.find(y => y.id === listId); if (x) x.vat = vat; }, 'List VAT changed');
export const priceCheck = (practiceId: string, dentistId: string, productId: string, kind: Kind = 'Private') => check(getLab(), practiceId, dentistId, productId, kind);

// ── Customers ────────────────────────────────────────────────────────────────
export const updatePractice = (id: string, patch: Partial<Practice>) => onLab(l => M.updatePractice(l, id, patch), 'Customer changed');
export const setLink = (dentistId: string, practiceId: string, patch: Partial<Link>) => onLab(l => M.setLink(l, dentistId, practiceId, patch), 'Who pays changed');
export const mergeDentists = (keepId: string, dropId: string) => onLab(l => M.mergeDentists(l, keepId, dropId), 'Dentists merged');
export const setGroup = (groupId: string, patch: Partial<LabState['groups'][number]>) => onLab(l => M.setGroup(l, groupId, patch), 'Group changed');
export const putOnStop = (practiceId: string, reason: string | null) => onLab(l => M.putOnStop(l, practiceId, reason), reason ? 'Put on stop' : 'Taken off stop');
export const addNote = (practiceId: string, text: string, remind?: string) => onLab(l => M.addNote(l, practiceId, text, by(l), remind));
export const setDentistLimit = (dentistId: string, limit: number | null) => onLab(l => { const d = l.dentists.find(x => x.id === dentistId); if (d) d.limit = limit; }, 'Limit changed');

// ── Cases ────────────────────────────────────────────────────────────────────
const by = (l: LabState) => l.people.find(p => p.id === state.viewer.personId)?.name ?? 'Lab';
export const arrive = (input: ArriveInput) => onLab(l => M.arrive(l, input).id);
/** Paper book-in: an impression case typed at the front desk. */
export const bookIn = (input: Omit<ArriveInput, 'input'>) => onLab(l => { const c = M.arrive(l, { ...input, input: 'impression' }); return c.id; });
export const accept = (caseId: string, firstStep = 0) => onLab(l => M.accept(l, caseId, firstStep, by(l)), 'Case accepted');
export const confirmAccept = (caseId: string) => onLab(l => M.confirmAccept(l, caseId, by(l)), 'Accepted despite the overdue balance');
export const notApproved = (caseId: string) => onLab(l => M.notApproved(l, caseId), 'Case not approved');
export const doneNext = (lineId: string) => onLab(l => M.doneNext(l, lineId, by(l)), 'Step done');
export const sendToSupplier = (lineId: string, supplierId: string) => onLab(l => M.sendToSupplier(l, lineId, supplierId), 'Sent to supplier');
export const markBack = (lineId: string, date?: string) => onLab(l => M.markBack(l, lineId, date), 'Back from supplier');
export const addLine = (caseId: string, productId: string, qty = 1, kind: Kind = 'Private') => onLab(l => M.addLine(l, caseId, productId, qty, kind)?.id, 'Line added');
export const removeLine = (lineId: string, chargeFor?: { price: number; reason: string }) => onLab(l => M.removeLine(l, lineId, chargeFor), 'Line removed');
export const answer = (caseId: string, qid: string, a: string) => onLab(l => M.answer(l, caseId, qid, a, by(l)), 'Question answered');
export const typePrice = (lineId: string, price: number, reason: string) => onLab(l => M.typePrice(l, lineId, price, reason, by(l)), 'Price typed');
export const changeProduct = (lineId: string, productId: string) => onLab(l => M.changeProduct(l, lineId, productId, by(l)), 'Product changed');
export const setKind = (lineOrCaseId: string, kind: Kind) => onLab(l => M.setKind(l, lineOrCaseId, kind), `Set to ${kind}`);
export const setDiscount = (caseId: string, d: Case['discount']) => onLab(l => M.setDiscount(l, caseId, d), d ? 'Discount added' : 'Discount removed');
export const addCharge = (caseId: string, charge: string | { desc: string; price: number; vat: VatCode }) => onLab(l => M.addCharge(l, caseId, charge), 'Charge added');
export const remake = (lineId: string, fault: Fault, startStep = 0) => onLab(l => M.remake(l, lineId, fault, startStep)?.id, 'Remake created');
export const cancel = (caseId: string, chargeFor?: { price: number; reason: string }) => onLab(l => M.cancel(l, caseId, chargeFor), 'Case cancelled');
export const markUrgent = (caseId: string) => onLab(l => M.markUrgent(l, caseId), 'Marked urgent');

// ── Ship and bill ────────────────────────────────────────────────────────────
/** What the ship prompt shows (a preview; changes nothing). */
export const shipPlan = (caseIds: string[], opts: ShipOpts = {}) => planShip(getLab(), caseIds, opts);
/** Ship. Viewers who can't see prices get no prompt: their invoices wait in Ready to send. */
export function ship(caseIds: string[], o: ShipOpts & { choice: 'now' | 'later' | 'none'; reason?: string; photo?: boolean; tracking?: string } = { choice: 'now' }) {
  const v = state.viewer; const blind = !(v.role === 'admin' || v.role === 'accounts' || (v.role === 'full' && v.seesPrices));
  return onLab(l => M.ship(l, caseIds, { ...o, choice: blind && o.choice === 'now' ? 'later' : o.choice, by: by(l) }));
}
export const billNow = (caseId: string, lineIds: string[], choice: 'now' | 'later' = 'now') => onLab(l => M.billNow(l, caseId, lineIds, choice));

// ── Documents ────────────────────────────────────────────────────────────────
export const sendReady = (ids: string[]) => onLab(l => M.sendReady(l, ids));
export const voidReissue = (invId: string) => onLab(l => M.voidReissue(l, invId));
export const creditNote = (input: { invoiceId: string; lines: CreditNote['lines']; reason: string; apply: CreditNote['apply']; at?: string }) => onLab(l => M.creditNote(l, input));
export const accountCredit = (input: { payer: Payer; dentistId?: string | null; lines: CreditNote['lines']; reason: string; apply: 'credit' | 'refund' }) => onLab(l => M.accountCredit(l, input));
export const chargeLate = (practiceId: string) => onLab(l => M.chargeLate(l, practiceId));
export const pauseLate = (practiceId: string, off: boolean) => onLab(l => M.pauseLate(l, practiceId, off), off ? 'Late charges paused' : 'Late charges on');
export const setDisputed = (invId: string, disputed: boolean) => onLab(l => { const i = l.invoices.find(x => x.id === invId); if (i) { i.disputed = disputed; i.timeline.push({ at: l.today, text: disputed ? 'Marked disputed: no late charges' : 'Dispute resolved' }); } }, 'Dispute changed');

// ── Money in ─────────────────────────────────────────────────────────────────
export const addMoneyIn = (input: { amount: number; payer: string; ref: string; via?: MoneyIn['via']; at?: string; to?: Payer | null; bankRef?: string }) => onLab(l => M.addMoneyIn(l, input).id);
/** Round 2: bank-feed lines arriving (Xero bank feed or Revolut). Each waits to be allocated; the payer is found if it can be. */
export const bankFeed = (rows: { amount: number; payer: string; ref: string; bankRef?: string; at?: string }[], via: 'Xero bank feed' | 'Revolut' = 'Xero bank feed') => onLab(l => rows.map(r => M.addMoneyIn(l, { ...r, via }).id));
export const importCsv = (rows: { date: string; amount: number; payer: string; ref: string }[]) => onLab(l => M.importCsv(l, rows).map(m => m.id));
export const allocationPlan = (paymentId: string, excluded: string[] = [], leftover: 'part' | 'credit' = 'part') => planAlloc(getLab(), paymentId, excluded, leftover);
export const allocate = (paymentId: string, excluded: string[] = [], leftover: 'part' | 'credit' = 'part') => onLab(l => M.allocate(l, paymentId, excluded, leftover));
export const assignPayer = (paymentId: string, payer: Payer) => onLab(l => M.assignPayer(l, paymentId, payer), 'Payer chosen');

// ── Round 2: new invoice, holds, accounts ───────────────────────────────────
/** A new invoice on an account (not from a case). Saved as a draft; returns its id. */
export const newInvoice = (input: { payer: Payer; practiceId: string; dentistId?: string; lines: { desc: string; qty: number; price: number; vat: VatCode; productId?: string }[]; note?: string }) => onLab(l => M.newInvoice(l, input).id, 'New invoice saved');
/** Send a draft (or ready) invoice: next number, emailed, posted. Returns the number. */
export const sendInvoice = (invId: string) => onLab(l => M.sendInvoice(l, invId));
/** Delete a draft that was never sent. */
export const deleteDraft = (invId: string) => onLab(l => { l.invoices = l.invoices.filter(i => !(i.id === invId && i.status === 'draft')); }, 'Draft deleted');
/** Release a case held for overdue money. */
export const release = (caseId: string) => onLab(l => M.release(l, caseId, by(l)), 'Case released');
export const updateDentist = (id: string, patch: Partial<Dentist>) => onLab(l => { const d = l.dentists.find(x => x.id === id); if (d) Object.assign(d, patch); }, 'Dentist changed');
/** Assign a band to a practice or a dentist (null = main list). Open drafts can be re-priced. */
export const setBand = (who: Payer, bandId: string | null, alsoUpdateDrafts = false) => onLab(l => {
  const rec = who.type === 'practice' ? l.practices.find(x => x.id === who.id) : who.type === 'dentist' ? l.dentists.find(x => x.id === who.id) : undefined;
  if (rec) { if (bandId) rec.bandId = bandId; else delete rec.bandId; }
  if (alsoUpdateDrafts) M.updateDrafts(l);
}, bandId ? 'Band assigned' : 'Band removed');
/** Insights for the current lab (history + live January). */
export const insights = () => insightsData(getLab());

// ── Statements and months ────────────────────────────────────────────────────
export const monthEndRun = (month: string, send = true) => onLab(l => M.monthEndRun(l, month, send));
export const reopenMonth = (month: string, reason: string) => onLab(l => M.reopenMonth(l, month, reason));
export const changedStatements = (month: string) => M.changedStatements(getLab(), month);
export const regenerate = (statementId: string) => onLab(l => M.regenerate(l, statementId));
export const resendStatement = (id: string) => onLab(l => M.resendStatement(l, id));
export const closeMonth = (month: string) => onLab(l => M.closeMonth(l, month));
export const statementToDate = (payer: Payer, dentistId: string | null = null) => onLab(l => M.statementToDate(l, payer, dentistId).id);

// ── Settings ─────────────────────────────────────────────────────────────────
export const updateRules = (patch: Partial<LabState['rules']>) => onLab(l => { Object.assign(l.rules, patch); }, 'Billing rules changed');
export const updateBusiness = (patch: Partial<LabState['business']>) => onLab(l => { Object.assign(l.business, patch); }, 'Business details changed');
export const connectXero = () => onLab(l => M.connectXero(l));
/** Change a person's access. The last Admin can't be downgraded. */
export function setPersonRole(personId: string, role: Viewer['role']): string | null {
  const l = getLab(); const admins = l.people.filter(p => p.role === 'admin' && p.active);
  if (role !== 'admin' && admins.length === 1 && admins[0].id === personId) return `${admins[0].name} is the last Admin. Make someone else Admin first.`;
  onLab(x => { const p = x.people.find(y => y.id === personId); if (p) p.role = role; }, 'Access changed');
  return null;
}
export const updatePerson = (personId: string, patch: Partial<LabState['people'][number]>) => onLab(l => { const p = l.people.find(x => x.id === personId); if (p) Object.assign(p, patch); }, 'Person changed');

// ── Round 3: extras and suppliers can be added from the screens ──────────────
const nextId = (prefix: string, taken: string[], name: string) => {
  const base = `${prefix}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new'}`;
  let id = base; let n = 2; while (taken.includes(id)) id = `${base}-${n++}`; return id;
};
/** A new extra (e.g. "Shade visit", "Rush design"). Added by hand on a case, or automatically from a product's add-ons. */
export const addExtra = (input: { name: string; price: number; vat: Product['vat']; unit: Product['unit']; discountable?: boolean; note?: string }) => onLab(l => {
  const id = nextId('x', l.products.map(p => p.id), input.name);
  const code = `EXT${String(l.products.filter(p => p.extra).length + 1).padStart(3, '0')}`;
  l.products.push({ id, code, name: input.name.trim(), discipline: 'Extras', unit: input.unit, price: input.price, nhs: null, vat: input.vat, discountable: !!input.discountable, billing: 'ship', route: [], orderTypes: [], extra: 'other', version: 1 });
  return id;
}, 'Extra added');
export const addSupplier = (input: Omit<Supplier, 'id'>) => onLab(l => { const id = nextId('s', l.suppliers.map(s => s.id), input.name); l.suppliers.push({ id, ...input, name: input.name.trim() }); return id; }, 'Supplier added');
export const updateSupplier = (id: string, patch: Partial<Omit<Supplier, 'id'>>) => onLab(l => { const s = l.suppliers.find(x => x.id === id); if (s) Object.assign(s, patch); }, 'Supplier changed');
/** Removing a supplier puts any route step that used it back in-house. */
export const removeSupplier = (id: string) => onLab(l => {
  l.suppliers = l.suppliers.filter(s => s.id !== id);
  for (const p of l.products) for (const st of p.route) if (st.supplier === id) delete st.supplier;
}, 'Supplier removed');
export const supplierUse = (l: LabState, id: string) => l.products.filter(p => !p.archived && p.route.some(s => s.supplier === id)).map(p => p.name);
