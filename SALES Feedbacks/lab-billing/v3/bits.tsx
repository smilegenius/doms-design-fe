import type { ReactNode } from 'react';
import { addDays, endOfMonth, monthOf, round2, today } from '../format';
import { Pill, type Tone } from '../ui';
import { type Account, type Invoice, type InvStatus, type V3State, isOverdue, lateFees, lateTotal, openQuestions, overLimit, owedBy, owedOn, overdueBy, total } from './store';

// ── Shared pieces of the V3 screens ──────────────────────────────────────────

export const base = '/growth/billing';
export const invoiceUrl = (id: string) => `${base}/invoices/${encodeURIComponent(id)}`;
export const accountUrl = (id: string) => `${base}/accounts/${encodeURIComponent(id)}`;
export const statementsUrl = `${base}/statements`;
export const allocateUrl = (id: string) => `${base}/allocate/${encodeURIComponent(id)}`;

const STATUS: Record<InvStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'gray' },
  ready: { label: 'Ready to send', tone: 'blue' },
  sent: { label: 'Sent', tone: 'purple' },
  'part-paid': { label: 'Part-paid', tone: 'amber' },
  paid: { label: 'Paid', tone: 'green' },
  credited: { label: 'Credited', tone: 'gray' },
  void: { label: 'Void', tone: 'red' },
  'no-invoice': { label: 'No invoice', tone: 'gray' },
  'month-end': { label: 'On month-end invoice', tone: 'blue' },
};
export function StatusPill({ i }: { i: Invoice }) {
  if (isOverdue(i)) return <Pill tone="red">Overdue</Pill>;
  if (i.status === 'draft' && openQuestions(i).length) return <Pill tone="amber">Draft · needs a decision</Pill>;
  return <Pill tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Pill>;
}

const HEALTH: Record<Account['health'], Tone> = { New: 'blue', Growing: 'green', Steady: 'gray', Slowing: 'amber', 'Gone quiet': 'red' };
/** One chip per account: limit, slow paying and activity folded together. */
export function HealthChip({ s, a }: { s: V3State; a: Account }) {
  const late = s.invoices.filter(i => i.accountId === a.id && isOverdue(i));
  const oldest = late.reduce((n, i) => Math.max(n, Math.round((Date.now() - new Date(i.dueAt!).getTime()) / 86_400_000)), 0);
  if (oldest > 14) return <Pill tone="red" title={`${late.length} invoices overdue, the oldest by ${oldest} days`}>Slow payer</Pill>;
  return <Pill tone={HEALTH[a.health]}>{a.health}</Pill>;
}

export function lastPayment(s: V3State, accountId: string): string | null {
  const m = s.moneyIn.filter(x => x.accountId === accountId && x.status === 'allocated').map(x => x.at);
  const inv = s.invoices.filter(i => i.accountId === accountId).flatMap(i => i.timeline.filter(t => t.text.startsWith('Paid')).map(t => t.at));
  return [...m, ...inv].sort().pop() ?? null;
}

/** The three numbers, lab-wide or for one account. */
export function numbers(s: V3State, accountId?: string) {
  const mine = (i: Invoice) => !accountId || i.accountId === accountId;
  const accs = accountId ? s.accounts.filter(a => a.id === accountId) : s.accounts;
  const owed = round2(accs.reduce((n, a) => n + owedBy(s, a.id), 0));
  const overdue = round2(accs.reduce((n, a) => n + overdueBy(s, a.id), 0));
  const ym = monthOf(today());
  const paidIn = s.moneyIn.filter(m => m.status === 'allocated' && monthOf(m.at) === ym && (!accountId || m.accountId === accountId)).reduce((n, m) => n + m.amount, 0);
  const paidSeed = s.invoices.filter(i => mine(i) && i.status === 'paid' && i.timeline.some(t => t.text.startsWith('Paid (') && monthOf(t.at) === ym)).reduce((n, i) => n + total(i), 0);
  const ready = s.invoices.filter(i => mine(i) && i.status === 'ready');
  return { owed, overdue, paid: round2(paidIn + paidSeed), ready: round2(ready.reduce((n, i) => n + total(i), 0)), readyCount: ready.length };
}

export const nearStatementDay = (on = today()) => endOfMonth(on) <= addDays(on, 5);

export interface TodoItem { id: string; title: string; sub?: string; amount?: number; extra?: string; to?: string; warn?: boolean }
export interface TodoRow { key: string; count: string; text: string; button: string; to?: string; act?: 'send-all' | 'chase' | 'statements' | 'late'; tone: 'blue' | 'amber' | 'red' | 'green'; items: TodoItem[]; detail: string }
const ago = (d: string) => Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 86_400_000));
/** What needs the lab today, each with the items behind it so they can be checked before acting. */
export function todo(s: V3State, accountId?: string): TodoRow[] {
  const mine = (i: Invoice) => !accountId || i.accountId === accountId;
  const accs = s.accounts.filter(a => !accountId || a.id === accountId);
  const rows: TodoRow[] = [];
  const name = (id: string) => s.accounts.find(a => a.id === id)?.name ?? id;
  const autoLate = s.setup.late.on && s.setup.late.auto;
  const ready = s.invoices.filter(i => mine(i) && i.status === 'ready');
  if (ready.length) rows.push({ key: 'send', count: String(ready.length), text: `${ready.length === 1 ? 'invoice' : 'invoices'} ready to send, £${ready.reduce((n, i) => n + total(i), 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`, button: 'Review and send', act: 'send-all', tone: 'blue',
    detail: `Shipped cases where Send later was chosen. Sending numbers each one, emails it to the account's billing emails and posts it to Xero.${autoLate ? ' Late payment charges due on an account are added to its invoice.' : ''}`,
    items: ready.map(i => { const f = autoLate ? lateTotal(lateFees(s, i.accountId)) : 0; const q = openQuestions(i).length; return { id: i.id, title: `${i.caseId || 'Invoice by hand'} · ${i.patient || i.what}`, sub: `${name(i.accountId)} · ${i.dentist || 'whole account'} · ${i.what} · shipped ${i.shippedAt ? fmtShortD(i.shippedAt) : '—'}${q ? ' · needs a decision first' : ''}`, amount: total(i), extra: f ? `+ £${f.toFixed(2)} late fees` : undefined, to: invoiceUrl(i.id), warn: q > 0 }; }) });
  const money = s.moneyIn.filter(m => m.status === 'to-allocate' && (!accountId || m.accountId === accountId));
  if (money.length) {
    const sum = money.reduce((n, m) => n + m.amount, 0);
    rows.push({ key: 'allocate', count: `£${sum.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`, text: money.length === 1 ? `to allocate, from ${money[0].payer}${money[0].via === 'Revolut' ? ' (Revolut)' : ''}` : `to allocate, ${money.length} payments`, button: 'Allocate', to: allocateUrl(money[0].id), tone: 'green',
      detail: 'Money in the bank that isn\'t matched to invoices yet. Allocating ticks invoices oldest first (or by the reference) and posts one batch payment to Xero.',
      items: money.map(m => ({ id: m.id, title: `${m.payer}`, sub: `${fmtShortD(m.at)} · ref "${m.ref}" · ${m.via}${m.accountId ? ` · ${name(m.accountId)}, owes £${owedBy(s, m.accountId).toFixed(2)}` : ' · account not known yet'}`, amount: m.amount, to: allocateUrl(m.id) })) });
  }
  const limit = s.invoices.filter(i => mine(i) && ['draft', 'ready'].includes(i.status) && !!overLimit(s, i.accountId, i.dentist));
  if (limit.length) rows.push({ key: 'limit', count: String(limit.length), text: `${limit.length === 1 ? 'scan' : 'scans'} from accounts over their overdue limit`, button: 'Review', to: invoiceUrl(limit[0].id), tone: 'red',
    detail: 'Flagged the moment the scan arrived (Settings › Overdue limits). Decide whether to start the case, hold it, or call first.',
    items: limit.map(i => { const o = overLimit(s, i.accountId, i.dentist)!; return { id: i.id, title: `${i.caseId} · ${i.patient} · ${i.what}`, sub: `${o.who === 'practice' ? name(i.accountId) : `${i.dentist} at ${name(i.accountId)}`}: £${o.overdue.toFixed(2)} overdue, limit £${o.limit.toFixed(0)} · received ${fmtShortD(i.receivedAt)}`, amount: total(i), to: invoiceUrl(i.id), warn: true }; }) });
  if (nearStatementDay()) rows.push({ key: 'statements', count: String(accs.length), text: accountId ? 'statement due this month' : 'statements due on the last working day', button: 'Review and send', to: accountId ? accountUrl(accountId) : `${base}/statements`, tone: 'blue',
    detail: 'Month-end statements go to each account\'s statement emails (per dentist where the account wants that).',
    items: accs.map(a => ({ id: a.id, title: a.name, sub: `${a.statement === 'dentist' ? 'one per dentist' : 'one for the practice'} · ${a.emails.filter(e => e.statements).map(e => e.address).join(', ') || 'no statement email'}`, amount: owedBy(s, a.id), to: accountUrl(a.id) })) });
  const decide = s.invoices.filter(i => mine(i) && ['draft', 'ready'].includes(i.status) && openQuestions(i).length);
  if (decide.length) rows.push({ key: 'decide', count: String(decide.length), text: `${decide.length === 1 ? 'case needs' : 'cases need'} a decision (${[...new Set(decide.flatMap(i => openQuestions(i).map(q => (q.id === 'q-map' ? 'new order type' : q.id === 'q-nhs' ? 'NHS or private' : 'design differs'))))].join(', ')})`, button: 'Decide', to: invoiceUrl(decide[0].id), tone: 'amber',
    detail: 'Questions the draft can\'t answer by itself. Answer once and the price updates.',
    items: decide.map(i => ({ id: i.id, title: `${i.caseId} · ${i.patient} · ${name(i.accountId)}`, sub: openQuestions(i).map(q => q.text).join(' '), amount: total(i), to: invoiceUrl(i.id), warn: true })) });
  const late = !s.setup.late.on ? [] : accs.filter(a => lateFees(s, a.id).length);
  if (late.length) rows.push({ key: 'late', count: `£${late.reduce((n, a) => n + lateTotal(lateFees(s, a.id)), 0).toFixed(2)}`, text: `late payment charges due on ${late.length} ${late.length === 1 ? 'account' : 'accounts'}`, button: 'Review and charge', act: 'late', tone: 'amber',
    detail: `Interest and fixed sums under the Late Payment Act.${autoLate ? ' They ride on each account\'s next invoice automatically; charge now if no invoice is coming soon.' : ''} Charging sends each account one invoice of late payment charges.`,
    items: late.map(a => { const f = lateFees(s, a.id); return { id: a.id, title: a.name, sub: `${f.length} invoices unpaid ${s.setup.late.afterDays}+ days: ${f.map(x => `${x.inv.number} (${x.daysLate}d)`).slice(0, 5).join(', ')}${f.length > 5 ? '…' : ''}`, amount: lateTotal(f), to: accountUrl(a.id) }; }) });
  const due = s.accounts.flatMap(a => (!accountId || a.id === accountId ? a.notes.filter(n => n.remind && n.remind <= today()).map(n => ({ a, n })) : []));
  if (due.length) rows.push({ key: 'remind', count: String(due.length), text: `${due.length === 1 ? 'reminder' : 'reminders'}: ${due.map(d => `${d.a.name}, "${d.n.text}"`).join('; ')}`, button: 'Open', to: accountUrl(due[0].a.id), tone: 'blue',
    detail: 'Follow-ups you set on notes.', items: due.map(({ a, n }) => ({ id: a.id + n.at, title: a.name, sub: `"${n.text}" · noted ${fmtShortD(n.at)} by ${n.by}`, to: accountUrl(a.id) })) });
  const chase = accs.filter(a => overdueBy(s, a.id) > 0);
  if (chase.length) rows.push({ key: 'chase', count: String(chase.length), text: `${chase.length === 1 ? 'account' : 'accounts'} overdue, £${chase.reduce((n, a) => n + overdueBy(s, a.id), 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`, button: 'Review and chase', act: 'chase', tone: 'red',
    detail: 'Chasing emails each account a reminder with its statement of overdue invoices. Untick nothing here: open an account to chase it alone.',
    items: chase.map(a => { const late = s.invoices.filter(i => i.accountId === a.id && isOverdue(i)); const oldest = late.reduce((n, i) => Math.max(n, ago(i.dueAt!)), 0); return { id: a.id, title: a.name, sub: `${late.length} overdue invoices, the oldest ${oldest} days past due · ${a.emails.filter(e => e.invoices).map(e => e.address).join(', ') || 'no billing email'}`, amount: overdueBy(s, a.id), to: accountUrl(a.id), warn: oldest > 30 }; }) });
  return rows;
}
const fmtShortD = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function Section({ title, sub, right, children, tour }: { title: string; sub?: ReactNode; right?: ReactNode; children: ReactNode; tour?: string }) {
  return (
    <section data-tour={tour} className="bg-white border border-[#E0E0E6] rounded-xl">
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-3.5 pb-2.5 border-b border-[#F0EFF6]">
        <div className="min-w-0"><h3 className="text-sm font-semibold text-[#030213]">{title}</h3>{sub && <p className="text-[11px] text-[#717182] mt-0.5">{sub}</p>}</div>
        {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export const gbp = (n: number) => `${n < 0 ? '−' : ''}£${Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export { owedOn };
