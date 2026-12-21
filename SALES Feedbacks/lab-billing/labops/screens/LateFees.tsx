import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, FastForward, Info, PauseCircle } from 'lucide-react';
import { useToast } from '../../../../src/app/context/ToastContext';
import { addDays } from '../../format';
import type { Invoice } from '../model';
import { canSee, fmtD, invTotal, isOverdue, lateFees, lateTotal, owedOn, practice } from '../engine';
import { chargeLate, pauseLate, setToday, useLab, useViewer } from '../store';
import { btn, btnPrimary, gbp, Panel, Pill, td, th, url } from '../kit';

// ── V1 · Late payment charges (Late Payment of Commercial Debts (Interest) Act 1998)
// Same behaviour as V0's Late.tsx, on the V1 engine: what's due now, charge now,
// pause for one account, the late payment invoices sent, and the rules in plain words.

/** The rules in plain words, with the lab's own numbers. */
export function LateRules({ open: initial = false }: { open?: boolean }) {
  const l = useLab();
  const [open, setOpen] = useState(initial);
  const L = l.rules.late; const pct = L.baseRate + L.margin;
  return (
    <div data-tour="late-rules" className="rounded-lg border border-[#E0E0E6] bg-[#F8F9FC] text-xs text-[#5A5568]">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2 px-3 py-2 text-left font-semibold text-[#030213]"><Info className="w-3.5 h-3.5 text-[#4D8EF7]" /> How late payment charges work<ChevronDown className={`w-3.5 h-3.5 ml-auto transition-transform ${open ? 'rotate-180' : ''}`} /></button>
      {open && (
        <ol className="px-3 pb-3 space-y-1.5 list-decimal ml-4">
          <li><span className="font-medium text-[#030213]">Day {L.afterDays} after the invoice date: it is late.</span> Interest starts at {pct}% a year ({L.baseRate}% base rate + {L.margin}%), per day, on what is still owed.</li>
          <li><span className="font-medium text-[#030213]">First charge:</span> the interest so far{L.compensation ? ', plus a fixed sum once per invoice (£40 under £1,000, £70 under £10,000, £100 above)' : ''}. {L.auto ? 'It goes on the next invoice to the account, or Charge now sends it on its own invoice.' : 'You charge it from the account or To do.'}</li>
          <li><span className="font-medium text-[#030213]">Still not paid 30 days later?</span> Interest keeps running on the original invoice. The next charge covers only the days since the last one. <span className="font-medium text-[#030213]">No second fixed sum.</span></li>
          <li><span className="font-medium text-[#030213]">No interest on interest.</span> A late payment invoice never earns interest itself. If it isn't paid it shows as overdue and is chased with the statement.</li>
          <li><span className="font-medium text-[#030213]">Part payment</span> lowers the interest from the day the money lands.</li>
          <li><span className="font-medium text-[#030213]">Paid in full:</span> interest stops that day. Anything not yet charged up to that day is charged once more, then nothing.</li>
          <li><span className="font-medium text-[#030213]">Disputed invoices are never charged.</span> You can pause charges for one account, or waive a charge with a credit note.</li>
        </ol>
      )}
    </div>
  );
}

/** On an invoice page: what has been charged on it so far, and what is building up now. */
export function LateLedger({ invoiceId }: { invoiceId: string }) {
  const l = useLab(); const v = useViewer();
  const i = l.invoices.find(x => x.id === invoiceId);
  if (!i || !canSee(v, 'prices')) return null;
  if (i.late) return (
    <div data-tour="late-ledger" className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
      <p className="font-semibold">This is a late payment invoice</p>
      <p className="mt-0.5">It never earns interest or a fixed sum itself (no interest on interest). {isOverdue(l, i) ? 'It is overdue: it is chased with the statement and counts towards the overdue limit.' : `If it isn't paid by ${i.dueAt ? fmtD(i.dueAt) : 'the due date'}, it is chased like any overdue invoice.`}</p>
    </div>
  );
  const now = lateFees(l, i.payer).find(f => f.inv.id === i.id);
  if (!i.lateCharged && !now && !i.disputed) return null;
  const L = l.rules.late;
  return (
    <Panel tour="late-ledger" title="Late payment on this invoice" sub={i.disputed ? 'Disputed: never charged while the dispute is open.' : `Late since ${fmtD(addDays(i.issuedAt!, L.afterDays))}. ${owedOn(l, i) > 0 ? `${gbp(owedOn(l, i))} still owed, so interest is still running.` : 'Paid, so interest has stopped.'}`}>
      {!i.disputed && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px]">
            <thead><tr><th className={th}>When</th><th className={th}>Period</th><th className={`${th} text-right`}>Interest</th><th className={`${th} text-right`}>Fixed sum</th></tr></thead>
            <tbody>
              {i.lateCharged && <tr><td className={td}>Charged already</td><td className={td}>up to {fmtD(i.lateCharged.to)}</td><td className={`${td} text-right tabular-nums`}>{gbp(i.lateCharged.interest)}</td><td className={`${td} text-right`}>{i.compCharged ? 'Charged' : '—'}</td></tr>}
              {now && <tr className="bg-[#FFFBEB]"><td className={`${td} text-[#B45309] font-medium`}>Due now</td><td className={td}>{fmtD(now.from)}–{fmtD(now.to)} <span className="text-[#A0A0B0]">({now.days} days)</span></td><td className={`${td} text-right tabular-nums`}>{gbp(now.interest)}</td><td className={`${td} text-right tabular-nums`}>{now.comp ? gbp(now.comp) : <span className="text-[#A0A0B0]">already charged</span>}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="px-4 py-2 text-[11px] text-[#717182] border-t border-[#F0EFF6]">Each charge starts where the last one ended, so no day is charged twice. The fixed sum is charged once.</p>
    </Panel>
  );
}

/** On the customer page and in To do: what's due now, charge now, pause, invoices raised, the rules. */
export default function LateFees({ practiceId, compact = false }: { practiceId: string; compact?: boolean }) {
  const l = useLab(); const v = useViewer();
  const { toast } = useToast();
  const navigate = useNavigate();
  const p = practice(l, practiceId);
  if (!p || !canSee(v, 'prices')) return null;
  const L = l.rules.late;
  const payer = { type: 'practice' as const, id: practiceId };
  const fees = lateFees(l, payer);
  const raised = l.invoices.filter(i => i.practiceId === practiceId && i.late && i.number);
  const disputed = l.invoices.filter(i => i.practiceId === practiceId && i.disputed && owedOn(l, i) > 0);
  const can = canSee(v, 'customerMoney');
  if (!L.on) return compact ? null : <Panel tour="late-fees" title="Late payment"><p className="px-4 py-3 text-xs text-[#717182]">Late payment charges are off for the lab (Settings › Billing rules).</p></Panel>;
  if (compact && !fees.length) return null;
  const total = lateTotal(fees);
  return (
    <Panel tour="late-fees" title="Late payment" sub={p.lateOff ? 'Paused for this account: nothing is charged until you turn it back on.' : `${L.baseRate + L.margin}% a year on invoices unpaid ${L.afterDays}+ days, plus the fixed sum once per invoice.`}
      right={can && <>
        <button className={btn} onClick={() => { pauseLate(practiceId, !p.lateOff); toast.success(p.lateOff ? 'Late payment charges back on for this account' : 'Late payment charges paused for this account'); }}><PauseCircle className="w-3.5 h-3.5" /> {p.lateOff ? 'Turn back on' : 'Pause for this account'}</button>
        {!compact && <button className={btn} title="Moves the lab clock on 31 days" onClick={() => { setToday(addDays(l.today, 31)); toast.info('A month (31 days) has passed and nothing was paid'); }}><FastForward className="w-3.5 h-3.5" /> Demo: a month passes</button>}
        {fees.length > 0 && <button className={btnPrimary} data-tour="late-charge" onClick={() => { const n = chargeLate(practiceId); if (n) toast.success(`${n} sent: late payment charges ${gbp(total)}`); }}>Charge now ({gbp(total)})</button>}
      </>}>
      {fees.length > 0 ? (
        <div className="overflow-x-auto max-h-72">
          <table className="w-full min-w-[560px]">
            <thead className="sticky top-0"><tr><th className={th}>Invoice</th><th className={`${th} text-right`}>Owed</th><th className={th}>Interest period</th><th className={`${th} text-right`}>Interest</th><th className={`${th} text-right`}>Fixed sum</th></tr></thead>
            <tbody>{fees.map(f => (
              <tr key={f.inv.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.invoice(f.inv.id))}>
                <td className={`${td} font-medium`}>{f.inv.number}{f.paidOff && <span className="ml-1.5"><Pill tone="green">Paid</Pill></span>}</td>
                <td className={`${td} text-right tabular-nums`}>{gbp(owedOn(l, f.inv))}</td>
                <td className={td}>{fmtD(f.from)}–{fmtD(f.to)} <span className="text-[#A0A0B0]">({f.days} days{f.inv.lateCharged ? ', since the last charge' : ''})</span></td>
                <td className={`${td} text-right tabular-nums`}>{gbp(f.interest)}</td>
                <td className={`${td} text-right tabular-nums`}>{f.comp ? gbp(f.comp) : <span className="text-[#A0A0B0]">charged</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="px-4 py-3 text-xs text-[#717182]">{p.lateOff ? 'Paused.' : 'Nothing due right now: everything late has been charged up to today.'}</p>}
      {disputed.length > 0 && <p className="px-4 py-2 text-[11px] text-[#717182]">Not charged (disputed): {disputed.map(d => d.number).join(', ')}.</p>}
      {!compact && raised.length > 0 && (
        <div className="px-4 pt-3 overflow-x-auto">
          <p className="text-xs font-semibold text-[#030213] mb-1">Late payment invoices sent</p>
          <table className="w-full min-w-[420px]"><tbody>{raised.map((i: Invoice) => (
            <tr key={i.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.invoice(i.id))}>
              <td className={`${td} font-medium`}>{i.number}</td><td className={`${td} text-[#5A5568]`}>Issued {fmtD(i.issuedAt!)} · due {fmtD(i.dueAt!)}</td><td className={`${td} text-right tabular-nums`}>{gbp(invTotal(l, i))}</td>
              <td className={td}>{owedOn(l, i) <= 0 ? <Pill tone="green">Paid</Pill> : isOverdue(l, i) ? <Pill tone="red">Overdue: chased, no interest on it</Pill> : <Pill tone="blue">Not due yet</Pill>}</td>
            </tr>))}</tbody></table>
        </div>
      )}
      {!compact && <div className="p-4"><LateRules /></div>}
    </Panel>
  );
}
