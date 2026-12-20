import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CalendarX2, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Layers, PauseCircle, RotateCcw, Search, Truck, X,
} from 'lucide-react';
import Layout from '../components/Layout';
import DropdownFilter from '../components/DropdownFilter';
import { useAuth, DEMO_ACCOUNT_EMAIL } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LineDrawer from './LineDrawer';
import {
  KINDS, STATUS, TEAM, addDays, addWorkdays, caseLines, fmtDay, fmtShort, initials, isHold, isOpen, isWeekend, kindOf,
  mondayOf, parse, personOf, resetCalendar, setCapacity, setDue, todayIso, useCalendar, workdaysBetween, type Line,
} from './data';

// ─── Delivery calendar · Flows redesign (21-Dec-2026) ────────────────────────
// The Growth calendar, rethought. One card per service on the day it is due
// back at the practice.
//  • The header is one line of title + period, with the week's signals as
//    chips under it (At risk highlights those cards on the board).
//  • "To schedule" is a strip above the week: late services and services with
//    no date, side by side, so the five days keep the full width.
//  • Each day shows its load against the lab's daily capacity.
//  • Cards: a dot for the kind of work, the left edge only for state (amber =
//    at risk, red = late), stage + progress, owner. Risk-first order.
//  • A card opens a side drawer instead of growing inside its column.
// Flows only: the Growth calendar is untouched.

export default function DeliveryCalendarFlowPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  // Walkthroughs never stop at the login page.
  useEffect(() => { if (!user) login(DEMO_ACCOUNT_EMAIL, 'demo'); }, [user, login]);
  if (!user) return null;
  return (
    <Layout portal="lab" activePage="cases" onNavigate={page => navigate(page === 'overview' ? '/lab' : `/lab/${page}`)}>
      <DeliveryCalendar />
    </Layout>
  );
}

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const shortPractice = (p: string) => p.replace(/^Smile Genius\s+/, '');
/** Weekend dates sit on the Friday before. */
const weekdayOf = (d: string) => { const k = parse(d).getDay(); return k === 6 ? addDays(d, -1) : k === 0 ? addDays(d, -2) : d; };

type Focus = 'all' | 'risk' | 'late' | 'none';

export interface Drag {
  id: string | null; over: string | null;
  start: (id: string) => void; enter: (key: string) => void; end: () => void;
  drop: (key: string) => void; can: (key: string) => boolean;
}

function DeliveryCalendar() {
  const s = useCalendar();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const t = todayIso();
  const view: 'week' | 'month' = params.get('view') === 'month' ? 'month' : 'week';
  const anchor = params.get('day') ?? t;
  const go = (day: string, v = view) => setParams({ day, ...(v === 'month' ? { view: 'month' } : {}) }, { replace: true });

  const [q, setQ] = useState('');
  const [owner, setOwnerFilter] = useState('all');
  const [kind, setKind] = useState('all');
  const [practice, setPractice] = useState('all');
  // The header chips filter the board to one kind of attention.
  const [focus, setFocus] = useState<Focus>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [hoverCase, setHoverCase] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const all = useMemo(() => Object.values(s.lines), [s]);
  const practices = useMemo(() => [...new Set(all.map(l => l.practice))].sort(), [all]);
  const needle = q.trim().toLowerCase();
  const shown = all.filter(l =>
    (owner === 'all' || (owner === 'none' ? !l.owner : l.owner === owner))
    && (kind === 'all' || kindOf(l.service).key === kind)
    && (practice === 'all' || l.practice === practice)
    && (!needle || [l.patient, l.caseId, l.practice, l.service, l.dentist].some(x => x.toLowerCase().includes(needle))));
  const filtered = owner !== 'all' || kind !== 'all' || practice !== 'all' || !!needle;

  const risky = (l: Line) => isOpen(l) && !isHold(l) && !!l.due && l.due >= t && workdaysBetween(t, weekdayOf(l.due)) <= 1 && l.stage < kindOf(l.service).stages.length - 2;
  const progress = (l: Line) => l.stage / (kindOf(l.service).stages.length - 1);
  const riskFirst = (a: Line, b: Line) => Number(isHold(b)) - Number(isHold(a)) || progress(a) - progress(b) || a.patient.localeCompare(b.patient);

  const isLate = (l: Line) => isOpen(l) && !!l.due && l.due < t;
  const late = shown.filter(isLate).sort((a, b) => a.due!.localeCompare(b.due!));
  const noDate = shown.filter(l => isOpen(l) && !l.due).sort(riskFirst);
  const inFocus = (l: Line) => focus === 'all' || (focus === 'risk' ? risky(l) : focus === 'late' ? isLate(l) : false);
  // Late work has nowhere else to go: it sits at the top of today, oldest first.
  const dueOn = (d: string) => [
    ...(d === weekdayOf(t) ? late : []),
    ...shown.filter(l => isOpen(l) && l.due && l.due >= t && weekdayOf(l.due) === d).sort(riskFirst),
  ].filter(inFocus);
  const shippedOn = (d: string) => (focus === 'all' ? shown.filter(l => !isOpen(l) && l.shippedOn && weekdayOf(l.shippedOn) === d) : []);
  // Shipped / delivered this week, newest first: its own column on the week board.
  const shippedWeek = (from: string, to: string) => shown.filter(l => !isOpen(l) && l.shippedOn && l.shippedOn >= from && l.shippedOn <= to)
    .sort((a, b) => b.shippedOn!.localeCompare(a.shippedOn!) || a.patient.localeCompare(b.patient));
  const loadOn = (d: string) => all.filter(l => isOpen(l) && l.due && (l.due >= t ? weekdayOf(l.due) === d : d === weekdayOf(t))).length;
  const atRisk = shown.filter(risky);

  const wk = mondayOf(isWeekend(anchor) ? addWorkdays(anchor, 1) : anchor);
  const days = DOW.map((_, i) => addDays(wk, i));
  const periodCount = view === 'week' ? shown.filter(l => isOpen(l) && l.due && l.due >= t && l.due >= days[0] && l.due <= addDays(days[4], 2)).length
    : shown.filter(l => isOpen(l) && l.due && l.due >= t && l.due.slice(0, 7) === anchor.slice(0, 7)).length;
  const label = view === 'week'
    ? `${fmtShort(days[0])} – ${parse(days[4]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
    : parse(anchor).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const step = (dir: 1 | -1) => {
    if (view === 'week') return go(addDays(wk, 7 * dir));
    const d = parse(anchor); d.setDate(1); d.setMonth(d.getMonth() + dir);
    go(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
  };
  // Picking a chip jumps to this week, where late and at-risk work lives.
  const pick = (f: Focus) => {
    const next = focus === f ? 'all' : f;
    setFocus(next);
    if (next !== 'all') setParams(next === 'none' || view === 'week' ? { day: t } : { day: t, view: 'month' }, { replace: true });
  };

  const drag: Drag = {
    id: dragId, over,
    can: key => key === 'none' || (key >= t && !isWeekend(key)),
    start: id => { setDragId(id); setHoverCase(null); },
    enter: key => setOver(key),
    end: () => { setDragId(null); setOver(null); },
    drop: key => {
      const l = dragId ? s.lines[dragId] : null;
      setDragId(null); setOver(null);
      if (!l || !drag.can(key)) return;
      const to = key === 'none' ? null : key;
      if (to === l.due) return;
      setDue(l.id, to);
      toast.success(`${l.service} for ${l.patient}: ${to ? `due back ${fmtDay(to)}` : 'date cleared'}. Saved on the case`);
    },
  };

  const card = (l: Line, note?: string) => {
    const sib = caseLines(s, l.caseId);
    return (
      <LineCard key={l.id} l={l} t={t} drag={drag} multi={sib.length > 1 ? sib : null} risky={risky(l)} note={note ?? (isLate(l) ? lateBy(l.due!, t) : undefined)}
        lit={hoverCase === l.caseId} onHover={on => setHoverCase(on ? l.caseId : null)} onOpen={() => setOpenId(l.id)} />
    );
  };

  const open = openId ? s.lines[openId] : null;
  const clear = () => { setQ(''); setOwnerFilter('all'); setKind('all'); setPractice('all'); };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Header: title + period on one line, the period's signals as chips under it */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#030213]">Delivery calendar</h1>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-[#E0E0E6] bg-white h-9">
              <button onClick={() => step(-1)} aria-label="Previous" className="w-9 h-full flex items-center justify-center text-[#5A5568] hover:bg-[#F8F9FC] rounded-l-lg"><ChevronLeft className="w-4 h-4" /></button>
              <span className="px-2 text-sm font-semibold text-[#030213] tabular-nums whitespace-nowrap min-w-[150px] text-center">{label}</span>
              <button onClick={() => step(1)} aria-label="Next" className="w-9 h-full flex items-center justify-center text-[#5A5568] hover:bg-[#F8F9FC] rounded-r-lg"><ChevronRight className="w-4 h-4" /></button>
            </div>
            <button onClick={() => go(t)} className="h-9 px-3 rounded-lg border border-[#E0E0E6] bg-white text-xs font-semibold text-[#030213] hover:bg-[#F8F9FC]">Today</button>
            <Segmented value={view} onChange={v => go(anchor, v)} options={[['week', 'Week'], ['month', 'Month']]} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="blue" value={periodCount} label={view === 'week' ? 'due this week' : 'due this month'} active={focus === 'all'}
            hint="Show everything" onClick={() => setFocus('all')} plain />
          <Chip tone="amber" icon={<AlertTriangle className="w-3.5 h-3.5" />} value={atRisk.length} label="at risk" active={focus === 'risk'}
            hint="Due within a working day and still early in production" onClick={atRisk.length || focus === 'risk' ? () => pick('risk') : undefined} />
          <Chip tone="red" icon={<Clock className="w-3.5 h-3.5" />} value={late.length} label="late" active={focus === 'late'}
            hint="Past their date and not shipped. They sit at the top of today" onClick={late.length || focus === 'late' ? () => pick('late') : undefined} />
          <Chip tone="gray" icon={<CalendarX2 className="w-3.5 h-3.5" />} value={noDate.length} label="no date" active={focus === 'none'}
            hint="Waiting for a delivery date. Drag one onto a day" onClick={noDate.length || focus === 'none' ? () => pick('none') : undefined} />
        </div>
      </div>

      {/* Search + filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[#A0A0B0] absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search patient or case"
            className="pl-9 pr-8 w-[260px] h-[42px] rounded-xl border border-[#E0E0E6] bg-white text-sm placeholder:text-[#A0A0B0] focus:outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/15" />
          {q && <button onClick={() => setQ('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A0A0B0] hover:text-[#030213]"><X className="w-3.5 h-3.5" /></button>}
        </div>
        <DropdownFilter label="Technician" value={owner} onChange={setOwnerFilter}
          options={[{ value: 'all', label: 'Everyone' }, { value: 'none', label: 'Unassigned' }, ...TEAM.map(p => ({ value: p.name, label: p.name }))]} />
        <DropdownFilter label="Work" value={kind} onChange={setKind}
          options={[{ value: 'all', label: 'All work' }, ...KINDS.map(k => ({ value: k.key, label: k.label }))]} />
        <DropdownFilter label="Practice" value={practice} onChange={setPractice}
          options={[{ value: 'all', label: 'All practices' }, ...practices.map(p => ({ value: p, label: shortPractice(p) }))]} />
        {filtered && <button onClick={clear} className="text-xs font-semibold text-[#4D8EF7] hover:underline px-1">Clear filters</button>}
      </div>

      {view === 'week' || focus === 'none' ? (
        <div className="grid gap-2.5 overflow-x-auto pb-1" style={{ gridTemplateColumns: `repeat(${focus === 'all' ? 6 : focus === 'none' ? 6 : 5}, minmax(150px, 1fr))` }}>
          {focus === 'none' && <NoDateColumn drag={drag}>{noDate.map(l => card(l))}</NoDateColumn>}
          {days.map(d => (
            <DayColumn key={d} day={d} t={t} drag={drag} capacity={s.capacity} load={loadOn(d)} shipped={[]}
              empty={focus === 'all' ? 'Nothing due' : focus === 'none' ? 'Drop here to set this date' : 'None here'}>
              {dueOn(d).map(l => card(l))}
            </DayColumn>
          ))}
          {focus === 'all' && (
            <ShippedColumn lines={shippedWeek(days[0], addDays(days[4], 2))} onOpen={setOpenId} />
          )}
        </div>
      ) : (
        <MonthGrid anchor={anchor} t={t} drag={drag} capacity={s.capacity} dueOn={dueOn} loadOn={loadOn} shippedOn={shippedOn}
          inFocus={inFocus} risky={risky} onDay={d => go(d, 'week')} onOpen={setOpenId} />
      )}

      {/* Key + demo controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] text-[#717182]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5"><Layers className="w-3 h-3 text-[#6B5BEF]" />Case with several services</span>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5">Daily capacity
            <input type="number" min={1} max={30} value={s.capacity} onChange={e => setCapacity(Number(e.target.value) || 1)}
              className="w-12 px-1.5 py-0.5 rounded-md border border-[#E0E0E6] text-[11px] text-[#030213] tabular-nums" />
            services
          </label>
          <button onClick={() => { resetCalendar(); toast.info('Demo dates reset'); }} className="inline-flex items-center gap-1 font-semibold text-[#5A5568] hover:text-[#030213]"><RotateCcw className="w-3 h-3" />Reset demo</button>
        </div>
      </div>

      {open && <LineDrawer s={s} l={open} t={t} onClose={() => setOpenId(null)} onOpen={setOpenId} />}
    </div>
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────────
function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex p-0.5 rounded-lg bg-[#F3F3F7] h-9">
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} aria-pressed={value === v}
          className={`px-3 rounded-md text-xs font-semibold transition-colors ${value === v ? 'bg-white text-[#030213] shadow-sm' : 'text-[#717182] hover:text-[#030213]'}`}>{l}</button>
      ))}
    </div>
  );
}

const TONE = {
  blue: { fg: '#1565C0', bg: '#EEF4FF', ring: '#C7DAFF' },
  amber: { fg: '#B45309', bg: '#FFF8E1', ring: '#F5D58A' },
  red: { fg: '#C62828', bg: '#FEF2F2', ring: '#F5C2C2' },
  gray: { fg: '#5A5568', bg: '#F3F3F7', ring: '#D6D6E0' },
} as const;
function Chip({ tone, icon, value, label, hint, active, plain, onClick }: {
  tone: keyof typeof TONE; icon?: ReactNode; value: number; label: string; hint?: string; active?: boolean; plain?: boolean; onClick?: () => void;
}) {
  const c = TONE[tone];
  const quiet = value === 0;
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag onClick={onClick} title={hint} aria-pressed={onClick && active !== undefined ? active : undefined}
      className={`inline-flex items-center gap-1.5 h-8 pl-2.5 pr-3 rounded-full text-xs border transition-colors ${onClick ? 'hover:brightness-[0.98]' : ''}`}
      style={{
        background: active ? c.fg : quiet || plain ? '#FFFFFF' : c.bg,
        borderColor: active ? c.fg : quiet || plain ? '#ECECF2' : c.ring,
        color: active ? '#FFFFFF' : quiet ? '#A0A0B0' : c.fg,
      }}>
      {icon}
      <span className="font-semibold tabular-nums">{value}</span>
      <span className={active || quiet ? '' : 'text-[#030213]'}>{label}</span>
      {active && !plain && <X className="w-3 h-3 -mr-1" />}
    </Tag>
  );
}

export function Avatar({ name, size = 20 }: { name: string | null; size?: number }) {
  const p = personOf(name);
  if (!name) return <span title="Team queue (unassigned)" className="rounded-full border border-dashed border-[#C0C0CC] flex-shrink-0" style={{ width: size, height: size }} />;
  return (
    <span title={name} className="rounded-full text-white font-semibold flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.42, background: p?.color ?? '#717182' }}>{initials(name)}</span>
  );
}

export function StageBar({ l }: { l: Line }) {
  const k = kindOf(l.service);
  const done = !isOpen(l);
  return (
    <span className="flex gap-0.5 w-full" aria-label={`Stage ${l.stage + 1} of ${k.stages.length}`}>
      {k.stages.map((_, i) => (
        <span key={i} className="h-[3px] flex-1 rounded-full"
          style={{ background: done || i < l.stage ? '#4D8EF7' : i === l.stage ? '#4D8EF766' : '#ECECF2' }} />
      ))}
    </span>
  );
}

function LineCard({ l, t, drag, multi, risky, note, lit, onHover, onOpen }: {
  l: Line; t: string; drag: Drag; multi: Line[] | null; risky: boolean; note?: string; lit: boolean;
  onHover: (on: boolean) => void; onOpen: () => void;
}) {
  const k = kindOf(l.service);
  const hold = isHold(l);
  const late = !!l.due && l.due < t;
  const idx = multi ? multi.findIndex(x => x.id === l.id) + 1 : 0;
  // The left edge carries state only.
  const edge = late ? '#DC2626' : risky ? '#F59E0B' : null;
  return (
    <div
      role="button" tabIndex={0} draggable
      onDragStart={e => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; drag.start(l.id); }}
      onDragEnd={drag.end}
      onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      onMouseEnter={multi ? () => onHover(true) : undefined} onMouseLeave={multi ? () => onHover(false) : undefined}
      className={`group relative rounded-xl border px-2.5 py-2 text-xs cursor-grab active:cursor-grabbing transition-all
        hover:shadow-[0_4px_12px_rgba(3,2,19,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]
        ${hold ? 'bg-[#FFFCF3]' : 'bg-white'}
        ${lit ? 'border-[#B9AEFF] ring-2 ring-[#B9AEFF]/40' : 'border-[#ECECF2] hover:border-[#D6D6E0]'}
        ${drag.id === l.id ? 'opacity-40' : ''}`}
    >
      {edge && <span className="absolute -left-px top-2.5 bottom-2.5 w-[3px] rounded-r-full" style={{ background: edge }} />}
      <div className="flex items-start gap-2">
        <p className="flex-1 min-w-0 text-xs leading-[18px] font-semibold text-[#030213] line-clamp-2" title={`${l.service} · ${l.patient}`}>
          {l.service} <span className="text-[#A0A0B0]">·</span> {l.patient}
        </p>
        <Avatar name={l.owner} size={20} />
      </div>
      <p className="text-[11px] text-[#717182] truncate mt-0.5">{shortPractice(l.practice)}</p>
      <div className="flex items-center gap-1.5 mt-2 min-w-0 h-4">
        {hold ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold min-w-0" style={{ color: STATUS[l.status].fg }} title={l.holdReason}>
            <PauseCircle className="w-3 h-3 flex-shrink-0" /><span className="truncate">{l.status === 'on-hold-practice' ? 'Waiting on practice' : 'On hold in lab'}</span>
          </span>
        ) : l.status === 'received' ? (
          <span className="text-[11px] text-[#717182] truncate">Not started</span>
        ) : (
          <span className={`text-[11px] truncate ${risky ? 'text-[#B45309] font-semibold' : 'text-[#5A5568]'}`}>
            {risky && <AlertTriangle className="w-3 h-3 inline -mt-0.5 mr-1" />}{k.stages[l.stage]}
          </span>
        )}
        {multi && (
          <span title={`${idx} of ${multi.length} services on ${l.caseId}`}
            className="ml-auto inline-flex items-center gap-0.5 rounded-md px-1 py-px text-[10px] font-semibold text-[#6B5BEF] bg-[#F3F0FF] flex-shrink-0 tabular-nums">
            <Layers className="w-2.5 h-2.5" />{idx}/{multi.length}
          </span>
        )}
      </div>
      {!hold && l.status !== 'received' && <div className="mt-2"><StageBar l={l} /></div>}
      {note && <p className="mt-2 text-[11px] font-semibold text-[#C62828]">{note}</p>}
    </div>
  );
}

function DayColumn({ day, t, drag, capacity, load, shipped, empty, children }: {
  day: string; t: string; drag: Drag; capacity: number; load: number; shipped: Line[]; empty: string; children: ReactNode[];
}) {
  const past = day < t;
  const isToday = day === t;
  const [showShipped, setShowShipped] = useState(past);
  const dragging = !!drag.id;
  const ok = dragging && drag.can(day);
  const hot = ok && drag.over === day;
  const pct = load / capacity;
  const bar = pct > 1 ? '#DC2626' : pct >= 0.84 ? '#D97706' : '#4D8EF7';
  const d = parse(day);
  return (
    <section
      aria-label={fmtDay(day)}
      onDragOver={e => { if (ok) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (drag.over !== day) drag.enter(day); } }}
      onDrop={e => { e.preventDefault(); drag.drop(day); }}
      className={`rounded-2xl p-2 min-h-[440px] flex flex-col transition-colors border
        ${hot ? 'bg-[#EEF4FF] border-[#4D8EF7]' : ok ? 'bg-[#F8F9FC] border-dashed border-[#B8CFF8]' : isToday ? 'bg-[#F5F8FF] border-[#DCE7FD]' : past ? 'bg-[#FAFAFB] border-transparent' : 'bg-[#F6F7FA] border-transparent'}
        ${dragging && !ok ? 'opacity-50' : ''}`}
    >
      <header className="px-1.5 pt-1 pb-2.5">
        <div className="flex items-center gap-2 h-7">
          <span className={`text-[11px] font-semibold uppercase tracking-wide ${isToday ? 'text-[#1565C0]' : 'text-[#717182]'}`}>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
          <span title={isToday ? 'Today' : undefined}
            className={`font-semibold tabular-nums ${isToday ? 'text-white bg-[#4D8EF7] rounded-full w-7 h-7 flex items-center justify-center text-sm' : past ? 'text-[#A0A0B0] text-lg' : 'text-[#030213] text-lg'}`}>{d.getDate()}</span>
          {!past && (
            <span className={`ml-auto text-[11px] tabular-nums font-semibold ${pct > 1 ? 'text-[#DC2626]' : pct >= 0.84 ? 'text-[#B45309]' : 'text-[#717182]'}`}
              title={`${load} of ${capacity} services the lab can deliver in a day`}>{load}/{capacity}</span>
          )}
        </div>
        {!past && <div className="h-1 mt-2 rounded-full bg-[#E8E8EE] overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct * 100)}%`, background: bar }} /></div>}
      </header>
      <div className="space-y-2 flex-1">
        {children}
        {hot && <p className="rounded-xl border-2 border-dashed border-[#4D8EF7] py-3 text-center text-[11px] font-semibold text-[#1565C0]">Due back {fmtDay(day)}{load >= capacity ? ' · over capacity' : ''}</p>}
        {!past && children.length === 0 && !hot && <p className="text-[11px] text-[#A0A0B0] text-center pt-8 px-2">{empty}</p>}
        {past && shipped.length === 0 && <p className="text-[11px] text-[#A0A0B0] text-center pt-8 px-2">Past day · shipped work is in Shipped / Delivered</p>}
      </div>
      {shipped.length > 0 && (
        <div className="mt-2 pt-2 border-t border-[#ECECF2]">
          <button onClick={() => setShowShipped(x => !x)} className="w-full flex items-center gap-1.5 px-1 text-[11px] font-semibold text-[#15803D]">
            <Truck className="w-3.5 h-3.5" />{shipped.length} shipped<ChevronDown className={`w-3.5 h-3.5 ml-auto text-[#A0A0B0] transition-transform ${showShipped ? 'rotate-180' : ''}`} />
          </button>
          {showShipped && (
            <ul className="mt-1.5 space-y-1">
              {shipped.map(l => (
                <li key={l.id} className="flex items-center gap-1.5 px-1 text-[11px] text-[#717182] min-w-0">
                  <Check className="w-3 h-3 text-[#16A34A] flex-shrink-0" /><span className="truncate"><span className="text-[#5A5568]">{l.service}</span> · {l.patient}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function ShippedColumn({ lines, onOpen }: { lines: Line[]; onOpen: (id: string) => void }) {
  return (
    <section aria-label="Shipped and delivered" className="rounded-2xl p-2 min-h-[440px] flex flex-col border border-[#E3F1E7] bg-[#F6FBF7]">
      <header className="px-1.5 pt-1 pb-2.5">
        <div className="flex items-center gap-2 h-7">
          <Truck className="w-4 h-4 text-[#15803D]" />
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#15803D]">Shipped / Delivered</span>
          <span className="ml-auto text-[11px] font-semibold tabular-nums text-[#717182]">{lines.length}</span>
        </div>
        <p className="text-[10px] text-[#717182] mt-1.5">This week · newest first</p>
      </header>
      <div className="space-y-2 flex-1">
        {lines.map(l => (
          <button key={l.id} onClick={() => onOpen(l.id)}
            className="w-full text-left rounded-xl border border-[#E3F1E7] bg-white px-2.5 py-2 text-xs hover:border-[#BFE3CB] hover:shadow-[0_4px_12px_rgba(3,2,19,0.05)]">
            <p className="font-semibold text-[#030213] leading-[18px] line-clamp-2">{l.service} <span className="text-[#A0A0B0]">·</span> {l.patient}</p>
            <p className="text-[11px] text-[#717182] truncate mt-0.5">{shortPractice(l.practice)}</p>
            <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
              <Check className="w-3 h-3" />{STATUS[l.status].label} {fmtDay(l.shippedOn!)}
            </p>
          </button>
        ))}
        {lines.length === 0 && <p className="text-[11px] text-[#A0A0B0] text-center pt-8 px-2">Nothing shipped yet this week</p>}
      </div>
    </section>
  );
}

function NoDateColumn({ drag, children }: { drag: Drag; children: ReactNode[] }) {
  const ok = !!drag.id && drag.can('none');
  const hot = ok && drag.over === 'none';
  return (
    <section aria-label="No date set"
      onDragOver={e => { if (ok) { e.preventDefault(); if (drag.over !== 'none') drag.enter('none'); } }}
      onDrop={e => { e.preventDefault(); drag.drop('none'); }}
      className={`rounded-2xl p-2 min-h-[440px] flex flex-col border transition-colors ${hot ? 'bg-[#EEF4FF] border-[#4D8EF7]' : ok ? 'bg-white border-dashed border-[#B8CFF8]' : 'bg-white border-[#ECECF2]'}`}>
      <header className="px-1.5 pt-1 pb-2.5">
        <div className="flex items-center gap-2 h-7">
          <CalendarX2 className="w-4 h-4 text-[#5A5568]" />
          <span className="text-sm font-semibold text-[#030213]">No date set</span>
          <span className="ml-auto text-[11px] font-semibold tabular-nums text-[#717182]">{children.length}</span>
        </div>
        <p className="text-[11px] text-[#717182] mt-1">Drag onto a day to give it a date</p>
      </header>
      <div className="space-y-2 flex-1">
        {children}
        {children.length === 0 && <p className="text-[11px] text-[#A0A0B0] text-center pt-8">Every service has a date</p>}
      </div>
    </section>
  );
}

function lateBy(due: string, t: string) {
  const n = workdaysBetween(due, t);
  return `${n} day${n === 1 ? '' : 's'} late · was ${fmtShort(due)}`;
}

function MonthGrid({ anchor, t, drag, capacity, dueOn, loadOn, shippedOn, inFocus, risky, onDay, onOpen }: {
  anchor: string; t: string; drag: Drag; capacity: number; dueOn: (d: string) => Line[]; loadOn: (d: string) => number; shippedOn: (d: string) => Line[];
  inFocus: (l: Line) => boolean; risky: (l: Line) => boolean; onDay: (d: string) => void; onOpen: (id: string) => void;
}) {
  const month = anchor.slice(0, 7);
  const start = mondayOf(`${month}-01`);
  const weeks = Array.from({ length: 6 }, (_, w) => DOW.map((__, i) => addDays(start, w * 7 + i))).filter(wk => wk.some(d => d.slice(0, 7) === month));
  return (
    <div className="rounded-2xl border border-[#ECECF2] bg-white overflow-hidden">
      <div className="grid grid-cols-5 border-b border-[#ECECF2]">{DOW.map(d => <div key={d} className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#717182]">{d}</div>)}</div>
      {weeks.map((wk, i) => (
        <div key={i} className="grid grid-cols-5 border-b last:border-b-0 border-[#F0EFF6]">
          {wk.map(d => {
            const future = d >= t;
            const here = future ? dueOn(d) : [];
            const done = shippedOn(d).length;
            const load = future ? loadOn(d) : 0;
            const outside = d.slice(0, 7) !== month;
            const ok = !!drag.id && drag.can(d);
            const hot = ok && drag.over === d;
            const pct = load / capacity;
            const heat = pct > 1 ? 'bg-[#FEF2F2]' : pct >= 0.84 ? 'bg-[#FFFBEB]' : '';
            return (
              <div key={d}
                onDragOver={e => { if (ok) { e.preventDefault(); if (drag.over !== d) drag.enter(d); } }}
                onDrop={e => { e.preventDefault(); drag.drop(d); }}
                className={`min-h-[120px] p-2 border-r last:border-r-0 border-[#F0EFF6] flex flex-col gap-0.5 transition-colors
                  ${hot ? 'bg-[#EEF4FF] ring-2 ring-inset ring-[#4D8EF7]' : !future ? 'bg-[#FAFAFB]' : heat} ${outside ? 'opacity-45' : ''} ${drag.id && !ok ? 'opacity-40' : ''}`}>
                <button onClick={() => onDay(d)} className="flex items-center gap-1.5 mb-1 text-left group" title="Open this week">
                  <span className={`text-xs font-semibold tabular-nums w-6 h-6 rounded-full flex items-center justify-center ${d === t ? 'bg-[#4D8EF7] text-white' : !future ? 'text-[#A0A0B0]' : 'text-[#030213] group-hover:bg-[#F3F3F7]'}`}>{parse(d).getDate()}</span>
                  {load > 0 && <span className={`ml-auto text-[10px] font-semibold tabular-nums ${pct > 1 ? 'text-[#DC2626]' : pct >= 0.84 ? 'text-[#B45309]' : 'text-[#A0A0B0]'}`}>{load}/{capacity}</span>}
                </button>
                {here.slice(0, 3).map(l => (
                  <button key={l.id} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', l.id); drag.start(l.id); }} onDragEnd={drag.end}
                    onClick={() => onOpen(l.id)}
                    className={`flex items-center gap-1.5 rounded-md px-1.5 py-[3px] text-[11px] text-left hover:bg-white hover:shadow-sm cursor-grab min-w-0 ${inFocus(l) ? '' : 'opacity-35'}`}>
                                        <span className={`truncate ${risky(l) ? 'text-[#B45309] font-semibold' : 'text-[#030213]'}`}>{l.service}<span className="text-[#717182] font-normal"> · {l.patient.split(' ').slice(-1)[0]}</span></span>
                    {isHold(l) && <PauseCircle className="w-3 h-3 text-[#B45309] flex-shrink-0 ml-auto" />}
                  </button>
                ))}
                {here.length > 3 && <button onClick={() => onDay(d)} className="text-[11px] font-semibold text-[#4D8EF7] text-left px-1.5 hover:underline">+{here.length - 3} more</button>}
                {done > 0 && <span className="mt-auto inline-flex items-center gap-1 px-1.5 text-[10px] font-semibold text-[#15803D]"><Truck className="w-3 h-3" />{done} shipped</span>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
