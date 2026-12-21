import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FileText, FlaskConical, Home, LineChart, Receipt, RotateCcw, Settings2, Tag, Users } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { getV3, resetSandbox, useV3, type ScenarioN } from './store';
import HomeV3 from './Home';
import { InvoicePage, InvoicesList } from './Invoices';
import { AccountPage, AccountsList } from './Accounts';
import Allocate from './Allocate';
import { DentistInsight, InsightsOverview, PracticeInsight } from './Insights';
import Prices from './Prices';
import StatementsPage from './Statements';
import SettingsV3 from './Settings';
import Setup from './Setup';
import { SCENARIOS, stepPath } from './scenarios';

// ── Billing in V2: Invoicing V3 ──────────────────────────────────────────────
// /growth/billing                      Home: three numbers, To do, accounts
// /growth/billing/setup                turn on invoicing (five steps)
// /growth/billing/invoices[/:id]       Draft · Ready to send · Sent · Paid; one invoice
// /growth/billing/accounts[/:id]       accounts; one account in the Home shape
// /growth/billing/statements          month end / month to date, account or dentist; past ones
// /growth/billing/allocate/:paymentId  money in → invoices, then Xero
// /growth/billing/insights[/…]         who to call; practice; dentist
// /growth/billing/prices, /settings
// ?scenario=1…6 starts that guided walkthrough (What's new › Invoicing).

const TABS = [
  { id: '', label: 'Home', icon: Home },
  { id: 'invoices', label: 'Invoices', icon: Receipt },
  { id: 'accounts', label: 'Accounts', icon: Users },
  { id: 'statements', label: 'Statements', icon: FileText },
  { id: 'insights', label: 'Insights', icon: LineChart },
  { id: 'prices', label: 'Prices', icon: Tag },
  { id: 'settings', label: 'Settings', icon: Settings2 },
];

export default function BillingV3() {
  const s = useV3();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const rest = pathname.replace(/^\/growth\/billing\/?/, '').replace(/\/$/, '');
  const [sub = '', a, b] = rest.split('/').map(decodeURIComponent);

  // ?scenario=N: start that walkthrough from its first screen.
  const want = Number(new URLSearchParams(search).get('scenario'));
  useEffect(() => {
    if (![1, 2, 3, 4, 5, 6].includes(want)) return;
    const n = want as ScenarioN;
    resetSandbox(n);
    navigate(stepPath(SCENARIOS[n].steps[0], getV3()), { replace: true });
  }, [want]); // eslint-disable-line react-hooks/exhaustive-deps

  const known = ['', 'invoices', 'accounts', 'statements', 'insights', 'prices', 'settings', 'setup', 'allocate'];
  const tab = known.includes(sub) ? sub : '';
  const active = tab === 'allocate' ? 'accounts' : tab === 'setup' ? '' : tab;
  const drafts = s.invoices.filter(i => i.status === 'draft').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 pb-40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#030213]">Billing</h1>
          <p className="text-sm text-[#717182] mt-1">
            {s.live ? 'Every case carries its invoice from the moment the scan arrives. You decide when it goes, at shipping.' : 'Invoicing isn\'t switched on for this lab yet.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E9D5FF] bg-[#FAF5FF] text-[11px] font-medium text-[#7C3AED]" title="A sandbox lab: nothing is emailed or posted anywhere">
            <FlaskConical className="w-3.5 h-3.5" /> Demo Dental Lab · sandbox
          </span>
          {s.live && <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E0E0E6] bg-white text-[11px] text-[#5A5568]"><span className="w-2 h-2 rounded-full bg-[#43A047]" /> Xero connected (demo)</span>}
          <button onClick={() => { resetSandbox(s.tour?.scenario); toast.success('Sandbox reset'); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-[#717182] border border-[#E0E0E6] bg-white hover:bg-[#F8F9FC]"><RotateCcw className="w-3 h-3" /> Reset</button>
        </div>
      </div>

      {s.live && (
        <nav className="flex gap-1 overflow-x-auto border-b border-[#E0E0E6] -mx-1 px-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id || 'home'} data-tour={`tab-${id || 'home'}`} onClick={() => navigate(`/growth/billing${id ? `/${id}` : ''}`)} className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${active === id ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'}`}>
              <Icon className="w-4 h-4" /> {label}
              {id === 'invoices' && drafts > 0 && <span className="px-1.5 py-px rounded-full bg-[#F3F3F5] text-[10px] text-[#717182]">{drafts} draft</span>}
            </button>
          ))}
        </nav>
      )}

      {!s.live && tab !== 'setup' && <HomeV3 />}
      {tab === 'setup' && <Setup />}
      {s.live && (
        <>
          {tab === '' && <HomeV3 />}
          {tab === 'invoices' && !a && <InvoicesList />}
          {tab === 'invoices' && a && <InvoicePage id={a} />}
          {tab === 'accounts' && !a && <AccountsList />}
          {tab === 'accounts' && a && <AccountPage id={a} />}
          {tab === 'allocate' && a && <Allocate paymentId={a} />}
          {tab === 'insights' && !a && <InsightsOverview />}
          {tab === 'insights' && a === 'practice' && b && <PracticeInsight id={b} />}
          {tab === 'insights' && a === 'dentist' && b && <DentistInsight name={b} />}
          {tab === 'statements' && <StatementsPage />}
          {tab === 'prices' && <Prices />}
          {tab === 'settings' && <SettingsV3 />}
        </>
      )}
      {/* ShipPrompt and Walkthrough are mounted app-wide (LabPrescriptionInboxApp), so they work on case pages too. */}
    </div>
  );
}
