// The Settings sections UAT has and the prototype didn't: practice / lab info, services, teeth
// chart, scanners, inbox, subscription and bulk actions. Edits are kept while the page is open.
import { ReactNode, useState } from 'react';
import {
  ArrowRight, Building2, Check, ChevronDown, ChevronUp, Copy, FileText, FolderDown, FolderOpen, Layers, LineChart, ListChecks, Mail,
  Pencil, Printer, ScanLine, Receipt, Triangle, User, Users, Zap, type LucideIcon,
} from 'lucide-react';
import Toggle from '../components/Toggle';
import { useToast } from '../context/ToastContext';
import { UatToothIcon } from './icons';
import { FOCUS } from './ui';

export type UatTabId = 'practice-info' | 'lab-info' | 'lab-services' | 'teeth' | 'uat-integrations' | 'uat-scanners' | 'scanner-integration' | 'inbox' | 'subscription' | 'bulk';
export interface UatTab<T extends string> { id: T; label: string; description: string; icon: LucideIcon }

/** UAT's order for each portal; ids the prototype already had keep their name. */
export const UAT_CLINIC_TABS: UatTab<string>[] = [
  { id: 'personal', label: 'Personal Info', description: 'Your account profile', icon: User },
  { id: 'practice-info', label: 'Practice Info', description: 'Practice details', icon: Building2 },
  { id: 'users', label: 'User Management', description: 'Team members & roles', icon: Users },
  { id: 'teeth', label: 'Teeth chart', description: 'Tooth numbering', icon: LineChart },
  { id: 'uat-integrations', label: 'Integrations', description: 'Dentally', icon: ScanLine },
  { id: 'uat-scanners', label: 'Scanners', description: 'Scanner accounts', icon: ScanLine },
  { id: 'scanner-integration', label: 'Scanner Integration', description: 'Connected accounts', icon: ScanLine },
  { id: 'inbox', label: 'Prescription Email Inbox', description: 'Your unique address', icon: Mail },
  { id: 'dispatch-label', label: 'Dispatch Label', description: 'Blank A4 label', icon: Printer },
];
export const UAT_LAB_TABS: UatTab<string>[] = [
  { id: 'personal', label: 'Personal Info', description: 'Your account profile', icon: User },
  { id: 'lab-info', label: 'Lab Info', description: 'Lab details', icon: Building2 },
  { id: 'lab-services', label: 'Services', description: 'What you make', icon: Layers },
  { id: 'users', label: 'User Management', description: 'Team members & roles', icon: Users },
  { id: 'teeth', label: 'Teeth chart', description: 'Tooth numbering', icon: LineChart },
  { id: 'scanner-integration', label: 'Scanner Integration', description: 'Connected accounts', icon: ScanLine },
  { id: 'subscription', label: 'Subscription', description: 'Plan & billing', icon: Receipt },
  { id: 'case-scoring', label: 'Case Scoring', description: 'Weights & bands', icon: FileText },
  { id: 'bulk', label: 'Bulk Actions', description: 'Download options', icon: ListChecks },
];

function Card({ title, sub, action, children, flush }: { title: string; sub?: string; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <div className="bg-white rounded-xl border border-[#E6EAF2] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-6 py-4 bg-[#F8F9FC] border-b border-[#E6EAF2]">
        <div><h3 className="text-sm font-semibold text-[#030213]">{title}</h3>{sub && <p className="text-xs text-[#5A5568] mt-0.5">{sub}</p>}</div>
        {action}
      </div>
      <div className={flush ? '' : 'px-6 py-5'}>{children}</div>
    </div>
  );
}

/** Details shown two to a row; Edit turns every value into an input. */
export function InfoForm({ title, fields, columns = 2, children }: { title: string; fields: { label: string; value: string }[]; columns?: 2 | 3; children?: ReactNode }) {
  const { toast } = useToast();
  const [saved, setSaved] = useState(() => fields.map(f => f.value));
  const [draft, setDraft] = useState<string[] | null>(null);
  const action = draft ? (
    <span className="flex gap-2">
      <button type="button" onClick={() => setDraft(null)} className={`h-8 px-3 rounded-lg border border-[#E0E0E6] bg-white text-xs font-medium text-[#3A3F4D] hover:bg-[#F8F9FC] ${FOCUS}`}>Cancel</button>
      <button type="button" onClick={() => { setSaved(draft); setDraft(null); toast.success(`${title} saved`); }} className={`h-8 px-3 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] ${FOCUS}`}>Save</button>
    </span>
  ) : (
    <button type="button" onClick={() => setDraft(saved)} className={`inline-flex items-center gap-1.5 text-[13px] font-medium text-[#3B82F6] rounded ${FOCUS}`}><Pencil className="w-3.5 h-3.5" />Edit</button>
  );
  return (
    <Card title={title} action={action}>
      <div className={`grid grid-cols-1 ${columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {fields.map((f, i) => (
          <label key={f.label} className="block py-4 pr-5 border-b border-[#EEF1F6] last:border-b-0">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-[#5A5568] mb-1">{f.label}</span>
            {draft
              ? <input value={draft[i]} onChange={e => setDraft(d => d!.map((v, j) => (j === i ? e.target.value : v)))} className="w-full h-9 px-3 rounded-lg border border-[#D6DEEC] text-[13px] outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20" />
              : <span className="text-[13px] text-[#030213]">{saved[i] || '—'}</span>}
          </label>
        ))}
      </div>
      {children}
    </Card>
  );
}

const SCANNERS = ['iTero', 'Medit', '3Shape', 'Dexis', 'DS Core', 'Shining 3D'];
function ScannerRows({ counted }: { /** "N Accounts Connected", as in Scanner Integration. */ counted?: boolean }) {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<Record<string, string[]>>(counted ? { iTero: ['Smile Genius iTero'] } : {});
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [name, setName] = useState('');
  return (
    <ul className="space-y-4 max-w-[860px]">
      {SCANNERS.map(s => {
        const list = accounts[s] ?? [];
        return (
          <li key={s} className="border border-[#E0E4EC] rounded-xl">
            <div className="px-4 py-3 flex flex-wrap items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#7C83F2] text-white text-xs font-semibold flex items-center justify-center">{s[0].toUpperCase()}</span>
              <span className="text-[13px] font-medium text-[#1B225D]">{s}</span>
              <button type="button" onClick={() => { setAdding(adding === s ? null : s); setName(''); }} className={`h-7 px-3 rounded-md text-[11px] font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] hover:opacity-90 ${FOCUS}`}>Add Account</button>
              <span className={`ml-auto h-7 px-3 rounded-full inline-flex items-center text-xs ${list.length ? 'bg-[#D8F8E2] text-[#15803D] font-medium' : 'bg-[#DDDEE1] text-[#4A4A55]'}`}>
                {counted ? `${list.length} Account${list.length === 1 ? '' : 's'} Connected` : list.length ? 'Connected' : 'Not set'}
              </span>
              {list.length > 0 && (
                <button type="button" aria-label={`${open === s ? 'Hide' : 'Show'} ${s} accounts`} aria-expanded={open === s} onClick={() => setOpen(open === s ? null : s)} className={`p-1 rounded text-[#5A5568] ${FOCUS}`}>
                  <ChevronDown className={`w-4 h-4 transition-transform ${open === s ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>
            {adding === s && (
              <form className="px-4 pb-4 flex gap-2" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; setAccounts(a => ({ ...a, [s]: [...(a[s] ?? []), name.trim()] })); setAdding(null); toast.success(`${s} account added`); }}>
                <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Account name" aria-label={`${s} account name`} className="flex-1 h-9 px-3 rounded-lg border border-[#D6DEEC] text-[13px] outline-none focus:border-[#4D8EF7]" />
                <button disabled={!name.trim()} className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-[#3578E5] disabled:opacity-50">Add</button>
              </form>
            )}
            {open === s && <ul className="border-t border-[#EEF1F6] px-4 py-2">{list.map(a => <li key={a} className="py-1.5 text-[13px] text-[#3A3F4D]">{a}</li>)}</ul>}
          </li>
        );
      })}
    </ul>
  );
}

const SERVICE_GROUPS: { name: string; items: string[] }[] = [
  { name: 'Single Unit', items: ['Crown', 'Veneer', 'Inlay/Onlay', 'Implant Abutment', 'Screw Retained Crown', 'Post and Core Retained Crown'] },
  { name: 'Bridge', items: ['Abutment', 'Pontic', 'Screw Retained', 'Implant Abutment', 'Post and Core Retained', 'Crown (Bridge)'] },
  { name: 'Orthodontics', items: ['Clear Aligners', 'Retainers'] },
  { name: 'Denture', items: ['Denture'] },
  { name: 'Appliances', items: ['Splint', 'Night Guard', 'Whitening Tray'] },
];
function ServicesPanel() {
  const { toast } = useToast();
  const all = SERVICE_GROUPS.flatMap(g => g.items.map(i => `${g.name}/${i}`));
  const [on, setOn] = useState(() => new Set(all));
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const shown = draft ?? on;
  const flip = (s: Set<string>, k: string) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; };
  return (
    <Card title="Services" action={draft ? (
      <span className="flex gap-2">
        <button type="button" onClick={() => setDraft(null)} className="h-8 px-3 rounded-lg border border-[#E0E0E6] bg-white text-xs font-medium">Cancel</button>
        <button type="button" onClick={() => { setOn(draft); setDraft(null); toast.success('Services saved'); }} className="h-8 px-3 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7]">Save</button>
      </span>
    ) : <button type="button" onClick={() => setDraft(new Set(on))} className={`inline-flex items-center gap-1.5 text-[13px] font-medium text-[#3B82F6] rounded ${FOCUS}`}><Pencil className="w-3.5 h-3.5" />Edit</button>}>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 items-start">
        {SERVICE_GROUPS.map(g => (
          <div key={g.name} className="space-y-2">
            <button type="button" aria-expanded={!closed.has(g.name)} onClick={() => setClosed(c => flip(c, g.name))} className="w-full flex items-center gap-2 py-1 text-[13px] text-[#1B225D]">
              <Triangle className={`w-2.5 h-2.5 fill-current transition-transform ${closed.has(g.name) ? 'rotate-180' : ''}`} />{g.name}
            </button>
            {!closed.has(g.name) && g.items.map(i => {
              const k = `${g.name}/${i}`, ticked = shown.has(k);
              return (
                <button key={k} type="button" disabled={!draft} aria-pressed={ticked} title={i} onClick={() => setDraft(d => flip(d!, k))}
                  className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-md bg-[#F8F9FB] text-left ${draft ? 'hover:bg-[#EEF4FF]' : 'cursor-default'} ${ticked ? '' : 'opacity-50'}`}>
                  <span className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[#A59DFF] to-[#4D8EF7] text-white flex items-center justify-center flex-shrink-0">
                    <UatToothIcon className="w-4 h-4" color="#fff" />
                    {ticked && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#1B225D] flex items-center justify-center"><Check className="w-2.5 h-2.5" strokeWidth={3} /></span>}
                  </span>
                  <span className="text-xs font-medium text-[#030213] truncate">{i}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </Card>
  );
}

const CHARTS = ['FDI (World Dental Federation Notation)', 'Palmer Notation', 'Universal Numbering System'];
function TeethPanel() {
  const { toast } = useToast();
  const [v, setV] = useState(CHARTS[0]);
  return (
    <Card title="Teeth Chart">
      <fieldset className="divide-y divide-[#EEF1F6] -my-2">
        <legend className="sr-only">Tooth numbering</legend>
        {CHARTS.map(c => (
          <label key={c} className="flex items-center gap-2.5 py-4 text-[13px] text-[#030213] cursor-pointer">
            <input type="radio" name="teeth-chart" checked={v === c} onChange={() => { setV(c); toast.success(`Teeth chart set to ${c.split(' (')[0]}`); }} className="w-4 h-4 accent-[#2F7BE5]" />{c}
          </label>
        ))}
      </fieldset>
    </Card>
  );
}

function InboxPanel() {
  const { toast } = useToast();
  const address = 'smilegenius.prescriptions@inbox.example';
  return (
    <div className="bg-white rounded-xl border border-[#E6EAF2] overflow-hidden">
      <p className="px-6 py-4 text-[13px] font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7]">YOUR UNIQUE PRESCRIPTION INBOX</p>
      <div className="p-6">
        <div className="flex gap-2">
          <input readOnly value={address} aria-label="Prescription inbox address" className="flex-1 min-w-0 h-11 px-4 rounded-lg border border-[#D6DEEC] bg-[#F8F9FC] text-[13px] text-[#030213]" />
          <button type="button" onClick={() => { navigator.clipboard?.writeText(address).catch(() => {}); toast.success('Address copied'); }} className={`inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-[#C8D8FC] text-[13px] font-medium text-[#2F7BE5] hover:bg-[#F3F7FF] ${FOCUS}`}><Copy className="w-4 h-4" />Copy</button>
        </div>
        <p className="mt-3 text-xs text-[#5A5568]">Forward a prescription to this address and it becomes a draft in Lab Work.</p>
      </div>
    </div>
  );
}

function IntegrationsPanel() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  return (
    <Card title="Integrations">
      <div className="border border-[#E0E4EC] rounded-xl max-w-[860px]">
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`w-full px-4 py-3 flex items-center gap-2.5 text-left rounded-xl ${FOCUS}`}>
          <span className="w-8 h-8 rounded-full bg-[#7C83F2] text-white text-xs font-semibold flex items-center justify-center">D</span>
          <span className="text-[13px] font-medium text-[#1B225D]">Dentally</span>
          <span className="ml-auto h-7 px-3 rounded-full inline-flex items-center text-xs bg-[#DDDEE1] text-[#4A4A55]">Not Connected</span>
          {open ? <ChevronUp className="w-4 h-4 text-[#5A5568]" /> : <ChevronDown className="w-4 h-4 text-[#5A5568]" />}
        </button>
        {open && (
          <div className="border-t border-[#EEF1F6] px-4 py-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5A5568]">Connect Dentally to bring patients and appointments into Smile Genius.</p>
            <button type="button" onClick={() => toast.success('Dentally sign-in opens here (demo)')} className={`h-9 px-4 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] ${FOCUS}`}>Connect</button>
          </div>
        )}
      </div>
    </Card>
  );
}

const PLAN_TABS = ['Overview', 'Plans', 'Usage', 'Billing', 'Invoices'] as const;
function SubscriptionPanel() {
  const [tab, setTab] = useState<(typeof PLAN_TABS)[number]>('Overview');
  const Box = ({ k, v, s }: { k: string; v: string; s?: string }) => (
    <div className="rounded-lg border border-white/25 bg-white/10 px-4 py-3"><p className="text-[10px] uppercase text-white/80">{k}</p><p className="text-sm font-semibold mt-1">{v}{s && <span className="ml-1 text-[11px] font-normal">{s}</span>}</p></div>
  );
  const rows = (items: [string, string][]) => <dl className="divide-y divide-[#EEF1F6]">{items.map(([k, v]) => <div key={k} className="py-3.5 flex justify-between gap-4 text-[13px]"><dt className="text-[#5A5568]">{k}</dt><dd className="font-medium text-[#030213] text-right">{v}</dd></div>)}</dl>;
  return (
    <Card title="Subscription">
      <div className="flex flex-col md:flex-row gap-4">
        <div role="tablist" aria-orientation="vertical" className="md:w-[170px] flex-shrink-0 border border-[#E6EAF2] rounded-xl p-2.5 self-start">
          {PLAN_TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`w-full h-11 px-4 rounded-lg text-left text-[13px] ${FOCUS} ${tab === t ? 'bg-[#DFF0FD] font-semibold text-[#1B225D]' : 'text-[#1B225D] hover:bg-[#F5F8FF]'}`}>{t}</button>)}
        </div>
        <div className="flex-1 min-w-0 border border-[#E6EAF2] rounded-xl p-4">
          {tab === 'Overview' && (
            <div className="rounded-xl p-5 text-white bg-gradient-to-br from-[#1B225D] via-[#2B3D94] to-[#4D8EF7]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 h-6 px-3 rounded-full bg-white/15 text-[10px] font-semibold"><Zap className="w-3 h-3" />CURRENT PLAN</span>
                <span className="h-6 px-3 rounded-full bg-[#DDF7E4] text-[#15803D] text-[11px] font-semibold inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#22A55B]" />Active</span>
              </div>
              <p className="mt-4 text-lg font-semibold">Early Adopter</p>
              <p className="text-[11px] text-white/85">Subscribed since 28 Nov 2026</p>
              <p className="mt-3 text-lg font-semibold">£129.00 <span className="text-[11px] font-normal">/monthly</span></p>
              <div className="mt-4 space-y-2"><Box k="Included cases" v="350" /><Box k="Overage rate" v="£0.80" s="/case" /><Box k="Renews on" v="28 Dec 2026" /></div>
              <ul className="mt-4 flex flex-wrap gap-2">{['All cases in one place', 'Automations', 'Free customer support', 'Free maintenance', 'Free upgrades', 'Everything included for 2 years', 'Priority Support'].map(f => <li key={f} className="h-6 px-3 rounded-md bg-white/15 text-[11px] inline-flex items-center gap-1.5"><span className="w-1 h-1 rounded-full bg-white" />{f}</li>)}</ul>
            </div>
          )}
          {tab === 'Plans' && rows([['Early Adopter', '£129.00 /monthly · current plan'], ['Included cases', '350 a month'], ['Overage', '£0.80 a case']])}
          {tab === 'Usage' && (
            <div className="py-2">
              <p className="text-[13px] text-[#5A5568]">Cases used this period</p>
              <p className="text-2xl font-semibold text-[#030213] mt-1">212 <span className="text-sm font-normal text-[#5A5568]">of 350</span></p>
              <div className="mt-3 h-2 rounded-full bg-[#EEF1F6] overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7]" style={{ width: '61%' }} /></div>
            </div>
          )}
          {tab === 'Billing' && rows([['Billing cycle', 'Monthly'], ['Next payment', '£129.00 on 28 Dec 2026'], ['Billing email', 'invoices@smilegeniuslab.example']])}
          {tab === 'Invoices' && rows([['28 Nov 2026 · Early Adopter', '£129.00 · Paid']])}
        </div>
      </div>
    </Card>
  );
}

const ATTRS: [string, string][] = [['Patient name', 'Jane Smith'], ['Practice name', 'Bright Smiles Dental'], ['Dentist name', 'Dr Sam Lee'], ['Lab name', 'Precision Dental Lab'], ['Service name(s)', 'Crown + Veneer'], ['Order date', '18-Nov-2026']];
function BulkPanel() {
  const [on, setOn] = useState<string[]>(['Patient name']);
  return (
    <Card title="Bulk Actions" sub="Settings for actions run on several cases at once from the Case Listing.">
      <div className="border border-[#E0E4EC] rounded-xl overflow-hidden">
        <div className="p-4 flex items-start gap-3">
          <span className="w-9 h-9 rounded-lg bg-[#EEF4FF] text-[#2F7BE5] flex items-center justify-center flex-shrink-0"><FolderDown className="w-5 h-5" /></span>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-[#030213]">Download Files <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#F1F3F7] text-[10px] font-medium text-[#5A5568]">{on.length}/4</span></p>
            <p className="text-xs text-[#5A5568] max-w-sm">Each case gets its own folder in the zip. Choose up to 4 attributes to follow the case ID in the folder name.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[#F1F3F7] text-[11px] text-[#3A3F4D] whitespace-nowrap"><Users className="w-3 h-3" />Applies to everyone in your lab</span>
        </div>
        <div className="px-4 py-3 bg-[#EAF3FF]">
          <p className="text-[10px] font-medium uppercase tracking-wide text-[#5A5568]">Folder name preview</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium">
            <FolderOpen className="w-4 h-4 text-[#2F7BE5]" /><span className="px-2.5 py-1.5 rounded-md text-white bg-gradient-to-r from-[#8F86F2] to-[#3578E5]">SG-1042</span>
            {on.map(a => <span key={a} className="contents"><span aria-hidden>_</span><span className="px-2.5 py-1.5 rounded-md bg-white text-[#030213]">{ATTRS.find(x => x[0] === a)![1]}</span></span>)}
          </p>
        </div>
        <div className="px-4 py-2 bg-[#F3F5F9] flex justify-between text-xs text-[#3A3F4D]"><span>Attribute</span><span className="text-[10px] uppercase tracking-wide">Include</span></div>
        <ul className="px-4 divide-y divide-[#EEF1F6]">
          <li className="py-3 flex items-center justify-between"><span><span className="block text-[13px] text-[#030213]">Case ID</span><span className="text-[11px] text-[#5A5568]">e.g. SG-1042</span></span><span className="h-6 px-2.5 rounded-full bg-[#EAF3FF] text-[11px] font-medium text-[#2F7BE5] inline-flex items-center">Always first</span></li>
          {ATTRS.map(([a, eg]) => (
            <li key={a} className="py-3 flex items-center justify-between"><span><span className="block text-[13px] text-[#030213]">{a}</span><span className="text-[11px] text-[#5A5568]">e.g. {eg}</span></span>
              <Toggle on={on.includes(a)} disabled={!on.includes(a) && on.length >= 4} onChange={() => setOn(o => (o.includes(a) ? o.filter(x => x !== a) : [...o, a]))} />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function UatSettingsPanel({ tab }: { tab: string }) {
  switch (tab) {
    case 'practice-info': return <InfoForm title="Practice Info" fields={[
      { label: 'Name of the practice', value: 'Smile Genius Manchester' }, { label: 'Contact no.', value: '+44 20 7946 0123' },
      { label: 'Website', value: 'smilegenius.example' }, { label: 'Country', value: 'United Kingdom' },
      { label: 'Address', value: '1 Smile Lane' }, { label: 'City', value: 'Manchester' },
      { label: 'Postal code', value: 'M1 1AA' }, { label: 'Practice code', value: 'SGM-01' },
    ]} />;
    case 'lab-info': return <InfoForm title="Lab Info" fields={[
      { label: 'Name of the lab', value: 'Smile Genius Lab' }, { label: 'Invoices email', value: 'invoices@smilegeniuslab.example' },
      { label: 'City', value: 'London' }, { label: 'Country', value: 'United Kingdom' },
      { label: 'Contact no.', value: '+44 20 7946 0012' }, { label: 'Address', value: '' },
      { label: 'Postal code', value: 'SW1A 1AA' }, { label: 'Website', value: '' },
      { label: 'Postal delivery address', value: '14 Harbour Street, London' },
    ]}>
      <div className="pt-4">
        <p className="text-[10px] font-medium uppercase tracking-wide text-[#5A5568] mb-2">Days and hours</p>
        {DAYS.map(d => <p key={d} className="flex items-center gap-3 py-1 text-[13px] text-[#030213]"><span className="w-[88px] font-medium">{d}</span>12:00 AM<ArrowRight className="w-3.5 h-3.5 text-[#6A6A7A]" />11:00 PM</p>)}
      </div>
    </InfoForm>;
    case 'lab-services': return <ServicesPanel />;
    case 'teeth': return <TeethPanel />;
    case 'uat-integrations': return <IntegrationsPanel />;
    case 'uat-scanners': return <Card title="Scanners"><ScannerRows /></Card>;
    case 'scanner-integration': return <Card title="Scanner Integration"><ScannerRows counted /></Card>;
    case 'inbox': return <InboxPanel />;
    case 'subscription': return <SubscriptionPanel />;
    case 'bulk': return <BulkPanel />;
    default: return null;
  }
}
