import { useNavigate } from 'react-router-dom';
import { ArrowRight, FlaskConical } from 'lucide-react';
import BillingVersionSwitch from './VersionSwitch';

// ── A real case's Billing tab while V1 is on ─────────────────────────────────
// V1 runs on its own sandbox labs (Northfield, Coastline), whose cases carry
// their lines, steps and draft invoices. Real portal cases keep V0's tab.

export default function CaseTabNotice() {
  const navigate = useNavigate();
  return (
    <div className="space-y-3 p-1">
      <BillingVersionSwitch compact />
      <div className="rounded-xl border border-[#C8D8FC] bg-[#F5F9FF] p-4 text-sm text-[#030213]">
        <p className="flex items-center gap-2 font-semibold"><FlaskConical className="w-4 h-4 text-[#7C3AED]" /> V1 · Lab operations runs on its sandbox labs</p>
        <p className="text-xs text-[#5A5568] mt-1">In V1 every case has Production, Billing and Timeline tabs, with each line priced and explained. Open a sandbox case to see it, or switch to V0 to bill this case with the previous design.</p>
        <button onClick={() => navigate('/growth/billing/cases')} className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF]">Open cases in V1 <ArrowRight className="w-3.5 h-3.5" /></button>
      </div>
    </div>
  );
}
