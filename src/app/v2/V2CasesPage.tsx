// ─── Portal v2 · Cases / Lab Work ────────────────────────────────────────────
// Flows only. The same cases as the portal's list (mockCases + Quick Create
// cases), shown as horizontal cards instead of table rows, so each one can
// carry its progress timeline, every service with its teeth, the due-date
// countdown and the files on the case. The left column holds the module's
// key quick filters (More filters holds the rest); each count is worked out against the other filters in use.
// A card opens the portal's own Case Details inside the v2 shell.

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowUpDown, Building2, CalendarClock, CalendarX, Check, ChevronRight, FileText, FlaskConical, FolderOpen,
  Layers, Paperclip, Plus, ScanLine, Search, SlidersHorizontal, Stethoscope, X,
} from 'lucide-react';
import { Case, CaseStatus, STATUS_STYLE, SourceIcon, StatusBadge, mockCases, sourceLabel } from '../pages/CasesPage';
import { useCreatedCases } from '../data/createdCases';
import CreatedByIcon from '../components/CreatedByIcon';
import { caseCreatedBy } from '../data/caseProvenance';
import type { V2Portal } from './V2Layout';
import V2Sidebar, { FilterGroup, FilterList, FilterOption, MoreFilters, useV2Sidebar } from './V2Sidebar';

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2';

// The portal list's demo "today" (CasesPage isOverdue), so overdue matches v1.
const TODAY = new Date(2026, 4, 19);
const MONTHS: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const parse = (d: string) => { const [day, mon, y] = d.split('-'); return new Date(Number(y), MONTHS[mon], Number(day)); };
const fmt = (d: string) => parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const daysTo = (d: string) => Math.round((parse(d).getTime() - TODAY.getTime()) / 86_400_000);

const DONE: CaseStatus[] = ['delivered', 'completed'];
const isOverdue = (c: Case) => !!c.requestedDelivery && !DONE.includes(c.status) && daysTo(c.requestedDelivery) < 0;
const dueThisWeek = (c: Case) => !!c.requestedDelivery && !DONE.includes(c.status) && daysTo(c.requestedDelivery) >= 0 && daysTo(c.requestedDelivery) <= 7;
const needsAttention = (c: Case) => c.hasAlert || c.status === 'on-hold' || c.status === 'refinement' || isOverdue(c);

// ── Timeline ────────────────────────────────────────────────────────────────
// The case's journey, one step per stage both sides recognise. On Hold and
// Refinement don't move the case along: they mark the step it stopped on.
const STEPS = ['Created', 'Sent to lab', 'In production', 'Quality check', 'Shipped', 'Delivered'] as const;
const STEP_OF: Record<CaseStatus, number> = {
  draft: 0, new: 0, 'sent-for-review': 0, 'ready-for-dispatch': 0,
  submitted: 1, 'on-hold': 1, 'in-production': 2, refinement: 2, 'quality-check': 3,
  shipped: 4, delivered: 5, completed: 6,
};

const STATUS_ORDER: CaseStatus[] = ['draft', 'new', 'sent-for-review', 'ready-for-dispatch', 'submitted', 'in-production', 'quality-check', 'shipped', 'delivered', 'refinement', 'on-hold', 'completed'];
const STATUS_LABEL: Record<CaseStatus, string> = {
  draft: 'Draft', new: 'New', 'sent-for-review': 'Sent for Review', 'ready-for-dispatch': 'Ready for Dispatch', submitted: 'Submitted',
  'in-production': 'In Production', 'quality-check': 'Quality Check', shipped: 'Shipped', delivered: 'Delivered',
  refinement: 'Refinement', 'on-hold': 'On Hold', completed: 'Completed',
};

type View = 'all' | 'attention' | 'overdue' | 'week' | 'open';
type Sort = 'due' | 'updated' | 'created';
interface Filters { view: View; status: CaseStatus | null; party: string | null; service: string | null; dentist: string | null }
const NO_FILTERS: Filters = { view: 'all', status: null, party: null, service: null, dentist: null };

const VIEW_TEST: Record<View, (c: Case) => boolean> = {
  all: () => true,
  open: c => !DONE.includes(c.status),
  attention: needsAttention,
  overdue: isOverdue,
  week: dueThisWeek,
};

export default function V2CasesPage({ portal, frame, onOpen, onCreate }: {
  portal: V2Portal;
  /** Puts the sidebar and the page into the v2 shell. */
  frame: (sidebar: ReactNode, body: ReactNode) => ReactNode;
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  const created = useCreatedCases();
  const isLab = portal === 'lab';
  // The portal's own rule: a case still waiting to be posted is the clinic's alone.
  const all = useMemo(
    () => [...created, ...mockCases.filter(m => !created.some(c => c.id === m.id))]
      .filter(c => !c.archived && (portal === 'clinic' || c.status !== 'ready-for-dispatch')),
    [created, portal],
  );
  // The other side of the case: the lab for a clinic, the practice for a lab.
  const partyOf = (c: Case) => (isLab ? c.practice : c.lab);

  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('due');
  const [shown, setShown] = useState(12);
  const side = useV2Sidebar();
  const set = (patch: Partial<Filters>) => { setF(prev => ({ ...prev, ...patch })); setShown(12); };

  const term = q.trim().toLowerCase();
  const matches = (c: Case, skip?: keyof Filters) =>
    (skip === 'view' || VIEW_TEST[f.view](c))
    && (skip === 'status' || !f.status || c.status === f.status)
    && (skip === 'party' || !f.party || partyOf(c) === f.party)
    && (skip === 'service' || !f.service || c.services.includes(f.service))
    && (skip === 'dentist' || !f.dentist || c.dentist === f.dentist)
    && (!term || [c.id, c.patientName, c.dentist, c.lab, c.practice, ...c.services].some(s => s.toLowerCase().includes(term)));

  const visible = useMemo(() => {
    const list = all.filter(c => matches(c));
    const key = (c: Case) => sort === 'due'
      ? (c.requestedDelivery && !DONE.includes(c.status) ? parse(c.requestedDelivery).getTime() : Number.MAX_SAFE_INTEGER)
      : -parse(sort === 'updated' ? c.updatedAt : c.createdAt).getTime();
    return [...list].sort((a, b) => key(a) - key(b));
  }, [all, f, term, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  // Counts for one group, against every filter except that group's own.
  const countBy = (skip: keyof Filters, keyOf: (c: Case) => string | string[]) => {
    const m = new Map<string, number>();
    all.filter(c => matches(c, skip)).forEach(c => [keyOf(c)].flat().forEach(k => m.set(k, (m.get(k) ?? 0) + 1)));
    return m;
  };
  const viewBase = all.filter(c => matches(c, 'view'));
  const statusCounts = countBy('status', c => c.status);
  const partyCounts = countBy('party', partyOf);
  const serviceCounts = countBy('service', c => c.services);
  const dentistCounts = countBy('dentist', c => c.dentist);

  const chips: { label: string; clear: () => void }[] = [
    ...(f.view !== 'all' ? [{ label: VIEWS.find(v => v.id === f.view)!.label, clear: () => set({ view: 'all' }) }] : []),
    ...(f.status ? [{ label: STATUS_LABEL[f.status], clear: () => set({ status: null }) }] : []),
    ...(f.party ? [{ label: f.party, clear: () => set({ party: null }) }] : []),
    ...(f.service ? [{ label: f.service, clear: () => set({ service: null }) }] : []),
    ...(f.dentist ? [{ label: f.dentist, clear: () => set({ dentist: null }) }] : []),
  ];

  // The sidebar keeps the filters people reach for every day: the quick views and status,
  // each with its badge's own icon and colour. Lab / practice, service and dentist sit
  // under More filters on the right of the toolbar.
  const keyActive = (f.view !== 'all' ? 1 : 0) + (f.status ? 1 : 0);
  const moreActive = (f.party ? 1 : 0) + (f.service ? 1 : 0) + (f.dentist ? 1 : 0);
  const sidebar = (
    <V2Sidebar state={side} active={keyActive} onReset={() => set({ view: 'all', status: null })}>
      <FilterGroup title="Quick views">
        {VIEWS.map(v => (
          <FilterOption key={v.id} on={f.view === v.id} onClick={() => set({ view: v.id })} count={viewBase.filter(VIEW_TEST[v.id]).length} icon={v.icon} color={v.color} alert={v.id === "attention" || v.id === "overdue" || v.id === "week"}>
            {v.label}
          </FilterOption>
        ))}
      </FilterGroup>
      <FilterGroup title="Status">
        {STATUS_ORDER.filter(s => statusCounts.get(s)).map(s => {
          const Icon = STATUS_STYLE[s].icon;
          return (
            <FilterOption key={s} on={f.status === s} onClick={() => set({ status: f.status === s ? null : s })} count={statusCounts.get(s)!} icon={<Icon />} color={STATUS_STYLE[s].text}>
              {STATUS_LABEL[s]}
            </FilterOption>
          );
        })}
      </FilterGroup>
    </V2Sidebar>
  );

  const body = (
    <div className="p-4 sm:p-6 max-w-[1400px]">
      {/* One row: title + count, filters, search, sort, Add new Case */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h1 className="text-[22px] font-semibold text-[#030213] leading-none mr-1">{isLab ? 'Cases' : 'Lab Work'}</h1>
        <span className="px-2 py-0.5 rounded-full bg-[#F0EFF6] text-xs font-semibold text-[#3A3A4A] tabular-nums mr-2" title={`${visible.length} of ${all.length} cases`}>
          {visible.length === all.length ? all.length : `${visible.length} / ${all.length}`}
        </span>
        <button type="button" onClick={() => side.setDrawer(true)} className={`lg:hidden inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#E0E0E6] bg-white text-sm font-medium text-[#1F1F2E] ${FOCUS}`}>
          <SlidersHorizontal className="w-4 h-4" aria-hidden /> Quick filters{keyActive ? ` · ${keyActive}` : ''}
        </button>
        <label className="relative flex-1 min-w-[220px] max-w-[420px]">
          <Search className="w-4 h-4 text-[#4A4A5A] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
          <input
            value={q}
            onChange={e => { setQ(e.target.value); setShown(12); }}
            placeholder={`Search case, patient, dentist, ${isLab ? 'practice' : 'lab'}…`}
            aria-label="Search cases"
            className={`w-full h-10 pl-9 pr-3 rounded-lg border border-[#E0E0E6] bg-white text-sm placeholder:text-[#8A8A9A] ${FOCUS}`}
          />
        </label>
        <MoreFilters active={moreActive} onClear={() => set({ party: null, service: null, dentist: null })} summary={`${visible.length} of ${all.length} cases`} className="ml-auto">
          <FilterList title={isLab ? 'Practice' : 'Lab'} counts={partyCounts} value={f.party} onPick={v => set({ party: v })} />
          <FilterList title="Service" counts={serviceCounts} value={f.service} onPick={v => set({ service: v })} />
          <FilterList title="Dentist" counts={dentistCounts} value={f.dentist} onPick={v => set({ dentist: v })} />
        </MoreFilters>
        <SortMenu value={sort} onChange={setSort} />
        <button type="button" onClick={onCreate} className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity shadow-sm ${FOCUS}`}><Plus className="w-4 h-4" aria-hidden /> Add new Case</button>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {chips.map(c => (
            <span key={c.label} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-[#EEF4FF] border border-[#C8D8FC] text-xs font-medium text-[#1E4FB8]">
              {c.label}
              <button type="button" onClick={c.clear} aria-label={`Remove ${c.label}`} className={`p-0.5 rounded-full hover:bg-[#DCE8FF] ${FOCUS}`}><X className="w-3 h-3" /></button>
            </span>
          ))}
          <button type="button" onClick={() => set(NO_FILTERS)} className={`text-xs font-medium text-[#4A4A5A] hover:text-[#030213] underline underline-offset-2 rounded ${FOCUS}`}>Clear all</button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="bg-white border border-[#E0E0E6] rounded-2xl flex flex-col items-center justify-center py-16 text-center">
          <Layers className="w-10 h-10 text-[#D4D4DC] mb-3" aria-hidden />
          <p className="font-medium text-[#030213]">No cases match these filters</p>
          <button type="button" onClick={() => { set(NO_FILTERS); setQ(''); }} className={`mt-3 text-sm font-medium text-[#2F62D6] hover:underline rounded ${FOCUS}`}>Clear filters</button>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.slice(0, shown).map(c => <CaseCard key={c.id} c={c} portal={portal} onOpen={() => onOpen(c.id)} />)}
        </ul>
      )}
      {visible.length > shown && (
        <div className="flex justify-center mt-5">
          <button type="button" onClick={() => setShown(s => s + 12)} className={`h-10 px-5 rounded-lg border border-[#E0E0E6] bg-white text-sm font-medium text-[#1F1F2E] hover:bg-[#F8F9FC] ${FOCUS}`}>
            Show more · {visible.length - shown} left
          </button>
        </div>
      )}
    </div>
  );

  return <>{frame(sidebar, body)}</>;
}

// ── Quick views ──────────────────────────────────────────────────────────────
// Colours from the status badges: amber for attention, rose for overdue (On Hold's).

const VIEWS: { id: View; label: string; icon: ReactNode; color: string }[] = [
  { id: 'all', label: 'All cases', icon: <Layers />, color: '#4D8EF7' },
  { id: 'open', label: 'Open', icon: <FolderOpen />, color: '#7C3AED' },
  { id: 'attention', label: 'Needs attention', icon: <AlertTriangle />, color: '#B45309' },
  { id: 'overdue', label: 'Overdue', icon: <CalendarX />, color: '#BE123C' },
  { id: 'week', label: 'Due in 7 days', icon: <CalendarClock />, color: '#E65100' },
];

// ── Sort: an icon button (7-Dec, user) with the choices in a small menu ──
const SORTS: { id: Sort; label: string }[] = [
  { id: 'due', label: 'Due date · soonest' },
  { id: 'updated', label: 'Recently updated' },
  { id: 'created', label: 'Newest first' },
];

function SortMenu({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  const current = SORTS.find(s => s.id === value)!;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open}
        aria-label={`Sort: ${current.label}`} title={`Sort: ${current.label}`}
        className={`w-10 h-10 rounded-lg border flex items-center justify-center ${FOCUS} ${open ? 'border-[#C8D8FC] bg-[#EEF4FF] text-[#1E4FB8]' : 'border-[#E0E0E6] bg-white text-[#4A4A5A] hover:bg-[#F8F9FC]'}`}>
        <ArrowUpDown className="w-4 h-4" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-[#E0E0E6] rounded-xl shadow-lg p-1.5 z-30">
          <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A]">Sort by</p>
          {SORTS.map(s => (
            <button key={s.id} type="button" role="menuitemradio" aria-checked={s.id === value} onClick={() => { onChange(s.id); setOpen(false); }}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-left ${FOCUS} ${s.id === value ? 'bg-[#EEF4FF] text-[#1E4FB8] font-semibold' : 'text-[#1F1F2E] hover:bg-[#F6F7FA]'}`}>
              <span className="flex-1">{s.label}</span>
              {s.id === value && <Check className="w-4 h-4" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Services on a card: one row, the first two, then "+N" (hover or focus lists the rest) ──
type ServiceItem = Case["serviceItems"][number];
const serviceDetail = (s: ServiceItem) =>
  [s.fdi?.length ? `Teeth ${s.fdi.join(", ")}` : null, s.material, s.shade].filter(Boolean).join(" · ") || STATUS_LABEL[s.status];

function ServiceChips({ items, max = 2 }: { items: ServiceItem[]; max?: number }) {
  const shown = items.slice(0, max);
  const rest = items.slice(max);
  return (
    <div className="min-w-0 flex items-center gap-1.5 md:justify-end">
      {shown.map(s => (
        <span key={s.id} title={`${s.name} · ${serviceDetail(s)}`} className="min-w-0 inline-flex items-baseline gap-1.5 h-7 px-2 rounded-md bg-[#F6F7FA] border border-[#EDEDF2] leading-[26px]">
          <span className="text-xs font-semibold text-[#1F1F2E] whitespace-nowrap">{s.name}</span>
          <span className="text-[11px] text-[#5A5568] truncate">{serviceDetail(s)}</span>
        </span>
      ))}
      {rest.length > 0 && (
        <span className="relative group/more flex-shrink-0">
          <button type="button" onClick={e => e.stopPropagation()} aria-label={`${rest.length} more service${rest.length > 1 ? "s" : ""}: ${rest.map(r => r.name).join(", ")}`}
            className={`h-7 px-2 rounded-md bg-[#EEF4FF] border border-[#C8D8FC] text-xs font-semibold text-[#1E4FB8] ${FOCUS}`}>
            +{rest.length}
          </button>
          <span role="tooltip" className="invisible opacity-0 group-hover/more:visible group-hover/more:opacity-100 group-focus-within/more:visible group-focus-within/more:opacity-100 transition-opacity absolute right-0 top-full mt-1.5 z-20 w-64 p-2 rounded-xl bg-white border border-[#E0E0E6] shadow-lg space-y-1">
            {rest.map(s => (
              <span key={s.id} className="block px-2 py-1.5 rounded-lg bg-[#F6F7FA]">
                <span className="block text-xs font-semibold text-[#1F1F2E]">{s.name}</span>
                <span className="block text-[11px] text-[#4A4A5A]">{serviceDetail(s)}</span>
              </span>
            ))}
          </span>
        </span>
      )}
    </div>
  );
}

// ── Case card ────────────────────────────────────────────────────────────────

function CaseCard({ c, portal, onOpen }: { c: Case; portal: V2Portal; onOpen: () => void }) {
  const step = STEP_OF[c.status];
  const stopped = c.status === 'on-hold' ? 'On hold' : c.status === 'refinement' ? 'Refinement' : null;
  const overdue = isOverdue(c);
  // Some seed cases were "updated" before they were created: show no update date for those.
  const updated = parse(c.updatedAt) >= parse(c.createdAt) ? c.updatedAt : null;
  const files = c.serviceItems.reduce((n, s) => n + (s.scanFileCount ?? 0), 0);
  const attachments = c.serviceItems.reduce((n, s) => n + (s.attachmentCount ?? 0), 0);
  const party = portal === 'lab' ? { icon: <Building2 className="w-3.5 h-3.5" aria-hidden />, name: c.practice } : { icon: <FlaskConical className="w-3.5 h-3.5" aria-hidden />, name: c.lab };

  return (
    <li>
      {/* 7-Dec: compact card, three short lines, so 3–4 cases show at a glance. */}
      <article
        onClick={onOpen}
        className={`group bg-white border rounded-xl cursor-pointer transition-shadow hover:shadow-[0_4px_14px_rgba(3,2,19,0.07)] px-4 py-3 space-y-2.5 ${needsAttention(c) ? "border-[#F5D9A8]" : "border-[#E0E0E6]"}`}
      >
        {/* Line 1: case · status · due */}
        <div className="flex items-center gap-2 min-w-0">
          <SourceIcon source={c.source} scanner={c.scanner} size={22} />
          <button type="button" onClick={e => { e.stopPropagation(); onOpen(); }} className={`text-[13px] font-semibold text-[#030213] hover:underline rounded ${FOCUS}`}>{c.id}</button>
          <StatusBadge status={c.status} />
          {c.hasAlert && (
            <span title="Needs attention" className="inline-flex items-center gap-1 px-1.5 py-px rounded-full bg-[#FFF8E1] border border-[#FDE68A] text-[11px] font-semibold text-[#8A4B08]">
              <AlertTriangle className="w-3 h-3" aria-hidden /><span className="hidden sm:inline">Needs attention</span>
            </span>
          )}
          <span className="ml-auto flex items-center gap-2 flex-shrink-0">
            <DueBlock c={c} overdue={overdue} />
            <CreatedByIcon createdBy={caseCreatedBy(c, portal)} size={18} />
          </span>
        </div>

        {/* Line 2: who · what */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-x-5 gap-y-1.5 items-center">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#030213] truncate">{c.patientName}</p>
            <p className="flex items-center gap-1 text-xs text-[#5A5568] truncate">
              <Stethoscope className="w-3 h-3 flex-shrink-0" aria-hidden /><span className="truncate">{c.dentist}</span>
              <span className="text-[#C9C5D9] px-0.5">·</span>
              <span className="flex-shrink-0 [&>svg]:w-3 [&>svg]:h-3">{party.icon}</span><span className="truncate">{party.name}</span>
            </p>
          </div>
          {/* One row whatever the number of services: the first two, then "+N" with the rest on hover. */}
          <ServiceChips items={c.serviceItems} />
        </div>

        {/* Line 3: timeline · files · open */}
        <div className="flex items-center gap-4 pt-2 border-t border-[#F0EFF6]">
          <ol className="flex-1 flex items-start min-w-0 overflow-hidden" aria-label="Progress">
            {STEPS.map((label, i) => {
              // Completed sits past the last step, so every step reads as done.
              const done = i < step;
              const current = i === step;
              const hold = current && stopped;
              const date = i === 0 ? c.createdAt : current ? updated : null;
              return (
                <li key={label} title={date ? `${label} · ${fmt(date)}` : label} className="flex-1 flex flex-col items-center relative min-w-0">
                  {i > 0 && <span aria-hidden className={`absolute top-[6px] right-1/2 w-full h-[2px] ${i <= step ? "bg-[#4D8EF7]" : "bg-[#E6E6EC]"}`} />}
                  <span className={`relative z-[1] w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 ${
                    done ? "bg-[#4D8EF7] border-[#4D8EF7] text-white"
                    : hold ? "bg-white border-[#BE123C]"
                    : current ? "bg-white border-[#4D8EF7]"
                    : "bg-white border-[#D4D4DC]"}`}>
                    {done && <Check className="w-2 h-2" strokeWidth={4} aria-hidden />}
                    {current && <span className={`w-1.5 h-1.5 rounded-full ${hold ? "bg-[#BE123C]" : "bg-[#4D8EF7]"}`} />}
                  </span>
                  <span className={`mt-1 text-[10.5px] text-center leading-tight truncate max-w-full px-0.5 ${current ? (hold ? "font-semibold text-[#BE123C]" : "font-semibold text-[#030213]") : done ? "text-[#3A3A4A]" : "text-[#8A8A9A]"}`}>
                    {hold ? stopped : label}
                  </span>
                </li>
              );
            })}
          </ol>
          <span className="hidden sm:inline-flex items-center gap-3 text-[11px] text-[#5A5568] flex-shrink-0">
            <span className="inline-flex items-center gap-1" title={`${files} scan file${files === 1 ? "" : "s"}`}><ScanLine className="w-3.5 h-3.5" aria-hidden />{files}</span>
            <span className="inline-flex items-center gap-1" title={`${attachments} attachment${attachments === 1 ? "" : "s"}`}><Paperclip className="w-3.5 h-3.5" aria-hidden />{attachments}</span>
            <span>Created {fmt(c.createdAt)}</span>
          </span>
          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#2F62D6] group-hover:underline flex-shrink-0">View <ChevronRight className="w-3.5 h-3.5" aria-hidden /></span>
        </div>
      </article>
    </li>
  );
}

function DueBlock({ c, overdue }: { c: Case; overdue: boolean }) {
  if (DONE.includes(c.status)) return <span className="text-xs font-semibold text-[#15803D]">{STATUS_LABEL[c.status]}</span>;
  if (!c.requestedDelivery) return <span className="text-xs text-[#6A6A7A]">No due date</span>;
  const d = daysTo(c.requestedDelivery);
  const tone = overdue ? { bg: "#FFF1F2", border: "#FECACA", text: "#BE123C" } : d <= 7 ? { bg: "#FFF8E1", border: "#FDE68A", text: "#8A4B08" } : { bg: "#F6F7FA", border: "#EDEDF2", text: "#3A3A4A" };
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-xs text-[#5A5568]">Due <b className="font-semibold text-[#030213]">{parse(c.requestedDelivery).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</b></span>
      <span className="px-1.5 py-px rounded-full border text-[11px] font-semibold whitespace-nowrap" style={{ background: tone.bg, borderColor: tone.border, color: tone.text }}>
        {overdue ? `${-d}d overdue` : d === 0 ? "Due today" : `${d}d left`}
      </span>
    </span>
  );
}
