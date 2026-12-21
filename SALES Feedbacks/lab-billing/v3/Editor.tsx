import { useState } from 'react';
import { Pencil, Percent, Plus, Receipt, Trash2 } from 'lucide-react';
import { btn, btnPrimary, inputSm, Seg, td, th } from '../ui';
import {
  addCharge, addCustomLine, addLine, discountOf, lateFees, lateTotal, net, removeLine, setDiscount, setKind, setLineKind, setNote, setPayer, setPrice, setQty, setVat,
  subtotal, total, vatOf, type Invoice, type Kind, type V3State,
} from './store';
import { Section, gbp } from './bits';

// ── The invoice editor ───────────────────────────────────────────────────────
// Everything a lab adjusts on a case's invoice before it's sent: lines, qty and
// price (with a reason), services, extra charges (from the list or typed),
// a discount on the whole invoice or one line, VAT per line or for all lines,
// who pays, NHS or private, and a note. Used on the case page, in Billing and
// in the ship prompt.

export const VAT_RATES = [0, 5, 20];

export default function InvoiceEditor({ s, i, title = 'Billing', sub, tour = 'billing-panel', compact }: { s: V3State; i: Invoice; title?: string; sub?: string; tour?: string; compact?: boolean }) {
  const [menu, setMenu] = useState<'service' | 'charge' | 'vat' | null>(null);
  const [disc, setDisc] = useState(false);
  const [custom, setCustom] = useState(false);
  const main = i.lines.filter(l => !l.extra);
  const kind = main.length && main.every(l => l.kind === 'NHS') ? 'NHS' : main.length && main.every(l => l.kind === 'Private') ? 'Private' : 'Mixed';
  const fees = s.setup.late.on && s.setup.late.auto && !i.late ? lateFees(s, i.accountId) : [];
  return (
    <Section
      tour={tour}
      title={title}
      sub={sub ?? 'Priced the moment the scan arrived. Edit anything until it\'s sent.'}
      right={<>
        <label className="flex items-center gap-1.5 text-[11px] text-[#717182]">Who pays
          <select value={i.accountId} onChange={e => setPayer(i.id, e.target.value)} className={inputSm}>{s.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        </label>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#717182]" title="Sets every line; or choose per line in the table">All lines <Seg value={kind as Kind} options={[{ value: 'NHS', label: 'NHS' }, { value: 'Private', label: 'Private' }]} onChange={v => setKind(i.id, v)} />{kind === 'Mixed' && <span className="text-[#7C3AED] font-medium">mixed</span>}</span>
      </>}
    >
      <Lines s={s} i={i} editable compact={compact} />
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-[#F0EFF6]">
        <div className="relative">
          <button className={btn} onClick={() => setMenu(m => (m === 'service' ? null : 'service'))}><Plus className="w-3.5 h-3.5" /> Add service</button>
          {menu === 'service' && <Menu items={s.items.filter(x => !x.extra).map(x => ({ id: x.id, label: x.name }))} onPick={id => { addLine(i.id, id); setMenu(null); }} onClose={() => setMenu(null)} />}
        </div>
        <div className="relative" data-tour="add-charge">
          <button className={btn} onClick={() => setMenu(m => (m === 'charge' ? null : 'charge'))}><Plus className="w-3.5 h-3.5" /> Add charge</button>
          {menu === 'charge' && <Menu items={[...s.items.filter(x => x.extra).map(x => ({ id: x.id, label: `${x.name}, £${x.priv.toFixed(2)}${x.vat ? ` + ${x.vat}% VAT` : ''}` })), { id: '__custom', label: 'Another charge (type it)…' }]} onPick={id => { if (id === '__custom') setCustom(true); else addCharge(i.id, id); setMenu(null); }} onClose={() => setMenu(null)} />}
        </div>
        <button className={btn} onClick={() => setDisc(d => !d)}><Percent className="w-3.5 h-3.5" /> {i.discount ? 'Change discount' : 'Discount'}</button>
        {i.discount && <button className="text-[11px] text-[#C62828] hover:underline" onClick={() => setDiscount(i.id, null)}>Remove discount</button>}
        <div className="relative">
          <button className={btn} data-tour="vat" onClick={() => setMenu(m => (m === 'vat' ? null : 'vat'))}><Receipt className="w-3.5 h-3.5" /> VAT{vatOf(i) ? `: ${gbp(vatOf(i))}` : ''}</button>
          {menu === 'vat' && <Menu items={[{ id: '20', label: 'Add 20% VAT to every line' }, { id: '5', label: '5% on every line' }, { id: '0', label: 'No VAT (exempt: dental prostheses)' }]} onPick={id => { setVat(i.id, null, Number(id)); setMenu(null); }} onClose={() => setMenu(null)} />}
        </div>
        <span className="text-[11px] text-[#A0A0B0]">Or set VAT per line in the table.</span>
      </div>
      {fees.length > 0 && <p data-tour="late-preview" className="px-4 py-2 border-t border-[#F0EFF6] bg-[#FFFBEB] text-[11px] text-[#92400E]">When this is sent, {gbp(lateTotal(fees))} late payment charges are added automatically: {fees.length} overdue {fees.length === 1 ? 'invoice' : 'invoices'} on this account ({fees.map(f => f.inv.number).slice(0, 4).join(', ')}{fees.length > 4 ? '…' : ''}). Settings › Late payment.</p>}
      {custom && <CustomCharge i={i} onDone={() => setCustom(false)} />}
      {disc && <DiscountForm i={i} onDone={() => setDisc(false)} />}
      <div className="px-4 py-3 border-t border-[#F0EFF6]">
        <label className="block text-[11px] font-medium text-[#717182] mb-1">Note to the practice (printed on the invoice)</label>
        <textarea rows={2} defaultValue={i.note} onBlur={e => setNote(i.id, e.target.value)} placeholder="e.g. Shade A2 as discussed with Dr Shah" className="w-full px-3 py-2 rounded-lg border border-[#E0E0E6] text-xs focus:outline-none focus:border-[#4D8EF7] resize-none" />
      </div>
    </Section>
  );
}

export function Menu({ items, onPick, onClose }: { items: { id: string; label: string }[]; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute z-20 left-0 mt-1 w-72 bg-white border border-[#E0E0E6] rounded-lg shadow-lg py-1 max-h-72 overflow-y-auto">
        {items.map(x => <button key={x.id} onClick={() => onPick(x.id)} className="w-full text-left px-3 py-1.5 text-xs text-[#030213] hover:bg-[#F5F9FF]">{x.label}</button>)}
      </div>
    </>
  );
}

function CustomCharge({ i, onDone }: { i: Invoice; onDone: () => void }) {
  const [desc, setDesc] = useState('');
  const [price, setPrice2] = useState('');
  const [vat, setV] = useState(0);
  const v = Number(price);
  return (
    <div className="flex flex-wrap items-end gap-2 px-4 py-3 border-t border-[#F0EFF6] bg-[#F8F9FC]">
      <input autoFocus value={desc} onChange={e => setDesc(e.target.value)} placeholder="What for, e.g. Shade-matching visit" className={`${inputSm} flex-1 min-w-[200px]`} />
      <input type="number" min={0} value={price} onChange={e => setPrice2(e.target.value)} placeholder="£ amount" className={`${inputSm} w-24`} />
      <select value={vat} onChange={e => setV(Number(e.target.value))} className={inputSm}>{VAT_RATES.map(r => <option key={r} value={r}>{r ? `+ ${r}% VAT` : 'No VAT'}</option>)}</select>
      <button className={btnPrimary} disabled={!desc.trim() || !(v > 0)} onClick={() => { addCustomLine(i.id, desc.trim(), v, vat); onDone(); }}>Add</button>
      <button className={btn} onClick={onDone}>Cancel</button>
    </div>
  );
}

function DiscountForm({ i, onDone }: { i: Invoice; onDone: () => void }) {
  const [mode, setMode] = useState<'amount' | 'percent'>(i.discount?.mode ?? 'amount');
  const [value, setValue] = useState(String(i.discount?.value ?? ''));
  const [reason, setReason] = useState(i.discount?.reason ?? '');
  const [on, setOn] = useState(i.discount?.lineId ?? '');
  const v = Number(value);
  return (
    <div className="flex flex-wrap items-end gap-2 px-4 py-3 border-t border-[#F0EFF6] bg-[#F8F9FC]">
      <Seg value={mode} options={[{ value: 'amount', label: '£' }, { value: 'percent', label: '%' }]} onChange={setMode} />
      <input autoFocus type="number" min={0} value={value} onChange={e => setValue(e.target.value)} placeholder={mode === 'amount' ? '10.00' : '10'} className={`${inputSm} w-20`} />
      <select value={on} onChange={e => setOn(e.target.value)} className={inputSm}><option value="">Whole invoice</option>{i.lines.map(l => <option key={l.id} value={l.id}>{l.desc}</option>)}</select>
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (shows on the timeline)" className={`${inputSm} flex-1 min-w-[180px]`} />
      <button className={btnPrimary} disabled={!(v > 0) || !reason.trim()} onClick={() => { setDiscount(i.id, { mode, value: v, reason: reason.trim(), lineId: on || undefined }); onDone(); }}>Apply</button>
      <button className={btn} onClick={onDone}>Cancel</button>
    </div>
  );
}

function PriceCell({ inv, lineId, price, editable }: { inv: Invoice; lineId: string; price: number; editable: boolean }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(String(price));
  const [reason, setReason] = useState('');
  if (!editable) return <span className="tabular-nums">{gbp(price)}</span>;
  if (!open) return <button className="group inline-flex items-center gap-1 tabular-nums hover:text-[#4D8EF7]" onClick={() => { setV(String(price)); setOpen(true); }}>{gbp(price)} <Pencil className="w-3 h-3 opacity-40 group-hover:opacity-100" /></button>;
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <input autoFocus type="number" value={v} onChange={e => setV(e.target.value)} className={`${inputSm} w-20 text-right`} />
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Why? e.g. loyalty" className={`${inputSm} w-32`} />
      <span className="flex gap-1">
        <button className={btn} onClick={() => setOpen(false)}>Cancel</button>
        <button className={btnPrimary} disabled={!(Number(v) >= 0)} onClick={() => { setPrice(inv.id, lineId, Number(v), reason.trim()); setOpen(false); }}>Save</button>
      </span>
    </span>
  );
}

/** The lines table with totals. Editable until the invoice is sent. */
/** compact: for the narrow case-page panel; "price from" folds under the name. */
export function Lines({ s, i, editable, compact }: { s: V3State; i: Invoice; editable?: boolean; compact?: boolean }) {
  void s;
  const d = discountOf(i);
  const vat = vatOf(i);
  const rates = [...new Set(i.lines.filter(l => l.vat).map(l => l.vat))];
  const showVat = editable || vat > 0;
  const cols = (compact ? 3 : 4) + (showVat ? 1 : 0);
  const srcTone = (src: string) => (src.startsWith('Typed') ? 'text-[#B45309]' : src.startsWith('Not mapped') ? 'text-[#C62828]' : 'text-[#717182]');
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead><tr><th className={th}>Service</th>{!compact && <th className={th}>Price from</th>}<th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Price</th>{showVat && <th className={`${th} text-right`}>VAT</th>}<th className={`${th} text-right`}>Amount</th>{editable && <th className={`${th} w-8`} />}</tr></thead>
        <tbody>
          {i.lines.map(l => (
            <tr key={l.id}>
              <td className={td}><span className="font-medium">{l.desc}</span> {l.extra && <span className="ml-1 px-1.5 py-px rounded-full bg-[#F5F3FF] text-[#7C3AED] text-[10px] font-semibold">Extra</span>}{editable && !l.extra ? <select data-tour="line-kind" value={l.kind} onChange={e => setLineKind(i.id, l.id, e.target.value as Kind)} className={`ml-1 text-[10px] px-1 py-px rounded border ${l.kind === 'NHS' ? 'border-[#9DBBF5] text-[#1565C0] bg-[#F5F9FF]' : 'border-[#E0E0E6] text-[#5A5568]'}`}><option>NHS</option><option>Private</option></select> : <span className="ml-1 text-[10px] text-[#A0A0B0]">{l.extra ? '' : l.kind}</span>}{compact && <span className={`block text-[10px] ${srcTone(l.source)}`}>{l.source}</span>}</td>
              {!compact && <td className={`${td} text-[11px] ${srcTone(l.source)}`}>{l.source}{l.by && l.extra && !l.source.startsWith('Typed') ? ` · added by ${l.by}` : ''}</td>}
              <td className={`${td} text-right`}>{editable ? <input type="number" min={1} value={l.qty} onChange={e => setQty(i.id, l.id, Number(e.target.value))} className={`${inputSm} ${compact ? 'w-11' : 'w-14'} text-right`} /> : l.qty}</td>
              <td className={`${td} text-right`}><PriceCell inv={i} lineId={l.id} price={l.price} editable={!!editable} /></td>
              {showVat && <td className={`${td} text-right`}>{editable ? <select value={l.vat ?? 0} onChange={e => setVat(i.id, l.id, Number(e.target.value))} className={`${inputSm} w-[72px]`}>{VAT_RATES.map(r => <option key={r} value={r}>{r ? `${r}%` : 'Exempt'}</option>)}</select> : <span className="text-[#717182]">{l.vat ? `${l.vat}%` : '—'}</span>}</td>}
              <td className={`${td} text-right tabular-nums`}>{gbp(l.qty * l.price)}</td>
              {editable && <td className={td}><button title="Remove" className="text-[#A0A0B0] hover:text-[#C62828]" onClick={() => removeLine(i.id, l.id)}><Trash2 className="w-3.5 h-3.5" /></button></td>}
            </tr>
          ))}
          {d > 0 && <tr><td className={td} colSpan={cols}><span className="text-[#B45309]">Discount{i.discount?.lineId ? ` on ${i.lines.find(l => l.id === i.discount?.lineId)?.desc}` : ''}: {i.discount?.mode === 'percent' ? `${i.discount.value}%` : gbp(i.discount!.value)}</span> <span className="text-[11px] text-[#A0A0B0]">({i.discount?.reason})</span></td><td className={`${td} text-right tabular-nums text-[#B45309]`}>−{gbp(d)}</td>{editable && <td className={td} />}</tr>}
          {(d > 0 || vat > 0) && <tr><td colSpan={cols} className="px-3 pt-2.5 text-right text-xs text-[#717182]">{d > 0 ? `Subtotal ${gbp(subtotal(i))} · ` : ''}Net</td><td className="px-3 pt-2.5 text-right text-xs tabular-nums text-[#5A5568]">{gbp(net(i))}</td>{editable && <td />}</tr>}
          {vat > 0 && <tr><td colSpan={cols} className="px-3 pt-1 text-right text-xs text-[#717182]">VAT ({rates.map(r => `${r}%`).join(', ')}{i.lines.some(l => !l.vat) ? '; prostheses exempt' : ''})</td><td className="px-3 pt-1 text-right text-xs tabular-nums text-[#5A5568]">{gbp(vat)}</td>{editable && <td />}</tr>}
          <tr><td colSpan={cols} className="px-3 py-2.5 text-right text-xs text-[#717182]">Total {vat === 0 && <span className="text-[10px]">{i.late ? '(no VAT: late payment interest and compensation are outside the scope of VAT)' : '(VAT exempt: dental prostheses)'}</span>}</td><td className="px-3 py-2.5 text-right text-sm font-semibold tabular-nums text-[#030213]">{gbp(total(i))}</td>{editable && <td />}</tr>
        </tbody>
      </table>
    </div>
  );
}
