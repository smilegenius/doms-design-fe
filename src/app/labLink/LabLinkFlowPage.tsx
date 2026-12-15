import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bell, Code2, FolderInput, Globe, Inbox, LayoutDashboard, Link2, Repeat, RotateCcw, Undo2, Zap } from 'lucide-react';
import { useAuth, DEMO_ACCOUNT_EMAIL } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import SmileGeniusWordmark from '../components/SmileGeniusWordmark';
import { resetLabLink, updateConfig } from './store';

// ─── Flows · LabLink walkthrough ─────────────────────────────────────────────
// Same compact shape as the other walkthroughs: one card per scenario, one step per screen.

interface Nav { title: string; note: string; icon: React.ReactNode; path: string; before?: () => void }
interface Scenario { label: string; blurb: string; navs: Nav[] }

const I = 'w-4 h-4';
const SCENARIOS: Scenario[] = [
  {
    label: 'The lab puts the form on its website',
    blurb: 'In Settings, LabLink gives the lab code to paste into its website, a button or a plain link. The form carries the lab’s logo, colour and wording.',
    navs: [
      { title: 'Settings: LabLink', note: 'Copy the code · auto-match · how the form looks', icon: <Code2 className={I} />, path: '/lab/settings?tab=lab-link' },
      { title: 'The form on a lab’s website', note: 'An example page with the code pasted in', icon: <Globe className={I} />, path: '/flows/lab-link/website' },
    ],
  },
  {
    label: 'Auto-match: the number and patient agree',
    blurb: 'Send files with case number CASE-054 and patient Harry Lewis. They go straight onto the case, with nothing to review. The lab sees “Auto-matched” in the bell, on File Requests and on the case, and can undo it or link the files to another case.',
    navs: [
      { title: 'Send files for CASE-054', note: 'Case number filled in · patient: Harry Lewis', icon: <Link2 className={I} />, path: '/flows/lab-link/website?case=CASE-054', before: () => updateConfig({ enabled: true, autoMatch: true }) },
      { title: 'File Requests: Matched', note: 'Every match, automatic or by hand', icon: <Zap className={I} />, path: '/lab/requests?view=matched' },
      { title: 'On the case: CASE-053', note: 'Show files · link to another case · undo', icon: <FolderInput className={I} />, path: '/lab/cases/CASE-053' },
      { title: 'Change the case', note: 'Pick another case for files already matched', icon: <Repeat className={I} />, path: '/lab/requests?req=LL-1037&change=1' },
    ],
  },
  {
    label: 'The lab matches it',
    blurb: 'A missing case number, or one that belongs to another patient, is never matched by itself. It waits in File Requests, with the likely cases and the reasons they look right.',
    navs: [
      { title: 'No case number', note: 'LL-1040 · likely case found from the patient and practice', icon: <Inbox className={I} />, path: '/lab/requests?req=LL-1040' },
      { title: 'The number is for another patient', note: 'LL-1039 · CASE-052 given, files are for Harry Lewis', icon: <Inbox className={I} />, path: '/lab/requests?req=LL-1039' },
      { title: 'No likely case', note: 'LL-1038 · search for the case, or dismiss', icon: <Inbox className={I} />, path: '/lab/requests?req=LL-1038' },
    ],
  },
  {
    label: 'Where the lab hears about new files',
    blurb: 'Away from Settings: a count beside File Requests in the menu, the bell, a tile on the Overview and a button above the case list. If the portal is open when files arrive, a message pops up too.',
    navs: [
      { title: 'Overview', note: 'Files to Match, under Immediate Actions', icon: <LayoutDashboard className={I} />, path: '/lab' },
      { title: 'Notifications', note: 'Review files, or undo a match from here', icon: <Bell className={I} />, path: '/lab/notifications' },
    ],
  },
  {
    label: 'Auto-match off',
    blurb: 'The lab checks everything itself. A request that would have matched still waits, with the right case already suggested.',
    navs: [
      { title: 'Send files with auto-match off', note: 'Turns it off, then opens the form for CASE-054', icon: <Undo2 className={I} />, path: '/flows/lab-link/website?case=CASE-054', before: () => updateConfig({ enabled: true, autoMatch: false }) },
      { title: 'File Requests: To review', note: 'The new request is at the top', icon: <Inbox className={I} />, path: '/lab/requests?view=review' },
    ],
  },
];

export default function LabLinkFlowPage() {
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const { toast } = useToast();
  const open = (nav: Nav) => {
    // Walkthroughs never stop at the login page: sign in with the demo account.
    if (!user) login(DEMO_ACCOUNT_EMAIL, 'demo');
    nav.before?.();
    navigate(nav.path);
  };
  return (
    <div className="min-h-screen bg-white bg-gradient-to-br from-[#F7E2F8]/30 to-[#AEE3E6]/30 flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 sm:py-5">
        <SmileGeniusWordmark gradientId="lablink_grad" />
        <button onClick={() => navigate('/flows')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4D8EF7] hover:text-[#3578E5] transition-colors"><ArrowLeft className="w-4 h-4" />Back to flows</button>
      </header>
      <main className="flex-1 px-4 sm:px-6 pb-16 pt-2">
        <div className="w-full max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-3xl bg-white border border-[#E0E0E6] shadow-sm flex items-center justify-center"><FolderInput className="w-7 h-7 text-[#1565C0]" /></div>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#EEF4FF] border border-[#C8D8FC] text-[#1565C0] mb-3">December 2026 · 5 scenarios</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#030213] mb-2">LabLink: files from the lab’s website</h1>
            <p className="text-sm text-[#5A5568] leading-relaxed max-w-xl mx-auto">Dentists send files for a case from a form on the lab’s own website. The files match to the case by themselves, or wait for the lab to link them.</p>
          </div>
          <div className="space-y-4">
            {SCENARIOS.map((sc, i) => (
              <section key={sc.label} className="bg-white border border-[#E0E0E6] rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 sm:px-5 pt-4 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] text-white text-[11px] font-bold flex items-center justify-center tabular-nums flex-shrink-0">{i + 1}</span>
                    <h2 className="text-sm font-bold text-[#030213] leading-snug">{sc.label}</h2>
                  </div>
                  <p className="text-xs text-[#5A5568] leading-relaxed mt-1.5">{sc.blurb}</p>
                </div>
                <div className="divide-y divide-[#F0EFF6] border-t border-[#F0EFF6]">
                  {sc.navs.map(nav => (
                    <div key={nav.title} className="flex items-center gap-3 px-4 sm:px-5 py-2.5">
                      <span className="w-7 h-7 rounded-lg bg-[#F3F3F5] text-[#5A5568] flex items-center justify-center flex-shrink-0">{nav.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#030213] leading-snug">{nav.title}</p>
                        <p className="text-[11px] text-[#5A5568] leading-snug">{nav.note}</p>
                      </div>
                      <button onClick={() => open(nav)} aria-label={`Open: ${nav.title}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#1565C0] border border-[#C8D8FC] hover:bg-[#EEF4FF] transition-colors flex-shrink-0">Open<ArrowRight className="w-3 h-3" /></button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <div className="mt-6 text-center">
            <button onClick={() => { resetLabLink(); toast.success('LabLink examples are back to the start'); }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A5568] hover:text-[#030213]"><RotateCcw className="w-3.5 h-3.5" />Reset the example requests</button>
          </div>
        </div>
      </main>
    </div>
  );
}
