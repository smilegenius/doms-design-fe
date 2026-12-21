import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, ExternalLink, Eye, FileMinus, Lock, Receipt, Send, Truck } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import OrderPanelTab from '../../intake-form/OrderPanelTab';
import { caseById } from '../engine';
import { fmtDate } from '../format';
import { btn, btnPrimary } from '../ui';
import { account, answer, ensureCaseInvoice, openQuestions, openShip, owedOn, sendReady, sendTo, ship, useV3, voidAndReissue } from './store';
import { LimitBanner } from './Invoices';
import { InvoiceDocument } from './Doc';
import { StatusPill, accountUrl, gbp, invoiceUrl } from './bits';
import InvoiceEditor, { Lines } from './Editor';
import { CreditNoteModal, InvoiceCredits } from './Credit';

// ── The case page's Billing tab in V2 ────────────────────────────────────────
// The order's invoice, editable right here until it's sent: lines, qty and
// price, services, extra charges, discount, VAT, who pays, NHS or private, a
// note. Once sent it's locked: raise a credit note, or void and reissue.
// The invoice is created and priced the first time the case is opened.

export default function CaseBillingV3({ caseId, open }: { caseId: string; open: boolean }) {
  const c = caseById(caseId);
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    if (!c) return;
    setId(ensureCaseInvoice({
      id: c.id, practice: c.practice, dentist: c.dentist, patient: c.patientName, status: c.status, createdAt: c.createdAt, scanner: String(c.scanner ?? 'Scan'),
      services: c.serviceItems.map(si => ({ name: si.name, orderType: (si as { orderType?: string }).orderType })),
    }));
  }, [caseId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null;
  return (
    <OrderPanelTab tabKey="billing" label="Billing" icon={<Receipt className="w-3.5 h-3.5" />} openOnLoad={open}>
      {id ? <Body caseId={caseId} /> : <p className="text-xs text-[#717182]">Pricing this case…</p>}
    </OrderPanelTab>
  );
}

function Body({ caseId }: { caseId: string }) {
  const s = useV3();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [crediting, setCrediting] = useState(false);
  const [preview, setPreview] = useState(false);
  const i = s.invoices.find(x => x.caseId === caseId && x.status !== 'void') ?? s.invoices.find(x => x.caseId === caseId);
  if (!i) return null;
  const acc = account(s, i.accountId);
  const editable = ['draft', 'ready'].includes(i.status);
  const qs = openQuestions(i);
  const to = sendTo(acc, 'invoices');
  const owed = owedOn(i);
  return (
    <div className="space-y-3 text-xs" data-tour="case-billing">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[#717182]">Bills to <button className="font-semibold text-[#030213] hover:underline" onClick={() => navigate(accountUrl(i.accountId))}>{acc?.name}</button> · {acc?.priceListId ? s.lists.find(l => l.id === acc.priceListId)?.name : 'main price list'} · received {fmtDate(i.receivedAt)}</p>
        <span className="inline-flex items-center gap-2"><StatusPill i={i} />{i.number && <span className="font-semibold text-[#030213]">{i.number}</span>}</span>
      </div>

      {qs.map(q => (
        <div key={q.id} className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB]">
          <p className="flex-1 min-w-[200px] text-[#92400E]">{q.text}</p>
          {q.options.map(o => <button key={o} className={btn} onClick={() => answer(i.id, q.id, o)}>{o}</button>)}
        </div>
      ))}

      <LimitBanner s={s} i={i} />
      {editable && preview ? <><InvoiceDocument s={s} i={i} preview /><button className={btn} onClick={() => setPreview(false)}>Back to editing</button></> : editable ? (
        <>
          <InvoiceEditor s={s} i={i} title={i.status === 'ready' ? 'Invoice, ready to send' : 'Invoice on this order'} sub={i.status === 'ready' ? 'Shipped. Still editable until it\'s sent.' : 'Priced when the case arrived. Change anything until it\'s sent.'} tour="case-invoice" compact />
          <div className="flex flex-wrap items-center gap-2">
            {i.status === 'ready'
              ? <button className={btnPrimary} disabled={qs.length > 0} onClick={() => { const n = sendReady([i.id]); if (n.length) toast.success(`${n[0]} sent to ${to[0] ?? 'the practice'}, posted to Xero`); }}><Send className="w-3.5 h-3.5" /> Send now</button>
              : <>
                <button className={btnPrimary} data-tour="case-ship" onClick={() => openShip([i.id])}><Truck className="w-3.5 h-3.5" /> Mark shipped</button>
                <button className={btn} disabled={qs.length > 0} onClick={() => { const n = ship([i.id], 'now'); toast.success(n.length ? `${n[0]} sent to ${to[0] ?? 'the practice'}, posted to Xero` : acc?.billing === 'month-end' ? `Added to ${acc.name}'s month-end invoice` : 'Waiting in Ready to send'); }}><Send className="w-3.5 h-3.5" /> Invoice now</button>
              </>}
            <button className={btn} data-tour="case-preview" onClick={() => setPreview(p => !p)}><Eye className="w-3.5 h-3.5" /> {preview ? 'Back to editing' : 'Preview'}</button>
            <button className="ml-auto inline-flex items-center gap-1 text-[#4D8EF7] font-semibold hover:underline" onClick={() => navigate(invoiceUrl(i.id))}>Open in Billing <ExternalLink className="w-3 h-3" /></button>
          </div>
        </>
      ) : (
        <>
          <div className="rounded-lg border border-[#E0E0E6] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F8F9FC] border-b border-[#F0EFF6]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#030213]"><Lock className="w-3 h-3 text-[#717182]" /> {i.number ? `Invoice ${i.number}` : 'No invoice'}{i.sentAt ? <span className="font-normal text-[#717182]"> · issued {fmtDate(i.sentAt)}{i.dueAt ? `, due ${fmtDate(i.dueAt)}` : ''} · to {to.join(', ') || 'the practice'}</span> : null}</span>
              <span className="text-[#5A5568]">{owed > 0 ? `${gbp(owed)} owed` : i.status === 'paid' ? 'Paid' : ''}</span>
            </div>
            <Lines s={s} i={i} compact />
          </div>
          {i.number && (
            <div className="flex flex-wrap items-center gap-2">
              <button className={btn} onClick={() => setCrediting(true)}><FileMinus className="w-3.5 h-3.5" /> Credit note</button>
              {['sent', 'part-paid'].includes(i.status) && !i.paid && !i.credited && <button className={btn} onClick={() => { const n = voidAndReissue(i.id); if (n) toast.success(`${i.number} voided. The copy is open here to change, then send`); }}><Ban className="w-3.5 h-3.5" /> Void and reissue</button>}
              <span className="text-[#717182]">Sent invoices never change: credit them, or void and reissue while nothing is paid.</span>
              <button className="ml-auto inline-flex items-center gap-1 text-[#4D8EF7] font-semibold hover:underline" onClick={() => navigate(invoiceUrl(i.id))}>Open in Billing <ExternalLink className="w-3 h-3" /></button>
            </div>
          )}
          <InvoiceCredits s={s} i={i} />
        </>
      )}
      <p className="text-[10px] text-[#A0A0B0]">Billing runs on the Demo Dental Lab sandbox: nothing is emailed or posted.</p>
      {crediting && <CreditNoteModal s={s} i={i} onClose={() => setCrediting(false)} />}
    </div>
  );
}
