import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Directory, knownDentists } from './Directory';
import { ArrowLeft, ArrowRight, BellRing, CheckCircle2, Clock, PhoneCall, Repeat2, ScanLine, PoundSterling, FileWarning, Tag } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { addDays, fmtShort, hash, today } from '../format';
import { btn, btnPrimary, inputSm, Pill, Seg, td, th } from '../ui';
import { account, addNote, setUi, useV3, type V3State } from './store';
import { HealthChip, Section, accountUrl, base, gbp } from './bits';
import { ReasonsList, TrendPanel, accountSeries, delta, dentistSeries, labSeries, reasonsFor, topDrivers, usePeriod, type Driver } from './Trends';
import { Notes } from './Accounts';

// ── Insights: who to call, and why ───────────────────────────────────────────
// Narrows "a practice is down" to "one dentist stopped, and here's what
// happened on his last cases" in three clicks. Possible reasons only lists
// signals that are true, from data the lab already holds.

const MONTHS = (() => { const out: string[] = []; const d = new Date(); d.setDate(1); for (let k = 11; k >= 0; k--) { const x = new Date(d); x.setMonth(d.getMonth() - k); out.push(x.toLocaleDateString('en-GB', { month: 'short' })); } return out; })();

/** 12 months of work per account (the sandbox's history). Riverside drops from October. */
function series(id: string): number[] {
  if (id === 'acc-riverside') return [4100, 4300, 4050, 4250, 4400, 4150, 4200, 4350, 4250, 3300, 2600, 2400];
  if (id === 'acc-oakwood') return [1500, 1450, 1600, 1550, 1500, 1480, 1520, 1500, 1400, 1150, 980, 900];
  const b = 900 + (hash(id) % 2600);
  return MONTHS.map((_, k) => Math.round(b * (0.9 + ((hash(id + k) % 25) / 100))));
}
const RIVERSIDE_SERVICES: [string, number[]][] = [
  ['Implant crowns', [11, 12, 10, 12, 13, 11, 12, 12, 12, 7, 2, 1]],
  ['Zirconia crowns', [9, 8, 9, 10, 9, 8, 9, 9, 8, 9, 9, 8]],
  ['Dentures', [3, 3, 2, 3, 3, 2, 3, 3, 3, 3, 2, 3]],
  ['Night guards', [2, 2, 3, 2, 2, 3, 2, 2, 2, 2, 3, 2]],
];
const DENTISTS: Record<string, { name: string; health: 'Gone quiet' | 'Steady' | 'New' | 'Slowing'; last: number; usual: string; month: number }[]> = {
  'acc-riverside': [
    { name: 'Dr Patel', health: 'Gone quiet', last: 31, usual: 'every 4 days', month: 0 },
    { name: 'Dr Okoro', health: 'Steady', last: 2, usual: 'every 3 days', month: 1650 },
    { name: 'Dr Ahmed', health: 'New', last: 5, usual: 'started in October', month: 750 },
  ],
  'acc-oakwood': [{ name: 'Dr Iqbal', health: 'Slowing', last: 9, usual: 'every 5 days', month: 900 }],
};

export function InsightsOverview() {
  const s = useV3();
  const navigate = useNavigate();
  const view = (new URLSearchParams(useLocation().search).get('view') ?? 'lab') as 'lab' | 'practices' | 'dentists';
  const call = [
    { id: 'acc-riverside', why: 'Dr Patel has gone quiet', risk: 1800 },
    { id: 'acc-oakwood', why: 'Fewer cases since September', risk: 600 },
  ];
  const top = [...s.accounts].map(a => ({ a, m: series(a.id)[11] })).sort((x, y) => y.m - x.m);
  const [p, setP] = usePeriod('q');
  const drivers = topDrivers(s.accounts.map(a => ({ name: a.name, delta: delta(accountSeries(a.id), p), note: a.id === 'acc-riverside' ? 'Dr Patel' : undefined, to: `${base}/insights/practice/${a.id}` })));
  const views = (
    <div className="flex flex-wrap items-center justify-between gap-2" data-tour="insights-view">
      <Seg value={view} onChange={v => navigate(v === 'lab' ? `${base}/insights` : `${base}/insights?view=${v}`)} options={[{ value: 'lab', label: 'Whole lab' }, { value: 'practices', label: `Practices (${s.accounts.length})` }, { value: 'dentists', label: 'Dentists' }]} />
      <p className="text-[11px] text-[#717182]">Look at the lab, any practice, or any dentist, over any period.</p>
    </div>
  );
  if (view !== 'lab') return (
    <div className="space-y-5 max-w-6xl">{views}<Directory s={s} level={view} p={p} onPeriod={setP} extra={DENTISTS} /></div>
  );
  return (
    <div className="space-y-5 max-w-5xl">
      {views}
      <TrendPanel tour="lab-growth" title="Lab growth" sub="The whole lab. Pick the period you want to look back over; each number is against the period before." sr={labSeries(s)} p={p} onPeriod={setP} drivers={drivers} />
      <Section tour="who-to-call" title="Who to call" sub="Ranked by money at risk each month.">
        <ul className="divide-y divide-[#F0EFF6]">
          {call.map(c => {
            const a = account(s, c.id)!;
            return (
              <li key={c.id} data-tour={`call-${c.id}`} className="flex items-center gap-3 px-4 py-3">
                <span className="w-8 h-8 rounded-lg bg-[#FFF8E1] text-[#B45309] flex items-center justify-center"><PhoneCall className="w-4 h-4" /></span>
                <div className="flex-1 min-w-0"><p className="text-sm font-medium text-[#030213]">{a.name} <HealthChip s={s} a={a} /></p><p className="text-xs text-[#717182]">{c.why} · about <span className="font-medium text-[#030213]">{gbp(c.risk).replace('.00', '')}</span> a month at risk</p></div>
                <button className={btn} onClick={() => navigate(`${base}/insights/practice/${c.id}`)}>Open <ArrowRight className="w-3 h-3" /></button>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title="This month, by account" sub="Work sent this month, against each account's usual.">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={th}>Account</th><th className={`${th} text-right`}>This month</th><th className={`${th} text-right`}>Usual</th><th className={th}>Health</th></tr></thead>
            <tbody>{top.map(({ a, m }) => { const usual = Math.round(series(a.id).slice(0, 9).reduce((n, x) => n + x, 0) / 9); return (
              <tr key={a.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(`${base}/insights/practice/${a.id}`)}>
                <td className={`${td} font-medium`}>{a.name}</td><td className={`${td} text-right tabular-nums`}>£{m.toLocaleString('en-GB')}</td><td className={`${td} text-right tabular-nums text-[#717182]`}>£{usual.toLocaleString('en-GB')}</td><td className={td}><HealthChip s={s} a={a} /></td>
              </tr>); })}</tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

function Bars({ values, labels, hi }: { values: number[]; labels: string[]; hi?: number }) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-1.5 h-36 px-4 pt-4">
      {values.map((v, k) => (
        <div key={k} className="flex-1 flex flex-col items-center gap-1 min-w-0">
          <span className="text-[9px] text-[#A0A0B0] tabular-nums">{v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}</span>
          <div className={`w-full rounded-t ${hi != null && k >= hi ? 'bg-[#F59E0B]' : 'bg-[#4D8EF7]'}`} style={{ height: `${Math.max(3, (v / max) * 100)}px` }} />
          <span className="text-[10px] text-[#717182]">{labels[k]}</span>
        </div>
      ))}
    </div>
  );
}

export function PracticeInsight({ id }: { id: string }) {
  const s = useV3();
  const navigate = useNavigate();
  const a = account(s, id);
  if (!a) return <p className="text-sm text-[#717182]">No such account.</p>;
  const by = s.ui.insightsBy;
  const sr = series(id);
  const ds = DENTISTS[id] ?? knownDentists(s, id, {}).map((name, k) => ({ name, health: 'Steady' as const, last: 3 + k * 2, usual: 'every 4 days', month: Math.round(dentistSeries(id, name).rev[24]) }));
  const services = id === 'acc-riverside' ? RIVERSIDE_SERVICES : [['All services', sr.map(v => Math.round(v / 160))] as [string, number[]]];
  const [p, setP] = usePeriod('q');
  return (
    <div className="space-y-5 max-w-5xl">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(`${base}/insights`)}><ArrowLeft className="w-3.5 h-3.5" /> Insights</button>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><div className="flex items-center gap-2"><h2 className="text-xl font-semibold text-[#030213]">{a.name}</h2><HealthChip s={s} a={a} /></div><p className="text-xs text-[#717182] mt-0.5">Usually about £{Math.round(sr.slice(0, 9).reduce((n, x) => n + x, 0) / 9).toLocaleString('en-GB')} a month · this month on course for £{sr[11].toLocaleString('en-GB')}</p></div>
        <button className={btn} onClick={() => navigate(accountUrl(id))}>Account and invoices</button>
      </div>
      <TrendPanel title="Trend" sub={`${a.name}, against the period before.`} sr={accountSeries(id)} p={p} onPeriod={setP} drivers={topDrivers(ds.map(d => ({ name: d.name, delta: delta(dentistSeries(id, d.name), p), to: `${base}/insights/dentist/${encodeURIComponent(d.name)}?account=${id}` })))} />
      <Section tour="by-service" title={by === 'month' ? 'Last 12 months' : 'By service, month on month'} right={<Seg value={by} onChange={v => setUi({ insightsBy: v })} options={[{ value: 'month', label: 'By month' }, { value: 'service', label: 'By service' }]} />}>
        {by === 'month' ? <Bars values={sr} labels={MONTHS} hi={id === 'acc-riverside' ? 9 : undefined} /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={th}>Service</th>{MONTHS.slice(6).map(m => <th key={m} className={`${th} text-right`}>{m}</th>)}</tr></thead>
              <tbody>{services.map(([name, v]) => { const drop = v[11] < v[8] * 0.5; return (
                <tr key={name} className={drop ? 'bg-[#FFFBEB]' : ''}><td className={`${td} font-medium`}>{name}{drop && <span className="ml-1.5"><Pill tone="amber">Dropped</Pill></span>}</td>{v.slice(6).map((x, k) => <td key={k} className={`${td} text-right tabular-nums ${drop && k >= 3 ? 'text-[#B45309] font-semibold' : ''}`}>{x}</td>)}</tr>); })}</tbody>
            </table>
          </div>
        )}
        <div className="pb-3" />
      </Section>
      <Section tour="dentists" title="Dentists" sub="Each dentist against their own usual rhythm.">
        <table className="w-full">
          <thead><tr><th className={th}>Dentist</th><th className={th}>Health</th><th className={th}>Last case</th><th className={th}>Usually</th><th className={`${th} text-right`}>This month</th></tr></thead>
          <tbody>{ds.map(d => (
            <tr key={d.name} data-tour={`dentist-${d.name.replace(/\s/g, '-')}`} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(`${base}/insights/dentist/${encodeURIComponent(d.name)}?account=${id}`)}>
              <td className={`${td} font-medium`}>{d.name}</td><td className={td}><Pill tone={d.health === 'Gone quiet' ? 'red' : d.health === 'New' ? 'blue' : d.health === 'Slowing' ? 'amber' : 'gray'}>{d.health}</Pill></td>
              <td className={`${td} ${d.last > 14 ? 'text-[#C62828] font-medium' : 'text-[#5A5568]'}`}>{d.last} days ago</td><td className={`${td} text-[#5A5568]`}>{d.usual}</td><td className={`${td} text-right tabular-nums`}>£{d.month.toLocaleString('en-GB')}</td>
            </tr>))}</tbody>
        </table>
      </Section>
    </div>
  );
}

export function DentistInsight({ name }: { name: string }) {
  const s = useV3();
  const navigate = useNavigate();
  const { toast } = useToast();
  const accountId = new URLSearchParams(location.search).get('account') ?? 'acc-riverside';
  const [text, setText] = useState('Called, shade issue, sending a shade guide');
  const [remind, setRemind] = useState(true);
  const patel = name === 'Dr Patel';
  const [p, setP] = usePeriod('q');
  const sr = dentistSeries(accountId, name);
  const svc: Driver[] = patel ? [{ name: 'Implant crowns', delta: -delta(dentistSeries(accountId, name), p) * -0.92 }, { name: 'Zirconia crowns', delta: 40 }, { name: 'Models', delta: -12 }] : [{ name: 'Zirconia crowns', delta: delta(sr, p) * 0.7 }, { name: 'Other work', delta: delta(sr, p) * 0.3 }];
  return (
    <div className="space-y-5 max-w-4xl">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(`${base}/insights/practice/${accountId}`)}><ArrowLeft className="w-3.5 h-3.5" /> {account(s, accountId)?.name}</button>
      <button className="ml-4 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(`${base}/insights?view=dentists`)}>All dentists</button>
      <div><h2 className="text-xl font-semibold text-[#030213]">{name}</h2><p className="text-xs text-[#717182] mt-0.5">{account(s, accountId)?.name}{patel ? ' · last case 31 days ago; usually sends every 4 days · mostly implant crowns' : ''}</p></div>
      <TrendPanel title="Trend" sub={`${name}, against the period before.`} sr={sr} p={p} onPeriod={setP} drivers={svc} />
      <Section tour="reasons" title="Possible reasons" sub="Plain facts with their evidence, only where they're true. You decide what to say on the call.">
        <ReasonsList reasons={reasonsFor(s, accountId, name)} />
      </Section>
      <Section tour="add-note" title="Add a note" sub="It shows on the account, so the next person to open it sees the call.">
        <div className="flex flex-wrap items-center gap-2 p-4">
          <input value={text} onChange={e => setText(e.target.value)} placeholder="e.g. Called, shade issue, sending a shade guide" className={`${inputSm} flex-1 min-w-[260px]`} />
          <label className="inline-flex items-center gap-1.5 text-xs text-[#5A5568]"><input type="checkbox" checked={remind} onChange={e => setRemind(e.target.checked)} className="accent-[#4D8EF7]" /><BellRing className="w-3.5 h-3.5" /> Remind me in 2 weeks</label>
          <button className={btnPrimary} disabled={!text.trim()} onClick={() => { addNote(accountId, `${name}: ${text.trim()}`, remind ? addDays(today(), 14) : undefined); toast.success(remind ? `Note saved. Reminder lands on Home on ${fmtShort(addDays(today(), 14))}` : 'Note saved on the account'); }}>Save note</button>
        </div>
      </Section>
      <Notes s={s as V3State} id={accountId} />
    </div>
  );
}
