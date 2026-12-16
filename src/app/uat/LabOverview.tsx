// ─── UAT · Lab overview ──────────────────────────────────────────────────────
// 15-Dec: the lab home as it is in UAT: date banner, All / My cases and service filters,
// Immediate Actions, Case Processing times, then Source and Turnaround by Service.
// (The earlier overview stays for Portal v2.)

import { ReactNode, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CalendarDays, CalendarX2, Clock3, FolderInput, Hourglass, Inbox, Package, PauseCircle, Timer, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { mockCases } from '../pages/CasesPage';
import ScannerExpiryNotice from '../components/ScannerExpiryNotice';
import { useUatLook } from './UatLook';
import { CASE_PRESETS, CasePreset } from './casePresets';
import { Tip } from './ClinicOverview';
import { UatToothIcon } from './icons';
import { reviewCount, useLabLink } from '../labLink/store';
import { FOCUS, greeting, UatButton } from './ui';

const ACTIONS: { id: CasePreset; label: string; tip: string; icon: ReactNode; fg: string; bg: string }[] = [
  { id: 'incoming', label: 'Incoming Cases', tip: 'New cases waiting for the lab to accept.', icon: <FolderInput />, fg: '#15803D', bg: '#DCFCE7' },
  { id: 'dispatched', label: 'Dispatched by Practice', tip: 'Impressions on their way to you by post.', icon: <Package />, fg: '#B45309', bg: '#FEF3C7' },
  { id: 'draft', label: 'Draft Cases', tip: 'Cases started and not submitted.', icon: <AlertTriangle />, fg: '#D97706', bg: '#FEF3C7' },
  { id: 'hold', label: 'Stalled Cases', tip: 'Cases on hold, waiting on an answer.', icon: <PauseCircle />, fg: '#EA580C', bg: '#FFEDD5' },
  { id: 'beyond', label: 'Past Due Date', tip: 'Open cases past the requested delivery date.', icon: <CalendarX2 />, fg: '#6B7280', bg: '#F3F4F6' },
  { id: 'nearing', label: 'Due within 3 days', tip: 'Open cases due in the next 3 days.', icon: <CalendarClock />, fg: '#B45309', bg: '#FEF3C7' },
  { id: 'no-date', label: 'Cases without Delivery Date', tip: 'Open cases with no requested delivery date.', icon: <CalendarDays />, fg: '#B45309', bg: '#FEF3C7' },
];
const PROCESSING = [
  { label: 'Intake Response Time', value: '1 Day 1 hr', tip: 'From a case arriving to the lab accepting it.', icon: <Clock3 />, fg: '#4F6BED', bg: '#EEF2FF' },
  { label: 'Time to Production', value: '12.77 hrs', tip: 'From accepting a case to starting it.', icon: <Hourglass />, fg: '#DC2626', bg: '#FEE2E2' },
  { label: 'Average Turnaround Time', value: '14.13 hrs', tip: 'From accepting a case to shipping it.', icon: <CalendarDays />, fg: '#B45309', bg: '#FEF3C7' },
  { label: 'Hold Resolution Time', value: '56 Days 4 hrs', tip: 'How long a case stays on hold.', icon: <Timer />, fg: '#4D7C0F', bg: '#ECFCCB' },
];
const TURNAROUND: Record<string, string> = {
  Crown: '5.17 hrs', Bridge: '1 Day 6 hrs', Veneers: '17.17 hrs', 'Full Denture': '23.47 hrs', 'Partial Denture': '1 Day 3 hrs',
  'Clear Aligners': '17 mins', Retainer: '9.2 hrs', 'Night Guard': '8.4 hrs',
};
const SOURCE_COLOURS = ['#0F172A', '#7F1D1D', '#8B8B8B', '#D3124A', '#1D4ED8', '#F0C93D', '#22A55B', '#C26BF5', '#52525B', '#F2653A'];

const Panel = ({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) => (
  <section className={`bg-white border border-[#E6EAF2] rounded-xl p-4 sm:p-5 ${className}`}>
    <h2 className="flex items-center gap-2 mb-4 text-sm font-medium text-[#3A3A4A]"><span className="w-[3px] h-3.5 bg-gradient-to-b from-[#4D8EF7] to-[#A59DFF]" />{title}</h2>
    {children}
  </section>
);

function SourceDonut({ rows }: { rows: { label: string; n: number }[] }) {
  const total = rows.reduce((s, r) => s + r.n, 0) || 1;
  const R = 46;
  const C = 2 * Math.PI * R;
  let at = 0;
  const arcs = rows.map((r, i) => {
    const part = r.n / total;
    const start = at;
    at += part;
    return { ...r, part, start, colour: SOURCE_COLOURS[i % SOURCE_COLOURS.length] };
  });
  return (
    <div className="border border-[#E6EAF2] rounded-xl p-4">
      <h3 className="text-sm font-semibold text-[#1B225D]">Source</h3>
      <svg viewBox="0 0 200 170" className="w-full max-w-[280px] mx-auto" role="img" aria-label="Cases by source">
        {arcs.map(a => (
          <circle key={a.label} cx="100" cy="85" r={R} fill="none" stroke={a.colour} strokeWidth="22" strokeDasharray={`${Math.max(0, a.part * C - 1)} ${C}`} strokeDashoffset={-a.start * C} transform="rotate(-90 100 85)">
            <title>{`${a.label}: ${a.n} cases`}</title>
          </circle>
        ))}
        {arcs.filter(a => a.part >= 0.04).map(a => {
          const t = (a.start + a.part / 2) * 2 * Math.PI - Math.PI / 2;
          return <text key={a.label} x={100 + Math.cos(t) * 74} y={88 + Math.sin(t) * 72} textAnchor="middle" fontSize="9" fontWeight="600" fill="#030213">{Math.round(a.part * 100)}%</text>;
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {arcs.map(a => (
          <li key={a.label} className="inline-flex items-center gap-1.5 text-xs text-[#3A3A4A]">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: a.colour }} />{a.label}<span className="font-semibold tabular-nums">({Math.round(a.part * 100)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LabOverview({ onOpenCases, onCreateCase, onOpenRequests }: { onOpenCases: (preset?: CasePreset) => void; onCreateCase: () => void; onOpenRequests?: () => void }) {
  const { user } = useAuth();
  const { live } = useUatLook();
  const filesToMatch = reviewCount(useLabLink().requests);
  const [whose, setWhose] = useState<'all' | 'mine'>('all');
  const [service, setService] = useState('');
  const name = (user?.email || 'there').split('@')[0];
  const now = new Date();
  const base = useMemo(() => mockCases.filter(c => !c.archived && c.status !== 'ready-for-dispatch'), []);
  const services = useMemo(() => [...new Set(base.flatMap(c => c.services))].sort(), [base]);
  const cases = useMemo(() => base.filter((c, i) => (whose === 'all' || i % 3 === 0) && (!service || c.services.includes(service))), [base, whose, service]);
  const sources = useMemo(() => {
    const m = new Map<string, number>();
    cases.forEach(c => {
      const k = c.source === 'scanner' ? c.scanner : c.source === 'email' ? 'Via Email' : c.source === 'post' ? 'By Post/Pickup' : 'Other';
      m.set(k, (m.get(k) ?? 0) + 1);
    });
    return [...m].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n);
  }, [cases]);
  const byService = useMemo(() => services.filter(s => !service || s === service).map(s => {
    const of = cases.filter(c => c.services.includes(s));
    return { s, cases: of.length, active: of.filter(c => !['delivered', 'completed', 'draft'].includes(c.status)).length, overdue: of.filter(CASE_PRESETS.beyond.test).length };
  }).filter(r => r.cases).sort((a, b) => b.cases - a.cases), [cases, services, service]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4">
      {!live && <ScannerExpiryNotice />}
      <div className="bg-[#F4F8FF] border border-[#DDE7F7] border-l-4 border-l-[#7D95F9] rounded-xl px-5 py-4 flex flex-wrap items-center gap-4">
        <div className="w-14 rounded-lg border border-[#E0E0E6] bg-white text-center py-1.5 leading-none">
          <span className="block text-[11px] font-semibold text-[#4D6FE0] uppercase">{now.toLocaleDateString('en-GB', { month: 'short' })}</span>
          <span className="block text-lg font-semibold text-[#030213] mt-1">{now.getDate()}</span>
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-[#030213]">{greeting(now).replace(/ (.)/, (_, c: string) => ` ${c.toLowerCase()}`)}, {name}</h1>
          <p className="text-sm font-semibold text-[#1B225D]">Submitted <span className="text-[#C76A00]">for verification!</span></p>
        </div>
        <div className="ml-auto"><UatButton onClick={onCreateCase}>Create Case</UatButton></div>
      </div>
      <div className="bg-white border border-[#E6EAF2] rounded-xl px-4 py-3 flex flex-wrap items-center gap-3">
        <span className="text-sm text-[#3A3A4A]">Filters:</span>
        <div className="inline-flex p-1 rounded-lg bg-[#E6F2FC]" role="group" aria-label="Whose cases">
          {(['all', 'mine'] as const).map(w => (
            <button key={w} onClick={() => setWhose(w)} aria-pressed={whose === w} className={`h-9 px-4 rounded-md text-sm text-[#030213] ${whose === w ? 'bg-[#B9D9F2] font-medium' : 'hover:bg-white/60'} ${FOCUS}`}>{w === 'all' ? 'All Cases' : 'My Cases'}</button>
          ))}
        </div>
        <label className="ml-auto inline-flex items-center gap-2 h-11 pl-3 pr-2 rounded-lg bg-[#E6F2FC] text-sm text-[#1B225D]">
          <Users className="w-4 h-4" aria-hidden />
          <select aria-label="Service" value={service} onChange={e => setService(e.target.value)} className={`h-9 bg-transparent rounded ${FOCUS}`}>
            <option value="">All Services</option>
            {services.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <Panel title="Immediate Actions" className="xl:col-span-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ACTIONS.map(a => (
              <div key={a.id} role="button" tabIndex={0} onClick={() => onOpenCases(a.id)} onKeyDown={e => { if (e.key === 'Enter') onOpenCases(a.id); }} className={`flex items-center gap-3 px-4 py-3 border border-[#E6EAF2] rounded-xl cursor-pointer hover:shadow-md transition-shadow ${FOCUS}`}>
                <span className="w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]" style={{ background: a.bg, color: a.fg }}>{a.icon}</span>
                <span className="text-xl font-semibold text-[#030213] tabular-nums">{cases.filter(CASE_PRESETS[a.id].test).length}</span>
                <span className="text-[13px] text-[#3A3A4A] leading-tight">{a.label}</span>
                <span className="ml-auto"><Tip text={a.tip} /></span>
              </div>
            ))}
            {!live && onOpenRequests && (
              <div role="button" tabIndex={0} onClick={onOpenRequests} onKeyDown={e => { if (e.key === 'Enter') onOpenRequests(); }} className={`flex items-center gap-3 px-4 py-3 border border-[#E6EAF2] rounded-xl cursor-pointer hover:shadow-md transition-shadow ${FOCUS}`}>
                <span className="w-9 h-9 rounded-md bg-[#EEF4FF] text-[#1565C0] flex items-center justify-center flex-shrink-0"><Inbox className="w-[18px] h-[18px]" /></span>
                <span className="text-xl font-semibold text-[#030213] tabular-nums">{filesToMatch}</span>
                <span className="text-[13px] text-[#3A3A4A] leading-tight">Files to Match</span>
                <span className="ml-auto"><Tip text="Files dentists sent through Lab Link that aren’t linked to a case yet." /></span>
              </div>
            )}
          </div>
        </Panel>
        <Panel title="Case Processing" className="xl:col-span-2">
          <div className="grid grid-cols-2 gap-3">
            {PROCESSING.map(p => (
              <div key={p.label} className="relative border border-[#E6EAF2] rounded-xl p-4">
                <span className="absolute top-3 right-3"><Tip text={p.tip} /></span>
                <span className="w-9 h-9 rounded-md flex items-center justify-center [&>svg]:w-[18px] [&>svg]:h-[18px]" style={{ background: p.bg, color: p.fg }}>{p.icon}</span>
                <p className="mt-3 text-base font-semibold text-[#030213]">{p.value}</p>
                <p className="text-xs text-[#3A3A4A] mt-0.5">{p.label}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Metrics">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_2fr] gap-4">
          <SourceDonut rows={sources} />
          <div className="border border-[#E6EAF2] rounded-xl p-4 min-w-0">
            <h3 className="flex items-center justify-between text-sm font-semibold text-[#1B225D]">Turnaround by Service<Tip text="Average time from accepting a case to shipping it, per service." /></h3>
            <div className="mt-2 overflow-auto max-h-[330px]">
              <table className="w-full min-w-[480px] text-sm text-[#030213]">
                <thead>
                  <tr className="text-left [&>th]:!bg-white [&>th]:!text-[#3A3A4A]">
                    {['Service', 'Cases', 'Active', 'Overdue', 'Avg Turnaround'].map(h => <th key={h} className="py-2.5 pr-3 font-medium">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EFF6]">
                  {byService.map(r => (
                    <tr key={r.s}>
                      <td className="py-3.5 pr-3">
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#A59DFF] to-[#4D8EF7] flex items-center justify-center"><UatToothIcon className="w-3 h-3 [&_path]:fill-white" /></span>{r.s}
                        </span>
                      </td>
                      <td className="tabular-nums">{r.cases}</td>
                      <td className="tabular-nums">{r.active}</td>
                      <td className="tabular-nums">{r.overdue}</td>
                      <td><span className="inline-block px-3 py-1 rounded-full text-xs font-medium text-white bg-gradient-to-r from-[#7F76E8] to-[#3A74DC] whitespace-nowrap">{TURNAROUND[r.s] ?? '10.5 hrs'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
