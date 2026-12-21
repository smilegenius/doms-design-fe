import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { FileMinus, X } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { fmtDate, fmtShort, round2 } from '../format';
import { btn, btnPrimary, inputSm, Seg, td, th } from '../ui';
import { account, accountName, createAccountCredit, createCreditNote, creditable, dentistsOf, owedBy, owedOn, sendTo, total, type CreditNote, type Invoice, type V3State } from './store';
import { BillTo, DocFooter, Letterhead } from './Doc';
import { Section, gbp, invoiceUrl } from './bits';
import { VAT_RATES } from './Editor';

// ── Credit notes ─────────────────────────────────────────────────────────────
// As in Xero or QuickBooks: a sent invoice never changes. To give money back,
// raise a credit note against it: the whole invoice, some lines (or part of a
// line), or an amount; a reason; and where the credit goes: off this invoice,
// kept on the account for the next ones, or refunded. It gets its own number,
// is emailed and posted to Xero, and shows on the statement.

export const REASONS = ['Remake (our fault)', 'Price error', 'Not fitted / returned', 'Case cancelled', 'Goodwill', 'Other'];

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#030213]/30" onClick={onClose} />
      <div className={`relative bg-white rounded-xl shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#F0EFF6]"><h3 className="text-base font-semibold text-[#030213]">{title}</h3><button onClick={onClose} className="text-[#A0A0B0] hover:text-[#030213]"><X className="w-4 h-4" /></button></div>
        <div className="px-5 py-4 overflow-y-auto space-y-4 text-xs">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-[#F0EFF6] flex flex-wrap items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function CreditNoteModal({ s, i, onClose }: { s: V3State; i: Invoice; onClose: () => void }) {
  const { toast } = useToast();
  const max = creditable(s, i);
  const owed = owedOn(i);
  const [what, setWhat] = useState<'whole' | 'lines' | 'amount'>('lines');
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [vat, setVat] = useState(0);
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const [apply, setApply] = useState<CreditNote['apply']>(owed > 0 ? 'invoice' : 'credit');
  const acc = account(s, i.accountId);
  const whole = max >= total(i) - 0.004 && !i.discount;
  const lines: CreditNote['lines'] =
    what === 'whole' ? (whole ? i.lines.map(l => ({ desc: l.desc, qty: l.qty, price: l.price, vat: l.vat })) : [{ desc: `Balance of ${i.number}`, qty: 1, price: max, vat: 0 }])
      : what === 'lines' ? i.lines.filter(l => picked[l.id]).map(l => ({ desc: l.desc, qty: picked[l.id], price: l.price, vat: l.vat }))
        : Number(amount) > 0 ? [{ desc: desc.trim() || reason, qty: 1, price: Number(amount), vat }] : [];
  const sum = round2(lines.reduce((n, l) => n + l.qty * l.price * (1 + l.vat / 100), 0));
  const tooMuch = sum > max + 0.004;
  const nextNo = `CN-${String(s.nextCn).padStart(4, '0')}`;
  const go = () => {
    const n = createCreditNote({ invoiceId: i.id, lines, reason, note: note.trim(), apply });
    if (n) { toast.success(`${n} for ${gbp(sum)} created, emailed to ${sendTo(acc, 'invoices')[0] ?? 'the practice'} and posted to Xero`); onClose(); }
  };
  return (
    <Modal
      title={`Credit note against ${i.number}`}
      onClose={onClose}
      footer={<>
        <span className="mr-auto text-[#717182]">{nextNo} · <span className={`font-semibold ${tooMuch ? 'text-[#C62828]' : 'text-[#030213]'}`}>{gbp(sum)}</span>{tooMuch && ` is more than the ${gbp(max)} left to credit`}</span>
        <button className={btn} onClick={onClose}>Cancel</button>
        <button className={btnPrimary} disabled={!sum || tooMuch} onClick={go}><FileMinus className="w-3.5 h-3.5" /> Create credit note</button>
      </>}
    >
      <p className="text-[#5A5568]">{accountName(s, i.accountId)} · {i.patient} · {i.dentist} · invoice total {gbp(total(i))}{max < total(i) ? `, ${gbp(max)} left to credit` : ''}{i.paid ? `, ${gbp(i.paid)} paid` : ''}</p>
      <div>
        <p className="font-medium text-[#030213] mb-1.5">What are you crediting?</p>
        <Seg value={what} onChange={setWhat} options={[{ value: 'lines', label: 'Some lines' }, { value: 'whole', label: 'The whole invoice' }, { value: 'amount', label: 'An amount' }]} />
      </div>
      {what === 'lines' && (
        <table className="w-full border border-[#F0EFF6] rounded-lg">
          <thead><tr><th className={`${th} w-8`} /><th className={th}>Line</th><th className={`${th} text-right`}>Qty to credit</th><th className={`${th} text-right`}>Price</th><th className={`${th} text-right`}>Credit</th></tr></thead>
          <tbody>{i.lines.map(l => {
            const on = picked[l.id] != null;
            return (
              <tr key={l.id}>
                <td className={td}><input type="checkbox" className="accent-[#4D8EF7]" checked={on} onChange={() => setPicked(p => { const n = { ...p }; if (on) delete n[l.id]; else n[l.id] = l.qty; return n; })} /></td>
                <td className={td}>{l.desc}{l.vat ? <span className="text-[#A0A0B0]"> · {l.vat}% VAT</span> : null}</td>
                <td className={`${td} text-right`}><input type="number" min={1} max={l.qty} disabled={!on} value={picked[l.id] ?? l.qty} onChange={e => setPicked(p => ({ ...p, [l.id]: Math.min(l.qty, Math.max(1, Number(e.target.value))) }))} className={`${inputSm} w-14 text-right`} /> <span className="text-[#A0A0B0]">of {l.qty}</span></td>
                <td className={`${td} text-right tabular-nums`}>{gbp(l.price)}</td>
                <td className={`${td} text-right tabular-nums`}>{on ? gbp(picked[l.id] * l.price * (1 + l.vat / 100)) : '—'}</td>
              </tr>
            );
          })}</tbody>
        </table>
      )}
      {what === 'whole' && <p className="px-3 py-2 rounded-lg bg-[#F8F9FC] text-[#5A5568]">{whole ? `Every line, ${gbp(sum)}. The invoice becomes Credited once nothing is owed.` : `What's left to credit on ${i.number}: ${gbp(max)} (earlier credit notes already took the rest).`}</p>}
      {what === 'amount' && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Description, e.g. Partial refund for shade issue" className={`${inputSm} flex-1 min-w-[220px]`} />
          <input type="number" min={0} value={amount} onChange={e => setAmount(e.target.value)} placeholder="£ amount" className={`${inputSm} w-24`} />
          <select value={vat} onChange={e => setVat(Number(e.target.value))} className={inputSm}>{VAT_RATES.map(r => <option key={r} value={r}>{r ? `+ ${r}% VAT` : 'No VAT'}</option>)}</select>
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block"><span className="font-medium text-[#030213]">Reason</span><select value={reason} onChange={e => setReason(e.target.value)} className={`${inputSm} w-full mt-1`}>{REASONS.map(r => <option key={r}>{r}</option>)}</select></label>
        <label className="block"><span className="font-medium text-[#030213]">Note on the credit note <span className="font-normal text-[#A0A0B0]">(optional)</span></span><input value={note} onChange={e => setNote(e.target.value)} className={`${inputSm} w-full mt-1`} placeholder="e.g. Sorry about the shade" /></label>
      </div>
      <div>
        <p className="font-medium text-[#030213] mb-1.5">Where does the credit go?</p>
        {([
          ['invoice', `Take it off ${i.number}`, owed > 0 ? `${gbp(owed)} owed now${sum > owed ? `; the ${gbp(sum - owed)} over stays as credit on the account` : ''}` : 'Nothing is owed on it, so it would stay as account credit', owed <= 0],
          ['credit', `Keep it as credit on ${acc?.name}`, 'Used against their next invoices when payments are allocated', false],
          ['refund', 'Refund it to them', i.paid ? `They paid ${gbp(i.paid)}. Recorded as paid back by bank transfer` : 'Money paid back by bank transfer', false],
        ] as const).map(([v, label, help, off]) => (
          <label key={v} className={`flex items-start gap-2 px-3 py-2 rounded-lg border mb-1.5 cursor-pointer ${apply === v ? 'border-[#4D8EF7] bg-[#F5F9FF]' : 'border-[#E0E0E6]'} ${off ? 'opacity-50' : ''}`}>
            <input type="radio" className="mt-0.5 accent-[#4D8EF7]" disabled={off} checked={apply === v} onChange={() => setApply(v)} />
            <span><span className="font-medium text-[#030213]">{label}</span><span className="block text-[#717182]">{help}</span></span>
          </label>
        ))}
      </div>
    </Modal>
  );
}

/** A credit note on the account: for the whole practice or one dentist, not tied to one invoice. */
export function AccountCreditModal({ s, accountId, dentist: d0, onClose }: { s: V3State; accountId: string; dentist?: string | null; onClose: () => void }) {
  const { toast } = useToast();
  const acc = account(s, accountId);
  const ds = dentistsOf(s, accountId);
  const [who, setWho] = useState<string>(d0 ?? '');
  const [rows, setRows] = useState([{ desc: '', amount: '', vat: 0 }]);
  const [reason, setReason] = useState('Goodwill');
  const [note, setNote] = useState('');
  const [apply, setApply] = useState<'credit' | 'refund'>('credit');
  const lines: CreditNote['lines'] = rows.filter(r => Number(r.amount) > 0).map(r => ({ desc: r.desc.trim() || reason, qty: 1, price: Number(r.amount), vat: r.vat }));
  const sum = round2(lines.reduce((n, l) => n + l.price * (1 + l.vat / 100), 0));
  const set = (k: number, patch: Partial<(typeof rows)[number]>) => setRows(r => r.map((x, j) => (j === k ? { ...x, ...patch } : x)));
  const go = () => {
    const n = createAccountCredit({ accountId, dentist: who || null, lines, reason, note: note.trim(), apply });
    if (n) { toast.success(`${n} for ${gbp(sum)} ${apply === 'credit' ? `added as credit on ${acc?.name}` : 'recorded as a refund'}, emailed and posted to Xero`); onClose(); }
  };
  return (
    <Modal title={`Credit note for ${acc?.name}`} onClose={onClose} wide footer={<>
      <span className="mr-auto text-[#717182]">CN-{String(s.nextCn).padStart(4, '0')} · <span className="font-semibold text-[#030213]">{gbp(sum)}</span></span>
      <button className={btn} onClick={onClose}>Cancel</button>
      <button className={btnPrimary} disabled={!sum} onClick={go}><FileMinus className="w-3.5 h-3.5" /> Create credit note</button>
    </>}>
      <p className="text-[#5A5568]">Not tied to one invoice: a goodwill gesture, a rebate, an agreed refund. {acc?.name} owes {gbp(owedBy(s, accountId))}{acc?.credit ? ` and has ${gbp(acc.credit)} credit already` : ''}. To credit a specific invoice, open it and choose Credit note.</p>
      <div>
        <p className="font-medium text-[#030213] mb-1.5">For</p>
        <div className="flex flex-wrap gap-1.5">
          {['', ...ds].map(d => <button key={d || 'all'} onClick={() => setWho(d)} className={`px-2.5 py-1 rounded-lg border ${who === d ? 'border-[#4D8EF7] bg-[#F5F9FF] text-[#1565C0] font-semibold' : 'border-[#E0E0E6] text-[#5A5568]'}`}>{d || 'Whole account'}</button>)}
        </div>
        {who && <p className="text-[#717182] mt-1">Shows on {who}'s statement and in their breakdown on the account.</p>}
      </div>
      <div className="space-y-1.5">
        {rows.map((r, k) => (
          <div key={k} className="flex flex-wrap items-center gap-2">
            <input value={r.desc} onChange={e => set(k, { desc: e.target.value })} placeholder="Description, e.g. Rebate for Q3 volume" className={`${inputSm} flex-1 min-w-[220px]`} />
            <input type="number" min={0} value={r.amount} onChange={e => set(k, { amount: e.target.value })} placeholder="£ amount" className={`${inputSm} w-24`} />
            <select value={r.vat} onChange={e => set(k, { vat: Number(e.target.value) })} className={inputSm}>{VAT_RATES.map(v => <option key={v} value={v}>{v ? `+ ${v}% VAT` : 'No VAT'}</option>)}</select>
          </div>
        ))}
        <button className="text-[11px] font-semibold text-[#4D8EF7] hover:underline" onClick={() => setRows(r => [...r, { desc: '', amount: '', vat: 0 }])}>+ Another line</button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block"><span className="font-medium text-[#030213]">Reason</span><select value={reason} onChange={e => setReason(e.target.value)} className={`${inputSm} w-full mt-1`}>{[...REASONS, 'Volume rebate'].map(r => <option key={r}>{r}</option>)}</select></label>
        <label className="block"><span className="font-medium text-[#030213]">Note on the credit note <span className="font-normal text-[#A0A0B0]">(optional)</span></span><input value={note} onChange={e => setNote(e.target.value)} className={`${inputSm} w-full mt-1`} /></label>
      </div>
      <div>
        <p className="font-medium text-[#030213] mb-1.5">Where does it go?</p>
        {([['credit', `Credit on ${acc?.name}'s account`, 'Used against their next invoices when payments are allocated'], ['refund', 'Refund it to them', 'Paid back by bank transfer']] as const).map(([v, label, help]) => (
          <label key={v} className={`flex items-start gap-2 px-3 py-2 rounded-lg border mb-1.5 cursor-pointer ${apply === v ? 'border-[#4D8EF7] bg-[#F5F9FF]' : 'border-[#E0E0E6]'}`}>
            <input type="radio" className="mt-0.5 accent-[#4D8EF7]" checked={apply === v} onChange={() => setApply(v)} />
            <span><span className="font-medium text-[#030213]">{label}</span><span className="block text-[#717182]">{help}</span></span>
          </label>
        ))}
      </div>
    </Modal>
  );
}

/** Credit notes raised against one invoice, under it. */
export function InvoiceCredits({ s, i }: { s: V3State; i: Invoice }) {
  const [open, setOpen] = useState<CreditNote | null>(null);
  const cns = s.creditNotes.filter(c => c.invoiceId === i.id);
  if (!cns.length) return null;
  return (
    <Section title="Credit notes" sub={`${gbp(cns.reduce((n, c) => n + c.total, 0))} credited against ${i.number}`}>
      <CnTable s={s} cns={cns} onOpen={setOpen} />
      {open && <CreditNoteDoc s={s} c={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}

export function CreditNotesList({ s, accountId }: { s: V3State; accountId?: string | null }) {
  const [open, setOpen] = useState<CreditNote | null>(null);
  const cns = s.creditNotes.filter(c => !accountId || c.accountId === accountId);
  return (
    <Section title="Credit notes" sub={`${cns.length} raised. Against an invoice (open it, Credit note) or on an account (account page, Credit note).`}>
      <CnTable s={s} cns={cns} onOpen={setOpen} showAccount={!accountId} />
      {open && <CreditNoteDoc s={s} c={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}

const APPLY: Record<CreditNote['apply'], string> = { invoice: 'Off the invoice', credit: 'Account credit', refund: 'Refunded' };
function CnTable({ s, cns, onOpen, showAccount }: { s: V3State; cns: CreditNote[]; onOpen: (c: CreditNote) => void; showAccount?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead><tr><th className={th}>Credit note</th><th className={th}>Date</th><th className={th}>Against</th>{showAccount && <th className={th}>Account</th>}<th className={th}>Reason</th><th className={th}>Went</th><th className={`${th} text-right`}>Amount</th></tr></thead>
        <tbody>
          {cns.map(c => { const inv = s.invoices.find(i => i.id === c.invoiceId); return (
            <tr key={c.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => onOpen(c)}>
              <td className={`${td} font-medium`}>{c.number}</td><td className={`${td} text-[#5A5568]`}>{fmtShort(c.at)}</td>
              <td className={td}>{inv ? <button className="text-[#4D8EF7] hover:underline" onClick={e => { e.stopPropagation(); navigate(invoiceUrl(inv.id)); }}>{inv.number}</button> : <span className="text-[#5A5568]">On account</span>} <span className="text-[#A0A0B0]">· {c.dentist || 'whole account'}</span></td>
              {showAccount && <td className={td}>{accountName(s, c.accountId)}</td>}
              <td className={`${td} text-[#5A5568]`}>{c.reason}</td><td className={`${td} text-[#5A5568]`}>{APPLY[c.apply]}</td>
              <td className={`${td} text-right tabular-nums text-[#B45309]`}>−{gbp(c.total)}</td>
            </tr>); })}
          {!cns.length && <tr><td colSpan={7} className="text-center text-xs text-[#A0A0B0] py-8">No credit notes.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function CreditNoteDoc({ s, c, onClose }: { s: V3State; c: CreditNote; onClose: () => void }) {
  const acc = account(s, c.accountId);
  const inv = c.invoiceId ? s.invoices.find(i => i.id === c.invoiceId) : undefined;
  const vat = round2(c.lines.reduce((n, l) => n + l.qty * l.price * l.vat / 100, 0));
  return (
    <Modal title={c.number} onClose={onClose} wide>
      <Letterhead s={s} title="Credit note" meta={[['Number', c.number], ['Date', fmtDate(c.at)], ['Against', inv?.number ?? 'Account']]} />
      <div className="grid sm:grid-cols-3 gap-4">
        <BillTo s={s} a={acc} dentist={c.dentist || undefined} label="To" />
        <div><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0]">Against</p><p className="text-[#030213]">{inv ? `${inv.number} · ${inv.patient}` : 'On account (no single invoice)'}</p><p className="text-[#717182]">{c.dentist || 'Whole account'}</p></div>
        <div><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0]">Reason</p><p className="text-[#030213]">{c.reason}</p><p className="text-[#717182]">{APPLY[c.apply]}</p></div>
      </div>
      <table className="w-full border border-[#F0EFF6] rounded-lg">
        <thead><tr><th className={th}>Description</th><th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Price</th><th className={`${th} text-right`}>VAT</th><th className={`${th} text-right`}>Amount</th></tr></thead>
        <tbody>
          {c.lines.map((l, k) => <tr key={k}><td className={td}>{l.desc}</td><td className={`${td} text-right`}>{l.qty}</td><td className={`${td} text-right tabular-nums`}>{gbp(l.price)}</td><td className={`${td} text-right`}>{l.vat ? `${l.vat}%` : '—'}</td><td className={`${td} text-right tabular-nums`}>{gbp(l.qty * l.price)}</td></tr>)}
          {vat > 0 && <tr><td colSpan={4} className="px-3 pt-2 text-right text-[#717182]">VAT</td><td className="px-3 pt-2 text-right tabular-nums">{gbp(vat)}</td></tr>}
          <tr><td colSpan={4} className="px-3 py-2.5 text-right text-[#717182]">Total credit</td><td className="px-3 py-2.5 text-right text-sm font-semibold tabular-nums">{gbp(c.total)}</td></tr>
        </tbody>
      </table>
      {c.note && <p className="text-[#5A5568]">Note: {c.note}</p>}
      <p className="text-[#717182]">{c.apply === 'invoice' ? `Taken off ${inv?.number}.` : c.apply === 'credit' ? `Kept as credit on ${acc?.name}'s account, used against their next invoices.` : 'Refunded by bank transfer.'} Posted to Xero as a credit note{c.apply === 'invoice' ? ` allocated to ${inv?.number}` : ''}.</p>
      <DocFooter s={s} />
    </Modal>
  );
}
