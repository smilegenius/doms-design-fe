import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { HelpCircle, Plus, Receipt, RotateCcw, Trash2 } from 'lucide-react';
import { addCaseLine, caseInvoice, findPortalCase, mapService, pricingLab, removeCaseLine, resetCaseInvoice, setPrice, setQty, useCaseEdits } from './caseInvoice';
import { useBillingVersion } from './version';
import { useLabOps } from './store';
import { gbp, inputSm, url } from './kit';

// ── Case › Invoice: the case's own invoice, drafted when the case comes in ────
// CaseDetailPage's per-service menu (Details / Invoice / Shipping) is internal
// to src/, so this attaches at runtime, like the Design review item does: when
// the native "Invoice" item is open, the draft invoice to the practice is put
// above the supplier invoices table that's already there. V1 only.

function findSlot(): { sidebar: HTMLElement; content: HTMLElement } | null {
  for (const b of document.querySelectorAll('button')) {
    if (b.textContent?.trim() !== 'Details') continue;
    const side = b.parentElement;
    if (!side || !(side.nextElementSibling instanceof HTMLElement)) continue;
    const labels = [...side.children].filter(c => c.tagName === 'BUTTON' && !c.classList.contains('sf-design-tab')).map(c => c.textContent?.trim());
    if (labels.join('|') === 'Details|Invoice|Shipping') return { sidebar: side, content: side.nextElementSibling };
  }
  return null;
}

export default function CaseInvoiceSlot({ caseId }: { caseId: string }) {
  const bv = useBillingVersion();
  const [slot, setSlot] = useState(() => findSlot());
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).get('sf') === 'invoice');
  const [host, setHost] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const check = () => setSlot(prev => { const n = findSlot(); return prev && n && prev.sidebar === n.sidebar && prev.content === n.content ? prev : n; });
    const mo = new MutationObserver(check); mo.observe(document.body, { childList: true, subtree: true }); check();
    return () => mo.disconnect();
  }, []);
  // Follow the native menu: "Invoice" opens our panel; anything else closes it.
  useEffect(() => {
    if (!slot) return;
    const onClick = (e: MouseEvent) => { const b = (e.target as HTMLElement).closest('button'); if (b && slot.sidebar.contains(b)) setOpen(b.textContent?.trim() === 'Invoice'); };
    slot.sidebar.addEventListener('click', onClick, true);
    if (open) { const inv = [...slot.sidebar.children].find(c => c.textContent?.trim() === 'Invoice') as HTMLElement | undefined; if (inv && !inv.className.includes('font-semibold')) inv.click(); }
    return () => slot.sidebar.removeEventListener('click', onClick, true);
  }, [slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setOpen(new URLSearchParams(window.location.search).get('sf') === 'invoice'); }, [caseId]);
  // A host element at the top of the content column while Invoice is open.
  useEffect(() => {
    if (!slot || !open || bv !== 'v1') { setHost(null); return; }
    const el = document.createElement('div'); el.className = 'sf-case-invoice mb-4'; slot.content.prepend(el); setHost(el);
    const keepFirst = new MutationObserver(() => { if (slot.content.firstElementChild !== el && el.isConnected) slot.content.prepend(el); });
    keepFirst.observe(slot.content, { childList: true });
    return () => { keepFirst.disconnect(); el.remove(); };
  }, [slot, open, bv]);

  if (!host) return null;
  return createPortal(<CaseInvoicePanel caseId={caseId} />, host);
}

function CaseInvoicePanel({ caseId }: { caseId: string }) {
  useLabOps(); // re-price when the catalog or lists change in Billing
  const edits = useCaseEdits(caseId);
  const navigate = useNavigate();
  const c = useMemo(() => findPortalCase(caseId), [caseId]);
  const [why, setWhy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!c) return null;
  const l = pricingLab();
  const inv = caseInvoice(c, edits);
  const locked = inv.status === 'sent';
  const products = l.products.filter(p => !p.archived);
  const chip = inv.status === 'held' ? { t: 'Shipped · waiting for a product before it goes', cls: 'bg-[#FEF2F2] text-[#C62828]' } : inv.status === 'sent' ? { t: `Sent · ${inv.number}`, cls: 'bg-[#E8F5E9] text-[#2E7D32]' } : inv.status === 'ready' ? { t: 'Ready to bill when it ships', cls: 'bg-[#E3F2FD] text-[#1565C0]' } : { t: 'Draft', cls: 'bg-[#FFF8E1] text-[#B45309]' };

  return (
    <div data-tour="case-invoice" className="space-y-3">
      <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 border-b border-[#F0EFF6] bg-[#F8F9FC]">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#030213] flex items-center gap-2"><Receipt className="w-4 h-4 text-[#4D8EF7]" /> Invoice to {inv.payerLabel}
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${chip.cls}`}>{chip.t}</span></p>
            <p className="text-[11px] text-[#717182] mt-0.5">
              Created when the case came in ({inv.createdAt}).{inv.accountNo ? ` Account ${inv.accountNo}.` : ''} Terms: {inv.terms}.{inv.due ? ` Due ${inv.due}.` : ''}
              {inv.status === 'draft' ? ' It updates as the case changes and goes out when the case ships.' : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {inv.practiceId && <button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#E0E0E6] bg-white hover:bg-[#F8F9FC]" onClick={() => navigate(url.customer(inv.practiceId!))}>Open account</button>}
            {!locked && edits && <button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#717182] hover:bg-[#F8F9FC]" onClick={() => resetCaseInvoice(caseId)} title="Back to what the case says"><RotateCcw className="w-3 h-3" /> Start again</button>}
          </div>
        </div>
        {!inv.matched && <p className="px-5 py-2 text-[11px] text-[#92400E] bg-[#FFFBEB] border-b border-[#FDE68A]">{c.practice} isn't in billing yet, so main-list prices are used. Add them in Setup step 3 (Customers) to use their prices and account number.</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-xs">
            <thead><tr className="text-[10px] font-semibold text-[#A0A0B0] uppercase tracking-wider">
              <th className="text-left px-5 py-2">Item</th><th className="text-left px-2 py-2">Teeth</th><th className="text-right px-2 py-2">Qty</th><th className="text-right px-2 py-2">Price</th><th className="text-right px-2 py-2">Amount</th><th className="px-2 py-2" />
            </tr></thead>
            <tbody className="divide-y divide-[#F0EFF6]">
              {inv.lines.map(x => (
                <tr key={x.key} data-tour={x.question ? 'case-invoice-question' : undefined}>
                  <td className="px-5 py-2.5 text-[#030213]">
                    {x.question ? (
                      <span className="block space-y-1">
                        <span className="flex items-center gap-1 text-[#B45309] font-medium"><HelpCircle className="w-3.5 h-3.5" /> {x.desc}</span>
                        <span className="block text-[11px] text-[#717182]">{x.question}</span>
                        {!locked && <select aria-label="Pick a product" className={inputSm} defaultValue="" onChange={e => e.target.value && mapService(caseId, x.key, e.target.value)}>
                          <option value="">Pick a product…</option>{products.filter(p => !p.extra).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>}
                      </span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-1.5">{x.desc}
                        {x.kind === 'NHS' && <span className="px-1.5 py-px rounded text-[9px] font-bold bg-[#E3F2FD] text-[#1565C0]">NHS</span>}
                        {x.extra && <span className="px-1.5 py-px rounded text-[9px] font-bold bg-[#F3E8FF] text-[#7C3AED]">Extra</span>}
                        <button className="text-[10px] text-[#4D8EF7] hover:underline" onClick={() => setWhy(why === x.key ? null : x.key)}>Why?</button>
                      </span>
                    )}
                    {why === x.key && <span className="block mt-1 text-[11px] text-[#5A5568] bg-[#F8F9FC] rounded-md px-2 py-1">{x.why}</span>}
                  </td>
                  <td className="px-2 py-2.5 text-[#717182]">{x.teeth ?? '–'}</td>
                  <td className="px-2 py-2.5 text-right">{x.question || locked ? (x.question ? '–' : x.qty) : <input aria-label="Quantity" className={`${inputSm} w-12 text-right`} inputMode="numeric" value={x.qty} onChange={e => Number(e.target.value) > 0 && setQty(caseId, x.key, Number(e.target.value))} />}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{x.question ? '–' : locked ? gbp(x.unit) : <PriceBox value={x.unit} typed={!!x.typed} onSet={n => setPrice(caseId, x.key, n)} />}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums font-medium">{x.question ? '–' : gbp(x.qty * x.unit)}</td>
                  <td className="px-2 py-2.5 text-right">{!locked && <button aria-label="Remove line" className="p-1 text-[#A0A0B0] hover:text-[#C62828]" onClick={() => removeCaseLine(caseId, x.key)}><Trash2 className="w-3.5 h-3.5" /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!inv.lines.length && <p className="px-5 py-4 text-xs text-[#717182]">No lines. Add one below, or Start again to rebuild from the case.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-[#F0EFF6]">
          {!locked ? (adding ? (
            <span className="flex flex-wrap items-center gap-2">
              <select aria-label="Add a line" data-tour="case-invoice-add" className={inputSm} defaultValue="" onChange={e => { if (e.target.value) { addCaseLine(caseId, e.target.value); setAdding(false); } }}>
                <option value="">Choose…</option>
                <optgroup label="Extras">{products.filter(p => p.extra).map(p => <option key={p.id} value={p.id}>{p.name} · {gbp(p.price)}</option>)}</optgroup>
                <optgroup label="Products">{products.filter(p => !p.extra).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
              </select>
              <button className="text-[11px] text-[#717182] hover:underline" onClick={() => setAdding(false)}>Cancel</button>
            </span>
          ) : <button className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4D8EF7] hover:underline" onClick={() => setAdding(true)}><Plus className="w-3 h-3" /> Add a line or extra</button>) : <span className="text-[11px] text-[#717182]">Sent invoices can't change. Use a credit note in Billing.</span>}
          <div className="text-right text-xs space-y-0.5">
            <p className="text-[#717182]">Subtotal <span className="tabular-nums text-[#030213] ml-2">{gbp(inv.totals.sub)}</span></p>
            <p className="text-[#717182]">VAT <span className="tabular-nums text-[#030213] ml-2">{gbp(inv.totals.vat)}</span></p>
            <p className="font-semibold text-[#030213]">Total <span className="tabular-nums ml-2">{gbp(inv.totals.total)}</span></p>
          </div>
        </div>
        {inv.questions > 0 && <p className="px-5 py-2 text-[11px] text-[#B45309] bg-[#FFFBEB] border-t border-[#FDE68A]">{inv.questions} {inv.questions === 1 ? 'item needs' : 'items need'} a product before this can be sent. Production carries on meanwhile.</p>}
      </div>
      <p className="text-[10px] font-semibold text-[#A0A0B0] uppercase tracking-wider px-1">Supplier invoices for this case</p>
    </div>
  );
}

function PriceBox({ value, typed, onSet }: { value: number; typed: boolean; onSet: (n: number | null) => void }) {
  const [s, setS] = useState(value.toFixed(2));
  useEffect(() => { setS(value.toFixed(2)); }, [value]);
  return (
    <span className="inline-flex items-center gap-1">
      {typed && <button className="text-[9px] text-[#717182] hover:underline" title="Use the list price again" onClick={() => onSet(null)}>list</button>}
      <input aria-label="Price" className={`${inputSm} w-20 text-right ${typed ? 'border-[#B9B0FF] bg-[#FAF9FF]' : ''}`} inputMode="decimal" value={s}
        onChange={e => setS(e.target.value)} onBlur={() => { const n = Number(s); if (Number.isFinite(n) && n >= 0 && Math.abs(n - value) > 0.004) onSet(n); else setS(value.toFixed(2)); }} />
    </span>
  );
}
