import type { ReactNode } from 'react';
import { Landmark, Mail, Phone, User } from 'lucide-react';
import type { CreditNote, Invoice, LabState, Payer, Statement, VatCode } from '../model';
import { dentist, fmtD, invoiceEmails, invoiceTotals, lineOf, monthName, owedOn, payerName, practice, statementEmails, termsFor, vatRate } from '../engine';
import { gbp } from '../kit';

// ── V1 · The lab's documents: invoice, credit note, statement ────────────────
// One letterhead for all three. A lab that isn't VAT registered shows no VAT
// anywhere: no VAT number, no VAT column, no VAT total.

const longD = (d: string | null | undefined) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const vatLabel = (l: LabState, code: VatCode) => (code === 'standard' ? `${vatRate(l, code)}%` : code === 'exempt' ? 'Exempt' : 'Outside scope');

export function Letterhead({ l, title, meta }: { l: LabState; title: string; meta: [string, ReactNode][] }) {
  const b = l.business;
  const initials = b.name.split(' ').filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join('');
  return (
    <div className="flex flex-wrap items-start justify-between gap-5 pb-4 border-b-2 border-[#030213]">
      <div className="flex items-start gap-3 min-w-0">
        <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#4D8EF7] to-[#7C6BFF] flex items-center justify-center text-white text-base font-bold flex-shrink-0">{initials}</span>
        <div className="text-[11px] text-[#5A5568] leading-relaxed min-w-0">
          <p className="text-sm font-semibold text-[#030213]">{b.name}</p>
          {b.address.map(a => <p key={a}>{a}</p>)}
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
            <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {b.phone}</span>
            <span className="inline-flex items-center gap-1 break-all"><Mail className="w-3 h-3" /> {b.email}</span>
            <span className="inline-flex items-center gap-1"><User className="w-3 h-3" /> {b.contact}</span>
          </div>
        </div>
      </div>
      <div className="sm:text-right sm:ml-auto">
        <p className="text-xl font-semibold tracking-tight text-[#030213]">{title}</p>
        <table className="sm:ml-auto mt-1.5 text-[11px]"><tbody>
          {meta.map(([k, v]) => <tr key={k}><td className="pr-3 text-[#717182] sm:text-right">{k}</td><td className="font-medium text-[#030213] sm:text-right tabular-nums">{v}</td></tr>)}
          {b.vatRegistered && <tr><td className="pr-3 text-[#717182] sm:text-right">VAT no.</td><td className="font-medium text-[#030213] sm:text-right">{b.vatNumber}</td></tr>}
        </tbody></table>
      </div>
    </div>
  );
}

function payerAddress(l: LabState, p: Payer, practiceId: string): string[] {
  if (p.type === 'group') { const g = l.groups.find(x => x.id === p.id); return g ? ['Head office', g.headOffice.email] : []; }
  return practice(l, practiceId)?.address ?? [];
}

export function BillTo({ l, payer, practiceId, label = 'Bill to', what = 'invoices', attention }: { l: LabState; payer: Payer; practiceId: string; label?: string; what?: 'invoices' | 'statements'; attention?: string }) {
  const emails = what === 'invoices' ? invoiceEmails(l, payer) : statementEmails(l, payer);
  return (
    <div className="text-[11px] text-[#5A5568] leading-relaxed min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold">{label}</p>
      <p className="text-sm font-semibold text-[#030213]">{payerName(l, payer)}</p>
      {payer.type === 'dentist' && practice(l, practiceId) && <p>c/o {practice(l, practiceId)!.name}</p>}
      {attention && <p>For the attention of {attention}</p>}
      {payerAddress(l, payer, practiceId).map(x => <p key={x}>{x}</p>)}
      <p className="break-all">{emails.join(', ') || 'No billing email: sent by post'}</p>
    </div>
  );
}

/** How to pay: BACS details, the reference to quote, and the terms. */
export function PayBox({ l, reference, due, practiceId }: { l: LabState; reference: string; due?: string | null; practiceId?: string }) {
  const b = l.business; const L = l.rules.late;
  const t = practiceId ? termsFor(l, practiceId) : b.terms;
  return (
    <div className="grid sm:grid-cols-[1.2fr_1fr] gap-3">
      <div className="rounded-lg border border-[#C8D8FC] bg-[#F5F9FF] px-3.5 py-3 text-[11px] text-[#1E3A6E] min-w-0">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1565C0]"><Landmark className="w-3.5 h-3.5" /> Pay by bank transfer (BACS)</p>
        <table className="mt-1.5"><tbody>
          {[['Bank', b.bank.name], ['Account name', b.bank.accountName], ['Sort code', b.bank.sortCode], ['Account number', b.bank.accountNo], ['Reference', reference]].map(([k, v]) => (
            <tr key={k}><td className="pr-3 text-[#5A7BB5] whitespace-nowrap">{k}</td><td className={`font-medium tabular-nums break-all ${k === 'Reference' ? 'text-[#030213]' : ''}`}>{v}</td></tr>
          ))}
        </tbody></table>
      </div>
      <div className="rounded-lg border border-[#E0E0E6] bg-[#F8F9FC] px-3.5 py-3 text-[11px] text-[#5A5568] space-y-1">
        <p className="text-xs font-semibold text-[#030213]">Terms</p>
        <p>{t === 'eom' ? 'Payment due by the end of the month after the invoice date' : `Payment due within ${t} days of the invoice date`}{due ? `, by ${longD(due)}` : ''}.</p>
        {L.on && <p>Late payment: interest at {L.baseRate + L.margin}% a year (base rate {L.baseRate}% + {L.margin}%) from {L.afterDays} days after the invoice date{L.compensation ? ', plus a fixed sum of £40, £70 or £100 once per invoice' : ''}, under the Late Payment of Commercial Debts (Interest) Act 1998.</p>}
      </div>
    </div>
  );
}

export function DocFooter({ l, manufacture }: { l: LabState; manufacture?: boolean }) {
  const b = l.business;
  return (
    <div className="pt-3 border-t border-[#F0EFF6] text-[10px] text-[#A0A0B0] leading-relaxed">
      {manufacture && <p className="text-[#717182] mb-1">Custom-made dental devices, made to the prescription of the named dentist under the UK Medical Devices Regulations 2002.</p>}
      <p>{b.name} · Company no. {b.companyNo}{b.vatRegistered ? ` · VAT ${b.vatNumber}` : ''} · {b.damas} · {b.mhra}</p>
    </div>
  );
}

function Frame({ children, tour, banner }: { children: ReactNode; tour?: string; banner?: ReactNode }) {
  return (
    <div data-tour={tour} className="bg-white border border-[#E0E0E6] rounded-xl shadow-sm max-w-3xl w-full min-w-0">
      {banner}
      <div className="p-4 sm:p-7 space-y-5 text-xs">{children}</div>
    </div>
  );
}

/** The invoice as the practice receives it. */
export function InvoiceDoc({ l, i, tour = 'invoice-doc' }: { l: LabState; i: Invoice; tour?: string }) {
  const vat = l.business.vatRegistered;
  const t = invoiceTotals(l, i);
  const ref = i.number ?? 'the invoice number';
  const dn = i.dentistId ? dentist(l, i.dentistId)?.name : undefined;
  const meta: [string, ReactNode][] = [['Invoice no.', i.number ?? 'Given when sent'], ['Issued', longD(i.issuedAt)], ['Due', <span key="d" className={i.dueAt && i.dueAt < l.today && owedOn(l, i) > 0 ? 'text-[#C62828]' : ''}>{longD(i.dueAt)}</span>]];
  const banner = i.status === 'void' ? <p className="px-5 pt-3 text-[11px] font-semibold text-[#C62828]">VOID{i.reissuedAs ? `: reissued as ${l.invoices.find(x => x.id === i.reissuedAs)?.number ?? 'a new invoice (not sent yet)'}` : ''}</p>
    : !i.number ? <p className="px-5 pt-3 text-[11px] font-semibold text-[#B45309]">Preview: this is how it will look when sent</p> : null;
  return (
    <Frame tour={tour} banner={banner}>
      <Letterhead l={l} title={i.late ? 'Invoice: late payment charges' : vat ? 'Tax invoice' : 'Invoice'} meta={meta} />
      <div className="grid sm:grid-cols-2 gap-4">
        <BillTo l={l} payer={i.payer} practiceId={i.practiceId} />
        <div className="text-[11px] text-[#5A5568] leading-relaxed">
          <p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold">For</p>
          <p className="text-[#030213] font-medium">{i.late ? 'Late payment charges' : i.monthEnd ? `Work shipped in ${monthName(i.monthEnd)}` : 'Work shipped'}</p>
          {dn && <p>Prescribing dentist: {dn}</p>}
          {i.payer.type !== 'practice' && <p>Work done at {practice(l, i.practiceId)?.name}</p>}
        </div>
      </div>
      <div className="border border-[#F0EFF6] rounded-lg overflow-x-auto">
        <table className="w-full min-w-[520px]">
          <thead><tr className="text-[10px] uppercase tracking-wide text-[#717182] bg-[#F8F9FC]">
            <th className="text-left px-3 py-2">Case · patient</th><th className="text-left px-3 py-2">Item</th><th className="text-right px-3 py-2">Qty</th><th className="text-right px-3 py-2">Price</th>{vat && <th className="text-right px-3 py-2">VAT</th>}<th className="text-right px-3 py-2">Amount</th>
          </tr></thead>
          <tbody>{i.lines.map((x, k) => {
            const teeth = x.lineId ? lineOf(l, x.lineId)?.ln.teeth : undefined;
            return (
              <tr key={k} className="border-t border-[#F0EFF6] align-top">
                <td className="px-3 py-2 text-[#5A5568]">{x.caseNo ? <><span className="font-medium text-[#030213]">{x.caseNo}</span>{x.patient && <span className="block">{x.patient}</span>}{x.dentist && <span className="block text-[#A0A0B0]">{x.dentist}</span>}</> : '—'}</td>
                <td className="px-3 py-2 text-[#030213]">{x.desc}{(teeth || x.stage || x.kind === 'NHS') && <span className="block text-[#717182]">{[teeth && `Teeth ${teeth}`, x.stage, x.kind === 'NHS' && 'NHS'].filter(Boolean).join(' · ')}</span>}</td>
                <td className="px-3 py-2 text-right tabular-nums">{x.qty}</td>
                <td className="px-3 py-2 text-right tabular-nums">{gbp(x.unit)}</td>
                {vat && <td className="px-3 py-2 text-right text-[#717182]">{vatLabel(l, x.vat)}</td>}
                <td className="px-3 py-2 text-right tabular-nums font-medium">{gbp(x.qty * x.unit)}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div className="flex justify-end">
        <table className="text-xs min-w-[220px]"><tbody>
          <tr><td className="py-0.5 pr-6 text-[#717182]">Subtotal</td><td className="text-right tabular-nums">{gbp(t.sub)}</td></tr>
          {t.discount > 0 && <tr><td className="py-0.5 pr-6 text-[#717182]">Discount{i.discount?.reason ? ` (${i.discount.reason})` : ''}</td><td className="text-right tabular-nums">−{gbp(t.discount)}</td></tr>}
          {vat && <tr><td className="py-0.5 pr-6 text-[#717182]">VAT</td><td className="text-right tabular-nums">{gbp(t.vat)}</td></tr>}
          <tr className="border-t border-[#030213]"><td className="pt-1.5 pr-6 font-semibold">Total</td><td className="pt-1.5 text-right tabular-nums font-semibold">{gbp(t.total)}</td></tr>
          {i.paid > 0 && <tr><td className="py-0.5 pr-6 text-[#717182]">Paid</td><td className="text-right tabular-nums">−{gbp(i.paid)}</td></tr>}
          {i.credited > 0 && <tr><td className="py-0.5 pr-6 text-[#717182]">Credited</td><td className="text-right tabular-nums">−{gbp(i.credited)}</td></tr>}
          {(i.paid > 0 || i.credited > 0) && <tr><td className="py-0.5 pr-6 font-semibold">Left to pay</td><td className="text-right tabular-nums font-semibold">{gbp(owedOn(l, i))}</td></tr>}
        </tbody></table>
      </div>
      {!vat && <p className="text-[11px] text-[#717182]">{l.business.name} is not VAT registered. No VAT is charged.</p>}
      {i.note && <p className="text-[#5A5568]"><span className="font-medium text-[#030213]">Note:</span> {i.note}</p>}
      <PayBox l={l} reference={ref} due={i.dueAt} practiceId={i.practiceId} />
      <DocFooter l={l} manufacture={i.lines.some(x => x.caseNo)} />
    </Frame>
  );
}

const APPLY: Record<CreditNote['apply'], string> = { invoice: 'Taken off the invoice', credit: 'Left as credit on the account', refund: 'Refunded' };
export function CreditNoteDoc({ l, cn }: { l: LabState; cn: CreditNote }) {
  const vat = l.business.vatRegistered;
  const inv = cn.invoiceId ? l.invoices.find(i => i.id === cn.invoiceId) : null;
  const net = cn.lines.reduce((n, x) => n + x.qty * x.price, 0);
  return (
    <Frame tour="credit-note-doc">
      <Letterhead l={l} title="Credit note" meta={[['Credit note no.', cn.number], ['Date', longD(cn.at)], ['Against', inv?.number ?? 'The account']]} />
      <BillTo l={l} payer={cn.payer} practiceId={cn.practiceId || inv?.practiceId || ''} label="Credit to" />
      <div className="border border-[#F0EFF6] rounded-lg overflow-x-auto">
        <table className="w-full min-w-[420px]">
          <thead><tr className="text-[10px] uppercase tracking-wide text-[#717182] bg-[#F8F9FC]"><th className="text-left px-3 py-2">Item</th><th className="text-right px-3 py-2">Qty</th><th className="text-right px-3 py-2">Price</th>{vat && <th className="text-right px-3 py-2">VAT</th>}<th className="text-right px-3 py-2">Amount</th></tr></thead>
          <tbody>{cn.lines.map((x, k) => <tr key={k} className="border-t border-[#F0EFF6]"><td className="px-3 py-2">{x.desc}</td><td className="px-3 py-2 text-right">{x.qty}</td><td className="px-3 py-2 text-right tabular-nums">{gbp(x.price)}</td>{vat && <td className="px-3 py-2 text-right text-[#717182]">{vatLabel(l, x.vat)}</td>}<td className="px-3 py-2 text-right tabular-nums">{gbp(x.qty * x.price)}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap justify-between gap-3">
        <p className="text-[#5A5568]">Reason: <span className="text-[#030213] font-medium">{cn.reason}</span><br />{APPLY[cn.apply]}.</p>
        <table className="text-xs min-w-[200px]"><tbody>
          {vat && <tr><td className="pr-6 text-[#717182]">Net</td><td className="text-right tabular-nums">{gbp(net)}</td></tr>}
          {vat && <tr><td className="pr-6 text-[#717182]">VAT</td><td className="text-right tabular-nums">{gbp(cn.total - net)}</td></tr>}
          <tr className="border-t border-[#030213]"><td className="pt-1 pr-6 font-semibold">Total credit</td><td className="pt-1 text-right tabular-nums font-semibold">{gbp(cn.total)}</td></tr>
        </tbody></table>
      </div>
      <DocFooter l={l} />
    </Frame>
  );
}

/** The statement: balance from before, every movement with its case, running balance, ageing, how to pay. */
export function StatementDoc({ l, st }: { l: LabState; st: Statement }) {
  const replaces = st.replaces ? l.statements.find(x => x.number === st.replaces) : null;
  const practiceId = st.payer.type === 'practice' ? st.payer.id : l.invoices.find(i => i.payer.type === st.payer.type && i.payer.id === st.payer.id)?.practiceId ?? '';
  const dn = st.dentistId ? dentist(l, st.dentistId)?.name : undefined;
  const showDentist = !st.dentistId && st.rows.some(r => r.dentist);
  const banner = st.status === 'replaced'
    ? <p className="px-5 pt-3 text-[11px] font-semibold text-[#C62828]">Replaced by {st.replacedBy}. Kept on file; not the current statement.</p>
    : replaces ? <p className="px-5 pt-3 text-[11px] font-semibold text-[#1565C0]">This replaces {replaces.number}, sent {fmtD(replaces.at)}. Reason: {st.reason}</p> : null;
  return (
    <Frame tour="statement-doc" banner={banner}>
      <Letterhead l={l} title={st.kind === 'month-to-date' ? 'Statement (month to date)' : 'Statement'} meta={[['Statement no.', st.number || 'Not numbered yet'], ['Period', `${fmtD(st.from)} – ${longD(st.to)}`], ['Date', longD(st.at)]]} />
      <BillTo l={l} payer={st.payer} practiceId={practiceId} label="Account" what="statements" attention={dn} />
      <div className="border border-[#F0EFF6] rounded-lg overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead><tr className="text-[10px] uppercase tracking-wide text-[#717182] bg-[#F8F9FC]">
            <th className="text-left px-3 py-2">Date</th><th className="text-left px-3 py-2">Ref</th><th className="text-left px-3 py-2">Details</th>{showDentist && <th className="text-left px-3 py-2">Dentist</th>}<th className="text-right px-3 py-2">Charged</th><th className="text-right px-3 py-2">Paid / credited</th><th className="text-right px-3 py-2">Balance</th>
          </tr></thead>
          <tbody>
            <tr className="border-t border-[#F0EFF6] bg-[#FCFCFE]"><td className="px-3 py-2">{fmtD(st.from)}</td><td className="px-3 py-2" /><td className="px-3 py-2 font-medium" colSpan={showDentist ? 2 : 1}>Balance brought forward</td><td /><td /><td className="px-3 py-2 text-right tabular-nums font-medium">{gbp(st.opening)}</td></tr>
            {st.rows.map((r, k) => (
              <tr key={k} className="border-t border-[#F0EFF6] align-top">
                <td className="px-3 py-2 whitespace-nowrap">{fmtD(r.date)}</td><td className="px-3 py-2 font-medium whitespace-nowrap">{r.ref}</td>
                <td className="px-3 py-2 text-[#5A5568]">{r.desc}{r.caseRef && <span className="block text-[#A0A0B0]">{r.caseRef}</span>}</td>
                {showDentist && <td className="px-3 py-2 text-[#5A5568]">{r.dentist ?? ''}</td>}
                <td className="px-3 py-2 text-right tabular-nums">{r.debit ? gbp(r.debit) : ''}</td><td className="px-3 py-2 text-right tabular-nums">{r.credit ? gbp(r.credit) : ''}</td><td className="px-3 py-2 text-right tabular-nums">{gbp(r.balance)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-[#030213]"><td className="px-3 py-2 font-semibold" colSpan={showDentist ? 6 : 5}>{st.closing < 0 ? `In credit on ${fmtD(st.to)} (used on the next invoice)` : `Balance owed on ${fmtD(st.to)}`}</td><td className="px-3 py-2 text-right tabular-nums font-semibold">{gbp(st.closing)}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {([['Not due yet', st.aged.current], ['1–30 days late', st.aged.d30], ['31–60 days late', st.aged.d60], ['Over 60 days late', st.aged.d90]] as const).map(([k, v]) => (
          <div key={k} className={`rounded-lg border px-3 py-2 ${v > 0 && k !== 'Not due yet' ? 'border-[#FECACA] bg-[#FEF2F2]' : 'border-[#F0EFF6] bg-[#F8F9FC]'}`}><p className="text-[10px] text-[#717182]">{k}</p><p className="text-sm font-semibold tabular-nums">{gbp(v)}</p></div>
        ))}
      </div>
      <PayBox l={l} reference={payerName(l, st.payer).toUpperCase().slice(0, 18)} practiceId={practiceId || undefined} />
      <DocFooter l={l} />
    </Frame>
  );
}
