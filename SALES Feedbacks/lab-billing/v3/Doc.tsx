import { Landmark, Mail, Phone, Globe, User } from 'lucide-react';
import { addDays, fmtDate, today } from '../format';
import { account, sendTo, type Account, type Invoice, type V3State } from './store';
import { Lines } from './Editor';

// ── The lab's documents: invoice, credit note, statement ─────────────────────
// One letterhead and footer for all three, so every document reads like it
// came from a registered business: who the lab is, how to reach the accounts
// person, VAT, company, DAMAS and MHRA numbers, and how to pay by BACS.

export function Letterhead({ s, title, meta }: { s: V3State; title: string; meta: [string, string][] }) {
  const l = s.setup.lab;
  return (
    <div className="flex flex-wrap items-start justify-between gap-6 pb-4 border-b-2 border-[#030213]">
      <div className="flex items-start gap-3 min-w-[240px]">
        <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center text-white text-lg font-bold flex-shrink-0">DD</span>
        <div className="text-[11px] text-[#5A5568] leading-relaxed">
          <p className="text-sm font-semibold text-[#030213]">{l.name}</p>
          {l.address.map(a => <p key={a}>{a}</p>)}
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
            <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {l.phone}</span>
            <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {l.email}</span>
            <span className="inline-flex items-center gap-1"><Globe className="w-3 h-3" /> {l.website}</span>
            <span className="inline-flex items-center gap-1"><User className="w-3 h-3" /> {l.contact}</span>
          </div>
        </div>
      </div>
      <div className="text-right ml-auto">
        <p className="text-2xl font-semibold tracking-tight text-[#030213]">{title}</p>
        <table className="ml-auto mt-1.5 text-[11px]"><tbody>
          {meta.map(([k, v]) => <tr key={k}><td className="pr-3 text-[#717182] text-right">{k}</td><td className="font-medium text-[#030213] text-right tabular-nums">{v}</td></tr>)}
          <tr><td className="pr-3 text-[#717182] text-right">VAT reg.</td><td className="font-medium text-[#030213] text-right">{s.setup.vatNumber || 'Not VAT registered'}</td></tr>
        </tbody></table>
      </div>
    </div>
  );
}

export function BillTo({ s, a, dentist, label = 'Bill to', what = 'invoices' }: { s: V3State; a: Account | undefined; dentist?: string; label?: string; what?: 'invoices' | 'statements' }) {
  void s;
  return (
    <div className="text-[11px] text-[#5A5568] leading-relaxed">
      <p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold">{label}</p>
      <p className="text-sm font-semibold text-[#030213]">{a?.name}</p>
      {dentist && <p>For the attention of {dentist}</p>}
      {(a?.address ?? []).map(x => <p key={x}>{x}</p>)}
      <p>{sendTo(a, what).join(', ') || 'No billing email on file'}</p>
    </div>
  );
}

/** How to pay: BACS details and the reference to quote. */
export function PayBox({ s, reference, due }: { s: V3State; reference: string; due?: string | null }) {
  const l = s.setup.lab;
  const L = s.setup.late;
  return (
    <div className="grid sm:grid-cols-[1.3fr_1fr] gap-3">
      <div className="rounded-lg border border-[#C8D8FC] bg-[#F5F9FF] px-3.5 py-3 text-[11px] text-[#1E3A6E]" data-tour="pay-box">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1565C0]"><Landmark className="w-3.5 h-3.5" /> Pay by bank transfer (BACS / Faster Payments)</p>
        <table className="mt-1.5"><tbody>
          {[['Bank', l.bankName], ['Account name', l.accountName], ['Sort code', l.sortCode], ['Account number', l.accountNo], ['IBAN', l.iban], ['BIC / SWIFT', l.bic], ['Reference', reference]].map(([k, v]) => (
            <tr key={k}><td className="pr-3 text-[#5A7BB5]">{k}</td><td className={`font-medium tabular-nums ${k === 'Reference' ? 'text-[#030213]' : ''}`}>{v}</td></tr>
          ))}
        </tbody></table>
      </div>
      <div className="rounded-lg border border-[#E0E0E6] bg-[#F8F9FC] px-3.5 py-3 text-[11px] text-[#5A5568] space-y-1">
        <p className="text-xs font-semibold text-[#030213]">Terms</p>
        <p>Payment due within {s.setup.terms} days of the invoice date{due ? `, by ${fmtDate(due)}` : ''}.</p>
        {L.on && <p>Overdue amounts carry statutory interest at {L.baseRate + L.margin}% a year (Bank of England base rate + {L.margin}%) and fixed compensation under the Late Payment of Commercial Debts (Interest) Act 1998.</p>}
        <p>Questions: {l.contact.split(',')[0]}, {l.phone}, {l.email}</p>
      </div>
    </div>
  );
}

export function DocFooter({ s, manufacture }: { s: V3State; manufacture?: boolean }) {
  const l = s.setup.lab;
  return (
    <div className="pt-3 border-t border-[#F0EFF6] text-[10px] text-[#A0A0B0] leading-relaxed">
      {manufacture && <p className="text-[#717182] mb-1">Custom-made dental devices, made to the prescription of the named dentist, in accordance with the UK Medical Devices Regulations 2002. A statement of manufacture is supplied with each case.</p>}
      <p>{l.name} · Registered in England and Wales, company no. {l.companyNo} · Registered office: {l.address.join(', ')} · VAT {s.setup.vatNumber || 'not registered'} · {l.damas} · {l.mhra}</p>
    </div>
  );
}

/** The invoice as the practice receives it. */
export function InvoiceDocument({ s, i, preview }: { s: V3State; i: Invoice; preview?: boolean }) {
  const a = account(s, i.accountId);
  const ref = i.number ?? 'the invoice number';
  const meta: [string, string][] = [['Invoice no.', i.number ?? 'Given when sent'], ['Issued', fmtDate(i.sentAt ?? (preview ? today() : null))], ['Due', fmtDate(i.dueAt ?? (preview ? addDays(today(), s.setup.terms) : null))]];
  if (i.caseId) meta.push(['Case ref.', i.caseId]);
  return (
    <div data-tour="invoice-pdf" className="bg-white border border-[#E0E0E6] rounded-xl shadow-sm max-w-3xl">
      {preview && <p className="px-6 pt-3 text-[11px] font-semibold text-[#B45309]">Preview: this is how it will look when sent</p>}
      <div className="p-6 sm:p-8 space-y-5 text-xs">
        <Letterhead s={s} title={i.late ? 'Invoice: late payment charges' : 'Tax invoice'} meta={meta} />
        <div className="grid sm:grid-cols-3 gap-4">
          <BillTo s={s} a={a} />
          <div className="text-[11px] text-[#5A5568] leading-relaxed">
            <p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold">{i.caseId ? 'Case' : 'For'}</p>
            {i.caseId ? <><p className="text-[#030213] font-medium">{i.patient || '—'}</p><p>Prescribing dentist: {i.dentist}</p><p>{i.what}</p></> : <><p className="text-[#030213] font-medium">{i.what}</p>{i.dentist && <p>{i.dentist}</p>}</>}
          </div>
          <div className="text-[11px] text-[#5A5568] leading-relaxed">
            <p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold">Supplier contact</p>
            <p className="text-[#030213] font-medium">{s.setup.lab.contact}</p>
            <p>{s.setup.lab.phone}</p><p>{s.setup.lab.email}</p>
          </div>
        </div>
        <div className="border border-[#F0EFF6] rounded-lg"><Lines s={s} i={i} /></div>
        {i.note && <p className="text-[#5A5568]"><span className="font-medium text-[#030213]">Note:</span> {i.note}</p>}
        <PayBox s={s} reference={ref} due={i.dueAt} />
        <DocFooter s={s} manufacture={!!i.caseId} />
      </div>
    </div>
  );
}
