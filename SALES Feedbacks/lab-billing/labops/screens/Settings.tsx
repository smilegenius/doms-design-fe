import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, ShieldCheck } from 'lucide-react';
import { useToast } from '../../../../src/app/context/ToastContext';
import type { Business, Fault, LabState, Person, Role } from '../model';
import { canSee, fmtD } from '../engine';
import { connectXero, setPersonRole, updateBusiness, updatePerson, updateRules, useLab, useViewer } from '../store';
import { ROLE, WHY } from '../words';
import { OVER_LIMIT, OVER_LIMIT_HELP, zeroToXero } from './compat';
import { btn, btnPrimary, Empty, Field, input, inputSm, Modal, More, PageTitle, Panel, Pill, Seg, Tabs, td, th, Toggle, url, Warn } from '../kit';

// ── V1 · Settings: Team and access · Billing rules · Your business · Accounting

export type Tab = 'rules' | 'payments' | 'business' | 'accounting' | 'emails';

// Billing settings only. They live in the lab's own Settings page, under
// Settings › Billing and invoicing (BillingSettingsTab.tsx), which draws the tabs;
// this renders one tab's body. Production settings never show here.
export function settingsTabs(v: ReturnType<typeof useViewer>): { value: Tab; label: string }[] {
  return canSee(v, 'billingSettings') ? [
    { value: 'rules', label: 'Billing rules' }, { value: 'payments', label: 'Payments and reminders' },
    ...(v.role === 'admin' ? [{ value: 'business' as Tab, label: 'Your business' }] : []),
    { value: 'accounting', label: 'Accounting' }, { value: 'emails', label: 'Emails' },
  ] : [];
}
export default function Settings({ tab }: { tab: Tab }) {
  const v = useViewer(); const navigate = useNavigate();
  if (!settingsTabs(v).some(t => t.value === tab)) return <Panel><div className="p-6 text-sm text-[#5A5568] space-y-3"><p>Billing settings are for Admin and Accounts{tab === 'business' ? ' (Your business: Admin only)' : ''}.</p><button className={btn} onClick={() => navigate(url.home)}>Go to Billing</button></div></Panel>;
  return (
    <div className="space-y-4 min-w-0">
      {tab === 'rules' && <Rules part="rules" />}
      {tab === 'payments' && <Rules part="payments" />}
      {tab === 'business' && <BusinessTab />}
      {tab === 'accounting' && <Accounting />}
      {tab === 'emails' && <Emails />}
    </div>
  );
}

// ── Team and access ─────────────────────────────────────────────────────────
export function Team() {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const can = canSee(v, 'teamEdit');
  const [err, setErr] = useState<{ text: string; personId: string } | null>(null);
  const [newAdmin, setNewAdmin] = useState(false);
  const [depts, setDepts] = useState<Person | null>(null);
  const dn = (id: string) => l.departments.find(d => d.id === id)?.name ?? id;
  const change = (p: Person, role: Role) => { const e = setPersonRole(p.id, role); if (e) setErr({ text: e, personId: p.id }); else { setErr(null); toast.success(`${p.name} is now ${ROLE[role].label}`); } };
  const people = [...l.people].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  return (
    <div className="space-y-4">
      {err && <Warn tone="red" action={{ label: 'Choose another Admin', onClick: () => setNewAdmin(true) }}>{err.text}</Warn>}
      <Panel tour="team-access" title="People" sub="Access decides what each person sees. Bench people with no email sign in with a 4-digit PIN.">
        <div className="overflow-x-auto"><table className="w-full min-w-[760px]">
          <thead><tr><th className={th}>Person</th><th className={th}>Departments</th><th className={th}>Access</th><th className={th}>Switches</th><th className={th}>Sign in</th></tr></thead>
          <tbody>{people.map(p => (
            <tr key={p.id} className={p.active ? '' : 'opacity-50'}>
              <td className={`${td} font-medium`}>{p.name}{!p.active && <span className="ml-1"><Pill>Left</Pill></span>}{p.casesTouched != null && <span className="block text-[10px] text-[#A0A0B0] font-normal">{p.casesTouched} cases touched</span>}</td>
              <td className={td}><button disabled={!can} className="text-left hover:text-[#4D8EF7] disabled:hover:text-inherit" onClick={() => setDepts(p)}>{p.departments.length ? p.departments.map(dn).join(', ') : <span className="text-[#A0A0B0]">None</span>}</button></td>
              <td className={td}><select aria-label={`Access for ${p.name}`} disabled={!can || !p.active} className={inputSm} value={p.role} onChange={e => change(p, e.target.value as Role)}>{(Object.keys(ROLE) as Role[]).map(r => <option key={r} value={r}>{ROLE[r].label}</option>)}</select></td>
              <td className={td}>
                {p.role === 'full' && <Toggle on={!!p.seesPrices} onChange={b => can && updatePerson(p.id, { seesPrices: b })} label="Sees prices" />}
                {p.role === 'assigned' && <Toggle on={!!p.deptOnly} onChange={b => can && updatePerson(p.id, { deptOnly: b })} label="Department only" />}
                {(p.role === 'admin' || p.role === 'accounts') && <span className="text-[11px] text-[#A0A0B0]">{ROLE[p.role].text}</span>}
              </td>
              <td className={`${td} text-[#5A5568]`}>{p.pin ? <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> PIN ••••</span> : p.email}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </Panel>
      <div className="grid lg:grid-cols-2 gap-4">
        <Panel title="Access levels"><ul className="px-4 py-3 space-y-1.5 text-xs text-[#5A5568]">{(Object.keys(ROLE) as Role[]).map(r => <li key={r}><span className="font-medium text-[#030213]">{ROLE[r].label}:</span> {ROLE[r].text}</li>)}<li><span className="font-medium text-[#030213]">Department only</span> (Assigned): only lines given to them by name, not their department's queue.</li></ul></Panel>
        <Panel title="Departments"><ul className="divide-y divide-[#F0EFF6]">{l.departments.map(d => <li key={d.id} className="flex flex-wrap justify-between gap-2 px-4 py-2 text-xs"><span className="font-medium">{d.name}</span><span className="text-[#717182]">{l.people.filter(p => p.active && p.departments.includes(d.id)).map(p => p.name.split(' ')[0]).join(', ') || 'Nobody'}{d.leadId ? ` · lead ${l.people.find(p => p.id === d.leadId)?.name.split(' ')[0]}` : ''}</span></li>)}</ul></Panel>
      </div>
      <Panel title="Suppliers" sub="Work sent out (milling, implant parts, design). The step waits for them and turns At risk if they're late back.">
        <div className="overflow-x-auto"><table className="w-full min-w-[480px]"><thead><tr><th className={th}>Supplier</th><th className={th}>Does</th><th className={th}>Back in</th><th className={th}>How to send</th></tr></thead>
          <tbody>{l.suppliers.map(s => <tr key={s.id}><td className={`${td} font-medium`}>{s.name}</td><td className={td}>{s.does}</td><td className={td}>{s.leadDays} working day{s.leadDays === 1 ? "" : "s"}</td><td className={`${td} text-[#5A5568]`}>{s.sendBy}</td></tr>)}</tbody></table></div>
        {!l.suppliers.length && <Empty>No suppliers.</Empty>}
      </Panel>
      {newAdmin && <NewAdmin l={l} onClose={() => setNewAdmin(false)} onDone={() => { setErr(null); setNewAdmin(false); }} />}
      {depts && <DeptModal l={l} p={depts} onClose={() => setDepts(null)} />}
    </div>
  );
}

function NewAdmin({ l, onClose, onDone }: { l: LabState; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const cands = l.people.filter(p => p.active && p.role !== 'admin' && p.email);
  const [pick, setPick] = useState(cands[0]?.id ?? '');
  return (
    <Modal title="Make someone else Admin" sub={WHY.lastAdmin} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!pick} onClick={() => { setPersonRole(pick, 'admin'); toast.success(`${l.people.find(p => p.id === pick)?.name} is now Admin. You can change the other person now.`); onDone(); }}>Make Admin</button></>}>
      <select aria-label="New Admin" className={input} value={pick} onChange={e => setPick(e.target.value)}>{cands.map(p => <option key={p.id} value={p.id}>{p.name} ({ROLE[p.role].label})</option>)}</select>
    </Modal>
  );
}

function DeptModal({ l, p, onClose }: { l: LabState; p: Person; onClose: () => void }) {
  const { toast } = useToast();
  const [ids, setIds] = useState(p.departments);
  return (
    <Modal title={`${p.name}: departments`} sub="A person can be in several departments. They see each department's queue." onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} onClick={() => { updatePerson(p.id, { departments: ids }); toast.success('Departments saved'); onClose(); }}>Save</button></>}>
      <div className="space-y-1.5">{l.departments.map(d => <label key={d.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ids.includes(d.id)} onChange={e => setIds(s => e.target.checked ? [...s, d.id] : s.filter(x => x !== d.id))} />{d.name}</label>)}</div>
    </Modal>
  );
}

// ── Billing rules ───────────────────────────────────────────────────────────
function Num({ value, onSave, w = 'w-20', label, disabled }: { value: number; onSave: (n: number) => void; w?: string; label: string; disabled?: boolean }) {
  const [s, setS] = useState(String(value));
  return <input aria-label={label} disabled={disabled} className={`${inputSm} ${w}`} inputMode="decimal" value={s} onChange={e => setS(e.target.value)} onBlur={() => { const n = Number(s); if (!Number.isNaN(n) && n !== value) onSave(n); }} />;
}

function Rules({ part }: { part: 'rules' | 'payments' }) {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const can = canSee(v, 'billingSettings'); const R = l.rules;
  const save = (patch: Partial<LabState['rules']>) => { if (!can) return; updateRules(patch); toast.success('Billing rules saved'); };
  const FAULT: Record<Fault, string> = { lab: 'Our fault', shared: 'Shared fault', practice: 'Practice fault' };
  return (
    <div data-tour="billing-rules" className="space-y-4">
      {part === 'rules' && <>
      <Panel title="When a case ships">
        <div className="px-4 py-3 space-y-3">
          <Field label="Invoice"><Seg value={R.onShip} onChange={x => save({ onShip: x })} options={[{ value: 'ask', label: 'Ask each time (Send now / later)' }, { value: 'auto', label: 'Send automatically' }, { value: 'later', label: 'Always later' }]} /></Field>
          <Field label="Part-shipped cases" hint={WHY.partShipped}><Seg value={R.partShipped} onChange={x => save({ partShipped: x })} options={[{ value: 'now', label: 'Invoice what ships' }, { value: 'hold', label: 'Hold until complete' }]} /></Field>
          <Field label="Photo at ship"><Seg value={R.photo} onChange={x => save({ photo: x })} options={[{ value: 'off', label: 'Off' }, { value: 'optional', label: 'Optional' }, { value: 'required', label: 'Required' }]} /></Field>
        </div>
      </Panel>
      <Panel title="Remakes" sub="What a remake costs the practice, by whose fault it was.">
        <div className="px-4 py-3 flex flex-wrap gap-4">{(Object.keys(FAULT) as Fault[]).map(f => <Field key={f} label={`${FAULT[f]} (%)`}><Num label={`${FAULT[f]} percent`} disabled={!can} value={R.remake[f]} onSave={n => save({ remake: { ...R.remake, [f]: n } })} /></Field>)}</div>
      </Panel>
      <Panel title="Prices">
        <div className="px-4 py-3"><Toggle on={R.practicePricesForSelfPaying} onChange={b => save({ practicePricesForSelfPaying: b })} label="Self-paying dentists get the practice's prices when lower" /><p className="mt-1 text-[11px] text-[#717182]">Can also be turned off for one dentist on the customer's Dentists tab.</p></div>
      </Panel>
      <Panel tour="over-limit-default" title="Overdue limits" sub={WHY.overLimit}>
        <div className="px-4 py-3 space-y-3">
          <Toggle on={R.limits.on} onChange={b => save({ limits: { ...R.limits, on: b } })} label="Use overdue limits" />
          {R.limits.on && <div className="flex flex-wrap gap-4">
            <Field label="Practice default (£)"><Num label="Practice limit" w="w-24" disabled={!can} value={R.limits.practice} onSave={n => save({ limits: { ...R.limits, practice: n } })} /></Field>
            <Field label="Dentist default (£)"><Num label="Dentist limit" w="w-24" disabled={!can} value={R.limits.dentist} onSave={n => save({ limits: { ...R.limits, dentist: n } })} /></Field>
          </div>}
          <ul className="text-[11px] text-[#5A5568] space-y-1">{(Object.keys(OVER_LIMIT) as (keyof typeof OVER_LIMIT)[]).map(m => <li key={m}><span className="font-medium text-[#030213]">{OVER_LIMIT[m]}:</span> {OVER_LIMIT_HELP[m]}</li>)}</ul>
          <p className="text-[11px] text-[#717182]">Chosen per account on the customer’s Settings tab. Flag only is the default.</p>
        </div>
      </Panel>
      </>}
      {part === 'payments' && <>
      <Panel tour="alloc-rules" title="How payments are matched" sub="The bank feed checks every few minutes. Each payment runs through these in order.">
        <ol className="px-4 py-3 space-y-1.5 text-xs text-[#5A5568] list-decimal ml-4">
          <li><span className="font-medium text-[#030213]">Invoice numbers in the reference</span> pay those invoices first.</li>
          <li><span className="font-medium text-[#030213]">Exact whole balance</span> ticks everything.</li>
          <li><span className="font-medium text-[#030213]">Exact single invoice</span> ticks that one.</li>
          <li><span className="font-medium text-[#030213]">Practice name, dentist name or account number</span> in the reference finds the account, then oldest first.</li>
          <li><span className="font-medium text-[#030213]">Nobody found:</span> it waits on To do as a payment to allocate by hand. Choose who paid once and the bank name is remembered.</li>
        </ol>
      </Panel>
      <Panel title="Late payment" sub={WHY.late}>
        <div className="px-4 py-3 space-y-3">
          <Toggle on={R.late.on} onChange={b => save({ late: { ...R.late, on: b } })} label="Charge late payment" />
          {R.late.on && <>
            <div className="flex flex-wrap gap-4">
              <Field label="Base rate (%)"><Num label="Base rate" disabled={!can} value={R.late.baseRate} onSave={n => save({ late: { ...R.late, baseRate: n } })} /></Field>
              <Field label="Plus (%)"><Num label="Margin" disabled={!can} value={R.late.margin} onSave={n => save({ late: { ...R.late, margin: n } })} /></Field>
              <Field label="Late after (days)"><Num label="Late after days" disabled={!can} value={R.late.afterDays} onSave={n => save({ late: { ...R.late, afterDays: n } })} /></Field>
            </div>
            <More>
              <Toggle on={R.late.auto} onChange={b => save({ late: { ...R.late, auto: b } })} label="Add charges to the next invoice automatically (at most once a month per invoice)" />
              <Toggle on={R.late.compensation} onChange={b => save({ late: { ...R.late, compensation: b } })} label="Fixed sum once per invoice (£40 / £70 / £100)" />
            </More>
          </>}
        </div>
      </Panel>
      <Panel title="Reminders" sub="Emails to the practice about overdue invoices.">
        <div className="px-4 py-3 space-y-3">
          <Toggle on={R.reminders.on} onChange={b => save({ reminders: { ...R.reminders, on: b } })} label="Send reminders" />
          {R.reminders.on && <Field label="Days after the due date" hint="Comma separated, e.g. 7, 14, 30"><RemDays days={R.reminders.days} disabled={!can} onSave={d => save({ reminders: { ...R.reminders, days: d } })} /></Field>}
        </div>
      </Panel>
      </>}
    </div>
  );
}
function RemDays({ days, onSave, disabled }: { days: number[]; onSave: (d: number[]) => void; disabled?: boolean }) {
  const [s, setS] = useState(days.join(', '));
  return <input aria-label="Reminder days" disabled={disabled} className={`${inputSm} w-40`} value={s} onChange={e => setS(e.target.value)} onBlur={() => { const d = s.split(',').map(x => Number(x.trim())).filter(n => n > 0); if (d.join() !== days.join()) onSave(d); }} />;
}

// ── Your business ───────────────────────────────────────────────────────────
function BusinessTab() {
  const l = useLab(); const { toast } = useToast();
  const b = l.business;
  const [d, setD] = useState<Business>(structuredClone(b));
  const dirty = JSON.stringify(d) !== JSON.stringify(b);
  const f = (k: keyof Business) => (e: React.ChangeEvent<HTMLInputElement>) => setD(x => ({ ...x, [k]: e.target.value }));
  return (
    <div className="space-y-4">
      <Panel title="On every document" sub="The letterhead and footer of invoices, credit notes and statements.">
        <div className="grid sm:grid-cols-2 gap-3 px-4 py-3">
          <Field label="Business name"><input className={input} value={d.name} onChange={f('name')} /></Field>
          <Field label="Accounts contact"><input className={input} value={d.contact} onChange={f('contact')} /></Field>
          <Field label="Phone"><input className={input} value={d.phone} onChange={f('phone')} /></Field>
          <Field label="Email"><input className={input} value={d.email} onChange={f('email')} /></Field>
          <Field label="Address (one line per row)"><textarea className={`${input} h-20`} value={d.address.join('\n')} onChange={e => setD(x => ({ ...x, address: e.target.value.split('\n') }))} /></Field>
          <Field label="Payment terms (days)"><input className={input} inputMode="numeric" value={d.terms} onChange={e => setD(x => ({ ...x, terms: Number(e.target.value) || 0 }))} /></Field>
        </div>
      </Panel>
      <Panel title="Registration">
        <div className="px-4 py-3 space-y-3">
          <Toggle on={d.vatRegistered} onChange={v => setD(x => ({ ...x, vatRegistered: v }))} label="VAT registered" />
          {!d.vatRegistered && <p className="text-[11px] text-[#717182]">{WHY.vatNone}</p>}
          <div className="grid sm:grid-cols-2 gap-3">
            {d.vatRegistered && <Field label="VAT number"><input className={input} value={d.vatNumber} onChange={f('vatNumber')} /></Field>}
            <Field label="Company number"><input className={input} value={d.companyNo} onChange={f('companyNo')} /></Field>
            <Field label="DAMAS"><input className={input} value={d.damas} onChange={f('damas')} /></Field>
            <Field label="MHRA registration"><input className={input} value={d.mhra} onChange={f('mhra')} /></Field>
          </div>
        </div>
      </Panel>
      <Panel title="Bank details (printed for BACS)">
        <div className="grid sm:grid-cols-2 gap-3 px-4 py-3">
          {([['name', 'Bank'], ['accountName', 'Account name'], ['sortCode', 'Sort code'], ['accountNo', 'Account number']] as const).map(([k, label]) => <Field key={k} label={label}><input className={input} value={d.bank[k]} onChange={e => setD(x => ({ ...x, bank: { ...x.bank, [k]: e.target.value } }))} /></Field>)}
        </div>
      </Panel>
      {dirty && <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-[#C8D8FC] bg-white shadow-lg px-4 py-3"><span className="text-xs text-[#5A5568] flex-1">Unsaved changes. Documents already sent keep the old details.</span><button className={btn} onClick={() => setD(structuredClone(b))}>Undo changes</button><button className={btnPrimary} onClick={() => { updateBusiness(d); toast.success('Business details saved'); }}>Save</button></div>}
    </div>
  );
}

// ── Accounting ──────────────────────────────────────────────────────────────
function Accounting() {
  const l = useLab(); const v = useViewer(); const { toast } = useToast();
  const x = l.xero; const b = l.business;
  const queued = l.invoices.filter(i => i.xero === 'not-connected').length;
  return (
    <div data-tour="xero" className="space-y-4">
      <Panel title="Xero" sub={x.connected ? 'Connected. Invoices, credit notes and batch payments post as they happen.' : WHY.xeroQueue}
        right={x.connected ? <Pill tone="green">Connected</Pill> : <Pill tone="amber">Not connected</Pill>}>
        <div className="px-4 py-3 space-y-3 text-xs text-[#5A5568]">
          {!x.connected && <Warn action={v.role === 'admin' ? { label: 'Connect Xero', onClick: () => { connectXero(); toast.success('Xero connected: open invoices posted'); } } : undefined}>{queued || x.queue} posting{(queued || x.queue) === 1 ? '' : 's'} waiting as "Not yet in Xero". Invoices still go to practices as normal.</Warn>}
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-[#F0EFF6] px-3 py-2"><p className="text-[10px] text-[#717182]">Next invoice</p><p className="text-sm font-semibold">{b.prefixes.inv}{b.next.inv}</p></div>
            <div className="rounded-lg border border-[#F0EFF6] px-3 py-2"><p className="text-[10px] text-[#717182]">Next credit note</p><p className="text-sm font-semibold">{b.prefixes.cn}{String(b.next.cn).padStart(4, '0')}</p></div>
            <div className="rounded-lg border border-[#F0EFF6] px-3 py-2"><p className="text-[10px] text-[#717182]">Next statement</p><p className="text-sm font-semibold">{b.prefixes.st}{b.next.st}</p></div>
          </div>
          <p><span className="font-medium text-[#030213]">Lock date:</span> {x.lockDate ? `${fmtD(x.lockDate)}. Nothing can be dated on or before it; months up to it can't be reopened.` : 'None.'}</p>
          <p><span className="font-medium text-[#030213]">Numbering</span> carries on from the portal when Xero is connected.</p>
          <div data-tour="zero-xero" className="rounded-lg border border-[#F0EFF6] px-3 py-2.5">
            <Toggle on={zeroToXero(l)} onChange={b => { if (!canSee(v, 'billingSettings')) return; updateRules({ zeroToXero: b } as Partial<LabState['rules']>); toast.success(b ? '£0 invoices will go to Xero' : '£0 invoices stay out of Xero'); }} label="Send £0 invoices to Xero" />
            <p className="text-[11px] text-[#717182] mt-1">Off by default: a £0 invoice (a warranty remake, a free try-in) is kept here for the record but not posted, so Xero isn’t cluttered.</p>
          </div>
          <p><span className="font-medium text-[#030213]">Bank feed:</span> {x.connected ? 'payments arrive from the Xero bank feed (and Revolut, if connected) every few minutes, and land in Money in.' : 'none until Xero is connected. Record payments or upload a bank CSV.'}</p>
        </div>
      </Panel>
      <Panel title="Activity" sub="Every posting, newest first.">
        <ul className="divide-y divide-[#F0EFF6] max-h-96 overflow-y-auto">{x.log.map((e, k) => <li key={k} className="px-4 py-2 text-xs text-[#5A5568] flex gap-2"><Link2 className="w-3 h-3 mt-0.5 text-[#A0A0B0] flex-shrink-0" /><span><span className="text-[#A0A0B0] mr-1.5">{fmtD(e.at)}</span>{e.text}</span></li>)}</ul>
        {!x.log.length && <Empty>Nothing yet.</Empty>}
      </Panel>
    </div>
  );
}

// ── Emails: what customers get, with the words filled in ─────────────────────
function Emails() {
  const l = useLab();
  const b = l.business;
  const items = [
    { key: 'invoice', title: 'Invoice', when: 'When an invoice is sent (at ship, or from Ready to send).', subject: `Invoice {number} from ${b.name}`, body: `Hello {practice},\n\nPlease find invoice {number} for {amount}, due {due}. Case {case} for {patient}.\nYour account number is {account}: please quote it with your payment.\n\n${b.name}` },
    { key: 'statement', title: 'Statement', when: 'Month end, after month-end invoices go out.', subject: `Statement for {month} from ${b.name}`, body: `Hello {practice},\n\nYour statement for {month} is attached. Balance {balance}, of which {overdue} is overdue.\nAccount {account}.\n\n${b.name}` },
    { key: 'reminder', title: 'Reminder', when: `Overdue invoices, ${l.rules.reminders.on ? `${l.rules.reminders.days.join(', ')} days after the due date` : 'reminders are off'}.`, subject: `Reminder: {number} is overdue`, body: `Hello {practice},\n\nInvoice {number} for {amount} was due on {due}. If you’ve paid, thank you, please ignore this.\nAccount {account}.\n\n${b.name}` },
    { key: 'credit', title: 'Credit note', when: 'When a credit note is made.', subject: `Credit note {number} from ${b.name}`, body: `Hello {practice},\n\nCredit note {number} for {amount}: {reason}.\n\n${b.name}` },
  ];
  return (
    <div data-tour="emails" className="space-y-4">
      <Warn tone="blue">Words in {'{braces}'} are filled in for each customer. Who receives each email is set per account (billing emails and “How invoices reach them”).</Warn>
      {items.map(x => (
        <Panel key={x.key} title={x.title} sub={x.when}>
          <div className="px-4 py-3 space-y-2 text-xs">
            <p><span className="text-[#717182]">From</span> {b.email || 'accounts@your-lab'} · <span className="text-[#717182]">Subject</span> <span className="font-medium">{x.subject}</span></p>
            <pre className="whitespace-pre-wrap font-sans text-[#5A5568] bg-[#F8F9FC] rounded-lg p-3 border border-[#F0EFF6]">{x.body}</pre>
          </div>
        </Panel>
      ))}
    </div>
  );
}
