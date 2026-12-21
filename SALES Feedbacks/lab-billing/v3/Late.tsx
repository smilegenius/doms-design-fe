import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, FastForward, Info, PauseCircle } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { addDays, fmtDate } from '../format';
import { btn, btnPrimary, td, th, Pill } from '../ui';
import { account, chargeLateFees, isOverdue, lateFees, lateTotal, owedOn, passDays, setLateOff, total, type Invoice, type V3State } from './store';
import { Section, gbp, invoiceUrl } from './bits';

// ── Late payment: what's due now, what's been charged, and what happens next ─
// The rules (Late Payment of Commercial Debts (Interest) Act 1998, as the lab
// sets it up in Settings › Late payment) are in lateFees() in store.ts.

const short = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The rules in plain words, with the lab's own numbers. */
export function LateRules({ s, open: initial = false }: { s: V3State; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  const L = s.setup.late; const pct = L.baseRate + L.margin;
  return (
    <div data-tour="late-rules" className="rounded-lg border border-[#E0E0E6] bg-[#F8F9FC] text-xs text-[#5A5568]">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2 px-3 py-2 text-left font-semibold text-[#030213]"><Info className="w-3.5 h-3.5 text-[#4D8EF7]" /> What happens if they still don't pay<ChevronDown className={`w-3.5 h-3.5 ml-auto transition-transform ${open ? 'rotate-180' : ''}`} /></button>
      {open && (
        <ol className="px-3 pb-3 space-y-1.5 list-decimal ml-4">
          <li><span className="font-medium text-[#030213]">Day {L.afterDays}: the invoice is late.</span> Interest starts at {pct}% a year ({L.baseRate}% base rate + {L.margin}%), simple and per day, on what's still owed.</li>
          <li><span className="font-medium text-[#030213]">First charge.</span> The interest so far, plus the fixed sum{L.compensation ? ' (£40 under £1,000, £70 under £10,000, £100 above), once per invoice' : ' (switched off)'}. {L.auto ? 'It rides on the next invoice sent to the account, or Charge now sends it as its own invoice.' : 'You charge it from the account or To do.'}</li>
          <li><span className="font-medium text-[#030213]">Still unpaid 30 days later?</span> Interest keeps running on the <em>original</em> invoice. The next charge covers only the days since the last one ({pct}% × the days in between). <span className="font-medium text-[#030213]">No second fixed sum.</span></li>
          <li><span className="font-medium text-[#030213]">No interest on interest.</span> The late payment invoice itself never earns interest or a fixed sum. If it isn't paid it shows as overdue: it's chased with the statement, counts towards the overdue limit and stays on the account until paid.</li>
          <li><span className="font-medium text-[#030213]">Part payment</span> cuts the interest from the day the money lands (interest is on the balance each day).</li>
          <li><span className="font-medium text-[#030213]">Paid in full:</span> interest stops that day. Any interest not yet charged, up to the day it was paid, is charged once more, then nothing.</li>
          <li><span className="font-medium text-[#030213]">You can pause it</span> for one account (a goodwill call), or waive a charge with a credit note. A disputed invoice is never charged.</li>
        </ol>
      )}
    </div>
  );
}

/** On an invoice: every charge made on it so far, and what's building up now. */
export function LateLedger({ s, i }: { s: V3State; i: Invoice }) {
  const navigate = useNavigate();
  const L = s.setup.late;
  if (i.late) return (
    <div data-tour="late-ledger" className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
      <p className="font-semibold">This is a late payment invoice</p>
      <p className="mt-0.5">It never earns interest or a fixed sum itself (no interest on interest). {isOverdue(i) ? `It's overdue: it's chased with the statement and counts towards ${account(s, i.accountId)?.name}'s overdue limit.` : `If it isn't paid by ${fmtDate(i.dueAt)}, it's chased like any overdue invoice.`} Interest on the original invoices keeps running until they're paid.</p>
    </div>
  );
  const log = i.lateLog ?? [];
  const now = lateFees(s, i.accountId).find(f => f.inv.id === i.id);
  if (!log.length && !now) return null;
  const sum = log.reduce((n, e) => n + e.interest + e.comp, 0);
  const on = (id: string) => s.invoices.find(x => x.id === id);
  return (
    <Section tour="late-ledger" title="Late payment on this invoice" sub={`Late since ${short(addDays(i.sentAt!, L.afterDays))}. ${owedOn(i) > 0 ? `${gbp(owedOn(i))} still owed, so interest is still running.` : 'Paid, so interest has stopped.'}`}>
      <table className="w-full">
        <thead><tr><th className={th}>Charged</th><th className={th}>Period</th><th className={`${th} text-right`}>Interest</th><th className={`${th} text-right`}>Fixed sum</th><th className={th}>On invoice</th></tr></thead>
        <tbody>
          {log.map((e, k) => { const t = on(e.on); return (
            <tr key={k}><td className={`${td} text-[#5A5568]`}>{short(e.at)}</td><td className={td}>{short(e.from)}–{short(e.to)} <span className="text-[#A0A0B0]">({e.days} days)</span></td><td className={`${td} text-right tabular-nums`}>{gbp(e.interest)}</td><td className={`${td} text-right tabular-nums`}>{e.comp ? gbp(e.comp) : '—'}</td>
              <td className={td}>{t ? <button className="text-[#4D8EF7] hover:underline" onClick={() => navigate(invoiceUrl(t.id))}>{t.number ?? 'not sent yet'}</button> : '—'}{t && isOverdue(t) && <span className="ml-1.5"><Pill tone="red">Unpaid</Pill></span>}</td></tr>
          ); })}
          {now && (
            <tr className="bg-[#FFFBEB]"><td className={`${td} text-[#B45309] font-medium`}>Due now</td><td className={td}>{short(now.from)}–{short(now.to)} <span className="text-[#A0A0B0]">({now.days} days{now.paidOff ? ', to the day it was paid' : ''})</span></td><td className={`${td} text-right tabular-nums`}>{gbp(now.interest)}</td><td className={`${td} text-right tabular-nums`}>{now.comp ? gbp(now.comp) : <span className="text-[#A0A0B0]">already charged</span>}</td><td className={`${td} text-[#717182]`}>{L.auto ? 'the next invoice' : 'when you charge it'}</td></tr>
          )}
        </tbody>
      </table>
      <p className="px-4 py-2 text-[11px] text-[#717182] border-t border-[#F0EFF6]">Charged so far {gbp(sum)}. Each charge starts where the last one ended, so no day is charged twice; the fixed sum is charged once.</p>
    </Section>
  );
}

/** On the account: what's due now, the late payment invoices raised, the rules, and (demo) letting time pass. */
export function LateFees({ s, id }: { s: V3State; id: string }) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const a = account(s, id)!;
  const L = s.setup.late;
  const fees = lateFees(s, id);
  const raised = s.invoices.filter(i => i.accountId === id && i.late && i.number);
  const charged = (i: Invoice) => (i.lateLog ?? []).reduce((n, e) => n + e.interest + e.comp, 0);
  if (!L.on) return null;
  if (!fees.length && !raised.length && !a.lateOff) return null;
  return (
    <Section tour="late-fees" title="Late payment" sub={a.lateOff ? 'Paused for this account: nothing is charged until you turn it back on.' : `${L.baseRate + L.margin}% a year on invoices unpaid ${L.afterDays}+ days, plus the fixed sum once per invoice. ${L.auto ? 'Added automatically to the next invoice sent to this account.' : 'Charged only when you choose.'}`}
      right={<div className="flex flex-wrap gap-2">
        <button className={btn} onClick={() => { setLateOff(id, !a.lateOff); toast.success(a.lateOff ? 'Late payment charges back on for this account' : 'Late payment charges paused for this account'); }}><PauseCircle className="w-3.5 h-3.5" /> {a.lateOff ? 'Turn back on' : 'Pause for this account'}</button>
        <button className={btn} data-tour="late-pass" title="Demo only: move this account's dates back 31 days" onClick={() => { passDays(id, 31); toast.success('Demo: a month (31 days) has passed and nothing was paid'); }}><FastForward className="w-3.5 h-3.5" /> Demo: a month passes</button>
        {fees.length > 0 && <button className={btnPrimary} data-tour="late-charge" onClick={() => { const n = chargeLateFees(id); if (n) toast.success(`${n} sent: late payment charges ${gbp(lateTotal(fees))}`); }}>Charge now ({gbp(lateTotal(fees))})</button>}
      </div>}>
      {fees.length > 0 ? (
        <div className="overflow-x-auto max-h-72">
          <table className="w-full">
            <thead className="sticky top-0"><tr><th className={th}>Invoice</th><th className={th}>Dentist</th><th className={`${th} text-right`}>Owed</th><th className={th}>Interest period</th><th className={`${th} text-right`}>Interest</th><th className={`${th} text-right`}>Fixed sum</th><th className={`${th} text-right`}>Charged before</th></tr></thead>
            <tbody>{fees.map(f => (
              <tr key={f.inv.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(invoiceUrl(f.inv.id))}>
                <td className={`${td} font-medium`}>{f.inv.number}{f.paidOff && <span className="ml-1.5"><Pill tone="green">Paid</Pill></span>}</td><td className={`${td} text-[#5A5568]`}>{f.inv.dentist}</td>
                <td className={`${td} text-right tabular-nums`}>{gbp(owedOn(f.inv))}</td>
                <td className={td}>{short(f.from)}–{short(f.to)} <span className="text-[#A0A0B0]">({f.days} days{f.inv.lateCharged ? ', since the last charge' : ''})</span></td>
                <td className={`${td} text-right tabular-nums`}>{gbp(f.interest)}</td>
                <td className={`${td} text-right tabular-nums`}>{f.comp ? gbp(f.comp) : <span className="text-[#A0A0B0]">charged</span>}</td>
                <td className={`${td} text-right tabular-nums text-[#717182]`}>{charged(f.inv) ? gbp(charged(f.inv)) : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="px-4 py-3 text-xs text-[#717182]">{a.lateOff ? 'Paused.' : 'Nothing due right now: everything late has been charged up to today.'}</p>}
      {raised.length > 0 && (
        <div className="px-4 pt-3" data-tour="late-raised">
          <p className="text-xs font-semibold text-[#030213] mb-1">Late payment invoices sent</p>
          <table className="w-full"><tbody>{raised.map(i => (
            <tr key={i.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(invoiceUrl(i.id))}>
              <td className={`${td} font-medium`}>{i.number}</td><td className={`${td} text-[#5A5568]`}>Issued {short(i.sentAt!)} · due {short(i.dueAt!)}</td><td className={`${td} text-right tabular-nums`}>{gbp(total(i))}</td>
              <td className={td}>{owedOn(i) <= 0 ? <Pill tone="green">Paid</Pill> : isOverdue(i) ? <Pill tone="red">Overdue: chased, no interest on it</Pill> : <Pill tone="blue">Not due yet</Pill>}</td>
            </tr>))}</tbody></table>
        </div>
      )}
      <div className="p-4"><LateRules s={s} /></div>
    </Section>
  );
}
