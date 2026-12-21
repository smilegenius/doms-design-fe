import { heldForMoney, isAutoAdded, payerAccountNo } from './compat';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Truck, Zap } from 'lucide-react';
import { accept, addCharge, answer, billNow, cancel, changeProduct, confirmAccept, doneNext, markBack, markUrgent, notApproved, release, remake, removeLine, sendToSupplier, setDiscount, setKind, typePrice, useLab, useViewer } from '../store';
import { canSee, dentist, fmtD, gbp, invTotal, lineLabel, overLimit, payerFor, payerName, practice, product, remakeUnit, stagesOf, visibleLine } from '../engine';
import type { Fault, Line } from '../model';
import { INV_STATUS, LINE_STATUS, PRICE_SOURCE, WHY } from '../words';
import { getWalk, useWalk } from '../walk';
import { simByKey } from '../scenarios';
import { btn, btnDanger, btnPrimary, Confirm, Field, input, inputSm, Modal, More, PageTitle, Panel, Pill, Price, Seg, Tabs, td, th, url, Warn, Why } from '../kit';
import ShipPrompt from './ShipPrompt';
import { caseState, draftOf, STATE } from './Cases';

// ── A case: Production · Billing · Timeline ──────────────────────────────────
// Product is changed in Production only (it changes the route). Prices are
// changed in Billing only. Ship is on every tab.

const ENDED = ['Shipped', 'Delivered', 'Cancelled', 'Not Approved'];
const noPounds = (t: string) => t.replace(/[−-]?£[\d,]+(\.\d+)?/g, '…');
type Tab = 'production' | 'billing' | 'timeline';
const BILLING_TARGETS = ['case-billing', 'line-why', 'bill-now'];
const PRODUCTION_TARGETS = ['case-lines'];

export default function CasePage({ id }: { id: string }) {
  const l = useLab();
  const v = useViewer();
  const walk = useWalk();
  const navigate = useNavigate();
  const { search } = useLocation();
  const c = l.cases.find(x => x.id === id || x.caseNo === id);
  const prices = canSee(v, 'prices');
  const billing = canSee(v, 'billing') && l.setup.invoicing.on;
  const money = canSee(v, 'customerMoney');
  const editor = canSee(v, 'editDraft');
  const bench = canSee(v, 'pickUp');
  const boss = canSee(v, 'accept');
  const shipper = canSee(v, 'ship', l);
  const [tab, setTab] = useState<Tab>(() => { const t = new URLSearchParams(search).get('tab'); return t === 'production' || t === 'timeline' ? t : t === 'billing' || (canSee(v, 'billing') && l.setup.invoicing.on) ? 'billing' : 'production'; });
  const [ship, setShip] = useState<string[] | null>(null);
  const [remaking, setRemaking] = useState<Line | null>(null);
  const [pricing, setPricing] = useState<Line | null>(null);
  const [billing1, setBilling1] = useState<string[] | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [discounting, setDiscounting] = useState(false);
  const [charging, setCharging] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // A walkthrough pointing at the billing or production area opens that tab.
  useEffect(() => {
    const w = getWalk(); if (!w) return;
    const st = simByKey(w.sim)?.variants.find(x => x.key === w.variant)?.steps[w.step];
    if (st && BILLING_TARGETS.includes(st.target) && billing) setTab('billing');
    if (st && PRODUCTION_TARGETS.includes(st.target)) setTab('production');
  }, [walk, billing]);

  if (!c) return <Warn action={{ label: 'Back to cases', onClick: () => navigate(url.cases) }}>No case {id} in this lab.</Warn>;
  const pr = practice(l, c.practiceId)!; const dn = dentist(l, c.dentistId);
  const payer = payerFor(l, c.practiceId, c.dentistId);
  const lines = c.lines.filter(x => visibleLine(l, v, x));
  const s = caseState(c);
  const ready = c.lines.filter(x => x.ready && !ENDED.includes(x.status) && !x.noInvoice);
  const canShip = shipper && c.accepted && c.lines.some(x => !ENDED.includes(x.status) && product(l, x.productId)?.extra !== 'urgent' && product(l, x.productId)?.billing !== 'billnow');
  const hit = overLimit(l, c.practiceId, c.dentistId);
  const qs = c.questions.filter(q => !q.answer);
  const invs = l.invoices.filter(i => i.lines.some(x => x.caseId === c.id) && i.number);
  const unbilledBillNow = c.lines.filter(x => product(l, x.productId)?.billing === 'billnow' && !x.billed.length && !ENDED.includes(x.status));

  return (
    <div className="space-y-4">
      <button className="inline-flex items-center gap-1 text-xs font-medium text-[#4D8EF7] hover:underline" onClick={() => navigate(v.role === 'assigned' ? url.myWork : billing ? url.invoices('drafts') : url.cases)}><ArrowLeft className="w-3.5 h-3.5" /> {v.role === 'assigned' ? 'My work' : billing ? 'Draft invoices' : 'All cases'}</button>
      <PageTitle title={`${c.caseNo} · ${c.patient}`}
        sub={<>{dn?.name} at {pr.name} · {c.input === 'impression' ? 'Impressions, booked in' : `${c.scanner ?? 'Scan'}`} {fmtD(c.receivedAt)} · Due {c.due ? fmtD(c.due) : 'not set'}{c.requested && c.due !== c.requested ? <span title={WHY.dueMoved}> (asked {fmtD(c.requested)})</span> : ''}</>}
        right={<>
          <Pill tone={STATE[s].tone}>{STATE[s].label}</Pill>{c.urgent && <Pill tone="red">Urgent</Pill>}
          {!c.accepted && boss && !c.flags.waitingConfirm && s === 'accept' && <><button className={btnPrimary} onClick={() => accept(c.id)}><Check className="w-3.5 h-3.5" /> Accept</button><button className={btn} onClick={() => notApproved(c.id)}>Not approved</button></>}
          {canShip && <button data-tour="ship-button" className={btnPrimary} onClick={() => setShip(ready.length ? ready.map(x => x.id) : [])}><Truck className="w-3.5 h-3.5" /> Ship{ready.length && ready.length < c.lines.filter(x => !ENDED.includes(x.status)).length ? ` ${ready.length} ready` : ''}</button>}
        </>} />

      {/* Flags: Admin and Accounts see the money; production just sees the case. */}
      <div data-tour="case-flag" className="space-y-2 empty:hidden">
        {money && hit && <Warn tone="red" action={{ label: 'Open the account', onClick: () => navigate(url.customer(c.practiceId)) }}>{hit.text}. {WHY.overLimit}</Warn>}
        {c.flags.waitingConfirm && !c.accepted && (money
          ? <Warn tone="red" action={{ label: 'Confirm and accept', onClick: () => confirmAccept(c.id) }}>{pr.onStop ? `${pr.name} is on stop (${pr.onStop}).` : 'Over the limit with Confirm before accepting on.'} Accepting this case needs a yes from accounts.</Warn>
          : <Warn tone="blue">Waiting for accounts to confirm before it can be accepted.</Warn>)}
        {heldForMoney(c) && c.lines.some(x => x.status === 'On Hold (Lab)') && (money
          ? <Warn tone="red" tour="hold-release" action={{ label: 'Release the case', onClick: () => { release(c.id); setMsg('Released: the case is back in production. The account is still over its limit, so new cases keep being held.'); } }}>Held automatically: {pr.name} is over its overdue limit and set to hold new cases. The practice hasn’t been told. Release it to start production.</Warn>
          : <Warn tone="blue">On hold in the lab until accounts release it.</Warn>)}
        {c.flags.duplicateOf && <Warn action={{ label: 'Open the other case', onClick: () => navigate(url.case(c.flags.duplicateOf!)) }}>Looks like a duplicate: same patient and product within 7 days.</Warn>}
        {c.flags.newPractice && v.role === 'admin' && pr.status === 'new' && <Warn action={{ label: 'Confirm the practice', onClick: () => navigate(url.customer(pr.id)) }}>{pr.name} is new. It is on the main price list until you confirm its details.</Warn>}
        {money && c.flags.noEmail && !pr.emails.some(e => e.invoices) && <Warn action={{ label: 'Add an email', onClick: () => navigate(url.customer(pr.id, 'settings')) }}>{WHY.noEmail}</Warn>}
      </div>

      {qs.length > 0 && v.role !== 'assigned' && (
        <div data-tour="question" className="space-y-2">
          {qs.map(q => (
            <div key={q.id} className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs">
              <p className="text-[#92400E] font-medium">{q.text}</p><p className="text-[11px] text-[#92400E] mt-0.5">Production carries on. Only Send now waits for the answer.</p>
              <div className="flex flex-wrap gap-1.5 mt-2">{q.options.map(o => <button key={o} className={btn} onClick={() => answer(c.id, q.id, o)}>{o}</button>)}</div>
            </div>
          ))}
        </div>
      )}
      {msg && <Warn tone="blue" action={{ label: 'OK', onClick: () => setMsg(null) }}>{msg}</Warn>}

      <Tabs value={tab} onChange={setTab} options={[{ value: 'production', label: 'Production', count: lines.length }, ...(billing ? [{ value: 'billing' as const, label: 'Billing' }] : []), { value: 'timeline', label: 'Timeline', count: c.timeline.length }]} />

      {tab === 'production' && (
        <Panel tour="case-lines" title="Lines" sub="Each line follows its product’s route. Done → next moves it on." right={boss && !ENDED.includes(c.lines[0]?.status ?? '') ? <More label="More"><div className="flex flex-wrap gap-2">{!c.urgent && <button className={btn} onClick={() => markUrgent(c.id)}><Zap className="w-3.5 h-3.5" /> Mark urgent</button>}<button className={btnDanger} onClick={() => setCancelling(true)}>Cancel case</button></div></More> : undefined}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px]">
              <thead><tr><th className={th}>Job</th><th className={th}>What</th><th className={th}>Step</th><th className={th}>Status</th><th className={`${th} text-right`}>Do</th></tr></thead>
              <tbody>
                {lines.map(x => {
                  const p = product(l, x.productId); const route = p?.route ?? []; const st = route[x.stepIdx]; const lab = lineLabel(l, c, x);
                  const stages = stagesOf(l, x);
                  const live = c.accepted && !ENDED.includes(x.status) && !x.ready && !p?.extra;
                  const atSupplier = !!x.supplier && !x.supplier.back;
                  return (
                    <tr key={x.id} data-tour={`line-${x.jobNo}`}>
                      <td className={`${td} whitespace-nowrap`}>{x.jobNo}{x.remakeOf && <span className="block text-[10px] text-[#7C6BFF]">Remake{x.fault ? `, ${x.fault === 'lab' ? 'our' : x.fault} fault` : ''}</span>}</td>
                      <td className={td}>{x.desc}{x.teeth ? ` ${x.teeth}` : ''}<span className="block text-[11px] text-[#A0A0B0]">{x.kind}{x.qty > 1 ? ` · × ${x.qty}` : ''}{stages ? ` · ${stages.length} stages` : ''}</span>
                        {boss && !ENDED.includes(x.status) && !p?.extra && x.productId && (
                          <select aria-label="Change product" className={`${inputSm} mt-1 max-w-[180px]`} value={x.productId} onChange={e => changeProduct(x.id, e.target.value)} title={x.typed ? 'Changing the product clears the typed price' : 'Changes the route and re-prices the line'}>
                            {l.products.filter(y => !y.extra && !y.archived && (y.discipline === p?.discipline || y.id === x.productId)).map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
                          </select>
                        )}</td>
                      <td className={`${td} text-[11px]`}>{x.ready ? (ENDED.includes(x.status) ? 'Done' : 'Ready to ship') : st ? `${st.name}` : x.step}{route.length > 1 && !x.ready && st ? <span className="block text-[#A0A0B0]">Step {x.stepIdx + 1} of {route.length}{st.who ? ` · ${l.people.find(pp => pp.id === st.who)?.name.split(' ')[0]}` : ''}</span> : null}
                        {atSupplier && <span className="block text-[#7C6BFF]">{l.suppliers.find(y => y.id === x.supplier!.id)?.name}, back by {fmtD(x.supplier!.backBy)}</span>}</td>
                      <td className={td}><span className="flex flex-wrap gap-1"><Pill title={LINE_STATUS[x.status]}>{x.status}</Pill>{lab && <Pill tone={lab === 'At risk' ? 'red' : 'purple'} title={lab === 'At risk' && atSupplier ? WHY.supplierLate : undefined}>{lab}</Pill>}{x.noInvoice && <Pill>{x.noInvoice}</Pill>}</span></td>
                      <td className={`${td} text-right`}><span className="inline-flex flex-wrap justify-end gap-1.5">
                        {bench && live && !atSupplier && st?.supplier && <button className={btn} onClick={() => sendToSupplier(x.id, st.supplier!)}>Send to {l.suppliers.find(y => y.id === st.supplier)?.name ?? 'supplier'}</button>}
                        {bench && live && atSupplier && <button className={btn} onClick={() => markBack(x.id)}>Back from supplier</button>}
                        {bench && live && !atSupplier && !st?.supplier && <button className={btn} onClick={() => doneNext(x.id)}>{x.status === 'On Hold (Practice)' ? 'Back from practice → next' : 'Done → next'}</button>}
                        {boss && ['Shipped', 'Delivered'].includes(x.status) && !p?.extra && <button className={btn} onClick={() => setRemaking(x)}>Remake…</button>}
                      </span></td>
                    </tr>
                  );
                })}
                {!lines.length && <tr><td className={td} colSpan={5}>No lines you can see on this case.</td></tr>}
              </tbody>
            </table>
          </div>
          {!c.accepted && <p className="px-4 py-2 text-[11px] text-[#717182] border-t border-[#F0EFF6]">Accept the case to start its lines.</p>}
        </Panel>
      )}

      {tab === 'billing' && billing && (
        <div className="space-y-4">
          <Panel tour="case-billing" title={<span>Draft invoice · <span className="font-normal text-[#717182]">{payerName(l, payer)} pays{payerAccountNo(l, payer) ? ` · account ${payerAccountNo(l, payer)}` : ''}</span> <Why why={{ text: payer.type === 'dentist' ? `${dn?.name} pays their own bills at ${pr.name}. ${WHY.selfPaying}` : payer.type === 'group' ? 'The group’s head office pays for every practice in the group.' : `${pr.name} pays for ${dn?.name}’s work.` }} /></span>}
            sub={pr.cadence === 'month-end' ? 'Month-end account: lines join one invoice on the last working day.' : 'Nothing is sent until the case ships and someone chooses Send now.'}
            right={<span className="text-sm font-semibold tabular-nums">{gbp(draftOf(c))}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px]">
                <thead><tr><th className={th}>Line</th><th className={th}>Price from</th><th className={th}>Billed</th><th className={`${th} text-right`}>Price</th></tr></thead>
                <tbody>
                  {c.lines.filter(x => !['Cancelled', 'Not Approved'].includes(x.status)).map((x, k) => {
                    const p = product(l, x.productId); const stages = stagesOf(l, x);
                    return (
                      <tr key={x.id}>
                        <td className={td}>{x.jobNo} · {x.desc}{x.teeth ? ` ${x.teeth}` : ''}
                          {isAutoAdded(x) && <span data-tour="auto-addon" className="ml-1.5 inline-flex items-center gap-1"><Pill tone="purple">Added automatically</Pill>{editor && !x.billed.length && <button className="text-[11px] text-[#C62828] hover:underline" onClick={() => removeLine(x.id)}>Remove</button>}</span>}
                          <span className="block text-[11px] text-[#A0A0B0]">{x.qty > 1 ? `${x.qty} × ${gbp(x.unit)} · ` : ''}{p?.billing === 'billnow' ? 'Billed with Bill now' : stages ? `Billed by stage: ${stages.map(y => `${y.name} ${y.pct}%`).join(', ')}` : p?.extra === 'urgent' ? WHY.urgent : 'Billed when it ships'}</span>
                          {editor && p?.nhs != null && !x.billed.length && <span className="mt-1 inline-block"><Seg value={x.kind} onChange={kk => setKind(x.id, kk)} options={[{ value: 'Private', label: 'Private' }, { value: 'NHS', label: 'NHS' }]} /></span>}
                        </td>
                        <td className={td}><span className="inline-flex flex-wrap items-center gap-1.5"><Pill tone={x.why.source === 'typed' ? 'amber' : x.why.source === 'unmapped' ? 'red' : x.why.source === 'remake' ? 'purple' : 'blue'}>{x.why.source === 'remake' ? x.why.label : PRICE_SOURCE[x.why.source]}</Pill><Why why={x.why} tour={k === 0 ? 'line-why' : undefined} /></span>
                          {x.typed && <span className="block text-[11px] text-[#92400E] mt-0.5">Typed by {x.typed.by}: {x.typed.reason}</span>}</td>
                        <td className={`${td} text-[11px]`}>{x.billed.length ? x.billed.map((b, j) => { const inv = l.invoices.find(i => i.id === b.inv); return <span key={j} className="block">{inv ? <button className="text-[#4D8EF7] hover:underline" onClick={() => navigate(url.invoice(inv.id))}>{inv.number ?? INV_STATUS[inv.status]}</button> : b.inv}{stages && b.stage != null ? ` · stage ${b.stage + 1}` : ''} · {gbp(b.amount)}</span>; }) : x.noInvoice ? x.noInvoice : <span className="text-[#A0A0B0]">Not yet</span>}</td>
                        <td className={`${td} text-right whitespace-nowrap`}><Price n={x.unit * x.qty} />{editor && !x.billed.length && <button className="block ml-auto text-[11px] text-[#4D8EF7] hover:underline" onClick={() => setPricing(x)}>Type a price</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {c.discount && <p className="px-4 py-2 text-xs border-t border-[#F0EFF6]">Discount {c.discount.mode === 'percent' ? `${c.discount.value}%` : gbp(c.discount.value)} · {c.discount.reason} {editor && <button className="ml-2 text-[11px] text-[#C62828] hover:underline" onClick={() => setDiscount(c.id, null)}>Remove</button>}</p>}
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-[#F0EFF6]">
              {money && unbilledBillNow.length > 0 && <button data-tour="bill-now" className={btnPrimary} onClick={() => setBilling1(unbilledBillNow.map(x => x.id))}>Bill now: {unbilledBillNow.map(x => x.desc).join(', ')}</button>}
              {editor && <button className={btn} onClick={() => setDiscounting(true)}>Discount…</button>}
              {editor && <button className={btn} onClick={() => setCharging(true)}>Add a charge…</button>}
              <span className="text-[11px] text-[#A0A0B0] ml-auto">Product: change it in Production.</span>
            </div>
          </Panel>

          {invs.length > 0 && (
            <Panel title="Invoices for this case">
              <ul className="divide-y divide-[#F0EFF6]">{invs.map(i => <li key={i.id}><button className="w-full flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs text-left hover:bg-[#F8F9FC]" onClick={() => navigate(url.invoice(i.id))}><span className="font-semibold text-[#4D8EF7]">{i.number}</span><span className="text-[#717182]">{payerName(l, i.payer)} · {i.issuedAt ? fmtD(i.issuedAt) : ''}</span><Pill tone={i.status === 'paid' ? 'green' : i.status === 'void' ? 'gray' : 'blue'}>{INV_STATUS[i.status]}</Pill><span className="ml-auto tabular-nums font-semibold">{gbp(invTotal(l, i))}</span></button></li>)}</ul>
            </Panel>
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <Panel title="Timeline">
          <ol className="divide-y divide-[#F0EFF6]">
            {[...c.timeline].reverse().map((t, k) => <li key={k} className="flex gap-3 px-4 py-2.5 text-xs"><span className="w-14 flex-shrink-0 text-[#A0A0B0]">{fmtD(t.at)}</span><span className="flex-1 text-[#030213]">{prices ? t.text : noPounds(t.text)}{t.by && <span className="text-[#A0A0B0]"> · {t.by}</span>}</span></li>)}
          </ol>
        </Panel>
      )}

      {ship && <ShipPrompt caseIds={[c.id]} lines={ship.length ? ship : undefined} onClose={() => setShip(null)} />}
      {remaking && <RemakeModal line={remaking} onClose={() => setRemaking(null)} prices={prices} />}
      {pricing && <TypePrice line={pricing} onClose={() => setPricing(null)} />}
      {billing1 && <Confirm title="Bill now" action="Bill now and send" onClose={() => setBilling1(null)} note={WHY.stages.startsWith('Each') ? 'Invoices just these lines today. The rest stays on the draft and bills when it ships.' : ''}
        items={billing1.map(lid => { const x = c.lines.find(y => y.id === lid)!; return { key: lid, label: `${x.jobNo} · ${x.desc}`, amount: x.unit * x.qty }; })} total={billing1.reduce((n, lid) => { const x = c.lines.find(y => y.id === lid)!; return n + x.unit * x.qty; }, 0)}
        onConfirm={() => { const r = billNow(c.id, billing1); setMsg(r.sent.length ? `Sent ${r.sent.join(', ')} to ${payerName(l, payer)}.` : r.blocked ?? 'Waits in Ready to send.'); }} />}
      {cancelling && <CancelModal caseId={c.id} worked={c.lines.some(x => x.stepIdx > 0 || x.status === 'In Production')} onClose={() => setCancelling(false)} />}
      {discounting && <DiscountModal caseId={c.id} onClose={() => setDiscounting(false)} />}
      {charging && <ChargeModal caseId={c.id} onClose={() => setCharging(false)} />}
    </div>
  );
}

function RemakeModal({ line, onClose, prices }: { line: Line; onClose: () => void; prices: boolean }) {
  const l = useLab();
  const [fault, setFault] = useState<Fault>('shared');
  const route = product(l, line.productId)?.route ?? [];
  const [start, setStart] = useState(0);
  const unit = remakeUnit(l, line.unit, fault);
  return (
    <Modal title={`Remake ${line.jobNo}`} sub={WHY.remake} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={() => { remake(line.id, fault, start); onClose(); }}>Create the remake</button></>}>
      <div className="space-y-3 text-xs">
        <Field label="Whose fault?"><Seg value={fault} onChange={setFault} options={[{ value: 'lab', label: `Ours (${l.rules.remake.lab}%)` }, { value: 'shared', label: `Shared (${l.rules.remake.shared}%)` }, { value: 'practice', label: `Practice (${l.rules.remake.practice}%)` }]} /></Field>
        <Field label="Start at"><select className={input} value={start} onChange={e => setStart(Number(e.target.value))}>{route.map((s, k) => <option key={k} value={k}>{k + 1}. {s.name}</option>)}</select></Field>
        {prices && <p className="text-[#030213]">Remake price: <b className="tabular-nums">{gbp(unit)}</b> ({gbp(line.unit)} × {l.rules.remake[fault]}%).{fault === 'lab' ? ' Ships as No invoice (Remake, our side).' : ''}</p>}
      </div>
    </Modal>
  );
}

function TypePrice({ line, onClose }: { line: Line; onClose: () => void }) {
  const [p, setP] = useState(String(line.unit));
  const [reason, setReason] = useState('');
  const n = Number(p);
  return (
    <Modal title={`Type a price for ${line.desc}`} sub={WHY.typed} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!(n >= 0) || reason.trim().length < 3} onClick={() => { typePrice(line.id, Math.round(n * 100) / 100, reason.trim()); onClose(); }}>Save price</button></>}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Price each (£)"><input autoFocus className={input} type="number" step="0.01" value={p} onChange={e => setP(e.target.value)} /></Field>
        <Field label="Reason" hint="Shows on the line, never printed."><input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Quoted on the phone" /></Field>
      </div>
    </Modal>
  );
}

function CancelModal({ caseId, worked, onClose }: { caseId: string; worked: boolean; onClose: () => void }) {
  const [charge, setCharge] = useState(false);
  const [p, setP] = useState('');
  const [reason, setReason] = useState('');
  return (
    <Modal title="Cancel this case" sub={worked ? 'Work has started. Choose no charge, or charge for the work done.' : 'Nothing has been made yet: the lines close and the draft is removed.'} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Keep the case</button><button className={btnDanger} disabled={charge && (!(Number(p) > 0) || reason.trim().length < 3)} onClick={() => { cancel(caseId, charge ? { price: Number(p), reason: reason.trim() } : undefined); onClose(); }}>Cancel the case</button></>}>
      {worked && <div className="space-y-3"><Seg value={charge ? 'charge' : 'none'} onChange={x => setCharge(x === 'charge')} options={[{ value: 'none', label: 'No charge' }, { value: 'charge', label: 'Charge for work done' }]} />
        {charge && <div className="grid sm:grid-cols-2 gap-3"><Field label="Charge (£)"><input className={input} type="number" value={p} onChange={e => setP(e.target.value)} /></Field><Field label="Reason"><input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Design and model done" /></Field></div>}</div>}
    </Modal>
  );
}

function DiscountModal({ caseId, onClose }: { caseId: string; onClose: () => void }) {
  const [mode, setMode] = useState<'percent' | 'amount'>('percent');
  const [val, setVal] = useState('');
  const [reason, setReason] = useState('');
  return (
    <Modal title="Discount on this case" sub={`${WHY.notDiscountable} Goodwill (such as charging for 1 of 2 crowns) is a discount with a reason.`} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!(Number(val) > 0) || reason.trim().length < 3} onClick={() => { setDiscount(caseId, { mode, value: Number(val), reason: reason.trim() }); onClose(); }}>Add discount</button></>}>
      <div className="space-y-3"><Seg value={mode} onChange={setMode} options={[{ value: 'percent', label: '% off' }, { value: 'amount', label: '£ off' }]} />
        <div className="grid sm:grid-cols-2 gap-3"><Field label={mode === 'percent' ? 'Percent' : 'Amount (£)'}><input autoFocus className={input} type="number" value={val} onChange={e => setVal(e.target.value)} /></Field><Field label="Reason"><input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Goodwill" /></Field></div></div>
    </Modal>
  );
}

function ChargeModal({ caseId, onClose }: { caseId: string; onClose: () => void }) {
  const l = useLab();
  const extras = l.products.filter(p => p.extra && p.extra !== 'postage' && !p.archived);
  const [pick, setPick] = useState(extras[0]?.id ?? 'custom');
  const [desc, setDesc] = useState('');
  const [p, setP] = useState('');
  return (
    <Modal title="Add a charge" sub="Postage is added at ship by itself, once per address per day." onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={pick === 'custom' && (desc.trim().length < 2 || !(Number(p) > 0))} onClick={() => { addCharge(caseId, pick === 'custom' ? { desc: desc.trim(), price: Number(p), vat: l.business.vatRegistered ? 'standard' : 'outside' } : pick); onClose(); }}>Add</button></>}>
      <div className="space-y-3">
        <select className={input} value={pick} onChange={e => setPick(e.target.value)}>{extras.map(x => <option key={x.id} value={x.id}>{x.name} · {gbp(x.price)}</option>)}<option value="custom">Something else…</option></select>
        {pick === 'custom' && <div className="grid sm:grid-cols-2 gap-3"><Field label="What"><input className={input} value={desc} onChange={e => setDesc(e.target.value)} /></Field><Field label="Price (£)"><input className={input} type="number" value={p} onChange={e => setP(e.target.value)} /></Field></div>}
      </div>
    </Modal>
  );
}
