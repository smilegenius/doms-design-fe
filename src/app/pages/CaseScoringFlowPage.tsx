import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Gauge, FilePen, ClipboardList, List } from 'lucide-react';
import { useAuth, DEMO_ACCOUNT_EMAIL } from '../context/AuthContext';
import SmileGeniusWordmark from '../components/SmileGeniusWordmark';

// ─── Case scoring by service & stage · 11-Dec-2026 — flow walkthrough ────────
// A case is scored where it's ordered. Three kinds of case:
//   1. Single service — the case score is that service's score.
//   2. Several services — each service has its own score (one with no scoring
//      set up shows "No score"); the case score combines them.
//   3. Staged services (dentures, alone or with others) — each stage is scored
//      on its own (its delivery date and the instructions of its stage order);
//      the service averages its stages.
// Each scenario opens the draft (Quick Create) and Case Details in the Lab portal.

interface Step { title: string; icon: React.ReactNode; shows: string[]; description: string; path: string }
interface Scenario { label: string; blurb: string; steps: Step[] }

const SCENARIOS: Scenario[] = [
  {
    label: 'Single service',
    blurb: 'One Crown. The case score and the service score are the same number. The missing list names the fields the Crown still needs.',
    steps: [
      { title: 'Draft — one Crown', icon: <FilePen className="w-4 h-4" />, path: '/lab/cases/quick-new/CASE-DRAFT-SC1',
        shows: ['Case score in the header', 'Score on the Crown card', 'Missing: shade, scans, instructions'],
        description: 'CASE-DRAFT-SC1 (Ruby Shaw). The header Case score and the small score on the Crown card match. Add a shade and watch both go up.' },
      { title: 'Case Details — one Crown', icon: <ClipboardList className="w-4 h-4" />, path: '/lab/cases/CASE-SC-4001',
        shows: ['Score on the service card', 'Missing: shade, bite scan'],
        description: 'CASE-SC-4001 (Ella Hughes). The Crown card shows its score with what it is missing; the case completeness score reads the same.' },
    ],
  },
  {
    label: 'Several services',
    blurb: 'Crown, Bridge and Night Guard on one case. Each service has its own score; the Night Guard has no scoring set up, so it shows “No score” and doesn’t count. The case score combines the scored services, and its missing list names the service of each item.',
    steps: [
      { title: 'Draft — Crown + Bridge', icon: <FilePen className="w-4 h-4" />, path: '/lab/cases/quick-new/CASE-DRAFT-SC2',
        shows: ['A score on each service card', 'Missing items name their service'],
        description: 'CASE-DRAFT-SC2 (Leo Barnes). Each card has its own score: the Bridge is lower than the Crown (no material or shade). Scans and instructions are shared, so they count once in the header’s missing list.' },
      { title: 'Case Details — three services', icon: <ClipboardList className="w-4 h-4" />, path: '/lab/cases/CASE-SC-4002',
        shows: ['Crown 100 · Bridge 60 · Night Guard no score', 'Case score = scored services together'],
        description: 'CASE-SC-4002 (Noah Patel). Case Summary shows a score on every service card. Open a service tab to see its score and what it is missing.' },
      { title: 'Cases list — per service', icon: <List className="w-4 h-4" />, path: '/lab/cases',
        shows: ['Case score on the row', 'Service rows keep their own score'],
        description: 'Expand CASE-SC-4002 in the list: the case row has the case score and each service row its own.' },
    ],
  },
  {
    label: 'Case with stages',
    blurb: 'A denture is ordered stage by stage, so each stage is scored on its own: its own delivery date, and the instructions of the stage order it came in. The service score averages its stages. Stages done elsewhere aren’t scored.',
    steps: [
      { title: 'Case Details — one denture (single)', icon: <ClipboardList className="w-4 h-4" />, path: '/lab/cases/CASE-SC-4003',
        shows: ['Special Tray 100 · Bite Registration 85 · Try In 55', 'Service = average of stages'],
        description: 'CASE-SC-4003 (Grace Doyle). The stage table has a Score column. Try In has no date or instructions yet; give it a date and its score (and the service’s) goes up.' },
      { title: 'Case Details — denture + Crown (multi)', icon: <ClipboardList className="w-4 h-4" />, path: '/lab/cases/CASE-SC-4004',
        shows: ['Score per stage row on the denture card', 'Crown keeps its own score'],
        description: 'CASE-SC-4004 (Oliver Grant). On Case Summary the Partial Denture card shows a small score on each stage row and the service score in its header; the Crown card has its own.' },
      { title: 'Draft — denture + Crown', icon: <FilePen className="w-4 h-4" />, path: '/lab/cases/quick-new/CASE-DRAFT-SC3',
        shows: ['Stage scores under the stage dates', 'Missing: “Try In: Stage date”'],
        description: 'CASE-DRAFT-SC3 (Isla Murray). Under the denture’s stages and dates, Stage scores show each stage. Date Try In and its chip turns green.' },
    ],
  },
];

export default function CaseScoringFlowPage() {
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const open = (step: Step) => {
    if (!user) login(DEMO_ACCOUNT_EMAIL, 'demo');
    navigate(step.path);
  };

  return (
    <div className="min-h-screen bg-white bg-gradient-to-br from-[#F7E2F8]/30 to-[#AEE3E6]/30 flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 sm:py-5">
        <SmileGeniusWordmark gradientId="scoringflow_grad" />
        <button onClick={() => navigate('/flows')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4D8EF7] hover:text-[#3578E5] transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to flows
        </button>
      </header>

      <main className="flex-1 px-4 sm:px-6 pb-16 pt-2">
        <div className="w-full max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="relative w-16 h-16 mx-auto mb-4">
              <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] opacity-15 blur-xl" />
              <div className="relative w-16 h-16 rounded-3xl bg-white border border-[#E0E0E6] shadow-sm flex items-center justify-center">
                <Gauge className="w-7 h-7 text-[#B45309]" />
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#FFF8E1] border border-[#FDE68A] text-[#B45309] mb-3">
              December 2026 · 3 scenarios
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#030213] mb-2">Case scoring by service &amp; stage</h1>
            <p className="text-sm text-[#717182] leading-relaxed max-w-xl mx-auto">
              A case is scored where it’s ordered: a single service, several services, or a service in stages. Each scenario opens the draft and Case Details in the Lab portal.
            </p>
          </div>

          <div className="space-y-4">
            {SCENARIOS.map((sc, i) => (
              <section key={sc.label} className="bg-white border border-[#E0E0E6] rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 sm:px-5 pt-4 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] text-white text-[11px] font-bold flex items-center justify-center tabular-nums flex-shrink-0">{i + 1}</span>
                    <h2 className="text-sm font-bold text-[#030213] leading-snug">{sc.label}</h2>
                  </div>
                  <p className="text-xs text-[#717182] leading-relaxed mt-1.5">{sc.blurb}</p>
                </div>
                <div className="divide-y divide-[#F0EFF6] border-t border-[#F0EFF6]">
                  {sc.steps.map(step => (
                    <div key={step.title} className="flex items-center gap-3 px-4 sm:px-5 py-2.5">
                      <span className="w-7 h-7 rounded-lg bg-[#F3F3F5] text-[#5A5568] flex items-center justify-center flex-shrink-0">{step.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#030213] leading-snug">{step.title}</p>
                        <p className="text-[11px] text-[#717182] leading-snug truncate" title={step.description}>{step.shows.join(' · ')}</p>
                      </div>
                      <button onClick={() => open(step)} title={step.description}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#4D8EF7] border border-[#C8D8FC] hover:bg-[#EEF4FF] transition-colors flex-shrink-0">
                        Open
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
