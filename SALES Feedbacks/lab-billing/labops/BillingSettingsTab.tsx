import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowRight, FlaskConical } from 'lucide-react';
import Setup, { setupProgress } from './screens/Setup';
import Settings, { settingsTabs, type Tab as RulesTab } from './screens/Settings';
import { SupplierList } from './screens/Suppliers';
import { canSee } from './engine';
import { switchLab, useLab, useViewer } from './store';
import { LAB_BLURB, LAB_NAMES } from './seed';
import { btn, PageTitle, Tabs, url } from './kit';
import { useBillingVersion } from './version';
import { switchBilling } from './VersionSwitch';
import type { LabId } from './model';

// ── Settings › Billing and invoicing ─────────────────────────────────────────
// Billing setup (the checklist, steps 0–8) and billing settings live in the
// lab's own Settings page, not inside Billing. This tab draws them for the V1
// sandbox labs, plus Suppliers. Mounted by lab-prescription-inbox/settings.

type Sub = 'setup' | RulesTab | 'suppliers';

export default function BillingSettingsTab() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const l = useLab(); const v = useViewer();
  const bv = useBillingVersion();
  const p = setupProgress(l);

  if (bv === 'v0') return (
    <div className="bg-white border border-[#E0E0E6] rounded-xl p-6 space-y-3 text-sm text-[#5A5568]">
      <p className="font-semibold text-[#030213]">Billing and invoicing settings are part of V1 · Lab operations.</p>
      <p>Billing is on V0 · Invoicing at the moment, which keeps its settings inside Billing.</p>
      <button className={btn} onClick={() => switchBilling('v1')}>Switch Billing to V1</button>
    </div>
  );

  const rules = settingsTabs(v);
  const tabs: { value: Sub; label: string }[] = [
    ...(canSee(v, 'setup') ? [{ value: 'setup' as Sub, label: `Set up · ${p.done}/${p.total}` }] : []),
    ...rules,
    ...(canSee(v, 'catalogView') ? [{ value: 'suppliers' as Sub, label: `Suppliers · ${l.suppliers.length}` }] : []),
  ];
  const raw = sp.get('sub');
  const sub: Sub | null = tabs.some(t => t.value === raw) ? (raw as Sub) : tabs[0]?.value ?? null;
  const go = (next: Sub) => { const q = new URLSearchParams(sp); q.set('sub', next); q.delete('step'); setSp(q); };
  const step = sp.get('step');

  return (
    <div className="space-y-4 min-w-0" data-tour="billing-settings">
      <PageTitle title={<span className="inline-flex items-center gap-2">Billing and invoicing <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF]">New</span></span>}
        sub="Set up invoicing once, then the rules, payments, your business details, accounting, emails and suppliers. Day-to-day billing is in Billing."
        right={<button className={btn} onClick={() => navigate(url.home)}>Open Billing <ArrowRight className="w-3.5 h-3.5" /></button>} />

      <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-[#FAF9FF] border border-[#E3DEFF] text-xs">
        <FlaskConical className="w-3.5 h-3.5 text-[#7C6BFF]" />
        <span className="text-[#5A5568]">Sandbox lab</span>
        <select aria-label="Sandbox lab" value={l.id} onChange={e => switchLab(e.target.value as LabId)} className="bg-transparent font-semibold text-[#030213] focus:outline-none">
          {(Object.keys(LAB_NAMES) as LabId[]).map(id => <option key={id} value={id}>{LAB_NAMES[id]}</option>)}
        </select>
        <span className="text-[#A0A0B0] hidden sm:inline">· {LAB_BLURB[l.id]}</span>
        <span className="ml-auto text-[#717182]">{l.setup.invoicing.on ? 'Invoicing is on' : 'Invoicing is off'}</span>
      </div>

      {!tabs.length || !sub ? (
        <div className="bg-white border border-[#E0E0E6] rounded-xl p-6 text-sm text-[#5A5568]">Billing settings are for Admin and Accounts.</div>
      ) : (
        <>
          <Tabs value={sub} onChange={go} options={tabs} />
          {sub === 'setup' && <Setup step={step == null || step === '' ? undefined : Number(step)} />}
          {sub === 'suppliers' && (
            <div className="space-y-2" data-tour="suppliers-settings">
              <p className="text-xs text-[#717182]">Who you send work out to. Each step of a product's route can be In-house or one of these (Catalog › a product › How it's made).</p>
              <SupplierList l={l} can={canSee(v, 'catalogEdit')} />
            </div>
          )}
          {sub !== 'setup' && sub !== 'suppliers' && <Settings tab={sub} />}
        </>
      )}
    </div>
  );
}
