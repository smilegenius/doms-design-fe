import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2, Plus, Search, Users } from 'lucide-react';
import { useToast } from '../../../../src/app/context/ToastContext';
import type { Dentist, Kind, LabState, Link, Practice, Statement } from '../model';
import { canSee, fmtD, groupOf, invTotal, isOverdue, linkOf, overdueBy, overLimit, owedBy, owedOn, payerName } from '../engine';
import { addNote, getLab, mergeDentists, priceCheck, putOnStop, setDentistLimit, setGroup, setLink, statementToDate, updatePractice, useLab, useViewer } from '../store';
import { INV_STATUS, WHY } from '../words';
import { accountNo, bandOf, deliveryOf, DELIVERY, OVER_LIMIT, OVER_LIMIT_HELP, termsOf, termsText, type OverLimit } from './compat';
import { AddCredit, MoneyActions, RecordPayment } from './Accounts';
import { btn, btnDanger, btnPrimary, Empty, Field, gbp, input, inputSm, Modal, More, PageTitle, Panel, Pill, Price, Seg, Stat, Tabs, td, th, Toggle, url, Warn } from '../kit';
import { StatementDoc } from './Doc';
import LateFees from './LateFees';

// ── V1 · Customers: groups, practices, dentists, and the customer page ──────

type Tab = 'overview' | 'dentists' | 'prices' | 'invoices' | 'payments' | 'statements' | 'notes' | 'settings';
const TAB_LABEL: Record<Tab, string> = { overview: 'Overview', dentists: 'Dentists', prices: 'Prices', invoices: 'Invoices', payments: 'Payments', statements: 'Statements', notes: 'Notes', settings: 'Settings' };

export default function Customers({ id, dentistId }: { id?: string; dentistId?: string }) {
  const l = useLab();
  if (dentistId) return <DentistPage key={dentistId} id={dentistId} />;
  if (id && l.groups.some(g => g.id === id)) return <GroupPage key={id} id={id} />;
  if (id) return <PracticePage key={id} id={id} />;
  return <CustomerList />;
}

const dentistsAt = (l: LabState, practiceId: string) => l.links.filter(k => k.practiceId === practiceId).map(k => ({ k, d: l.dentists.find(x => x.id === k.dentistId)! })).filter(x => x.d);

function CustomerList() {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const money = canSee(v, 'prices');
  const [q, setQ] = useState('');
  const [show, setShow] = useState<'practices' | 'groups' | 'dentists'>('practices');
  const m = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  const practices = [...l.practices].sort((a, b) => Number(b.status === 'new') - Number(a.status === 'new') || a.name.localeCompare(b.name)).filter(p => m(`${p.name} ${groupOf(l, p.id)?.name ?? ''}`));
  const newOnes = l.practices.filter(p => p.status === 'new');
  return (
    <div className="space-y-4 min-w-0">
      <PageTitle title="Customers" sub="Practices, the groups they belong to, and their dentists." />
      {newOnes.length > 0 && canSee(v, 'customerMoney') && <Warn tone="blue" action={{ label: `Check ${newOnes[0].name}`, onClick: () => navigate(url.customer(newOnes[0].id)) }}>{newOnes.length} new practice{newOnes.length > 1 ? 's' : ''} arrived with a case. Check the details once.</Warn>}
      <div className="flex flex-wrap items-center gap-2">
        <Seg value={show} onChange={setShow} options={[{ value: 'practices', label: `Practices (${l.practices.length})` }, { value: 'groups', label: `Groups (${l.groups.length})` }, { value: 'dentists', label: `Dentists (${l.dentists.length})` }]} />
        <div className="relative flex-1 min-w-[180px] max-w-sm"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#A0A0B0]" /><input aria-label="Search customers" className={`${input} pl-8`} placeholder="Search by name" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      <Panel tour="customers-list">
        {show === 'practices' && <div className="overflow-x-auto"><table className="w-full min-w-[620px]">
          <thead><tr><th className={th}>Practice</th><th className={th}>Group</th><th className={th}>Dentists</th>{money ? <><th className={`${th} text-right`}>Owed</th><th className={`${th} text-right`}>Overdue</th></> : <th className={th}>Email</th>}<th className={th} /></tr></thead>
          <tbody>{practices.map(p => {
            const payer = { type: 'practice' as const, id: p.id }; const od = money ? overdueBy(l, payer) : 0; const hit = money ? overLimit(l, p.id) : null;
            return (
              <tr key={p.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.customer(p.id))}>
                <td className={`${td} font-medium`}>{p.name}</td><td className={`${td} text-[#5A5568]`}>{groupOf(l, p.id)?.name ?? '—'}</td><td className={td}>{dentistsAt(l, p.id).length}</td>
                {money ? <><td className={`${td} text-right tabular-nums`}>{gbp(owedBy(l, payer))}</td><td className={`${td} text-right tabular-nums ${od > 0 ? 'text-[#C62828] font-semibold' : 'text-[#A0A0B0]'}`}>{od > 0 ? gbp(od) : '—'}</td></> : <td className={`${td} text-[#5A5568]`}>{p.emails[0]?.address ?? '—'}</td>}
                <td className={td} onClick={e => e.stopPropagation()}><span className="flex flex-wrap gap-1 items-center">
                  {p.status === 'new' && <><Pill tone="blue">New</Pill>{canSee(v, 'customerMoney') && <button className={btn} onClick={() => { updatePractice(p.id, { status: 'active' }); toast.success(`${p.name} confirmed`); }}>Confirm details</button>}</>}
                  {money && p.onStop && <Pill tone="red">On stop</Pill>}{hit && <Pill tone="red">Over limit</Pill>}{money && p.cadence === 'month-end' && <Pill>Month end</Pill>}
                </span></td>
              </tr>
            );
          })}</tbody>
        </table></div>}
        {show === 'groups' && <ul className="divide-y divide-[#F0EFF6]">{l.groups.filter(g => m(g.name)).map(g => (
          <li key={g.id}><button className="w-full text-left flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-[#F8F9FC]" onClick={() => navigate(url.customer(g.id))}>
            <Users className="w-4 h-4 text-[#717182]" /><span className="flex-1 min-w-[180px]"><span className="text-sm font-medium">{g.name}</span><span className="block text-[11px] text-[#717182]">{g.practiceIds.length} practices · {g.headOffice.pays ? 'Head office pays' : 'Each practice pays'}</span></span>
            {money && g.headOffice.pays && <span className="text-xs tabular-nums">{gbp(owedBy(l, { type: 'group', id: g.id }))} owed</span>}
          </button></li>))}{!l.groups.length && <Empty>No groups.</Empty>}</ul>}
        {show === 'dentists' && <div className="overflow-x-auto"><table className="w-full min-w-[520px]">
          <thead><tr><th className={th}>Dentist</th><th className={th}>GDC</th><th className={th}>Works at</th><th className={th} /></tr></thead>
          <tbody>{l.dentists.filter(d => m(d.name)).map(d => (
            <tr key={d.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.dentist(d.id))}>
              <td className={`${td} font-medium`}>{d.name}</td><td className={`${td} text-[#717182]`}>{d.gdc ?? '—'}</td><td className={td}>{l.links.filter(k => k.dentistId === d.id).map(k => l.practices.find(p => p.id === k.practiceId)?.name).join(', ') || '—'}</td>
              <td className={td}>{d.duplicateOf && <Pill tone="amber">Possible duplicate</Pill>}{l.links.some(k => k.dentistId === d.id && k.payer === 'dentist') && <Pill tone="purple">Pays own bills</Pill>}</td>
            </tr>))}</tbody>
        </table></div>}
      </Panel>
    </div>
  );
}

function tabsFor(role: string): Tab[] {
  if (role === 'admin' || role === 'accounts') return ['overview', 'dentists', 'prices', 'invoices', 'payments', 'statements', 'notes', 'settings'];
  return ['overview', 'dentists'];
}

function PracticePage({ id }: { id: string }) {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const [sp, setSp] = useSearchParams();
  const p = l.practices.find(x => x.id === id);
  const [act, setAct] = useState<'credit' | 'payment' | null>(null);
  if (!p) return <Panel><Empty>No such customer. <button className="text-[#4D8EF7] underline" onClick={() => navigate(url.customers)}>Back to customers</button></Empty></Panel>;
  const tabs = tabsFor(v.role);
  const tab = tabs.includes(sp.get('tab') as Tab) ? (sp.get('tab') as Tab) : 'overview';
  const g = groupOf(l, p.id);
  const money = canSee(v, 'customerMoney');
  return (
    <div className="space-y-4 min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(money ? url.accounts : url.customers)}><ArrowLeft className="w-3.5 h-3.5" /> {money ? 'Accounts' : 'Customers'}</button>
      <PageTitle title={p.name} sub={<>{accountNo(p) && <span data-tour="account-no" className="font-medium text-[#030213]">Account {accountNo(p)} · </span>}{g ? <>Part of <button className="text-[#4D8EF7] hover:underline" onClick={() => navigate(url.customer(g.id))}>{g.name}</button> · </> : ''}{p.address.join(', ')}</>}
        right={<>{p.status === 'new' && <Pill tone="blue">New</Pill>}{canSee(v, 'prices') && p.onStop && <Pill tone="red">On stop</Pill>}{canSee(v, 'prices') && bandOf(l, p) && <Pill tone="purple">{bandOf(l, p)!.name}</Pill>}</>} />
      {money && l.setup.invoicing.on && <div className="flex flex-wrap"><MoneyActions l={l} row={{ payer: { type: 'practice', id: p.id }, dentistId: null }} onAct={setAct} /></div>}
      {act === 'credit' && <AddCredit payer={{ type: 'practice', id: p.id }} name={p.name} onClose={() => setAct(null)} />}
      {act === 'payment' && <RecordPayment payer={{ type: 'practice', id: p.id }} name={p.name} acc={accountNo(p)} owed={owedBy(l, { type: 'practice', id: p.id })} onClose={() => setAct(null)} />}
      {p.status === 'new' && canSee(v, 'customerMoney') && <Warn tone="blue" action={{ label: 'Confirm details', onClick: () => { updatePractice(p.id, { status: 'active' }); toast.success(`${p.name} confirmed`); } }}>New practice: it arrived with a case. Check the email, address and who pays, then confirm.</Warn>}
      <Tabs value={tab} onChange={t => setSp(t === 'overview' ? {} : { tab: t })} options={tabs.map(t => ({ value: t, label: TAB_LABEL[t] }))} />
      {tab === 'overview' && <Overview p={p} />}
      {tab === 'dentists' && <DentistsTab p={p} />}
      {tab === 'prices' && <PricesTab p={p} />}
      {tab === 'invoices' && <InvoicesTab p={p} />}
      {tab === 'payments' && <PaymentsTab p={p} />}
      {tab === 'statements' && <StatementsTab p={p} />}
      {tab === 'notes' && <NotesTab p={p} />}
      {tab === 'settings' && <SettingsTab p={p} />}
    </div>
  );
}

function Overview({ p }: { p: Practice }) {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const [, setSp] = useSearchParams();
  const money = canSee(v, 'prices'); const can = canSee(v, 'customerMoney');
  const payer = { type: 'practice' as const, id: p.id };
  const hit = money ? overLimit(l, p.id) : null;
  const limit = p.limit ?? l.rules.limits.practice;
  return (
    <div className="space-y-4">
      {money && p.onStop && <Warn tone="red" action={can ? { label: 'Take off stop', onClick: () => { putOnStop(p.id, null); toast.success(`${p.name} taken off stop`); } } : undefined}>On stop: {p.onStop}. {WHY.onStop}</Warn>}
      {hit && <Warn tone="red" action={{ label: 'See what’s overdue', onClick: () => setSp({ tab: 'invoices' }) }}>{hit.text}. {WHY.overLimit}</Warn>}
      {money && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Owed" value={gbp(owedBy(l, payer))} sub={p.opening - p.openingPaid > 0 ? `incl. ${gbp(p.opening - p.openingPaid)} from before go-live` : undefined} onClick={() => setSp({ tab: 'invoices' })} />
          <Stat label="Overdue" value={gbp(overdueBy(l, payer))} tone={overdueBy(l, payer) > 0 ? 'red' : undefined} />
          <Stat label="Account credit" value={gbp(p.credit)} tone={p.credit > 0 ? 'green' : undefined} sub={p.credit > 0 ? 'Used on the next invoice' : undefined} />
          <Stat label="Overdue limit" value={l.rules.limits.on && limit > 0 ? gbp(limit) : 'None'} sub={p.limit == null ? 'Lab default' : `Counts ${p.limitCounts === 'all' ? 'all unpaid' : 'overdue'}`} onClick={can ? () => setSp({ tab: 'settings' }) : undefined} />
        </div>
      )}
      <Panel title="Contact">
        <div className="grid sm:grid-cols-2 gap-4 px-4 py-3 text-xs text-[#5A5568]">
          <div><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold mb-1">Address</p>{p.address.map(a => <p key={a}>{a}</p>)}</div>
          <div><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0] font-semibold mb-1">Emails</p>{p.emails.length ? p.emails.map(e => <p key={e.address} className="break-all">{e.address}{money && <span className="text-[#A0A0B0]"> · {[e.invoices && 'invoices', e.statements && 'statements'].filter(Boolean).join(', ') || 'no billing'}</span>}</p>) : <p>None</p>}</div>
        </div>
      </Panel>
      {money && <LateFees practiceId={p.id} />}
      {money && <Panel title="How they're billed"><p className="px-4 py-3 text-xs text-[#5A5568]">{p.cadence === 'month-end' ? 'Month-end account: lines collect on one invoice sent at month end.' : 'An invoice per case, per shipment.'} Terms: {(p.terms ?? l.business.terms) === 'eom' ? 'end of the following month' : `${p.terms ?? l.business.terms} days`}{p.terms == null ? ' (lab default)' : ''}. Statement {p.statementLevel === 'dentist' ? 'per dentist' : 'for the practice'}. {can && <button className="text-[#4D8EF7] hover:underline" onClick={() => navigate(url.customer(p.id, 'settings'))}>Change</button>}</p></Panel>}
    </div>
  );
}

function DupWarn({ d }: { d: Dentist }) {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const keep = d.duplicateOf ? l.dentists.find(x => x.id === d.duplicateOf) : null;
  if (!keep || !canSee(v, 'customerMoney')) return null;
  return <Warn action={{ label: `Merge into ${keep.name}`, onClick: () => { mergeDentists(keep.id, d.id); toast.success(`${d.name} merged into ${keep.name}: cases and invoices moved`); } }}>{d.name}{d.gdc ? ` (GDC ${d.gdc})` : ''} looks like the same person as {keep.name}{keep.gdc ? ` (GDC ${keep.gdc})` : ''}.</Warn>;
}

function WhoPays({ k, d }: { k: Link; d: Dentist }) {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const can = canSee(v, 'customerMoney');
  const g = groupOf(l, k.practiceId);
  const opts = [{ value: 'practice', label: 'The practice' }, { value: 'dentist', label: 'The dentist' }, ...(g ? [{ value: 'group', label: 'Head office' }] : [])];
  return <select aria-label={`Who pays for ${d.name}`} disabled={!can} className={inputSm} value={k.payer} onChange={e => { setLink(d.id, k.practiceId, { payer: e.target.value as Link['payer'] }); toast.success(`${d.name}: ${opts.find(o => o.value === e.target.value)?.label.toLowerCase()} pays from now`); }}>{opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}

function DentistsTab({ p }: { p: Practice }) {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const money = canSee(v, 'prices'); const can = canSee(v, 'customerMoney');
  const rows = dentistsAt(l, p.id);
  const dups = l.dentists.filter(d => d.duplicateOf && (rows.some(r => r.d.id === d.id) || rows.some(r => r.d.id === d.duplicateOf)));
  return (
    <div className="space-y-3">
      {dups.map(d => <DupWarn key={d.id} d={d} />)}
      <Panel tour="customer-dentists" title="Dentists" sub={money ? 'Who pays for each dentist’s work here, and whether the practice’s prices apply when the dentist pays.' : 'The dentists who send work from this practice.'}>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px]">
          <thead><tr><th className={th}>Dentist</th><th className={th}>GDC</th>{money ? <><th className={th}>Who pays</th><th className={th}>Practice prices</th><th className={th}>Statement</th></> : <th className={th}>Email</th>}</tr></thead>
          <tbody>{rows.map(({ k, d }) => (
            <tr key={d.id}>
              <td className={`${td} font-medium`}><button className="text-[#030213] hover:text-[#4D8EF7]" onClick={() => navigate(url.dentist(d.id))}>{d.name}</button></td><td className={`${td} text-[#717182]`}>{d.gdc ?? '—'}</td>
              {money ? <>
                <td className={td} data-tour="who-pays"><WhoPays k={k} d={d} /></td>
                <td className={td}>{k.payer === 'dentist' ? <Toggle on={k.practicePricesApply} onChange={b => { if (!can) return; setLink(d.id, p.id, { practicePricesApply: b }); toast.success(b ? 'Practice prices apply when lower' : 'Only the main and dentist lists'); }} label={k.practicePricesApply ? 'Apply' : 'Off'} /> : <span className="text-[#A0A0B0] text-[11px]">Practice pays</span>}</td>
                <td className={td}>{k.payer === 'practice' ? <select aria-label={`Statement level for ${d.name}`} disabled={!can} className={inputSm} value={k.statementLevel ?? p.statementLevel} onChange={e => setLink(d.id, p.id, { statementLevel: e.target.value as 'practice' | 'dentist' })}><option value="practice">On the practice's</option><option value="dentist">Their own</option></select> : <span className="text-[11px] text-[#717182]">{k.payer === 'dentist' ? 'Their own' : 'Head office'}</span>}</td>
              </> : <td className={`${td} text-[#5A5568]`}>{d.emails[0] ?? '—'}</td>}
            </tr>
          ))}</tbody>
        </table></div>
        {!rows.length && <Empty>No dentists linked yet. They're added when their first case arrives.</Empty>}
      </Panel>
      {money && <p className="text-[11px] text-[#717182]">{WHY.selfPaying}</p>}
    </div>
  );
}

function PricesTab({ p }: { p: Practice }) {
  const l = useLab(); const navigate = useNavigate();
  const rows = dentistsAt(l, p.id);
  const practiceLists = l.lists.filter(x => x.kind === 'practice' && x.appliesTo.includes(p.id));
  const prods = l.products.filter(x => !x.extra && !x.archived);
  const [dn, setDn] = useState(rows[0]?.d.id ?? '');
  const [prod, setProd] = useState(prods[0]?.id ?? '');
  const [kind, setKind] = useState<Kind>('Private');
  const r = dn && prod ? priceCheck(p.id, dn, prod, kind) : null;
  const k = dn ? linkOf(l, dn, p.id) : undefined;
  const listLine = (x: typeof l.lists[number]) => `${x.pctOff ? `${x.pctOff}% off main` : ''}${x.pctOff && Object.keys(x.fixed).length ? ' · ' : ''}${Object.entries(x.fixed).map(([id, v]) => `${l.products.find(y => y.id === id)?.name} ${gbp(v)}`).join(', ')}${x.vat === 'none' ? ' · no VAT' : ''}`;
  return (
    <div className="space-y-4">
      <Panel title="Lists that apply here" sub={bandOf(l, p) ? 'This practice is on a band: the band replaces the main list, even where main is cheaper. A dentist’s own list still wins when it’s lower.' : WHY.lowestWins}>
        <ul className="divide-y divide-[#F0EFF6] text-xs">
          {bandOf(l, p) && <li data-tour="band" className="px-4 py-2.5 bg-[#F7F5FF]"><button className="font-medium text-[#7C6BFF] hover:underline" onClick={() => navigate(url.catalog('lists'))}>{bandOf(l, p)!.name}</button> <Pill tone="purple">Band</Pill> <span className="text-[#717182]">· {listLine(bandOf(l, p)!)} · used in place of the main list</span></li>}
          <li className={`px-4 py-2.5 ${bandOf(l, p) ? 'text-[#A0A0B0] line-through decoration-[#C9C6D6]' : ''}`}><span className="font-medium">Main list</span> <span className="text-[#717182]">· every customer{bandOf(l, p) ? ' (replaced by the band)' : ''}</span></li>
          {practiceLists.map(x => <li key={x.id} className="px-4 py-2.5"><button className="font-medium text-[#4D8EF7] hover:underline" onClick={() => navigate(url.catalog('lists'))}>{x.name}</button> <Pill tone="blue">Practice</Pill> <span className="text-[#717182]">· {listLine(x)}</span></li>)}
          {rows.map(({ d }) => l.lists.filter(x => x.kind === 'dentist' && x.appliesTo.includes(d.id) && (!x.onlyAt?.length || x.onlyAt.includes(p.id))).map(x => <li key={`${d.id}${x.id}`} className="px-4 py-2.5"><span className="font-medium">{x.name}</span> <Pill tone="purple">{d.name} only</Pill> <span className="text-[#717182]">· {listLine(x)}</span></li>))}
          {!practiceLists.length && <li className="px-4 py-2.5 text-[#717182]">No practice list: they pay main list prices, unless a dentist has their own.</li>}
        </ul>
      </Panel>
      <Panel tour="price-check" title="Price check" sub="Pick a dentist and a product to see every price the lab would consider, and which one wins.">
        <div className="grid sm:grid-cols-3 gap-3 px-4 py-3">
          <Field label="Dentist"><select aria-label="Dentist" className={input} value={dn} onChange={e => setDn(e.target.value)}>{rows.map(({ d }) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Product"><select aria-label="Product" className={input} value={prod} onChange={e => setProd(e.target.value)}>{prods.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
          <Field label="Private or NHS"><Seg value={kind} onChange={setKind} options={[{ value: 'Private', label: 'Private' }, { value: 'NHS', label: 'NHS' }]} /></Field>
        </div>
        {r && (
          <div className="px-4 pb-4 space-y-2">
            <p className="text-2xl font-semibold tabular-nums text-[#030213]" data-tour="price-check-result">{gbp(r.unit)}{r.vatOverride && <span className="ml-2 align-middle"><Pill tone="amber">No VAT (by list)</Pill></span>}</p>
            <p className="text-xs text-[#5A5568]">{r.why.text}</p>
            {k?.payer === 'dentist' && <p className="text-[11px] text-[#717182]">{l.dentists.find(x => x.id === dn)?.name} pays their own bills here. {k.practicePricesApply && l.rules.practicePricesForSelfPaying ? WHY.selfPaying : 'Practice prices are off for them.'}</p>}
            <div className="overflow-x-auto"><table className="w-full min-w-[360px]">
              <thead><tr><th className={th}>Checked</th><th className={`${th} text-right`}>Price</th><th className={th} /></tr></thead>
              <tbody>{r.why.candidates.map((c, n) => (
                <tr key={n} className={c.skipped ? 'text-[#A0A0B0]' : ''}><td className={td}>{c.label}{c.skipped ? ` (skipped: ${c.skipped})` : ''}</td><td className={`${td} text-right tabular-nums ${c.skipped ? 'line-through' : ''}`}>{gbp(c.price)}</td>
                  <td className={td}>{n === 0 && !c.skipped && <Pill tone="green">Wins</Pill>}</td></tr>
              ))}</tbody>
            </table></div>
          </div>
        )}
        {!rows.length && <Empty>No dentists here yet.</Empty>}
      </Panel>
    </div>
  );
}

function InvoicesTab({ p }: { p: Practice }) {
  const l = useLab(); const navigate = useNavigate();
  const list = l.invoices.filter(i => i.practiceId === p.id && i.number).sort((a, b) => (b.issuedAt ?? '').localeCompare(a.issuedAt ?? ''));
  const open = l.invoices.filter(i => i.practiceId === p.id && !i.number && ['ready', 'month-end'].includes(i.status));
  return (
    <Panel title="Invoices" sub={open.length ? `${open.length} not sent yet (Ready to send or building at month end).` : undefined} right={open.length ? <button className={btn} onClick={() => navigate(url.invoices())}>Ready to send</button> : undefined}>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px]">
        <thead><tr><th className={th}>Number</th><th className={th}>Who pays</th><th className={th}>Issued · due</th><th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Left to pay</th><th className={th}>Status</th></tr></thead>
        <tbody>{list.map(i => { const late = isOverdue(l, i); return (
          <tr key={i.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.invoice(i.id))}>
            <td className={`${td} font-medium`}>{i.number}</td><td className={td}>{payerName(l, i.payer)}{i.dentistId && i.payer.type !== 'dentist' ? <span className="text-[#717182]"> · {l.dentists.find(d => d.id === i.dentistId)?.name}</span> : ''}</td>
            <td className={`${td} whitespace-nowrap`}>{fmtD(i.issuedAt!)}<span className={`block text-[11px] ${late ? 'text-[#C62828] font-semibold' : 'text-[#A0A0B0]'}`}>due {fmtD(i.dueAt!)}</span></td>
            <td className={`${td} text-right tabular-nums`}>{gbp(invTotal(l, i))}</td><td className={`${td} text-right tabular-nums`}>{owedOn(l, i) ? gbp(owedOn(l, i)) : '—'}</td>
            <td className={td}><span className="flex flex-wrap gap-1"><Pill tone={late ? 'red' : i.status === 'paid' ? 'green' : 'gray'}>{late ? 'Overdue' : INV_STATUS[i.status]}</Pill>{i.disputed && <Pill tone="purple">Disputed</Pill>}</span></td>
          </tr>); })}</tbody>
      </table></div>
      {!list.length && <Empty>No invoices yet.</Empty>}
    </Panel>
  );
}

function PaymentsTab({ p }: { p: Practice }) {
  const l = useLab(); const navigate = useNavigate();
  const money = l.moneyIn.filter(m => m.to?.type === 'practice' && m.to.id === p.id);
  const cns = l.creditNotes.filter(c => c.practiceId === p.id);
  return (
    <div className="space-y-4">
      <Panel title="Money in" right={<button className={btn} onClick={() => navigate(url.money)}><Plus className="w-3.5 h-3.5" /> Record a payment</button>}>
        <div className="overflow-x-auto"><table className="w-full min-w-[520px]">
          <thead><tr><th className={th}>Date</th><th className={th}>From</th><th className={th}>Reference</th><th className={`${th} text-right`}>Amount</th><th className={th}>Paid</th></tr></thead>
          <tbody>{money.map(m => (
            <tr key={m.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.allocate(m.id))}>
              <td className={td}>{fmtD(m.at)}</td><td className={td}>{m.payer}</td><td className={`${td} text-[#5A5568]`}>{m.ref}</td><td className={`${td} text-right tabular-nums`}>{gbp(m.amount)}</td>
              <td className={td}>{m.status === 'allocated' ? <span className="text-[11px] text-[#047857]">{m.result?.replace(/ opening:[0-9.]+/, '')}</span> : <Pill tone="amber">To allocate</Pill>}</td>
            </tr>))}</tbody>
        </table></div>
        {!money.length && <Empty>No payments recorded here yet.</Empty>}
      </Panel>
      {cns.length > 0 && <Panel title="Credit notes"><ul className="divide-y divide-[#F0EFF6]">{cns.map(c => <li key={c.id} className="flex justify-between gap-2 px-4 py-2 text-xs"><span><span className="font-medium">{c.number}</span> <span className="text-[#717182]">{fmtD(c.at)} · {c.reason}</span></span><span className="tabular-nums">{gbp(c.total)}</span></li>)}</ul></Panel>}
    </div>
  );
}

function StatementsTab({ p }: { p: Practice }) {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const [view, setView] = useState<Statement | null>(null);
  const list = [...l.statements].reverse().filter(s => s.payer.type === 'practice' && s.payer.id === p.id);
  return (
    <Panel title="Statements" right={canSee(v, 'monthEnd') && <button className={btn} onClick={() => { const id = statementToDate({ type: 'practice', id: p.id }); const st = getLab().statements.find(s => s.id === id); if (st) { toast.success(`${st.number} made (month to date)`); setView(st); } }}>Month to date</button>}>
      <div className="overflow-x-auto"><table className="w-full min-w-[480px]">
        <thead><tr><th className={th}>Number</th><th className={th}>Period</th><th className={`${th} text-right`}>Owed</th><th className={th}>Status</th></tr></thead>
        <tbody>{list.map(s => (
          <tr key={s.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => setView(s)}>
            <td className={`${td} font-medium`}>{s.number}</td><td className={td}>{fmtD(s.from)} – {fmtD(s.to)}{s.dentistId ? ` · ${l.dentists.find(d => d.id === s.dentistId)?.name}` : ''}</td><td className={`${td} text-right tabular-nums`}>{gbp(s.closing)}</td>
            <td className={td}>{s.status === 'replaced' ? <Pill>Replaced by {s.replacedBy}</Pill> : s.replaces ? <Pill tone="blue">Replaces {s.replaces}</Pill> : <Pill tone={s.status === 'sent' ? 'green' : 'amber'}>{s.status === 'sent' ? 'Sent' : 'Prepared'}</Pill>}</td>
          </tr>))}</tbody>
      </table></div>
      {!list.length && <Empty>No statements yet.</Empty>}
      {view && <Modal wide title={view.number} onClose={() => setView(null)}><StatementDoc l={l} st={view} /></Modal>}
    </Panel>
  );
}

function NotesTab({ p }: { p: Practice }) {
  const l = useLab(); const { toast } = useToast();
  const [text, setText] = useState('');
  const [remind, setRemind] = useState('');
  const notes = l.notes.filter(n => n.practiceId === p.id);
  return (
    <Panel title="Notes" sub="Calls, promises to pay, anything the next person should know.">
      <div className="px-4 py-3 flex flex-wrap gap-2 items-end border-b border-[#F0EFF6]">
        <input aria-label="Note" className={`${input} flex-1 min-w-[200px]`} placeholder="e.g. Spoke to Jo: paying Friday" value={text} onChange={e => setText(e.target.value)} />
        <Field label="Remind me (optional)"><input type="date" className={inputSm} value={remind} onChange={e => setRemind(e.target.value)} /></Field>
        <button className={btnPrimary} disabled={!text.trim()} onClick={() => { addNote(p.id, text.trim(), remind || undefined); setText(''); setRemind(''); toast.success('Note added'); }}>Add note</button>
      </div>
      <ul className="divide-y divide-[#F0EFF6]">{notes.map((n, k) => <li key={k} className="px-4 py-2.5 text-xs"><span className="text-[#A0A0B0] mr-2">{fmtD(n.at)} · {n.by}</span>{n.text}{n.remind && <span className="ml-2"><Pill tone="amber">Remind {fmtD(n.remind)}</Pill></span>}</li>)}</ul>
      {!notes.length && <Empty>No notes yet.</Empty>}
    </Panel>
  );
}

function SettingsTab({ p }: { p: Practice }) {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const can = canSee(v, 'customerMoney');
  const save = (patch: Partial<Practice>, msg = 'Saved') => { updatePractice(p.id, patch); toast.success(msg); };
  const [email, setEmail] = useState('');
  const [limit, setLimit] = useState(p.limit == null ? '' : String(p.limit));
  const [days, setDays] = useState(typeof p.terms === 'number' ? String(p.terms) : '');
  const [stopReason, setStopReason] = useState(p.onStop ?? '');
  const t = termsOf(p);
  const termsMode = t === 'eom' ? 'eom' : t == null ? 'default' : typeof t === 'object' ? 'day' : 'days';
  const [dom, setDom] = useState(typeof t === 'object' && t ? String(t.dayOfNextMonth) : '28');
  const dl = deliveryOf(p);
  return (
    <div className="space-y-4">
      <Panel title="Billing emails" sub="Tick who gets invoices and who gets statements.">
        <div className="overflow-x-auto"><table className="w-full min-w-[420px]">
          <thead><tr><th className={th}>Email</th><th className={th}>Invoices</th><th className={th}>Statements</th><th className={th} /></tr></thead>
          <tbody>{p.emails.map((e, k) => (
            <tr key={e.address}><td className={`${td} break-all`}>{e.address}</td>
              <td className={td}><input type="checkbox" aria-label={`Invoices to ${e.address}`} disabled={!can} checked={e.invoices} onChange={x => save({ emails: p.emails.map((y, n) => (n === k ? { ...y, invoices: x.target.checked } : y)) })} /></td>
              <td className={td}><input type="checkbox" aria-label={`Statements to ${e.address}`} disabled={!can} checked={e.statements} onChange={x => save({ emails: p.emails.map((y, n) => (n === k ? { ...y, statements: x.target.checked } : y)) })} /></td>
              <td className={td}>{can && <button className="text-[11px] text-[#C62828]" onClick={() => save({ emails: p.emails.filter((_, n) => n !== k) }, 'Email removed')}>Remove</button>}</td></tr>
          ))}</tbody>
        </table></div>
        {!p.emails.some(e => e.invoices) && <div className="px-4 pt-2"><Warn>{WHY.noEmail}</Warn></div>}
        {can && <div className="px-4 py-3 flex flex-wrap gap-2"><input aria-label="New billing email" className={`${input} flex-1 min-w-[200px]`} placeholder="accounts@practice.co.uk" value={email} onChange={e => setEmail(e.target.value)} /><button className={btn} disabled={!/.+@.+\..+/.test(email)} onClick={() => { save({ emails: [...p.emails, { address: email, invoices: true, statements: true }] }, 'Email added'); setEmail(''); }}>Add email</button></div>}
      </Panel>

      <Panel tour="delivery" title="How invoices reach them" sub="Where each invoice goes. Print with case puts the invoice and a patient statement in the box, even when it's emailed too.">
        <div className="px-4 py-3 space-y-3">
          <Seg value={dl.mode} onChange={m => can && save({ delivery: { ...dl, mode: m } } as Partial<Practice>, 'Delivery saved')} options={[{ value: 'every', label: 'Email every invoice' }, { value: 'statements-only', label: 'Statements only' }, ...(groupOf(l, p.id) ? [{ value: 'group-central' as const, label: 'Group’s central accounts' }] : [])]} />
          <Toggle on={dl.printWithCase} onChange={b => can && save({ delivery: { ...dl, printWithCase: b } } as Partial<Practice>, b ? 'Prints with the case' : 'Email only')} label="Print with case" />
          <p className="text-[11px] text-[#717182]">{dl.mode === 'statements-only' ? 'Invoices are still made and posted to Xero; they just aren’t emailed. The month-end statement lists them.' : dl.mode === 'group-central' ? `Every invoice goes to ${groupOf(l, p.id)?.name}’s head office, not the practice.` : 'Each invoice is emailed to the addresses ticked above when it’s sent.'}</p>
        </div>
      </Panel>

      <Panel tour="terms" title="Payment terms" sub={`Now: ${termsText(t, typeof l.business.terms === 'number' ? l.business.terms : 30)}.`}>
        <div className="px-4 py-3 flex flex-wrap items-end gap-3">
          <Seg value={termsMode} onChange={m => can && save({ terms: m === 'eom' ? 'eom' : m === 'default' ? null : m === 'day' ? { dayOfNextMonth: Number(dom) || 28 } : Number(days) || 30 } as Partial<Practice>)} options={[{ value: 'default', label: `Lab default (${l.business.terms} days)` }, { value: 'days', label: 'Days' }, { value: 'eom', label: 'End of the following month' }, { value: 'day', label: 'A set day of next month' }]} />
          {termsMode === 'day' && <label className="text-xs text-[#5A5568] inline-flex items-center gap-1.5">By the <input aria-label="Day of next month" disabled={!can} className={`${inputSm} w-14`} inputMode="numeric" value={dom} onChange={e => setDom(e.target.value)} onBlur={() => { const n = Math.min(28, Math.max(1, Number(dom) || 28)); save({ terms: { dayOfNextMonth: n } } as Partial<Practice>); }} /> of the following month</label>}
          {termsMode === 'days' && <input aria-label="Days" disabled={!can} className={`${inputSm} w-16`} inputMode="numeric" value={days} onChange={e => setDays(e.target.value)} onBlur={() => Number(days) > 0 && Number(days) !== p.terms && save({ terms: Number(days) })} />}
        </div>
      </Panel>

      <Panel tour="customer-limit" title="Overdue limit" sub={WHY.overLimit}>
        <div className="px-4 py-3 grid sm:grid-cols-3 gap-3">
          <Field label="Limit (£)" hint={`Blank = lab default ${gbp(l.rules.limits.practice)}`}><input disabled={!can} className={input} inputMode="decimal" value={limit} placeholder={String(l.rules.limits.practice)} onChange={e => setLimit(e.target.value)} onBlur={() => { const n = limit === '' ? null : Number(limit); if (n !== p.limit) save({ limit: n }, 'Limit saved'); }} /></Field>
          <Field label="Counts"><Seg value={p.limitCounts} onChange={c => can && save({ limitCounts: c })} options={[{ value: 'overdue', label: 'Overdue only' }, { value: 'all', label: 'All unpaid' }]} /></Field>
        </div>
        <div data-tour="hold-release" className="px-4 pb-3">
          <p className="text-[11px] font-semibold text-[#717182] mb-1.5">When over it</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {(Object.keys(OVER_LIMIT) as OverLimit[]).map(m => (
              <label key={m} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer ${p.overLimit === m ? 'border-[#4D8EF7] bg-[#F5F9FF]' : 'border-[#E0E0E6]'}`}>
                <input type="radio" name="over-limit" disabled={!can} checked={p.overLimit === m} onChange={() => save({ overLimit: m } as Partial<Practice>, 'Saved')} className="mt-0.5 accent-[#4D8EF7]" />
                <span><span className="font-medium text-[#030213]">{OVER_LIMIT[m]}</span><span className="block text-[11px] text-[#717182]">{OVER_LIMIT_HELP[m]}</span></span>
              </label>
            ))}
          </div>
        </div>
        {!l.rules.limits.on && <div className="px-4 pb-3"><Warn tone="blue">Overdue limits are off for the whole lab (Settings › Billing rules).</Warn></div>}
      </Panel>

      <Panel tour="on-stop" title="On stop" sub="New cases from this practice need accounts to confirm before they're accepted. Work already in the lab carries on.">
        <div className="px-4 py-3 flex flex-wrap items-end gap-3">
          <input aria-label="Reason for stop" disabled={!can} className={`${input} flex-1 min-w-[200px]`} placeholder="Reason, e.g. 90 days overdue, no reply" value={stopReason} onChange={e => setStopReason(e.target.value)} />
          {p.onStop ? <button className={btn} disabled={!can} onClick={() => { putOnStop(p.id, null); setStopReason(''); toast.success('Taken off stop'); }}><CheckCircle2 className="w-3.5 h-3.5" /> Take off stop</button>
            : <button className={btnDanger} disabled={!can || !stopReason.trim()} onClick={() => { putOnStop(p.id, stopReason.trim()); toast.success(`${p.name} is on stop`); }}><Ban className="w-3.5 h-3.5" /> Put on stop</button>}
        </div>
      </Panel>

      <Panel title="More settings">
        <div className="px-4 py-3"><More label="Show invoicing, statements, postage, late payment and reminders">
          <Field label="Invoices"><Seg value={p.cadence} onChange={c => can && save({ cadence: c })} options={[{ value: 'shipment', label: 'One per shipment' }, { value: 'month-end', label: 'One at month end' }]} /></Field>
          <Field label="Statement"><Seg value={p.statementLevel} onChange={c => can && save({ statementLevel: c })} options={[{ value: 'practice', label: 'One for the practice' }, { value: 'dentist', label: 'One per dentist' }]} /></Field>
          <Field label="Postage"><Seg value={p.postage} onChange={c => can && save({ postage: c })} options={[{ value: 'royal-mail', label: 'Royal Mail' }, { value: 'collection', label: 'They collect (no postage)' }]} /></Field>
          <Toggle on={p.postageOncePerDay} onChange={b => can && save({ postageOncePerDay: b })} label="Postage once per address per day" />
          <Toggle on={!p.lateOff} onChange={b => can && save({ lateOff: !b }, b ? 'Late charges on' : 'Late charges paused')} label="Late payment charges" />
          <Field label="Reminders"><select disabled={!can} className={input} value={p.reminders} onChange={e => save({ reminders: e.target.value as Practice['reminders'] })}><option value="lab">Lab schedule ({l.rules.reminders.days.join(', ')} days)</option><option value="none">No reminders</option><option value="later">Start later</option></select></Field>
        </More></div>
      </Panel>
    </div>
  );
}

// ── Dentist page ────────────────────────────────────────────────────────────
function DentistPage({ id }: { id: string }) {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const d = l.dentists.find(x => x.id === id);
  const [limit, setLimit] = useState(d?.limit == null ? '' : String(d.limit));
  const [act, setAct] = useState<'credit' | 'payment' | null>(null);
  const money = canSee(v, 'prices'); const can = canSee(v, 'customerMoney');
  const links = useMemo(() => l.links.filter(k => k.dentistId === id), [l, id]);
  if (!d) return <Panel><Empty>No such dentist (maybe merged). <button className="text-[#4D8EF7] underline" onClick={() => navigate(url.customers)}>Back to customers</button></Empty></Panel>;
  const lists = l.lists.filter(x => x.kind === 'dentist' && x.appliesTo.includes(d.id));
  const others = l.dentists.filter(x => x.duplicateOf === d.id);
  const selfPays = links.some(k => k.payer === 'dentist');
  const dl = deliveryOf(d);
  const homeP = links.find(k => k.payer === 'dentist')?.practiceId ?? links[0]?.practiceId;
  return (
    <div className="space-y-4 min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.customers)}><ArrowLeft className="w-3.5 h-3.5" /> Customers</button>
      <PageTitle title={d.name} sub={<>{selfPays && accountNo(d) && <span data-tour="account-no" className="font-medium text-[#030213]">Account {accountNo(d)} · </span>}{d.gdc ? `GDC ${d.gdc} · ` : ''}{d.emails.join(', ') || 'No email'}</>} right={<>{selfPays && <Pill tone="purple">Pays own bills</Pill>}{money && bandOf(l, d) && <Pill tone="purple">{bandOf(l, d)!.name}</Pill>}</>} />
      {can && selfPays && l.setup.invoicing.on && <div className="flex flex-wrap"><MoneyActions l={l} row={{ payer: { type: 'dentist', id: d.id }, dentistId: d.id }} onAct={setAct} /></div>}
      {act === 'credit' && <AddCredit payer={{ type: 'dentist', id: d.id }} dentistId={d.id} name={d.name} onClose={() => setAct(null)} />}
      {act === 'payment' && <RecordPayment payer={{ type: 'dentist', id: d.id }} name={d.name} acc={accountNo(d)} owed={owedBy(l, { type: 'dentist', id: d.id })} onClose={() => setAct(null)} />}
      <DupWarn d={d} />
      {others.map(o => <DupWarn key={o.id} d={o} />)}
      {money && selfPays && <div className="grid grid-cols-2 lg:grid-cols-3 gap-3"><Stat label="Owed" value={gbp(owedBy(l, { type: 'dentist', id: d.id }))} /><Stat label="Overdue" value={gbp(overdueBy(l, { type: 'dentist', id: d.id }))} /><Stat label="Account credit" value={gbp(d.credit)} /></div>}
      <Panel tour="customer-dentists" title="Practices" sub="Where they work, and who pays for their work at each.">
        <div className="overflow-x-auto"><table className="w-full min-w-[480px]">
          <thead><tr><th className={th}>Practice</th>{money && <><th className={th}>Who pays</th><th className={th}>Practice prices</th></>}</tr></thead>
          <tbody>{links.map(k => (
            <tr key={k.practiceId}><td className={`${td} font-medium`}><button className="hover:text-[#4D8EF7]" onClick={() => navigate(url.customer(k.practiceId, 'dentists'))}>{l.practices.find(p => p.id === k.practiceId)?.name}</button></td>
              {money && <><td className={td} data-tour="who-pays"><WhoPays k={k} d={d} /></td><td className={td}>{k.payer === 'dentist' ? <Toggle on={k.practicePricesApply} onChange={b => can && setLink(d.id, k.practiceId, { practicePricesApply: b })} label={k.practicePricesApply ? 'Apply' : 'Off'} /> : <span className="text-[11px] text-[#A0A0B0]">—</span>}</td></>}</tr>
          ))}</tbody>
        </table></div>
        {!links.length && <Empty>Not linked to a practice.</Empty>}
      </Panel>
      {money && (
        <Panel title="Their own prices and limit">
          <div className="px-4 py-3 space-y-3 text-xs">
            {lists.length ? lists.map(x => <p key={x.id}><span className="font-medium">{x.name}</span> <span className="text-[#717182]">· {x.pctOff ? `${x.pctOff}% off main` : ''}{Object.entries(x.fixed).map(([pid, pr]) => ` ${l.products.find(y => y.id === pid)?.name} ${gbp(pr)}`).join(',')} · {x.onlyAt?.length ? `only at ${x.onlyAt.map(pid => l.practices.find(y => y.id === pid)?.name).join(', ')}` : 'at every practice'}</span></p>) : <p className="text-[#717182]">No dentist list: they get the practice's prices. <button className="text-[#4D8EF7] hover:underline" onClick={() => navigate(url.catalog('lists'))}>Price lists</button></p>}
            <Field label="Overdue limit (£)" hint={`Blank = lab default ${gbp(l.rules.limits.dentist)}`}><input disabled={!can} className={`${input} max-w-[160px]`} inputMode="decimal" value={limit} placeholder={String(l.rules.limits.dentist)} onChange={e => setLimit(e.target.value)} onBlur={() => { const n = limit === '' ? null : Number(limit); if (n !== d.limit) { setDentistLimit(d.id, n); toast.success('Limit saved'); } }} /></Field>
            {d.credit > 0 && <p>Account credit <Price n={d.credit} /></p>}
          </div>
        </Panel>
      )}
      {money && selfPays && (
        <Panel tour="delivery" title="How their invoices reach them" sub="Billing contacts sit on the dentist because they pay their own bills.">
          <div className="px-4 py-3 space-y-2 text-xs text-[#5A5568]">
            <p><span className="font-medium text-[#030213]">{DELIVERY[dl.mode]}</span> to {d.emails.join(', ') || <span className="text-[#C62828]">no email yet: invoices print with the case until one is added</span>}{dl.printWithCase ? ' · also printed with the case' : ''}.</p>
            <p data-tour="terms">Terms: {termsText(termsOf(d) ?? (homeP ? termsOf(l.practices.find(x => x.id === homeP)) : null), typeof l.business.terms === 'number' ? l.business.terms : 30)}{termsOf(d) == null ? ' (from the practice)' : ''}.</p>
          </div>
        </Panel>
      )}
    </div>
  );
}

// ── Group page ──────────────────────────────────────────────────────────────
function GroupPage({ id }: { id: string }) {
  const l = useLab(); const v = useViewer(); const navigate = useNavigate(); const { toast } = useToast();
  const g = l.groups.find(x => x.id === id)!;
  const money = canSee(v, 'prices'); const can = canSee(v, 'customerMoney');
  const payer = { type: 'group' as const, id: g.id };
  return (
    <div className="space-y-4 min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.customers)}><ArrowLeft className="w-3.5 h-3.5" /> Customers</button>
      <PageTitle title={g.name} sub={`${g.practiceIds.length} practices · ${g.headOffice.name}, ${g.headOffice.email}`} />
      {money && (
        <Panel title="Who pays" sub={g.headOffice.pays ? 'Head office pays for every practice: one statement to head office.' : 'Each practice pays its own invoices.'}>
          <div className="px-4 py-3 flex flex-wrap items-center gap-4">
            <Toggle on={g.headOffice.pays} onChange={b => { if (!can) return; setGroup(g.id, { headOffice: { ...g.headOffice, pays: b } }); toast.success(b ? 'Head office pays from now' : 'Each practice pays from now'); }} label="Head office pays" />
            {g.headOffice.pays && <span className="text-xs">Owed {gbp(owedBy(l, payer))}</span>}
          </div>
        </Panel>
      )}
      <Panel tour="customers-list" title="Practices">
        <ul className="divide-y divide-[#F0EFF6]">{g.practiceIds.map(pid => { const p = l.practices.find(x => x.id === pid); if (!p) return null; return (
          <li key={pid}><button className="w-full text-left flex flex-wrap items-center gap-3 px-4 py-2.5 hover:bg-[#F8F9FC] text-xs" onClick={() => navigate(url.customer(pid))}><span className="flex-1 font-medium text-sm">{p.name}</span>{money && <span className="tabular-nums">{gbp(owedBy(l, { type: 'practice', id: pid }))} owed</span>}</button></li>
        ); })}</ul>
      </Panel>
    </div>
  );
}
