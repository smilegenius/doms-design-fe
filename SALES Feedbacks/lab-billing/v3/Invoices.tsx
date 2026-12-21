import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Ban, Check, ChevronRight, FileMinus, Layers, Lock, Send, Truck, X } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { fmtDate, fmtShort } from '../format';
import { btn, btnPrimary, Seg, td, th } from '../ui';
import {
  STAGES, account, accountName, answer, openQuestions, openShip, overLimit, owedOn, sendReady, setStage, simulateDesignChange, total, useV3, voidAndReissue,
  type Invoice, type Stage, type V3State,
  isOverdue,
} from './store';
import InvoiceEditor from './Editor';
import { InvoiceDocument } from './Doc';
import { LateLedger } from './Late';
import { CreditNoteModal, CreditNotesList, InvoiceCredits } from './Credit';
import { Section, StatusPill, accountUrl, base, gbp, invoiceUrl } from './bits';

// ── Invoices: Draft · Ready to send · Sent · Paid ────────────────────────────
// An unsent invoice can be changed; a sent one can't (credit note, or void and
// reissue). A draft lives on the case from the moment the scan arrives.

type Tab = 'draft' | 'ready' | 'sent' | 'paid' | 'credit';
const TABS: { value: Tab; label: string }[] = [{ value: 'draft', label: 'Draft' }, { value: 'ready', label: 'Ready to send' }, { value: 'sent', label: 'Sent' }, { value: 'paid', label: 'Paid' }, { value: 'credit', label: 'Credit notes' }];
const inTab = (i: Invoice, t: Tab) => (t === 'draft' ? i.status === 'draft' : t === 'ready' ? i.status === 'ready' : t === 'sent' ? ['sent', 'part-paid'].includes(i.status) : t === 'paid' ? ['paid', 'credited', 'void', 'no-invoice', 'month-end'].includes(i.status) : false);

export function InvoicesList() {
  const s = useV3();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { toast } = useToast();
  const q = new URLSearchParams(search);
  const tab = (TABS.some(t => t.value === q.get('tab')) ? q.get('tab') : 'draft') as Tab;
  const acc = q.get('account');
  const [picked, setPicked] = useState<string[]>([]);
  const rows = s.invoices.filter(i => inTab(i, tab) && (!acc || i.accountId === acc)).sort((a, b) => (tab === 'draft' ? (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || b.receivedAt.localeCompare(a.receivedAt) : (b.sentAt ?? b.shippedAt ?? '').localeCompare(a.sentAt ?? a.shippedAt ?? '')));
  const go = (t: Tab) => { setPicked([]); navigate(`${base}/invoices?tab=${t}${acc ? `&account=${encodeURIComponent(acc)}` : ''}`); };
  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const canPick = tab === 'draft' || tab === 'ready';

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Seg value={tab} options={TABS.map(t => ({ ...t, label: `${t.label} ${t.value === 'credit' ? s.creditNotes.filter(c => !acc || c.accountId === acc).length : s.invoices.filter(i => inTab(i, t.value) && (!acc || i.accountId === acc)).length}` }))} onChange={go} />
        <div className="flex items-center gap-2">
          {acc && <button className={btn} onClick={() => navigate(`${base}/invoices?tab=${tab}`)}>{accountName(s, acc)} <X className="w-3 h-3" /></button>}
          {tab === 'draft' && <button className={btnPrimary} disabled={!picked.length} onClick={() => openShip(picked)}><Truck className="w-3.5 h-3.5" /> Mark {picked.length || ''} shipped</button>}
          {tab === 'ready' && <button className={btnPrimary} disabled={!rows.length} onClick={() => { const sent = sendReady(picked.length ? picked : rows.map(r => r.id)); setPicked([]); toast.success(sent.length ? `${sent.length} sent, posted to Xero` : 'Answer the open questions first'); }}><Send className="w-3.5 h-3.5" /> Send {picked.length ? picked.length : 'all'}</button>}
        </div>
      </div>
      {tab === 'draft' && <p className="text-xs text-[#717182]">Every case in the lab, already priced. Change anything until it's sent. Tick several and mark them shipped together for one prompt.</p>}
      {tab === 'credit' ? <CreditNotesList s={s} accountId={acc} /> : <Section title={TABS.find(t => t.value === tab)!.label} sub={`${rows.length} ${rows.length === 1 ? 'invoice' : 'invoices'}`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>{canPick && <th className={`${th} w-8`} />}<th className={th}>{tab === 'draft' ? 'Case' : 'Invoice'}</th><th className={th}>Patient · dentist</th><th className={th}>Account</th><th className={th}>{tab === 'draft' ? 'Stage' : 'Date'}</th><th className={th}>Status</th><th className={`${th} text-right`}>Total</th>{tab === 'sent' && <th className={`${th} text-right`}>Owed</th>}</tr></thead>
            <tbody>
              {rows.map(i => (
                <tr key={i.id} data-tour={`case-${i.caseId}`} className={`cursor-pointer hover:bg-[#F8F9FC] ${i.isNew ? 'bg-[#F5F9FF]' : ''}`} onClick={() => navigate(invoiceUrl(i.id))}>
                  {canPick && <td className={td} onClick={e => { e.stopPropagation(); toggle(i.id); }}><input type="checkbox" checked={picked.includes(i.id)} readOnly className="accent-[#4D8EF7]" /></td>}
                  <td className={`${td} font-medium whitespace-nowrap`}>{tab === 'draft' ? i.caseId : i.number ?? i.caseId}{i.isNew && <span className="ml-1.5 px-1.5 py-px rounded-full bg-[#4D8EF7] text-white text-[9px] font-semibold">NEW</span>}</td>
                  <td className={td}>{i.patient} <span className="text-[#A0A0B0]">· {i.dentist}</span><p className="text-[11px] text-[#717182]">{i.what}</p></td>
                  <td className={td}>{accountName(s, i.accountId)}</td>
                  <td className={`${td} whitespace-nowrap text-[#5A5568]`}>{tab === 'draft' ? STAGES.find(x => x.id === i.stage)?.label : fmtShort(i.sentAt ?? i.shippedAt)}{tab !== 'draft' && i.dueAt && <span className={`block text-[10px] ${isOverdue(i) ? 'text-[#C62828]' : 'text-[#A0A0B0]'}`}>due {fmtShort(i.dueAt)}</span>}</td>
                  <td className={td}><StatusPill i={i} /></td>
                  <td className={`${td} text-right tabular-nums`}>{gbp(total(i))}</td>
                  {tab === 'sent' && <td className={`${td} text-right tabular-nums`}>{gbp(owedOn(i))}</td>}
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={8} className="text-center text-xs text-[#A0A0B0] py-8">Nothing here.</td></tr>}
            </tbody>
          </table>
        </div>
      </Section>}
    </div>
  );
}

export function InvoicePage({ id }: { id: string }) {
  const s = useV3();
  const navigate = useNavigate();
  const i = s.invoices.find(x => x.id === id);
  if (!i) return <p className="text-sm text-[#717182]">That invoice isn't in this sandbox (it may have been reset). <button className="text-[#4D8EF7]" onClick={() => navigate(`${base}/invoices`)}>Back to invoices</button></p>;
  const back = i.status === 'draft' ? 'draft' : i.status === 'ready' ? 'ready' : ['sent', 'part-paid'].includes(i.status) ? 'sent' : 'paid';
  return (
    <div className="space-y-4 max-w-5xl">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(`${base}/invoices?tab=${back}`)}><ArrowLeft className="w-3.5 h-3.5" /> Invoices</button>
      {['draft', 'ready'].includes(i.status) ? <CaseBilling s={s} i={i} /> : <SentInvoice s={s} i={i} />}
    </div>
  );
}

// ── The case's Billing panel (a draft or a ready-to-send invoice) ────────────
const NEXT: Partial<Record<Stage, { to: Stage; label: string }>> = {
  received: { to: 'accepted', label: 'Accept' }, accepted: { to: 'design', label: 'Start design' }, design: { to: 'mill', label: 'Send to mill' }, mill: { to: 'qc', label: 'Send to QC' },
};

function CaseBilling({ s, i }: { s: V3State; i: Invoice }) {
  const { toast } = useToast();
  const stageIx = STAGES.findIndex(x => x.id === i.stage);
  const next = NEXT[i.stage];
  const ready = i.status === 'ready';
  const qs = openQuestions(i);
  const [preview, setPreview] = useState(false);
  const flag = overLimit(s, i.accountId, i.dentist);

  if (i.manual) return (
    <>
      <div className="bg-white border border-[#E0E0E6] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div><div className="flex items-center gap-2"><h2 className="text-lg font-semibold text-[#030213]">New invoice</h2><StatusPill i={i} /></div><p className="text-sm text-[#5A5568] mt-0.5">{accountName(s, i.accountId)}{i.dentist ? ` · ${i.dentist}` : ''} · raised by hand, no case</p></div>
        <div className="flex gap-2"><button className={btn} onClick={() => setPreview(p => !p)}>{preview ? 'Back to editing' : 'Preview invoice'}</button><button className={btnPrimary} disabled={!i.lines.length} onClick={() => { const n = sendReady([i.id]); if (n.length) toast.success(`${n[0]} sent, posted to Xero`); }}><Send className="w-3.5 h-3.5" /> Send</button></div>
      </div>
      {preview ? <InvoiceDocument s={s} i={i} preview /> : <InvoiceEditor s={s} i={i} title="Lines" sub="Add services from the price list, or type any charge." />}
      <Timeline i={i} />
    </>
  );

  return (
    <>
      {flag && <LimitBanner s={s} i={i} />}
      <div className="bg-white border border-[#E0E0E6] rounded-xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap"><h2 className="text-lg font-semibold text-[#030213]">{i.caseId}</h2><StatusPill i={i} />{i.isNew && <span className="px-1.5 py-px rounded-full bg-[#4D8EF7] text-white text-[10px] font-semibold">Arrived just now</span>}</div>
            <p className="text-sm text-[#5A5568] mt-0.5">{i.patient} · {i.dentist} · {accountName(s, i.accountId)}</p>
            <p className="text-[11px] text-[#A0A0B0] mt-0.5">{i.scanner} scan · received {fmtDate(i.receivedAt)} · {i.what}</p>
          </div>
        </div>
        <div data-tour="stage-bar" className="mt-4 flex flex-wrap items-center gap-3">
          <ol className="flex items-center gap-1 flex-wrap">
            {STAGES.map((st, k) => (
              <li key={st.id} className="flex items-center gap-1">
                <span className={`px-2 py-1 rounded-md text-[11px] font-medium ${k < stageIx ? 'bg-[#E8F5E9] text-[#2E7D32]' : k === stageIx ? 'bg-[#4D8EF7] text-white' : 'bg-[#F3F3F5] text-[#A0A0B0]'}`}>{k < stageIx && <Check className="w-3 h-3 inline mr-0.5" />}{st.label}</span>
                {k < STAGES.length - 1 && <ChevronRight className="w-3 h-3 text-[#D4CEE1]" />}
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-2 ml-auto">
            {!ready && stageIx >= 2 && !i.questions.some(q => q.id === 'q-design') && <button className="text-[11px] text-[#7C3AED] hover:underline" onClick={() => simulateDesignChange(i.id)}><Layers className="w-3 h-3 inline mr-0.5" />Simulate a design change</button>}
            {!ready && next && <button className={btn} data-tour="next-stage" onClick={() => setStage(i.id, next.to)}>{next.label} <ChevronRight className="w-3 h-3" /></button>}
            {!ready && <button className={btnPrimary} data-tour="mark-shipped" onClick={() => openShip([i.id])}><Truck className="w-3.5 h-3.5" /> Mark shipped</button>}
            {ready && <button className={btnPrimary} disabled={qs.length > 0} onClick={() => { const n = sendReady([i.id]); if (n.length) toast.success(`${n[0]} sent, posted to Xero`); }}><Send className="w-3.5 h-3.5" /> Send now</button>}
          </div>
        </div>
      </div>

      {qs.length > 0 && (
        <div data-tour="questions" className="space-y-2">
          {qs.map(q => (
            <div key={q.id} className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]">
              <p className="flex-1 min-w-[240px] text-sm text-[#92400E]">{q.text}</p>
              <div className="flex gap-2">{q.options.map(o => <button key={o} className={btn} onClick={() => { answer(i.id, q.id, o); toast.success(`Answered: ${o}`); }}>{o}</button>)}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end"><button className="text-xs font-semibold text-[#4D8EF7] hover:underline" onClick={() => setPreview(p => !p)}>{preview ? 'Back to editing' : 'Preview the invoice as the practice will see it'}</button></div>
      {preview ? <InvoiceDocument s={s} i={i} preview /> : <InvoiceEditor s={s} i={i} title={ready ? 'Invoice, ready to send' : 'Billing'} sub={ready ? 'Shipped. Still editable until it\'s sent.' : undefined} />}
      <Timeline i={i} />
    </>
  );
}

/** Shown on a case whose practice or dentist is over the overdue limit (Settings › Overdue limits). */
export function LimitBanner({ s, i }: { s: V3State; i: Invoice }) {
  const navigate = useNavigate();
  const o = overLimit(s, i.accountId, i.dentist); if (!o) return null;
  return (
    <div data-tour="limit-flag" className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl border border-[#F5C2C2] bg-[#FFF5F5] text-xs">
      <span className="font-semibold text-[#C62828]">Over the overdue limit</span>
      <span className="flex-1 min-w-[220px] text-[#7F1D1D]">{o.who === 'practice' ? accountName(s, i.accountId) : `${i.dentist} at ${accountName(s, i.accountId)}`} has {gbp(o.overdue)} overdue, over the {gbp(o.limit)} limit. Flagged when the scan arrived; carry on, hold the case, or call them first.</span>
      <button className={btn} onClick={() => navigate(accountUrl(i.accountId) + (o.who === 'dentist' ? `?dentist=${encodeURIComponent(i.dentist)}` : ''))}>See what's overdue</button>
    </div>
  );
}

function Timeline({ i }: { i: Invoice }) {
  return (
    <Section title="Timeline">
      <ul className="px-4 py-3 space-y-1.5">
        {[...i.timeline].reverse().map((t, k) => <li key={k} className="flex gap-3 text-xs"><span className="w-14 flex-shrink-0 text-[#A0A0B0]">{fmtShort(t.at)}</span><span className="text-[#5A5568]">{t.text}</span></li>)}
      </ul>
    </Section>
  );
}

// ── A sent invoice: the document as emailed ──────────────────────────────────
function SentInvoice({ s, i }: { s: V3State; i: Invoice }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const acc = account(s, i.accountId);
  const owed = owedOn(i);
  const [crediting, setCrediting] = useState(false);
  const canVoid = ['sent', 'part-paid'].includes(i.status) && !i.paid && !i.credited;
  const reissue = i.reissuedAs ? s.invoices.find(x => x.id === i.reissuedAs) : null;
  const orig = i.reissueOf ? s.invoices.find(x => x.id === i.reissueOf) : null;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><h2 className="text-lg font-semibold text-[#030213]">{i.number ?? i.caseId}</h2><StatusPill i={i} />{['sent', 'part-paid', 'paid'].includes(i.status) && <span className="inline-flex items-center gap-1 text-[11px] text-[#717182]"><Lock className="w-3 h-3" /> Locked: sent invoices never change</span>}</div>
        <div className="flex gap-2">
          {i.number && i.status !== 'void' && <button className={btn} data-tour="credit-note" onClick={() => setCrediting(true)}><FileMinus className="w-3.5 h-3.5" /> Credit note</button>}
          {canVoid && <button className={btn} title="Only while nothing is paid or credited" onClick={() => { const id = voidAndReissue(i.id); if (id) { toast.success(`${i.number} voided. The copy is open to change, then send`); navigate(invoiceUrl(id)); } }}><Ban className="w-3.5 h-3.5" /> Void and reissue</button>}
          <button className={btn} onClick={() => navigate(accountUrl(i.accountId))}>{acc?.name}</button>
        </div>
      </div>
      {i.status === 'void' && <p className="text-sm text-[#C62828]">Voided{reissue ? <> and reissued as <button className="underline" onClick={() => navigate(invoiceUrl(reissue.id))}>{reissue.number ?? 'a draft'}</button></> : ''}. It stays on record with its number.</p>}
      {orig && <p className="text-sm text-[#5A5568]">Reissue of {orig.number} (voided).</p>}
      {i.status === 'no-invoice' && <p className="text-sm text-[#5A5568]">Shipped with no invoice: {i.noInvoiceReason}. Counted in the Given away report.</p>}
      {i.status === 'month-end' && <p className="text-sm text-[#5A5568]">{acc?.name} is billed once a month. This case is on its {new Date().toLocaleDateString('en-GB', { month: 'long' })} invoice, which goes out on the last working day.</p>}
      {i.number && <LateLedger s={s} i={i} />}
      {i.number && <InvoiceDocument s={s} i={i} />}
      {(i.paid > 0 || i.credited > 0) && <p className="text-sm text-[#2E7D32]">{i.paid > 0 ? `Paid ${gbp(i.paid)}` : ''}{i.paid > 0 && i.credited > 0 ? ' · ' : ''}{i.credited > 0 ? `Credited ${gbp(i.credited)}` : ''}{owed > 0 ? `, ${gbp(owed)} still owed` : ''}.</p>}
      <InvoiceCredits s={s} i={i} />
      <Timeline i={i} />
      {crediting && <CreditNoteModal s={s} i={i} onClose={() => setCrediting(false)} />}
    </>
  );
}

