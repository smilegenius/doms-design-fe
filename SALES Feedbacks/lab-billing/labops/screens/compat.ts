import type { Case, Dentist, Invoice, LabState, MoneyIn, Payer, PriceList, Practice, Product } from '../model';
import * as E from '../engine';

// ── Round 2 spec facts (rev 125), read in one place ──────────────────────────
// The engine adds these fields (DESIGN2 §1). Screens read them only through
// here, so a renamed field is fixed once.

/* eslint-disable @typescript-eslint/no-explicit-any */
const anyOf = (x: unknown) => x as any;

export const accountNo = (x: Practice | Dentist | undefined | null): string | null => (x ? anyOf(x).accountNo ?? null : null);
export function payerAccountNo(l: LabState, p: Payer): string | null {
  if (p.type === 'practice') return accountNo(l.practices.find(x => x.id === p.id));
  if (p.type === 'dentist') return accountNo(l.dentists.find(x => x.id === p.id));
  return anyOf(l.groups.find(g => g.id === p.id))?.accountNo ?? null;
}
export const isBand = (pl: PriceList) => !!anyOf(pl).band;
export const bandOf = (l: LabState, x: Practice | Dentist | undefined): PriceList | undefined => { const id = x ? anyOf(x).bandId : null; return id ? l.lists.find(p => p.id === id) : undefined; };
export const autoAddOns = (p: Product | undefined): { productId: string; when: 'scan' | 'impression' | 'always' }[] => (p ? anyOf(p).autoAddOns ?? [] : []);
export const isAutoAdded = (ln: Case['lines'][number]) => !!anyOf(ln).autoAdded;
export type Delivery = { mode: 'every' | 'statements-only' | 'group-central'; printWithCase: boolean };
export const deliveryOf = (x: Practice | Dentist | undefined): Delivery => (x && anyOf(x).delivery) || { mode: 'every', printWithCase: false };
export const DELIVERY: Record<Delivery['mode'], string> = { every: 'Email every invoice', 'statements-only': 'Statements only', 'group-central': 'Send only to the group’s central accounts' };
export type Terms = number | 'eom' | { dayOfNextMonth: number } | null;
export const termsOf = (x: Practice | Dentist | undefined): Terms => (x ? anyOf(x).terms ?? null : null);
export function termsText(t: Terms, labDays: number): string {
  if (t == null) return `${labDays} days (lab default)`;
  if (t === 'eom') return 'End of the following month';
  if (typeof t === 'object') return `By the ${ordinal(t.dayOfNextMonth)} of the following month`;
  return `${t} days`;
}
export const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
export type OverLimit = 'flag' | 'confirm' | 'hold' | 'none';
export const OVER_LIMIT: Record<OverLimit, string> = { flag: 'Flag only (default)', confirm: 'Confirm before accepting', hold: 'Put new cases on hold automatically', none: 'Do nothing' };
export const OVER_LIMIT_HELP: Record<OverLimit, string> = {
  flag: 'A red bar for Admin and Accounts. Production carries on.',
  confirm: 'Accept needs Admin or Accounts to confirm. Full view sees “Waiting for accounts to confirm”, with no amounts.',
  hold: 'New cases go to On Hold (Lab), so the practice isn’t told, until Accounts releases them or the balance drops under the limit.',
  none: 'No flag at all.',
};
export const heldForMoney = (c: Case): boolean => !!(anyOf(c).heldForMoney || anyOf(c.flags).held || c.lines.some(x => x.status === 'On Hold (Lab)' && /overdue|limit/i.test(anyOf(x).holdReason ?? anyOf(c).holdReason ?? '')));
export const zeroToXero = (l: LabState): boolean => anyOf(l.rules).zeroToXero ?? false;
export const matchedBy = (m: MoneyIn): string | null => anyOf(m).matchedBy ?? null;
export const MATCHED: Record<string, string> = { 'invoice-no': 'Invoice number in the reference', 'payer-name': 'Payer name remembered for this account', 'account-no': 'Account number in the reference', manual: 'Chosen by hand' };
export const bankRef = (m: MoneyIn): string | null => anyOf(m).bankRef ?? null;
export const isZeroNotPosted = (l: LabState, i: Invoice) => !zeroToXero(l) && E.invTotal(l, i) === 0;

export type { Health, InsightsData } from '../engine';
