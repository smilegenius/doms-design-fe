import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Clock, FileX, Send, Truck, X } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { btn, btnPrimary, inputSm } from '../ui';
import { account, accountName, addCharge, answer, openQuestions, openShip, setDiscount, sendTo, ship, total, useV3, type ShipChoice } from './store';
import { Lines } from './Editor';
import { gbp, invoiceUrl } from './bits';

// ── The ship prompt ──────────────────────────────────────────────────────────
// Marking a case Shipped asks one question: send this invoice now, or later?
// It replaces the approval modes: the person shipping already knows if
// anything changed. Several cases at once get one prompt; month-end accounts
// get a notice instead of Send now.

export default function ShipPrompt() {
  const s = useV3();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [noInv, setNoInv] = useState(false);
  const [reason, setReason] = useState('Remake, our side');
  const [each, setEach] = useState(false);
  const ids = s.ui.ship;
  if (!ids?.length) return null;
  const invs = s.invoices.filter(i => ids.includes(i.id));
  if (!invs.length) return null;
  const close = () => { setNoInv(false); setEach(false); openShip(null); };

  const done = (choice: ShipChoice) => {
    const sent = ship(invs.map(i => i.id), choice, reason);
    const first = invs[0];
    if (choice === 'none') toast.success('Shipped with no invoice. Counted in the Given away report');
    else if (sent.length) toast.success(`${sent.join(', ')} sent to ${invs.length === 1 ? sendTo(account(s, first.accountId), 'invoices')[0] ?? 'the practice' : 'each practice'}, posted to Xero`);
    else if (invs.every(i => account(s, i.accountId)?.billing === 'month-end')) toast.success(`Added to ${accountName(s, first.accountId)}'s month-end invoice`);
    else toast.success('Shipped. The invoice waits in Ready to send and on Home');
    setNoInv(false); setEach(false);
    // From Billing, open the invoice; on the case page, stay on the case.
    if (invs.length === 1 && window.location.pathname.startsWith('/growth/billing')) navigate(invoiceUrl(first.id));
  };

  // Settings › When a case ships: "send automatically when nothing needs a decision" or "always send later".
  const bulk = invs.length > 1 && !each;
  const sum = invs.reduce((n, i) => n + total(i), 0);
  const blocked = invs.some(i => openQuestions(i).length);
  const monthEnd = invs.every(i => account(s, i.accountId)?.billing === 'month-end');

  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 bg-[#030213]/30" onClick={close} />
      <aside data-tour="ship-prompt" className="relative w-full max-w-xl h-full bg-white shadow-2xl flex flex-col">
        <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4D8EF7] inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> Shipping</p>
            {bulk ? (
              <h2 className="text-lg font-semibold text-[#030213] mt-0.5">{invs.length} invoices ready, {gbp(sum)}</h2>
            ) : invs.length === 1 ? (
              <>
                <h2 className="text-lg font-semibold text-[#030213] mt-0.5">{accountName(s, invs[0].accountId)} · {gbp(total(invs[0]))}</h2>
                <p className="text-xs text-[#717182]">{invs[0].caseId} · {invs[0].patient} · {invs[0].dentist} · {invs[0].lines[0]?.source}</p>
              </>
            ) : <h2 className="text-lg font-semibold text-[#030213] mt-0.5">Review each: {invs.length} invoices</h2>}
          </div>
          <button onClick={close} className="p-1.5 rounded-lg text-[#A0A0B0] hover:bg-[#F8F9FC]"><X className="w-4 h-4" /></button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {monthEnd && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#F5F9FF] border border-[#C8D8FC] text-xs text-[#1565C0]">
              <CalendarClock className="w-4 h-4 flex-shrink-0" />
              <span>{accountName(s, invs[0].accountId)} is billed once a month. Check the lines; this case is added to its {new Date().toLocaleDateString('en-GB', { month: 'long' })} invoice. No email goes yet.</span>
            </div>
          )}
          {bulk ? (
            <ul className="divide-y divide-[#F0EFF6] border border-[#F0EFF6] rounded-lg">
              {invs.map(i => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="min-w-0"><span className="font-medium text-[#030213]">{i.caseId}</span> <span className="text-[#717182]">· {accountName(s, i.accountId)} · {i.what}</span>{openQuestions(i).length > 0 && <span className="ml-1 text-[#B45309]">· needs a decision</span>}{account(s, i.accountId)?.billing === 'month-end' && <span className="ml-1 text-[#1565C0]">· month-end</span>}</span>
                  <span className="tabular-nums">{gbp(total(i))}</span>
                </li>
              ))}
            </ul>
          ) : invs.map(i => (
            <div key={i.id} className="space-y-2">
              {invs.length > 1 && <p className="text-xs font-semibold text-[#030213]">{i.caseId} · {accountName(s, i.accountId)}</p>}
              {openQuestions(i).map(q => (
                <div key={q.id} className="px-3 py-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB]">
                  <p className="text-xs text-[#92400E]">{q.text}</p>
                  <div className="flex gap-2 mt-2">{q.options.map(o => <button key={o} className={btn} onClick={() => answer(i.id, q.id, o)}>{o}</button>)}</div>
                </div>
              ))}
              <div className="border border-[#F0EFF6] rounded-lg"><Lines s={s} i={i} editable /></div>
              <div className="flex flex-wrap gap-2">
                {s.ship.showExtras && s.items.filter(x => x.extra).map(x => <button key={x.id} className={btn} onClick={() => addCharge(i.id, x.id)}>+ {x.name} £{x.priv}</button>)}
                {s.ship.showDiscount && <QuickDiscount id={i.id} has={!!i.discount} />}
              </div>
            </div>
          ))}
          {noInv && (
            <div className="px-3 py-3 rounded-lg border border-[#E0E0E6] bg-[#F8F9FC] space-y-2">
              <p className="text-xs font-medium text-[#030213]">Ship with no invoice</p>
              <select value={reason} onChange={e => setReason(e.target.value)} className={`${inputSm} w-full`}>
                {['Remake, our side', 'Warranty repair', 'Goodwill', 'Billed elsewhere'].map(r => <option key={r}>{r}</option>)}
              </select>
              <div className="flex gap-2"><button className={btnPrimary} onClick={() => done('none')}>Ship, no invoice</button><button className={btn} onClick={() => setNoInv(false)}>Cancel</button></div>
            </div>
          )}
        </div>

        <footer className="px-5 py-4 border-t border-[#F0EFF6] space-y-2">
          {blocked && !monthEnd && <p className="text-[11px] text-[#B45309]">Send now waits until the open question is answered.</p>}
          <div className="flex flex-wrap gap-2">
            {!monthEnd && <button data-tour="send-now" className={`${btnPrimary} !px-4 !py-2 !text-sm`} disabled={blocked} onClick={() => done('now')}><Send className="w-4 h-4" /> {bulk ? 'Send all' : 'Send now'}</button>}
            {monthEnd && <button className={`${btnPrimary} !px-4 !py-2 !text-sm`} onClick={() => done('later')}><Truck className="w-4 h-4" /> Ship, add to month-end</button>}
            {bulk && <button className={btn} onClick={() => setEach(true)}>Review each</button>}
            {!monthEnd && <button className={btn} onClick={() => done('later')}><Clock className="w-3.5 h-3.5" /> Send later</button>}
            {!bulk && !noInv && <button className={btn} onClick={() => setNoInv(true)}><FileX className="w-3.5 h-3.5" /> No invoice</button>}
          </div>
          <p className="text-[11px] text-[#A0A0B0]">Send now numbers it, posts it to Xero and emails it. Send later puts it in Ready to send and on Home.</p>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}

function QuickDiscount({ id, has }: { id: string; has: boolean }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState('10');
  const [reason, setReason] = useState('');
  if (has) return <button className={btn} onClick={() => setDiscount(id, null)}>Remove discount</button>;
  if (!open) return <button className={btn} onClick={() => setOpen(true)}>Discount</button>;
  return (
    <span className="inline-flex items-center gap-1">
      <input type="number" value={v} onChange={e => setV(e.target.value)} className={`${inputSm} w-14`} /> <span className="text-xs text-[#717182]">%</span>
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason" className={`${inputSm} w-28`} />
      <button className={btnPrimary} disabled={!reason.trim() || !(Number(v) > 0)} onClick={() => { setDiscount(id, { mode: 'percent', value: Number(v), reason: reason.trim() }); setOpen(false); }}>Apply</button>
    </span>
  );
}
