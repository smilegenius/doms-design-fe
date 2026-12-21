import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Archive, ArrowLeft, Plus, Search, Trash2 } from 'lucide-react';
import { useToast } from '../../../../src/app/context/ToastContext';
import type { BillingPoint, LabState, PriceList, Product, RouteStep, Stage, Unit, VatCode } from '../model';
import { canSee, r2 } from '../engine';
import { addExtra, applyList, archiveProduct, createList, mapOrderType, previewChange, setListPct, setListPrice, setListVat, updateProduct, useLab, useViewer } from '../store';
import { WHY } from '../words';
import { SupplierSelect, SuppliersModal } from './Suppliers';
import { autoAddOns, bandOf, isBand } from './compat';
import { btn, btnDanger, btnPrimary, Confirm, Empty, Field, gbp, input, inputSm, Modal, PageTitle, Panel, Pill, Price, Seg, Tabs, td, th, Toggle, url, Warn } from '../kit';

// ── V1 · Catalog: Products · Order types · Price lists · Extras ──────────────

type Tab = 'products' | 'order-types' | 'lists' | 'extras';
const BILLING: Record<BillingPoint, string> = { ship: 'When it ships', stages: 'Each stage', billnow: 'Bill now' };
const VAT: Record<VatCode, string> = { exempt: 'Exempt (dental work)', standard: 'Standard 20%', outside: 'Outside scope' };
const UNITS: Unit[] = ['unit', 'arch', 'case', 'batch', 'guide', 'shipment'];

export default function Catalog({ productId }: { productId?: string }) {
  const v = useViewer(); const navigate = useNavigate();
  if (!canSee(v, 'catalogView')) return <Panel><div className="p-6 text-sm text-[#5A5568] space-y-3"><p>The catalog is for Admin, Full view and Accounts. Your queue shows what to make next.</p><button className={btn} onClick={() => navigate(url.myWork)}>Go to My work</button></div></Panel>;
  return productId ? <ProductPage key={productId} id={productId} /> : <CatalogTabs />;
}

function CatalogTabs() {
  const l = useLab(); const v = useViewer();
  const [sp, setSp] = useSearchParams();
  const prices = canSee(v, 'prices');
  const tab = (sp.get('tab') as Tab) || 'products';
  const unmapped = l.orderTypes.filter(o => !o.productId).length;
  const opts = [
    { value: 'products' as Tab, label: 'Products', count: l.products.filter(p => !p.extra && !p.archived).length },
    { value: 'order-types' as Tab, label: unmapped ? `Order types · ${unmapped} to map` : 'Order types', count: l.orderTypes.length },
    ...(prices ? [{ value: 'lists' as Tab, label: 'Price lists', count: l.lists.length }] : []),
    { value: 'extras' as Tab, label: 'Extras', count: l.products.filter(p => p.extra).length },
  ];
  return (
    <div className="space-y-4 min-w-0">
      <PageTitle title="Catalog and prices" sub="What the lab makes, how each product is billed, and what each customer pays: the main list, bands, and practice and dentist lists." />
      <Tabs value={opts.some(o => o.value === tab) ? tab : 'products'} onChange={t => setSp(t === 'products' ? {} : { tab: t })} options={opts} />
      {tab === 'order-types' ? <OrderTypes l={l} /> : tab === 'lists' && prices ? <PriceLists l={l} /> : tab === 'extras' ? <Extras l={l} /> : <Products l={l} />}
    </div>
  );
}

function Products({ l }: { l: LabState }) {
  const v = useViewer(); const navigate = useNavigate();
  const prices = canSee(v, 'prices');
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(false);
  const list = l.products.filter(p => !p.extra && !!p.archived === archived && (!q || `${p.name} ${p.code} ${p.discipline}`.toLowerCase().includes(q.toLowerCase())));
  const groups = [...new Set(list.map(p => p.discipline))];
  return (
    <Panel tour="catalog-products" title="Products" sub={prices ? 'Main list price, NHS price, how it is billed and how many steps it has.' : 'You see products and how they are made. Prices are hidden for your access.'}
      right={<><div className="relative"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#A0A0B0]" /><input aria-label="Search products" className={`${input} pl-8 w-48`} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></div><Toggle on={archived} onChange={setArchived} label="Archived" /></>}>
      <div className="overflow-x-auto"><table className="w-full min-w-[640px]">
        <thead><tr><th className={th}>Code</th><th className={th}>Product</th><th className={th}>Unit</th>{prices && <><th className={`${th} text-right`}>Main</th><th className={`${th} text-right`}>NHS</th></>}<th className={th}>Billed</th><th className={th}>Steps</th></tr></thead>
        <tbody>{groups.map(g => [
          <tr key={g}><td colSpan={prices ? 7 : 5} className="px-3 pt-3 pb-1 text-[11px] font-semibold text-[#717182]">{g}</td></tr>,
          ...list.filter(p => p.discipline === g).map(p => (
            <tr key={p.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.product(p.id))}>
              <td className={`${td} text-[#717182] tabular-nums`}>{p.code}</td><td className={`${td} font-medium`}>{p.name}{p.addedBySG && <span className="ml-1"><Pill tone="blue">Added by Smile Genius</Pill></span>}{!p.discountable && <span className="ml-1"><Pill>Not discountable</Pill></span>}</td>
              <td className={td}>{p.unit}</td>
              {prices && <><td className={`${td} text-right`}><Price n={p.price} /></td><td className={`${td} text-right`}>{p.nhs != null ? <Price n={p.nhs} /> : <span className="text-[#A0A0B0]">—</span>}</td></>}
              <td className={td}>{BILLING[p.billing]}{p.stages?.length ? <span className="text-[#717182]"> ({p.stages.map(s => `${s.pct}%`).join(' / ')})</span> : ''}</td>
              <td className={`${td} text-[#5A5568]`}>{p.route.length}{p.route.some(s => s.supplier) && <span className="ml-1"><Pill tone="purple">Supplier</Pill></span>}</td>
            </tr>
          )),
        ])}</tbody>
      </table></div>
      {!list.length && <Empty>{archived ? 'No archived products.' : 'No products match.'}</Empty>}
    </Panel>
  );
}

function OrderTypes({ l }: { l: LabState }) {
  const v = useViewer(); const { toast } = useToast();
  const can = canSee(v, 'catalogEdit');
  const [pick, setPick] = useState<Record<string, string>>({});
  const prods = l.products.filter(p => !p.extra && !p.archived);
  const list = [...l.orderTypes].sort((a, b) => Number(!!a.productId) - Number(!!b.productId) || b.seen - a.seen);
  const unmapped = list.filter(o => !o.productId);
  const name = (id: string | 'ask' | null) => (id === 'ask' ? 'Ask each time' : l.products.find(p => p.id === id)?.name ?? '');
  return (
    <Panel tour="order-types" title="Order types" sub="What each scanner calls a product. Map it once and every case from that scanner is priced. If one order type can mean several products, choose Ask each time.">
      {unmapped.length > 0 && <div className="px-4 pt-3"><Warn>{unmapped.length} order type{unmapped.length > 1 ? 's are' : ' is'} not mapped. Cases using {unmapped.length > 1 ? 'them' : 'it'} wait at £0.00 with a question until you map {unmapped.length > 1 ? 'them' : 'it'}.</Warn></div>}
      <div className="overflow-x-auto"><table className="w-full min-w-[600px]">
        <thead><tr><th className={th}>Scanner says</th><th className={th}>Scanner</th><th className={`${th} text-right`}>Seen</th><th className={th}>Means</th><th className={th} /></tr></thead>
        <tbody>{list.map(o => {
          const val = pick[o.orderType] ?? (o.productId ?? '');
          return (
            <tr key={o.orderType} className={o.productId ? '' : 'bg-[#FFFBEB]'}>
              <td className={`${td} font-medium`}>{o.orderType.split(':').slice(1).join(':') || o.orderType}</td><td className={`${td} text-[#717182]`}>{o.scanner}</td><td className={`${td} text-right tabular-nums`}>{o.seen}</td>
              <td className={td}>{can ? <select aria-label={`Map ${o.orderType}`} className={`${inputSm} max-w-[220px]`} value={val} onChange={e => setPick(p => ({ ...p, [o.orderType]: e.target.value }))}><option value="">Not mapped</option><option value="ask">Ask each time</option>{prods.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select> : (name(o.productId) || <Pill tone="amber">Not mapped</Pill>)}</td>
              <td className={td}>{can && val && val !== (o.productId ?? '') && <button className={btnPrimary} onClick={() => { mapOrderType(o.orderType, val); toast.success(`${o.orderType} → ${name(val)}${val !== 'ask' ? '. Waiting cases are priced.' : ''}`); }}>Map</button>}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {!list.length && <Empty>No scanner order types seen yet.</Empty>}
    </Panel>
  );
}

function Extras({ l }: { l: LabState }) {
  const v = useViewer(); const navigate = useNavigate();
  const prices = canSee(v, 'prices');
  const [adding, setAdding] = useState(false);
  const rule = (p: Product) => (p.extra === 'postage' ? WHY.postage : p.extra === 'urgent' ? WHY.urgent : 'Added by hand on the case when needed, or automatically from a product\u2019s add-ons.');
  return (
    <Panel tour="extras" title="Extras" sub="Charges that aren't made at the bench: postage, urgent, extra design rounds, and any of your own."
      right={canSee(v, 'catalogEdit') && <button data-tour="new-extra" className={btn} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> New extra</button>}>
      {adding && <NewExtra onDone={id => { setAdding(false); if (id) navigate(url.product(id)); }} />}
      <ul className="divide-y divide-[#F0EFF6]">{l.products.filter(p => p.extra).map(p => (
        <li key={p.id}><button onClick={() => navigate(url.product(p.id))} className="w-full text-left flex flex-wrap items-start gap-3 px-4 py-3 hover:bg-[#F8F9FC]">
          <span className="flex-1 min-w-[200px]"><span className="text-sm font-medium text-[#030213]">{p.name}</span><span className="block text-[11px] text-[#717182] mt-0.5">{rule(p)}</span></span>
          {prices && <span className="text-sm"><Price n={p.price} /> <span className="text-[11px] text-[#A0A0B0]">per {p.unit} · {VAT[p.vat]}</span></span>}
        </button></li>
      ))}</ul>
    </Panel>
  );
}

/** A new extra: a name, a price, VAT and what it's charged per. */
function NewExtra({ onDone }: { onDone: (id?: string) => void }) {
  const [name, setName] = useState(''); const [price, setPrice] = useState<number | null>(null);
  const [vat, setVat] = useState<VatCode>('standard'); const [unit, setUnit] = useState<Unit>('case'); const [disc, setDisc] = useState(false);
  const ok = name.trim().length > 1 && price != null && price >= 0;
  return (
    <div data-tour="extra-form" className="m-4 border border-[#B9B0FF] rounded-xl bg-[#FAF9FF] p-4 grid sm:grid-cols-2 gap-3">
      <Field label="Name" hint="As it prints on the invoice."><input className={input} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Shade visit, Rush design, Photos" autoFocus /></Field>
      <Field label="Price (main list, £)"><NumInput label="Price" className={input} value={price} onNum={setPrice} /></Field>
      <Field label="Charged per"><Seg value={unit} onChange={setUnit} options={[{ value: 'case', label: 'Case' }, { value: 'unit', label: 'Item' }, { value: 'shipment', label: 'Shipment' }]} /></Field>
      <Field label="VAT"><Seg value={vat} onChange={setVat} options={[{ value: 'standard', label: '20%' }, { value: 'exempt', label: 'Exempt' }, { value: 'outside', label: 'Outside' }]} /></Field>
      <div className="sm:col-span-2"><Toggle on={disc} onChange={setDisc} label="Price lists' % off apply to it" /></div>
      <div className="sm:col-span-2 flex flex-wrap gap-2 items-center">
        <button className={btnPrimary} disabled={!ok} onClick={() => onDone(addExtra({ name, price: price!, vat, unit, discountable: disc }))}>Add extra</button>
        <button className={btn} onClick={() => onDone()}>Cancel</button>
        <span className="text-[11px] text-[#717182]">After adding, it can be put on any case by hand, set to join a product automatically, or given its own price on a practice's list.</span>
      </div>
    </div>
  );
}

/** A number box that lets you type freely ("14." on the way to "14.50"); blank = null. */
function NumInput({ value, onNum, label, className, disabled }: { value: number | null; onNum: (n: number | null) => void; label: string; className: string; disabled?: boolean }) {
  const [s, setS] = useState(value == null ? '' : String(value));
  return <input aria-label={label} disabled={disabled} className={className} inputMode="decimal" value={s} onChange={e => { const v = e.target.value; setS(v); if (v.trim() === '') onNum(null); else if (!Number.isNaN(Number(v))) onNum(Number(v)); }} />;
}

// ── Price lists ─────────────────────────────────────────────────────────────
type Pending = { kind: 'pct'; pct: number | null } | { kind: 'price'; productId: string; price: number | null };
function PriceLists({ l }: { l: LabState }) {
  const v = useViewer();
  const can = canSee(v, 'listsEdit');
  const [adding, setAdding] = useState(false);
  const order = { main: 0, practice: 1, dentist: 2 };
  return (
    <div data-tour="price-lists" className="space-y-4">
      <Warn tone="blue">{WHY.lowestWins} {WHY.nhs} Blank means the list doesn't set that product.</Warn>
      <MainList l={l} />
      {[...l.lists].sort((a, b) => order[a.kind] - order[b.kind]).map(x => <ListCard key={x.id} l={l} list={x} can={can} />)}
      {can && <button className={btn} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> New price list</button>}
      {adding && <NewList l={l} onClose={() => setAdding(false)} />}
    </div>
  );
}

function MainList({ l }: { l: LabState }) {
  const navigate = useNavigate();
  return (
    <Panel tour="list-main" title={<>Main list <span className="ml-1"><Pill>Main</Pill></span></>} sub="The lab's standard private prices. Change one on the product page.">
      <div className="px-4 py-3 flex flex-wrap gap-2">{l.products.filter(p => !p.extra && !p.archived).map(p => <button key={p.id} onClick={() => navigate(url.product(p.id))} className="px-2 py-1 rounded-md border border-[#E0E0E6] text-[11px] hover:bg-[#F8F9FC]">{p.name} <span className="tabular-nums font-medium">{gbp(p.price)}</span></button>)}</div>
    </Panel>
  );
}

function ListCard({ l, list, can }: { l: LabState; list: PriceList; can: boolean }) {
  const { toast } = useToast();
  const [pending, setPending] = useState<Pending | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [pct, setPct] = useState(list.pctOff == null ? '' : String(list.pctOff));
  const [also, setAlso] = useState(true);
  const [who, setWho] = useState(false);
  const names = list.appliesTo.map(id => (list.kind === 'dentist' ? l.dentists.find(d => d.id === id)?.name : l.practices.find(p => p.id === id)?.name) ?? id);
  const prods = l.products.filter(p => !p.extra && !p.archived);
  const preview = pending ? (pending.kind === 'pct' ? previewChange('listPct', list.id, { pct: pending.pct } as object as Parameters<typeof previewChange>[2]) : previewChange('listPrice', list.id, { productId: pending.productId, price: pending.price } as object as Parameters<typeof previewChange>[2])) : null;
  const save = () => {
    if (!pending) return;
    if (pending.kind === 'pct') setListPct(list.id, pending.pct, also); else setListPrice(list.id, pending.productId, pending.price, also);
    toast.success(`${list.name} saved${also && preview?.drafts ? `, ${preview.drafts} draft${preview.drafts > 1 ? 's' : ''} updated` : ''}`); setPending(null); setEdit({});
  };
  const effective = (p: Product) => (list.fixed[p.id] != null ? list.fixed[p.id] : list.pctOff && p.discountable ? r2(p.price * (100 - list.pctOff) / 100) : null);
  return (
    <Panel tour={isBand(list) ? 'band' : `list-${list.id}`} title={<>{list.name} <span className="ml-1"><Pill tone={isBand(list) ? 'purple' : list.kind === 'dentist' ? 'purple' : 'blue'}>{isBand(list) ? 'Band' : list.kind === 'dentist' ? 'Dentist list' : 'Practice list'}</Pill></span>{list.vat === 'none' && <span className="ml-1"><Pill tone="amber">No VAT</Pill></span>}</>}
      sub={isBand(list) ? <>A band replaces the main list for the accounts on it, even where main is cheaper. A dentist’s own list still wins when lower. On it: {[...l.practices.filter(p => bandOf(l, p)?.id === list.id).map(p => p.name), ...l.dentists.filter(d => bandOf(l, d)?.id === list.id).map(d => d.name)].join(', ') || 'nobody yet'}.</> : <>{list.kind === 'dentist' ? 'For' : 'Applies to'} {names.length ? names.join(', ') : 'nobody yet'}{list.kind === 'dentist' ? (list.onlyAt?.length ? `, only at ${list.onlyAt.map(id => l.practices.find(p => p.id === id)?.name).join(', ')}` : ', at every practice') : ''}{list.note ? ` · ${list.note}` : ''}</>}
      right={can && <><button className={btn} onClick={() => setWho(true)}>{list.kind === 'dentist' ? 'Change dentists' : 'Apply to practices'}</button></>}>
      <div className="px-4 py-3 flex flex-wrap items-end gap-4 border-b border-[#F0EFF6]">
        <Field label="% off the main list" hint="Skips products that aren't discountable.">
          <span className="flex gap-2"><input aria-label={`${list.name} percent off`} disabled={!can} className={`${inputSm} w-20`} inputMode="decimal" value={pct} placeholder="none" onChange={e => setPct(e.target.value)} />
            {can && pct !== (list.pctOff == null ? '' : String(list.pctOff)) && <button className={btn} onClick={() => setPending({ kind: 'pct', pct: pct === '' ? null : Number(pct) })}>Preview</button>}</span>
        </Field>
        {can && <Toggle on={list.vat === 'none'} onChange={b => { setListVat(list.id, b ? 'none' : null); toast.success(b ? `${list.name}: lines priced from it carry no VAT` : `${list.name}: normal VAT`); }} label="No VAT on lines priced from this list" />}
      </div>
      {pending && preview && (
        <div data-tour="change-preview" className="mx-4 my-3 rounded-lg border border-[#C8D8FC] bg-[#F5F9FF] px-3 py-2.5 text-xs text-[#1E3A8A] space-y-2">
          <p className="font-semibold">{pending.kind === 'pct' ? `${list.name}: ${pending.pct == null ? 'no % off' : `${pending.pct}% off`}` : `${list.name}: ${l.products.find(p => p.id === pending.productId)?.name} ${pending.price == null ? 'removed (blank)' : gbp(pending.price)}`}</p>
          <p>Updates {preview.drafts} open draft{preview.drafts === 1 ? '' : 's'}, {preview.delta >= 0 ? `${gbp(preview.delta)} more` : `${gbp(-preview.delta)} less`} in total{preview.typed ? `; ${preview.typed} ha${preview.typed === 1 ? 's a' : 've'} typed price${preview.typed === 1 ? '' : 's'} and ${preview.typed === 1 ? 'is' : 'are'} left alone` : ''}. Sent invoices never change.</p>
          <div className="flex flex-wrap items-center gap-3"><Toggle on={also} onChange={setAlso} label="Also update open drafts" /><span className="flex-1" /><button className={btn} onClick={() => { setPending(null); setEdit({}); setPct(list.pctOff == null ? '' : String(list.pctOff)); }}>Cancel</button><button className={btnPrimary} onClick={save}>Save, from now</button></div>
        </div>
      )}
      <div className="overflow-x-auto max-h-80"><table className="w-full min-w-[520px]">
        <thead className="sticky top-0"><tr><th className={th}>Product</th><th className={`${th} text-right`}>Main</th><th className={th}>Fixed price on this list</th><th className={`${th} text-right`}>This list gives</th></tr></thead>
        <tbody>{prods.map(p => {
          const cur = list.fixed[p.id] != null ? String(list.fixed[p.id]) : '';
          const val = edit[p.id] ?? cur; const eff = effective(p);
          return (
            <tr key={p.id}>
              <td className={td}>{p.name}{!p.discountable && <span className="block text-[10px] text-[#A0A0B0]">not discountable</span>}</td><td className={`${td} text-right tabular-nums text-[#717182]`}>{gbp(p.price)}</td>
              <td className={td}><span className="flex gap-2 items-center"><input aria-label={`${list.name} price for ${p.name}`} disabled={!can} className={`${inputSm} w-24`} inputMode="decimal" placeholder="blank" value={val} onChange={e => setEdit(x => ({ ...x, [p.id]: e.target.value }))} />
                {can && val !== cur && <button className={btn} onClick={() => setPending({ kind: 'price', productId: p.id, price: val === '' ? null : Number(val) })}>Preview</button>}</span></td>
              <td className={`${td} text-right tabular-nums`}>{eff != null ? <span className={eff < p.price ? 'text-[#047857] font-medium' : ''}>{gbp(eff)}</span> : <span className="text-[#A0A0B0]">doesn't apply</span>}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {who && <ApplyModal l={l} list={list} onClose={() => setWho(false)} />}
    </Panel>
  );
}

function ApplyModal({ l, list, onClose }: { l: LabState; list: PriceList; onClose: () => void }) {
  const { toast } = useToast();
  const [ids, setIds] = useState<string[]>(list.appliesTo);
  const all = list.kind === 'dentist' ? l.dentists.filter(d => !d.duplicateOf).map(d => ({ id: d.id, name: d.name })) : l.practices.map(p => ({ id: p.id, name: p.name }));
  return (
    <Modal title={list.kind === 'dentist' ? `Who gets ${list.name}?` : `Which practices get ${list.name}?`} sub="Tick as many as you like, for example a whole group." onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={() => { applyList(list.id, ids); toast.success(`${list.name} applies to ${ids.length}`); onClose(); }}>Save ({ids.length})</button></>}>
      <div className="grid sm:grid-cols-2 gap-1.5 max-h-80 overflow-y-auto">{all.map(x => (
        <label key={x.id} className="flex items-center gap-2 text-xs px-2 py-1.5 rounded hover:bg-[#F8F9FC]"><input type="checkbox" checked={ids.includes(x.id)} onChange={e => setIds(s => e.target.checked ? [...s, x.id] : s.filter(y => y !== x.id))} />{x.name}</label>
      ))}</div>
    </Modal>
  );
}

function NewList({ l, onClose }: { l: LabState; onClose: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'practice' | 'dentist'>('practice');
  const [pct, setPct] = useState('');
  return (
    <Modal title="New price list" onClose={onClose} footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!name.trim()} onClick={() => { createList({ name: name.trim(), kind, pctOff: pct ? Number(pct) : null, fixed: {}, appliesTo: [] }); toast.success(`${name} created. Add fixed prices and choose who it applies to.`); onClose(); }}>Create</button></>}>
      <div className="space-y-3">
        <Field label="Name"><input className={input} value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'practice' ? 'e.g. Harbour group' : 'e.g. Dr Shah'} /></Field>
        <Field label="For"><Seg value={kind} onChange={setKind} options={[{ value: 'practice', label: 'Practices' }, { value: 'dentist', label: 'One dentist' }]} /></Field>
        <Field label="% off the main list (optional)"><input className={input} inputMode="decimal" value={pct} onChange={e => setPct(e.target.value)} placeholder="e.g. 10" /></Field>
        <p className="text-[11px] text-[#717182]">{l.lists.length} lists already. {WHY.lowestWins}</p>
      </div>
    </Modal>
  );
}

// ── The product page ───────────────────────────────────────────────────────
function ProductPage({ id }: { id: string }) {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const p = l.products.find(x => x.id === id);
  const [d, setD] = useState<Product | null>(p ? structuredClone(p) : null);
  const [ask, setAsk] = useState(false);
  const [archive, setArchive] = useState(false);
  const [ver, setVer] = useState(0);
  const can = canSee(v, 'catalogEdit'); const prices = canSee(v, 'prices');
  const used = useMemo(() => l.cases.filter(c => c.lines.some(x => x.productId === id)).length, [l, id]);
  if (!p || !d) return <Panel><Empty>No such product. <button className="text-[#4D8EF7] underline" onClick={() => navigate(url.catalog())}>Back to catalog</button></Empty></Panel>;
  const set = (patch: Partial<Product>) => setD(x => ({ ...x!, ...patch }));
  const dirty = JSON.stringify(d) !== JSON.stringify(p);
  const big = d.price !== p.price || d.nhs !== p.nhs || d.billing !== p.billing || JSON.stringify(d.stages) !== JSON.stringify(p.stages) || JSON.stringify(d.route) !== JSON.stringify(p.route) || d.discountable !== p.discountable;
  const stageSum = (d.stages ?? []).reduce((n, s) => n + s.pct, 0);
  const patch = (): Partial<Product> => { const out: Partial<Product> = {}; (Object.keys(d) as (keyof Product)[]).forEach(k => { if (JSON.stringify(d[k]) !== JSON.stringify(p[k])) (out as Record<string, unknown>)[k] = d[k]; }); return out; };
  const saveSmall = () => { updateProduct(p.id, patch()); toast.success(`${d.name} saved`); };
  const deptName = (x: string) => l.departments.find(y => y.id === x)?.name ?? x;
  const setStep = (k: number, s: Partial<RouteStep>) => set({ route: d.route.map((x, n) => (n === k ? { ...x, ...s } : x)) });
  const setStage = (k: number, s: Partial<Stage>) => set({ stages: (d.stages ?? []).map((x, n) => (n === k ? { ...x, ...s } : x)) });
  const types = l.orderTypes.filter(o => o.productId === p.id);
  return (
    <div className="space-y-4 min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.catalog(p.extra ? 'extras' : undefined))}><ArrowLeft className="w-3.5 h-3.5" /> Catalog</button>
      <PageTitle title={p.name} sub={<>{p.code} · {p.discipline} · per {p.unit}{p.archived ? ' · Archived' : ''} · version {p.version}</>}
        right={can && <>{!p.archived && <button className={btnDanger} onClick={() => setArchive(true)}><Archive className="w-3.5 h-3.5" /> Archive</button>}{p.archived && <button className={btn} onClick={() => { updateProduct(p.id, { archived: false }); toast.success('Back in the catalog'); }}>Bring back</button>}</>} />
      {p.archived && <Warn tone="blue" action={can ? { label: 'Bring back', onClick: () => updateProduct(p.id, { archived: false }) } : undefined}>Archived: it stays on old cases and invoices, and can't be added to new ones.</Warn>}

      <Panel title="About">
        <div className="grid sm:grid-cols-2 gap-3 px-4 py-3">
          <Field label="Name"><input className={input} disabled={!can} value={d.name} onChange={e => set({ name: e.target.value })} /></Field>
          <Field label="Code"><input className={input} disabled={!can} value={d.code} onChange={e => set({ code: e.target.value })} /></Field>
          <Field label="Discipline"><input className={input} disabled={!can} value={d.discipline} onChange={e => set({ discipline: e.target.value })} /></Field>
          <Field label="Priced per"><select className={input} disabled={!can} value={d.unit} onChange={e => set({ unit: e.target.value as Unit })}>{UNITS.map(u => <option key={u}>{u}</option>)}</select></Field>
        </div>
      </Panel>

      {prices && (
        <Panel key={`price${ver}`} title="Price" sub="The main list price. Practice and dentist lists can go lower; the lowest wins.">
          <div className="grid sm:grid-cols-2 gap-3 px-4 py-3">
            <Field label="Main price (£)"><NumInput className={input} disabled={!can} label="Main price" value={d.price} onNum={n => set({ price: n ?? 0 })} /></Field>
            <Field label="NHS price (£)" hint="Blank if it isn't made on the NHS."><NumInput className={input} disabled={!can} label="NHS price" value={d.nhs} onNum={n => set({ nhs: n })} /></Field>
            <Field label="VAT"><select className={input} disabled={!can} value={d.vat} onChange={e => set({ vat: e.target.value as VatCode })}>{(Object.keys(VAT) as VatCode[]).map(k => <option key={k} value={k}>{VAT[k]}</option>)}</select></Field>
            <Field label="Discountable" hint={WHY.notDiscountable}><Toggle on={d.discountable} onChange={b => can && set({ discountable: b })} label={d.discountable ? 'Yes: % discounts apply' : 'No: % discounts skip it'} /></Field>
          </div>
        </Panel>
      )}

      {!p.extra && (
        <Panel key={`billing${ver}`} tour="product-billing" title="When it's billed" sub={d.billing === 'stages' ? WHY.stages : d.billing === 'billnow' ? 'Billed when you choose Bill now on the case (for example when the dentist approves an aligner plan).' : 'Billed in full when it ships.'}>
          <div className="px-4 py-3 space-y-3">
            <Seg value={d.billing} onChange={b => can && set({ billing: b, stages: b === 'stages' ? (d.stages?.length ? d.stages : [{ name: 'Bite block', pct: 20, visit: true }, { name: 'Wax try-in', pct: 30, visit: true }, { name: 'Finish', pct: 50 }]) : d.stages })} options={(Object.keys(BILLING) as BillingPoint[]).map(k => ({ value: k, label: BILLING[k] }))} />
            {d.billing === 'stages' && (
              <div className="overflow-x-auto"><table className="w-full min-w-[440px]">
                <thead><tr><th className={th}>Stage</th><th className={`${th} text-right`}>Share %</th>{prices && <th className={`${th} text-right`}>Of {gbp(d.price)}</th>}<th className={th}>Goes to the practice</th></tr></thead>
                <tbody>{(d.stages ?? []).map((s, k) => (
                  <tr key={k}><td className={td}><input aria-label="Stage name" disabled={!can} className={`${inputSm} w-36`} value={s.name} onChange={e => setStage(k, { name: e.target.value })} /></td>
                    <td className={`${td} text-right`}><NumInput label={`${s.name} share`} disabled={!can} className={`${inputSm} w-16 text-right`} value={s.pct} onNum={n => setStage(k, { pct: n ?? 0 })} /></td>
                    {prices && <td className={`${td} text-right tabular-nums`}>{s.pct === 0 ? <span className="text-[#A0A0B0]">no invoice</span> : gbp(r2(d.price * s.pct / 100))}</td>}
                    <td className={td}><Toggle on={!!s.visit} onChange={b => can && setStage(k, { visit: b })} label={s.visit ? 'Visit' : ''} /></td></tr>
                ))}</tbody>
              </table></div>
            )}
            {d.billing === 'stages' && stageSum !== 100 && <Warn tone="red" action={can && d.stages?.length ? { label: `Put ${100 - stageSum + d.stages[d.stages.length - 1].pct}% on ${d.stages[d.stages.length - 1].name}`, onClick: () => setStage(d.stages!.length - 1, { pct: 100 - stageSum + d.stages![d.stages!.length - 1].pct }) } : undefined}>The stages add up to {stageSum}%, not 100%.</Warn>}
          </div>
        </Panel>
      )}

      {!p.extra && (
        <Panel tour="product-route" title="How it's made" sub="The steps in order. Each step has a department, and can have a person, a supplier, a target time, or a visit to the practice."
          right={can && <button className={btn} onClick={() => set({ route: [...d.route, { name: 'New step', dept: l.departments[0]?.id ?? '' }] })}><Plus className="w-3.5 h-3.5" /> Add a step</button>}>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px]">
            <thead><tr><th className={th}>#</th><th className={th}>Step</th><th className={th}>Department</th><th className={th}>Person</th><th className={th}>Supplier</th><th className={th}>Target</th><th className={th}>Visit</th><th className={th} /></tr></thead>
            <tbody>{d.route.map((s, k) => (
              <tr key={k}>
                <td className={`${td} text-[#A0A0B0]`}>{k + 1}</td>
                <td className={td}><input aria-label="Step name" disabled={!can} className={`${inputSm} w-32`} value={s.name} onChange={e => setStep(k, { name: e.target.value })} /></td>
                <td className={td}><select aria-label="Department" disabled={!can} className={inputSm} value={s.dept} onChange={e => setStep(k, { dept: e.target.value })}>{l.departments.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}{!l.departments.some(x => x.id === s.dept) && <option value={s.dept}>{deptName(s.dept)}</option>}</select></td>
                <td className={td}><select aria-label="Person" disabled={!can} className={inputSm} value={s.who ?? ''} onChange={e => setStep(k, { who: e.target.value || undefined })}><option value="">Anyone in the department</option>{l.people.filter(x => x.active && x.departments.includes(s.dept)).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
                <td className={td}><SupplierSelect l={l} disabled={!can} value={s.supplier} onChange={id => setStep(k, { supplier: id })} /></td>
                <td className={td}><span className="flex items-center gap-1"><input aria-label="Target days" disabled={!can} className={`${inputSm} w-12`} inputMode="numeric" value={s.days ?? ''} placeholder="–" onChange={e => setStep(k, { days: e.target.value ? Number(e.target.value) : undefined })} /><span className="text-[10px] text-[#717182]">days</span></span></td>
                <td className={td}><input type="checkbox" aria-label="Visit to the practice" disabled={!can} checked={!!s.visit} onChange={e => setStep(k, { visit: e.target.checked })} /></td>
                <td className={td}>{can && d.route.length > 1 && <button aria-label="Remove step" className="p-1 text-[#A0A0B0] hover:text-[#C62828]" onClick={() => set({ route: d.route.filter((_, n) => n !== k) })}><Trash2 className="w-3.5 h-3.5" /></button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {!d.route.length && <Empty>No steps yet.</Empty>}
        </Panel>
      )}

      {!p.extra && (
        <Panel title="Order types and add-ons">
          <div className="px-4 py-3 space-y-2 text-xs text-[#5A5568]">
            <p><span className="font-medium text-[#030213]">Scanners call it:</span> {types.length ? types.map(t => t.orderType).join(', ') : 'nothing mapped yet'}. <button className="text-[#4D8EF7] hover:underline" onClick={() => navigate(url.catalog('order-types'))}>Order types</button></p>
            <p data-tour="auto-addon"><span className="font-medium text-[#030213]">Added automatically:</span> {autoAddOns(d).length ? autoAddOns(d).map(a => `${l.products.find(x => x.id === a.productId)?.name ?? a.productId}${a.when === 'always' ? '' : ` (${a.when} cases)`}`).join(', ') : 'nothing'}. {autoAddOns(d).length ? 'Joins every case with this product as its own line; remove it on the case before it’s billed if it isn’t wanted.' : 'Add one (for example a printed model on every scan case) and it joins each case as its own line.'}</p>
            <p><span className="font-medium text-[#030213]">Often added with it:</span> {d.addOns?.length ? d.addOns.map(a => l.products.find(x => x.id === a)?.name ?? a).join(', ') : 'none'}</p>
            <p><span className="font-medium text-[#030213]">Used on</span> {used} case{used === 1 ? '' : 's'}.</p>
          </div>
        </Panel>
      )}

      {can && dirty && (
        <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-[#C8D8FC] bg-white shadow-lg px-4 py-3">
          <span className="text-xs text-[#5A5568] flex-1 min-w-[180px]">You have unsaved changes{big ? ' to price, billing or steps' : ''}.</span>
          <button className={btn} onClick={() => { setD(structuredClone(p)); setVer(x => x + 1); }}>Undo changes</button>
          {d.billing === 'stages' && stageSum !== 100 ? <button className={btnPrimary} disabled>Stages must add up to 100%</button> : <button className={btnPrimary} onClick={() => (big ? setAsk(true) : saveSmall())}>Save</button>}
        </div>
      )}
      {ask && <FromWhen p={p} patch={patch()} onClose={() => setAsk(false)} />}
      {archive && <Confirm title={`Archive ${p.name}?`} items={[{ key: 'a', label: used ? `Used on ${used} case${used > 1 ? 's' : ''}: it stays on them, and on their invoices` : 'Not used on any case yet' }]} action="Archive"
        note="Products are never deleted once used. It can't be added to new cases; bring it back any time." onClose={() => setArchive(false)} onConfirm={() => { archiveProduct(p.id); toast.success(`${p.name} archived`); }} />}
    </div>
  );
}

function FromWhen({ p, patch, onClose }: { p: Product; patch: Partial<Product>; onClose: () => void }) {
  const l = useLab(); const { toast } = useToast();
  const [when, setWhen] = useState<'now' | 'date'>('now');
  const [date, setDate] = useState(l.today);
  const [also, setAlso] = useState(true);
  const pv = previewChange('product', p.id, patch);
  const priceChange = patch.price != null || patch.nhs !== undefined || patch.discountable !== undefined;
  return (
    <Modal tour="change-preview" title={`Save ${p.name}: from when?`} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={() => { updateProduct(p.id, patch, { alsoUpdateDrafts: when === 'now' && also }); toast.success(`${p.name} saved${when === 'date' ? `, from ${date}` : ''}${when === 'now' && also && pv.drafts ? `; ${pv.drafts} draft${pv.drafts > 1 ? 's' : ''} updated` : ''}`); onClose(); }}>Save</button></>}>
      <div className="space-y-3">
        <Seg value={when} onChange={setWhen} options={[{ value: 'now', label: 'From now' }, { value: 'date', label: 'From a date' }]} />
        {when === 'date' && <Field label="Starts on" hint="Cases that arrive from this date use it."><input type="date" className={input} value={date} min={l.today} onChange={e => setDate(e.target.value)} /></Field>}
        {when === 'now' && <Toggle on={also} onChange={setAlso} label="Also update open drafts" />}
        <div className="rounded-lg border border-[#C8D8FC] bg-[#F5F9FF] px-3 py-2.5 text-xs text-[#1E3A8A]">
          {priceChange ? <>Updates {pv.drafts} open draft{pv.drafts === 1 ? '' : 's'}, {pv.delta >= 0 ? `${gbp(pv.delta)} more` : `${gbp(-pv.delta)} less`} in total{pv.typed ? `; ${pv.typed} ha${pv.typed === 1 ? 's a' : 've'} typed price${pv.typed === 1 ? '' : 's'} and ${pv.typed === 1 ? 'is' : 'are'} left alone` : ''}.</> : <>New cases follow the new steps and billing. Cases already in production keep theirs.</>}
          <span className="block mt-1 text-[#5A7BB5]">Sent invoices never change. Lines already billed keep their price.</span>
        </div>
      </div>
    </Modal>
  );
}
