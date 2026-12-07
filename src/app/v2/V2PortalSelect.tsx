// ─── Portal v2 · choose a portal ─────────────────────────────────────────────
// Flows only (/flows/v2). The v2 shell differs per side — the lab has more
// modules (WhatsApp and its Configuration sections) — so the viewer picks
// Clinic or Lab before landing. Both open on their Cases list.

import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Microscope, Stethoscope } from 'lucide-react';
import SmileGeniusWordmark from '../components/SmileGeniusWordmark';
import { V2_NAV, V2Portal } from './V2Layout';

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2';

// The portals' own accents (as on the portal picker and the created-by icon).
const PORTALS: { id: V2Portal; title: string; who: string; icon: typeof Stethoscope; accent: string; soft: string }[] = [
  { id: 'clinic', title: 'Clinic portal', who: 'For practices sending lab work', icon: Stethoscope, accent: '#7C3AED', soft: '#F5F3FF' },
  { id: 'lab', title: 'Lab portal', who: 'For labs receiving and making cases', icon: Microscope, accent: '#0F766E', soft: '#ECFEFF' },
];

export default function V2PortalSelect() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col">
      <header className="h-14 bg-white border-b border-[#E9E8F0] flex items-center gap-3 px-5">
        <SmileGeniusWordmark gradientId="v2_pick_wordmark" smileFill="url(#v2_pick_wordmark)" className="w-[118px] h-auto" />
        <span className="px-1.5 py-px rounded-md bg-[#EEF4FF] text-[10px] font-bold uppercase tracking-wider text-[#2F62D6]">v2</span>
        <button type="button" onClick={() => navigate('/flows')} className={`ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-[#3A3A4A] hover:text-[#030213] rounded ${FOCUS}`}>
          <ArrowLeft className="w-4 h-4" aria-hidden /> Back to Flows
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-5 py-12">
        <h1 className="text-[28px] font-semibold text-[#030213] text-center">Which portal do you want to see?</h1>
        <p className="text-sm text-[#4A4A5A] mt-2 text-center max-w-[520px]">
          Portal v2 moves the menu into the header and uses the sidebar for each module’s quick filters. The lab has more modules, so each side has its own menu.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8 w-full max-w-[760px]">
          {PORTALS.map(p => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/flows/v2/${p.id}/cases`)}
                className={`group text-left bg-white border border-[#E0E0E6] rounded-2xl p-6 hover:shadow-xl transition-all ${FOCUS}`}
                style={{ ['--accent' as string]: p.accent }}
              >
                <span className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: p.soft }}>
                  <Icon className="w-6 h-6" style={{ color: p.accent }} aria-hidden />
                </span>
                <h2 className="text-lg font-semibold text-[#030213] mt-4">{p.title}</h2>
                <p className="text-sm text-[#4A4A5A] mt-0.5">{p.who}</p>

                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A] mt-5 mb-2">Menu</p>
                <ul className="flex flex-wrap gap-1.5">
                  {V2_NAV[p.id].map(item => {
                    const ItemIcon = item.icon;
                    return (
                      <li key={item.id} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#F6F7FA] border border-[#EDEDF2] text-xs font-medium text-[#1F1F2E]">
                        <ItemIcon className={`w-3.5 h-3.5 ${item.iconClass ?? 'text-[#4A4A5A]'}`} />
                        {item.label}
                        {item.children && <span className="text-[#6A6A7A]">· {item.children.length}</span>}
                      </li>
                    );
                  })}
                </ul>

                <span className="inline-flex items-center gap-1 mt-6 text-sm font-semibold" style={{ color: p.accent }}>
                  Open {p.id === 'lab' ? 'Cases' : 'Lab Work'} <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
                </span>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
