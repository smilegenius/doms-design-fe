// UAT's clinic Analytics: the date range + Export header, segmented tabs, and the Clinical and
// Statements tabs. Invoice Intelligence, Spend and Suppliers stay in ClinicAnalyticsPage.
// Every figure comes from one generated table, so cards, bars and filters always agree.
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Calendar, Check, ChevronDown, Clock, Download, FileText, Info, TriangleAlert, Users } from 'lucide-react';
import { FOCUS } from './ui';

// ── Date range ───────────────────────────────────────────────────────────────
export type RangeId = 'month' | 'last-month' | 'quarter' | 'year';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RANGES: { id: RangeId; label: string; months: number }[] = [
  { id: 'month', label: 'This month', months: 0.5 },
  { id: 'last-month', label: 'Last month', months: 1 },
  { id: 'quarter', label: 'Last 3 months', months: 3 },
  { id: 'year', label: 'This year', months: 12 },
];
export function rangeLabel(id: RangeId, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth();
  const [from, to] = id === 'month' ? [new Date(y, m, 1), now]
    : id === 'last-month' ? [new Date(y, m - 1, 1), new Date(y, m, 0)]
    : id === 'quarter' ? [new Date(y, m - 2, 1), now]
    : [new Date(y, 0, 1), now];
  const d = (x: Date) => `${x.getDate()} ${MONTHS[x.getMonth()]}`;
  const years = from.getFullYear() === to.getFullYear();
  return `${d(from)}${years ? '' : ` ${from.getFullYear()}`} – ${d(to)} ${to.getFullYear()}`;
}

function Menu<T extends string>({ button, options, value, onPick, align = 'left', label }: {
  button: ReactNode; options: { id: T; label: string; sub?: string }[]; value: T; onPick: (id: T) => void; align?: 'left' | 'right'; label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div ref={ref} className="relative" >
      <span onClick={() => setOpen(o => !o)}>{button}</span>
      {open && (
        <div role="listbox" aria-label={label} className={`absolute top-full mt-1.5 z-30 min-w-[220px] max-h-72 overflow-y-auto bg-white border border-[#E0E0E6] rounded-lg shadow-lg py-1 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {options.map(o => (
            <button key={o.id} type="button" role="option" aria-selected={o.id === value} onClick={() => { onPick(o.id); setOpen(false); }}
              className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px] text-[#030213] hover:bg-[#F5F8FF]">
              <span className="flex-1">{o.label}{o.sub && <span className="block text-xs text-[#6A6A7A]">{o.sub}</span>}</span>
              {o.id === value && <Check className="w-4 h-4 text-[#3B82F6]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnalyticsHeader({ range, onRange, onExport }: { range: RangeId; onRange: (r: RangeId) => void; onExport: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 className="text-xl font-semibold text-[#030213]">Analytics</h1>
        <p className="text-[13px] text-[#5A5568] mt-0.5">Spend intelligence and procurement insights</p>
      </div>
      <div className="flex items-center gap-2">
        <Menu label="Date range" align="right" value={range} onPick={onRange} options={RANGES.map(r => ({ id: r.id, label: r.label, sub: rangeLabel(r.id) }))}
          button={
            <button type="button" className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#E0E0E6] bg-white text-xs font-medium text-[#030213] hover:bg-[#F8F9FC] ${FOCUS}`}>
              <Calendar className="w-3.5 h-3.5 text-[#3B82F6]" />{RANGES.find(r => r.id === range)!.label} · {rangeLabel(range)}<ChevronDown className="w-3.5 h-3.5 text-[#8A8A9A]" />
            </button>
          } />
        <button type="button" onClick={onExport} className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#E0E0E6] bg-white text-xs font-medium text-[#030213] hover:bg-[#F8F9FC] ${FOCUS}`}>
          <Download className="w-3.5 h-3.5 text-[#3B82F6]" />Export
        </button>
      </div>
    </div>
  );
}

export function SegmentedTabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void }) {
  return (
    <div role="tablist" className="inline-flex flex-wrap p-1 bg-white border border-[#E6EAF2] rounded-lg">
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`h-8 min-w-[140px] px-4 rounded-md text-xs font-medium transition-colors ${FOCUS} ${value === t.id ? 'bg-[#EAF3FF] text-[#2F7BE5]' : 'text-[#3A3F4D] hover:bg-[#F8F9FC]'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ── Case table ───────────────────────────────────────────────────────────────
const COLORS = ['#34D399', '#4D8EF7', '#A59DFF', '#FB923C', '#F87171', '#6EE7B7', '#93C5FD', '#C4B5FD', '#FDBA74', '#FCA5A5'];
const LABS = ['S4S London', 'Kingsbridge Dental', 'Smile Ceramics', 'Eurodontic Ltd', 'Apex Dental Lab', 'Northgate Dental Lab'];
const DENTISTS = ['Dr. Webb', 'Dr. Davies', 'Dr. Campbell', 'Dr. Anderson'];
const SERVICES = ['Crown', 'Bridge', 'Veneer', 'Clear Aligners', 'Full Denture', 'Partial Denture', 'Night Guard', 'Whitening Tray'];
const WEIGHT = [30, 17, 13, 12, 10, 8, 6, 4];
interface Row { lab: string; dentist: string; service: string; days: number; delayed: boolean; remake: boolean }
// 100 cases a month; deterministic, so a filter always gives the same answer.
const YEAR: Row[] = Array.from({ length: 1200 }, (_, i) => {
  const roll = (i * 37) % 100;
  let acc = 0;
  const s = WEIGHT.findIndex(w => (acc += w) > roll);
  const lab = [0, 1, 0, 2, 3, 1, 4, 2, 0, 5][(i * 7) % 10];
  return {
    lab: LABS[lab], dentist: DENTISTS[(i * 13 + (i >> 3)) % 4], service: SERVICES[s],
    days: 4.2 + lab * 0.6 + ((i * 11) % 9) * 0.25 + (s === 4 || s === 5 ? 2 : 0),
    delayed: (i * 29) % 17 === 0, remake: (i * 31) % 23 === 0,
  };
});

function count<T>(rows: T[], key: (r: T) => string) {
  const m = new Map<string, T[]>();
  rows.forEach(r => { const k = key(r); m.set(k, [...(m.get(k) ?? []), r]); });
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
}

function Hint({ text }: { text: string }) {
  return <span title={text} aria-label={text} role="img" className="inline-flex text-[#9AA3B5]"><Info className="w-3.5 h-3.5" /></span>;
}
function Panel({ title, sub, info, children, className = '' }: { title: string; sub?: string; info?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-[#E6EAF2] rounded-xl ${className}`}>
      <header className="px-5 pt-4 pb-3">
        <h3 className="text-[13px] font-semibold text-[#030213] flex items-center gap-1.5">{title}{info && <Hint text={info} />}</h3>
        {sub && <p className="text-xs text-[#5A5568] mt-0.5">{sub}</p>}
      </header>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}
function Bars({ rows, wide }: { rows: { label: string; value: number; text: string }[]; wide?: boolean }) {
  const max = Math.max(...rows.map(r => r.value), 0) || 1;
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="flex items-center gap-3 text-xs">
          <span title={r.label} className={`${wide ? 'w-36' : 'w-24'} flex-shrink-0 truncate text-[#3A3F4D]`}>{r.label}</span>
          <span className={`flex-1 ${wide ? 'h-4' : 'h-2.5'} bg-[#F1F3F7] rounded-full overflow-hidden`}><span className="block h-full rounded-full" style={{ width: `${Math.max(3, (r.value / max) * 100)}%`, background: COLORS[i % COLORS.length] }} /></span>
          <span className="w-14 flex-shrink-0 text-right font-semibold text-[#030213] tabular-nums">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}
const Empty = ({ children }: { children: ReactNode }) => <p className="py-10 text-center text-xs text-[#6A6A7A]">{children}</p>;
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#1B225D]"><span className="w-[3px] h-3.5 rounded bg-[#4DA3F7]" />{children}</h2>;
}

export function ClinicalTab({ range, trends, onOpenDelayed }: { range: RangeId; trends: ReactNode; onOpenDelayed?: () => void }) {
  const [lab, setLab] = useState('all');
  const [dentist, setDentist] = useState('all');
  const rows = useMemo(() => YEAR.slice(0, Math.round(RANGES.find(r => r.id === range)!.months * 100))
    .filter(r => (lab === 'all' || r.lab === lab) && (dentist === 'all' || r.dentist === dentist)), [range, lab, dentist]);
  const byLab = count(rows, r => r.lab);
  const avg = (rs: Row[]) => rs.length ? rs.reduce((s, r) => s + r.days, 0) / rs.length : 0;
  const delayed = rows.filter(r => r.delayed), remakes = rows.filter(r => r.remake);
  const turnaround = avg(rows);
  const filter = (icon: ReactNode, all: string, options: string[], value: string, set: (v: string) => void) => (
    <Menu label={all} value={value} onPick={set} options={[{ id: 'all', label: all }, ...options.map(o => ({ id: o, label: o }))]}
      button={
        <button type="button" className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#EAF3FF] text-[13px] font-medium text-[#2F7BE5] hover:bg-[#DCEBFF] ${FOCUS}`}>
          {icon}{value === 'all' ? all : value}<ChevronDown className="w-3.5 h-3.5" />
        </button>
      } />
  );
  const category = (title: string, noun: string, rs: Row[], info: string) => {
    const groups = count(rs, r => r.service);
    return (
      <Panel title={title} info={info} sub={rs.length ? `${rs.length} ${noun}${rs.length === 1 ? '' : 's'} across ${groups.length} ${groups.length === 1 ? 'category' : 'categories'}` : `No ${noun}s in this range`}>
        {rs.length ? <Bars wide rows={groups.map(([label, g]) => ({ label, value: g.length, text: String(g.length) }))} /> : <Empty>No data in this range</Empty>}
      </Panel>
    );
  };
  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E6EAF2] rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-[#5A5568] mr-1">Filters:</span>
        {filter(<Building2 className="w-4 h-4" />, 'All Labs', LABS, lab, setLab)}
        {filter(<Users className="w-4 h-4" />, 'All Dentists', DENTISTS, dentist, setDentist)}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Delayed Cases" info="Cases past their requested delivery date." value={String(delayed.length)} red icon={<TriangleAlert className="w-5 h-5" />} onClick={onOpenDelayed} />
        <Stat label="Avg Turnaround Time" info="Average time from the case being sent to the lab until it is delivered." value={rows.length ? `${turnaround.toFixed(1)} days (${(turnaround * 24).toFixed(1)}hr)` : '--'} sub="case → delivery" icon={<Clock className="w-5 h-5" />} tone="bg-[#E3EFFF] text-[#2F7BE5]" />
        <Stat label="Avg Cases per Lab" info="Cases in the range divided by the labs that received them." value={byLab.length ? (rows.length / byLab.length).toFixed(1) : '0'} sub={`${rows.length} case${rows.length === 1 ? '' : 's'} ÷ ${byLab.length} lab${byLab.length === 1 ? '' : 's'}`} icon={<FileText className="w-5 h-5" />} tone="bg-[#E3F4E6] text-[#2E7D32]" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Cases by Lab" sub="Case volume per lab this period">
          {byLab.length ? <Bars rows={byLab.map(([label, g]) => ({ label, value: g.length, text: String(g.length) }))} /> : <Empty>No cases in this range</Empty>}
        </Panel>
        <Panel title="Turnaround by Lab" sub="Avg days from case to delivery">
          {byLab.length ? <Bars rows={byLab.map(([label, g]) => ({ label, value: avg(g), text: `${avg(g).toFixed(1)} days` }))} /> : <Empty>No deliveries in this range</Empty>}
        </Panel>
        <Panel title="Remakes by Lab" sub="Cases sent back to be remade this period">
          {remakes.length ? <Bars rows={count(remakes, r => r.lab).map(([label, g]) => ({ label, value: g.length, text: String(g.length) }))} /> : <Empty>No remakes in this range</Empty>}
        </Panel>
      </div>

      <SectionTitle>Cases by service category</SectionTitle>
      {category('Case volume by service category', 'case', rows, 'Every case in the range, by the service it orders.')}
      <SectionTitle>Remake cases by service category</SectionTitle>
      {category('Remake cases by service category', 'remake', remakes, 'Cases sent back to the lab to be remade.')}
      <SectionTitle>Delayed cases by service category</SectionTitle>
      {category('Delayed cases by service category', 'delayed case', delayed, 'Cases past their requested delivery date.')}
      <SectionTitle>Trends &amp; performance</SectionTitle>
      {trends}
    </div>
  );
}

function Stat({ label, info, value, sub, icon, tone = 'bg-[#FDE4E8] text-[#C8102E]', red, onClick }: { label: string; info: string; value: string; sub?: string; icon: ReactNode; tone?: string; red?: boolean; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`text-left bg-white rounded-xl border px-4 py-3 flex items-start justify-between gap-3 min-h-[84px] ${red ? 'border-[#F3B9C1]' : 'border-[#E6EAF2]'} ${onClick ? `hover:shadow-md transition-shadow ${FOCUS}` : ''}`}>
      <span>
        <span className="flex items-center gap-1.5 text-xs text-[#5A5568]">{label}<Hint text={info} /></span>
        <span className={`block text-lg font-semibold mt-0.5 tabular-nums ${red ? 'text-[#C8102E]' : 'text-[#030213]'}`}>{value}</span>
        {sub && <span className="block text-[11px] text-[#6A6A7A]">{sub}</span>}
      </span>
      <span className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${tone}`}>{icon}</span>
    </Tag>
  );
}

// ── Statements ───────────────────────────────────────────────────────────────
const gbp = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n);
/** Statement lines for one month, by where each one stands. `year` scales them up. */
const STANDING = [
  { label: 'Auto-matched', color: '#34C77B', lines: 64, value: 11840 },
  { label: 'Manually matched', color: '#7ADFA8', lines: 9, value: 1620 },
  { label: 'Xero-confirmed', color: '#4D8EF7', lines: 12, value: 2310 },
  { label: 'Not in system', color: '#FB923C', lines: 8, value: 1290 },
  { label: 'Dismissed', color: '#C9CED8', lines: 3, value: 180 },
];
const TREND = [71, 74, 70, 76, 79, 78, 82, 81, 84, 86, 85, 89].map((clean, i) => ({ clean, off: 100 - clean - 4, n: 5 + (i % 3) }));
const FRESH = [
  { name: 'S4S London', days: 4 }, { name: 'Kingsbridge Dental', days: 11 }, { name: 'Henry Schein', days: 16 },
  { name: 'Smile Ceramics', days: 23 }, { name: 'Apex Dental Lab', days: 38 }, { name: 'Eurodontic Ltd', days: 52 },
];
const AGEING = [{ label: '0–30 days', share: 0.5 }, { label: '31–60 days', share: 0.25 }, { label: '61–90 days', share: 0.125 }, { label: '90+ days', share: 0.125 }];

export function StatementsTab({ range }: { range: RangeId }) {
  const [unit, setUnit] = useState<'lines' | 'value'>('lines');
  const k = RANGES.find(r => r.id === range)!.months * 2;
  const rows = STANDING.map(s => ({ ...s, lines: Math.round(s.lines * k / 2), value: Math.round(s.value * k / 2) }));
  const total = rows.reduce((s, r) => ({ lines: s.lines + r.lines, value: s.value + r.value }), { lines: 0, value: 0 });
  const pct = (r: { lines: number; value: number }) => Math.round((r[unit] / total[unit]) * 100);
  const reconciled = rows.slice(0, 3).reduce((s, r) => ({ lines: s.lines + r.lines, value: s.value + r.value }), { lines: 0, value: 0 });
  const statements = Math.max(3, Math.round(3 * k));
  const notIn = rows[3];
  // The last band takes the remainder, so the four always add up to Not In System.
  let left = notIn.lines;
  const ageing = AGEING.map((a, i): [string, number] => { const n = i === AGEING.length - 1 ? left : Math.min(left, Math.round(notIn.lines * a.share)); left -= n; return [a.label, n]; });
  const now = new Date();
  const cells: [string, string, string, string][] = [
    ['Statements Received', String(statements), `${statements} matchable · ${total.lines} lines`, 'Statements received in the selected dates.'],
    ['Cleanly Matched', `${Math.round((rows[0].lines / total.lines) * 100)}%`, `${rows[0].lines} of ${total.lines} lines`, 'Lines that matched an invoice without anyone stepping in.'],
    ['Not In System', String(notIn.lines), gbp(notIn.value), 'Lines with no matching invoice in Smile Genius.'],
    ['Overdue Statements', String(FRESH.filter(f => f.days >= 45).length), 'no statement in 45+ days', 'Suppliers whose last statement is more than 45 days old.'],
    ['Ambiguous Matches', String(Math.round(k)), 'need a manual pick', 'Lines that could match more than one invoice.'],
    ['Claimed Elsewhere', '1', 'linked to another statement', 'Lines whose invoice is already on another statement.'],
    ['External Mapping', String(Math.round(k / 2)), `${gbp(Math.round(k / 2) * 140)} · no document held`, 'Lines confirmed in Xero with no document here.'],
    ['Statement Disputes', '1', '1 open', 'Disputes raised from a statement line.'],
  ];
  const line = (key: 'clean' | 'off') => TREND.map((t, i) => `${20 + i * 25},${110 - t[key]}`).join(' ');
  return (
    <div className="space-y-4">
      <p className="text-xs text-[#5A5568] -mb-2">Statements received in the selected dates; the trend shows the last 12 months and Last Statement covers all time.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#E6EAF2] gap-px border border-[#E6EAF2] rounded-xl overflow-hidden">
        {cells.map(([label, value, sub, info], i) => (
          <div key={label} className={`px-4 py-3 ${i === 2 ? 'bg-[#EAF3FF]' : 'bg-white'}`}>
            <p className="flex items-center justify-between gap-2 text-xs text-[#5A5568]">{label}<Hint text={info} /></p>
            <p className="text-lg font-semibold text-[#030213] tabular-nums mt-0.5">{value}</p>
            <p className="text-[11px] text-[#6A6A7A]">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 space-y-4">
          <section className="bg-white border border-[#E6EAF2] rounded-xl p-4">
            <div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold text-[#030213]">Reconciliation <span className="ml-1 text-xs font-normal text-[#6A6A7A]">every statement line by where it stands</span></h3><Hint text="Reconciled = matched automatically, by hand, or confirmed in Xero." /></div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#030213]"><span className="text-2xl font-semibold tabular-nums">{Math.round((reconciled[unit] / total[unit]) * 100)}%</span> reconciled by {unit === 'lines' ? 'lines' : 'value'}</p>
                <p className="text-xs text-[#6A6A7A]">{unit === 'lines' ? `${reconciled.lines} of ${total.lines} lines` : `${gbp(reconciled.value)} of ${gbp(total.value)}`}</p>
              </div>
              <div className="inline-flex p-0.5 bg-[#F1F3F7] rounded-md" role="group" aria-label="Count by">
                {(['lines', 'value'] as const).map(u => (
                  <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)} className={`h-7 px-3 rounded text-xs font-medium ${FOCUS} ${unit === u ? 'bg-white shadow-sm text-[#030213]' : 'text-[#6A6A7A]'}`}>{u === 'lines' ? 'Lines' : '£'}</button>
                ))}
              </div>
            </div>
            <div className="mt-3 h-6 flex gap-[2px] rounded-md overflow-hidden">{rows.map(r => <span key={r.label} title={`${r.label}: ${pct(r)}%`} style={{ flexGrow: r[unit], background: r.color }} />)}</div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
              {rows.map(r => (
                <div key={r.label} className="border border-[#E6EAF2] rounded-lg px-2.5 py-2">
                  <p className="flex items-center gap-1.5 text-[11px] text-[#5A5568] whitespace-nowrap"><span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: r.color }} />{r.label}</p>
                  <p className="text-sm font-semibold text-[#030213] tabular-nums">{r.lines} <span className="text-[11px] font-normal text-[#6A6A7A]">{pct(r)}%</span></p>
                  <p className="text-[11px] text-[#6A6A7A] tabular-nums">{gbp(r.value)}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <section className="bg-white border border-[#E6EAF2] rounded-xl p-4">
              <h3 className="text-[13px] font-semibold text-[#030213]">Match Trend <span className="ml-1 text-xs font-normal text-[#6A6A7A]">last 12 months</span></h3>
              <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-[#5A5568]">
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#4D8EF7]" />Clean %</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#F87171]" />Total mismatch %</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-[#E3E8F1]" />Statements</span>
              </div>
              <svg viewBox="0 0 315 130" role="img" aria-label={`Clean matches rose from ${TREND[0].clean}% to ${TREND[11].clean}% over 12 months`} className="mt-3 w-full">
                {[10, 60, 110].map(y => <line key={y} x1="10" x2="305" y1={y} y2={y} stroke="#EEF1F6" />)}
                {TREND.map((t, i) => <rect key={i} x={14 + i * 25} y={110 - t.n * 4} width="12" height={t.n * 4} rx="2" fill="#E3E8F1"><title>{`${MONTHS[(now.getMonth() + 1 + i) % 12]}: ${t.n} statements, ${t.clean}% clean, ${t.off}% mismatch`}</title></rect>)}
                <polyline points={line('clean')} fill="none" stroke="#4D8EF7" strokeWidth="2" strokeLinejoin="round" />
                <polyline points={line('off')} fill="none" stroke="#F87171" strokeWidth="2" strokeLinejoin="round" />
                {TREND.map((_, i) => i % 2 === 0 && <text key={i} x={20 + i * 25} y="125" textAnchor="middle" fontSize="9" fill="#6A6A7A">{MONTHS[(now.getMonth() + 1 + i) % 12]}</text>)}
              </svg>
            </section>
            <section className="bg-white border border-[#E6EAF2] rounded-xl p-4">
              <div className="flex items-center justify-between mb-4"><h3 className="text-[13px] font-semibold text-[#030213]">Not-in-system Ageing <span className="ml-1 text-xs font-normal text-[#6A6A7A]">by line date</span></h3><Hint text="How long lines have been waiting for an invoice." /></div>
              <Bars rows={ageing.map(([label, n]) => ({ label, value: n, text: String(n) }))} />
            </section>
          </div>
        </div>

        <section className="bg-white border border-[#E6EAF2] rounded-xl p-4">
          <h3 className="text-[13px] font-semibold text-[#030213]">Statement Freshness <span className="ml-1 text-xs font-normal text-[#6A6A7A]">days since the latest statement</span></h3>
          <ul className="mt-4 space-y-3">
            {FRESH.map(f => (
              <li key={f.name} className="text-xs">
                <span className="flex justify-between"><span className="text-[#3A3F4D]">{f.name}</span><span className={`font-semibold tabular-nums ${f.days >= 45 ? 'text-[#C8102E]' : 'text-[#030213]'}`}>{f.days} days</span></span>
                <span className="mt-1 block h-2 bg-[#F1F3F7] rounded-full overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (f.days / 60) * 100)}%`, background: f.days >= 45 ? '#F87171' : f.days >= 30 ? '#FB923C' : '#34C77B' }} /></span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
