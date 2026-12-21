import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Building2, Check, CheckCircle2, Landmark } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { fmtDate, fmtShort } from '../format';
import { btn, btnPrimary, inputSm, Seg, td, th } from '../ui';
import { account, allocate, duplicateOf, owedBy, owedOn, plan, setPaymentAccount, setUi, useV3 } from './store';
import { Section, accountUrl, base, gbp } from './bits';

// ── Allocate money in ────────────────────────────────────────────────────────
// Which invoices get ticked first: the reference's invoice or statement
// numbers; else an amount that equals the balance or one invoice; else oldest
// first until the money runs out. Then one batch payment goes to Xero, which
// the accountant matches to the bank line with one click.

const RULE = { reference: 'The reference names invoices, so those come first.', balance: 'The amount equals the whole balance, so everything is ticked.', exact: 'The amount equals one invoice exactly, so that one is ticked.', oldest: 'Oldest first, until the money runs out.' };

export default function Allocate({ paymentId }: { paymentId: string }) {
  const s = useV3();
  const navigate = useNavigate();
  const { toast } = useToast();
  const m = s.moneyIn.find(x => x.id === paymentId);
  const a = s.ui.alloc?.paymentId === paymentId ? s.ui.alloc : null;
  useEffect(() => { if (m && !a) setUi({ alloc: { paymentId, excluded: [], leftover: 'part' } }); }, [paymentId, !!m, !!a]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return <p className="text-sm text-[#717182]">That payment isn't in this sandbox. <button className="text-[#4D8EF7]" onClick={() => navigate(base)}>Home</button></p>;
  const acc = m.accountId ? account(s, m.accountId) : null;
  const back = <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(acc ? accountUrl(acc.id) : base)}><ArrowLeft className="w-3.5 h-3.5" /> {acc ? acc.name : 'Home'}</button>;

  // Done: what happened, and what the accountant sees in Xero.
  if (m.status === 'allocated' && m.result && acc) {
    const r = m.result;
    const still = s.invoices.filter(i => i.accountId === acc.id && owedOn(i) > 0).length;
    const now = owedBy(s, acc.id);
    return (
      <div className="space-y-4 max-w-4xl">
        {back}
        <div className="bg-white border border-[#C8E6C9] rounded-xl p-5">
          <p className="flex items-center gap-2 text-base font-semibold text-[#2E7D32]"><CheckCircle2 className="w-5 h-5" /> {gbp(m.amount)} allocated</p>
          <p className="text-sm text-[#030213] mt-2">{r.paid.length} invoices paid{r.part ? `, 1 part-paid (${r.part.number}, ${gbp(r.part.amount)})` : ''}, {still} still owed{r.credit > 0 ? `, ${gbp(r.credit)} kept as credit` : ''}.</p>
          <p className="text-sm text-[#5A5568] mt-1">{acc.name}'s balance: {gbp(now + m.amount - r.credit)} → <span className="font-semibold text-[#030213]">{gbp(now)}</span>. The statement updates now.</p>
          <p className="text-[11px] text-[#A0A0B0] mt-2">Paid: {r.paid.join(', ')}</p>
        </div>
        <div data-tour="xero-result" className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2.5 bg-[#13B5EA]/10 border-b border-[#E0E0E6]"><Landmark className="w-4 h-4 text-[#0B7EA8]" /><p className="text-xs font-semibold text-[#0B7EA8]">In Xero · Bank reconciliation (what your accountant sees)</p></div>
          <div className="grid sm:grid-cols-[1fr_auto_1fr] gap-3 items-center p-4">
            <div className="rounded-lg border border-[#E0E0E6] p-3 text-xs"><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0]">Bank statement line</p><p className="font-medium text-[#030213] mt-1">{m.payer}</p><p className="text-[#717182]">{fmtDate(m.at)} · {m.ref}</p><p className="text-base font-semibold mt-1 tabular-nums">{gbp(m.amount)}</p></div>
            <span className="justify-self-center inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#E8F5E9] text-[#2E7D32] text-[11px] font-semibold"><Check className="w-3 h-3" /> Match</span>
            <div className="rounded-lg border border-[#C8E6C9] bg-[#F7FBF7] p-3 text-xs"><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0]">Batch payment from Smile Genius</p><p className="font-medium text-[#030213] mt-1">{acc.name}</p><p className="text-[#717182]">{r.paid.length + (r.part ? 1 : 0)} invoices</p><p className="text-base font-semibold mt-1 tabular-nums">{gbp(m.amount)}</p></div>
          </div>
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[#F0EFF6]">
            <p className="text-xs text-[#5A5568]">One click in Xero instead of ticking {r.paid.length + (r.part ? 1 : 0)} invoices.</p>
            <button className="px-4 py-1.5 rounded-md bg-[#1AB4D7] text-white text-xs font-semibold hover:opacity-90" onClick={() => toast.success('Reconciled in Xero (demo)')}>OK</button>
          </div>
        </div>
        <button className={btn} onClick={() => navigate(base)}>Back to Home</button>
      </div>
    );
  }

  const excluded = a?.excluded ?? [];
  const leftover = a?.leftover ?? 'part';
  const p = acc ? plan(s, m, excluded, leftover) : null;
  const asCredit = acc ? plan(s, m, excluded, 'credit') : null;
  const partRow = p?.rows.find(r => r.after === 'part');
  const nextUp = asCredit && asCredit.left > 0 ? asCredit.rows.find(r => r.include && r.after === 'owed') : null;
  const dup = duplicateOf(s, m);
  const toggle = (id: string) => setUi({ alloc: { paymentId, leftover, excluded: excluded.includes(id) ? excluded.filter(x => x !== id) : [...excluded, id] } });
  const ticked = p ? p.rows.filter(r => r.pays > 0).reduce((n, r) => n + r.pays, 0) : 0;

  return (
    <div className="space-y-4 max-w-5xl">
      {back}
      <div className="bg-white border border-[#E0E0E6] rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#030213]">Allocate {gbp(m.amount)}</h2>
          <p className="text-sm text-[#5A5568] mt-0.5">From <span className="font-medium">{m.payer}</span> · {fmtDate(m.at)} · reference "{m.ref}"</p>
          <p className="text-[11px] text-[#A0A0B0] mt-0.5">{m.via === 'Revolut' ? 'Arrived through the lab\'s Revolut connection' : 'Recorded by hand'} · Checked Xero: not allocated there yet</p>
        </div>
        {acc && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5F9FF] border border-[#C8D8FC] text-xs text-[#1565C0]"><Building2 className="w-3.5 h-3.5" /> {acc.name} · owes {gbp(owedBy(s, acc.id))}</span>}
      </div>

      {dup && <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-xs text-[#92400E]"><AlertTriangle className="w-4 h-4 flex-shrink-0" /> Looks like a duplicate: the same amount from {m.payer} arrived on {fmtShort(dup.at)}. Check before allocating.</div>}

      {!acc ? (
        <Section title="Who is this from?" sub="Pick the account once. Next time a payment from this payer is matched automatically.">
          <div className="flex flex-wrap items-center gap-2 p-4">
            <select defaultValue="" onChange={e => e.target.value && setPaymentAccount(m.id, e.target.value)} className={inputSm}><option value="">Choose an account…</option>{s.accounts.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </div>
        </Section>
      ) : p && (
        <>
          <Section tour="alloc-list" title={`${acc.name}: ${p.rows.length} open invoices`} sub={`${RULE[p.rule as keyof typeof RULE]} Untick any you want to leave out, for example a disputed one.`}>
            <div className="overflow-x-auto max-h-[460px]">
              <table className="w-full">
                <thead className="sticky top-0"><tr><th className={`${th} w-8`} /><th className={th}>Invoice</th><th className={th}>Sent</th><th className={th}>Patient · dentist</th><th className={`${th} text-right`}>Owed</th><th className={`${th} text-right`}>This payment</th><th className={th}>After</th></tr></thead>
                <tbody>
                  {p.rows.map(r => (
                    <tr key={r.inv.id} data-tour={`alloc-${r.inv.number}`} onClick={() => toggle(r.inv.id)} className={`cursor-pointer ${!r.include ? 'opacity-50' : r.pays ? 'bg-[#F7FBF7]' : ''} hover:bg-[#F8F9FC]`}>
                      <td className={td}><input type="checkbox" readOnly checked={r.include && r.pays > 0} className="accent-[#43A047]" /></td>
                      <td className={`${td} font-medium whitespace-nowrap`}>{r.inv.number}{r.inv.disputed && <span className="ml-1.5 px-1.5 py-px rounded-full bg-[#FFEBEE] text-[#C62828] text-[10px] font-semibold">Disputed</span>}</td>
                      <td className={`${td} text-[#5A5568]`}>{fmtShort(r.inv.sentAt)}</td>
                      <td className={td}>{r.inv.patient} <span className="text-[#A0A0B0]">· {r.inv.dentist}</span></td>
                      <td className={`${td} text-right tabular-nums`}>{gbp(owedOn(r.inv))}</td>
                      <td className={`${td} text-right tabular-nums font-medium ${r.pays ? 'text-[#2E7D32]' : 'text-[#A0A0B0]'}`}>{r.pays ? gbp(r.pays) : '—'}</td>
                      <td className={td}>{!r.include ? <span className="text-[11px] text-[#717182]">Left out</span> : r.after === 'paid' ? <span className="text-[11px] font-semibold text-[#2E7D32]">Paid</span> : r.after === 'part' ? <span className="text-[11px] font-semibold text-[#B45309]">Part-paid, {gbp(owedOn(r.inv) - r.pays)} left</span> : <span className="text-[11px] text-[#A0A0B0]">Still owed</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <div className="bg-white border border-[#E0E0E6] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-[#030213]">
              <p><span className="font-semibold tabular-nums">{gbp(asCredit ? m.amount - asCredit.left : ticked)}</span> covers {asCredit?.rows.filter(r => r.after === 'paid').length} invoices in full. <span className="text-[#717182]">Left over: </span><span className="font-semibold tabular-nums">{gbp(asCredit?.left ?? 0)}</span></p>
              {(asCredit?.left ?? 0) > 0 && (
                <div data-tour="leftover" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#5A5568]">
                  The {gbp(asCredit!.left)}:
                  <Seg value={leftover} onChange={v => setUi({ alloc: { paymentId, excluded, leftover: v } })} options={[
                    { value: 'part', label: nextUp ? `Part-pay ${nextUp.inv.number}` : 'Part-pay the next invoice' },
                    { value: 'credit', label: `Keep as credit on ${acc.name}'s account` },
                  ]} />
                </div>
              )}
              {partRow && <p className="text-[11px] text-[#B45309] mt-1">{partRow.inv.number} is part-paid {gbp(partRow.pays)}, {gbp(owedOn(partRow.inv) - partRow.pays)} left.</p>}
            </div>
            <button data-tour="confirm" className={`${btnPrimary} !px-5 !py-2 !text-sm`} onClick={() => { const r = allocate(paymentId); toast.success(`Allocated: ${r}. Batch payment posted to Xero`); }}>Confirm allocation</button>
          </div>

          <details className="bg-white border border-[#E0E0E6] rounded-xl px-4 py-3 text-xs text-[#5A5568]">
            <summary className="cursor-pointer font-medium text-[#030213]">The awkward cases</summary>
            <ul className="mt-2 space-y-1.5 list-disc pl-4">
              <li><b>Pays more than owed:</b> the extra sits as credit on the account and comes off the next invoice.</li>
              <li><b>Pays less, one invoice disputed:</b> untick the disputed invoice; the rest allocate as normal.</li>
              <li><b>One payment for two practices:</b> split across accounts, then allocate each.</li>
              <li><b>Payer not recognised:</b> "Who is this from?" once; matched automatically after that.</li>
              <li><b>Looks like a duplicate:</b> same amount and payer within 7 days is flagged before allocating.</li>
              <li><b>Already allocated in Xero:</b> checked first, so money is never allocated twice.</li>
            </ul>
          </details>
        </>
      )}
    </div>
  );
}
