// ─── UAT · Clinic overview ───────────────────────────────────────────────────
// 15-Dec: the clinic home as it is in UAT: greeting with the dentist filter and New Lab Work,
// seven "needing action" tiles, the financial card and the unread messages column.
// (The earlier overview stays for Portal v2.)

import { ReactNode, useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, CalendarX2, FilePen, Info, MessageSquareText, Package, PauseCircle, Plus, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { mockCases } from '../pages/CasesPage';
import { CASE_PRESETS, CasePreset } from './casePresets';
import { FOCUS, greeting } from './ui';

const TILES: { id: CasePreset; label: string; sub: string; tip: string; icon: ReactNode; tone: string; alert?: boolean }[] = [
  { id: 'draft', label: 'Draft', sub: 'Not yet submitted', tip: 'Lab work you started and haven’t sent to a lab.', icon: <FilePen />, tone: '#7C3AED' },
  { id: 'ready', label: 'Ready for Dispatch', sub: 'Impressions to post', tip: 'Print the label and post the impressions to the lab.', icon: <Package />, tone: '#C2410C' },
  { id: 'hold', label: 'On hold', sub: 'Awaiting response', tip: 'The lab has paused this work until it hears from you.', icon: <PauseCircle />, tone: '#D4183D', alert: true },
  { id: 'nearing', label: 'Nearing delivery date', sub: 'Due in 3 days', tip: 'Work due back within the next 3 days.', icon: <CalendarClock />, tone: '#C2410C' },
  { id: 'beyond', label: 'Beyond delivery date', sub: 'Past delivery date', tip: 'Work that has passed its requested delivery date.', icon: <CalendarX2 />, tone: '#D4183D', alert: true },
  { id: 'rejected', label: 'Lab work not approved', sub: 'Rejected by lab', tip: 'Work the lab sent back for changes.', icon: <XCircle />, tone: '#D4183D', alert: true },
  { id: 'comments', label: 'Unread comments', sub: 'Waiting in the case timeline', tip: 'Cases with comments you haven’t read.', icon: <MessageSquareText />, tone: '#1565C0' },
];
const MESSAGES = [
  { name: 'S4S', kind: 'Lab', text: 'Crown case is ready to ship today.', time: '1h', count: 9 },
  { name: 'Patterson Dental', kind: 'Supplier', text: 'Invoice INV-129 has been updated and re-sent.', time: '3h', count: 3 },
  { name: 'Northwood Dental Labs', kind: 'Lab', text: 'The bridge case is back from QC.', time: '5h', count: 5 },
];

export function Tip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex" tabIndex={0} aria-label={text} onClick={e => e.stopPropagation()}>
      <Info className="w-3.5 h-3.5 text-[#8A8A9A]" />
      <span className="pointer-events-none absolute z-40 right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 top-full mt-1.5 hidden group-hover:block group-focus:block w-48 px-2.5 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-normal normal-case leading-snug shadow-lg">{text}</span>
    </span>
  );
}
const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="flex items-center gap-2 mb-3 text-[13px] font-semibold uppercase tracking-wide text-[#030213]"><span className="w-[3px] h-3.5 bg-gradient-to-b from-[#4D8EF7] to-[#A59DFF]" />{children}</h2>
);

export default function ClinicOverview({ onOpenCases, onCreateCase, onOpenInvoices, onOpenMessages }: {
  onOpenCases: (preset?: CasePreset, dentist?: string) => void; onCreateCase: () => void;
  onOpenInvoices: (filter?: string) => void; onOpenMessages: () => void;
}) {
  const { user } = useAuth();
  const [dentist, setDentist] = useState('');
  const name = (user?.email || 'there').split('@')[0];
  const cases = useMemo(() => mockCases.filter(c => !c.archived), []);
  const dentists = useMemo(() => [...new Set(cases.map(c => c.dentist))].filter(Boolean).sort(), [cases]);
  const mine = dentist ? cases.filter(c => c.dentist === dentist) : cases;
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="rounded-2xl border border-[#E0E6F2] px-6 py-6 sm:px-8" style={{ background: 'radial-gradient(circle at top right, #EEF4FF, transparent 60%), linear-gradient(90deg, #FCFBFF, #F7F9FE)' }}>
        <h1 className="text-2xl sm:text-[32px] leading-tight font-semibold text-[#030213] capitalize">{greeting()}, {name}</h1>
        <div className="flex flex-wrap items-center gap-3 mt-4">
          <label className="inline-flex items-center gap-2 h-11 pl-4 pr-2 rounded-[10px] border border-[#E0E0E6] bg-white text-sm text-[#5A5568]">
            Dentist
            <select value={dentist} onChange={e => setDentist(e.target.value)} className={`h-9 pr-1 bg-transparent font-semibold text-[#030213] rounded ${FOCUS}`}>
              <option value="">All dentists</option>
              {dentists.map(d => <option key={d}>{d}</option>)}
            </select>
          </label>
          <button onClick={onCreateCase} className={`inline-flex items-center gap-2 h-11 px-5 rounded-[10px] text-[15px] font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] hover:opacity-90 ${FOCUS}`}>
            <Plus className="w-5 h-5" />New Lab Work
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6 min-w-0">
          <section>
            <Heading>Lab work needing action</Heading>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TILES.map(t => {
                const n = mine.filter(CASE_PRESETS[t.id].test).length;
                return (
                  <div key={t.id} role="button" tabIndex={0} onClick={() => onOpenCases(t.id, dentist || undefined)} onKeyDown={e => { if (e.key === 'Enter') onOpenCases(t.id, dentist || undefined); }}
                    className={`bg-white rounded-xl px-5 py-4 flex items-start justify-between gap-3 text-left cursor-pointer hover:shadow-md transition-shadow ${t.alert && n ? 'border-2 border-[#F26D6D]' : 'border border-[#E0E0E6]'} ${FOCUS}`}>
                    <div>
                      <p className="flex items-center gap-1.5 text-sm text-[#5A5568]">{t.label}<Tip text={t.tip} /></p>
                      <p className="text-2xl font-semibold text-[#030213] tabular-nums mt-0.5">{n}</p>
                      <p className="text-xs text-[#6A6A7A] mt-1">{t.sub}</p>
                    </div>
                    <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 [&>svg]:w-5 [&>svg]:h-5" style={{ background: `${t.tone}1A`, color: t.tone }}>{t.icon}</span>
                  </div>
                );
              })}
            </div>
          </section>
          <section>
            <Heading>Financial actions</Heading>
            <div className="bg-white border border-[#E0E0E6] rounded-xl px-5 py-5 flex flex-wrap items-end justify-between gap-6">
              <button onClick={() => onOpenInvoices('unpaid')} className={`text-left rounded ${FOCUS}`}>
                <span className="block text-sm text-[#5A5568]">Open Invoices</span>
                <span className="text-3xl font-semibold text-[#030213] tabular-nums">65</span><span className="ml-2 text-xs text-[#6A6A7A]">invoices unsettled</span>
              </button>
              <div className="flex gap-10">
                {([['Total invoiced', '£34,250', undefined], ['Paid this month', '£21,450', 'payment_processed']] as const).map(([l, v, f]) => (
                  <button key={l} onClick={() => onOpenInvoices(f)} className={`text-left rounded ${FOCUS}`}><span className="block text-sm text-[#5A5568]">{l}</span><span className="text-xl font-semibold text-[#030213] tabular-nums">{v}</span></button>
                ))}
              </div>
            </div>
          </section>
        </div>
        <section className="min-w-0 flex flex-col">
          <Heading>Unread messages</Heading>
          <div className="bg-white border border-[#E0E0E6] rounded-xl flex-1 flex flex-col overflow-hidden min-h-[320px]">
            <p className="px-5 py-3.5 text-sm text-[#5A5568] border-b border-[#F0EFF6]">Across clinics, labs &amp; suppliers</p>
            <div className="flex-1 divide-y divide-[#F0EFF6]">
              {MESSAGES.map(m => (
                <button key={m.name} onClick={onOpenMessages} className={`w-full px-5 py-3.5 flex items-start gap-3 text-left hover:bg-[#F8F9FC] ${FOCUS}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#030213] truncate">{m.name}<span className="ml-2 text-xs font-normal text-[#6A6A7A]">{m.kind}</span></span>
                    <span className="block text-xs text-[#5A5568] mt-0.5 truncate">{m.text}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1 text-xs text-[#6A6A7A]">{m.time}<span className="min-w-5 h-5 px-1.5 rounded-full bg-[#3578E5] text-white text-[11px] font-semibold leading-5 text-center">{m.count}</span></span>
                </button>
              ))}
            </div>
            <button onClick={onOpenMessages} className={`px-5 py-3.5 border-t border-[#F0EFF6] text-sm font-semibold text-[#3578E5] inline-flex items-center justify-center gap-1.5 hover:bg-[#F8F9FC] ${FOCUS}`}>Open all messages<ArrowRight className="w-4 h-4" /></button>
          </div>
        </section>
      </div>
    </div>
  );
}
