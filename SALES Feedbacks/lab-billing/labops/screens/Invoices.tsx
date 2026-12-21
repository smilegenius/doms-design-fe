import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileMinus, Plus, RotateCcw, Search, Send, Truck } from 'lucide-react';
import ShipPrompt from './ShipPrompt';
import { isZeroNotPosted, payerAccountNo } from './compat';
import { useToast } from '../../../../src/app/context/ToastContext';
import type { CreditNote, Invoice, LabState, VatCode } from '../model';
import { canSee, dentist, fmtD, invTotal, isOverdue, monthName, owedOn, payerName, practice, r2, vatRate } from '../engine';
import { creditNote, getLab, sendInvoice, sendReady, setDisputed, useLab, useViewer, voidReissue } from '../store';
import { INV_STATUS } from '../words';
import { btn, btnDanger, btnPrimary, Confirm, Empty, Field, gbp, input, inputSm, Modal, PageTitle, Panel, Pill, Seg, Tabs, td, th, Toggle, url, Warn, type Tone } from '../kit';
import { CreditNoteDoc, InvoiceDoc } from './Doc';
import { LateLedger } from './LateFees';

// ── V1 · Invoices: Draft · Ready to send · Sent · Paid · Credit notes ───────

type Tab = 'draft' | 'ready' | 'sent' | 'paid' | 'credit';
const TAB_OF = (i: Invoice): Tab | null => (i.status === 'month-end' || i.status === 'draft' ? 'draft' : i.status === 'ready' ? 'ready' : i.status === 'sent' || i.status === 'part-paid' ? 'sent' : ['paid', 'credited', 'void'].includes(i.status) ? 'paid' : null);
const STATUS_TONE: Record<string, Tone> = { sent: 'blue', 'part-paid': 'amber', paid: 'green', credited: 'purple', void: 'gray', ready: 'amber', 'month-end': 'gray', draft: 'gray' };

/** What a case still has to bill (its draft). */
function caseDrafts(l: LabState) {
  return l.cases.flatMap(c => {
    const lines = c.lines.filter(x => !['Cancelled', 'Not Approved'].includes(x.status) && !x.noInvoice);
    const amount = r2(lines.reduce((n, x) => n + Math.max(0, x.unit * x.qty - x.billed.reduce((m, b) => m + b.amount, 0)), 0));
    const open = lines.some(x => !x.billed.length || (x.stagesBilled > 0 && x.status !== 'Shipped'));
    return amount > 0 && open && !c.history ? [{ c, amount, lines: lines.length }] : [];
  });
}

export default function Invoices({ id }: { id?: string }) {
  const l = useLab(); const v = useViewer();
  if (!canSee(v, 'billing')) return <NoAccess />;
  if (id) return <InvoicePage key={id} id={id} />;
  return <InvoiceList l={l} />;
}

function NoAccess() {
  const navigate = useNavigate();
  return <Panel><div className="p-6 text-sm text-[#5A5568] space-y-3"><p>Invoices are for Admin, Accounts, and Full view with Sees prices.</p><button className={btn} onClick={() => navigate(url.home)}>Go to Home</button></div></Panel>;
}

function InvoiceList({ l }: { l: LabState }) {
  const v = useViewer(); const { toast } = useToast();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const raw = sp.get('tab'); const tab = (raw === 'drafts' ? 'draft' : raw as Tab) || 'draft';
  const [shipIds, setShipIds] = useState<string[] | null>(null);
  const [dsel, setDsel] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<Invoice[] | null>(null);
  const drafts = useMemo(() => caseDrafts(l), [l]);
  const by = (t: Tab) => l.invoices.filter(i => TAB_OF(i) === t);
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  const list = by(tab).filter(i => match(`${i.number ?? ''} ${payerName(l, i.payer)} ${practice(l, i.practiceId)?.name ?? ''}`))
    .sort((a, b) => (b.issuedAt ?? '').localeCompare(a.issuedAt ?? '') || (b.number ?? '').localeCompare(a.number ?? ''));
  const queued = l.invoices.filter(i => i.xero === 'not-connected').length;
  const canSend = canSee(v, 'send');
  const ready = by('ready');
  const setTab = (t: Tab) => { setSel([]); setDsel([]); setSp(t === 'draft' ? {} : { tab: t }); };
  return (
    <div className="space-y-4 min-w-0">
      <PageTitle title="Invoices" sub="Every invoice the lab has made. Sent invoices are never edited: correct them with a credit note or void and reissue."
        right={<>{queued > 0 && <Pill tone="amber">{queued} not yet in Xero</Pill>}{canSee(v, 'editDraft') && <button data-tour="new-invoice" className={btnPrimary} onClick={() => navigate(url.newInvoice())}><Plus className="w-3.5 h-3.5" /> New invoice</button>}</>} />
      <Tabs tour="invoices-tabs" value={tab} onChange={setTab} options={[
        { value: 'draft', label: 'Drafts', count: drafts.length + by('draft').length }, { value: 'ready', label: 'Ready to send', count: ready.length },
        { value: 'sent', label: 'Sent', count: by('sent').length }, { value: 'paid', label: 'Paid', count: by('paid').length }, { value: 'credit', label: 'Credit notes', count: l.creditNotes.length },
      ]} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-sm"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#A0A0B0]" /><input className={`${input} pl-8`} placeholder="Search number or customer" value={q} onChange={e => setQ(e.target.value)} /></div>
        {tab === 'ready' && canSend && ready.length > 0 && <>
          <button className={btn} disabled={!sel.length} onClick={() => setConfirm(ready.filter(i => sel.includes(i.id)))}><Send className="w-3.5 h-3.5" /> Send selected ({sel.length})</button>
          <button className={btnPrimary} onClick={() => setConfirm(ready)}><Send className="w-3.5 h-3.5" /> Send all ({ready.length})</button>
        </>}
      </div>

      {tab === 'draft' && (
        <Panel tour="drafts-list" title="Drafts" sub="A case's draft is priced as you work. Nothing is sent until it ships: tick cases and Ship opens the ship prompt. Month-end accounts collect lines on one invoice sent at month end. Drafts you started with New invoice are here too."
          right={canSee(v, 'shipPrompt') && <button data-tour="ship-selected" className={btnPrimary} disabled={!dsel.length} onClick={() => setShipIds(dsel)}><Truck className="w-3.5 h-3.5" /> Ship {dsel.length ? `${dsel.length} ` : ''}selected</button>}>
          <div className="overflow-x-auto"><table className="w-full min-w-[560px]">
            <thead><tr>{canSee(v, 'shipPrompt') && <th className={th} />}<th className={th}>Case</th><th className={th}>Customer</th><th className={th}>Dentist</th><th className={`${th} text-right`}>Draft so far</th></tr></thead>
            <tbody>
              {by('draft').map(i => <tr key={i.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.invoice(i.id))}>{canSee(v, 'shipPrompt') && <td className={td} />}<td className={td}><Pill>Month end · {monthName(i.monthEnd ?? l.today.slice(0, 7))}</Pill></td><td className={td}>{payerName(l, i.payer)}</td><td className={`${td} text-[#717182]`}>{i.lines.length} lines</td><td className={`${td} text-right tabular-nums`}>{gbp(invTotal(l, i))}</td></tr>)}
              {drafts.filter(d => match(`${d.c.caseNo} ${practice(l, d.c.practiceId)?.name}`)).map(d => (
                <tr key={d.c.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(`${url.case(d.c.id)}?tab=billing`)}>
                  {canSee(v, 'shipPrompt') && <td className={td} onClick={e => e.stopPropagation()}>{d.c.accepted && d.c.lines.some(x => !['Shipped', 'Delivered', 'Cancelled', 'Not Approved'].includes(x.status)) && <input type="checkbox" aria-label={`Select ${d.c.caseNo}`} checked={dsel.includes(d.c.id)} onChange={e => setDsel(s2 => e.target.checked ? [...s2, d.c.id] : s2.filter(x => x !== d.c.id))} />}</td>}
                  <td className={`${td} font-medium`}>{d.c.caseNo} <span className="text-[#717182] font-normal">{d.c.patient}</span></td><td className={td}>{practice(l, d.c.practiceId)?.name}</td><td className={`${td} text-[#5A5568]`}>{dentist(l, d.c.dentistId)?.name}</td><td className={`${td} text-right tabular-nums`}>{gbp(d.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
          {!drafts.length && !by('draft').length && <Empty>No drafts.</Empty>}
        </Panel>
      )}

      {tab === 'credit' && (
        <Panel>
          <div className="overflow-x-auto"><table className="w-full min-w-[560px]">
            <thead><tr><th className={th}>Number</th><th className={th}>Date</th><th className={th}>Customer</th><th className={th}>Against</th><th className={th}>Reason</th><th className={`${th} text-right`}>Amount</th></tr></thead>
            <tbody>{[...l.creditNotes].reverse().filter(c => match(`${c.number} ${payerName(l, c.payer)}`)).map(c => (
              <tr key={c.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => c.invoiceId && navigate(url.invoice(c.invoiceId))}>
                <td className={`${td} font-medium`}>{c.number}</td><td className={td}>{fmtD(c.at)}</td><td className={td}>{payerName(l, c.payer)}</td><td className={td}>{c.invoiceId ? l.invoices.find(i => i.id === c.invoiceId)?.number : 'Account'}</td><td className={`${td} text-[#5A5568]`}>{c.reason}</td><td className={`${td} text-right tabular-nums`}>{gbp(c.total)}</td>
              </tr>))}</tbody>
          </table></div>
          {!l.creditNotes.length && <Empty>No credit notes yet.</Empty>}
        </Panel>
      )}

      {['ready', 'sent', 'paid'].includes(tab) && (
        <Panel>
          <div className="overflow-x-auto"><table className="w-full min-w-[680px]">
            <thead><tr>
              {tab === 'ready' && canSend && <th className={th}><input type="checkbox" aria-label="Select all" checked={!!list.length && sel.length === list.length} onChange={e => setSel(e.target.checked ? list.map(i => i.id) : [])} /></th>}
              <th className={th}>Number</th><th className={th}>Who pays</th><th className={th}>Dentist</th><th className={th}>Issued · due</th><th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Left to pay</th><th className={th}>Status</th>
            </tr></thead>
            <tbody>{list.map(i => {
              const late = isOverdue(l, i);
              return (
                <tr key={i.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.invoice(i.id))}>
                  {tab === 'ready' && canSend && <td className={td} onClick={e => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${payerName(l, i.payer)}`} checked={sel.includes(i.id)} onChange={e => setSel(s => e.target.checked ? [...s, i.id] : s.filter(x => x !== i.id))} /></td>}
                  <td className={`${td} font-medium whitespace-nowrap`}>{i.number ?? <span className="text-[#A0A0B0]">Next number</span>}{i.late && <span className="ml-1"><Pill tone="amber">Late charges</Pill></span>}</td>
                  <td className={td}>{payerName(l, i.payer)}</td>
                  <td className={`${td} text-[#5A5568]`}>{i.dentistId ? dentist(l, i.dentistId)?.name : '—'}</td>
                  <td className={`${td} whitespace-nowrap`}>{i.issuedAt ? <>{fmtD(i.issuedAt)}<span className={`block text-[11px] ${late ? 'text-[#C62828] font-semibold' : 'text-[#A0A0B0]'}`}>due {fmtD(i.dueAt!)}{late ? ' · overdue' : ''}</span></> : <span className="text-[#A0A0B0]">Not sent</span>}</td>
                  <td className={`${td} text-right tabular-nums`}>{gbp(invTotal(l, i))}</td>
                  <td className={`${td} text-right tabular-nums`}>{owedOn(l, i) ? gbp(owedOn(l, i)) : '—'}</td>
                  <td className={td}><span className="flex flex-wrap gap-1"><Pill tone={late ? 'red' : STATUS_TONE[i.status]}>{late ? 'Overdue' : INV_STATUS[i.status]}</Pill>{i.xero === 'not-connected' && <Pill tone="amber">Not yet in Xero</Pill>}{i.disputed && <Pill tone="purple">Disputed</Pill>}</span></td>
                </tr>
              );
            })}</tbody>
          </table></div>
          {!list.length && <Empty>{tab === 'ready' ? 'Nothing waiting. Invoices land here when a case ships with "Ship, send later".' : 'Nothing here yet.'}</Empty>}
        </Panel>
      )}
      {shipIds && <ShipPrompt caseIds={shipIds} onClose={() => { setShipIds(null); setDsel([]); }} />}
      {confirm && <Confirm title="Send these invoices?" items={confirm.map(i => ({ key: i.id, label: `${payerName(l, i.payer)}${i.dentistId ? ` · ${dentist(l, i.dentistId)?.name}` : ''}`, amount: invTotal(l, i) }))} total={r2(confirm.reduce((n, i) => n + invTotal(l, i), 0))}
        action={`Send ${confirm.length}`} note="Each gets the next number, today's date and its due date, and is emailed to the billing contacts." onClose={() => setConfirm(null)}
        onConfirm={() => { const n = sendReady(confirm.map(i => i.id)); setSel([]); toast.success(`Sent ${n.join(', ')}`); }} />}
    </div>
  );
}

// ── The invoice page ────────────────────────────────────────────────────────
function InvoicePage({ id }: { id: string }) {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const navigate = useNavigate();
  const i = l.invoices.find(x => x.id === id || x.number === id);
  const [credit, setCredit] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [sending, setSending] = useState(false);
  const [showCn, setShowCn] = useState<CreditNote | null>(null);
  if (!i) return <Panel><Empty>No such invoice. <button className="text-[#4D8EF7] underline" onClick={() => navigate(url.invoices())}>Back to invoices</button></Empty></Panel>;
  const can = canSee(v, 'send');
  const cns = l.creditNotes.filter(c => c.invoiceId === i.id);
  const open = i.status === 'sent' || i.status === 'part-paid';
  const canVoid = open && i.paid === 0 && i.credited === 0 && !cns.length;
  const creditable = r2(invTotal(l, i) - cns.reduce((n, c) => n + c.total, 0));
  const pr = practice(l, i.practiceId);
  return (
    <div className="space-y-4 min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.invoices(TAB_OF(i) === 'ready' ? undefined : TAB_OF(i) ?? undefined))}><ArrowLeft className="w-3.5 h-3.5" /> Invoices</button>
      <PageTitle title={i.number ?? (i.status === 'month-end' ? `Month-end invoice, ${monthName(i.monthEnd!)}` : 'Ready to send')} sub={<>{payerName(l, i.payer)}{pr && i.payer.type !== 'practice' ? ` · work at ${pr.name}` : ''} · <span className="font-medium">{INV_STATUS[i.status]}</span>{i.xero === 'not-connected' ? ' · Not yet in Xero' : i.xero === 'posted' ? ' · In Xero' : ''}</>}
        right={can && <>
          {i.status === 'ready' && <button className={btnPrimary} onClick={() => setSending(true)}><Send className="w-3.5 h-3.5" /> Send</button>}
          {i.status === 'draft' && !i.monthEnd && <button className={btnPrimary} onClick={() => { const n = sendInvoice(i.id); if (n) toast.success(`Sent ${n}`); else toast.error('Couldn’t send: it needs at least one line.'); }}><Send className="w-3.5 h-3.5" /> Send now</button>}
          {open && <span data-tour="void-reissue"><button className={btn} disabled={!canVoid} title={canVoid ? '' : 'Only when nothing is paid or credited'} onClick={() => setVoiding(true)}><RotateCcw className="w-3.5 h-3.5" /> Void and reissue</button></span>}
          {(open || i.status === 'paid') && creditable > 0 && <button data-tour="credit-note" className={btn} onClick={() => setCredit(true)}><FileMinus className="w-3.5 h-3.5" /> Credit note</button>}
        </>} />
      {isOverdue(l, i) && <Warn tone="red" action={pr ? { label: 'Open the account', onClick: () => navigate(url.customer(pr.id, 'invoices')) } : undefined}>Overdue since {fmtD(i.dueAt!)}: {gbp(owedOn(l, i))} left to pay.</Warn>}
      {payerAccountNo(l, i.payer) && <p data-tour="account-no" className="text-[11px] text-[#717182] -mt-2">Account {payerAccountNo(l, i.payer)} · printed on the invoice so payments can be matched</p>}
      {isZeroNotPosted(l, i) && i.number && <Warn tone="blue" tour="zero-xero" action={canSee(v, 'billingSettings') ? { label: 'Change in Settings', onClick: () => navigate(url.settings('accounting')) } : undefined}>£0 invoice: kept here for the record and not sent to Xero. Turn on “Send £0 invoices to Xero” in Accounting settings if your accountant wants them.</Warn>}
      {i.reissueOf && <Warn tone="blue" action={{ label: 'Open the voided one', onClick: () => navigate(url.invoice(i.reissueOf!)) }}>This reissues {l.invoices.find(x => x.id === i.reissueOf)?.number}. Change it if needed, then send: it gets the next number.</Warn>}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <InvoiceDoc l={l} i={i} />
          <LateLedger invoiceId={i.id} />
        </div>
        <div className="space-y-4 min-w-0">
          {open && can && !i.late && (
            <Panel title="Disputed?" sub="A disputed invoice is never charged late payment. It still shows on the statement.">
              <div className="px-4 py-3"><Toggle on={!!i.disputed} onChange={b => { setDisputed(i.id, b); toast.success(b ? 'Marked disputed: no late charges' : 'Dispute resolved'); }} label={i.disputed ? 'Disputed' : 'Not disputed'} /></div>
            </Panel>
          )}
          {cns.length > 0 && <Panel title="Credit notes">{cns.map(c => <button key={c.id} onClick={() => setShowCn(c)} className="w-full flex justify-between gap-2 px-4 py-2 text-xs border-b border-[#F0EFF6] hover:bg-[#F8F9FC]"><span className="font-medium">{c.number} <span className="text-[#717182] font-normal">{fmtD(c.at)} · {c.reason}</span></span><span className="tabular-nums">{gbp(c.total)}</span></button>)}</Panel>}
          <Panel title="Which correction to use">
            <ul className="px-4 py-3 text-[11px] text-[#5A5568] space-y-1.5 list-disc ml-3">
              <li><span className="font-medium text-[#030213]">Wrong payer or details, nothing paid:</span> Void and reissue. The new invoice gets the next number.</li>
              <li><span className="font-medium text-[#030213]">Price too high, or part of the work not supplied:</span> Credit note against this invoice, for those lines or an amount.</li>
              <li><span className="font-medium text-[#030213]">Already paid:</span> Credit note left as account credit (used on the next invoice) or refunded.</li>
              <li><span className="font-medium text-[#030213]">Dated in a closed month:</span> reopen the month in Statements first, then regenerate the statement.</li>
              <li><span className="font-medium text-[#030213]">Remake:</span> make a remake on the case. This invoice stays; the first piece was supplied.</li>
            </ul>
          </Panel>
          <Panel title="Timeline">
            <ol className="px-4 py-3 space-y-2">{[...i.timeline].reverse().map((t, k) => <li key={k} className="text-[11px] text-[#5A5568]"><span className="text-[#A0A0B0] mr-1.5">{fmtD(t.at)}</span>{t.text}</li>)}</ol>
          </Panel>
        </div>
      </div>
      {sending && <Confirm title="Send this invoice?" items={[{ key: i.id, label: payerName(l, i.payer), amount: invTotal(l, i) }]} total={invTotal(l, i)} action="Send" onClose={() => setSending(false)} onConfirm={() => { const n = sendReady([i.id]); toast.success(`Sent ${n.join(', ')}`); }} />}
      {voiding && (
        <Modal title={`Void ${i.number} and reissue?`} onClose={() => setVoiding(false)} footer={<><button className={btn} onClick={() => setVoiding(false)}>Cancel</button><button className={btnDanger} onClick={() => { const nid = voidReissue(i.id); setVoiding(false); if (nid) { toast.success(`${i.number} voided. The copy is ready to change and send.`); navigate(url.invoice(nid)); } }}>Void and make a copy</button></>}>
          <p className="text-sm text-[#5A5568]">{i.number} stays on file marked VOID and comes off the account. A copy opens in Ready to send: change what was wrong, then send it. It gets the next number.</p>
        </Modal>
      )}
      {credit && <CreditModal i={i} creditable={creditable} onClose={() => setCredit(false)} onDone={c => { setCredit(false); const cn = getCn(c); if (cn) setShowCn(cn); }} />}
      {showCn && <Modal wide title={showCn.number} onClose={() => setShowCn(null)}><CreditNoteDoc l={l} cn={showCn} /></Modal>}
    </div>
  );
}
/** The latest state, read after an action (outside render). */
const getCn = (n: string) => getLab().creditNotes.find(c => c.number === n) ?? null;

const REASONS = ['Price correction', 'Part of the work not supplied', 'Returned, not used', 'Goodwill', 'Late payment charge waived', 'Other'];
function CreditModal({ i, creditable, onClose, onDone }: { i: Invoice; creditable: number; onClose: () => void; onDone: (number: string) => void }) {
  const l = useLab(); const { toast } = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'lines' | 'amount'>('lines');
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState('');
  const [apply, setApply] = useState<CreditNote['apply']>(i.paid > 0 && owedOn(l, i) <= 0 ? 'credit' : 'invoice');
  const [at, setAt] = useState(l.today);
  const [err, setErr] = useState<string | null>(null);
  const vat0: VatCode = i.lines.find(x => !x.late)?.vat ?? 'exempt';
  const lines: CreditNote['lines'] = mode === 'lines'
    ? i.lines.flatMap((x, k) => { const p = Number(prices[k]); return prices[k] && p > 0 ? [{ desc: x.desc, qty: 1, price: p, vat: x.vat }] : []; })
    : Number(amount) > 0 ? [{ desc: reason === 'Other' ? other || 'Credit' : reason, qty: 1, price: r2(Number(amount) / (1 + vatRate(l, vat0) / 100)), vat: vat0 }] : [];
  const total = r2(lines.reduce((n, x) => n + x.qty * x.price * (1 + vatRate(l, x.vat) / 100), 0));
  const over = total > creditable + 0.004;
  const why = reason === 'Other' ? other.trim() : reason;
  const closedMonth = err && /closed/.test(err) ? at.slice(0, 7) : null;
  const go = () => {
    const r = creditNote({ invoiceId: i.id, lines, reason: why, apply, at });
    if (r.error) { setErr(r.error); return; }
    toast.success(`${r.number} ${gbp(total)} raised`); onDone(r.number!);
  };
  return (
    <Modal tour="credit-note" title={`Credit note against ${i.number}`} sub={`Up to ${gbp(creditable)} can still be credited.`} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button data-tour="credit-confirm" className={btnPrimary} disabled={!lines.length || over || !why} onClick={go}>Raise credit note {total > 0 ? gbp(total) : ''}</button></>}>
      <div className="space-y-4">
        <Seg value={mode} onChange={setMode} options={[{ value: 'lines', label: 'Some lines' }, { value: 'amount', label: 'An amount' }]} />
        {mode === 'lines' ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[380px]">
            <thead><tr><th className={th}>Line</th><th className={`${th} text-right`}>Was</th><th className={`${th} text-right`}>Credit (£, before VAT)</th></tr></thead>
            <tbody>{i.lines.map((x, k) => (
              <tr key={k}><td className={td}>{x.caseNo ? `${x.caseNo} · ` : ''}{x.desc}</td><td className={`${td} text-right tabular-nums`}>{gbp(x.qty * x.unit)}</td>
                <td className={`${td} text-right`}><input aria-label={`Credit for ${x.desc}`} className={`${inputSm} w-24 text-right`} inputMode="decimal" placeholder="0.00" value={prices[k] ?? ''} onChange={e => setPrices(p => ({ ...p, [k]: e.target.value }))} /> <button className="text-[11px] text-[#4D8EF7]" onClick={() => setPrices(p => ({ ...p, [k]: String(r2(x.qty * x.unit)) }))}>All</button></td></tr>
            ))}</tbody>
          </table></div>
        ) : <Field label="Amount to credit (£, including any VAT)"><input className={input} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" /></Field>}
        <Field label="Reason"><select className={input} value={reason} onChange={e => setReason(e.target.value)}>{REASONS.map(r => <option key={r}>{r}</option>)}</select></Field>
        {reason === 'Other' && <input className={input} placeholder="Say why, in a few words" value={other} onChange={e => setOther(e.target.value)} />}
        <Field label="What happens to the money">
          <Seg value={apply} onChange={setApply} options={[{ value: 'invoice', label: 'Off this invoice' }, { value: 'credit', label: 'Account credit' }, { value: 'refund', label: 'Refund' }]} />
        </Field>
        <Field label="Date" hint="Today by default. A date in a closed month needs that month reopened first."><input type="date" className={input} value={at} onChange={e => { setAt(e.target.value); setErr(null); }} /></Field>
        {over && <Warn tone="red" action={{ label: `Credit ${gbp(creditable)}`, onClick: () => { setMode('amount'); setAmount(String(creditable)); } }}>A credit note can't be more than what's left to credit ({gbp(creditable)}).</Warn>}
        {err && <Warn tone="red" action={closedMonth ? { label: `Reopen ${monthName(closedMonth)}`, onClick: () => navigate(`${url.statements}?reopen=${closedMonth}`) } : { label: 'Date it today', onClick: () => { setAt(l.today); setErr(null); } }}>{err}</Warn>}
        {total > 0 && !over && <p className="text-xs text-[#5A5568]">Credit note total <span className="font-semibold text-[#030213]">{gbp(total)}</span>{apply === 'invoice' ? `, taken off ${i.number}.` : apply === 'credit' ? ', left as credit for the next invoice.' : ', refunded to the customer.'}</p>}
      </div>
    </Modal>
  );
}
