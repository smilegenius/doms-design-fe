import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileUp, Plus } from 'lucide-react';
import { useToast } from '../../../../src/app/context/ToastContext';
import type { LabState, Payer } from '../model';
import { canSee, fmtD, owedBy, payerName, RULES } from '../engine';
import { addMoneyIn, allocate, allocationPlan, assignPayer, importCsv, useLab, useViewer } from '../store';
import { bankRef, matchedBy, MATCHED } from './compat';
import { btn, btnPrimary, Confirm, Empty, Field, gbp, input, Modal, PageTitle, Panel, Pill, Seg, Tabs, td, th, url, Warn } from '../kit';

// ── V1 · Money in: bank feed, recorded payments, CSV import, and allocation ──

const payerOptions = (l: LabState) => [
  ...l.practices.map(p => ({ key: `practice:${p.id}`, label: p.name })),
  ...l.dentists.filter(d => !d.duplicateOf).map(d => ({ key: `dentist:${d.id}`, label: `${d.name} (pays own bills)` })),
  ...l.groups.map(g => ({ key: `group:${g.id}`, label: g.headOffice.name })),
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const toPayer = (k: string): Payer => { const [type, id] = k.split(':'); return { type: type as Payer['type'], id }; };

export default function Money({ paymentId }: { paymentId?: string }) {
  const v = useViewer(); const navigate = useNavigate();
  if (!canSee(v, 'customerMoney')) return <Panel><div className="p-6 text-sm text-[#5A5568] space-y-3"><p>Money in is for Admin and Accounts.</p><button className={btn} onClick={() => navigate(url.home)}>Go to Home</button></div></Panel>;
  return paymentId ? <Allocate key={paymentId} id={paymentId} /> : <MoneyList />;
}

function MoneyList() {
  const l = useLab(); const navigate = useNavigate();
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const [record, setRecord] = useState(false);
  const [csv, setCsv] = useState(false);
  const open = l.moneyIn.filter(m => m.status === 'to-allocate');
  const unmatched = open.filter(m => !m.to);
  const list = tab === 'open' ? open.filter(m => !!m.to) : l.moneyIn.filter(m => m.status === 'allocated');
  const feed = l.moneyIn.filter(m => /feed|revolut/i.test(m.via));
  const lastFeed = feed.map(m => m.at).sort().pop();
  return (
    <div className="space-y-4 min-w-0">
      <PageTitle title="Money in" sub={l.xero.connected ? 'Payments from the bank feed, ones you record, and bank statement uploads. Match each to what it pays.' : 'Xero isn’t connected, so there is no bank feed: record payments or upload a bank statement CSV.'}
        right={<><button className={btn} onClick={() => setRecord(true)}><Plus className="w-3.5 h-3.5" /> Record a payment</button><button className={btn} data-tour="csv-import" onClick={() => setCsv(true)}><FileUp className="w-3.5 h-3.5" /> Upload bank CSV</button></>} />
      {l.xero.connected && <div data-tour="bank-feed" className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E0E0E6] bg-white px-4 py-2.5 text-xs text-[#5A5568]"><span className="w-2 h-2 rounded-full bg-[#10B981]" /><span className="font-medium text-[#030213]">Bank feed on</span> · Xero bank feed{l.id === 'northfield' ? ' and Revolut' : ''}, checked every few minutes{lastFeed ? ` · last payment ${fmtD(lastFeed)}` : ''}. Each payment is matched by invoice number, then name, then account number.</div>}
      {unmatched.length > 0 && (
        <Panel tour="unmatched" title={`${unmatched.length} ${unmatched.length === 1 ? 'payment' : 'payments'} to allocate by hand`} sub="No invoice number, name or account number in the reference matched an account. Choose who paid once and the bank name is remembered.">
          <ul className="divide-y divide-[#F0EFF6]">{unmatched.map(m => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-xs">
              <span className="flex-1 min-w-[200px]"><span className="font-semibold text-[#030213]">{gbp(m.amount)}</span> from “{m.payer}” · {fmtD(m.at)} · <Pill>{m.via}</Pill><span className="block text-[11px] text-[#717182] mt-0.5">Reference “{m.ref || 'none'}”{bankRef(m) ? ` · bank text ${bankRef(m)}` : ''}</span></span>
              <button className={btnPrimary} onClick={() => navigate(url.allocate(m.id))}>Choose who paid</button>
            </li>
          ))}</ul>
        </Panel>
      )}
      <Tabs value={tab} onChange={setTab} options={[{ value: 'open', label: 'To allocate', count: open.length - unmatched.length }, { value: 'done', label: 'Allocated', count: l.moneyIn.length - open.length }]} />
      <Panel tour="money-list">
        <div className="overflow-x-auto"><table className="w-full min-w-[620px]">
          <thead><tr><th className={th}>Date</th><th className={th}>From (bank)</th><th className={th}>Reference</th><th className={th}>Source · matched by</th><th className={`${th} text-right`}>Amount</th><th className={th}>Who it's from</th><th className={th} /></tr></thead>
          <tbody>{list.map(m => (
            <tr key={m.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => navigate(url.allocate(m.id))}>
              <td className={td}>{fmtD(m.at)}</td><td className={`${td} font-medium`}>{m.payer}</td><td className={`${td} text-[#5A5568]`}>{m.ref}</td><td className={td}><Pill tone={/feed|revolut/i.test(m.via) ? 'blue' : 'gray'}>{m.via}</Pill>{matchedBy(m) && <span data-tour="alloc-rule" className="block text-[10px] text-[#717182] mt-0.5">{MATCHED[matchedBy(m)!]}</span>}</td>
              <td className={`${td} text-right tabular-nums font-medium`}>{gbp(m.amount)}</td>
              <td className={td}>{m.to ? payerName(l, m.to) : <Pill tone="amber">Not known yet</Pill>}</td>
              <td className={td}>{m.status === 'allocated' ? <span className="text-[11px] text-[#047857]">{m.result?.replace(/ opening:[0-9.]+/, '')}</span> : <button className={btnPrimary}>{m.to ? 'Allocate' : 'Choose who'}</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!list.length && <Empty>{tab === 'open' ? (unmatched.length ? 'Only the payments above, waiting for you to choose who paid.' : 'Nothing waiting. New payments land here.') : 'Nothing allocated yet.'}</Empty>}
      </Panel>
      {record && <RecordModal onClose={() => setRecord(false)} />}
      {csv && <CsvModal onClose={() => setCsv(false)} />}
    </div>
  );
}

function RecordModal({ onClose }: { onClose: () => void }) {
  const l = useLab(); const navigate = useNavigate(); const { toast } = useToast();
  const opts = payerOptions(l);
  const [who, setWho] = useState(opts[0]?.key ?? '');
  const [amount, setAmount] = useState('');
  const [ref, setRef] = useState('');
  const [at, setAt] = useState(l.today);
  const ok = Number(amount) > 0 && who;
  return (
    <Modal title="Record a payment" sub="A cheque, cash, or a transfer you saw in the bank." onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!ok} onClick={() => { const p = toPayer(who); const id = addMoneyIn({ amount: Number(amount), payer: payerName(l, p), ref: ref || 'Recorded', via: 'Recorded', at, to: p }); toast.success(`${gbp(Number(amount))} recorded`); onClose(); navigate(url.allocate(id)); }}>Record and allocate</button></>}>
      <div className="space-y-3">
        <Field label="Who it's from"><select className={input} value={who} onChange={e => setWho(e.target.value)}>{opts.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</select></Field>
        <Field label="Amount (£)"><input className={input} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" /></Field>
        <Field label="Reference" hint="Invoice numbers in the reference are matched first."><input className={input} value={ref} onChange={e => setRef(e.target.value)} placeholder="e.g. INV-2421" /></Field>
        <Field label="Date"><input type="date" className={input} value={at} onChange={e => setAt(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function CsvModal({ onClose }: { onClose: () => void }) {
  const l = useLab(); const { toast } = useToast();
  const sample = l.id === 'coastline' ? `${l.today},640.00,HARBOUR DENTAL,Dec` : `${l.today},126.80,RODERICKS LEEDS,INV-2421`;
  const [text, setText] = useState(`date,amount,payer,reference\n${sample}`);
  const rows = text.split('\n').map(r => r.split(',').map(x => x.trim())).filter(r => r.length >= 4 && /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && Number(r[1]) > 0)
    .map(r => ({ date: r[0], amount: Number(r[1]), payer: r[2], ref: r.slice(3).join(',') }));
  return (
    <Modal title="Upload a bank statement (CSV)" sub="Money in only: date, amount, who from, reference. We match who it's from by name." onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!rows.length} onClick={() => { importCsv(rows); toast.success(`${rows.length} payment${rows.length > 1 ? 's' : ''} added to To allocate`); onClose(); }}>Add {rows.length} payment{rows.length === 1 ? '' : 's'}</button></>}>
      <div className="space-y-3">
        <Field label="Paste the CSV (or edit the example)"><textarea className={`${input} font-mono text-xs h-32`} value={text} onChange={e => setText(e.target.value)} /></Field>
        <p className="text-[11px] text-[#717182]">{rows.length} payment{rows.length === 1 ? '' : 's'} found{rows.length ? `, ${gbp(rows.reduce((n, r) => n + r.amount, 0))} in total` : ''}.</p>
      </div>
    </Modal>
  );
}

function Allocate({ id }: { id: string }) {
  const l = useLab(); const navigate = useNavigate(); const { toast } = useToast();
  const m = l.moneyIn.find(x => x.id === id);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [leftover, setLeftover] = useState<'part' | 'credit'>('part');
  const [who, setWho] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [changing, setChanging] = useState(false);
  if (!m) return <Panel><Empty>No such payment. <button className="text-[#4D8EF7] underline" onClick={() => navigate(url.money)}>Back to money in</button></Empty></Panel>;
  const opts = payerOptions(l);
  const plan = allocationPlan(m.id, excluded, leftover);
  const paying = plan.rows.filter(r => r.pays > 0);
  const hasPart = plan.rows.some(r => r.after === 'part');
  return (
    <div className="space-y-4 min-w-0">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(url.money)}><ArrowLeft className="w-3.5 h-3.5" /> Money in</button>
      <PageTitle title={`${gbp(m.amount)} from ${m.payer}`} sub={`${fmtD(m.at)} · ${m.via} · reference "${m.ref}"${bankRef(m) ? ` · bank text "${bankRef(m)}"` : ''}`} />
      {matchedBy(m) && m.to && <p data-tour="alloc-rule" className="text-[11px] text-[#717182] -mt-2">Found by: <span className="font-medium text-[#030213]">{MATCHED[matchedBy(m)!]}</span>{m.status !== 'allocated' ? ' · then the rule below picks the invoices' : ''}</p>}
      {(!m.to || changing) && m.status !== 'allocated' ? (
        <Warn action={{ label: 'This is who it’s from', onClick: () => { const k = who || opts[0].key; assignPayer(m.id, toPayer(k)); setChanging(false); toast.success(`Saved. Next time "${m.payer}" is matched to ${payerName(l, toPayer(k))}.`); } }}>
          <span className="block mb-1.5">{m.to ? 'Choose who it’s from.' : `We don't know who "${m.payer}" is. Choose once and we'll remember it.`}</span>
          <select aria-label="Who it's from" className={input} value={who || opts[0]?.key} onChange={e => setWho(e.target.value)}>{opts.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</select>
        </Warn>
      ) : m.to && (
        <p className="text-sm text-[#5A5568]">From <span className="font-semibold text-[#030213]">{payerName(l, m.to)}</span>, who owes {gbp(owedBy(l, m.to))}. {m.status !== 'allocated' && <button className="text-xs text-[#4D8EF7] hover:underline" onClick={() => setChanging(true)}>Not them?</button>}</p>
      )}
      {m.status === 'allocated' ? (
        <Panel tour="alloc-confirm" title="Allocated">
          <div className="px-4 py-3 text-sm text-[#030213] space-y-2">
            <p className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#047857]" /> {cap((m.result ?? '').replace(/ opening:[0-9.]+/, '').replace('balance from before', 'the balance from before go-live'))}</p>
            <p className="text-xs text-[#717182]">{l.xero.connected ? 'One batch payment went to Xero, ready to match the bank line.' : 'Recorded here. Xero isn’t connected, so it waits in the queue as "Not yet in Xero".'}</p>
            {m.to?.type === 'practice' && <button className={btn} onClick={() => navigate(url.customer(m.to!.id, 'payments'))}>Open the account</button>}
          </div>
        </Panel>
      ) : m.to && !changing && (
        <Panel tour="alloc-list" title="What it pays" sub={<span><span className="font-medium text-[#030213]">Rule: </span>{RULES[plan.rule as keyof typeof RULES]}</span>}>
          <div className="overflow-x-auto"><table className="w-full min-w-[520px]">
            <thead><tr><th className={th}>Pay?</th><th className={th}>Item</th><th className={th}>Date</th><th className={`${th} text-right`}>Owed</th><th className={`${th} text-right`}>This pays</th><th className={th}>After</th></tr></thead>
            <tbody>{plan.rows.map(r => (
              <tr key={r.id} className={r.include ? '' : 'opacity-50'}>
                <td className={td}><input type="checkbox" className="w-4 h-4 accent-[#4D8EF7] cursor-pointer" aria-label={`Include ${r.label}`} checked={r.include} onChange={e => setExcluded(x => e.target.checked ? x.filter(y => y !== r.id) : [...x, r.id])} /></td>
                <td className={`${td} font-medium`}>{r.label}{r.disputed && <span className="ml-1"><Pill tone="purple">Disputed</Pill></span>}{r.opening && <span className="block text-[11px] text-[#717182] font-normal">Can be paid like an invoice</span>}</td>
                <td className={td}>{r.opening ? 'Before go-live' : fmtD(r.date)}</td><td className={`${td} text-right tabular-nums`}>{gbp(r.owed)}</td>
                <td className={`${td} text-right tabular-nums font-medium`}>{r.pays ? gbp(r.pays) : '—'}</td>
                <td className={td}>{r.after === 'paid' ? <Pill tone="green">Paid</Pill> : r.after === 'part' ? <Pill tone="amber">Part paid</Pill> : <Pill>Still owed</Pill>}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {!plan.rows.length && <Empty>{payerName(l, m.to)} owes nothing. It all goes on as account credit.</Empty>}
          <div className="px-4 py-3 border-t border-[#F0EFF6] flex flex-wrap items-center gap-3">
            {(plan.left > 0 || hasPart) && <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A5568]"><span>What's left over:</span><Seg value={leftover} onChange={setLeftover} options={[{ value: 'part', label: 'Part-pay the next one' }, { value: 'credit', label: 'Keep as account credit' }]} /></div>}
            <span className="text-xs text-[#5A5568] flex-1">{gbp(paying.reduce((n, r) => n + r.pays, 0))} pays {paying.length} item{paying.length === 1 ? '' : 's'}{plan.left > 0 ? `, ${gbp(plan.left)} becomes account credit` : ''}.</span>
            <button data-tour="alloc-confirm" className={btnPrimary} onClick={() => setConfirm(true)}>Allocate {gbp(m.amount)}</button>
          </div>
        </Panel>
      )}
      {confirm && <Confirm title={`Allocate ${gbp(m.amount)}?`} items={[...paying.map(r => ({ key: r.id, label: `${r.label} · ${r.after === 'paid' ? 'paid' : 'part paid'}`, amount: r.pays })), ...(plan.left > 0 ? [{ key: 'left', label: 'Account credit', amount: plan.left }] : [])]}
        total={m.amount} action="Allocate" note={l.xero.connected ? 'One batch payment goes to Xero, ready to match the bank line.' : 'Recorded, not connected: it waits in the Xero queue.'} onClose={() => setConfirm(false)}
        onConfirm={() => { const r = allocate(m.id, excluded, leftover); toast.success(`Allocated: ${r.replace(/ opening:[0-9.]+/, '')}`); }} />}
    </div>
  );
}
