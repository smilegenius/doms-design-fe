import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Package, Truck } from 'lucide-react';
import { answer, ship, shipPlan, useLab, useViewer } from '../store';
import { canSee, dentist, invoiceByNumber, invTotal, overLimit, payerName, practice, product, shippableLines } from '../engine';
import { WHY } from '../words';
import { btn, btnDark, btnPrimary, Field, gbp, input, Modal, Pill, Seg, Toggle, url, Warn } from '../kit';

// ── The ship prompt ──────────────────────────────────────────────────────────
// One prompt per shipment: what's in the box, one invoice per payer (lines
// shipping, added automatically), what stays on the draft, then a choice:
// Send now · Ship, send later · No invoice. People who don't see prices get
// no prompt: the invoice waits in Ready to send.

type Res = ReturnType<typeof ship>;

export default function ShipPrompt({ caseIds, lines: initial, onClose }: { caseIds: string[]; lines?: string[]; onClose: () => void }) {
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  const prices = canSee(v, 'shipPrompt');
  const money = canSee(v, 'editDraft');
  const single = caseIds.length === 1;
  const c0 = l.cases.find(c => c.id === caseIds[0]);
  const open = single && c0 ? shippableLines(l, c0) : [];
  const [sel, setSel] = useState<string[]>(() => {
    if (!single || !c0) return [];
    if (initial?.length) return initial;
    const ready = open.filter(x => x.ready).map(x => x.id);
    return ready.length ? ready : open.map(x => x.id);
  });
  const [part, setPart] = useState<'now' | 'hold'>(l.rules.partShipped);
  const [useCredit, setUseCredit] = useState(true);
  const [drop, setDrop] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [dropReason, setDropReason] = useState('');
  const [tracking, setTracking] = useState('');
  const [photo, setPhoto] = useState(false);
  const [noInv, setNoInv] = useState(false);
  const [reason, setReason] = useState('');
  const [res, setRes] = useState<Res | null>(null);

  const partial = single && sel.length > 0 && sel.length < open.length;
  const opts = { lines: single && partial ? sel : undefined, part, useCredit, dropLate: drop };
  const plan = useMemo(() => shipPlan(caseIds, opts), [l, caseIds.join(), sel.join(), part, useCredit, drop]); // eslint-disable-line react-hooks/exhaustive-deps
  const photoNeeded = l.rules.photo === 'required' && !photo;
  const go = (choice: 'now' | 'later' | 'none') => setRes(ship(caseIds, { ...opts, choice, reason: choice === 'none' ? reason : undefined, tracking: tracking || undefined, photo }));
  const title = single && c0 ? `Ship ${c0.caseNo} · ${c0.patient}` : `Ship ${caseIds.length} cases`;
  const flags = caseIds.map(id => l.cases.find(c => c.id === id)).filter(Boolean).map(c => ({ c: c!, hit: overLimit(l, c!.practiceId, c!.dentistId) })).filter(x => x.hit);

  // ── After shipping: what happened ──
  if (res) {
    const sent = res.sent.map(n => invoiceByNumber(l, n)).filter(Boolean);
    const ready = res.ready.map(id => l.invoices.find(i => i.id === id)).filter(Boolean);
    return (
      <Modal tour="ship-result" title="Shipped" sub={single && c0 ? `${c0.caseNo} · ${c0.patient}` : `${caseIds.length} cases`} onClose={onClose}
        footer={<>{prices && (sent.length > 0 || ready.length > 0) && <button className={btn} onClick={() => { onClose(); navigate(sent[0] ? url.invoice(sent[0]!.id) : url.invoices('ready')); }}>Open the invoice</button>}<button className={btnPrimary} onClick={onClose}>Done</button></>}>
        <div className="space-y-2 text-xs">
          {res.blocked && <Warn>{res.blocked}. The invoice waits in Ready to send.</Warn>}
          {sent.map(i => <p key={i!.id} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#047857]" /> Sent <b>{i!.number}</b> to {payerName(l, i!.payer)}{prices && <span className="ml-auto tabular-nums font-semibold">{gbp(invTotal(l, i!))}</span>}</p>)}
          {ready.map(i => <p key={i!.id} className="flex items-center gap-2"><Package className="w-4 h-4 text-[#B45309]" /> {payerName(l, i!.payer)}: waits in Ready to send{prices && <span className="ml-auto tabular-nums">{gbp(invTotal(l, i!))}</span>}</p>)}
          {res.monthEnd.map(n => <p key={n} className="flex items-center gap-2"><Package className="w-4 h-4 text-[#4D8EF7]" /> {n}: added to the month-end invoice</p>)}
          {res.held > 0 && <p className="flex items-center gap-2"><Package className="w-4 h-4 text-[#717182]" /> {res.held} {res.held === 1 ? 'line' : 'lines'} held on the draft until the case is complete</p>}
          {!sent.length && !ready.length && !res.monthEnd.length && !res.held && <p className="flex items-center gap-2"><Truck className="w-4 h-4 text-[#717182]" /> Shipped. {plan.invoices.length ? 'No invoice.' : 'Nothing to bill on this shipment.'}</p>}
          {!prices && <p className="text-[#717182]">{WHY.blind}</p>}
        </div>
      </Modal>
    );
  }

  // ── No prices: no prompt ──
  if (!prices) {
    return (
      <Modal tour="ship-prompt" title={title} onClose={onClose}
        footer={<><button className={btn} onClick={onClose}>Cancel</button><button data-tour="ship-choices" className={btnPrimary} disabled={(single && !sel.length) || photoNeeded} onClick={() => go('later')}><Truck className="w-3.5 h-3.5" /> Ship</button></>}>
        <div className="space-y-3 text-xs">
          {single && box()}
          {shipExtras()}
          <p className="text-[#717182]">{WHY.blind}</p>
        </div>
      </Modal>
    );
  }

  const questions = plan.questions;
  const meOnly = plan.invoices.length > 0 && plan.invoices.every(i => i.monthEnd);
  const anyBill = plan.invoices.some(i => i.total > 0 || i.lines.length);
  return (
    <Modal tour="ship-prompt" wide title={title} sub={single && c0 ? `${dentist(l, c0.dentistId)?.name} · ${practice(l, c0.practiceId)?.name}` : `${caseIds.map(id => l.cases.find(c => c.id === id)?.caseNo).join(', ')} · one shipment, one prompt`} onClose={onClose}
      footer={!noInv ? (
        <div data-tour="ship-choices" className="flex flex-wrap items-center justify-end gap-2 w-full">
          {single && anyBill && !meOnly && <button className={`${btn} mr-auto`} onClick={() => setNoInv(true)}>No invoice…</button>}
          {meOnly || !plan.needsPrompt ? (
            <button className={btnPrimary} disabled={(single && !sel.length) || photoNeeded} onClick={() => go('now')}><Truck className="w-3.5 h-3.5" /> Ship</button>
          ) : (<>
            <button className={btn} disabled={(single && !sel.length) || photoNeeded} onClick={() => go('later')}>Ship, send later</button>
            <button data-tour="send-now" className={btnPrimary} disabled={questions.length > 0 || (single && !sel.length) || photoNeeded} title={questions.length ? WHY.question : ''} onClick={() => go('now')}>Ship and send now{plan.total ? ` · ${gbp(plan.total)}` : ''}</button>
          </>)}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2 w-full">
          <button className={btn} onClick={() => setNoInv(false)}>Back</button>
          <button className={btnDark} disabled={reason.trim().length < 3} onClick={() => go('none')}>Ship with no invoice</button>
        </div>
      )}>
      <div className="space-y-4 text-xs">
        {money && flags.map(({ c, hit }) => <Warn key={c.id} tone="red">{hit!.text}. {WHY.overLimit}</Warn>)}
        {single && box()}

        {/* One invoice per payer */}
        <div data-tour="ship-shipping" className="space-y-3">
          {plan.invoices.map(inv => (
            <div key={inv.payerName + (inv.monthEnd ?? '')} className="rounded-xl border border-[#E0E0E6]">
              <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-[#F0EFF6] bg-[#FCFCFE] rounded-t-xl">
                <span className="text-sm font-semibold text-[#030213]">{inv.payerName}</span>
                <Pill tone={inv.payer.type === 'dentist' ? 'purple' : inv.payer.type === 'group' ? 'blue' : 'gray'}>{inv.payer.type === 'dentist' ? 'Dentist pays' : inv.payer.type === 'group' ? 'Head office pays' : 'Practice pays'}</Pill>
                {inv.monthEnd && <Pill tone="blue">Month-end account</Pill>}
                <span className="ml-auto text-sm font-semibold tabular-nums">{inv.monthEnd ? '' : gbp(inv.total)}</span>
              </div>
              <table className="w-full"><tbody>
                {inv.lines.map(x => (
                  <tr key={x.lineId + (x.stage ?? '')} className="border-b border-[#F7F7FA] last:border-0">
                    <td className="px-3 py-2"><span className="text-[#030213]">{x.desc}</span>{x.stage && <span className="block text-[11px] text-[#7C6BFF]">{x.stage}</span>}<span className="block text-[11px] text-[#A0A0B0]">{x.caseNo} · {x.patient}{x.qty > 1 ? ` · ${x.qty} × ${gbp(x.unit)}` : ''}</span></td>
                    <td className="px-3 py-2 text-[11px] text-[#717182] hidden sm:table-cell max-w-[240px]">{x.why.split(' · ').slice(1).join(' · ') || x.why}</td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{gbp(x.amount)}</td>
                  </tr>
                ))}
                {(inv.extras.length > 0 || inv.late.length > 0) && (
                  <tr><td colSpan={3} className="px-3 pt-2 pb-1"><span data-tour="ship-auto" className="text-[10px] font-semibold uppercase tracking-wide text-[#717182]">Added automatically</span></td></tr>
                )}
                {inv.extras.map((x, k) => <tr key={`e${k}`}><td className="px-3 py-1.5 text-[#030213]">{x.desc}{x.qty > 1 ? ` × ${x.qty}` : ''}<span className="block text-[11px] text-[#A0A0B0]">{x.desc.startsWith('Postage') ? 'Once per address per day' : ''}</span></td><td className="hidden sm:table-cell" /><td className="px-3 py-1.5 text-right tabular-nums">{gbp(x.unit * x.qty)}</td></tr>)}
                {inv.late.map((x, k) => <tr key={`l${k}`} className="bg-[#FFFBEB]"><td className="px-3 py-1.5 text-[#92400E]">{x.desc}</td><td className="px-3 py-1.5 hidden sm:table-cell text-[11px] text-[#92400E]">{k === 0 ? WHY.late : ''}</td><td className="px-3 py-1.5 text-right tabular-nums text-[#92400E]">{gbp(x.unit * x.qty)}</td></tr>)}
              </tbody></table>
              {inv.late.length > 0 && money && <div className="px-3 py-2 border-t border-[#F0EFF6]"><button className="text-[11px] font-medium text-[#4D8EF7] hover:underline" onClick={() => setDropping(true)}>Remove late charges from this invoice…</button></div>}
              {inv.credit > 0 && <div className="px-3 py-2 border-t border-[#F0EFF6]"><Toggle on={useCredit} onChange={setUseCredit} label={`Use ${gbp(inv.credit)} credit`} /></div>}
              {inv.monthEnd && <p className="px-3 py-2 border-t border-[#F0EFF6] text-[#1E3A8A] bg-[#F5F9FF] rounded-b-xl">Added to {new Date(`${inv.monthEnd}-01T12:00:00`).toLocaleDateString('en-GB', { month: 'long' })}’s month-end invoice. No send choices: it goes out on the last working day.</p>}
            </div>
          ))}
          {drop && <Warn tone="blue" action={{ label: 'Put them back', onClick: () => setDrop(null) }}>Late charges removed for this invoice: {drop}</Warn>}
          {!plan.invoices.length && <Warn tone="blue">{plan.held.length ? 'Held on the draft until the case is complete. Nothing is invoiced now.' : WHY.zeroStage}</Warn>}
        </div>

        {/* What stays */}
        {plan.staying.length > 0 && (
          <div data-tour="ship-staying" className="rounded-xl border border-dashed border-[#E0E0E6] px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0] mb-1">Staying on the draft</p>
            {plan.staying.map(s => <p key={s.lineId} className="flex justify-between gap-2 text-[#A0A0B0] py-0.5"><span>{s.caseNo} · {s.desc}</span><span>{s.reason}</span></p>)}
          </div>
        )}
        {plan.staying.some(s => !s.reason.startsWith('Billed when')) && (
          <div data-tour="ship-part"><Field label="Some lines are staying" hint={WHY.partShipped}><Seg value={part} onChange={setPart} options={[{ value: 'now', label: 'Invoice what ships now' }, { value: 'hold', label: 'Hold until complete' }]} /></Field></div>
        )}

        {/* Open questions */}
        {questions.map(q => { const c = l.cases.find(x => x.questions.some(y => y.id === q.id))!; return (
          <div key={q.id} data-tour="question" className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
            <p className="text-[#92400E] font-medium">{q.text}</p><p className="text-[11px] text-[#92400E] mt-0.5">{WHY.question}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">{q.options.map(o => <button key={o} className={btn} onClick={() => answer(c.id, q.id, o)}>{o}</button>)}</div>
          </div>
        ); })}

        {shipExtras()}

        {noInv && (
          <div className="rounded-xl border border-[#E0E0E6] p-3 space-y-2">
            <Field label="Why no invoice?" hint="Shows on the case and in the activity log."><input autoFocus className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Goodwill, warranty, billed elsewhere" /></Field>
            <div className="flex flex-wrap gap-1.5">{['Goodwill', 'Warranty', 'Billed elsewhere', 'Remake, our side'].map(r => <button key={r} className={btn} onClick={() => setReason(r)}>{r}</button>)}</div>
          </div>
        )}
      </div>

      {dropping && (
        <Modal title="Remove late charges from this invoice" sub="They stay due on the account; they just aren’t on this invoice." onClose={() => setDropping(false)}
          footer={<><button className={btn} onClick={() => setDropping(false)}>Cancel</button><button className={btnPrimary} disabled={dropReason.trim().length < 3} onClick={() => { setDrop(dropReason.trim()); setDropping(false); }}>Remove</button></>}>
          <Field label="Reason"><input autoFocus className={input} value={dropReason} onChange={e => setDropReason(e.target.value)} placeholder="e.g. Agreed payment plan" /></Field>
        </Modal>
      )}
    </Modal>
  );

  // What's in the box (single case): tick the lines that are going.
  function box() {
    if (!c0) return null;
    return (
      <div className="rounded-xl border border-[#E0E0E6] px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#717182] mb-1">What’s in the box</p>
        {open.map(x => {
          const st = product(l, x.productId)?.stages;
          return (
            <label key={x.id} className="flex items-center gap-2 py-1">
              <input type="checkbox" checked={sel.includes(x.id)} onChange={e => setSel(e.target.checked ? [...sel, x.id] : sel.filter(y => y !== x.id))} />
              <span className="flex-1 text-[#030213]">{x.jobNo} · {x.desc}{x.teeth ? ` ${x.teeth}` : ''}</span>
              <span className="text-[11px] text-[#717182]">{x.ready ? 'Ready' : st ? `Stage ${x.stagesBilled + 1} of ${st.length}` : x.step}</span>
            </label>
          );
        })}
        {!open.length && <p className="text-[#A0A0B0]">Nothing left to ship on this case.</p>}
      </div>
    );
  }
  function shipExtras() {
    return (
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Tracking number (optional)"><input className={input} value={tracking} onChange={e => setTracking(e.target.value)} placeholder="e.g. RM 1234 5678 GB" /></Field>
        {l.rules.photo !== 'off' && <div className="pt-5"><Toggle on={photo} onChange={setPhoto} label={l.rules.photo === 'required' ? 'Photo of the box taken (required)' : 'Photo of the box taken'} /></div>}
      </div>
    );
  }
}
