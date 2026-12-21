import { useSyncExternalStore } from 'react';
import type { Case as PortalCase } from '../../../src/app/pages/CasesPage';
import { getCreatedCases } from '../../../src/app/data/createdCases';
import { mockCases, upgradeDemoCase } from '../../../src/app/pages/CasesPage';
import { accountNoOf, dueFrom, invoiceTotals, payerFor, payerName, priceFor, termsText } from './engine';
import type { Kind, LabState, Line, Payer, VatCode } from './model';
import { getLabOps } from './store';

// ── The draft invoice on a real portal case (Case › Invoice) ─────────────────
// When a case comes in, its invoice is drafted straight away from the case's
// services, priced by the same rules as V1 (Northfield's catalog and lists:
// the portal's practices and dentists share its names). The lab can change
// it until it's sent; edits are kept per case in localStorage.

export interface CaseLine { key: string; productId: string | null; desc: string; qty: number; unit: number; vat: VatCode; kind: Kind; why: string; typed?: boolean; question?: string; extra?: boolean; teeth?: string }
interface Edits { qty?: Record<string, number>; price?: Record<string, number>; removed?: string[]; mapped?: Record<string, string>; added?: { key: string; productId: string; qty: number }[]; sentAt?: string; number?: string }
type Store = Record<string, Edits>;

const KEY = 'salesFeedbacks.caseInvoicesV1';
const read = (): Store => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store; } catch { return {}; } };
let state: Store = read();
const subs = new Set<() => void>();
const commit = (next: Store) => { state = next; localStorage.setItem(KEY, JSON.stringify(next)); subs.forEach(f => f()); };
const edit = (caseId: string, fn: (e: Edits) => void) => { const next = structuredClone(state); next[caseId] ??= {}; fn(next[caseId]); commit(next); };
export const useCaseEdits = (caseId: string) => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state[caseId]);

export const setQty = (caseId: string, key: string, qty: number) => edit(caseId, e => { (e.qty ??= {})[key] = Math.max(1, Math.round(qty)); });
export const setPrice = (caseId: string, key: string, price: number | null) => edit(caseId, e => { e.price ??= {}; if (price == null) delete e.price[key]; else e.price[key] = price; });
export const removeCaseLine = (caseId: string, key: string) => edit(caseId, e => { e.removed = [...(e.removed ?? []), key]; e.added = (e.added ?? []).filter(a => a.key !== key); });
export const mapService = (caseId: string, key: string, productId: string) => edit(caseId, e => { (e.mapped ??= {})[key] = productId; });
export const addCaseLine = (caseId: string, productId: string) => edit(caseId, e => { e.added = [...(e.added ?? []), { key: `add-${Date.now()}`, productId, qty: 1 }]; });
export const resetCaseInvoice = (caseId: string) => { const next = { ...state }; delete next[caseId]; commit(next); };

export function findPortalCase(id: string): PortalCase | undefined {
  return getCreatedCases().find(c => c.id === id) ?? mockCases.find(c => c.id === id) ?? (upgradeDemoCase.id === id ? upgradeDemoCase : undefined);
}

/** The sandbox lab whose catalog and price lists price real portal cases. */
export const pricingLab = (): LabState => getLabOps().labs.northfield;

const lc = (s?: string | null) => (s ?? '').toLowerCase();
/** Which product a portal service is. null = the lab has to say (a question on the invoice). */
export function productForService(l: LabState, name: string, material?: string | null): string | null {
  const n = lc(name), m = lc(material);
  const has = (id: string) => l.products.some(p => p.id === id && !p.archived) ? id : null;
  if (/implant/.test(n)) return has('imp');
  // Crowns and bridges: only the materials the catalog makes. Anything else (PFM, cobalt chrome…) is a question, not a guess.
  if (/crown|bridge|onlay|inlay/.test(n)) return /e\.?max|lithium/.test(m) ? has('emax') : /titanium|implant/.test(m) ? has('imp') : (!m || /zirconia/.test(m)) ? has('zc') : null;
  if (/night ?guard|splint|bruxism/.test(n)) return has('ng');
  if (/partial/.test(n)) return has('acp') ?? has('pd');
  if (/full denture|complete denture|denture/.test(n) && !/repair|reline/.test(n)) return has('fud');
  if (/repair/.test(n)) return has('repair');
  if (/aligner/.test(n)) return has('plan');
  if (/retainer|essix/.test(n)) return has('essix');
  if (/guide/.test(n)) return has('guide');
  if (/model/.test(n)) return has('pm');
  const exact = l.products.find(p => !p.archived && lc(p.name) === n);
  return exact?.id ?? null;
}

const arches = (fdi: number[]) => { const a = new Set(fdi.map(t => (Math.floor(t / 10) <= 2 ? 'upper' : 'lower'))); return Math.max(1, a.size); };

export interface CaseInvoice {
  lines: CaseLine[]; totals: ReturnType<typeof invoiceTotals>; payer: Payer | null; payerLabel: string; accountNo: string | null;
  practiceId: string | null; dentistId: string | null; matched: boolean; terms: string; due: string | null;
  status: 'draft' | 'ready' | 'sent' | 'held'; number: string | null; createdAt: string; questions: number;
}

const SENT = ['shipped', 'delivered', 'completed'];
const READY = ['ready-for-dispatch'];

/** Build the case's invoice: services → lines, priced; then the lab's edits on top. */
export function caseInvoice(c: PortalCase, e: Edits | undefined): CaseInvoice {
  const l = pricingLab();
  const practice = l.practices.find(p => lc(p.name) === lc(c.practice));
  const last = lc(c.dentist).replace(/^dr\.?\s*/, '').split(' ').pop() ?? '';
  const dentist = l.dentists.find(d => lc(d.name).endsWith(last));
  const practiceId = practice?.id ?? null, dentistId = dentist?.id ?? null;
  const payer = practiceId ? (dentistId ? payerFor(l, practiceId, dentistId) : { type: 'practice' as const, id: practiceId }) : null;
  const price = (productId: string, kind: Kind) => {
    const p = l.products.find(x => x.id === productId)!;
    if (practiceId && dentistId) { const r = priceFor(l, { productId, practiceId, dentistId, kind, payer: payer ?? undefined }); return { unit: r.unit, vat: (r.vatOverride ?? p.vat) as VatCode, why: r.why.text }; }
    const nhs = kind === 'NHS' && p.nhs != null;
    return { unit: nhs ? p.nhs! : p.price, vat: p.vat, why: nhs ? 'NHS price from the main list.' : `Main list. ${c.practice} isn't set up in billing yet, so no practice or dentist prices apply.` };
  };

  const lines: CaseLine[] = [];
  c.serviceItems.forEach((si, k) => {
    const key = si.id ?? `s${k}`;
    if (e?.removed?.includes(key)) return;
    const kind: Kind = si.orderType === 'NHS' ? 'NHS' : 'Private';
    const pid = e?.mapped?.[key] ?? productForService(l, si.name, si.material);
    const fdi = (si.fdi ?? []) as number[];
    const teeth = fdi.length ? fdi.join(', ') : undefined;
    const desc = `${si.name}${si.material ? `, ${si.material}` : ''}${si.shade ? ` · shade ${si.shade}` : ''}`;
    if (!pid) { lines.push({ key, productId: null, desc, qty: 1, unit: 0, vat: 'exempt', kind, why: '', question: `No product in your catalog for "${si.name}${si.material ? `, ${si.material}` : ''}" yet. Pick one, and it's remembered for this case (add it to Catalog to price it automatically next time).`, teeth }); return; }
    const p = l.products.find(x => x.id === pid)!;
    const qty = e?.qty?.[key] ?? (p.unit === 'unit' ? Math.max(1, fdi.length) : p.unit === 'arch' ? arches(fdi) : 1);
    const pr = price(pid, kind);
    const typed = e?.price?.[key];
    lines.push({ key, productId: pid, desc: `${p.name}${si.material && !lc(p.name).includes(lc(si.material)) ? ` (${si.material})` : ''}${si.shade ? ` · shade ${si.shade}` : ''}`, qty, unit: typed ?? pr.unit, vat: pr.vat, kind, why: typed != null ? `Typed on this case (list price ${pr.unit.toFixed(2)}).` : pr.why, typed: typed != null, teeth });
  });
  for (const a of e?.added ?? []) {
    const p = l.products.find(x => x.id === a.productId); if (!p) continue;
    const pr = price(p.id, 'Private'); const typed = e?.price?.[a.key];
    lines.push({ key: a.key, productId: p.id, desc: p.name, qty: e?.qty?.[a.key] ?? a.qty, unit: typed ?? pr.unit, vat: pr.vat, kind: 'Private', why: typed != null ? 'Typed on this case.' : `Added by hand. ${pr.why}`, typed: typed != null, extra: !!p.extra });
  }

  const priced = lines.filter(x => !x.question);
  const asLines = priced.map(x => ({ qty: x.qty, unit: x.unit, vat: x.vat }) as unknown as Line);
  const totals = invoiceTotals(l, { lines: asLines, discount: undefined } as never);
  const questions = lines.filter(x => x.question).length;
  // A shipped case can't have gone out with an unknown product: it waits instead.
  const status: CaseInvoice['status'] = SENT.includes(c.status) ? (questions ? 'held' : 'sent') : READY.includes(c.status) ? 'ready' : 'draft';
  const number = status === 'sent' ? e?.number ?? `${l.business.prefixes.inv}${3000 + (Math.abs([...c.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) % 900)}` : null;
  const issued = l.today;
  return {
    lines, totals, payer, payerLabel: payer ? payerName(l, payer) : c.practice, accountNo: payer ? accountNoOf(l, payer) ?? null : null,
    practiceId, dentistId, matched: !!practiceId,
    terms: practice ? termsText(practice.terms ?? null, l.business.terms) : `${l.business.terms} days`,
    due: practiceId && status === 'sent' ? dueFrom(l, practiceId, issued) : null,
    status, number, createdAt: c.createdAt, questions,
  };
}
