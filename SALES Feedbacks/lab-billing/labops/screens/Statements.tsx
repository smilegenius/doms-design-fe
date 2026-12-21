import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarCheck, Lock, RefreshCw, Search, Send, Unlock } from 'lucide-react';
import { useToast } from '../../../../src/app/context/ToastContext';
import type { LabState, Statement } from '../model';
import { buildStatement, canSee, fmtD, monthName, payerKey, payerName, statementEmails, statementTargets } from '../engine';
import { changedStatements, closeMonth, getLab, monthEndRun, regenerate, reopenMonth, resendStatement, statementToDate, useLab, useViewer } from '../store';
import { btn, btnPrimary, Confirm, Empty, Field, gbp, input, Modal, PageTitle, Panel, Pill, td, th, url, Warn } from '../kit';
import { StatementDoc } from './Doc';

// ── V1 · Statements: month-end run, closed months, reopen and regenerate ────

function monthEnd(ym: string) { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`; }
const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const monthYear = (ym: string) => `${monthName(ym)} ${ym.slice(0, 4)}`;

export default function Statements(_: Record<string, never>) {
  void _;
  const l = useLab(); const v = useViewer();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  // ?view=ST-1207 opens that statement (simulations link straight to it).
  const [view, setView] = useState<Statement | null>(() => l.statements.find(x => x.number === sp.get('view')) ?? null);
  // ?view= can change while the page is open (a walkthrough step after the run), so follow it.
  const viewNo = sp.get('view');
  useEffect(() => { if (viewNo) { const st = l.statements.find(x => x.number === viewNo); if (st) setView(st); } }, [viewNo, l.statements]);
  const closeView = () => { setView(null); if (sp.get('view')) setSp({}); };
  const [reopen, setReopen] = useState<string | null>(sp.get('reopen'));
  if (!canSee(v, 'billing')) return <Panel><div className="p-6 text-sm text-[#5A5568] space-y-3"><p>Statements are for Admin and Accounts.</p><button className={btn} onClick={() => navigate(url.cases)}>Go to cases</button></div></Panel>;
  const can = canSee(v, 'monthEnd');
  const closeReopen = () => { setReopen(null); if (sp.get('reopen')) setSp({}); };
  return (
    <div className="space-y-4 min-w-0">
      <PageTitle title="Statements" sub="One statement per account each month: the balance from before, every invoice, payment and credit with its case, and what's overdue." />
      {l.reopened && can && <Reopened l={l} onView={setView} />}
      {can && <MonthEnd l={l} onView={setView} />}
      <ClosedMonths l={l} can={can} onReopen={setReopen} />
      <ToDate l={l} can={can} onView={setView} />
      <AllStatements l={l} can={can} onView={setView} />
      {view && <Modal wide title={view.number} sub={payerName(l, view.payer)} onClose={closeView}><StatementDoc l={l} st={getLab().statements.find(s => s.id === view.id) ?? view} /></Modal>}
      {reopen && <ReopenModal month={reopen} onClose={closeReopen} />}
    </div>
  );
}

function MonthEnd({ l, onView }: { l: LabState; onView: (s: Statement) => void }) {
  const { toast } = useToast(); const navigate = useNavigate();
  const thisM = l.today.slice(0, 7);
  const options = [prevMonth(thisM), thisM].filter(m => !l.closedMonths.includes(m) && l.reopened?.month !== m && !l.statements.some(x => x.month === m && x.kind === 'month-end'));
  const [month, setMonth] = useState(options[0] ?? thisM);
  const [confirm, setConfirm] = useState<'send' | 'prepare' | null>(null);
  const m = options.includes(month) ? month : options[0];
  const preview = useMemo(() => {
    if (!m) return [];
    const from = `${m}-01`, to = monthEnd(m);
    return statementTargets(l).map(t => ({ t, st: buildStatement(l, t.payer, t.dentistId, from, to, 'month-end') }))
      .filter(x => x.st.rows.length || x.st.opening || x.st.closing);
  }, [l, m]);
  if (!m) return <Panel tour="statements-run" title="Month end"><p className="px-4 py-3 text-xs text-[#717182]">{monthYear(prevMonth(thisM))} and {monthYear(thisM)} have been run. Nothing to run until {monthName(thisM)} ends.</p></Panel>;
  const meInv = l.invoices.filter(i => i.status === 'month-end' && i.monthEnd === m);
  const ready = l.invoices.filter(i => i.status === 'ready');
  const noEmail = preview.filter(x => !statementEmails(l, x.t.payer).length);
  const overdue = (s: Statement) => s.aged.d30 + s.aged.d60 + s.aged.d90;
  const closing = preview.reduce((n, x) => n + x.st.closing, 0);
  const early = m === thisM && l.today < monthEnd(m);
  const run = (send: boolean) => { const r = monthEndRun(m, send); toast.success(`${monthName(m)} closed. ${r.invoices.length ? `Sent ${r.invoices.join(', ')}. ` : ''}${r.statements.length} statements ${send ? 'sent' : 'prepared'} (${r.statements[0]}${r.statements.length > 1 ? `…${r.statements[r.statements.length - 1]}` : ''}).`); };
  return (
    <Panel tour="statements-run" title={`Month end: ${monthYear(m)}`} sub="Sends the month-end invoices first, then prepares every statement, then closes the month."
      right={<>
        {options.length > 1 && <select aria-label="Month" className={`${input} w-auto`} value={m} onChange={e => setMonth(e.target.value)}>{options.map(o => <option key={o} value={o}>{monthYear(o)}</option>)}</select>}
        <button className={btn} onClick={() => setConfirm('prepare')}>Prepare only</button>
        <button className={btnPrimary} data-tour="month-end-send" onClick={() => setConfirm('send')}><Send className="w-3.5 h-3.5" /> Prepare and send</button>
      </>}>
      <div className="px-4 py-3 space-y-2">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#5A5568]">
          <span><span className="font-semibold text-[#030213]">{preview.length}</span> accounts</span>
          <span>Owed in total <span className="font-semibold text-[#030213] tabular-nums">{gbp(closing)}</span></span>
          <span>Month-end invoices to send first: <span className="font-semibold text-[#030213]">{meInv.length}</span></span>
        </div>
        {early && <Warn tone="blue">It's {fmtD(l.today)}: {monthName(m)} isn't over yet. Anything that ships after you run it goes on next month's statement.</Warn>}
        {ready.length > 0 && <Warn action={{ label: `Open Ready to send (${ready.length})`, onClick: () => navigate(url.invoices()) }}>{ready.length} invoice{ready.length > 1 ? 's are' : ' is'} still waiting to be sent, so {ready.length > 1 ? "they won't" : "it won't"} be on the statements.</Warn>}
        {noEmail.length > 0 && <Warn action={{ label: `Add an email for ${payerName(l, noEmail[0].t.payer)}`, onClick: () => navigate(noEmail[0].t.payer.type === 'practice' ? url.customer(noEmail[0].t.payer.id, 'settings') : noEmail[0].t.payer.type === 'dentist' ? url.dentist(noEmail[0].t.payer.id) : url.customers) }}>{noEmail.length} account{noEmail.length > 1 ? 's have' : ' has'} no statement email, so {noEmail.length > 1 ? 'they go' : 'it goes'} by post.</Warn>}
      </div>
      <div className="overflow-x-auto max-h-80 border-t border-[#F0EFF6]"><table className="w-full min-w-[560px]">
        <thead className="sticky top-0"><tr><th className={th}>Account</th><th className={`${th} text-right`}>Balance before</th><th className={`${th} text-right`}>Owed at month end</th><th className={`${th} text-right`}>Overdue</th><th className={th}>Goes to</th></tr></thead>
        <tbody>{preview.map(({ t, st }) => (
          <tr key={`${payerKey(t.payer)}:${t.dentistId ?? ''}`} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => onView({ ...st, number: 'Preview' })}>
            <td className={`${td} font-medium`}>{t.label}</td><td className={`${td} text-right tabular-nums`}>{gbp(st.opening)}</td><td className={`${td} text-right tabular-nums`}>{gbp(st.closing)}</td>
            <td className={`${td} text-right tabular-nums ${overdue(st) > 0 ? 'text-[#C62828] font-semibold' : 'text-[#A0A0B0]'}`}>{overdue(st) > 0 ? gbp(overdue(st)) : '—'}</td>
            <td className={`${td} text-[#5A5568]`}>{statementEmails(l, t.payer)[0] ?? <Pill tone="amber">By post</Pill>}</td>
          </tr>))}</tbody>
      </table></div>
      {!preview.length && <Empty>No account has anything for {monthName(m)}.</Empty>}
      {confirm && <Confirm title={confirm === 'send' ? `Prepare and send ${monthName(m)}?` : `Prepare ${monthName(m)}?`} items={[...meInv.map(i => ({ key: i.id, label: `Month-end invoice · ${payerName(l, i.payer)}` })), ...preview.map(x => ({ key: `${payerKey(x.t.payer)}:${x.t.dentistId ?? ''}`, label: `Statement · ${x.t.label}`, amount: x.st.closing }))]}
        action={confirm === 'send' ? 'Send and close the month' : 'Prepare and close the month'} note={`${monthName(m)} closes. To date anything in it later, reopen it with a reason.`} onClose={() => setConfirm(null)} onConfirm={() => run(confirm === 'send')} />}
    </Panel>
  );
}

function ClosedMonths({ l, can, onReopen }: { l: LabState; can: boolean; onReopen: (m: string) => void }) {
  if (!l.closedMonths.length) return null;
  return (
    <Panel title="Closed months" sub="A closed month can't have anything dated in it. Reopen it with a reason to correct it.">
      <ul className="divide-y divide-[#F0EFF6]">{[...l.closedMonths].sort().reverse().map(m => {
        const n = l.statements.filter(s => s.month === m && s.kind === 'month-end' && s.status !== 'replaced').length;
        return (
          <li key={m} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-xs">
            <Lock className="w-3.5 h-3.5 text-[#A0A0B0]" /><span className="font-medium text-[#030213] min-w-[110px]">{monthYear(m)}</span><span className="text-[#717182] flex-1">{n} statements</span>
            {can && <button data-tour="reopen-month" className={btn} onClick={() => onReopen(m)}><Unlock className="w-3.5 h-3.5" /> Reopen</button>}
          </li>
        );
      })}</ul>
    </Panel>
  );
}

function ReopenModal({ month, onClose }: { month: string; onClose: () => void }) {
  const l = useLab(); const { toast } = useToast();
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const lock = l.xero.lockDate;
  const go = () => { const e = reopenMonth(month, reason); if (e) { setErr(e); return; } toast.success(`${monthName(month)} reopened`); onClose(); };
  return (
    <Modal tour="reopen-month" title={`Reopen ${monthYear(month)}?`} sub="Needed to date a credit note or payment in it. Statements already sent stay as they are until you regenerate them." onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button data-tour="reopen-confirm" className={btnPrimary} disabled={!reason.trim()} onClick={go}>Reopen {monthName(month)}</button></>}>
      <div className="space-y-3">
        <Field label="Reason" hint="It's printed on the replacement statements."><input className={input} autoFocus value={reason} onChange={e => { setReason(e.target.value); setErr(null); }} placeholder="e.g. Price correction for the January night guard" /></Field>
        {lock && <p className="text-[11px] text-[#717182]">Xero is locked up to {fmtD(lock)}. Months up to then can't be reopened: date the correction today instead.</p>}
        {err && <Warn tone="red" action={{ label: 'Close', onClick: onClose }}>{err}</Warn>}
      </div>
    </Modal>
  );
}

/** A reopened month: what changed, regenerate, close again. */
function Reopened({ l, onView }: { l: LabState; onView: (s: Statement) => void }) {
  const { toast } = useToast();
  const r = l.reopened!;
  const changed = changedStatements(r.month);
  const same = l.statements.filter(s => s.month === r.month && s.status === 'sent' && s.kind === 'month-end' && !changed.some(c => c.st.id === s.id));
  const diff = (st: Statement, next: Statement) => {
    const key = (x: Statement['rows'][number]) => `${x.ref}|${x.debit}|${x.credit}|${x.date}`;
    const had = new Set(st.rows.map(key));
    return next.rows.filter(x => !had.has(key(x))).map(x => `+${x.ref} ${x.credit ? `−${gbp(x.credit)}` : gbp(x.debit)}`).join(', ');
  };
  const regen = (id: string) => { const res = regenerate(id); if (res.error) toast.error(res.error); else { toast.success(`${res.number} made`); const st = getLab().statements.find(s => s.number === res.number); if (st) onView(st); } };
  return (
    <Panel tour="regenerate" title={`${monthYear(r.month)} is open again`} sub={`Reason: ${r.reason}`}
      right={<button className={btn} onClick={() => { closeMonth(r.month); toast.success(`${monthName(r.month)} closed again`); }}><Lock className="w-3.5 h-3.5" /> Close {monthName(r.month)}</button>}>
      <div className="px-4 py-3 space-y-2">
        {changed.length ? <p className="text-xs text-[#5A5568]">{changed.length} statement{changed.length > 1 ? 's' : ''} would change. Regenerate to send a new one with a new number; the old one stays on file as "Replaced by".</p>
          : <p className="text-xs text-[#5A5568]">No statement has changed yet. Make the correction (for example a credit note dated in {monthName(r.month)}), then come back here.</p>}
        <ul className="divide-y divide-[#F0EFF6] border border-[#F0EFF6] rounded-lg">
          {changed.map(c => (
            <li key={c.st.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
              <span className="flex-1 min-w-[220px]"><span className="font-medium text-[#030213]">{payerName(l, c.st.payer)}{c.st.dentistId ? ` · ${l.dentists.find(d => d.id === c.st.dentistId)?.name}` : ''}</span>: {diff(c.st, c.next) || 'changed'}, closing {gbp(c.st.closing)} → {gbp(c.next.closing)} <span className="text-[#A0A0B0]">({c.st.number})</span></span>
              <button className={btnPrimary} data-tour="regenerate-one" onClick={() => regen(c.st.id)}><RefreshCw className="w-3.5 h-3.5" /> Regenerate</button>
            </li>
          ))}
          {same.slice(0, 3).map(s => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs text-[#717182]">
              <span className="flex-1 min-w-[220px]">{payerName(l, s.payer)}: unchanged ({s.number})</span>
              <button className={btn} onClick={() => regen(s.id)}><RefreshCw className="w-3.5 h-3.5" /> Regenerate</button>
            </li>
          ))}
          {same.length > 3 && <li className="px-3 py-2 text-[11px] text-[#A0A0B0]">and {same.length - 3} more unchanged</li>}
        </ul>
      </div>
    </Panel>
  );
}

function ToDate({ l, can, onView }: { l: LabState; can: boolean; onView: (s: Statement) => void }) {
  const { toast } = useToast();
  const targets = useMemo(() => {
    const t = statementTargets(l);
    const dentists = l.links.filter(k => k.payer === 'practice').map(k => ({ payer: { type: 'practice' as const, id: k.practiceId }, dentistId: k.dentistId, label: `${l.practices.find(p => p.id === k.practiceId)?.name} · ${l.dentists.find(d => d.id === k.dentistId)?.name} only` }));
    return [...t, ...dentists];
  }, [l]);
  const [k, setK] = useState(0);
  if (!can) return null;
  return (
    <Panel title="Month to date" sub="A statement for one account (or one dentist) from the 1st to today, for a customer who asks.">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <select aria-label="Account" className={`${input} w-auto max-w-full flex-1 min-w-[200px]`} value={k} onChange={e => setK(Number(e.target.value))}>{targets.map((t, n) => <option key={n} value={n}>{t.label}</option>)}</select>
        <button className={btn} onClick={() => { const t = targets[k]; if (!t) return; const id = statementToDate(t.payer, t.dentistId); const st = getLab().statements.find(s => s.id === id); if (st) { toast.success(`${st.number} made`); onView(st); } }}><CalendarCheck className="w-3.5 h-3.5" /> Make statement</button>
      </div>
    </Panel>
  );
}

function AllStatements({ l, can, onView }: { l: LabState; can: boolean; onView: (s: Statement) => void }) {
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const list = [...l.statements].reverse().filter(s => !q || `${s.number} ${payerName(l, s.payer)}`.toLowerCase().includes(q.toLowerCase()));
  const [n, setN] = useState(25);
  return (
    <Panel title="All statements" right={<div className="relative"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#A0A0B0]" /><input aria-label="Search statements" className={`${input} pl-8 w-52`} placeholder="Number or account" value={q} onChange={e => setQ(e.target.value)} /></div>}>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px]">
        <thead><tr><th className={th}>Number</th><th className={th}>Account</th><th className={th}>Month</th><th className={`${th} text-right`}>Owed</th><th className={th}>Status</th><th className={th} /></tr></thead>
        <tbody>{list.slice(0, n).map(s => (
          <tr key={s.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => onView(s)}>
            <td className={`${td} font-medium`}>{s.number}</td><td className={td}>{payerName(l, s.payer)}{s.dentistId ? ` · ${l.dentists.find(d => d.id === s.dentistId)?.name}` : ''}</td>
            <td className={td}>{s.kind === 'month-to-date' ? `To ${fmtD(s.to)}` : monthYear(s.month)}</td><td className={`${td} text-right tabular-nums`}>{gbp(s.closing)}</td>
            <td className={td}><span className="flex flex-wrap gap-1">{s.status === 'replaced' ? <Pill tone="gray">Replaced by {s.replacedBy}</Pill> : s.status === 'sent' ? <Pill tone="green">{s.byPost ? 'Sent by post' : 'Sent'}</Pill> : <Pill tone="amber">Prepared</Pill>}{s.replaces && <Pill tone="blue">Replaces {s.replaces}</Pill>}</span></td>
            <td className={td} onClick={e => e.stopPropagation()}>{can && s.status !== 'replaced' && <button className={btn} onClick={() => { resendStatement(s.id); toast.success(`${s.number} sent again, unchanged`); }}>{s.status === 'sent' ? 'Resend' : 'Send'}</button>}</td>
          </tr>))}</tbody>
      </table></div>
      {!list.length && <Empty>No statements yet. Run month end to make them.</Empty>}
      {list.length > n && <div className="px-4 py-2"><button className="text-xs text-[#4D8EF7]" onClick={() => setN(x => x + 50)}>Show more ({list.length - n} left)</button></div>}
    </Panel>
  );
}
