import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BellRing, Clock, Download, FileWarning, Layers, PhoneCall, PoundSterling, Repeat2, Tag } from 'lucide-react';
import type { LabState } from '../model';
import { addNote, useLab, useViewer } from '../store';
import { canSee, fmtD, gbp, invTotal, isOverdue, overdueBy, owedBy } from '../engine';
import { btn, btnPrimary, downloadCsv, Empty, inputSm, PageTitle, Panel, Pill, Seg, Tabs, td, th, url, Warn } from '../kit';
import { accountNo, type Health, type InsightsData } from './compat';
import { insightsFor, monthLabel } from './insightsData';

// ── Insights (borrowed from V0): who to call and why, trends over a period
// you pick, what moved the number, a drill-down to the dentist, the possible
// reasons that are actually true, and a note so the next person sees the call.
// Plus the release-1 reports, each exportable as CSV. Billing roles only.

type Period = 'mtd' | '2m' | 'q' | 'y';
const PERIODS: { value: Period; label: string }[] = [{ value: 'mtd', label: 'This month' }, { value: '2m', label: 'Last 2 months' }, { value: 'q', label: 'Last quarter' }, { value: 'y', label: 'Last year' }];
/** 12 buckets, oldest first; index 11 is this month (to date). Windows are [from, to] indexes. */
function windows(p: Period) {
  switch (p) {
    case 'mtd': return { cur: [11, 11], prev: [10, 10], label: 'this month so far', prevLabel: 'last month' };
    case '2m': return { cur: [9, 10], prev: [7, 8], label: 'the last 2 full months', prevLabel: 'the 2 before' };
    case 'q': return { cur: [8, 10], prev: [5, 7], label: 'the last 3 full months', prevLabel: 'the 3 before' };
    default: return { cur: [0, 11], prev: [0, 0], label: 'the last 12 months', prevLabel: '' };
  }
}
const sum = (a: number[] | undefined, [x, y]: number[]) => (a ?? []).slice(x, y + 1).reduce((n, v) => n + v, 0);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : a ? 100 : 0);
const short = (n: number) => (Math.abs(n) >= 1000 ? `£${(n / 1000).toFixed(1)}k` : gbp(n).replace('.00', ''));
const usualOf = (a: number[]) => a.slice(0, 8).reduce((n, v) => n + v, 0) / 8;
const HEALTH: Record<Health, 'green' | 'gray' | 'amber' | 'red' | 'blue'> = { Growing: 'green', Steady: 'gray', Slowing: 'amber', 'Gone quiet': 'red', New: 'blue' };
export function HealthChip({ h, overdue }: { h: Health; overdue?: number }) {
  if (overdue && overdue > 0 && h !== 'Gone quiet') return <span className="inline-flex gap-1"><Pill tone={HEALTH[h]}>{h}</Pill><Pill tone="red">Overdue</Pill></span>;
  return <Pill tone={HEALTH[h]}>{h}</Pill>;
}
interface Driver { name: string; delta: number; note?: string; to?: string }

function TrendPanel({ title, sub, income, cases, remakeRate, p, onPeriod, drivers, tour = 'insights-trend', months }: { title: string; sub?: string; income: number[]; cases?: number[]; remakeRate?: number; p: Period; onPeriod: (p: Period) => void; drivers?: Driver[]; tour?: string; months: string[] }) {
  const navigate = useNavigate();
  const w = windows(p);
  const yr = p === 'y';
  const rev = sum(income, w.cur), prevRev = yr ? 0 : sum(income, w.prev);
  const cs = sum(cases, w.cur), prevCs = yr ? 0 : sum(cases, w.prev);
  const tiles = [
    { label: 'Work invoiced', value: short(rev), ch: yr ? null : pct(rev, prevRev), good: rev >= prevRev, help: yr ? `Usual month about ${short(usualOf(income))}` : `${short(prevRev)} in ${w.prevLabel}` },
    ...(cases ? [{ label: 'Cases', value: String(cs), ch: yr ? null : pct(cs, prevCs), good: cs >= prevCs, help: yr ? `About ${Math.round(cs / 12)} a month` : `${prevCs} in ${w.prevLabel}` }] : []),
    ...(remakeRate != null ? [{ label: 'Remake rate', value: `${remakeRate.toFixed(1)}%`, ch: null, good: remakeRate <= 3.1, help: 'Last 90 days · lab usual 3.1%' }] : []),
  ];
  const max = Math.max(...income, 1);
  const inCur = (k: number) => k >= w.cur[0] && k <= w.cur[1];
  return (
    <Panel tour={tour} title={title} sub={sub ?? `${w.label[0].toUpperCase()}${w.label.slice(1)}${yr ? '' : `, against ${w.prevLabel}`}.`} right={<span data-tour="period-picker"><Seg value={p} onChange={onPeriod} options={PERIODS} /></span>}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4">
        {tiles.map(t => (
          <div key={t.label} className="rounded-xl border border-[#E0E0E6] px-4 py-3">
            <p className="text-[11px] text-[#717182]">{t.label}, {w.label}</p>
            <p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{t.value}</p>
            {t.ch != null && <p className={`text-[11px] mt-0.5 font-medium ${Math.abs(t.ch) < 0.5 ? 'text-[#717182]' : t.good ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{Math.abs(t.ch) < 0.5 ? 'No change' : `${t.ch >= 0 ? '▲' : '▼'} ${Math.abs(t.ch).toFixed(0)}%`}</p>}
            <p className="text-[11px] text-[#A0A0B0] mt-0.5">{t.help}</p>
          </div>
        ))}
      </div>
      <div className="px-4">
        <div className="flex items-end gap-1 h-32">
          {income.map((v, k) => (
            <div key={k} className="flex-1 flex flex-col items-center gap-1 min-w-0" title={`${monthLabel(months[k])}${k === 11 ? ' (to date)' : ''}: ${gbp(v)}`}>
              <div className={`w-full rounded-t ${inCur(k) ? 'bg-[#4D8EF7]' : 'bg-[#BCD2FB]'}`} style={{ height: `${Math.max(2, (v / max) * 100)}px` }} />
              <span className={`text-[9px] sm:text-[10px] ${inCur(k) ? 'text-[#030213] font-semibold' : 'text-[#A0A0B0]'}`}>{monthLabel(months[k]).slice(0, 3)}{k === 11 ? '*' : ''}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[#717182] py-2">Dark bars are the period. * this month so far.</p>
      </div>
      {drivers && drivers.length > 0 && !yr && (
        <div className="px-4 pb-4">
          <p className="text-xs font-semibold text-[#030213] mb-1.5">What changed most</p>
          <div className="grid sm:grid-cols-2 gap-x-6">
            {drivers.map(d => (
              <button key={d.name} disabled={!d.to} onClick={() => d.to && navigate(d.to)} className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F0EFF6] text-left text-xs enabled:hover:bg-[#F8F9FC]">
                <span className="min-w-0"><span className="font-medium text-[#030213]">{d.name}</span>{d.note && <span className="text-[#717182]"> · {d.note}</span>}</span>
                <span className={`tabular-nums font-medium whitespace-nowrap ${d.delta >= 0 ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{d.delta >= 0 ? '+' : '−'}{short(Math.abs(d.delta))}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}
const deltaOf = (a: number[], p: Period) => { const w = windows(p); return sum(a, w.cur) - sum(a, w.prev); };
const topDrivers = (list: Driver[], n = 6) => [...list].filter(d => Math.abs(d.delta) >= 1).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, n);

// ── Who to call: ranked by money at risk each month ──
function callList(l: LabState, d: InsightsData) {
  const out: { id: string; kind: 'practice' | 'dentist'; name: string; why: string; risk: number; to: string; h: Health; overdue: number }[] = [];
  for (const dn of d.dentists) {
    if (dn.health !== 'Gone quiet' && dn.health !== 'Slowing') continue;
    const usual = usualOf(dn.income); const risk = Math.max(0, usual - (dn.income[10] ?? 0));
    const pr = d.practices.find(p => p.id === dn.practiceId)?.name ?? '';
    out.push({ id: dn.id, kind: 'dentist', name: `${dn.name} at ${pr}`, why: dn.health === 'Gone quiet' ? `No case for ${dn.lastCaseDays} days; usually sends ${dn.usual}` : `Sending less than usual for 3 months`, risk, to: url.insightsDentist(dn.id), h: dn.health, overdue: 0 });
  }
  for (const p of d.practices) {
    if (p.health !== 'Slowing' && !(p.overdue > 0 && p.health !== 'Steady')) continue;
    const usual = usualOf(p.income); const risk = Math.max(0, usual - (p.income[10] ?? 0)) + p.overdue / 3;
    const reason = [p.health === 'Slowing' ? 'work down for 3 months' : '', p.overdue > 0 ? `${gbp(p.overdue)} overdue` : ''].filter(Boolean).join(' and ');
    out.push({ id: p.id, kind: 'practice', name: p.name, why: reason[0].toUpperCase() + reason.slice(1), risk, to: url.insightsPractice(p.id), h: p.health, overdue: p.overdue });
  }
  void l;
  return out.sort((a, b) => b.risk - a.risk).slice(0, 5);
}

// ── Possible reasons: only signals that are true, each with how and an example ──
interface Reason { icon: typeof Repeat2; signal: string; applies: boolean; finding: string; how: string; examples: string[] }
function reasonsFor(l: LabState, d: InsightsData, dentistId: string): Reason[] {
  const dn = d.dentists.find(x => x.id === dentistId); if (!dn) return [];
  const pr = l.practices.find(p => p.id === dn.practiceId);
  const theirCases = l.cases.filter(c => c.dentistId === dentistId);
  const remakes = theirCases.flatMap(c => c.lines.filter(x => x.why.source === 'remake').map(x => `${c.caseNo} · ${x.desc} · ${x.why.label}`));
  const rate = dn.remakeRate ?? 0;
  const od = pr ? overdueBy(l, { type: 'practice', id: pr.id }) : 0;
  const late = theirCases.filter(c => c.due && c.lines.some(x => x.status === 'Shipped' || x.status === 'Delivered') && c.timeline.some(t => /shipped/i.test(t.text) && c.due && t.at.slice(0, 10) > c.due));
  const prodSeries = d.products.filter(p => p.units[8] > 0 && p.units[10] < p.units[8] * 0.6).slice(0, 1);
  const quiet = dn.health === 'Gone quiet' || dn.health === 'Slowing';
  return [
    { icon: Repeat2, signal: 'Remakes', applies: rate > 5, how: 'Remakes and adjustments on their cases in the last 90 days, against their own usual and the lab’s (3.1%).', finding: rate > 5 ? `${dn.remakes ?? 0} of their recent cases were remakes (${rate.toFixed(1)}%). The lab’s usual is 3.1%.` : `Remake rate ${rate.toFixed(1)}%, in line with the lab.`, examples: remakes.length ? remakes.slice(0, 3) : ['No remakes on their cases in the sandbox month'] },
    { icon: Clock, signal: 'Late delivery', applies: late.length > 0, how: 'Cases shipped after the date the dentist asked for.', finding: late.length ? `${late.length} of their cases went out after the date they asked for.` : 'Their cases went out on or before the date they asked for.', examples: late.length ? late.slice(0, 2).map(c => `${c.caseNo} · due ${fmtD(c.due!)}`) : ['Nothing late this month'] },
    { icon: Tag, signal: 'Price change', applies: false, how: 'A change to the price of what they usually order in the last 90 days, on the main list or their account’s list or band.', finding: 'No price change on their usual items in the last 90 days.', examples: [`${pr?.name ?? 'Their practice'} is on ${l.lists.find(x => x.appliesTo?.includes(pr?.id ?? '-'))?.name ?? 'the main list'}`] },
    { icon: PoundSterling, signal: 'Money', applies: od > 0, how: 'Whether the account is overdue, over its limit or was chased lately: practices sometimes move work when they owe.', finding: od > 0 ? `${pr?.name} has ${gbp(od)} overdue${pr?.onStop ? ' and is on stop' : ''}.` : 'The account isn’t overdue; nobody has been chased.', examples: od > 0 ? ['Reminder went with the statement', 'Open the account to see the oldest overdue invoice'] : ['Last payment allocated in full'] },
    { icon: FileWarning, signal: 'Missing information', applies: theirCases.some(c => c.questions.some(q => !q.answer)), how: 'Cases that waited on a question (which product, NHS or private).', finding: theirCases.some(c => c.questions.some(q => !q.answer)) ? 'One of their cases is waiting on a question.' : 'Their cases arrive complete.', examples: theirCases.filter(c => c.questions.length).slice(0, 2).map(c => `${c.caseNo} · ${c.questions[0].text}`).concat(theirCases.some(c => c.questions.length) ? [] : ['No questions this month']) },
    { icon: Layers, signal: 'What they send', applies: quiet && prodSeries.length > 0, how: 'Which services they stopped or started sending, month on month.', finding: quiet && prodSeries.length ? `${prodSeries[0].name} dropped from ${prodSeries[0].units[8]} to ${prodSeries[0].units[10]} a month across the lab.` : 'Their mix of services is unchanged.', examples: [`Usually: ${dn.usual}`, `Last case ${dn.lastCaseDays} days ago`] },
  ];
}
function ReasonsList({ reasons }: { reasons: Reason[] }) {
  const [open, setOpen] = useState<string | null>(reasons.find(r => r.applies)?.signal ?? null);
  const on = reasons.filter(r => r.applies).length;
  return (
    <>
      <p className="px-4 pt-3 text-[11px] text-[#717182]">{on ? `${on} of ${reasons.length} signals apply.` : `None of the ${reasons.length} signals apply: the change isn’t about the lab’s work.`} Each one is worked out from data the lab already holds.</p>
      <ul className="divide-y divide-[#F0EFF6]">
        {reasons.map(r => (
          <li key={r.signal}>
            <button onClick={() => setOpen(open === r.signal ? null : r.signal)} className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC]">
              <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${r.applies ? 'bg-[#FFF8E1] text-[#B45309]' : 'bg-[#F3F3F5] text-[#A0A0B0]'}`}><r.icon className="w-3.5 h-3.5" /></span>
              <span className="flex-1 min-w-0"><span className="text-xs font-semibold text-[#030213]">{r.signal} {r.applies ? <Pill tone="amber">Applies</Pill> : <Pill tone="gray">No</Pill>}</span><span className="block text-xs text-[#5A5568] mt-0.5">{r.finding}</span></span>
              <span className="text-[11px] font-semibold text-[#4D8EF7] whitespace-nowrap">{open === r.signal ? 'Hide' : 'How'}</span>
            </button>
            {open === r.signal && (
              <div className="ml-14 mr-4 mb-3 px-3 py-2.5 rounded-lg bg-[#F8F9FC] border border-[#F0EFF6] text-[11px] text-[#5A5568] space-y-1.5">
                <p><span className="font-semibold text-[#030213]">How we work it out: </span>{r.how}</p>
                <div><p className="font-semibold text-[#030213]">From their cases</p><ul className="list-disc ml-4 mt-0.5 space-y-0.5">{r.examples.map(e => <li key={e}>{e}</li>)}</ul></div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Notes({ l, practiceId, prefix }: { l: LabState; practiceId: string; prefix?: string }) {
  const [text, setText] = useState('');
  const [remind, setRemind] = useState(true);
  const [saved, setSaved] = useState<string | null>(null);
  const notes = l.notes.filter(n => n.practiceId === practiceId).slice().reverse();
  const inTwoWeeks = (() => { const d = new Date(`${l.today}T12:00:00`); d.setDate(d.getDate() + 14); return d.toISOString().slice(0, 10); })();
  return (
    <Panel tour="add-note" title="Notes and calls" sub="Saved on the account, so the next person to open it sees the call.">
      <div className="flex flex-wrap items-center gap-2 p-4">
        <input value={text} onChange={e => setText(e.target.value)} placeholder="e.g. Called, shade issue, sending a shade guide" className={`${inputSm} flex-1 min-w-[200px]`} />
        <label className="inline-flex items-center gap-1.5 text-xs text-[#5A5568]"><input type="checkbox" checked={remind} onChange={e => setRemind(e.target.checked)} className="accent-[#4D8EF7]" /><BellRing className="w-3.5 h-3.5" /> Remind me in 2 weeks</label>
        <button className={btnPrimary} disabled={!text.trim()} onClick={() => { addNote(practiceId, `${prefix ? `${prefix}: ` : ''}${text.trim()}`, remind ? inTwoWeeks : undefined); setSaved(remind ? `Saved. The reminder shows on Home on ${fmtD(inTwoWeeks)}.` : 'Saved on the account.'); setText(''); }}>Save note</button>
      </div>
      {saved && <p className="px-4 pb-2 text-[11px] text-[#2E7D32]">{saved}</p>}
      {notes.length > 0 && <ul className="divide-y divide-[#F0EFF6] border-t border-[#F0EFF6]">{notes.map((n, k) => <li key={k} className="px-4 py-2 text-xs"><span className="text-[#717182]">{fmtD(n.at)} · {n.by}</span> · {n.text}{n.remind && <span className="text-[#4D8EF7]"> · remind {fmtD(n.remind)}</span>}</li>)}</ul>}
    </Panel>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────
export default function Insights({ kind, id }: { kind?: 'practice' | 'dentist'; id?: string }) {
  const l = useLab(); const v = useViewer();
  const { search } = useLocation();
  const q = new URLSearchParams(search);
  const navigate = useNavigate();
  const [p, setP] = useState<Period>('q');
  const d = useMemo(() => insightsFor(l), [l]);
  if (!canSee(v, 'customerMoney')) return <Warn>Insights is for Admin and Accounts.</Warn>;
  if (kind === 'practice' && id) return <PracticeView l={l} d={d} id={id} p={p} setP={setP} />;
  if (kind === 'dentist' && id) return <DentistView l={l} d={d} id={id} p={p} setP={setP} />;
  const tab = q.get('tab') === 'reports' ? 'reports' : 'overview';
  const view = (q.get('view') as 'lab' | 'practices' | 'dentists' | null) ?? 'lab';
  const go = (params: Record<string, string | null>) => { const n = new URLSearchParams(search); Object.entries(params).forEach(([k, x]) => (x == null ? n.delete(k) : n.set(k, x))); navigate(`${url.insights()}${n.toString() ? `?${n}` : ''}`); };
  return (
    <div className="space-y-4 max-w-6xl">
      <PageTitle title="Insights" sub="Who to call and why, how the lab is trending, and the reports you export. Built from the lab’s invoices and cases." />
      <Tabs value={tab} onChange={t => go({ tab: t === 'reports' ? 'reports' : null, report: null })} options={[{ value: 'overview', label: 'Overview' }, { value: 'reports', label: 'Reports', count: REPORTS.length }]} />
      {tab === 'reports' ? <Reports l={l} d={d} report={q.get('report')} onPick={k => go({ report: k })} /> : (
        <>
          <span data-tour="insights-view" className="inline-block"><Seg value={view} onChange={x => go({ view: x === 'lab' ? null : x })} options={[{ value: 'lab', label: 'Whole lab' }, { value: 'practices', label: 'Practices' }, { value: 'dentists', label: 'Dentists' }]} /></span>
          {view === 'lab' && <LabView l={l} d={d} p={p} setP={setP} />}
          {view === 'practices' && <Directory l={l} d={d} level="practices" />}
          {view === 'dentists' && <Directory l={l} d={d} level="dentists" />}
        </>
      )}
    </div>
  );
}

function LabView({ l, d, p, setP }: { l: LabState; d: InsightsData; p: Period; setP: (p: Period) => void }) {
  const navigate = useNavigate();
  const calls = callList(l, d);
  const drivers = topDrivers(d.practices.map(x => ({ name: x.name, delta: deltaOf(x.income, p), note: x.health !== 'Steady' ? x.health.toLowerCase() : undefined, to: url.insightsPractice(x.id) })));
  const total = d.aged.current + d.aged.d30 + d.aged.d60 + d.aged.d90;
  return (
    <>
      <TrendPanel title="Lab growth" months={d.months} income={d.lab.income} cases={d.lab.cases} remakeRate={3.1} p={p} onPeriod={setP} drivers={drivers} />
      <Panel tour="insights-call" title="Who to call this week, and why" sub="Ranked by money at risk each month. Open one to see what changed and the possible reasons.">
        {calls.length ? (
          <ul className="divide-y divide-[#F0EFF6]">
            {calls.map(c => (
              <li key={c.id} data-tour={`call-${c.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="w-8 h-8 rounded-lg bg-[#FFF8E1] text-[#B45309] flex items-center justify-center"><PhoneCall className="w-4 h-4" /></span>
                <div className="flex-1 min-w-[180px]"><p className="text-sm font-medium text-[#030213]">{c.name} <HealthChip h={c.h} overdue={c.overdue} /></p><p className="text-xs text-[#717182]">{c.why} · about <span className="font-medium text-[#030213]">{short(c.risk)}</span> a month at risk</p></div>
                <button className={btn} onClick={() => navigate(c.to)}>Open <ArrowRight className="w-3 h-3" /></button>
              </li>
            ))}
          </ul>
        ) : <Empty>Nobody to call: every account is sending as usual.</Empty>}
      </Panel>
      <div className="grid md:grid-cols-2 gap-4">
        <Panel title="Money owed, by age" sub="Open invoices and opening balances, by days past due." right={<button className={btn} onClick={() => navigate(url.report('aged'))}>Report</button>}>
          <div className="p-4 space-y-2">
            {([['Not due yet', d.aged.current, 'bg-[#4D8EF7]'], ['1–30 days late', d.aged.d30, 'bg-[#F59E0B]'], ['31–60 days late', d.aged.d60, 'bg-[#F97316]'], ['Over 60 days late', d.aged.d90, 'bg-[#C62828]']] as const).map(([label, n, c]) => (
              <div key={label} className="text-xs"><div className="flex justify-between"><span className="text-[#5A5568]">{label}</span><span className="tabular-nums font-semibold">{gbp(n)}</span></div><div className="h-1.5 rounded bg-[#F0EFF6] mt-1"><div className={`h-1.5 rounded ${c}`} style={{ width: `${total ? (n / total) * 100 : 0}%` }} /></div></div>
            ))}
          </div>
        </Panel>
        <Panel title="This month, by account" sub="Work so far this month against each account’s usual month.">
          <div className="overflow-x-auto"><table className="w-full">
            <thead><tr><th className={th}>Account</th><th className={`${th} text-right`}>This month</th><th className={`${th} text-right`}>Usual</th><th className={th}>Health</th></tr></thead>
            <tbody>{[...d.practices].sort((a, b) => b.income[11] - a.income[11]).slice(0, 8).map(x => (
              <tr key={x.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.insightsPractice(x.id))}><td className={`${td} font-medium`}>{x.name}</td><td className={`${td} text-right tabular-nums`}>{short(x.income[11])}</td><td className={`${td} text-right tabular-nums text-[#717182]`}>{short(usualOf(x.income))}</td><td className={td}><HealthChip h={x.health} overdue={x.overdue} /></td></tr>
            ))}</tbody>
          </table></div>
        </Panel>
      </div>
    </>
  );
}

function Directory({ l, d, level }: { l: LabState; d: InsightsData; level: 'practices' | 'dentists' }) {
  const navigate = useNavigate();
  const [f, setF] = useState<'all' | Health>('all');
  const [qq, setQ] = useState('');
  const rows = level === 'practices'
    ? d.practices.map(x => ({ id: x.id, name: x.name, sub: accountNo(l.practices.find(p => p.id === x.id)) ?? '', h: x.health, last: x.lastCaseDays, month: x.income[11], usual: usualOf(x.income), owed: x.owed, overdue: x.overdue, to: url.insightsPractice(x.id) }))
    : d.dentists.map(x => ({ id: x.id, name: x.name, sub: d.practices.find(p => p.id === x.practiceId)?.name ?? '', h: x.health, last: x.lastCaseDays, month: x.income[11], usual: usualOf(x.income), owed: 0, overdue: 0, to: url.insightsDentist(x.id) }));
  const counts = rows.reduce<Record<string, number>>((m, r) => { m[r.h] = (m[r.h] ?? 0) + 1; return m; }, {});
  const shown = rows.filter(r => (f === 'all' || r.h === f) && (!qq || `${r.name} ${r.sub}`.toLowerCase().includes(qq.toLowerCase())));
  return (
    <Panel title={level === 'practices' ? 'Every practice' : 'Every dentist'} sub="Each against its own usual month. Click one to drill down."
      right={<><input value={qq} onChange={e => setQ(e.target.value)} placeholder="Search" className={`${inputSm} w-36`} /></>}>
      <div className="flex flex-wrap gap-1.5 px-4 pt-3">
        {(['all', 'Gone quiet', 'Slowing', 'New', 'Growing', 'Steady'] as const).map(h => <button key={h} onClick={() => setF(h)} className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${f === h ? 'bg-[#030213] text-white border-[#030213]' : 'border-[#E0E0E6] text-[#5A5568]'}`}>{h === 'all' ? `All ${rows.length}` : `${h} ${counts[h] ?? 0}`}</button>)}
      </div>
      <div className="overflow-x-auto mt-2"><table className="w-full min-w-[560px]">
        <thead><tr><th className={th}>{level === 'practices' ? 'Practice' : 'Dentist'}</th><th className={th}>Health</th><th className={th}>Last case</th><th className={`${th} text-right`}>This month</th><th className={`${th} text-right`}>Usual</th>{level === 'practices' && <th className={`${th} text-right`}>Owed</th>}</tr></thead>
        <tbody>{shown.map(r => (
          <tr key={r.id} data-tour={`${level === 'practices' ? 'practice' : 'dentist'}-${r.id}`} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(r.to)}>
            <td className={`${td} font-medium`}>{r.name}<span className="block text-[11px] font-normal text-[#A0A0B0]">{r.sub}</span></td>
            <td className={td}><HealthChip h={r.h} overdue={r.overdue} /></td>
            <td className={`${td} ${r.last > 14 ? 'text-[#C62828] font-medium' : 'text-[#5A5568]'}`}>{r.last} days ago</td>
            <td className={`${td} text-right tabular-nums`}>{short(r.month)}</td><td className={`${td} text-right tabular-nums text-[#717182]`}>{short(r.usual)}</td>
            {level === 'practices' && <td className={`${td} text-right tabular-nums`}>{gbp(r.owed)}{r.overdue > 0 && <span className="block text-[11px] text-[#C62828]">{gbp(r.overdue)} overdue</span>}</td>}
          </tr>
        ))}</tbody>
      </table></div>
    </Panel>
  );
}

function PracticeView({ l, d, id, p, setP }: { l: LabState; d: InsightsData; id: string; p: Period; setP: (p: Period) => void }) {
  const navigate = useNavigate();
  const x = d.practices.find(y => y.id === id);
  if (!x) return <Warn action={{ label: 'Back to Insights', onClick: () => navigate(url.insights()) }}>No practice {id} in this lab.</Warn>;
  const ds = d.dentists.filter(y => y.practiceId === id);
  const pr = l.practices.find(y => y.id === id);
  return (
    <div className="space-y-4 max-w-5xl">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.insights())}><ArrowLeft className="w-3.5 h-3.5" /> Insights</button>
      <PageTitle title={x.name}
        sub={`${accountNo(pr) ? `Account ${accountNo(pr)} · ` : ''}Usually about ${short(usualOf(x.income))} a month · ${short(x.income[11])} so far this month · owes ${gbp(x.owed)}${x.overdue ? `, ${gbp(x.overdue)} overdue` : ''}`}
        right={<><HealthChip h={x.health} overdue={x.overdue} /><button className={btn} onClick={() => navigate(url.customer(id))}>Account and invoices</button></>} />
      {x.reasons.length > 0 && <Warn tone={x.overdue ? 'red' : 'amber'} action={x.overdue ? { label: 'Open the account', onClick: () => navigate(url.customer(id)) } : undefined}>{x.reasons.join(' · ')}</Warn>}
      <TrendPanel title="Trend" sub={`${x.name}, against the period before.`} months={d.months} income={x.income} cases={x.cases} p={p} onPeriod={setP}
        drivers={topDrivers(ds.map(y => ({ name: y.name, delta: deltaOf(y.income, p), note: y.health !== 'Steady' ? y.health.toLowerCase() : undefined, to: url.insightsDentist(y.id) })))} />
      <Panel tour="dentists" title="Dentists" sub="Each dentist against their own usual rhythm.">
        {ds.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px]">
          <thead><tr><th className={th}>Dentist</th><th className={th}>Health</th><th className={th}>Last case</th><th className={th}>Usually</th><th className={`${th} text-right`}>This month</th></tr></thead>
          <tbody>{ds.map(y => (
            <tr key={y.id} data-tour={`dentist-${y.id}`} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.insightsDentist(y.id))}>
              <td className={`${td} font-medium`}>{y.name}</td><td className={td}><HealthChip h={y.health} /></td>
              <td className={`${td} ${y.lastCaseDays > 14 ? 'text-[#C62828] font-medium' : 'text-[#5A5568]'}`}>{y.lastCaseDays} days ago</td><td className={`${td} text-[#5A5568]`}>{y.usual}</td><td className={`${td} text-right tabular-nums`}>{short(y.income[11])}</td>
            </tr>))}</tbody>
        </table></div> : <Empty>No dentists linked to this practice.</Empty>}
      </Panel>
      <Notes l={l} practiceId={id} />
    </div>
  );
}

function DentistView({ l, d, id, p, setP }: { l: LabState; d: InsightsData; id: string; p: Period; setP: (p: Period) => void }) {
  const navigate = useNavigate();
  const x = d.dentists.find(y => y.id === id);
  if (!x) return <Warn action={{ label: 'Back to Insights', onClick: () => navigate(url.insights('dentists')) }}>No dentist {id} in this lab.</Warn>;
  const pr = d.practices.find(y => y.id === x.practiceId);
  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex flex-wrap gap-4">
        <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.insightsPractice(x.practiceId))}><ArrowLeft className="w-3.5 h-3.5" /> {pr?.name}</button>
        <button className="text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.insights('dentists'))}>All dentists</button>
      </div>
      <PageTitle title={x.name} sub={`${pr?.name} · last case ${x.lastCaseDays} days ago; usually sends ${x.usual}`} right={<><HealthChip h={x.health} /><button className={btn} onClick={() => navigate(url.dentist(id))}>Dentist page</button></>} />
      {x.reasons.length > 0 && <Warn tone={x.health === 'Gone quiet' ? 'red' : 'amber'}>{x.reasons.join(' · ')}</Warn>}
      <TrendPanel title="Trend" sub={`${x.name}, against the period before.`} months={d.months} income={x.income} cases={x.cases} remakeRate={x.remakeRate} p={p} onPeriod={setP} />
      <Panel tour="reasons" title="Possible reasons" sub="Plain facts with their evidence, only where they’re true. You decide what to say on the call."><ReasonsList reasons={reasonsFor(l, d, id)} /></Panel>
      <Notes l={l} practiceId={x.practiceId} prefix={x.name} />
    </div>
  );
}

// ── Reports (release 1): each a table with Export CSV ────────────────────────
const REPORTS: { key: string; title: string; sub: string }[] = [
  { key: 'biggest', title: 'Biggest clients', sub: 'Work invoiced in the last 12 months, biggest first.' },
  { key: 'mom', title: 'Month-on-month by account', sub: 'Each account, the last 6 months side by side.' },
  { key: 'dentists', title: 'Dentists within a practice', sub: 'Every dentist at one practice, this month against their usual.' },
  { key: 'dentist-history', title: '12-month history per dentist', sub: 'Each dentist, month by month.' },
  { key: 'mix', title: 'Product mix', sub: 'Units and income by product, last 3 months.' },
  { key: 'billing', title: 'Billing per customer', sub: 'Invoiced last month and this month so far, paid and owed, per payer.' },
  { key: 'aged', title: 'Aged debt', sub: 'What each account owes, by days past due.' },
  { key: 'quiet', title: 'Gone quiet and lost customers', sub: 'Accounts and dentists sending far less than usual, or nothing.' },
  { key: 'remakes', title: 'Remakes by dentist', sub: 'Remake rate in the last 90 days.' },
  { key: 'summary', title: 'Lab summary', sub: 'The lab’s month: work, cases, money in and owed.' },
];
type Rows = (string | number)[][];
function reportRows(l: LabState, d: InsightsData, key: string, practiceId: string): Rows {
  const m = d.months.map(monthLabel);
  const money = (n: number) => Math.round(n * 100) / 100;
  switch (key) {
    case 'biggest': return [['Account', 'Account no.', 'Last 12 months', 'Usual month', 'Health'], ...[...d.practices].sort((a, b) => sum(b.income, [0, 11]) - sum(a.income, [0, 11])).map(x => [x.name, accountNo(l.practices.find(p => p.id === x.id)) ?? '', money(sum(x.income, [0, 11])), money(usualOf(x.income)), x.health])];
    case 'mom': return [['Account', ...m.slice(6)], ...d.practices.map(x => [x.name, ...x.income.slice(6).map(money)])];
    case 'dentists': return [['Dentist', 'Health', 'Last case (days)', 'Usually', 'This month', 'Usual month'], ...d.dentists.filter(x => x.practiceId === practiceId).map(x => [x.name, x.health, x.lastCaseDays, x.usual, money(x.income[11]), money(usualOf(x.income))])];
    case 'dentist-history': return [['Dentist', 'Practice', ...m], ...d.dentists.map(x => [x.name, d.practices.find(p => p.id === x.practiceId)?.name ?? '', ...x.income.map(money)])];
    case 'mix': return [['Product', 'Discipline', 'Units (3 months)', 'Income (3 months)', 'Change on 3 before'], ...[...d.products].sort((a, b) => sum(b.income, [8, 10]) - sum(a.income, [8, 10])).map(x => [x.name, x.discipline, sum(x.units, [8, 10]), money(sum(x.income, [8, 10])), `${pct(sum(x.income, [8, 10]), sum(x.income, [5, 7])).toFixed(0)}%`])];
    case 'billing': {
      // This month and last month, so the report is useful early in a month too.
      const ym = l.today.slice(0, 7); const [y, mo] = ym.split('-').map(Number); const prev = `${mo === 1 ? y - 1 : y}-${String(mo === 1 ? 12 : mo - 1).padStart(2, '0')}`;
      const by: Record<string, { name: string; acc: string; last: number; cur: number; paid: number; payer: { type: 'practice' | 'dentist' | 'group'; id: string } }> = {};
      for (const i of l.invoices) {
        if (!i.number || i.status === 'void' || !i.issuedAt) continue; const im = i.issuedAt.slice(0, 7); if (im !== ym && im !== prev) continue;
        const k = `${i.payer.type}:${i.payer.id}`; const who = i.payer.type === 'dentist' ? l.dentists.find(x => x.id === i.payer.id) : l.practices.find(x => x.id === i.payer.id);
        by[k] ??= { name: who?.name ?? l.groups.find(g => g.id === i.payer.id)?.name ?? i.payer.id, acc: accountNo(who) ?? '', last: 0, cur: 0, paid: 0, payer: i.payer };
        if (im === ym) by[k].cur += invTotal(l, i); else by[k].last += invTotal(l, i); by[k].paid += i.paid;
      }
      return [['Payer', 'Account no.', `Invoiced ${monthLabel(prev)}`, `Invoiced ${monthLabel(ym)} so far`, 'Paid on these', 'Owed now'], ...Object.values(by).sort((a, b) => b.last + b.cur - a.last - a.cur).map(x => [x.name, x.acc, money(x.last), money(x.cur), money(x.paid), money(owedBy(l, x.payer))])];
    }
    case 'aged': return [['Account', 'Account no.', 'Not due', '1–30 days', '31–60 days', 'Over 60 days', 'Total'], ...l.practices.map(p => {
      const b = [0, 0, 0, 0];
      for (const i of l.invoices) { if (i.practiceId !== p.id || i.payer.type === 'dentist' || !i.number || !i.dueAt || i.status === 'void') continue; const o = invTotal(l, i) - i.paid - i.credited; if (o <= 0.004) continue; const days = isOverdue(l, i) ? Math.round((new Date(l.today).getTime() - new Date(i.dueAt).getTime()) / 864e5) : 0; b[days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : 3] += o; }
      b[1] += Math.max(0, p.opening - p.openingPaid);
      return [p.name, accountNo(p) ?? '', ...b.map(money), money(b.reduce((n, x) => n + x, 0))];
    }).filter(r => (r[6] as number) > 0)];
    case 'quiet': return [['Who', 'Kind', 'Health', 'Last case (days)', 'Usual month', 'Last month'], ...d.practices.filter(x => x.health === 'Gone quiet' || x.health === 'Slowing').map(x => [x.name, 'Practice', x.health, x.lastCaseDays, money(usualOf(x.income)), money(x.income[10])]), ...d.dentists.filter(x => x.health === 'Gone quiet' || x.health === 'Slowing').map(x => [x.name, 'Dentist', x.health, x.lastCaseDays, money(usualOf(x.income)), money(x.income[10])])];
    case 'remakes': return [['Dentist', 'Practice', 'Remakes', 'Remake rate'], ...[...d.dentists].sort((a, b) => (b.remakeRate ?? 0) - (a.remakeRate ?? 0)).map(x => [x.name, d.practices.find(p => p.id === x.practiceId)?.name ?? '', x.remakes ?? 0, `${(x.remakeRate ?? 0).toFixed(1)}%`])];
    default: {
      const ym = l.today.slice(0, 7);
      const inv = l.invoices.filter(i => i.number && i.issuedAt?.startsWith(ym));
      const inMoney = l.moneyIn.filter(x => x.at.startsWith(ym)).reduce((n, x) => n + x.amount, 0);
      const owed = l.practices.reduce((n, p) => n + owedBy(l, { type: 'practice', id: p.id }), 0) + l.dentists.reduce((n, x) => n + owedBy(l, { type: 'dentist', id: x.id }), 0);
      return [['Measure', 'Value'], ['Month', monthLabel(ym)], ['Invoices sent', inv.length], ['Work invoiced', money(inv.reduce((n, i) => n + invTotal(l, i), 0))], ['Credit notes', l.creditNotes.filter(c => c.at.startsWith(ym)).length], ['Money in', money(inMoney)], ['Owed to the lab', money(owed)], ['Overdue', money(d.aged.d30 + d.aged.d60 + d.aged.d90)], ['Cases in', l.cases.filter(c => c.receivedAt.startsWith(ym)).length], ['Last 12 months work', money(sum(d.lab.income, [0, 11]))]];
    }
  }
}
function Reports({ l, d, report, onPick }: { l: LabState; d: InsightsData; report: string | null; onPick: (k: string) => void }) {
  const [practiceId, setPractice] = useState(d.practices[0]?.id ?? '');
  const r = REPORTS.find(x => x.key === report);
  if (!r) return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {REPORTS.map(x => (
        <button key={x.key} data-tour={`report-${x.key}`} onClick={() => onPick(x.key)} className="text-left bg-white border border-[#E0E0E6] rounded-xl p-4 hover:border-[#4D8EF7]">
          <p className="text-sm font-semibold text-[#030213]">{x.title}</p><p className="text-xs text-[#717182] mt-1">{x.sub}</p><p className="text-[11px] text-[#4D8EF7] mt-2 font-medium">Open · Export CSV</p>
        </button>
      ))}
    </div>
  );
  const rows = reportRows(l, d, r.key, practiceId);
  const [head, ...body] = rows;
  const isMoney = (h: string | number) => typeof h === 'string' && /month|income|invoiced|paid|owed|due|days$|total|work|value|^[A-Z][a-z]{2}$/i.test(h);
  return (
    <div className="space-y-3">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => onPick('')}><ArrowLeft className="w-3.5 h-3.5" /> All reports</button>
      <Panel tour={`report-${r.key}`} title={r.title} sub={`${r.sub} ${body.length} ${body.length === 1 ? 'row' : 'rows'}.`}
        right={<>
          {r.key === 'dentists' && <select className={inputSm} value={practiceId} onChange={e => setPractice(e.target.value)}>{d.practices.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
          <button data-tour="export-csv" className={btn} onClick={() => downloadCsv(`${l.name ?? 'lab'}-${r.key}-${l.today}`, rows)}><Download className="w-3.5 h-3.5" /> Export CSV</button>
        </>}>
        {body.length ? <div className="overflow-x-auto"><table className="w-full">
          <thead><tr>{head.map((h, k) => <th key={k} className={`${th} ${k && typeof body[0]?.[k] === 'number' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody>{body.map((row, j) => <tr key={j}>{row.map((c, k) => <td key={k} className={`${td} ${typeof c === 'number' ? 'text-right tabular-nums' : ''} ${k === 0 ? 'font-medium' : ''}`}>{typeof c === 'number' && isMoney(head[k]) && !/days|units|remakes|cases|invoices sent|credit notes/i.test(String(head[k])) && !(r.key === 'summary' && /Invoices|Credit|Cases/.test(String(row[0]))) ? gbp(c) : c}</td>)}</tr>)}</tbody>
        </table></div> : <Empty>Nothing to show yet.</Empty>}
      </Panel>
    </div>
  );
}
