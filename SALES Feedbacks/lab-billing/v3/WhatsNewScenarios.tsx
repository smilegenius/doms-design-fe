import { useNavigate } from 'react-router-dom';
import { FlaskConical, Play } from 'lucide-react';
import { SCENARIOS } from './scenarios';

// ── What's new › Invoicing: six scenarios to simulate ───────────────────────
// Each opens a guided walkthrough on the sandbox lab (V2's Billing), live on a
// call. Lab admins can run them too, so they double as training.

export default function WhatsNewScenarios() {
  const navigate = useNavigate();
  const run = (n: number) => navigate(`/growth/billing?scenario=${n}`);
  return (
    <section className="bg-white border border-[#C8D8FC] rounded-xl overflow-hidden mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 bg-gradient-to-r from-[#F5F9FF] to-[#F7F5FF] border-b border-[#E0E8FB]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-[#030213]">Invoicing: see it in six scenarios</h2>
            <span className="px-1.5 py-px rounded-full text-[10px] font-semibold border bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]">New</span>
          </div>
          <p className="text-xs text-[#717182] mt-0.5">Each runs on the real screens as a guided walkthrough you can drive live on a call, with Next and Back, or by clicking the real buttons.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7C3AED]"><FlaskConical className="w-3.5 h-3.5" /> Sandbox lab · nothing is emailed or posted</span>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-px bg-[#F0EFF6]">
        {([1, 2, 3, 4, 5, 6] as const).map(n => {
          const sc = SCENARIOS[n];
          return (
            <div key={n} className="bg-white p-4 flex flex-col">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0]">Scenario {n} · {sc.steps.length} steps</p>
              <h3 className="text-sm font-semibold text-[#030213] mt-1">{sc.title}</h3>
              <p className="text-xs text-[#5A5568] mt-1 flex-1">{sc.shows}. Starts on {sc.startsOn.charAt(0).toLowerCase() + sc.startsOn.slice(1)}.</p>
              <p className="text-xs italic text-[#1565C0] mt-2">"{sc.takeaway}"</p>
              <button onClick={() => run(n)} className="mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF] hover:opacity-90"><Play className="w-3.5 h-3.5" /> Simulate scenario {n}</button>
            </div>
          );
        })}
      </div>
      <p className="px-4 py-2 text-[11px] text-[#A0A0B0] border-t border-[#F0EFF6]">Each scenario starts from the same state; Reset in the walkthrough puts the sandbox back so you can run it again.</p>
    </section>
  );
}
