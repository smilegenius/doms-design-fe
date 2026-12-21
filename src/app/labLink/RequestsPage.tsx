import { ReactNode, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Eye, Inbox, Link2, Plus, Search, Settings as SettingsIcon, Trash2, Undo2, Zap } from 'lucide-react';
import Button from '../components/Button';
import SideDrawer from '../components/SideDrawer';
import { useToast } from '../context/ToastContext';
import { StatusBadge, type Case } from '../pages/CasesPage';
import ReceivedFiles from './FileViewer';
import { allCases, searchCases, suggestCases } from './matching';
import {
  DISMISS_REASONS, dismissRequest, linkRequest, markSeen, plural, reasonDetail, REASON_LABEL, reopenRequest, useLabLink, when, type LinkRequest,
} from './store';
import { useLabLinkOn, useLabUserName } from './shared';

// ─── Lab · Lab Link ─────────────────────────────────────────────────────
// Everything dentists sent through Lab Link. Built like the WhatsApp inbox: header, search +
// tabs, table, and the side drawer where one request is checked and linked to a case.
// URL-addressable: /lab/requests?view=review|matched|dismissed&req=LL-1041 (&pick=CASE-051
// selects a case to link, &do=new shows Create new case). Once files are on a case, that's final.

type View = 'review' | 'matched' | 'dismissed';
const VIEW_OF: Record<LinkRequest['status'], View> = { review: 'review', linked: 'matched', dismissed: 'dismissed' };

const chip = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap border';
export function AutoChip() {
  return <span className={`${chip} bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]`}><Zap className="w-3 h-3" aria-hidden />Auto-matched</span>;
}

export default function RequestsPage() {
  // Not in the live version: the address goes to Overview.
  return useLabLinkOn(true) ? <Requests /> : <Navigate to="/lab" replace />;
}

function Requests() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const by = useLabUserName();
  const { requests } = useLabLink();
  const [search, setSearch] = useState('');

  const open = requests.find(r => r.id === params.get('req'));
  const asked = params.get('view');
  const view: View = asked === 'matched' || asked === 'dismissed' || asked === 'review' ? asked : open ? VIEW_OF[open.status] : 'review';
  const go = (next: { view?: View; req?: string; }) => setParams(() => {
    const p = new URLSearchParams();
    p.set('view', next.view ?? view);
    if (next.req) p.set('req', next.req);
    return p;
  });
  useEffect(() => { if (open && !open.seen) markSeen(open.id); }, [open]);

  // Opens a case; its back link returns here, with the same case still picked.
  const viewCase = (id: string, pick?: string) => {
    const p = new URLSearchParams(params);
    if (pick) p.set('pick', pick);
    navigate(`/lab/cases/${encodeURIComponent(id)}`, { state: { backTo: `/lab/requests?${p}` } });
  };

  // Which way the request goes. In the address, so coming back from the create screen keeps it.
  const setDoing = (doing: 'link' | 'new') => setParams(cur => { const p = new URLSearchParams(cur); p.set('do', doing); return p; }, { replace: true });
  const createCase = (r: LinkRequest) => navigate(`/lab/cases/quick-new?request=${r.id}`, { state: { fromRequest: true } });

  const count = (v: View) => requests.filter(r => VIEW_OF[r.status] === v).length;
  const q = search.trim().toLowerCase();
  const rows = requests.filter(r => VIEW_OF[r.status] === view
    && (!q || [r.id, r.dentist, r.practice, r.patient, r.caseNumber, r.link?.caseId ?? ''].some(x => x.toLowerCase().includes(q))));

  const link = (r: LinkRequest, c: Case) => {
    linkRequest(r.id, c.id, by);
    toast.success(`${plural(r.files.length, 'file')} added to ${c.id}`);
    go({ view });
  };
  const dismiss = (r: LinkRequest, reason: string) => {
    dismissRequest(r.id, by, reason);
    toast.success(`${r.id} dismissed. You can bring it back from Dismissed.`);
    go({ view });
  };

  const th = 'text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap';
  const tab = (id: View, label: string) => (
    <button key={id} aria-pressed={view === id} onClick={() => go({ view: id })}
      className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${view === id ? 'bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white shadow-sm' : 'text-[#5A5568] hover:text-[#030213]'}`}>
      {label} ({count(id)})
    </button>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#030213] mb-2">Lab Link</h1>
          <p className="text-sm sm:text-base text-[#717182]">Files dentists sent from your website. Link each one to its case, or create a new case.</p>
        </div>
        <button onClick={() => navigate('/lab/settings?tab=lab-link')} className="inline-flex items-center gap-2 text-sm font-medium text-[#030213] hover:text-[#4D8EF7] transition-colors">
          <SettingsIcon className="w-4 h-4" />Settings
        </button>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#717182]" aria-hidden />
          <input value={search} onChange={e => setSearch(e.target.value)} aria-label="Search requests" placeholder="Search by patient, dentist, practice or case number"
            className="w-full pl-11 pr-4 py-3 bg-white border border-[#E0E0E6] rounded-lg text-sm text-[#030213] placeholder:text-[#8A8A9A] focus:outline-none focus:ring-2 focus:ring-[#4D8EF7]/20 focus:border-[#4D8EF7]" />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F3F3F5] rounded-lg overflow-x-auto">{tab('review', 'To review')}{tab('matched', 'Matched')}{tab('dismissed', 'Dismissed')}</div>
      </div>

      {rows.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#E0E0E6] flex flex-col items-center justify-center py-20 px-4 text-center">
          {q ? <Search className="w-12 h-12 text-[#D5D5DE] mb-4" /> : view === 'review' ? <CheckCircle2 className="w-12 h-12 text-[#D5D5DE] mb-4" /> : <Inbox className="w-12 h-12 text-[#D5D5DE] mb-4" />}
          <p className="text-[#030213] font-medium mb-1">{q ? 'No requests found' : view === 'review' ? 'All caught up' : view === 'matched' ? 'Nothing matched yet' : 'Nothing dismissed'}</p>
          <p className="text-sm text-[#717182]">{q ? 'Try another name or case number, or look in the other tabs.' : view === 'review' ? 'Every request is linked to a case.' : view === 'matched' ? 'Requests linked to a case show here.' : 'Requests you dismiss show here.'}</p>
        </div>
      ) : (
        <div className="bg-[#F3F3F5] rounded-xl border border-[#E0E0E6] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-separate border-spacing-y-1">
              <thead>
                <tr className="bg-[#F3F3F5] [&>th]:border-b [&>th]:border-[#E0E0E6]">
                  <th className={th}>From</th><th className={th}>Patient</th><th className={th}>Files</th>
                  {/* To review has no such column: the reason is in the drawer. */}
                  {view !== 'review' && <th className={th}>{view === 'matched' ? 'Case' : 'Reason'}</th>}
                  <th className={th}>Received</th><th className="px-4 py-3"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} onClick={() => go({ req: r.id })} className="bg-white hover:bg-[#F8F9FC] cursor-pointer transition-colors [&>td:first-child]:rounded-l-[4px] [&>td:last-child]:rounded-r-[4px]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${r.seen ? 'bg-transparent' : 'bg-[#D4183D]'}`} title={r.seen ? undefined : 'New'} />
                        <div className="min-w-0">
                          <p className={`text-sm text-[#030213] whitespace-nowrap ${r.seen ? 'font-medium' : 'font-semibold'}`}>{r.dentist}{!r.seen && <span className="sr-only"> (new)</span>}</p>
                          <p className="text-xs text-[#717182] whitespace-nowrap">{r.practice}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-[#030213] whitespace-nowrap">{r.patient}</p>
                      <p className="text-xs text-[#717182] whitespace-nowrap">{r.caseNumber || 'No case number'}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#3A3A4A] whitespace-nowrap" title={r.files.map(f => f.name).join(', ')}>{plural(r.files.length, 'file')}</td>
                    {view !== 'review' && <td className="px-4 py-3">
                      {r.link ? <div className="flex items-center gap-2"><span className="text-sm font-medium text-[#030213] whitespace-nowrap">{r.link.caseId}</span>{r.link.auto ? <AutoChip /> : <span className="text-xs text-[#717182] whitespace-nowrap">by {r.link.by}</span>}</div>
                        : <div><p className="text-sm text-[#3A3A4A] max-w-[260px] truncate" title={r.dismissed?.reason}>{r.dismissed?.reason ?? 'Not given'}</p><p className="text-xs text-[#717182] whitespace-nowrap">by {r.dismissed?.by}</p></div>}
                    </td>}
                    <td className="px-4 py-3 text-xs text-[#717182] whitespace-nowrap">{when(r.at)}</td>
                    <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                      <Button size="sm" variant="outline" onClick={() => go({ req: r.id })}>{r.status === 'review' ? 'Review' : 'View'}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SideDrawer width="md:w-[75%]" open={!!open} onClose={() => go({})} title={open ? `Files from ${open.dentist}` : ''} subtitle={open ? `${open.id} · ${when(open.at)}` : undefined}
        icon={<Inbox className="w-[18px] h-[18px] text-[#1565C0]" />}>
        {open && (
          <div className="space-y-4" key={`${open.id}-${open.status}`}>
            {open.status === 'review' && <NeedsYou r={open} />}
            {/* Left: what the dentist sent. Right: the case it goes to, or is on. Stacked, a finished request leads with its case. */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <div className="min-w-0"><Sent r={open} /></div>
              <div className={`min-w-0 ${open.status === 'review' ? '' : 'max-lg:order-first'}`}>
                {open.status === 'review'
                  ? <CasePicker key={open.id} r={open} start={params.get('pick') ?? undefined} doing={params.get('do')} onDoing={setDoing} onCreate={() => createCase(open)} onView={viewCase} onLink={c => link(open, c)} onDismiss={reason => dismiss(open, reason)} />
                  : <Outcome r={open} onOpenCase={id => viewCase(id)} onReopen={() => { reopenRequest(open.id); go({ view: 'review', req: open.id }); }} />}
              </div>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
}

const Panel = ({ children }: { children: ReactNode }) => <div className="bg-white border border-[#E0E0E6] rounded-xl p-4">{children}</div>;

/** Why the request wasn't matched by itself. */
function NeedsYou({ r }: { r: LinkRequest }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-[#FFF8E1] border border-[#FDE68A] px-4 py-3">
      <AlertTriangle className="w-4 h-4 text-[#B45309] flex-shrink-0 mt-0.5" aria-hidden />
      <p className="text-sm text-[#7C3A0A]"><span className="font-semibold">{REASON_LABEL[r.reason ?? 'no-number']}.</span> {reasonDetail(r)}</p>
    </div>
  );
}

/** A finished request: the case it's on, or who dismissed it and why. */
function Outcome({ r, onOpenCase, onReopen }: {
  r: LinkRequest; onOpenCase: (id: string) => void; onReopen: () => void;
}) {
  if (r.status === 'dismissed') return (
    <Panel>
      <p className="text-sm font-semibold text-[#030213] break-words">Dismissed{r.dismissed?.reason && `: ${r.dismissed.reason}`}</p>
      <p className="text-xs text-[#717182] mt-1">By {r.dismissed?.by} · {r.dismissed && when(r.dismissed.at)}</p>
      <div className="mt-3"><Button size="sm" variant="outline" icon={<Undo2 className="w-4 h-4" />} onClick={onReopen}>Move back to review</Button></div>
    </Panel>
  );
  const l = r.link!;
  const c = allCases().find(x => x.id === l.caseId);
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-sm font-semibold text-[#030213]">On {l.caseId}</p>
        {l.auto && <AutoChip />}
      </div>
      {c ? <div className="rounded-lg border border-[#E0E0E6] px-3 py-2.5"><CaseLine c={c} /></div> : <p className="text-sm text-[#5A5568]">This case is archived or has been removed.</p>}
      <p className="text-xs text-[#717182] mt-2">{l.auto ? 'The case number and the patient’s name both match.' : `Linked by ${l.by}`} · {when(l.at)}</p>
      <div className="mt-4"><Button size="sm" icon={<ArrowRight className="w-4 h-4" />} onClick={() => onOpenCase(l.caseId)}>Open case</Button></div>
    </Panel>
  );
}

function Sent({ r }: { r: LinkRequest }) {
  const { toast } = useToast();
  const rows: [string, ReactNode][] = [
    ['Patient', r.patient],
    ['Case number', r.caseNumber || 'Not given'],
    ['Service', r.service || 'Not given'],
    ['Practice', r.practice],
    ['Email', <a href={`mailto:${r.email}?subject=${encodeURIComponent(`Your files for ${r.patient} (${r.id})`)}`} className="text-[#1565C0] hover:underline break-all">{r.email}</a>],
  ];
  return (
    <Panel>
      <p className="text-sm font-semibold text-[#030213] mb-3">What was sent</p>
      <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
        {rows.map(([k, v]) => <div key={k} className="min-w-[110px] max-w-full"><dt className="text-xs text-[#717182]">{k}</dt><dd className="mt-0.5 text-[#030213] break-words">{v}</dd></div>)}
      </dl>
      {r.note && <><p className="mt-4 mb-2 text-sm font-semibold text-[#030213]">Note from the dentist</p><p className="rounded-lg bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#030213] whitespace-pre-wrap break-words">{r.note}</p></>}
      <div className="flex items-center justify-between gap-3 mt-4 mb-2">
        <p className="text-sm font-semibold text-[#030213]">{plural(r.files.length, 'file')}</p>
        <button onClick={() => toast.success(`Downloading ${plural(r.files.length, 'file')}`)} className="text-sm font-medium text-[#1565C0] hover:underline">Download all</button>
      </div>
      <ReceivedFiles r={r} className="sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2" />
    </Panel>
  );
}

function CaseLine({ c, because, bare }: { c: Case; because?: string[]; /** Without the status. */ bare?: boolean }) {
  return (
    <span className="flex items-start gap-3 min-w-0">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-x-2 flex-wrap text-sm"><span className="font-semibold text-[#030213]">{c.id}</span><span className="text-[#3A3A4A]">{c.patientName}</span></span>
        <span className="block text-xs text-[#717182] mt-0.5">{[c.services.join(', '), c.dentist, c.practice].join(' · ')}</span>
        {!!because?.length && <span className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1.5">{because.map(b => <span key={b} className="inline-flex items-center gap-1 text-xs text-[#15803D]"><CheckCircle2 className="w-3 h-3" aria-hidden />{b}</span>)}</span>}
      </span>
      {!bare && <StatusBadge status={c.status} compact />}
    </span>
  );
}

/** In place of the case picker: a request is only dismissed with a reason. */
function DismissPanel({ onBack, onDismiss }: { onBack: () => void; onDismiss: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const final = reason === 'Other' ? other.trim() : reason;
  // Keeps the buttons in view: the panel opens at the foot of the drawer, and Other makes it taller.
  const foot = useRef<HTMLDivElement>(null);
  useEffect(() => { foot.current?.scrollIntoView({ block: 'end' }); }, [reason === 'Other']);
  return (
    <Panel>
      <fieldset>
        <legend className="text-sm font-semibold text-[#030213] mb-2">Why are you dismissing it?</legend>
        <div className="space-y-0.5">
          {[...DISMISS_REASONS, 'Other'].map((x, i) => (
            <label key={x} className="flex items-center gap-2.5 min-h-10 px-2 -mx-2 rounded-lg text-sm text-[#030213] cursor-pointer hover:bg-[#F8F9FC]">
              <input type="radio" name="dismiss-reason" autoFocus={i === 0} checked={reason === x} onChange={() => setReason(x)} className="w-4 h-4 accent-[#4D8EF7] cursor-pointer" />{x}
            </label>
          ))}
        </div>
      </fieldset>
      {reason === 'Other' && (
        <textarea autoFocus value={other} onChange={e => setOther(e.target.value)} maxLength={160} rows={2} aria-label="Your reason" placeholder="Write the reason"
          className="mt-2 block w-full px-3 py-2.5 border border-[#E0E0E6] rounded-lg text-sm text-[#030213] placeholder:text-[#8A8A9A] resize-none focus:outline-none focus:ring-2 focus:ring-[#4D8EF7]/20 focus:border-[#4D8EF7]" />
      )}
      <div ref={foot} className="flex flex-wrap items-center gap-2 mt-4 scroll-mb-8">
        <Button size="sm" icon={<Trash2 className="w-4 h-4" />} disabled={!final} onClick={() => onDismiss(final)}>Dismiss request</Button>
        <Button size="sm" variant="ghost" onClick={onBack}>Back</Button>
      </div>
    </Panel>
  );
}

/** What the create screen opens with. */
function CreatePanel({ r, onCreate, dismiss }: { r: LinkRequest; onCreate: () => void; dismiss: ReactNode }) {
  const filled = ['Patient, dentist and practice', r.service && `Service: ${r.service}`, r.note && 'The dentist’s note', `${plural(r.files.length, 'file')} attached`].filter(Boolean);
  return (
    <>
      <p className="text-sm text-[#030213] mb-2.5">We’ll fill these in for you:</p>
      <ul className="space-y-2">{filled.map(x => <li key={x as string} className="flex items-start gap-2 text-sm text-[#3A3A4A]"><Check className="w-4 h-4 mt-0.5 text-[#15803D] flex-shrink-0" aria-hidden />{x}</li>)}</ul>
      <div className="flex flex-wrap items-center gap-2 mt-4"><Button size="sm" icon={<Plus className="w-4 h-4" />} onClick={onCreate}>Create new case</Button>{dismiss}</div>
    </>
  );
}

/** Link to a case (likely ones first, then a search for any other), or create a new one. */
function CasePicker({ r, start, doing, onDoing, onCreate, onView, onLink, onDismiss }: { r: LinkRequest; /** Case to start with, when coming back from viewing one. */ start?: string; /** 'new' or 'link'. Not chosen yet: new when no case looks likely. */ doing: string | null; onDoing: (d: 'link' | 'new') => void; onCreate: () => void; onView: (id: string, pick?: string) => void; onLink: (c: Case) => void; onDismiss: (reason: string) => void }) {
  const [dismissing, setDismissing] = useState(false);
  const likely = suggestCases(r);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Case | undefined>(() => (start && allCases().find(c => c.id === start)) || (likely[0] && likely[0].because[0] !== 'Case number given' ? likely[0].c : undefined));
  const found = searchCases(q);
  const searching = q.trim().length > 1;
  // A case found by search stays in the list after viewing it.
  const kept = picked && !likely.some(s => s.c.id === picked.id) ? [{ c: picked, because: [] as string[] }] : [];
  const list = searching ? found.map(c => ({ c, because: [] as string[] })) : [...kept, ...likely];
  if (dismissing) return <DismissPanel onBack={() => setDismissing(false)} onDismiss={onDismiss} />;
  const creating = doing ? doing === 'new' : !likely.length;
  const way = (on: boolean, label: string, to: 'link' | 'new') => (
    <button aria-pressed={on} onClick={() => onDoing(to)}
      className={`flex-1 h-9 px-3 rounded-md text-sm font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7] ${on ? 'bg-white text-[#030213] font-semibold shadow-sm' : 'text-[#5A5568] hover:text-[#030213]'}`}>{label}</button>
  );
  const ways = <div role="group" aria-label="Where the files go" className="flex gap-1 p-1 mb-4 bg-[#F3F3F5] rounded-lg">{way(!creating, 'Link to a case', 'link')}{way(creating, 'Create new case', 'new')}</div>;
  const dismiss = <Button size="sm" variant="ghost" icon={<Trash2 className="w-4 h-4" />} onClick={() => setDismissing(true)}>Dismiss request</Button>;
  if (creating) return <Panel>{ways}<CreatePanel r={r} onCreate={onCreate} dismiss={dismiss} /></Panel>;
  return (
    <Panel>
      {ways}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#717182]" aria-hidden />
        <input value={q} onChange={e => setQ(e.target.value)} aria-label="Find a case" placeholder="Find a case by number, patient or practice"
          className="w-full h-11 pl-9 pr-3 border border-[#E0E0E6] rounded-lg text-sm text-[#030213] placeholder:text-[#8A8A9A] focus:outline-none focus:ring-2 focus:ring-[#4D8EF7]/20 focus:border-[#4D8EF7]" />
      </div>
      <p className="mt-4 mb-2 text-xs font-medium text-[#5A5568]">{searching ? plural(found.length, 'case') : likely.length ? 'Likely cases' : kept.length ? 'Your choice' : 'No likely case. Search for it above.'}</p>
      <div role="radiogroup" aria-label="Case" className="space-y-2">
        {list.map(({ c, because }) => {
          const on = picked?.id === c.id;
          return (
            <div key={c.id} className={`flex rounded-lg border transition-colors ${on ? 'border-[#4D8EF7] bg-[#F5F8FF]' : 'border-[#E0E0E6] bg-white hover:bg-[#F8F9FC]'}`}>
              <button role="radio" aria-checked={on} onClick={() => setPicked(c)} className="flex-1 min-w-0 text-left flex items-start gap-3 pl-3 py-2.5 rounded-l-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]">
              <span className={`mt-0.5 w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${on ? 'border-[#4D8EF7]' : 'border-[#C9C9D4]'}`}>{on && <span className="w-2 h-2 rounded-full bg-[#4D8EF7]" />}</span>
              <span className="min-w-0 flex-1"><CaseLine c={c} because={because} bare /></span>
              </button>
              <div className="flex flex-col items-end justify-between gap-1 pl-3 pr-2 pt-2.5 pb-1.5">
                <StatusBadge status={c.status} compact />
                <button onClick={() => onView(c.id, picked?.id)} aria-label={`View ${c.id}`} className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-xs font-semibold text-[#1565C0] whitespace-nowrap hover:bg-[#E6F0FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]"><Eye className="w-3.5 h-3.5" aria-hidden />View case</button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <Button size="sm" icon={<Link2 className="w-4 h-4" />} disabled={!picked} onClick={() => picked && onLink(picked)}>{picked ? `Link files to ${picked.id}` : 'Pick a case'}</Button>
        {dismiss}
      </div>
      {picked && <p className="mt-2.5 text-xs text-[#717182]">You can’t undo this once the files are linked.</p>}
    </Panel>
  );
}
