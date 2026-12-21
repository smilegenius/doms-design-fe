import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Plus, Search, Truck } from 'lucide-react';
import { accept, useLab, useViewer } from '../store';
import { canSee, dentist, fmtD, lineLabel, practice, visibleLine } from '../engine';
import type { Case, LabState } from '../model';
import { LINE_STATUS } from '../words';
import { btn, btnPrimary, Confirm, Empty, input, PageTitle, Panel, Pill, Price, Seg, td, th, url, type Tone } from '../kit';
import ShipPrompt from './ShipPrompt';
import BookIn from './BookIn';

// ── Cases: one row per case, open it for its lines ───────────────────────────

const ENDED = ['Shipped', 'Delivered', 'Cancelled', 'Not Approved'];
export type CaseState = 'accept' | 'confirm' | 'production' | 'practice' | 'ready' | 'shipped' | 'closed';
export function caseState(c: Case): CaseState {
  const live = c.lines.filter(x => !['Cancelled', 'Not Approved'].includes(x.status));
  if (!live.length) return 'closed';
  if (live.every(x => ENDED.includes(x.status))) return 'shipped';
  if (!c.accepted) return c.flags.waitingConfirm ? 'confirm' : 'accept';
  if (live.some(x => x.ready && !ENDED.includes(x.status))) return 'ready';
  if (live.some(x => x.status === 'On Hold (Practice)')) return 'practice';
  return 'production';
}
export const STATE: Record<CaseState, { label: string; tone: Tone }> = {
  accept: { label: 'To accept', tone: 'blue' }, confirm: { label: 'Waiting for accounts', tone: 'red' }, production: { label: 'In production', tone: 'gray' },
  practice: { label: 'At practice', tone: 'purple' }, ready: { label: 'Ready to ship', tone: 'green' }, shipped: { label: 'Shipped', tone: 'gray' }, closed: { label: 'Closed', tone: 'gray' },
};
/** What is still on the draft: each open line's price less what has been billed. */
export const draftOf = (c: Case) => c.lines.filter(x => !['Cancelled', 'Not Approved'].includes(x.status) && !x.noInvoice).reduce((n, x) => n + Math.max(0, x.unit * x.qty - x.billed.reduce((m, b) => m + b.amount, 0)), 0);
const canShipCase = (l: LabState, c: Case) => c.accepted && c.lines.some(x => !ENDED.includes(x.status));

type F = 'open' | 'accept' | 'production' | 'ready' | 'shipped' | 'all';

export default function Cases() {
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  const [f, setF] = useState<F>('open');
  const [q, setQ] = useState('');
  const [openRow, setOpenRow] = useState<string[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [shipIds, setShipIds] = useState<string[] | null>(null);
  const [booking, setBooking] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const prices = canSee(v, 'prices');
  const shipper = canSee(v, 'ship', l);
  const acceptor = canSee(v, 'accept');
  const money = canSee(v, 'customerMoney');

  const match = (c: Case) => {
    const s = caseState(c);
    if (f === 'open' && ['shipped', 'closed'].includes(s)) return false;
    if (f === 'accept' && !['accept', 'confirm'].includes(s)) return false;
    if (f === 'production' && !['production', 'practice'].includes(s)) return false;
    if (f === 'ready' && s !== 'ready') return false;
    if (f === 'shipped' && s !== 'shipped') return false;
    if (v.role === 'assigned' && !c.lines.some(x => visibleLine(l, v, x))) return false;
    if (!q) return true;
    const t = `${c.caseNo} ${c.patient} ${practice(l, c.practiceId)?.name} ${dentist(l, c.dentistId)?.name}`.toLowerCase();
    return t.includes(q.toLowerCase());
  };
  const list = l.cases.filter(match);
  const count = (x: F) => l.cases.filter(c => { const s = caseState(c); return x === 'all' || (x === 'open' ? !['shipped', 'closed'].includes(s) : x === 'accept' ? ['accept', 'confirm'].includes(s) : x === 'production' ? ['production', 'practice'].includes(s) : x === 'ready' ? s === 'ready' : s === 'shipped'); }).length;
  // Oldest case first, so invoice numbers follow the order the cases arrived.
  const selShip = sel.filter(id => { const c = l.cases.find(x => x.id === id); return c && canShipCase(l, c); }).sort((a, b) => l.cases.findIndex(x => x.id === b) - l.cases.findIndex(x => x.id === a));
  const selAccept = sel.filter(id => caseState(l.cases.find(x => x.id === id)!) === 'accept');

  return (
    <div className="space-y-4">
      <PageTitle title="Cases" sub="One row per case. Open a case for its lines, prices and history."
        right={<button data-tour="book-in" className={btnPrimary} onClick={() => setBooking(true)}><Plus className="w-3.5 h-3.5" /> Book in a paper case</button>} />

      <div className="flex flex-wrap items-center gap-2">
        <Seg value={f} onChange={x => { setF(x); setSel([]); }} options={[
          { value: 'open', label: `Open (${count('open')})` }, { value: 'accept', label: `To accept (${count('accept')})` }, { value: 'production', label: `In production (${count('production')})` },
          { value: 'ready', label: `Ready to ship (${count('ready')})` }, { value: 'shipped', label: `Shipped (${count('shipped')})` }, { value: 'all', label: 'All' },
        ]} />
        <label className="relative flex-1 min-w-[180px] max-w-xs"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#A0A0B0]" /><input className={`${input} pl-8`} placeholder="Case, patient, practice, dentist" value={q} onChange={e => setQ(e.target.value)} /></label>
      </div>

      {sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#030213] text-white text-xs">
          <span className="flex-1">{sel.length} selected{prices ? ` · draft ${l.cases.filter(c => sel.includes(c.id)).reduce((n, c) => n + draftOf(c), 0).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })}` : ''}</span>
          {acceptor && selAccept.length > 0 && <button className={btn} onClick={() => setAccepting(true)}>Accept {selAccept.length}</button>}
          {shipper && selShip.length > 0 && <button data-tour="ship-selected" className={btnPrimary} onClick={() => setShipIds(selShip)}><Truck className="w-3.5 h-3.5" /> Ship {selShip.length === 1 ? 'it' : `${selShip.length} together`}</button>}
          <button className="text-[#9DBBFF] hover:underline" onClick={() => setSel([])}>Clear</button>
        </div>
      )}

      <Panel tour="cases-list">
        {list.length === 0 ? <Empty>No cases here{q ? ` for “${q}”` : ''}.{l.cases.length === 0 ? ' Book in a paper case, or wait for a scan.' : ''}</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead><tr>
                <th className={`${th} w-8`}><input type="checkbox" aria-label="Select all" checked={sel.length > 0 && sel.length === list.length} onChange={e => setSel(e.target.checked ? list.map(c => c.id) : [])} /></th>
                <th className={th}>Case</th><th className={th}>Practice · dentist</th><th className={th}>Lines</th><th className={th}>Due</th><th className={th}>Status</th>{prices && <th className={`${th} text-right`}>On the draft</th>}
              </tr></thead>
              <tbody>
                {list.map(c => {
                  const s = caseState(c); const isOpen = openRow.includes(c.id);
                  const lines = c.lines.filter(x => visibleLine(l, v, x));
                  const qs = c.questions.filter(x => !x.answer).length;
                  return (
                    <Fragment key={c.id}>
                      <tr className="hover:bg-[#FCFCFE]">
                        <td className={td}><input type="checkbox" aria-label={`Select ${c.caseNo}`} checked={sel.includes(c.id)} onChange={e => setSel(e.target.checked ? [...sel, c.id] : sel.filter(x => x !== c.id))} /></td>
                        <td className={td}>
                          <button className="inline-flex items-center gap-1 text-left" onClick={() => setOpenRow(isOpen ? openRow.filter(x => x !== c.id) : [...openRow, c.id])} aria-label={isOpen ? 'Hide lines' : 'Show lines'}>{isOpen ? <ChevronDown className="w-3.5 h-3.5 text-[#717182]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#717182]" />}</button>
                          <button className="font-semibold text-[#4D8EF7] hover:underline" onClick={() => navigate(url.case(c.id))}>{c.caseNo}</button>
                          <span className="block text-[11px] text-[#717182] pl-5">{c.patient}{c.input === 'impression' ? ' · impression' : c.scanner ? ` · ${c.scanner}` : ''}</span>
                        </td>
                        <td className={td}>{practice(l, c.practiceId)?.name}<span className="block text-[11px] text-[#717182]">{dentist(l, c.dentistId)?.name}</span></td>
                        <td className={td}>{lines.length}{lines.length < c.lines.length ? ` of ${c.lines.length}` : ''}</td>
                        <td className={`${td} whitespace-nowrap`}>{c.due ? fmtD(c.due) : '—'}</td>
                        <td className={td}><span className="flex flex-wrap gap-1">
                          <Pill tone={STATE[s].tone}>{STATE[s].label}</Pill>
                          {c.urgent && <Pill tone="red">Urgent</Pill>}
                          {qs > 0 && <Pill tone="amber">Question</Pill>}
                          {money && c.flags.overLimit && <Pill tone="red" title={c.flags.overLimit}>Over limit</Pill>}
                          {c.flags.newPractice && v.role === 'admin' && <Pill tone="amber">New practice</Pill>}
                          {practice(l, c.practiceId)?.cadence === 'month-end' && prices && <Pill tone="blue">Month end</Pill>}
                        </span></td>
                        {prices && <td className={`${td} text-right`}><Price n={draftOf(c)} /></td>}
                      </tr>
                      {isOpen && lines.map(x => { const lab = lineLabel(l, c, x); return (
                        <tr key={x.id} className="bg-[#FCFCFE]">
                          <td className={td} /><td className={`${td} text-[11px] text-[#717182] pl-8`}>{x.jobNo}</td>
                          <td className={td} colSpan={2}>{x.desc}{x.teeth ? ` ${x.teeth}` : ''} <span className="text-[11px] text-[#A0A0B0]">· {x.kind}{x.qty > 1 ? ` · × ${x.qty}` : ''}</span></td>
                          <td className={`${td} text-[11px]`}>{x.step}</td>
                          <td className={td}><span className="flex flex-wrap gap-1"><Pill title={LINE_STATUS[x.status]}>{x.status}</Pill>{lab && <Pill tone={lab === 'At risk' ? 'red' : 'purple'}>{lab}</Pill>}</span></td>
                          {prices && <td className={`${td} text-right`}><Price n={x.unit * x.qty} /></td>}
                        </tr>
                      ); })}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {shipIds && <ShipPrompt caseIds={shipIds} onClose={() => { setShipIds(null); setSel([]); }} />}
      {booking && <BookIn onClose={() => setBooking(false)} />}
      {accepting && <Confirm title={`Accept ${selAccept.length} ${selAccept.length === 1 ? 'case' : 'cases'}`} action="Accept" note="Each line enters step 1 of its route." onClose={() => setAccepting(false)}
        items={selAccept.map(id => { const c = l.cases.find(x => x.id === id)!; return { key: id, label: `${c.caseNo} · ${c.patient} · ${practice(l, c.practiceId)?.name}` }; })}
        onConfirm={() => { selAccept.forEach(id => accept(id)); setSel([]); }} />}
    </div>
  );
}
