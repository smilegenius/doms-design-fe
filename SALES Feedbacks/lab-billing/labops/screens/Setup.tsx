import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Power, Sparkles } from 'lucide-react';
import { Team } from './Settings';
import { assignStep, confirmStep, connectXero, mapOrderType, mergeDentists, priceCheck, setPersonRole, switchInvoicing, switchProduction, updateBusiness, updateRules, useLab, useViewer } from '../store';
import { canSee, fmtD, gbp as gbpE, product } from '../engine';
import { addDays, monthOf, prevMonth } from '../../format';
import type { LabState, Role } from '../model';
import { ROLE } from '../words';
import { btn, btnPrimary, Field, input, inputSm, Modal, More, PageTitle, Panel, Pill, Seg, Toggle, Warn, Why, url } from '../kit';

import { SupplierList } from './Suppliers';

// ── Setup: one checklist, one step per page, two switches ────────────────────
// Every step opens filled in from what the portal already has. The lab checks
// it and presses Confirm. Nothing switches on by itself.

export const SETUP_STEPS: { n: number; title: string; brings: string; does: string; doneWhen: string }[] = [
  { n: 0, title: 'Connect your sources', brings: 'Nothing yet: this lab has no cases in the portal.', does: 'Connect each scanner portal you use, add the practices that send impressions, and invite practices to the clinic portal.', doneWhen: 'Sources connected, or "Impressions only" chosen' },
  { n: 1, title: 'Products and their steps', brings: 'Order types from every past case, grouped into suggested products. A starter catalog with a default route for each product.', does: 'Confirm or split the suggested products. Map leftover order types. Edit the routes you care about.', doneWhen: 'Every order type seen in the last 90 days is mapped or set to Ask each time' },
  { n: 2, title: 'Access levels (departments come with production)', brings: 'Every existing user, with how many cases they’ve worked. Departments suggested from the routes.', does: 'Put people in departments and pick an access level for each. Add suppliers named in routes.', doneWhen: 'Every route step has a department, and at least one Admin exists' },
  { n: 3, title: 'Customers', brings: 'Practices and dentists from past cases. Likely duplicates. Practices that share an owner, suggested as groups.', does: 'Merge duplicates. Set groups. Tick dentists who pay their own bills.', doneWhen: 'No unresolved duplicates' },
  { n: 4, title: 'Your business', brings: 'Logo, address and contact details from lab settings.', does: 'VAT number or Not VAT registered, bank details, payment terms, invoice prefix, DAMAS and MHRA, and where job numbers carry on from.', doneWhen: 'Required fields filled' },
  { n: 5, title: 'Accounting', brings: 'Nothing until connected.', does: 'Connect Xero, or pick Not connected yet and type what each practice owed on go-live day.', doneWhen: 'Xero connected, or numbering start set' },
  { n: 6, title: 'Prices', brings: 'The main list from step 1. Price lists found in the uploaded file or in Xero.', does: 'Check the main list. Add practice and dentist lists. Run the price check on your biggest accounts.', doneWhen: 'Every product has a main price, and the price check has been opened once' },
  { n: 7, title: 'Billing rules', brings: 'Sensible defaults.', does: 'When each product is billed (ship or each stage), per-shipment or month-end accounts, overdue limits and late payment.', doneWhen: 'Saved' },
  { n: 8, title: 'Go live', brings: 'A preview of what last month would have looked like.', does: 'Pick a start date. You can start with chosen accounts only, as a parallel run.', doneWhen: 'Invoicing switched on' },
];
/** Step 0 shows only for a lab that had nothing connected. */
export function setupProgress(l: LabState) {
  const show0 = l.id === 'coastline' || l.setup.done[0] !== undefined;
  const steps = SETUP_STEPS.filter(s => s.n > 0 || show0);
  return { show0, total: steps.length, done: steps.filter(s => l.setup.done[s.n]).length };
}

export default function Setup({ step }: { step?: number }) {
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  if (!canSee(v, 'setup')) return <Warn>Setup is for Admin and Accounts.</Warn>;
  if (step == null || Number.isNaN(step) || !SETUP_STEPS.some(s => s.n === step)) return <Overview />;
  const s = SETUP_STEPS.find(x => x.n === step)!;
  const p = setupProgress(l);
  const order = SETUP_STEPS.filter(x => x.n > 0 || p.show0).map(x => x.n);
  const k = order.indexOf(step);
  const done = !!l.setup.done[step];
  const assigned = l.setup.assigned[step];
  const admin = v.role === 'admin';
  const goNext = () => navigate(k < order.length - 1 ? url.setup(order[k + 1]) : url.setup());

  return (
    <div className="space-y-4">
      <button className="inline-flex items-center gap-1 text-xs font-medium text-[#4D8EF7] hover:underline" onClick={() => navigate(url.setup())}><ArrowLeft className="w-3.5 h-3.5" /> All setup steps</button>
      <PageTitle title={`Step ${step}: ${s.title}`} sub={`${p.done} of ${p.total} steps done. Saves as you go; you can come back to any step.`}
        right={done ? <Pill tone="green"><CheckCircle2 className="w-3 h-3" /> Confirmed</Pill> : <Pill tone="amber">To confirm</Pill>} />

      <Panel tour={`setup-step-${step}`}>
        <div className="grid sm:grid-cols-3 gap-3 px-4 py-3 border-b border-[#F0EFF6] text-xs">
          <div><p className="font-semibold text-[#717182] uppercase text-[10px] tracking-wide">We brought</p><p className="text-[#030213] mt-1">{s.brings}</p></div>
          <div><p className="font-semibold text-[#717182] uppercase text-[10px] tracking-wide">You do</p><p className="text-[#030213] mt-1">{s.does}</p></div>
          <div><p className="font-semibold text-[#717182] uppercase text-[10px] tracking-wide">Done when</p><p className="text-[#030213] mt-1">{s.doneWhen}</p></div>
        </div>
        <div className="px-4 py-4"><StepBody n={step} /></div>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-[#F0EFF6] bg-[#FCFCFE] rounded-b-xl">
          {admin && (
            <label className="inline-flex items-center gap-2 text-xs text-[#717182] mr-auto">Give this step to
              <select className={inputSm} value={assigned ?? ''} onChange={e => assignStep(step, e.target.value)}>
                <option value="">Me</option>
                {l.people.filter(x => x.active && x.email && x.id !== v.personId).map(x => <option key={x.id} value={x.id}>{x.name} ({ROLE[x.role].label})</option>)}
              </select>
            </label>
          )}
          {step !== 8 && <button className={btnPrimary} onClick={() => { confirmStep(step); goNext(); }}>{done ? 'Confirm again and continue' : 'Confirm and continue'} <ArrowRight className="w-3.5 h-3.5" /></button>}
          {step !== 8 && done && <button className={btn} onClick={goNext}>Skip to next</button>}
        </div>
      </Panel>
    </div>
  );
}

function Overview() {
  const l = useLab();
  const navigate = useNavigate();
  const p = setupProgress(l);
  const steps = SETUP_STEPS.filter(s => s.n > 0 || p.show0);
  const row = (n: number) => { const s = SETUP_STEPS.find(x => x.n === n)!; const d = !!l.setup.done[n]; const a = l.setup.assigned[n];
    return (
      <li key={n}><button onClick={() => navigate(url.setup(n))} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC]">
        {d ? <CheckCircle2 className="w-5 h-5 text-[#047857] flex-shrink-0" /> : <Circle className="w-5 h-5 text-[#C8C8D0] flex-shrink-0" />}
        <span className="flex-1 min-w-0"><span className="block text-sm font-medium text-[#030213]">{n}. {s.title}</span><span className="block text-[11px] text-[#717182]">{s.doneWhen}</span></span>
        {a && !d && <Pill tone="purple">Given to {l.people.find(x => x.id === a)?.name.split(' ')[0]}</Pill>}
        <ArrowRight className="w-4 h-4 text-[#A0A0B0]" />
      </button></li>
    ); };
  return (
    <div className="space-y-4">
      <PageTitle title="Set up invoicing" sub={`${p.done} of ${p.total} steps done. Your cases keep flowing through Smile Genius as they do today; these steps add invoicing on top. Each step opens filled in from what the portal already has: confirm, don’t configure.`} />
      <Panel tour="setup-checklist" title="Foundation" sub="Your catalog, who can see what, and your customers">
        <ul className="divide-y divide-[#F0EFF6]">{steps.filter(s => s.n <= 3).map(s => row(s.n))}</ul>
      </Panel>
      <Panel title="Invoicing" sub="Your business, accounting, prices and rules">
        <ul className="divide-y divide-[#F0EFF6]">{steps.filter(s => s.n >= 4).map(s => row(s.n))}</ul>
      </Panel>
      <InvoicingSwitch />
      <details data-tour="release-2" className="rounded-xl border border-[#E0E0E6] bg-white">
        <summary className="cursor-pointer list-none flex flex-wrap items-center gap-2 px-4 py-3 text-xs"><Pill tone="gray">Release 2</Pill><span className="font-semibold text-[#5A5568]">Production: routes, My work, departments</span><span className="text-[#A0A0B0]">Not needed for invoicing. Open to see what comes next.</span></summary>
        <div className="px-4 pb-4"><ProductionSwitch /></div>
      </details>
    </div>
  );
}

function ProductionSwitch() {
  const l = useLab();
  const [mode, setMode] = useState<'new' | 'with-current'>('with-current');
  const [ask, setAsk] = useState(false);
  const ready = [1, 2, 3].every(n => l.setup.done[n]);
  const on = l.setup.production.on;
  const inLab = l.cases.filter(c => c.lines.some(x => !['Shipped', 'Delivered', 'Cancelled', 'Not Approved'].includes(x.status)));
  const byProduct = new Map<string, number>();
  inLab.forEach(c => c.lines.forEach(x => { const n = product(l, x.productId)?.name; if (n) byProduct.set(n, (byProduct.get(n) ?? 0) + 1); }));
  return (
    <section data-tour="switch-production" className={`rounded-xl border-2 ${on ? 'border-[#A7F3D0] bg-[#F0FDF7]' : 'border-dashed border-[#C8D8FC] bg-white'} p-4 space-y-3`}>
      <div className="flex flex-wrap items-center gap-3">
        <Power className={`w-5 h-5 ${on ? 'text-[#047857]' : 'text-[#4D8EF7]'}`} />
        <div className="flex-1 min-w-[200px]"><p className="text-sm font-semibold text-[#030213]">Production switch {on ? 'is on' : 'is off'}</p>
          <p className="text-xs text-[#717182]">{on ? `On since ${fmtD(l.setup.production.from ?? l.today)} (${l.setup.production.mode === 'new' ? 'new cases only' : 'new cases plus the ones in the lab'}). Routes, My work, assignment and due dates are running.` : 'Turns on routes, My work, assignment and due dates. Free and solo labs can skip it and still invoice.'}</p></div>
        {!on && <button className={btnPrimary} disabled={!ready} onClick={() => setAsk(true)} title={ready ? '' : 'Confirm steps 1 to 3 first'}>Turn production on</button>}
      </div>
      {!on && !ready && <p className="text-[11px] text-[#92400E]">Confirm steps 1 to 3 first.</p>}
      {ask && (
        <Modal title="Turn production on" sub="Here is what starts happening when you press it." onClose={() => setAsk(false)}
          footer={<><button className={btn} onClick={() => setAsk(false)}>Cancel</button><button data-tour="confirm-action" className={btnPrimary} onClick={() => { switchProduction(mode); setAsk(false); }}>Turn production on</button></>}>
          <div className="space-y-3 text-xs">
            <Seg value={mode} onChange={setMode} options={[{ value: 'new', label: 'New cases only' }, { value: 'with-current', label: 'New cases plus the ones in the lab' }]} />
            {mode === 'new' ? <p className="text-[#5A5568]">Cases accepted from today follow their routes. Work already here finishes the old way.</p> : (
              <div className="space-y-1"><p className="text-[#5A5568]">{inLab.length} cases in the lab now. Each group is placed at a step in bulk; fix single cases after.</p>
                <ul className="divide-y divide-[#F0EFF6] border border-[#F0EFF6] rounded-lg">{[...byProduct].map(([n, c]) => <li key={n} className="flex justify-between px-3 py-1.5"><span>{n}</span><span className="text-[#717182]">{c} {c === 1 ? 'line' : 'lines'} · at their current step</span></li>)}{!byProduct.size && <li className="px-3 py-2 text-[#A0A0B0]">Nothing in the lab yet. Paper jobs can be booked in from Cases.</li>}</ul></div>
            )}
            <ul className="list-disc pl-4 text-[#5A5568] space-y-0.5"><li>Every new line starts at step 1 of its route.</li><li>People see their queue in My work.</li><li>No invoices: that is the invoicing switch.</li></ul>
          </div>
        </Modal>
      )}
    </section>
  );
}

function InvoicingSwitch() {
  const l = useLab();
  const navigate = useNavigate();
  const on = l.setup.invoicing.on;
  const missing = [1, 2, 3, 4, 5, 6, 7].filter(n => !l.setup.done[n]);
  return (
    <section data-tour="switch-invoicing" className={`rounded-xl border-2 ${on ? 'border-[#A7F3D0] bg-[#F0FDF7]' : 'border-dashed border-[#DDD6FE] bg-white'} p-4`}>
      <div className="flex flex-wrap items-center gap-3">
        <Power className={`w-5 h-5 ${on ? 'text-[#047857]' : 'text-[#7C6BFF]'}`} />
        <div className="flex-1 min-w-[200px]"><p className="text-sm font-semibold text-[#030213]">Invoicing switch {on ? 'is on' : 'is off'}</p>
          <p className="text-xs text-[#717182]">{on ? `On since ${fmtD(l.setup.invoicing.from ?? l.today)}${l.setup.invoicing.chosenOnly?.length ? `, parallel run for ${l.setup.invoicing.chosenOnly.length} accounts` : ''}. Drafts, the ship prompt and the Billing area are running.` : 'Turns on draft invoices, the ship prompt and the Billing area from a start date.'}</p>
          {!on && missing.length > 0 && <p className="text-[11px] text-[#92400E] mt-1">Still to confirm: {missing.map(n => `step ${n}`).join(', ')}.</p>}</div>
        {!on && <button className={btnPrimary} onClick={() => navigate(url.setup(8))}>Go live…</button>}
      </div>
    </section>
  );
}

// ── Step bodies ──────────────────────────────────────────────────────────────
function StepBody({ n }: { n: number }) {
  const l = useLab();
  if (n === 0) return <Step0 l={l} />;
  if (n === 1) return <Step1 l={l} />;
  if (n === 2) return <Step2 l={l} />;
  if (n === 3) return <Step3 l={l} />;
  if (n === 4) return <Step4 l={l} />;
  if (n === 5) return <Step5 l={l} />;
  if (n === 6) return <Step6 l={l} />;
  if (n === 7) return <Step7 l={l} />;
  return <Step8 l={l} />;
}

const Count = ({ n, label }: { n: number | string; label: string }) => <div className="px-3 py-2 rounded-lg bg-[#F8F9FC] border border-[#F0EFF6]"><p className="text-lg font-semibold text-[#030213] tabular-nums">{n}</p><p className="text-[11px] text-[#717182]">{label}</p></div>;

function Step0({ l }: { l: LabState }) {
  const scanners = [...new Set(l.orderTypes.map(o => o.scanner))];
  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Count n={scanners.length} label="Scanner portals connected" /><Count n={l.practices.length} label="Practices added" /><Count n={l.cases.length} label="Cases in the portal" /><Count n="Off" label="Bring in 90 days of history" /></div>
      {scanners.length === 0 && <Warn tone="blue">No scanners: this lab works from impressions. Skip straight to the starter catalog in step 1. You can connect a scanner later.</Warn>}
      <p className="text-[#717182]">History cases, if you bring them in, are never queued or billed.</p>
    </div>
  );
}

function Step1({ l }: { l: LabState }) {
  const navigate = useNavigate();
  const real = l.products.filter(p => !p.extra && !p.archived);
  const unmapped = l.orderTypes.filter(o => o.productId === null);
  const disciplines = [...new Set(real.map(p => p.discipline))];
  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Count n={real.length} label="Products" /><Count n={disciplines.length} label="Disciplines" /><Count n={l.orderTypes.length - unmapped.length} label="Order types mapped" /><Count n={unmapped.length} label="Order types to map" /></div>
      {real.length === 0 && <Warn tone="blue">Nothing here yet. Confirming brings in the starter catalog (each product with a default route and price), which you can edit in Catalog.</Warn>}
      {unmapped.length > 0 && (
        <div className="border border-[#F0EFF6] rounded-lg divide-y divide-[#F0EFF6]">
          {unmapped.slice(0, 7).map(o => (
            <div key={o.orderType} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="flex-1 min-w-[160px] text-[#030213]">{o.orderType} <span className="text-[#A0A0B0]">· {o.scanner}</span></span>
              <select className={inputSm} defaultValue="" onChange={e => e.target.value && mapOrderType(o.orderType, e.target.value as string)}>
                <option value="">Map to…</option><option value="ask">Ask each time</option>
                {real.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          ))}
          {unmapped.length > 7 && <p className="px-3 py-2 text-[#717182]">+{unmapped.length - 7} more in Catalog › Order types.</p>}
        </div>
      )}
      {real.length > 0 && <div className="flex flex-wrap gap-1.5">{disciplines.map(d => <Pill key={d} tone="blue">{d}: {real.filter(p => p.discipline === d).length}</Pill>)}</div>}
      {real.length > 0 && <button className={btn} onClick={() => navigate(url.catalog())}>Open the catalog to edit routes and prices</button>}
      <div className="pt-2" data-tour="setup-suppliers">
        <p className="text-sm font-semibold text-[#030213]">Suppliers your steps send work to</p>
        <p className="text-[11px] text-[#717182] mb-2">Found in your past cases and routes. Add any that are missing, fix lead times, or remove ones you no longer use. Each route step can then pick In-house or a supplier.</p>
        <SupplierList l={l} />
      </div>
    </div>
  );
}

function Step2({ l }: { l: LabState }) {
  const [err, setErr] = useState<string | null>(null);
  const admins = l.people.filter(p => p.role === 'admin' && p.active).length;
  const noDept = [...new Set(l.products.flatMap(p => p.route.filter(s => !l.departments.some(d => d.id === s.dept)).map(s => s.name)))];
  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Count n={l.people.filter(p => p.active).length} label="People" /><Count n={l.departments.length} label="Departments" /><Count n={admins} label="Admins" /><Count n={l.suppliers.length} label="Suppliers" /></div>
      {noDept.length > 0 && l.departments.length === 0 && <Warn tone="blue">Departments are suggested from the routes in step 1. Confirming adds them, with suppliers named in routes.</Warn>}
      {err && <Warn tone="red">{err}</Warn>}
      <div className="border border-[#F0EFF6] rounded-lg divide-y divide-[#F0EFF6]">
        {l.people.filter(p => p.active).slice(0, 8).map(p => (
          <div key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            <span className="flex-1 min-w-[140px]"><span className="font-medium text-[#030213]">{p.name}</span><span className="block text-[11px] text-[#717182]">{p.departments.map(d => l.departments.find(x => x.id === d)?.name).filter(Boolean).join(', ') || 'No department yet'}{p.casesTouched ? ` · ${p.casesTouched} cases worked` : ''}</span></span>
            <select className={inputSm} value={p.role} onChange={e => setErr(setPersonRole(p.id, e.target.value as Role))} title={ROLE[p.role].text}>
              {(Object.keys(ROLE) as Role[]).map(r => <option key={r} value={r}>{ROLE[r].label}</option>)}
            </select>
          </div>
        ))}
      </div>
      <p className="text-[#717182]">Access levels: {(Object.keys(ROLE) as Role[]).map(r => `${ROLE[r].label} (${ROLE[r].text.split('.')[0].toLowerCase()})`).join(' · ')}.</p>
      <p className="text-[11px] text-[#717182]">For invoicing, what matters is who sees prices: Admin and Accounts always; Full view only with <b>Sees prices</b> (they get the ship prompt). Departments arrive with production in release 2.</p>
      <More label="Everyone, with access and Sees prices"><div data-tour="team-access"><Team /></div></More>
    </div>
  );
}

function Step3({ l }: { l: LabState }) {
  const dups = l.dentists.filter(d => d.duplicateOf && l.dentists.some(x => x.id === d.duplicateOf));
  const selfPay = l.links.filter(k => k.payer === 'dentist');
  const noEmail = l.practices.filter(p => !p.emails.some(e => e.invoices));
  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Count n={l.practices.length} label="Practices" /><Count n={l.dentists.length} label="Dentists" /><Count n={l.groups.length} label="Groups" /><Count n={dups.length} label="Likely duplicates" /></div>
      {dups.map(d => { const keep = l.dentists.find(x => x.id === d.duplicateOf)!; return (
        <Warn key={d.id} action={{ label: `Merge into ${keep.name}`, onClick: () => mergeDentists(keep.id, d.id) }}>“{d.name}” looks like {keep.name}{d.gdc && d.gdc === keep.gdc ? ` (same GDC ${d.gdc})` : ' (similar name)'}. Merge so their cases and prices sit together.</Warn>
      ); })}
      {!dups.length && <Warn tone="blue">No duplicates left.</Warn>}
      {selfPay.length > 0 && <div><p className="font-semibold text-[#030213] mb-1">Dentists who pay their own bills</p><div className="flex flex-wrap gap-1.5">{selfPay.map(k => <Pill key={k.dentistId + k.practiceId} tone="purple">{l.dentists.find(d => d.id === k.dentistId)?.name} at {l.practices.find(p => p.id === k.practiceId)?.name}</Pill>)}</div></div>}
      {noEmail.length > 0 && <p className="text-[#717182]">{noEmail.length} practices have no billing email. You can leave this until step 8; their invoices print with the case.</p>}
    </div>
  );
}

function Step4({ l }: { l: LabState }) {
  const b = l.business;
  const [f, setF] = useState({ vatRegistered: b.vatRegistered, vatNumber: b.vatNumber, terms: b.terms, inv: b.prefixes.inv, job: b.prefixes.job, nextJob: b.next.job, damas: b.damas, mhra: b.mhra });
  const dirty = f.vatRegistered !== b.vatRegistered || f.vatNumber !== b.vatNumber || f.terms !== b.terms || f.inv !== b.prefixes.inv || f.job !== b.prefixes.job || f.nextJob !== b.next.job || f.damas !== b.damas || f.mhra !== b.mhra;
  const save = () => updateBusiness({ vatRegistered: f.vatRegistered, vatNumber: f.vatRegistered ? f.vatNumber : '', terms: f.terms, damas: f.damas, mhra: f.mhra, prefixes: { ...b.prefixes, inv: f.inv, job: f.job }, next: { ...b.next, job: f.nextJob } });
  return (
    <div className="space-y-3 text-xs">
      <p className="text-[#717182]">{b.name} · {b.address.join(', ')}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2"><Toggle on={!f.vatRegistered} onChange={x => setF({ ...f, vatRegistered: !x })} label="Not VAT registered" /></div>
        {f.vatRegistered && <Field label="VAT number"><input className={input} value={f.vatNumber} onChange={e => setF({ ...f, vatNumber: e.target.value })} placeholder="GB 123 4567 89" /></Field>}
        <Field label="Payment terms (days)" hint="Default 30. Per account terms override it."><input className={input} type="number" value={f.terms} onChange={e => setF({ ...f, terms: Number(e.target.value) })} /></Field>
        <Field label="Invoice prefix"><input className={input} value={f.inv} onChange={e => setF({ ...f, inv: e.target.value })} /></Field>
        <Field label="Job numbers carry on from" hint={`Next job: ${f.job}${f.nextJob}`}><span className="flex gap-2"><input className={input} value={f.job} onChange={e => setF({ ...f, job: e.target.value })} /><input className={input} type="number" value={f.nextJob} onChange={e => setF({ ...f, nextJob: Number(e.target.value) })} /></span></Field>
      </div>
      <details><summary className="cursor-pointer text-[#4D8EF7] font-medium">More options</summary>
        <div className="grid sm:grid-cols-2 gap-3 mt-2">
          <Field label="DAMAS number"><input className={input} value={f.damas} onChange={e => setF({ ...f, damas: e.target.value })} /></Field>
          <Field label="MHRA number"><input className={input} value={f.mhra} onChange={e => setF({ ...f, mhra: e.target.value })} /></Field>
          <p className="sm:col-span-2 text-[#717182]">Bank for BACS: {b.bank.name ? `${b.bank.name}, ${b.bank.sortCode}, ${b.bank.accountNo}` : 'not added yet (edit in Settings › Your business)'}</p>
        </div>
      </details>
      {dirty && <button className={btnPrimary} onClick={save}>Save changes</button>}
    </div>
  );
}

function Step5({ l }: { l: LabState }) {
  const owed = l.practices.filter(p => p.opening > 0);
  return (
    <div className="space-y-3 text-xs">
      {l.xero.connected ? <Warn tone="blue">Xero is connected. Open invoices and what each practice owed are read from it.</Warn> : (
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl border border-[#E0E0E6]"><p className="text-sm font-semibold text-[#030213]">Connect Xero</p><p className="text-[#717182] mt-1">Invoices, credit notes and payments post to Xero. Balances from before go-live are read from it.</p><button className={`${btn} mt-2`} onClick={() => { connectXero(); confirmStep(5); }}>Connect Xero</button></div>
          <div className="p-3 rounded-xl border-2 border-[#C8D8FC] bg-[#F5F9FF]"><p className="text-sm font-semibold text-[#030213]">Not connected yet</p><p className="text-[#717182] mt-1">Invoices still go out, numbered from {l.business.prefixes.inv}{l.business.next.inv}. Postings wait in a queue; when you connect later, numbering carries on. Type what each practice owed on go-live day.</p></div>
        </div>
      )}
      {owed.length > 0 && (
        <div><p className="font-semibold text-[#030213] mb-1">Owed from before go-live <Why why={{ text: 'What the practice owed before go-live. It opens their first statement and can be paid like an invoice.' }} /></p>
          <ul className="divide-y divide-[#F0EFF6] border border-[#F0EFF6] rounded-lg">{owed.map(p => <li key={p.id} className="flex justify-between px-3 py-1.5"><span>{p.name}</span><span className="tabular-nums">{gbpE(p.opening)}</span></li>)}</ul></div>
      )}
      {!owed.length && !l.xero.connected && <p className="text-[#717182]">Confirming brings in the balances you listed (or leave them at nothing).</p>}
    </div>
  );
}

function Step6({ l }: { l: LabState }) {
  const real = l.products.filter(p => !p.extra && !p.archived);
  const top = l.practices.slice(0, 5);
  const [pid, setPid] = useState(top[0]?.id ?? '');
  const dents = l.links.filter(k => k.practiceId === pid).map(k => l.dentists.find(d => d.id === k.dentistId)!).filter(Boolean);
  const [did, setDid] = useState('');
  const [prod, setProd] = useState(real[0]?.id ?? '');
  const d = did || dents[0]?.id || '';
  const r = pid && d && prod ? priceCheck(pid, d, prod) : null;
  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Count n={real.filter(p => p.price > 0).length + ' / ' + real.length} label="Products with a main price" /><Count n={l.lists.filter(x => x.kind === 'practice').length} label="Practice lists" /><Count n={l.lists.filter(x => x.kind === 'dentist').length} label="Dentist lists" /><Count n={real.filter(p => p.nhs != null).length} label="With an NHS price" /></div>
      <div data-tour="price-check" className="p-3 rounded-xl border border-[#C8D8FC] bg-[#F5F9FF] space-y-2">
        <p className="text-sm font-semibold text-[#030213]">Price check <span className="font-normal text-[#717182]">· what would this dentist pay?</span></p>
        <div className="flex flex-wrap gap-2">
          <select className={inputSm} value={pid} onChange={e => { setPid(e.target.value); setDid(''); }}>{l.practices.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select className={inputSm} value={d} onChange={e => setDid(e.target.value)}>{dents.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <select className={inputSm} value={prod} onChange={e => setProd(e.target.value)}>{real.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </div>
        {r ? <p className="text-[#030213]"><span className="text-base font-semibold tabular-nums">{gbpE(r.unit)}</span> · {r.why.label} <Why why={r.why} /></p> : <p className="text-[#717182]">Confirm steps 1 and 3 first to check prices.</p>}
      </div>
    </div>
  );
}

function Step7({ l }: { l: LabState }) {
  const r = l.rules;
  const staged = l.products.filter(p => p.billing === 'stages').length, billNow = l.products.filter(p => p.billing === 'billnow').length;
  const monthEnd = l.practices.filter(p => p.cadence === 'month-end').length;
  return (
    <div data-tour="billing-rules" className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><Count n={staged} label="Products billed by stage" /><Count n={billNow} label="Billed with Bill now" /><Count n={monthEnd} label="Month-end accounts" /><Count n={l.practices.length - monthEnd} label="Invoice per shipment" /></div>
      <Field label="When a case ships"><Seg value={r.onShip} onChange={x => updateRules({ onShip: x })} options={[{ value: 'ask', label: 'Ask me (ship prompt)' }, { value: 'auto', label: 'Send when nothing needs a decision' }, { value: 'later', label: 'Always send later' }]} /></Field>
      <Field label="Part-shipped cases" hint="Some lines ship and some stay."><Seg value={r.partShipped} onChange={x => updateRules({ partShipped: x })} options={[{ value: 'now', label: 'Invoice what ships now' }, { value: 'hold', label: 'Hold until complete' }]} /></Field>
      <div className="flex flex-wrap gap-4">
        <Toggle on={r.limits.on} onChange={x => updateRules({ limits: { ...r.limits, on: x } })} label={`Overdue limits (practice ${gbpE(r.limits.practice)}, dentist ${gbpE(r.limits.dentist)})`} />
        <Toggle on={r.late.on} onChange={x => updateRules({ late: { ...r.late, on: x } })} label="Late payment charges" />
        {r.late.on && <Toggle on={r.late.auto} onChange={x => updateRules({ late: { ...r.late, auto: x } })} label="Add them at ship automatically" />}
      </div>
      <p className="text-[#717182]">Remakes: our fault {r.remake.lab}%, shared {r.remake.shared}%, practice fault {r.remake.practice}%. More in Settings › Billing rules.</p>
    </div>
  );
}

function Step8({ l }: { l: LabState }) {
  const [from, setFrom] = useState(l.setup.invoicing.from ?? l.today);
  const [parallel, setParallel] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [ask, setAsk] = useState(false);
  const last = prevMonth(monthOf(l.today));
  const lastInv = l.invoices.filter(i => (i.issuedAt ?? '').startsWith(last));
  const shipped = l.cases.filter(c => c.lines.some(x => x.status === 'Shipped')).length;
  const total = lastInv.reduce((n, i) => n + i.lines.reduce((m, x) => m + x.qty * x.unit, 0), 0);
  const decisions = l.orderTypes.filter(o => o.productId === null).length + l.practices.filter(p => !p.emails.some(e => e.invoices)).length;
  const missing = [1, 2, 3, 4, 5, 6, 7].filter(n => !l.setup.done[n]);
  const on = l.setup.invoicing.on;
  return (
    <div className="space-y-3 text-xs">
      <div className="p-3 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-start gap-2"><Sparkles className="w-4 h-4 text-[#7C6BFF] flex-shrink-0 mt-0.5" />
        <p className="text-[#030213]">If you’d been live last month: <b>{lastInv.length || shipped} invoices</b>{total ? <>, <b>{gbpE(total)}</b></> : ''}, <b>{decisions}</b> needing a decision.</p></div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Start date" hint="Cases shipped before it stay with the old system. Cases in the lab get their draft that day."><input className={input} type="date" value={from} onChange={e => setFrom(e.target.value)} /></Field>
        <div className="space-y-2"><Toggle on={parallel} onChange={setParallel} label="Parallel run: chosen accounts only" />
          {parallel && <div className="max-h-32 overflow-y-auto border border-[#F0EFF6] rounded-lg p-2 space-y-1">{l.practices.slice(0, 12).map(p => <label key={p.id} className="flex items-center gap-2"><input type="checkbox" checked={chosen.includes(p.id)} onChange={e => setChosen(e.target.checked ? [...chosen, p.id] : chosen.filter(x => x !== p.id))} />{p.name}</label>)}</div>}</div>
      </div>
      {missing.length > 0 && !on && <Warn>Confirm {missing.map(n => `step ${n}`).join(', ')} first.</Warn>}
      {on ? <Warn tone="blue">Invoicing is on since {fmtD(l.setup.invoicing.from ?? l.today)}.</Warn> :
        <button data-tour="switch-invoicing" className={btnPrimary} disabled={missing.length > 0} onClick={() => setAsk(true)}><Power className="w-3.5 h-3.5" /> Turn invoicing on</button>}
      {ask && (
        <Modal title="Turn invoicing on" sub={`From ${fmtD(from)}. Here is what starts happening.`} onClose={() => setAsk(false)}
          footer={<><button className={btn} onClick={() => setAsk(false)}>Cancel</button><button data-tour="confirm-action" className={btnPrimary} onClick={() => { switchInvoicing(from, parallel && chosen.length ? chosen : undefined); setAsk(false); }}>Turn invoicing on</button></>}>
          <ul className="list-disc pl-4 text-xs text-[#5A5568] space-y-1">
            <li>Every case in the lab gets a draft invoice, priced from today’s lists.</li>
            <li>Ship opens the ship prompt for people who see prices. Invoices are numbered from {l.business.prefixes.inv}{l.business.next.inv}.</li>
            <li>Statements go out on the last working day of the month.</li>
            <li>{l.xero.connected ? 'Invoices and payments post to Xero.' : 'Xero isn’t connected: postings wait in a queue.'}</li>
            {parallel && chosen.length > 0 && <li>Only {chosen.length} chosen accounts get Smile Genius invoices; other shipments are marked “Billed elsewhere”.</li>}
          </ul>
          <p className="mt-3 text-[11px] text-[#717182]">Nothing is emailed until a case ships and someone presses Send now. {from < l.today ? '' : `Starts ${fmtD(addDays(from, 0))}.`}</p>
        </Modal>
      )}
    </div>
  );
}
