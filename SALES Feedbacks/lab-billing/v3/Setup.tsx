import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronDown, Circle, FileSpreadsheet, Link2, Loader2 } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { addDays, fmtDate, today } from '../format';
import { btn, btnPrimary, input, inputSm, td, th } from '../ui';
import { goLive, updateSetup, useV3, type Setup as SetupT } from './store';
import { base } from './bits';

// ── Turn on invoicing: one checklist, five steps, saves as you go ────────────
// We already know the lab's practices, dentists and services from its cases,
// so setup is mostly confirming what we found.

const STEPS: { key: keyof SetupT; tour: string; title: string; sub: string }[] = [
  { key: 'business', tour: 'setup-business', title: 'Your business', sub: 'What prints on every invoice' },
  { key: 'xero', tour: 'setup-accounting', title: 'Accounting', sub: 'Connect Xero; numbering and old balances carry on' },
  { key: 'matched', tour: 'setup-prices', title: 'Prices', sub: 'Your price list, matched to the scans you receive' },
  { key: 'customers', tour: 'setup-customers', title: 'Customers', sub: 'Practices and dentists, from your cases' },
  { key: 'goLive', tour: 'setup-golive', title: 'Go live', sub: 'Pick a start date and see last month as it would have looked' },
];

const TO_CONFIRM: [string, string][] = [
  ['Medit: Bruxism splint (hard)', 'Night guard'], ['3Shape: Temporary crown PMMA', 'Zirconia crown'], ['iTero: Implant abutment, custom', 'Implant crown (screw-retained)'],
  ['Medit: Wax-up, diagnostic', 'Porcelain veneer'], ['3Shape: Inlay / onlay', 'E.max crown'], ['iTero: Clear retainer, upper', 'Essix retainer'], ['Paper Rx: Soft reline', 'Denture reline'],
];
const CUSTOMERS: { name: string; dentists: number; xero: string | null; email: string | null; statement: 'practice' | 'dentist'; rhythm: string }[] = [
  { name: 'Parkside Dental', dentists: 4, xero: 'Parkside Dental Ltd', email: 'accounts@parkside.co.uk', statement: 'practice', rhythm: 'Per case' },
  { name: 'Hilltop Dental', dentists: 3, xero: 'Hilltop Dental Ltd', email: 'office@hilltopdental.co.uk', statement: 'practice', rhythm: 'Per case' },
  { name: 'Riverside Dental', dentists: 3, xero: 'Riverside Dental Care', email: 'manager@riversidedental.co.uk', statement: 'dentist', rhythm: 'Per case' },
  { name: 'Northgate Dental', dentists: 2, xero: 'Northgate Dental', email: 'accounts@northgate.dental', statement: 'practice', rhythm: 'Once a month' },
  { name: 'Oakwood Smiles', dentists: 2, xero: null, email: null, statement: 'practice', rhythm: 'Per case' },
  { name: 'Bridge Street Dental', dentists: 1, xero: 'Bridge St Dental', email: 'hello@bridgestreet.co.uk', statement: 'practice', rhythm: 'Per case' },
];

export default function Setup() {
  const s = useV3();
  const navigate = useNavigate();
  const { toast } = useToast();
  const st = s.setup;
  const done = { business: st.business, xero: st.xero, matched: st.matched, customers: st.customers, goLive: s.live } as Record<string, boolean>;
  const firstOpen = STEPS.find(x => !done[x.key])?.key ?? 'goLive';
  const [open, setOpen] = useState<string>(firstOpen);
  const count = Object.values(done).filter(Boolean).length;
  const finish = (key: string, patch: Partial<SetupT>, msg: string) => {
    updateSetup(patch); toast.success(msg);
    const nxt = STEPS[STEPS.findIndex(x => x.key === key) + 1];
    if (nxt) setOpen(nxt.key);
  };

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-xl font-semibold text-[#030213]">Turn on invoicing</h2><p className="text-sm text-[#717182] mt-0.5">Five steps, about 15 minutes. Leave whenever you like: each step saves.</p></div>
        <span className="text-xs font-semibold text-[#4D8EF7]">{count} of 5 done</span>
      </div>
      <div className="h-1.5 rounded-full bg-[#F0EFF6] overflow-hidden"><div className="h-full bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] transition-all" style={{ width: `${count * 20}%` }} /></div>

      {STEPS.map((step, k) => {
        const isOpen = open === step.key;
        return (
          <section key={step.key} data-tour={step.tour} className={`bg-white border rounded-xl ${isOpen ? 'border-[#C8D8FC] shadow-sm' : 'border-[#E0E0E6]'}`}>
            <button className="w-full flex items-center gap-3 px-4 py-3.5 text-left" onClick={() => setOpen(isOpen ? '' : step.key)}>
              {done[step.key] ? <CheckCircle2 className="w-5 h-5 text-[#43A047] flex-shrink-0" /> : <Circle className="w-5 h-5 text-[#D4CEE1] flex-shrink-0" />}
              <span className="flex-1 min-w-0"><span className="text-sm font-semibold text-[#030213]">{k + 1}. {step.title}</span><span className="block text-xs text-[#717182]">{step.sub}</span></span>
              <ChevronDown className={`w-4 h-4 text-[#A0A0B0] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="px-4 pb-4 pt-1 border-t border-[#F0EFF6]">
              {step.key === 'business' && <Business onDone={p => finish('business', { ...p, business: true }, 'Saved. This prints on every invoice')} />}
              {step.key === 'xero' && <Accounting connected={st.xero} onDone={() => finish('xero', { xero: true }, 'Xero connected. Numbering continues from INV-2418')} />}
              {step.key === 'matched' && <PricesStep uploaded={st.prices} onUpload={() => updateSetup({ prices: true })} onDone={() => finish('matched', { prices: true, matched: true }, 'All 38 order types matched to your prices')} />}
              {step.key === 'customers' && <Customers onDone={() => finish('customers', { customers: true }, '46 practices and 112 dentists confirmed')} />}
              {step.key === 'goLive' && <GoLive date={st.goLive} chosen={st.chosenOnly} ready={STEPS.slice(0, 4).every(x => done[x.key])} onDate={d => updateSetup({ goLive: d })} onChosen={c => updateSetup({ chosenOnly: c })} onGo={() => { goLive(); toast.success('Invoicing is live. Every shipped case now comes with its invoice'); navigate(base); }} />}
            </div>}
          </section>
        );
      })}
    </div>
  );
}

function Business({ onDone }: { onDone: (p: Partial<SetupT>) => void }) {
  const [vat, setVat] = useState('GB 284 1937 22');
  const [none, setNone] = useState(false);
  const [bank, setBank] = useState('Demo Dental Lab Ltd · 20-45-77 · 43819920');
  const [terms, setTerms] = useState(30);
  const [prefix, setPrefix] = useState('INV-');
  return (
    <div className="space-y-3 pt-3">
      <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F8F9FC] text-xs"><span className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center text-white font-bold">DD</span><div><p className="font-semibold text-[#030213]">Demo Dental Lab Ltd</p><p className="text-[#717182]">14 Foundry Yard, Leeds LS1 4AB · logo and address from your lab settings</p></div></div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs font-medium text-[#030213]">VAT number<input value={none ? '' : vat} disabled={none} onChange={e => setVat(e.target.value)} className={`${input} mt-1`} /><span className="mt-1 inline-flex items-center gap-1.5 font-normal text-[#717182]"><input type="checkbox" checked={none} onChange={e => setNone(e.target.checked)} className="accent-[#4D8EF7]" /> Not VAT registered</span></label>
        <label className="text-xs font-medium text-[#030213]">Bank details to print<input value={bank} onChange={e => setBank(e.target.value)} className={`${input} mt-1`} /></label>
        <label className="text-xs font-medium text-[#030213]">Payment terms (days)<input type="number" value={terms} onChange={e => setTerms(Number(e.target.value))} className={`${input} mt-1`} /></label>
        <label className="text-xs font-medium text-[#030213]">Invoice prefix<input value={prefix} onChange={e => setPrefix(e.target.value)} className={`${input} mt-1`} /></label>
      </div>
      <button className={btnPrimary} onClick={() => onDone({ vatNumber: none ? '' : vat, bank, terms, prefix })}>Check and save</button>
    </div>
  );
}

function Accounting({ connected, onDone }: { connected: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  if (connected) return <div className="pt-3 text-sm text-[#030213]"><p className="flex items-center gap-2 text-[#2E7D32] font-medium"><CheckCircle2 className="w-4 h-4" /> Connected to Xero (Demo Dental Lab Ltd)</p><p className="text-xs text-[#5A5568] mt-1">We found 58 customers, your last invoice INV-2417 (we'll continue from INV-2418), and £21,940 still owed from before. Nothing gets duplicated.</p></div>;
  return (
    <div className="pt-3 space-y-3">
      <p className="text-xs text-[#5A5568]">Your numbering and old balances carry on. Smile Genius reads your customers and what's owed, and posts invoices and payments back.</p>
      <div className="flex flex-wrap gap-2">
        <button className={btnPrimary} disabled={busy} onClick={() => { setBusy(true); setTimeout(() => { setBusy(false); onDone(); }, 1200); }}>{busy ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Approving in Xero…</> : <><Link2 className="w-3.5 h-3.5" /> Connect Xero</>}</button>
        <button className={btn} disabled>QuickBooks</button>
        <button className={btn} disabled>I don't use accounting software</button>
      </div>
    </div>
  );
}

function PricesStep({ uploaded, onUpload, onDone }: { uploaded: boolean; onUpload: () => void; onDone: () => void }) {
  return (
    <div className="pt-3 space-y-3">
      {!uploaded ? (
        <div className="flex flex-col items-center gap-2 py-6 border-2 border-dashed border-[#C8D8FC] rounded-xl bg-[#F5F9FF]">
          <FileSpreadsheet className="w-7 h-7 text-[#4D8EF7]" />
          <p className="text-sm text-[#030213]">Upload your price list</p>
          <p className="text-xs text-[#717182]">Excel, or an export from LabTrack, Transactor or Vevi</p>
          <button className={btnPrimary} onClick={onUpload}>Choose file (demo: price-list-2026.xlsx)</button>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#030213]"><CheckCircle2 className="w-4 h-4 inline text-[#43A047] mr-1" /><b>204 items</b> in 3 departments (Fixed, Removable, Ortho).</p>
          <div className="rounded-lg border border-[#E0E0E6]">
            <p className="px-3 py-2 text-xs text-[#5A5568] border-b border-[#F0EFF6]"><b className="text-[#030213]">Services we've seen:</b> the 38 order types in your past cases. 31 matched automatically; 7 to confirm.</p>
            <table className="w-full"><thead><tr><th className={th}>Order type in your cases</th><th className={th}>Your price list item</th></tr></thead>
              <tbody>{TO_CONFIRM.map(([ot, it]) => <tr key={ot}><td className={`${td} text-[#5A5568]`}>{ot}</td><td className={td}><select defaultValue={it} className={inputSm}>{[it, 'Zirconia crown', 'Night guard', 'Essix retainer', 'Denture reline'].filter((x, k, a) => a.indexOf(x) === k).map(x => <option key={x}>{x}</option>)}</select></td></tr>)}</tbody>
            </table>
          </div>
          <button className={btnPrimary} onClick={onDone}>Confirm 7 matches</button>
        </>
      )}
    </div>
  );
}

function Customers({ onDone }: { onDone: () => void }) {
  return (
    <div className="pt-3 space-y-3">
      <p className="text-sm text-[#030213]">We found <b>46 practices</b> and <b>112 dentists</b> in your cases; <b>41 matched</b> to Xero contacts. Practices pay by default; tick any dentist who pays their own bills.</p>
      <div className="overflow-x-auto rounded-lg border border-[#E0E0E6]">
        <table className="w-full">
          <thead><tr><th className={th}>Practice</th><th className={th}>Dentists</th><th className={th}>Xero contact</th><th className={th}>Billing email</th><th className={th}>Statement</th><th className={th}>Invoice</th></tr></thead>
          <tbody>{CUSTOMERS.map(c => (
            <tr key={c.name}>
              <td className={`${td} font-medium`}>{c.name}</td>
              <td className={td}>{c.dentists} <label className="ml-1 text-[10px] text-[#717182]"><input type="checkbox" className="accent-[#4D8EF7]" /> one pays own</label></td>
              <td className={`${td} ${c.xero ? 'text-[#5A5568]' : 'text-[#B45309]'}`}>{c.xero ?? 'No match: create in Xero'}</td>
              <td className={td}><input defaultValue={c.email ?? ''} placeholder="Missing" className={`${inputSm} w-48 ${c.email ? '' : 'border-[#F5C2C2] bg-[#FFF5F5]'}`} /></td>
              <td className={td}><select defaultValue={c.statement} className={inputSm}><option value="practice">Per practice</option><option value="dentist">Per dentist</option></select></td>
              <td className={td}><select defaultValue={c.rhythm} className={inputSm}><option>Per case</option><option>Once a month</option></select></td>
            </tr>))}</tbody>
        </table>
        <p className="px-3 py-2 text-[11px] text-[#A0A0B0] border-t border-[#F0EFF6]">Showing 6 of 46. 3 are missing a billing email (highlighted).</p>
      </div>
      <button className={btnPrimary} onClick={onDone}>Looks right</button>
    </div>
  );
}

function GoLive({ date, chosen, ready, onDate, onChosen, onGo }: { date: string; chosen: boolean; ready: boolean; onDate: (d: string) => void; onChosen: (c: boolean) => void; onGo: () => void }) {
  return (
    <div className="pt-3 space-y-3">
      <label className="block text-xs font-medium text-[#030213]">Start date<input type="date" value={date} min={today()} onChange={e => onDate(e.target.value)} className={`${inputSm} ml-2`} /></label>
      <p className="text-xs text-[#5A5568]">Cases shipped before {fmtDate(date || addDays(today(), 1))} stay with your old system.</p>
      <div className="p-3 rounded-lg bg-[#F5F9FF] border border-[#C8D8FC] text-sm text-[#1565C0]">If you'd been live last month: <b>412 invoices, £58,300</b>, 9 needing a decision.</div>
      <p className="text-xs text-[#5A5568]">When a case ships: <b className="text-[#030213]">Ask me</b> (change any time in Settings).</p>
      <label className="flex items-center gap-2 text-xs text-[#5A5568]"><input type="checkbox" checked={chosen} onChange={e => onChosen(e.target.checked)} className="accent-[#4D8EF7]" /> Start with chosen accounts only (a parallel run alongside your old system)</label>
      <button className={`${btnPrimary} !px-5 !py-2 !text-sm`} disabled={!ready} onClick={onGo}>Go live</button>
      {!ready && <p className="text-[11px] text-[#A0A0B0]">Finish steps 1 to 4 first.</p>}
    </div>
  );
}
