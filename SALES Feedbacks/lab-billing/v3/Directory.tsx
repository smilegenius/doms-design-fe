import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { inputSm, Pill, td, th } from '../ui';
import { dentistsOf, overdueBy, type V3State } from './store';
import { Section, base, gbp } from './bits';
import { PeriodPicker, accountSeries, dentistSeries, kpis, type Period, type Series } from './Trends';

// ── Insights › Practices and Insights › Dentists ─────────────────────────────
// Every practice, or every dentist across all practices, for the period picked:
// work invoiced, change on the period before, cases, remake rate and a status.
// Click one for its own insights page (trend, KPIs, possible reasons).

interface Row { key: string; name: string; practice?: string; accountId: string; sr: Series; to: string; overdue?: number }
type Col = 'name' | 'rev' | 'ch' | 'cases' | 'rate';

function status(ch: number, recent: number, prev: number) {
  if (!prev && recent) return { label: 'New', tone: 'blue' as const };
  if (recent === 0) return { label: 'Gone quiet', tone: 'red' as const };
  if (ch <= -35) return { label: 'Dropping', tone: 'red' as const };
  if (ch <= -12) return { label: 'Slowing', tone: 'amber' as const };
  if (ch >= 12) return { label: 'Growing', tone: 'green' as const };
  return { label: 'Steady', tone: 'gray' as const };
}

export function knownDentists(s: V3State, accountId: string, extra: Record<string, { name: string }[]>) {
  return [...new Set([...(extra[accountId] ?? []).map(d => d.name), ...dentistsOf(s, accountId)])];
}

export function Directory({ s, level, p, onPeriod, extra }: { s: V3State; level: 'practices' | 'dentists'; p: Period; onPeriod: (p: Period) => void; extra: Record<string, { name: string }[]> }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ col: Col; up: boolean }>({ col: 'ch', up: true });
  const rows: Row[] = level === 'practices'
    ? s.accounts.map(a => ({ key: a.id, name: a.name, accountId: a.id, sr: accountSeries(a.id), to: `${base}/insights/practice/${a.id}`, overdue: overdueBy(s, a.id) }))
    : s.accounts.flatMap(a => knownDentists(s, a.id, extra).map(d => ({ key: a.id + d, name: d, practice: a.name, accountId: a.id, sr: dentistSeries(a.id, d), to: `${base}/insights/dentist/${encodeURIComponent(d)}?account=${a.id}` })));
  const data = rows.map(r => { const k = kpis(r.sr, p); const ch = k.prevRev ? ((k.rev - k.prevRev) / k.prevRev) * 100 : k.rev ? 100 : 0; return { ...r, k, ch, st: status(ch, r.sr.rev[24] + r.sr.rev[25], k.prevRev) }; })
    .filter(r => !q || `${r.name} ${r.practice ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const val = (r: typeof data[number]) => (sort.col === 'name' ? r.name : sort.col === 'rev' ? r.k.rev : sort.col === 'ch' ? r.ch : sort.col === 'cases' ? r.k.cases : r.k.rate);
  data.sort((a, b) => { const x = val(a), y = val(b); const c = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number); return sort.up ? c : -c; });
  const H = ({ col, label, right }: { col: Col; label: string; right?: boolean }) => (
    <th className={`${th} ${right ? 'text-right' : ''}`}><button className="inline-flex items-center gap-0.5 uppercase tracking-wide hover:text-[#030213]" onClick={() => setSort(o => ({ col, up: o.col === col ? !o.up : col === 'name' }))}>{label}{sort.col === col && (sort.up ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}</button></th>
  );
  const falling = data.filter(r => r.ch <= -12).length;
  return (
    <Section tour={`directory-${level}`} title={level === 'practices' ? 'Practices' : 'Dentists'}
      sub={`${data.length} ${level}${level === 'dentists' ? ' across every practice' : ''}. ${falling ? `${falling} down on the period before; ` : ''}sorted by biggest drop first. Click one for its trend and possible reasons.`}
      right={<PeriodPicker p={p} onChange={onPeriod} />}>
      <div className="px-4 pt-3"><label className="relative block max-w-xs"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#A0A0B0]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={level === 'practices' ? 'Find a practice' : 'Find a dentist or practice'} className={`${inputSm} w-full pl-8`} /></label></div>
      <div className="overflow-x-auto mt-2">
        <table className="w-full">
          <thead><tr><H col="name" label={level === 'practices' ? 'Practice' : 'Dentist'} />{level === 'dentists' && <th className={th}>Practice</th>}<H col="rev" label="Work invoiced" right /><H col="ch" label="Change" right /><H col="cases" label="Cases" right /><H col="rate" label="Remake rate" right /><th className={th}>Status</th>{level === 'practices' && <th className={`${th} text-right`}>Overdue</th>}<th className={th}>Last 12 months</th></tr></thead>
          <tbody>{data.map(r => (
            <tr key={r.key} data-tour={`dir-${r.name.replace(/\W+/g, '-')}`} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(r.to)}>
              <td className={`${td} font-medium`}>{r.name}</td>
              {level === 'dentists' && <td className={`${td} text-[#5A5568]`}>{r.practice}</td>}
              <td className={`${td} text-right tabular-nums`}>{gbp(r.k.rev).replace(/\.\d\d$/, '')}</td>
              <td className={`${td} text-right tabular-nums font-medium ${r.ch >= 0 ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{!r.k.prevRev ? 'new' : `${r.ch >= 0 ? '▲' : '▼'} ${Math.abs(r.ch).toFixed(0)}%`}</td>
              <td className={`${td} text-right tabular-nums`}>{r.k.cases} <span className="text-[#A0A0B0]">({r.k.prevCases})</span></td>
              <td className={`${td} text-right tabular-nums ${r.k.rate > r.k.prevRate + 1 ? 'text-[#C62828]' : ''}`}>{r.k.rate.toFixed(1)}%</td>
              <td className={td}><Pill tone={r.st.tone}>{r.st.label}</Pill></td>
              {level === 'practices' && <td className={`${td} text-right tabular-nums ${r.overdue ? 'text-[#C62828]' : 'text-[#A0A0B0]'}`}>{r.overdue ? gbp(r.overdue) : '—'}</td>}
              <td className={td}><Spark v={r.sr.rev.slice(13, 25)} /></td>
            </tr>))}</tbody>
        </table>
      </div>
      <p className="px-4 py-2 text-[11px] text-[#A0A0B0]">Cases in brackets: the period before. Status compares work invoiced with the period before.</p>
    </Section>
  );
}

function Spark({ v }: { v: number[] }) {
  const max = Math.max(...v, 1);
  return <span className="inline-flex items-end gap-px h-5">{v.map((x, k) => <span key={k} className={`w-1 rounded-sm ${k >= v.length - 3 ? 'bg-[#4D8EF7]' : 'bg-[#BCD2FB]'}`} style={{ height: `${Math.max(2, (x / max) * 20)}px` }} />)}</span>;
}
