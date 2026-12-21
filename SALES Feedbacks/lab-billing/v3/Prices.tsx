import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Users } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { btn, btnPrimary, inputSm, Seg, td, th } from '../ui';
import { createList, deleteList, renameList, setListPrice, updateAccount, updateItem, useV3, type PriceList, type V3State } from './store';
import { Section, accountUrl, base, gbp } from './bits';
import { VAT_RATES } from './Editor';

// ── Prices: one main list for the lab, optional lists for accounts ───────────
// The rule on every case: the account's own list if it has a price for the
// item, else the main list (NHS items always use the NHS price). An account
// list only holds the prices that differ, and several accounts can share one
// (a group, a buying club). A price is locked on the day the case arrived.

export default function Prices() {
  const s = useV3();
  const { search } = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'main' | 'accounts'>(new URLSearchParams(search).get('list') ? 'accounts' : 'main');
  const openList = new URLSearchParams(search).get('list');
  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Seg value={tab} onChange={v => { setTab(v); if (v === 'main') navigate(`${base}/prices`, { replace: true }); }} options={[{ value: 'main', label: 'Main price list (whole lab)' }, { value: 'accounts', label: `Account price lists ${s.lists.length}` }]} />
        <p className="text-[11px] text-[#717182]">Every case: account's own price if it has one, else the main list.</p>
      </div>
      {tab === 'main' ? <MainList s={s} /> : <AccountLists s={s} openId={openList} />}
    </div>
  );
}

function MainList({ s }: { s: V3State }) {
  const services = s.items.filter(i => !i.extra);
  const extras = s.items.filter(i => i.extra);
  return (
    <>
      <Section tour="main-list" title="Main price list" sub={`${services.length} items. Used for every account that hasn't agreed its own prices, and for anything an account list leaves out.`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={th}>Item</th><th className={th}>Department</th><th className={`${th} text-right`}>Private</th><th className={`${th} text-right`}>NHS</th><th className={th}>VAT</th><th className={th}>Account lists</th><th className={th}>Scanner order types matched</th></tr></thead>
            <tbody>
              {services.map(i => {
                const own = s.lists.filter(l => l.prices[i.id] != null);
                return (
                  <tr key={i.id}>
                    <td className={`${td} font-medium`}>{i.name}</td>
                    <td className={`${td} text-[#5A5568]`}>{i.dept}</td>
                    <td className={`${td} text-right`}><input type="number" defaultValue={i.priv} onBlur={e => updateItem(i.id, { priv: Number(e.target.value) })} className={`${inputSm} w-20 text-right`} /></td>
                    <td className={`${td} text-right`}>{i.nhs != null ? <input type="number" defaultValue={i.nhs} onBlur={e => updateItem(i.id, { nhs: Number(e.target.value) })} className={`${inputSm} w-20 text-right`} /> : <span className="text-[#A0A0B0]">—</span>}</td>
                    <td className={td}><select value={i.vat} onChange={e => updateItem(i.id, { vat: Number(e.target.value) })} className={inputSm}>{VAT_RATES.map(r => <option key={r} value={r}>{r ? `${r}%` : 'Exempt'}</option>)}</select></td>
                    <td className={`${td} text-[11px] text-[#1565C0]`}>{own.length ? own.map(l => `${l.name.replace(/ price list$/i, '')} ${gbp(l.prices[i.id])}`).join(' · ') : <span className="text-[#A0A0B0]">—</span>}</td>
                    <td className={`${td} text-[11px] text-[#717182]`}>{i.orderTypes?.join(' · ') ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Extras" sub="Charges added on the case or in the ship prompt. Typed one-off charges are always possible too.">
        <table className="w-full">
          <thead><tr><th className={th}>Extra</th><th className={`${th} text-right`}>Price</th><th className={th}>VAT</th></tr></thead>
          <tbody>{extras.map(i => (
            <tr key={i.id}><td className={`${td} font-medium`}>{i.name}</td><td className={`${td} text-right`}><input type="number" defaultValue={i.priv} onBlur={e => updateItem(i.id, { priv: Number(e.target.value) })} className={`${inputSm} w-20 text-right`} /></td>
              <td className={td}><select value={i.vat} onChange={e => updateItem(i.id, { vat: Number(e.target.value) })} className={inputSm}>{VAT_RATES.map(r => <option key={r} value={r}>{r ? `${r}%` : 'Exempt'}</option>)}</select></td></tr>
          ))}</tbody>
        </table>
      </Section>
      <p className="text-xs text-[#717182]">Promotions and volume discounts stay off. A one-off change goes on the case, with a reason.</p>
    </>
  );
}

function AccountLists({ s, openId }: { s: V3State; openId: string | null }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [making, setMaking] = useState(false);
  const [name, setName] = useState('');
  const [accs, setAccs] = useState<string[]>([]);
  const [mode, setMode] = useState<'blank' | 'percent' | 'copy'>('percent');
  const [pct, setPct] = useState('5');
  const [copy, setCopy] = useState(s.lists[0]?.id ?? '');
  const open = s.lists.find(l => l.id === openId) ?? null;
  return (
    <>
      <Section tour="account-lists" title="Account price lists" sub="Optional. Only for accounts that agreed different prices. A list holds just the prices that differ; several accounts can share it."
        right={<button className={btnPrimary} onClick={() => setMaking(m => !m)}><Plus className="w-3.5 h-3.5" /> New account price list</button>}>
        {making && (
          <div className="px-4 py-3 bg-[#F8F9FC] border-b border-[#F0EFF6] space-y-2 text-xs">
            <div className="flex flex-wrap items-end gap-2">
              <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Name, e.g. Smile Group 2027" className={`${inputSm} w-56`} />
              <Seg value={mode} onChange={setMode} options={[{ value: 'percent', label: '% off the main list' }, { value: 'copy', label: 'Copy a list' }, { value: 'blank', label: 'Start empty' }]} />
              {mode === 'percent' && <span className="inline-flex items-center gap-1"><input type="number" value={pct} onChange={e => setPct(e.target.value)} className={`${inputSm} w-16`} />% off</span>}
              {mode === 'copy' && <select value={copy} onChange={e => setCopy(e.target.value)} className={inputSm}>{s.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}
            </div>
            <p className="font-medium text-[#030213]">Accounts on it</p>
            <div className="flex flex-wrap gap-1.5">{s.accounts.map(a => <label key={a.id} className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-pointer ${accs.includes(a.id) ? 'border-[#4D8EF7] bg-[#F5F9FF]' : 'border-[#E0E0E6] bg-white'}`}><input type="checkbox" className="accent-[#4D8EF7]" checked={accs.includes(a.id)} onChange={() => setAccs(x => (x.includes(a.id) ? x.filter(y => y !== a.id) : [...x, a.id]))} />{a.name}{a.priceListId && <span className="text-[#A0A0B0]">(has one)</span>}</label>)}</div>
            <div className="flex gap-2"><button className={btnPrimary} disabled={!name.trim()} onClick={() => { const id = createList(name.trim(), accs, { mode, pct: Number(pct), copyId: copy }); setMaking(false); setName(''); setAccs([]); toast.success('List created'); navigate(`${base}/prices?list=${id}`); }}>Create list</button><button className={btn} onClick={() => setMaking(false)}>Cancel</button></div>
          </div>
        )}
        <div className="divide-y divide-[#F0EFF6]">
          {s.lists.map(l => {
            const on = s.accounts.filter(a => a.priceListId === l.id);
            return (
              <button key={l.id} onClick={() => navigate(`${base}/prices?list=${l.id}`)} className={`w-full flex flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC] ${open?.id === l.id ? 'bg-[#F5F9FF]' : ''}`}>
                <span className="flex-1 min-w-[200px]"><span className="text-sm font-medium text-[#030213]">{l.name}</span><span className="block text-[11px] text-[#717182]">{Object.keys(l.prices).length} prices differ{l.note ? ` · ${l.note}` : ''}</span></span>
                <span className="inline-flex items-center gap-1 text-xs text-[#5A5568]"><Users className="w-3.5 h-3.5" /> {on.length ? on.map(a => a.name).join(', ') : 'No accounts yet'}</span>
              </button>
            );
          })}
          {!s.lists.length && <p className="px-4 py-6 text-center text-xs text-[#A0A0B0]">No account lists. Every account uses the main list.</p>}
        </div>
      </Section>
      {open && <ListEditor s={s} l={open} />}
    </>
  );
}

function ListEditor({ s, l }: { s: V3State; l: PriceList }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const on = s.accounts.filter(a => a.priceListId === l.id);
  const off = s.accounts.filter(a => a.priceListId !== l.id);
  return (
    <Section title={l.name} sub="Blank = uses the main list. Type a price to agree a different one for these accounts."
      right={<>
        <input key={l.id} defaultValue={l.name} onBlur={e => e.target.value.trim() && renameList(l.id, e.target.value.trim())} className={`${inputSm} w-48`} />
        <button className="inline-flex items-center gap-1 text-[11px] text-[#C62828] hover:underline" onClick={() => { deleteList(l.id); toast.success(`${l.name} deleted. ${on.length ? 'Those accounts are back on the main list' : ''}`); navigate(`${base}/prices?list=`); }}><Trash2 className="w-3 h-3" /> Delete list</button>
      </>}>
      <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 border-b border-[#F0EFF6] text-xs">
        <span className="text-[#717182] mr-1">Accounts on it:</span>
        {on.map(a => <span key={a.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#1565C0]"><button className="hover:underline" onClick={() => navigate(accountUrl(a.id))}>{a.name}</button><button title="Take off this list" onClick={() => updateAccount(a.id, { priceListId: null })} className="text-[#7DA3E8] hover:text-[#C62828]">×</button></span>)}
        {off.length > 0 && <select value="" onChange={e => e.target.value && updateAccount(e.target.value, { priceListId: l.id })} className={inputSm}><option value="">+ Add an account</option>{off.map(a => <option key={a.id} value={a.id}>{a.name}{a.priceListId ? ' (moves from its list)' : ''}</option>)}</select>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className={th}>Item</th><th className={`${th} text-right`}>Main list</th><th className={`${th} text-right`}>This list</th><th className={`${th} text-right`}>Difference</th><th className={`${th} w-8`} /></tr></thead>
          <tbody>{s.items.map(it => {
            const v = l.prices[it.id];
            const d = v != null ? v - it.priv : 0;
            return (
              <tr key={`${l.id}-${it.id}`} className={v != null ? 'bg-[#FAFCFF]' : ''}>
                <td className={`${td} font-medium`}>{it.name}{it.extra && <span className="ml-1 text-[10px] text-[#7C3AED]">Extra</span>}</td>
                <td className={`${td} text-right tabular-nums text-[#717182]`}>{gbp(it.priv)}</td>
                <td className={`${td} text-right`}><input type="number" defaultValue={v ?? ''} placeholder="main" onBlur={e => setListPrice(l.id, it.id, e.target.value === '' ? null : Number(e.target.value))} className={`${inputSm} w-20 text-right ${v != null ? 'border-[#9DBBF5] text-[#1565C0] font-medium' : ''}`} /></td>
                <td className={`${td} text-right tabular-nums ${v == null ? 'text-[#A0A0B0]' : d < 0 ? 'text-[#2E7D32]' : 'text-[#B45309]'}`}>{v == null ? '—' : `${d > 0 ? '+' : ''}${gbp(d)}${it.priv ? ` (${Math.round((d / it.priv) * 100)}%)` : ''}`}</td>
                <td className={td}>{v != null && <button title="Use the main list price" className="text-[#A0A0B0] hover:text-[#C62828]" onClick={() => setListPrice(l.id, it.id, null)}><Trash2 className="w-3.5 h-3.5" /></button>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </Section>
  );
}
