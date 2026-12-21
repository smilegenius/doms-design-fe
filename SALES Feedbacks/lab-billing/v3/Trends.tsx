import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, FileWarning, Layers, PoundSterling, Repeat2, ScanLine, Tag, Timer } from 'lucide-react';
import { hash, today } from '../format';
import { Pill, Seg } from '../ui';
import { overdueBy, type V3State } from './store';
import { Section, gbp } from './bits';

// ── Trends: three KPIs over a period the owner picks ─────────────────────────
// An owner checks in every few weeks, not every day. So every insights page
// starts with the same three numbers (work invoiced, cases, remake rate) for
// month to date, the last 2 months, the last quarter or the last year, each
// against the period before, a chart, and what drove the change.

export type Period = 'mtd' | '2m' | 'q' | 'y';
export const PERIODS: { value: Period; label: string }[] = [{ value: 'mtd', label: 'Month to date' }, { value: '2m', label: 'Last 2 months' }, { value: 'q', label: 'Last quarter' }, { value: 'y', label: 'Last year' }];

/** 26 months, oldest first; the last is this month (as a full-month projection). */
const N = 26;
export const MONTH_LABELS = (() => { const out: string[] = []; const d = new Date(); d.setDate(1); for (let k = N - 1; k >= 0; k--) { const x = new Date(d); x.setMonth(d.getMonth() - k); out.push(x.toLocaleDateString('en-GB', { month: 'short' })); } return out; })();
const dayFrac = () => { const t = new Date(today()); return t.getDate() / new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); };

export interface Series { rev: number[]; cases: number[]; remakes: number[] }
const wobble = (key: string, k: number, spread = 0.14) => 1 - spread / 2 + ((hash(`${key}${k}`) % 100) / 100) * spread;

/** One account's work, month by month. Riverside and Oakwood drop recently; the rest wander around their usual. */
export function accountSeries(id: string): Series {
  const base = id === 'acc-riverside' ? 4200 : id === 'acc-oakwood' ? 1500 : 900 + (hash(id) % 2600);
  const rev = Array.from({ length: N }, (_, k) => {
    let v = base * wobble(id, k) * (0.85 + k * 0.006);
    if (id === 'acc-riverside' && k >= 22) v *= [0.78, 0.62, 0.57, 0.55][k - 22];
    if (id === 'acc-oakwood' && k >= 22) v *= [0.76, 0.65, 0.6, 0.58][k - 22];
    if (id === 'acc-meadow' && k >= 20) v *= 1 + (k - 19) * 0.05;
    return Math.round(v);
  });
  const cases = rev.map(v => Math.max(1, Math.round(v / 168)));
  const remakes = cases.map((c, k) => c * (id === 'acc-riverside' && k >= 22 ? 0.07 : (0.018 + (hash(id) % 25) / 1000) * wobble(`${id}r`, k, 0.6)));
  return { rev, cases, remakes };
}
export function labSeries(s: V3State): Series {
  const accs = s.accounts.map(a => accountSeries(a.id));
  // Plus the ~40 smaller accounts not in the sandbox.
  const rev = Array.from({ length: N }, (_, k) => accs.reduce((n, a) => n + a.rev[k], 0) + Math.round(7800 * (0.82 + k * 0.012) * wobble('lab', k, 0.08)));
  const cases = rev.map(v => Math.round(v / 168));
  const remakes = Array.from({ length: N }, (_, k) => Math.round(cases[k] * 0.031 * wobble('labr', k, 0.4)));
  return { rev, cases, remakes };
}
/** One dentist's work. Dr Patel sends implant crowns every few days until October, then almost nothing. */
export function dentistSeries(accountId: string, name: string): Series {
  const key = `${accountId}${name}`;
  const base = name === 'Dr Patel' ? 1850 : 400 + (hash(key) % 1400);
  const rev = Array.from({ length: N }, (_, k) => {
    let v = base * wobble(key, k);
    if (name === 'Dr Patel' && k >= 22) v *= [0.55, 0.18, 0.04, 0][k - 22];
    if (name === 'Dr Ahmed' && k < 22) v = 0;
    if (name === 'Dr Iqbal' && k >= 22) v *= [0.76, 0.65, 0.6, 0.58][k - 22];
    return Math.round(v);
  });
  const cases = rev.map(v => (v ? Math.max(1, Math.round(v / 175)) : 0));
  // Expected remakes (fractional), so a small dentist's rate isn't rounded to nothing each month.
  const remakes = cases.map((c, k) => (name === 'Dr Patel' && (k === 22 || k === 23) ? 1 : c * (0.012 + (hash(key) % 40) / 1000) * wobble(`${key}r`, k, 0.8)));
  return { rev, cases, remakes };
}

function windows(p: Period) {
  switch (p) {
    case 'mtd': return { cur: [25, 25], prev: [24, 24], frac: dayFrac(), label: `this month to the ${new Date(today()).getDate()}th`, prevLabel: 'last month at the same point' };
    case '2m': return { cur: [23, 24], prev: [21, 22], frac: 1, label: 'the last 2 months', prevLabel: 'the 2 before' };
    case 'q': return { cur: [22, 24], prev: [19, 21], frac: 1, label: 'the last 3 months', prevLabel: 'the 3 before' };
    default: return { cur: [13, 24], prev: [1, 12], frac: 1, label: 'the last 12 months', prevLabel: 'the 12 before' };
  }
}
const sum = (a: number[], [x, y]: number[], f = 1) => a.slice(x, y + 1).reduce((n, v) => n + v, 0) * f;
export function kpis(sr: Series, p: Period) {
  const w = windows(p);
  const rev = sum(sr.rev, w.cur, w.frac), prevRev = sum(sr.rev, w.prev, w.frac);
  const cases = Math.round(sum(sr.cases, w.cur, w.frac)), prevCases = Math.round(sum(sr.cases, w.prev, w.frac));
  const rm = Math.round(sum(sr.remakes, w.cur, w.frac)), prm = Math.round(sum(sr.remakes, w.prev, w.frac));
  return { w, rev, prevRev, cases, prevCases, rate: cases ? (rm / cases) * 100 : 0, prevRate: prevCases ? (prm / prevCases) * 100 : 0, remakes: rm };
}
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : a ? 100 : 0);
const money = (n: number) => (Math.abs(n) >= 1000 ? `£${(n / 1000).toFixed(Math.abs(n) >= 100000 ? 0 : 1)}k` : gbp(n).replace('.00', ''));

export function usePeriod(initial: Period = 'q') { return useState<Period>(initial); }
export function PeriodPicker({ p, onChange }: { p: Period; onChange: (p: Period) => void }) {
  return <span data-tour="period-picker"><Seg value={p} onChange={onChange} options={PERIODS} /></span>;
}

export interface Driver { name: string; delta: number; note?: string; to?: string }

/** Three KPIs for the period against the one before, the months behind them, and what drove the change. */
export function TrendPanel({ title, sub, sr, p, onPeriod, drivers, tour = 'trends' }: { title: string; sub?: string; sr: Series; p: Period; onPeriod: (p: Period) => void; drivers?: Driver[]; tour?: string }) {
  const navigate = useNavigate();
  const k = kpis(sr, p);
  const tiles: { label: string; value: string; ch: number; good: boolean; help: string }[] = [
    { label: 'Work invoiced', value: money(k.rev), ch: pct(k.rev, k.prevRev), good: k.rev >= k.prevRev, help: `${money(k.prevRev)} in ${k.w.prevLabel}` },
    { label: 'Cases', value: String(k.cases), ch: pct(k.cases, k.prevCases), good: k.cases >= k.prevCases, help: `${k.prevCases} in ${k.w.prevLabel}` },
    { label: 'Remake rate', value: `${k.rate.toFixed(1)}%`, ch: k.rate - k.prevRate, good: k.rate <= k.prevRate, help: `${k.remakes} remakes · ${k.prevRate.toFixed(1)}% in ${k.w.prevLabel}` },
  ];
  // Chart: the period's months (with the months before for context when it's short), each beside the matching month of the period before.
  const span = k.w.cur[1] - k.w.cur[0] + 1;
  const from = p === 'y' ? 13 : Math.max(0, 25 - 6);
  const to = p === 'mtd' ? 25 : 24;
  const idx = Array.from({ length: to - from + 1 }, (_, j) => from + j);
  const val = (m: number) => (m === 25 ? sr.rev[25] * dayFrac() : sr.rev[m]);
  const ghost = (m: number) => (p === 'y' ? sr.rev[m - 12] : m === 25 ? sr.rev[24] * dayFrac() : sr.rev[m - span] ?? 0);
  const max = Math.max(...idx.map(m => Math.max(val(m), ghost(m))), 1);
  const inCur = (m: number) => m >= k.w.cur[0] && m <= k.w.cur[1];
  return (
    <Section tour={tour} title={title} sub={sub ?? `Compared with ${k.w.prevLabel}.`} right={<PeriodPicker p={p} onChange={onPeriod} />}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4">
        {tiles.map(t => (
          <div key={t.label} className="rounded-xl border border-[#E0E0E6] px-4 py-3">
            <p className="text-[11px] text-[#717182]">{t.label}, {k.w.label}</p>
            <p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{t.value}</p>
            <p className={`text-[11px] mt-0.5 font-medium ${Math.abs(t.ch) < 0.05 ? 'text-[#717182]' : t.good ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{Math.abs(t.ch) < 0.05 ? 'No change' : `${t.ch >= 0 ? '▲' : '▼'} ${Math.abs(t.ch).toFixed(t.label === 'Remake rate' ? 1 : 0)}${t.label === 'Remake rate' ? ' pts' : '%'}`} <span className="font-normal text-[#717182]">· {t.help}</span></p>
          </div>
        ))}
      </div>
      <div className="px-4">
        <div className="flex items-end gap-1.5 h-36">
          {idx.map(m => (
            <div key={m} className="flex-1 flex flex-col items-center gap-1 min-w-0" title={`${MONTH_LABELS[m]}${m === 25 ? ' (to date)' : ''}: ${gbp(val(m))} · comparison ${gbp(ghost(m))}`}>
              <div className="w-full flex items-end gap-0.5 h-28">
                <div className="flex-1 rounded-t bg-[#E6E4EE]" style={{ height: `${(ghost(m) / max) * 100}%` }} />
                <div className={`flex-1 rounded-t ${inCur(m) ? 'bg-[#4D8EF7]' : 'bg-[#BCD2FB]'}`} style={{ height: `${(val(m) / max) * 100}%` }} />
              </div>
              <span className={`text-[10px] ${inCur(m) ? 'text-[#030213] font-semibold' : 'text-[#A0A0B0]'}`}>{MONTH_LABELS[m]}{m === 25 ? '*' : ''}</span>
            </div>
          ))}
        </div>
        <p className="flex flex-wrap gap-4 text-[11px] text-[#717182] py-2"><span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#4D8EF7]" /> In the period</span><span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#E6E4EE]" /> {p === 'y' ? 'Same month a year before' : 'The period before'}</span>{p === 'mtd' && <span>* to date</span>}</p>
      </div>
      {drivers && drivers.length > 0 && (
        <div className="px-4 pb-4">
          <p className="text-xs font-semibold text-[#030213] mb-1.5">What changed most</p>
          <div className="grid sm:grid-cols-2 gap-x-6">
            {drivers.map(d => (
              <button key={d.name} disabled={!d.to} onClick={() => d.to && navigate(d.to)} className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F0EFF6] text-left text-xs enabled:hover:bg-[#F8F9FC]">
                <span className="min-w-0"><span className="font-medium text-[#030213]">{d.name}</span>{d.note && <span className="text-[#717182]"> · {d.note}</span>}</span>
                <span className={`tabular-nums font-medium whitespace-nowrap ${d.delta >= 0 ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{d.delta >= 0 ? '+' : '−'}{money(Math.abs(d.delta))}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Section>
  );
}

/** Change in work invoiced for a series over the period, against the period before. */
export const delta = (sr: Series, p: Period) => { const k = kpis(sr, p); return k.rev - k.prevRev; };
export const topDrivers = (list: Driver[], n = 6) => [...list].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, n);

// ── Possible reasons: every signal we can work out, with how and an example ──
export interface Reason { icon: typeof Repeat2; signal: string; how: string; finding: string; examples: string[]; applies: boolean }
export function reasonsFor(s: V3State, accountId: string, name: string): Reason[] {
  const patel = name === 'Dr Patel';
  const h = hash(name + accountId);
  const od = overdueBy(s, accountId);
  return [
    { icon: Repeat2, signal: 'Remakes', applies: patel,
      how: 'Remakes and adjustments on their cases in the last 90 days, against their own usual rate and the lab\'s (3.1%).',
      finding: patel ? '2 of his last 6 cases were remakes (33%), both for shade. His usual is 2%.' : `${1 + (h % 2)} remake in their last ${30 + (h % 20)} cases (${(100 * (1 + (h % 2)) / (30 + (h % 20))).toFixed(1)}%), in line with their usual.`,
      examples: patel ? ['CASE-2961 · implant crown UL6 · remade 21 Oct · reason: shade too light (A1 vs A2)', 'CASE-2978 · implant crown LR6 · remade 3 Nov · reason: shade, value too high'] : [`CASE-${3000 + (h % 90)} · zirconia crown · adjusted contact point, no charge`] },
    { icon: Clock, signal: 'Late delivery', applies: patel,
      how: 'Cases shipped after the date the dentist asked for, from the case\'s requested delivery date and its shipped date.',
      finding: patel ? '1 of his last 6 cases arrived 2 days late, the week before he went quiet.' : `All of their last ${8 + (h % 6)} cases went out on or before the requested date.`,
      examples: patel ? ['CASE-2983 · implant crown UR5 · due 7 Nov, shipped 9 Nov (2 days late) · mill queue'] : [`CASE-${3010 + (h % 80)} · due ${['12', '18', '24'][h % 3]} Nov, shipped a day early`] },
    { icon: Tag, signal: 'Price change', applies: false,
      how: 'Any change to the price of the items they usually order in the last 90 days, on the main list or their account\'s list.',
      finding: 'No price change on their usual items in the last 90 days.',
      examples: ['Implant crown (screw-retained): £320 since 1 Mar 2026 · Zirconia crown: £150 since 1 Mar 2026'] },
    { icon: PoundSterling, signal: 'Money', applies: od > 0 && !patel,
      how: 'Whether the account is overdue, over its limit, or has been chased lately: practices sometimes move work when they owe.',
      finding: od > 0 ? `${s.accounts.find(a => a.id === accountId)?.name} has ${gbp(od)} overdue.` : 'The account isn\'t overdue or near its limit; nobody has been chased.',
      examples: od > 0 ? ['Reminder sent with the statement on the 1st', 'Oldest overdue invoice: see the account'] : ['Last payment received on time, allocated in full'] },
    { icon: ScanLine, signal: 'Scanner', applies: false,
      how: 'Which scanner their scans come from, and whether scans from the practice stopped altogether (a new scanner can route work elsewhere).',
      finding: patel ? 'Same scanner (iTero). The practice is still sending iTero scans for Dr Okoro, so the connection is fine.' : 'Same scanner, scans arriving as usual.',
      examples: patel ? ['Last iTero scan from Dr Patel: 31 days ago · Last iTero scan from Riverside: 2 days ago (Dr Okoro)'] : ['Last scan 2 days ago, iTero'] },
    { icon: FileWarning, signal: 'Missing information', applies: false,
      how: 'Cases put on hold because the prescription was incomplete (no shade, no margin, missing scan), against their usual completeness.',
      finding: patel ? 'His cases stayed 96% complete; none were put on hold.' : `${92 + (h % 7)}% of their cases arrive complete.`,
      examples: patel ? ['No cases on hold in the last 90 days'] : [`CASE-${3020 + (h % 70)} · on hold 1 day: no shade, added by the practice`] },
    { icon: Timer, signal: 'Turnaround', applies: patel,
      how: 'Average working days from the scan arriving to shipping, against their usual and the lab\'s.',
      finding: patel ? 'His last 6 cases took 7.5 working days on average; he was used to 5.' : `${4 + (h % 3)} working days on average, as usual.`,
      examples: patel ? ['CASE-2983 · 9 working days (mill queue) · CASE-2978 · 8 working days (remake)'] : ['Fastest: 3 working days · slowest: 6'] },
    { icon: Layers, signal: 'What they send', applies: patel,
      how: 'Which services they stopped or started sending, month on month.',
      finding: patel ? 'Implant crowns went from about 11 a month to 1. Nothing else he sends changed.' : 'Their mix of services is unchanged.',
      examples: patel ? ['Implant crowns: Aug 12 · Sep 12 · Oct 7 · Nov 2 · this month 0'] : ['Mostly zirconia crowns, some models and guards'] },
  ];
}
export function ReasonsList({ reasons }: { reasons: Reason[] }) {
  const [open, setOpen] = useState<string | null>(reasons.find(r => r.applies)?.signal ?? null);
  const on = reasons.filter(r => r.applies).length;
  return (
    <>
      <p className="px-4 pt-3 text-[11px] text-[#717182]">{on ? `${on} of ${reasons.length} signals apply.` : `None of the ${reasons.length} signals apply: the change isn't about the lab's work.`} Every signal is worked out from data the lab already holds; open one to see how, and the example behind it.</p>
      <ul className="divide-y divide-[#F0EFF6]">
        {reasons.map(r => (
          <li key={r.signal}>
            <button onClick={() => setOpen(open === r.signal ? null : r.signal)} className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC]">
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${r.applies ? 'bg-[#FFF8E1] text-[#B45309]' : 'bg-[#F3F3F5] text-[#A0A0B0]'}`}><r.icon className="w-3.5 h-3.5" /></span>
              <span className="flex-1 min-w-0"><span className="text-xs font-semibold text-[#030213]">{r.signal} {r.applies ? <Pill tone="amber">Applies</Pill> : <Pill tone="gray">No</Pill>}</span><span className="block text-xs text-[#5A5568] mt-0.5">{r.finding}</span></span>
              <span className="text-[11px] font-semibold text-[#4D8EF7]">{open === r.signal ? 'Hide' : 'How and example'}</span>
            </button>
            {open === r.signal && (
              <div className="ml-14 mr-4 mb-3 px-3 py-2.5 rounded-lg bg-[#F8F9FC] border border-[#F0EFF6] text-[11px] text-[#5A5568] space-y-1.5">
                <p><span className="font-semibold text-[#030213]">How we work it out: </span>{r.how}</p>
                <div><p className="font-semibold text-[#030213]">Example from their cases</p><ul className="list-disc ml-4 mt-0.5 space-y-0.5">{r.examples.map(e => <li key={e}>{e}</li>)}</ul></div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
