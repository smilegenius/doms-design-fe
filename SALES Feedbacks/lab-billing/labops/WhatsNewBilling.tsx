import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Code2, FlaskConical, Play, Presentation } from 'lucide-react';
import WhatsNewScenarios from '../v3/WhatsNewScenarios';
import { SIMS } from './scenarios';
import { startSim } from './Walkthrough';
import BillingVersionSwitch, { switchBilling } from './VersionSwitch';
import { useBillingVersion } from './version';
import type { Audience, Sim } from './simTypes';

// ── What's new › Billing ─────────────────────────────────────────────────────
// V1 in two sections: client demos (for labs) and team training (how the logic
// is built, with a "How it works" panel on every step). V0's six scenarios are
// kept below, clearly labelled. Starting one switches Billing to that version.

const SECTIONS: Record<Audience, { title: string; blurb: string; icon: typeof Play; tone: string }> = {
  client: { title: 'Client demos', blurb: 'For calls with labs. Each simulation tells one story on the real screens, with variations that change one thing so the nuance shows.', icon: Presentation, tone: 'from-[#F2F0FF] to-[#EEF5FF]' },
  team: { title: 'Team training: how the logic works', blurb: 'For the development team. Every step shows the rule in plain words, what it reads, what it gives, and where it lives in the code. Run them in order.', icon: Code2, tone: 'from-[#F0FBF6] to-[#EEF5FF]' },
};

function Card({ sim, n, run }: { sim: Sim; n: number; run: (sim: string, variant: string) => void }) {
  return (
    <div className="bg-white p-4 flex flex-col" data-tour={`sim-card-${sim.key}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0]">{n} · {sim.variants.length} {sim.variants.length === 1 ? 'variation' : 'variations'}</p>
      <h4 className="text-sm font-semibold text-[#030213] mt-1">{sim.title}</h4>
      <p className="text-xs text-[#5A5568] mt-1">{sim.shows}</p>
      <p className="text-[11px] text-[#717182] mt-1">For: {sim.for}</p>
      <div className="flex flex-wrap gap-1 mt-2 flex-1 content-start">
        {sim.variants.map((x, k) => (
          <button key={x.key} onClick={() => run(sim.key, x.key)} title={x.differs} className="px-2 py-0.5 rounded-full text-[10px] font-medium border border-[#E0E0E6] text-[#5A5568] hover:border-[#B9B0FF] hover:text-[#5B4FE0]">{String.fromCharCode(65 + k)}. {x.label}</button>
        ))}
      </div>
      <p className="text-xs italic text-[#1565C0] mt-2">"{sim.takeaway}"</p>
      <button onClick={() => run(sim.key, sim.variants[0].key)} className="mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF] hover:opacity-90"><Play className="w-3.5 h-3.5" /> Simulate in V1</button>
    </div>
  );
}

export default function WhatsNewBilling() {
  const navigate = useNavigate();
  const v = useBillingVersion();
  const [showV0, setShowV0] = useState(v === 'v0');
  const run = (sim: string, variant: string) => { switchBilling('v1'); startSim(sim, variant, navigate); };
  const count = (a: Audience) => { const g = SIMS.filter(s => s.audience === a); return { sims: g.length, variants: g.reduce((n, s) => n + s.variants.length, 0), g }; };

  return (
    <div className="space-y-4 mb-6" data-tour="whatsnew-billing">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#030213]">Billing and invoicing: simulations</h2>
        <BillingVersionSwitch compact />
      </div>

      <section className="bg-white border-2 border-[#B9B0FF] rounded-xl overflow-hidden" data-tour="whatsnew-v1">
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 bg-gradient-to-r from-[#F2F0FF] to-[#EEF5FF] border-b border-[#DCD6FF]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF]">V1</span>
              <h3 className="text-sm font-semibold text-[#030213]">Invoicing on the lab operations spec</h3>
              <span className="px-1.5 py-px rounded-full text-[10px] font-semibold border bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]">New</span>
            </div>
            <p className="text-xs text-[#717182] mt-0.5">Two sandbox labs: Northfield (already on Smile Genius) and Coastline (brand new). Every number matches the spec. "Do it for me" is on most steps.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7C3AED]"><FlaskConical className="w-3.5 h-3.5" /> Sandbox · nothing is emailed or posted</span>
        </div>
        {(['client', 'team'] as Audience[]).map(a => {
          const c = count(a); const S = SECTIONS[a]; const Icon = S.icon;
          if (!c.sims) return null;
          return (
            <div key={a} data-tour={`whatsnew-${a}`} className="border-b last:border-b-0 border-[#F0EFF6]">
              <div className={`flex flex-wrap items-start gap-2 px-4 py-3 bg-gradient-to-r ${S.tone}`}>
                <Icon className="w-4 h-4 mt-0.5 text-[#5B4FE0]" />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-[#030213]">{S.title} <span className="font-normal text-[#717182]">· {c.sims} simulations, {c.variants} variations</span></h4>
                  <p className="text-xs text-[#5A5568] mt-0.5">{S.blurb}</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-px bg-[#F0EFF6]">
                {c.g.map((sim, k) => <Card key={sim.key} sim={sim} n={k + 1} run={run} />)}
              </div>
            </div>
          );
        })}
      </section>

      <section className="border border-[#E0E0E6] rounded-xl overflow-hidden bg-[#FAFAFC]" data-tour="whatsnew-v0">
        <button onClick={() => setShowV0(o => !o)} className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left">
          <span className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold text-[#5A5568] bg-[#E8E8EE]">V0</span>
            <span className="text-sm font-semibold text-[#5A5568]">Invoicing: the previous design, kept for reference</span>
            <span className="text-[11px] text-[#A0A0B0]">Six scenarios on Demo Dental Lab. Running one switches Billing to V0.</span>
          </span>
          <ChevronDown className={`w-4 h-4 text-[#A0A0B0] transition-transform ${showV0 ? 'rotate-180' : ''}`} />
        </button>
        {showV0 && <div className="px-3 pb-1 [&_section]:mb-2 opacity-95"><WhatsNewScenarios /></div>}
      </section>
    </div>
  );
}
