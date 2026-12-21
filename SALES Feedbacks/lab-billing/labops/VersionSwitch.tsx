import { Layers } from 'lucide-react';
import { setTour as stopV0Tour } from '../v3/store';
import { BILLING_VERSIONS, setBillingVersion, useBillingVersion, type BillingVersion } from './version';

// ── V0 · V1 switch, at the top of Billing and in What's new ──────────────────

export function switchBilling(v: BillingVersion) {
  if (v === 'v1') stopV0Tour(null);
  setBillingVersion(v);
}

export default function BillingVersionSwitch({ compact }: { compact?: boolean }) {
  const v = useBillingVersion();
  const cur = BILLING_VERSIONS.find(x => x.id === v)!;
  return (
    <div data-tour="v1-switch" className="inline-flex items-center gap-2 flex-wrap">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#717182]"><Layers className="w-3.5 h-3.5 text-[#7C6BFF]" /> Design</span>
      <div role="tablist" aria-label="Billing design version" className="inline-flex rounded-full bg-[#F3F3F7] p-0.5 border border-[#E0E0E6]">
        {BILLING_VERSIONS.map(x => (
          <button key={x.id} role="tab" aria-selected={v === x.id} title={x.about} onClick={() => switchBilling(x.id)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${v === x.id ? 'bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF] text-white shadow-sm' : 'text-[#5A5568] hover:text-[#030213]'}`}>
            {x.label} · {x.name}
          </button>
        ))}
      </div>
      {!compact && <span className="text-[11px] text-[#A0A0B0] hidden md:inline">{cur.about}</span>}
    </div>
  );
}
