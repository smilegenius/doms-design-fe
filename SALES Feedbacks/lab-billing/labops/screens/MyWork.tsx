import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doneNext, markBack, sendToSupplier, useLab, useViewer } from '../store';
import { fmtD, internalDue, lineLabel, product, visibleLine } from '../engine';
import type { Case, Line } from '../model';
import { btn, Empty, PageTitle, Panel, Pill, Seg, url } from '../kit';

// ── My work: my lines, then my departments' unassigned queue, by due date ───
// No prices here, for anyone.

const LIVE = ['In Queue', 'In Production', 'On Hold (Lab)'];
interface Row { c: Case; ln: Line; step: string; dept: string; who?: string; supplier?: string }

export default function MyWork() {
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  const me = l.people.find(p => p.id === v.personId);
  const everyone = v.role === 'admin' || v.role === 'full';
  const [scope, setScope] = useState<'me' | 'all'>(v.role === 'assigned' ? 'me' : 'me');

  const rows: Row[] = l.cases.filter(c => c.accepted).flatMap(c => c.lines.filter(ln => LIVE.includes(ln.status) && !ln.ready).map(ln => {
    const st = product(l, ln.productId)?.route[ln.stepIdx];
    return { c, ln, step: st?.name ?? ln.step, dept: st?.dept ?? '', who: st?.who, supplier: st?.supplier };
  })).filter(r => !product(l, r.ln.productId)?.extra);
  const byDue = (a: Row, b: Row) => (internalDue(a.c) ?? '9999').localeCompare(internalDue(b.c) ?? '9999');
  const mine = rows.filter(r => r.who === me?.id).sort(byDue);
  const queue = rows.filter(r => !r.who && !!me?.departments.includes(r.dept) && (v.role !== 'assigned' || visibleLine(l, v, r.ln))).sort(byDue);
  const all = rows.sort(byDue);
  const deptName = (id: string) => l.departments.find(d => d.id === id)?.name ?? '—';

  const list = (items: Row[]) => (
    <ul className="divide-y divide-[#F0EFF6]">
      {items.map(({ c, ln, step, dept, supplier }) => {
        const lab = lineLabel(l, c, ln); const atSup = !!ln.supplier && !ln.supplier.back;
        return (
          <li key={ln.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <button className="flex-1 min-w-[200px] text-left" onClick={() => navigate(url.case(c.id))}>
              <span className="block text-sm font-medium text-[#030213]">{ln.desc}{ln.teeth ? ` ${ln.teeth}` : ''} <span className="text-[11px] font-normal text-[#717182]">· {ln.jobNo} · {c.patient}</span></span>
              <span className="block text-[11px] text-[#717182]">{step} · {deptName(dept)}{c.due ? ` · due ${fmtD(c.due)}` : ''}{atSup ? ` · at ${l.suppliers.find(s => s.id === ln.supplier!.id)?.name}, back by ${fmtD(ln.supplier!.backBy)}` : ''}</span>
            </button>
            <span className="flex flex-wrap gap-1">{c.urgent && <Pill tone="red">Urgent</Pill>}{lab && <Pill tone={lab === 'At risk' ? 'red' : 'purple'}>{lab}</Pill>}<Pill>{ln.status}</Pill></span>
            {supplier && !ln.supplier ? <button className={btn} onClick={() => sendToSupplier(ln.id, supplier)}>Send to {l.suppliers.find(s => s.id === supplier)?.name ?? 'supplier'}</button>
              : atSup ? <button className={btn} onClick={() => markBack(ln.id)}>Back from supplier</button>
              : <button className={btn} onClick={() => doneNext(ln.id)}>Done → next</button>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-4">
      <PageTitle title="My work" sub={`${me?.name ?? 'You'}${me?.departments.length ? ` · ${me.departments.map(deptName).join(', ')}` : ''}. Oldest due first.`}
        right={everyone ? <Seg value={scope} onChange={setScope} options={[{ value: 'me', label: 'Mine and my queue' }, { value: 'all', label: `Whole lab (${all.length})` }]} /> : undefined} />
      {!l.setup.production.on && <p className="text-xs text-[#92400E]">The production switch is off, so routes and queues aren’t running yet.</p>}
      {scope === 'all' && everyone ? (
        <Panel title="Every open line in the lab">{all.length ? list(all) : <Empty>Nothing in production.</Empty>}</Panel>
      ) : (<>
        <Panel tour="my-lines" title={`Assigned to me (${mine.length})`} sub="Lines whose current step is yours.">{mine.length ? list(mine) : <Empty>Nothing assigned to you right now.</Empty>}</Panel>
        {!v.deptOnly && <Panel tour="dept-queue" title={`My departments’ queue (${queue.length})`} sub="Unassigned steps in your departments. Pick one up with Done → next when it’s finished.">{queue.length ? list(queue) : <Empty>The queue is empty.</Empty>}</Panel>}
      </>)}
    </div>
  );
}
