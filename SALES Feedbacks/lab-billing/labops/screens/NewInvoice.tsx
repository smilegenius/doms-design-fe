import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Send, Trash2 } from 'lucide-react';
import type { LabState, Payer, VatCode } from '../model';
import { newInvoice, sendInvoice, useLab, useViewer } from '../store';
import { canSee, gbp, owedBy, payerName, priceFor, r2, vatRate } from '../engine';
import { btn, btnPrimary, Field, input, inputSm, PageTitle, Panel, Pill, url, Warn } from '../kit';
import { accountNo, deliveryOf, DELIVERY, termsOf, termsText } from './compat';

// ── New invoice on an account (not from a case) ─────────────────────────────
// For a practice, or a dentist who pays their own bills. Typed lines, priced
// from the payer's lists when you pick a product. Send now (gets the next
// number and goes to Xero) or Save as draft (it waits in Invoices › Drafts).

interface Row { key: string; productId: string; desc: string; qty: number; price: number; vat: VatCode }
type Choice = { payer: Payer; practiceId: string; dentistId?: string; label: string; acc: string | null };

export function payerChoices(l: LabState): Choice[] {
  const out: Choice[] = l.practices.map(p => ({ payer: { type: 'practice' as const, id: p.id }, practiceId: p.id, label: p.name, acc: accountNo(p) }));
  for (const k of l.links.filter(x => x.payer === 'dentist')) {
    const d = l.dentists.find(x => x.id === k.dentistId); const p = l.practices.find(x => x.id === k.practiceId);
    if (d && p && !d.duplicateOf && !out.some(o => o.payer.type === 'dentist' && o.payer.id === d.id)) out.push({ payer: { type: 'dentist', id: d.id }, practiceId: p.id, dentistId: d.id, label: `${d.name} (pays their own bills, ${p.name})`, acc: accountNo(d) });
  }
  return out;
}
const keyOf = (c: Choice) => `${c.payer.type}:${c.payer.id}`;

export default function NewInvoice() {
  const l = useLab(); const v = useViewer();
  const navigate = useNavigate();
  const { search } = useLocation();
  const choices = useMemo(() => payerChoices(l), [l]);
  const [who, setWho] = useState(() => new URLSearchParams(search).get('payer') ?? '');
  const [rows, setRows] = useState<Row[]>([{ key: 'r0', productId: '', desc: '', qty: 1, price: 0, vat: 'exempt' }]);
  const [note, setNote] = useState('');
  const [done, setDone] = useState<{ id: string; number: string | null; sent: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!canSee(v, 'editDraft')) return <Warn>New invoices are for Admin and Accounts.</Warn>;
  const c = choices.find(x => keyOf(x) === who);
  const acct = c ? (c.payer.type === 'practice' ? l.practices.find(p => p.id === c.payer.id) : l.dentists.find(d => d.id === c.payer.id)) : undefined;
  const firstDentist = c ? c.dentistId ?? l.links.find(k => k.practiceId === c.practiceId)?.dentistId ?? '' : '';
  const pick = (k: number, productId: string) => {
    const p = l.products.find(x => x.id === productId);
    let price = p?.price ?? 0;
    if (p && c && firstDentist) { try { price = priceFor(l, { productId, practiceId: c.practiceId, dentistId: firstDentist, kind: 'Private', payer: c.payer }).unit; } catch { /* main price */ } }
    setRows(rs => rs.map((r, j) => (j === k ? { ...r, productId, desc: p?.name ?? r.desc, price, vat: p?.vat ?? r.vat } : r)));
  };
  const set = (k: number, patch: Partial<Row>) => setRows(rs => rs.map((r, j) => (j === k ? { ...r, ...patch } : r)));
  const net = r2(rows.reduce((n, r) => n + r.qty * r.price, 0));
  const vat = r2(rows.reduce((n, r) => n + r.qty * r.price * vatRate(l, r.vat) / 100, 0));
  const valid = !!c && rows.some(r => r.desc.trim() && r.qty > 0) && rows.every(r => !r.desc.trim() || r.price >= 0);
  const nextNo = `${l.business.prefixes.inv}${l.business.next.inv}`;
  const go = (send: boolean) => {
    if (!c) return;
    const lines = rows.filter(r => r.desc.trim() && r.qty > 0).map(r => ({ desc: r.desc.trim(), qty: r.qty, price: r.price, vat: r.vat, productId: r.productId || undefined }));
    const id = newInvoice({ payer: c.payer, practiceId: c.practiceId, dentistId: c.dentistId, lines, note: note.trim() || undefined });
    if (!id) { setErr('Couldn’t make the invoice.'); return; }
    const number = send ? sendInvoice(id) : null;
    if (send && !number) { setErr('Saved as a draft, but it couldn’t be sent. Open it from Invoices › Drafts.'); return; }
    setDone({ id, number, sent: send });
  };
  if (done) {
    return (
      <div className="space-y-4 max-w-3xl">
        <Warn tone="blue" action={{ label: 'Open the invoice', onClick: () => navigate(url.invoice(done.id)) }}>{done.sent ? `Sent as ${done.number}. ${l.xero.connected ? 'Posted to Xero' : 'Waiting in the Xero queue (not connected)'}.` : 'Saved as a draft. It waits in Invoices › Drafts until someone sends it.'}</Warn>
        <div className="flex gap-2"><button className={btn} onClick={() => { setDone(null); setRows([{ key: 'r0', productId: '', desc: '', qty: 1, price: 0, vat: 'exempt' }]); setNote(''); }}>Make another</button><button className={btn} onClick={() => navigate(url.invoices(done.sent ? 'sent' : 'drafts'))}>Back to invoices</button></div>
      </div>
    );
  }
  return (
    <div data-tour="new-invoice" className="space-y-4 max-w-4xl min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(-1)}><ArrowLeft className="w-3.5 h-3.5" /> Back</button>
      <PageTitle title="New invoice" sub="For work not on a case: a consultation, a model, a charge you agreed. Most invoices come from cases at ship; use this for the rest." />
      <Panel title="Who pays">
        <div className="p-4 space-y-3">
          <Field label="Account" hint="Practices, and dentists who pay their own bills. The account number prints on the invoice.">
            <select data-tour="invoice-payer" className={input} value={who} onChange={e => setWho(e.target.value)}>
              <option value="">Choose an account…</option>
              {choices.map(x => <option key={keyOf(x)} value={keyOf(x)}>{x.acc ? `${x.acc} · ` : ''}{x.label}</option>)}
            </select>
          </Field>
          {c && (
            <div className="flex flex-wrap gap-2 text-[11px] text-[#5A5568]">
              {c.acc && <Pill tone="gray">Account {c.acc}</Pill>}
              <Pill tone="blue">Terms: {termsText(termsOf(acct), typeof l.business.terms === 'number' ? l.business.terms : 30)}</Pill>
              <Pill tone="gray">{DELIVERY[deliveryOf(acct).mode]}{deliveryOf(acct).printWithCase ? ' · prints with case' : ''}</Pill>
              <Pill tone={owedBy(l, c.payer) > 0 ? 'amber' : 'green'}>Owes {gbp(owedBy(l, c.payer))}</Pill>
              {(acct as { credit?: number } | undefined)?.credit ? <Pill tone="purple">Credit {gbp((acct as { credit: number }).credit)} used first</Pill> : null}
            </div>
          )}
        </div>
      </Panel>
      <Panel title="Lines" sub={c ? `Prices come from ${payerName(l, c.payer)}’s lists when you pick a product. Type over any price.` : 'Choose who pays first, so prices come from their lists.'}>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px]">
          <thead><tr><th className="px-3 py-2 text-left text-[11px] font-semibold text-[#717182]">Product or description</th><th className="px-3 py-2 text-right text-[11px] font-semibold text-[#717182] w-16">Qty</th><th className="px-3 py-2 text-right text-[11px] font-semibold text-[#717182] w-28">Price</th><th className="px-3 py-2 text-left text-[11px] font-semibold text-[#717182] w-28">VAT</th><th className="w-8" /></tr></thead>
          <tbody>{rows.map((r, k) => (
            <tr key={r.key} className="border-t border-[#F0EFF6] align-top">
              <td className="px-3 py-2 space-y-1">
                <select className={inputSm} value={r.productId} onChange={e => pick(k, e.target.value)} disabled={!c}><option value="">Typed line (no product)</option>{l.products.filter(p => !p.archived).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                <input className={inputSm} placeholder="Description on the invoice" value={r.desc} onChange={e => set(k, { desc: e.target.value })} />
              </td>
              <td className="px-3 py-2"><input type="number" min={1} className={`${inputSm} text-right`} value={r.qty} onChange={e => set(k, { qty: Math.max(0, Number(e.target.value)) })} /></td>
              <td className="px-3 py-2"><input type="number" min={0} step="0.01" className={`${inputSm} text-right`} value={r.price} onChange={e => set(k, { price: Number(e.target.value) })} /></td>
              <td className="px-3 py-2"><select className={inputSm} value={r.vat} onChange={e => set(k, { vat: e.target.value as VatCode })}><option value="exempt">Exempt</option><option value="standard">Standard</option><option value="outside">Outside scope</option></select></td>
              <td className="px-1 py-2">{rows.length > 1 && <button aria-label="Remove line" className="p-1 text-[#A0A0B0] hover:text-[#C62828]" onClick={() => setRows(rs => rs.filter((_, j) => j !== k))}><Trash2 className="w-3.5 h-3.5" /></button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-t border-[#F0EFF6]">
          <button className={btn} onClick={() => setRows(rs => [...rs, { key: `r${Date.now()}`, productId: '', desc: '', qty: 1, price: 0, vat: 'exempt' }])}><Plus className="w-3.5 h-3.5" /> Add a line</button>
          <span className="ml-auto text-xs text-[#717182]">Net {gbp(net)}{vat ? ` · VAT ${gbp(vat)}` : ''} · </span><span className="text-sm font-semibold tabular-nums">{gbp(r2(net + vat))}</span>
        </div>
      </Panel>
      <Panel title="Note on the invoice (optional)"><div className="p-4"><input className={input} placeholder="e.g. Study models for Mrs Patel, agreed on the phone" value={note} onChange={e => setNote(e.target.value)} /></div></Panel>
      {net === 0 && valid && <Warn tone="blue">This is a £0 invoice. It’s kept for the record and stays out of Xero unless “Send £0 invoices to Xero” is on.</Warn>}
      {err && <Warn tone="red">{err}</Warn>}
      <div className="flex flex-wrap items-center gap-2">
        <button data-tour="send-now" className={btnPrimary} disabled={!valid || !canSee(v, 'send')} onClick={() => go(true)}><Send className="w-3.5 h-3.5" /> Send now as {nextNo}</button>
        <button data-tour="save-draft" className={btn} disabled={!valid} onClick={() => go(false)}>Save as draft</button>
        {!c && <span className="text-[11px] text-[#A0A0B0]">Choose who pays to continue.</span>}
      </div>
    </div>
  );
}
