import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarClock, ClipboardList, FileText, Home as HomeIcon, LineChart, Lock, PlayCircle, PoundSterling, Receipt, RotateCcw, Settings2, SkipForward, Undo2, Users, Wrench, Briefcase } from 'lucide-react';
import BillingVersionSwitch from './VersionSwitch';
import { startSim } from './Walkthrough';
import { labEvents, nextDay, playNext, resetLab, setViewer, switchLab, undoLast, useLab, useLabOps, useViewer } from './store';
import { canSee, fmtD, type Can } from './engine';
import { LAB_BLURB, LAB_NAMES, VIEW_AS } from './seed';
import { ROLE } from './words';
import { base, btn, btnPrimary, Modal, Toggle, url } from './kit';
import type { LabId, Role, Viewer, LabState } from './model';
import Home from './screens/Home';
import Cases from './screens/Cases';
import CasePage from './screens/CasePage';
import MyWork from './screens/MyWork';
import Catalog from './screens/Catalog';
import Customers from './screens/Customers';
import Invoices from './screens/Invoices';
import Statements from './screens/Statements';
import Money from './screens/Money';
import Accounts from './screens/Accounts';
import Insights from './screens/Insights';
import NewInvoice from './screens/NewInvoice';

// ── V1 · Lab operations: the shell ───────────────────────────────────────────
// Header (design switch, lab, today, viewing as, reset), a short sub-nav that
// only shows what the viewer can use, the screen, and a 10-second Undo toast.

type Area = '' | 'cases' | 'my-work' | 'catalog' | 'customers' | 'invoices' | 'accounts' | 'statements' | 'money' | 'insights';
interface NavItem { id: Area; label: string; icon: typeof HomeIcon; group: 'billing' | 'setup' | 'hidden'; can?: Can | ((v: Viewer, l: LabState) => boolean) }

// Billing shows only billing. Cases and My work belong to production: their
// pages still open (a draft invoice's case, a ship prompt) but they're not in
// this menu. Catalog and Customers sit in a quieter "Set up" group.
const live = (l: LabState) => l.setup.invoicing.on;
const NAV: NavItem[] = [
  { id: '', label: 'Home', icon: HomeIcon, group: 'billing', can: 'billing' },
  { id: 'invoices', label: 'Invoices', icon: Receipt, group: 'billing', can: (v, l) => canSee(v, 'billing') && live(l) },
  { id: 'accounts', label: 'Accounts', icon: Briefcase, group: 'billing', can: (v, l) => canSee(v, 'customerMoney') && live(l) },
  { id: 'statements', label: 'Statements', icon: FileText, group: 'billing', can: (v, l) => canSee(v, 'customerMoney') && live(l) },
  { id: 'money', label: 'Money in', icon: PoundSterling, group: 'billing', can: (v, l) => canSee(v, 'customerMoney') && live(l) },
  { id: 'insights', label: 'Insights', icon: LineChart, group: 'billing', can: 'customerMoney' },
  { id: 'catalog', label: 'Catalog and prices', icon: BookOpen, group: 'setup', can: 'catalogView' },
  { id: 'customers', label: 'Customers', icon: Users, group: 'setup', can: v => v.role !== 'assigned' },
  { id: 'cases', label: 'Cases', icon: Briefcase, group: 'hidden', can: 'allCases' },
  { id: 'my-work', label: 'My work', icon: ClipboardList, group: 'hidden', can: 'pickUp' },
];
const allowed = (n: NavItem, v: Viewer, l: LabState) => !n.can || (typeof n.can === 'function' ? n.can(v, l) : canSee(v, n.can, l));
/** Event titles carry amounts; people who don't see prices get them without the £. */
export const noPounds = (t: string) => t.replace(/[−-]?£[\d,]+(\.\d+)?/g, '…');

export default function LabOpsApp() {
  const ops = useLabOps();
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [flash, setFlash] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [now, setNow] = useState(Date.now());
  const prices = canSee(v, 'prices');

  // ?sim=<scenario>&variant=<key> starts a V1 simulation.
  useEffect(() => {
    const q = new URLSearchParams(search);
    const sim = q.get('sim');
    if (sim) startSim(sim, q.get('variant') ?? '', to => navigate(to, { replace: true }));
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Undo toast countdown.
  useEffect(() => { setNow(Date.now()); if (!ops.undo) return; const t = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(t); }, [ops.undo]);
  useEffect(() => { if (!flash) return; const t = window.setTimeout(() => setFlash(null), 4500); return () => window.clearTimeout(t); }, [flash]);

  const rest = pathname.replace(/^\/growth\/billing\/?/, '').replace(/\/$/, '');
  const [area0 = '', a = '', b = ''] = rest.split('/').map(decodeURIComponent);
  // Old links to /billing/setup and /billing/settings: both now live in Settings › Billing and invoicing.
  useEffect(() => {
    if (area0 === 'setup') navigate(url.setup(a === '' ? undefined : Number(a)), { replace: true });
    else if (area0 === 'settings') navigate(url.settings(new URLSearchParams(search).get('tab') ?? undefined), { replace: true });
  }, [area0, a]); // eslint-disable-line react-hooks/exhaustive-deps
  const area = (NAV.some(n => n.id === area0) ? area0 : '') as Area;
  const nav = NAV.filter(n => allowed(n, v, l));
  // Case pages open from drafts, invoices and To do (not from the menu).
  const ok = nav.some(n => n.id === area) || (area === 'cases' && !!a && canSee(v, 'allCases'));
  const billingNav = nav.filter(n => n.group === 'billing'), setupNav = nav.filter(n => n.group === 'setup');
  const next = labEvents(l.id).find(e => !l.played.includes(e.id));
  const undo = ops.undo && ops.undo.until > now ? ops.undo : null;
  const left = undo ? Math.ceil((undo.until - now) / 1000) : 0;

  let screen: ReactNode;
  if (!ok) screen = <NoAccess role={v.role} v={v} home={area === ''} />;
  else if (area === 'cases') screen = a ? <CasePage id={a} /> : <Cases />;
  else if (area === 'my-work') screen = <MyWork />;
  else if (area === 'catalog') screen = <Catalog productId={a || undefined} />;
  else if (area === 'customers') screen = a === 'dentist' ? <Customers dentistId={b} /> : <Customers id={a || undefined} />;
  else if (area === 'invoices') screen = a === 'new' ? <NewInvoice /> : <Invoices id={a || undefined} />;
  else if (area === 'accounts') screen = <Accounts />;
  else if (area === 'insights') screen = <Insights kind={a === 'practice' || a === 'dentist' ? a : undefined} id={b || undefined} />;
  else if (area === 'statements') screen = <Statements {...({} as Record<string, never>)} />;
  else if (area === 'money') screen = <Money paymentId={a || undefined} />;
  else screen = <Home />;

  return (
    <div className="p-3 sm:p-6 lg:p-8 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-2xl font-semibold text-[#030213]">Billing</h1>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF]">V1 · Lab operations</span>
        </div>
        <BillingVersionSwitch compact />
      </div>

      <div className="flex flex-wrap items-stretch gap-2 text-xs">
        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E0E0E6]" title={LAB_BLURB[l.id]}>
          <span className="text-[#717182]">Lab</span>
          <select aria-label="Lab" value={l.id} onChange={e => { switchLab(e.target.value as LabId); navigate(base); }} className="bg-transparent font-semibold text-[#030213] focus:outline-none max-w-[170px]">
            {(Object.keys(LAB_NAMES) as LabId[]).map(id => <option key={id} value={id}>{LAB_NAMES[id]}</option>)}
          </select>
        </label>

        <div data-tour="lab-clock" className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E0E0E6]">
          <CalendarClock className="w-3.5 h-3.5 text-[#7C6BFF]" />
          <span className="text-[#717182]">Today</span><span className="font-semibold text-[#030213]">{new Date(`${l.today}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <button className="inline-flex items-center gap-1 font-semibold text-[#4D8EF7] hover:underline" onClick={() => { nextDay(); setFlash('Moved on one working day.'); }} title="Move the sandbox on one working day"><SkipForward className="w-3 h-3" /> Next day</button>
          {next && (
            <button className="inline-flex items-center gap-1 font-semibold text-[#4D8EF7] hover:underline" title={prices ? next.title : noPounds(next.title)}
              onClick={() => { const id = playNext(); if (id) setFlash(`${fmtD(next.date)}: ${prices ? next.title : noPounds(next.title)}${next.result ? ` → ${prices ? next.result : noPounds(next.result)}` : ''}`); }}>
              <PlayCircle className="w-3 h-3" /> Play next event
            </button>
          )}
        </div>

        <div data-tour="viewing-as" className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E0E0E6]">
          <span className="text-[#717182]">Viewing as</span>
          <select aria-label="Viewing as" value={v.role} onChange={e => setViewer({ role: e.target.value as Role })} className="bg-transparent font-semibold text-[#030213] focus:outline-none" title={ROLE[v.role].text}>
            {(Object.keys(ROLE) as Role[]).map(r => <option key={r} value={r}>{ROLE[r].label}{(() => { const n = l.people.find(p => p.id === VIEW_AS[l.id][r])?.name; return n ? ` · ${n}` : ''; })()}</option>)}
          </select>
          {v.role === 'full' && <Toggle on={v.seesPrices} onChange={x => setViewer({ seesPrices: x })} label="Sees prices" />}
          {v.role === 'assigned' && <Toggle on={v.deptOnly} onChange={x => setViewer({ deptOnly: x })} label="Department only" />}
        </div>

        <button className={btn} onClick={() => setResetting(true)} title="Reset this lab's sandbox"><RotateCcw className="w-3.5 h-3.5" /> Reset</button>
        {(canSee(v, 'billingSettings') || canSee(v, 'setup')) && <button data-tour="billing-settings-link" className={btn} onClick={() => navigate(url.settings())} title="Billing setup and settings are in the lab's Settings"><Settings2 className="w-3.5 h-3.5" /> Billing settings</button>}
      </div>

      {/* Sub-nav: Billing, then a quieter Set up group */}
      {nav.length > 0 && (
        <nav className="flex gap-1 overflow-x-auto border-b border-[#E0E0E6] -mx-1 px-1 items-end">
          {[...billingNav, ...setupNav].map(({ id, label, icon: Icon, group }, k) => {
            const active = area === id || (id === 'invoices' && area === 'cases');
            const first = group === 'setup' && (k === billingNav.length);
            return (
              <span key={id || 'home'} className="inline-flex items-end">
                {first && <span className="self-center mx-2 pl-3 border-l border-[#E0E0E6] text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0] whitespace-nowrap">Set up</span>}
                <button data-tour={`nav-${id || 'home'}`} onClick={() => navigate(id ? `${base}/${id}` : base)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap ${active ? 'border-[#4D8EF7] text-[#4D8EF7]' : group === 'setup' ? 'border-transparent text-[#A0A0B0] hover:text-[#030213]' : 'border-transparent text-[#717182] hover:text-[#030213]'}`}>
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              </span>
            );
          })}
        </nav>
      )}

      {!l.setup.invoicing.on && canSee(v, 'setup') && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-[#F5F9FF] border border-[#C8D8FC] text-xs text-[#1E3A8A]">
          <span className="flex-1 min-w-[200px]">Invoicing is off. Nothing is billed until you finish setup and press the invoicing switch.</span>
          <button className={btn} onClick={() => navigate(url.setup())}>Open setup</button>
        </div>
      )}

      <div className="min-w-0">{screen}</div>

      {/* Undo toast and messages */}
      {(undo || flash) && (
        <div className="fixed bottom-4 left-4 right-4 sm:right-auto z-[70] flex flex-col gap-2 max-w-md">
          {flash && <div className="px-4 py-2.5 rounded-xl bg-[#030213] text-white text-xs shadow-xl">{flash}</div>}
          {undo && (
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#030213] text-white text-xs shadow-xl">
              <span className="flex-1">{undo.label}</span>
              <button className="inline-flex items-center gap-1 font-semibold text-[#9DBBFF] hover:underline" onClick={() => { const u = undoLast(); if (u) setFlash(`Undone: ${u}`); }}><Undo2 className="w-3.5 h-3.5" /> Undo ({left}s)</button>
            </div>
          )}
        </div>
      )}

      {resetting && (
        <Modal title={`Reset ${l.name}`} sub="Only this browser's sandbox changes. Nothing is emailed or posted." onClose={() => setResetting(false)}>
          <div className="space-y-2">
            {([
              ['live', 'Live, start of the simulation', l.id === 'northfield' ? 'Setup done, 4 Jan 2027. Play the events one by one.' : 'Setup done, 11 Jan 2027. Play the events one by one.'],
              ['before-setup', 'Before setup', 'Nothing confirmed, both switches off. Walk the setup checklist.'],
              ['end', 'End of the simulation', 'Every event played: invoices, statements, money in.'],
            ] as const).map(([p, t, s]) => (
              <button key={p} className="w-full text-left px-4 py-3 rounded-xl border border-[#E0E0E6] hover:border-[#4D8EF7] hover:bg-[#F5F9FF]" onClick={() => { resetLab(l.id, p); setResetting(false); navigate(p === 'before-setup' ? url.setup() : base); setFlash(`${l.name}: ${t.toLowerCase()}.`); }}>
                <span className="block text-sm font-semibold text-[#030213]">{t}</span><span className="block text-xs text-[#717182] mt-0.5">{s}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

function NoAccess({ role, v, home }: { role: Role; v: Viewer; home: boolean }) {
  const navigate = useNavigate();
  const fullNoPrices = role === 'full' && !v.seesPrices;
  const billingClosed = !canSee(v, 'billing');
  return (
    <div data-tour="no-access" className="bg-white border border-[#E0E0E6] rounded-xl p-6 flex flex-wrap items-start gap-3">
      <Lock className="w-5 h-5 text-[#717182]" />
      <div className="flex-1 min-w-[220px]">
        <p className="text-sm font-semibold text-[#030213]">{billingClosed ? `Billing isn’t part of ${ROLE[role].label}` : `Not part of ${ROLE[role].label}`}</p>
        <p className="text-xs text-[#717182] mt-1 max-w-xl">
          {billingClosed
            ? <>Billing is for Admin and Accounts. Full view people given <b>Sees prices</b> get the ship prompt and draft invoices too. {role === 'assigned' ? 'Your work is in My work: your lines and your departments’ queue.' : fullNoPrices ? 'You can still open the catalog (without prices) and customers’ contact details.' : ''}</>
            : <>{ROLE[role].text} Ask an admin if you need it.</>}
        </p>
        {!home && !billingClosed && <p className="text-[11px] text-[#A0A0B0] mt-1">This page isn’t in your menu.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {role === 'assigned' && <button className={btnPrimary} onClick={() => navigate(url.myWork)}>Open My work</button>}
        {fullNoPrices && <button className={btn} onClick={() => navigate(url.catalog())}>Open the catalog</button>}
        {fullNoPrices && <button className={btn} onClick={() => navigate(url.customers)}>Open customers</button>}
        {!billingClosed && <button className={btnPrimary} onClick={() => navigate(base)}>Go to Home</button>}
      </div>
    </div>
  );
}
