import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, PoundSterling, Plus, Search, Gift } from 'lucide-react';
import type { LabState, Payer, VatCode } from '../model';
import { accountCredit, addMoneyIn, allocate, getLab, statementToDate, useLab, useViewer } from '../store';
import { canSee, gbp, overdueBy, overLimit, owedBy, payerName } from '../engine';
import { btn, btnPrimary, Empty, Field, input, Modal, PageTitle, Panel, Pill, Seg, td, th, url, Warn } from '../kit';
import { accountNo, bandOf, deliveryOf, DELIVERY, termsOf, termsText } from './compat';

// ── Accounts: everyone who pays the lab, with their money in one place ──────
// Practices and dentists who pay their own bills. Each row: account number,
// what they owe, what's overdue, credit, and the four money actions.

export interface AccountRow { payer: Payer; practiceId: string; dentistId: string | null; name: string; sub: string; acc: string | null; owed: number; overdue: number; credit: number; over: boolean; onStop: boolean; terms: string; delivery: string; band: string | null }

export function accountRows(l: LabState): AccountRow[] {
  const days = typeof l.business.terms === 'number' ? l.business.terms : 30;
  const rows: AccountRow[] = l.practices.map(p => ({
    payer: { type: 'practice', id: p.id }, practiceId: p.id, dentistId: null, name: p.name, sub: l.groups.find(g => g.id === p.groupId)?.name ?? (p.status === 'new' ? 'New practice' : 'Practice'), acc: accountNo(p),
    owed: owedBy(l, { type: 'practice', id: p.id }), overdue: overdueBy(l, { type: 'practice', id: p.id }), credit: p.credit, over: !!overLimit(l, p.id), onStop: !!p.onStop,
    terms: termsText(termsOf(p), days), delivery: DELIVERY[deliveryOf(p).mode], band: bandOf(l, p)?.name ?? null,
  }));
  for (const k of l.links.filter(x => x.payer === 'dentist')) {
    const d = l.dentists.find(x => x.id === k.dentistId); const p = l.practices.find(x => x.id === k.practiceId);
    if (!d || !p || d.duplicateOf || rows.some(r => r.payer.type === 'dentist' && r.payer.id === d.id)) continue;
    rows.push({ payer: { type: 'dentist', id: d.id }, practiceId: p.id, dentistId: d.id, name: d.name, sub: `Pays their own bills · ${p.name}`, acc: accountNo(d), owed: owedBy(l, { type: 'dentist', id: d.id }), overdue: overdueBy(l, { type: 'dentist', id: d.id }), credit: d.credit, over: overLimit(l, p.id, d.id)?.who === 'dentist', onStop: false, terms: termsText(termsOf(d) ?? termsOf(p), days), delivery: DELIVERY[deliveryOf(d).mode], band: bandOf(l, d)?.name ?? null });
  }
  return rows;
}

export default function Accounts() {
  const l = useLab(); const v = useViewer();
  const navigate = useNavigate();
  const rows = useMemo(() => accountRows(l), [l]);
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | 'owing' | 'overdue' | 'credit'>('all');
  const [act, setAct] = useState<{ kind: 'credit' | 'payment'; row: AccountRow } | null>(null);
  if (!canSee(v, 'customerMoney')) return <Warn>Accounts is for Admin and Accounts.</Warn>;
  const shown = rows.filter(r => (f === 'all' || (f === 'owing' && r.owed > 0) || (f === 'overdue' && r.overdue > 0) || (f === 'credit' && r.credit > 0)) && (!q || `${r.name} ${r.sub} ${r.acc ?? ''}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.overdue - a.overdue || b.owed - a.owed);
  const tot = (k: 'owed' | 'overdue' | 'credit') => rows.reduce((n, r) => n + r[k], 0);
  return (
    <div className="space-y-4 min-w-0">
      <PageTitle title="Accounts" sub="Everyone who pays the lab: practices, and dentists who pay their own bills. Record a payment, add credit, raise an invoice or send a statement from here."
        right={<button className={btnPrimary} onClick={() => navigate(url.newInvoice())}><Plus className="w-3.5 h-3.5" /> New invoice</button>} />
      <div className="grid grid-cols-3 gap-3">
        {([['Owed to you', tot('owed'), ''], ['Overdue', tot('overdue'), 'text-[#C62828]'], ['Credit held', tot('credit'), 'text-[#7C6BFF]']] as const).map(([label, n, c]) => <div key={label} className="bg-white border border-[#E0E0E6] rounded-xl px-3 sm:px-4 py-3"><p className="text-[11px] text-[#717182]">{label}</p><p className={`text-base sm:text-xl font-semibold tabular-nums ${c}`}>{gbp(n)}</p></div>)}
      </div>
      <Panel tour="accounts-list" title={`${rows.length} accounts`} right={<><Seg value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'owing', label: 'Owing' }, { value: 'overdue', label: 'Overdue' }, { value: 'credit', label: 'In credit' }]} /><div className="relative"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#A0A0B0]" /><input className={`${input} pl-8 w-44`} placeholder="Name or account no." value={q} onChange={e => setQ(e.target.value)} /></div></>}>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px]">
          <thead><tr><th className={th}>Account</th><th className={th}>Account no.</th><th className={th}>Terms · delivery</th><th className={`${th} text-right`}>Owes</th><th className={`${th} text-right`}>Overdue</th><th className={`${th} text-right`}>Credit</th><th className={th} /></tr></thead>
          <tbody>{shown.map(r => (
            <tr key={`${r.payer.type}${r.payer.id}`} className="hover:bg-[#F8F9FC]">
              <td className={td}><button className="text-left font-medium text-[#030213] hover:text-[#4D8EF7]" onClick={() => navigate(r.dentistId ? url.dentist(r.dentistId) : url.customer(r.practiceId))}>{r.name}</button><span className="block text-[11px] text-[#A0A0B0]">{r.sub}</span>
                <span className="flex flex-wrap gap-1 mt-0.5">{r.over && <Pill tone="red">Over limit</Pill>}{r.onStop && <Pill tone="red">On stop</Pill>}{r.band && <Pill tone="purple">{r.band}</Pill>}</span></td>
              <td className={`${td} tabular-nums text-[#5A5568]`}>{r.acc ?? <span className="text-[#A0A0B0]">None</span>}</td>
              <td className={`${td} text-[11px] text-[#5A5568]`}>{r.terms}<span className="block text-[#A0A0B0]">{r.delivery}</span></td>
              <td className={`${td} text-right tabular-nums`}>{r.owed ? gbp(r.owed) : '—'}</td>
              <td className={`${td} text-right tabular-nums ${r.overdue ? 'text-[#C62828] font-semibold' : ''}`}>{r.overdue ? gbp(r.overdue) : '—'}</td>
              <td className={`${td} text-right tabular-nums text-[#7C6BFF]`}>{r.credit ? gbp(r.credit) : '—'}</td>
              <td className={`${td} text-right whitespace-nowrap`}><MoneyActions l={l} row={r} onAct={kind => setAct({ kind, row: r })} compact /></td>
            </tr>
          ))}</tbody>
        </table></div>
        {!shown.length && <Empty>No accounts match.</Empty>}
      </Panel>
      {act?.kind === 'credit' && <AddCredit payer={act.row.payer} dentistId={act.row.dentistId} name={act.row.name} onClose={() => setAct(null)} />}
      {act?.kind === 'payment' && <RecordPayment payer={act.row.payer} name={act.row.name} acc={act.row.acc} owed={act.row.owed} onClose={() => setAct(null)} />}
    </div>
  );
}

/** The four money actions on an account. Used on Accounts, the customer page and the dentist page. */
export function MoneyActions({ l, row, onAct, compact }: { l: LabState; row: Pick<AccountRow, 'payer' | 'dentistId'>; onAct: (k: 'credit' | 'payment') => void; compact?: boolean }) {
  const navigate = useNavigate();
  const v = useViewer();
  if (!canSee(v, 'customerMoney')) return null;
  const toDate = () => { const id = statementToDate(row.payer, row.payer.type === 'dentist' ? null : row.dentistId); const st = getLab().statements.find(s => s.id === id); navigate(`${url.statements}${st ? `?view=${st.number}` : ''}`); };
  const b = compact ? 'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#4D8EF7] hover:bg-[#EEF4FF]' : btn;
  void l;
  return (
    <span className="inline-flex flex-wrap gap-1.5 justify-end">
      <button data-tour="record-payment" className={b} onClick={() => onAct('payment')}><PoundSterling className="w-3.5 h-3.5" /> Record payment</button>
      <button data-tour="add-credit" className={b} onClick={() => onAct('credit')}><Gift className="w-3.5 h-3.5" /> Add credit</button>
      <button className={b} onClick={() => navigate(url.newInvoice(`${row.payer.type}:${row.payer.id}`))}><Plus className="w-3.5 h-3.5" /> New invoice</button>
      <button data-tour="statement-to-date" className={b} onClick={toDate}><FileText className="w-3.5 h-3.5" /> Statement to date</button>
    </span>
  );
}

/** Credit on account: a credit note not against an invoice. Used first on the next invoice or ship prompt. */
export function AddCredit({ payer, dentistId, name, onClose }: { payer: Payer; dentistId?: string | null; name: string; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [vat, setVat] = useState<VatCode>('exempt');
  const [done, setDone] = useState(false);
  const n = Number(amount);
  const ok = n > 0 && reason.trim().length > 2;
  return (
    <Modal tour="add-credit" title={`Add credit to ${name}`} onClose={onClose} footer={done ? <button className={btnPrimary} onClick={onClose}>Done</button> : <><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!ok} onClick={() => { accountCredit({ payer, dentistId: payer.type === 'dentist' ? null : dentistId ?? null, lines: [{ desc: reason.trim(), qty: 1, price: n, vat }], reason: reason.trim(), apply: 'credit' }); setDone(true); }}>Add {n > 0 ? gbp(n) : ''} credit</button></>}>
      {done ? <Warn tone="blue">Credit note made and {gbp(n)} is on {name}’s account. It’s used first on their next invoice, and the ship prompt offers it.</Warn> : (
        <div className="space-y-3">
          <p className="text-xs text-[#5A5568]">Makes a credit note for the account (not against one invoice). The credit is used on the next invoice, or you can refund it later. It goes to Xero as a credit note.</p>
          <Field label="Amount"><input type="number" min={0} step="0.01" className={input} value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" /></Field>
          <Field label="Reason (prints on the credit note)"><input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Goodwill for the late delivery in December" /></Field>
          <Field label="VAT"><select className={input} value={vat} onChange={e => setVat(e.target.value as VatCode)}><option value="exempt">Exempt (dental work)</option><option value="standard">Standard</option><option value="outside">Outside scope</option></select></Field>
        </div>
      )}
    </Modal>
  );
}

/** Money that arrived outside the bank feed (cheque, card, cash). It lands in Money in and is allocated oldest first, or by the invoice numbers you type. */
export function RecordPayment({ payer, name, acc, owed, onClose }: { payer: Payer; name: string; acc: string | null; owed: number; onClose: () => void }) {
  const l = useLab();
  const navigate = useNavigate();
  const [amount, setAmount] = useState(owed > 0 ? String(owed) : '');
  const [ref, setRef] = useState('');
  const [how, setHow] = useState<'now' | 'review'>('now');
  const [result, setResult] = useState<string | null>(null);
  const n = Number(amount);
  const record = () => {
    const id = addMoneyIn({ amount: n, payer: name, ref: ref.trim() || (acc ?? ''), via: 'Recorded', at: l.today, to: payer });
    if (how === 'review') { onClose(); navigate(url.allocate(id)); return; }
    allocate(id);
    const m = getLab().moneyIn.find(x => x.id === id);
    const r = (m?.result ?? '').replace(/ opening:[0-9.]+/, '').replace(/^[;,\s]+/, '').replace(/; /g, ' · ').replace(/(£[\d,.]+) credit/, '$1 kept as account credit');
    setResult(`Recorded ${gbp(n)} from ${name}${acc ? ` (${acc})` : ''}. ${r ? (r.startsWith('£') ? `Nothing was owed, so ${r}.` : `Paid ${r}.`) : 'Allocated.'}`);
  };
  return (
    <Modal tour="record-payment" title={`Record a payment from ${name}`} onClose={onClose} footer={result ? <><button className={btn} onClick={() => { onClose(); navigate(url.money); }}>Open Money in</button><button className={btnPrimary} onClick={onClose}>Done</button></> : <><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!(n > 0)} onClick={record}>Record {n > 0 ? gbp(n) : ''}</button></>}>
      {result ? <Warn tone="blue">{result}</Warn> : (
        <div className="space-y-3">
          <p className="text-xs text-[#5A5568]">For a cheque, card or cash. Bank transfers arrive on their own from the bank feed. {owed > 0 ? `${name} owes ${gbp(owed)}.` : `${name} owes nothing: the payment becomes credit.`}</p>
          <Field label="Amount"><input type="number" min={0} step="0.01" className={input} value={amount} onChange={e => setAmount(e.target.value)} /></Field>
          <Field label="Reference" hint="Invoice numbers here are paid first. Otherwise oldest first."><input className={input} value={ref} onChange={e => setRef(e.target.value)} placeholder={acc ? `e.g. ${acc} or INV numbers` : 'e.g. cheque 004512'} /></Field>
          <Field label="Allocate"><Seg value={how} onChange={setHow} options={[{ value: 'now', label: 'Now, by the rules' }, { value: 'review', label: 'Let me check first' }]} /></Field>
        </div>
      )}
    </Modal>
  );
}
void payerName;
