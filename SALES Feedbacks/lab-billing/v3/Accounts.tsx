import { useState } from 'react';
import { LateFees } from './Late';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Coins, FileMinus, FilePlus, FileText, LineChart, Plus, Trash2, X } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { addDays, fmtShort, today } from '../format';
import { btn, btnPrimary, input, inputSm, Seg, td, th } from '../ui';
import { account, isOverdue, addNote, chargeLateFees, createList, dentistLimitFor, dentistsOf, lateFees, lateTotal, newInvoice, overLimit, overdueBy, overdueByDentist, owedBy, owedByDentist, owedOn, recordPayment, sendTo, setContacts, setDentistLimit, total, updateAccount, useV3, type Contact, type V3State } from './store';
import { AccountStatements, PrepareStatement, StatementDoc } from './Statements';
import { AccountCreditModal, CreditNotesList } from './Credit';
import { HealthChip, Section, StatusPill, accountUrl, allocateUrl, base, gbp, invoiceUrl, lastPayment } from './bits';
import { ThreeNumbers, TodoList } from './Home';

// ── Accounts: the lab-wide table, and one account in the Home shape ──────────

export function AccountsList() {
  const s = useV3();
  const navigate = useNavigate();
  return (
    <div className="max-w-6xl">
      <Section title="Accounts" sub="Practices pay by default; a dentist who pays their own bills has an account of their own. Click a dentist to see the account through them.">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={th}>Account</th><th className={th}>Dentists</th><th className={`${th} text-right`}>Owed</th><th className={`${th} text-right`}>Overdue</th><th className={th}>Last payment</th><th className={th}>Invoiced</th><th className={th}>Statement</th><th className={th}>Prices</th><th className={th}>Health</th></tr></thead>
            <tbody>
              {s.accounts.map(a => {
                const od = overdueBy(s, a.id); const lp = lastPayment(s, a.id);
                return (
                  <tr key={a.id} onClick={() => navigate(accountUrl(a.id))} className="cursor-pointer hover:bg-[#F8F9FC]">
                    <td className={`${td} font-medium`}>{a.name}{!sendTo(a, 'invoices').length && <span className="ml-1.5 text-[10px] text-[#C62828]">no billing email</span>}</td>
                    <td className={td} onClick={e => e.stopPropagation()}><div className="flex flex-wrap gap-1">{dentistsOf(s, a.id).map(d => { const over = overLimit(s, a.id, d)?.who === 'dentist'; return <button key={d} onClick={() => navigate(`${accountUrl(a.id)}?dentist=${encodeURIComponent(d)}`)} className={`px-1.5 py-px rounded-full text-[10px] font-medium ${over ? 'bg-[#FFEBEE] text-[#C62828]' : 'bg-[#F3F3F5] text-[#5A5568] hover:bg-[#EEF4FF] hover:text-[#1565C0]'}`}>{d}</button>; })}</div></td>
                    <td className={`${td} text-right tabular-nums`}>{gbp(owedBy(s, a.id))}</td>
                    <td className={`${td} text-right tabular-nums ${od ? 'text-[#C62828]' : 'text-[#A0A0B0]'}`}>{od ? gbp(od) : '—'}{overLimit(s, a.id)?.who === 'practice' && <span className="ml-1 px-1.5 py-px rounded-full bg-[#FFEBEE] text-[9px] font-semibold">OVER LIMIT</span>}</td>
                    <td className={`${td} text-[#5A5568]`}>{lp ? fmtShort(lp) : '—'}</td>
                    <td className={`${td} text-[#5A5568]`}>{a.billing === 'month-end' ? 'Once a month' : 'Per case'}</td>
                    <td className={`${td} text-[#5A5568]`}>Per {a.statement}</td>
                    <td className={`${td} text-[#5A5568]`}>{a.priceListId ? s.lists.find(l => l.id === a.priceListId)?.name : 'Main price list'}</td>
                    <td className={td}><HealthChip s={s} a={a} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

export function AccountPage({ id }: { id: string }) {
  const s = useV3();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { toast } = useToast();
  const a = account(s, id);
  const dentist = new URLSearchParams(search).get('dentist');
  const [paying, setPaying] = useState(false);
  const [modal, setModal] = useState<'statement' | 'credit' | null>(null);
  const [openSt, setOpenSt] = useState<string | null>(null);
  if (!a) return <p className="text-sm text-[#717182]">No such account in this sandbox.</p>;
  const setDentist = (d: string | null) => navigate(accountUrl(id) + (d ? `?dentist=${encodeURIComponent(d)}` : ''), { replace: true });
  const invs = s.invoices.filter(i => i.accountId === id && (!dentist || i.dentist === dentist)).sort((x, y) => (y.sentAt ?? y.receivedAt).localeCompare(x.sentAt ?? x.receivedAt));
  const flag = overLimit(s, id, dentist ?? undefined);
  const st = openSt ? s.statements.find(x => x.id === openSt) : null;
  return (
    <div className="space-y-5 max-w-5xl">
      <button className="inline-flex items-center gap-1 text-xs text-[#717182] hover:text-[#030213]" onClick={() => navigate(`${base}/accounts`)}><ArrowLeft className="w-3.5 h-3.5" /> Accounts</button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><h2 className="text-xl font-semibold text-[#030213]">{a.name}</h2><HealthChip s={s} a={a} />{dentist && <button onClick={() => setDentist(null)} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[11px] font-semibold text-[#1565C0]">{dentist} <X className="w-3 h-3" /></button>}</div>
          <p className="text-xs text-[#717182] mt-0.5">{sendTo(a, 'invoices').join(', ') || 'No billing email yet'} · {a.billing === 'month-end' ? 'one invoice a month' : 'invoiced per case'} · statement per {a.statement}{a.credit > 0 ? ` · ${gbp(a.credit)} credit` : ''}{a.opening > 0 ? ` · ${gbp(a.opening)} from before go-live (in Xero)` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2" data-tour="account-actions">
          <button className={btn} onClick={() => navigate(`${base}/insights/practice/${encodeURIComponent(a.id)}`)}><LineChart className="w-3.5 h-3.5" /> Insights</button>
          <button className={btn} data-tour="new-invoice" onClick={() => { const nid = newInvoice(id, dentist ?? ''); navigate(invoiceUrl(nid)); }}><FilePlus className="w-3.5 h-3.5" /> New invoice</button>
          <button className={btn} data-tour="new-statement" onClick={() => setModal('statement')}><FileText className="w-3.5 h-3.5" /> Statement</button>
          <button className={btn} data-tour="account-credit" onClick={() => setModal('credit')}><FileMinus className="w-3.5 h-3.5" /> Credit note</button>
          <button data-tour="record-payment" className={btnPrimary} onClick={() => setPaying(true)}><Coins className="w-3.5 h-3.5" /> Record payment</button>
        </div>
      </div>
      {flag && <p className="px-4 py-2.5 rounded-xl border border-[#F5C2C2] bg-[#FFF5F5] text-xs text-[#7F1D1D]"><span className="font-semibold text-[#C62828]">Over the overdue limit: </span>{flag.who === 'practice' ? a.name : dentist} has {gbp(flag.overdue)} overdue against a {gbp(flag.limit)} limit. New scans are flagged on arrival.</p>}
      {dentist ? <DentistNumbers s={s} id={id} dentist={dentist} /> : <ThreeNumbers s={s} accountId={id} />}
      {!dentist && <TodoList s={s} accountId={id} />}
      <Dentists s={s} id={id} picked={dentist} onPick={setDentist} />
      <LateFees s={s} id={id} />
      <Section title={dentist ? `${dentist}'s invoices` : 'Invoices'} sub={`${invs.length} on Smile Genius`}>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full">
            <thead className="sticky top-0"><tr><th className={th}>Invoice</th><th className={th}>Issued · due</th><th className={th}>Patient · dentist</th><th className={th}>Status</th><th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Owed</th></tr></thead>
            <tbody>
              {invs.map(i => (
                <tr key={i.id} onClick={() => navigate(invoiceUrl(i.id))} className="cursor-pointer hover:bg-[#F8F9FC]">
                  <td className={`${td} font-medium`}>{i.number ?? (i.caseId || 'New invoice')}{i.late && <span className="ml-1.5 text-[10px] text-[#B45309]">late fees</span>}</td>
                  <td className={`${td} text-[#5A5568] whitespace-nowrap`}>{fmtShort(i.sentAt ?? i.receivedAt)}{i.dueAt && <span className={`block text-[10px] ${isOverdue(i) ? 'text-[#C62828]' : 'text-[#A0A0B0]'}`}>due {fmtShort(i.dueAt)}</span>}</td>
                  <td className={td}>{i.patient || i.what} <span className="text-[#A0A0B0]">· {i.dentist || 'whole account'}</span></td>
                  <td className={td}><StatusPill i={i} /></td>
                  <td className={`${td} text-right tabular-nums`}>{gbp(total(i))}</td>
                  <td className={`${td} text-right tabular-nums ${owedOn(i) ? '' : 'text-[#A0A0B0]'}`}>{owedOn(i) ? gbp(owedOn(i)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <AccountStatements s={s} accountId={id} dentist={dentist} />
      {s.creditNotes.some(c => c.accountId === id) && <CreditNotesList s={s} accountId={id} />}
      <AccountSettings s={s} id={id} />
      <AccountPrices s={s} id={id} />
      <Notes s={s} id={id} />
      {paying && <RecordPayment s={s} id={id} onClose={() => setPaying(false)} />}
      {modal === 'credit' && <AccountCreditModal s={s} accountId={id} dentist={dentist} onClose={() => setModal(null)} />}
      {modal === 'statement' && <PrepareStatement s={s} accountId={id} dentist={dentist} onClose={() => setModal(null)} onMade={sid => { setModal(null); setOpenSt(sid); toast.success('Statement prepared'); }} />}
      {st && <StatementDoc st={st} onClose={() => setOpenSt(null)} />}
    </div>
  );
}

/** Owed, overdue and work this month for one dentist at the account. */
function DentistNumbers({ s, id, dentist }: { s: V3State; id: string; dentist: string }) {
  const mine = s.invoices.filter(i => i.accountId === id && i.dentist === dentist);
  const owed = owedByDentist(s, id, dentist), od = overdueByDentist(s, id, dentist);
  const ym = today().slice(0, 7);
  const month = mine.filter(i => (i.sentAt ?? i.receivedAt).startsWith(ym)).reduce((n, i) => n + total(i), 0);
  const lim = dentistLimitFor(s, account(s, id), dentist);
  const card = 'bg-white border border-[#E0E0E6] rounded-xl px-4 py-3.5';
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className={card}><p className="text-xs text-[#717182]">{dentist} owes</p><p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{gbp(owed)}</p><p className={`text-xs mt-0.5 ${od ? 'text-[#C62828] font-medium' : 'text-[#A0A0B0]'}`}>{od ? `${gbp(od)} overdue` : 'Nothing overdue'}</p></div>
      <div className={card}><p className="text-xs text-[#717182]">Work this month</p><p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{gbp(month)}</p><p className="text-xs text-[#A0A0B0] mt-0.5">{mine.length} invoices on Smile Genius</p></div>
      <div className={card}><p className="text-xs text-[#717182]">Overdue limit</p><p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{lim ? gbp(lim) : 'None'}</p><p className={`text-xs mt-0.5 ${lim && od > lim ? 'text-[#C62828] font-medium' : 'text-[#A0A0B0]'}`}>{lim && od > lim ? 'Over: new scans are flagged' : 'Within the limit'}</p></div>
    </div>
  );
}

/** Every dentist at the account: what they send, owe and how late; click one to see the account through them. */
function Dentists({ s, id, picked, onPick }: { s: V3State; id: string; picked: string | null; onPick: (d: string | null) => void }) {
  const a = account(s, id)!;
  const ds = dentistsOf(s, id);
  if (!ds.length) return null;
  const year = addDays(today(), -365);
  return (
    <Section tour="dentists-breakdown" title="Dentists" sub={`${ds.length} at ${a.name}. Click one to filter the invoices, statements and numbers to them.`} right={picked ? <button className={btn} onClick={() => onPick(null)}>Whole account</button> : undefined}>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className={th}>Dentist</th><th className={`${th} text-right`}>Cases (12 mo)</th><th className={`${th} text-right`}>Invoiced (12 mo)</th><th className={`${th} text-right`}>Owed</th><th className={`${th} text-right`}>Overdue</th><th className={th}>Last case</th><th className={th}>Overdue limit</th></tr></thead>
          <tbody>{ds.map(d => {
            const mine = s.invoices.filter(i => i.accountId === id && i.dentist === d && i.receivedAt >= year);
            const od = overdueByDentist(s, id, d); const lim = dentistLimitFor(s, a, d);
            const last = mine.map(i => i.receivedAt).sort().pop();
            return (
              <tr key={d} data-tour={`dentist-row-${d.replace(/\W+/g, '-')}`} onClick={() => onPick(picked === d ? null : d)} className={`cursor-pointer hover:bg-[#F8F9FC] ${picked === d ? 'bg-[#F5F9FF]' : ''}`}>
                <td className={`${td} font-medium`}>{d}</td>
                <td className={`${td} text-right tabular-nums`}>{mine.filter(i => i.caseId).length}</td>
                <td className={`${td} text-right tabular-nums`}>{gbp(mine.filter(i => i.number).reduce((n, i) => n + total(i), 0))}</td>
                <td className={`${td} text-right tabular-nums`}>{gbp(owedByDentist(s, id, d))}</td>
                <td className={`${td} text-right tabular-nums ${od ? 'text-[#C62828] font-medium' : 'text-[#A0A0B0]'}`}>{od ? gbp(od) : '—'}{lim > 0 && od > lim && <span className="ml-1 px-1.5 py-px rounded-full bg-[#FFEBEE] text-[9px] font-semibold">OVER LIMIT</span>}</td>
                <td className={`${td} text-[#5A5568]`}>{last ? fmtShort(last) : '—'}</td>
                <td className={td} onClick={e => e.stopPropagation()}>
                  <input type="number" min={0} placeholder={`£${s.setup.limits.dentist} (lab default)`} defaultValue={a.dentistLimits?.[d] ?? ''} onBlur={e => setDentistLimit(id, d, e.target.value === '' ? null : Number(e.target.value))} className={`${inputSm} w-36`} />
                </td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </Section>
  );
}

function AccountSettings({ s, id }: { s: V3State; id: string }) {
  const a = account(s, id)!;
  return (
    <Section title="How this account is billed">
      <div className="grid sm:grid-cols-2 gap-4 p-4 text-xs">
        <div><p className="font-medium text-[#030213] mb-1">Invoice</p><Seg value={a.billing} onChange={v => updateAccount(id, { billing: v })} options={[{ value: 'per-case', label: 'Per case' }, { value: 'month-end', label: 'Once a month' }]} /></div>
        <div><p className="font-medium text-[#030213] mb-1">Statement</p><Seg value={a.statement} onChange={v => updateAccount(id, { statement: v })} options={[{ value: 'practice', label: 'One for the practice' }, { value: 'dentist', label: 'One per dentist' }]} /></div>
        <div data-tour="account-limit"><p className="font-medium text-[#030213] mb-1">Overdue limit for the practice</p>
          <input type="number" min={0} defaultValue={a.limit ?? ''} placeholder={`£${s.setup.limits.practice} (lab default)`} onBlur={e => updateAccount(id, { limit: e.target.value === '' ? null : Number(e.target.value) })} className={`${inputSm} w-44`} />
          <p className="text-[#A0A0B0] mt-1">Scans are flagged when the overdue balance is over it. Dentist limits are in the Dentists table.</p></div>
      </div>
      <Contacts s={s} id={id} />
    </Section>
  );
}

/** Several billing emails; each can get invoices, statements, or both. */
function Contacts({ s, id }: { s: V3State; id: string }) {
  const a = account(s, id)!;
  const [add, setAdd] = useState('');
  const ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(add.trim());
  const set = (k: number, patch: Partial<Contact>) => setContacts(id, a.emails.map((e, j) => (j === k ? { ...e, ...patch } : e)));
  return (
    <div className="px-4 pb-4" data-tour="billing-emails">
      <p className="text-xs font-medium text-[#030213] mb-1">Billing emails <span className="font-normal text-[#717182]">· choose what each one gets</span></p>
      <div className={`rounded-lg border ${a.emails.length ? 'border-[#E0E0E6]' : 'border-[#F5C2C2] bg-[#FFF5F5]'}`}>
        {a.emails.map((e, k) => (
          <div key={e.address} className="flex flex-wrap items-center gap-3 px-3 py-2 border-b border-[#F0EFF6] last:border-0 text-xs">
            <span className="flex-1 min-w-[200px] font-medium text-[#030213]">{e.address}</span>
            <label className="inline-flex items-center gap-1.5 text-[#5A5568]"><input type="checkbox" className="accent-[#4D8EF7]" checked={e.invoices} onChange={() => set(k, { invoices: !e.invoices })} /> Invoices & credit notes</label>
            <label className="inline-flex items-center gap-1.5 text-[#5A5568]"><input type="checkbox" className="accent-[#4D8EF7]" checked={e.statements} onChange={() => set(k, { statements: !e.statements })} /> Statements</label>
            <button title="Remove" className="text-[#A0A0B0] hover:text-[#C62828]" onClick={() => setContacts(id, a.emails.filter((_, j) => j !== k))}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
        {!a.emails.length && <p className="px-3 py-2 text-xs text-[#C62828]">No billing email: invoices print with the case and statements wait as drafts.</p>}
      </div>
      <div className="flex gap-2 mt-2">
        <input value={add} onChange={e => setAdd(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && ok) { setContacts(id, [...a.emails, { address: add.trim(), invoices: true, statements: true }]); setAdd(''); } }} placeholder="Add another email, e.g. bookkeeper@…" className={`${inputSm} flex-1`} />
        <button className={btn} disabled={!ok || a.emails.some(e => e.address === add.trim())} onClick={() => { setContacts(id, [...a.emails, { address: add.trim(), invoices: true, statements: true }]); setAdd(''); }}><Plus className="w-3 h-3" /> Add email</button>
      </div>
    </div>
  );
}

/** The account's prices: the main list, or its own list on top of it. */
function AccountPrices({ s, id }: { s: V3State; id: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const a = account(s, id)!;
  const list = a.priceListId ? s.lists.find(l => l.id === a.priceListId) : null;
  const [making, setMaking] = useState(false);
  const [mode, setMode] = useState<'blank' | 'percent' | 'copy'>('percent');
  const [pct, setPct] = useState('5');
  const [copy, setCopy] = useState(s.lists[0]?.id ?? '');
  const shared = list ? s.accounts.filter(x => x.priceListId === list.id && x.id !== id) : [];
  return (
    <Section tour="account-prices" title="Prices" sub={list ? `Its own list: ${Object.keys(list.prices).length} items differ from the main list; everything else comes from the main list.` : 'Uses the main price list. Give it its own prices only if you\'ve agreed different ones.'}
      right={<>
        <select value={a.priceListId ?? ''} onChange={e => updateAccount(id, { priceListId: e.target.value || null })} className={inputSm}><option value="">Main price list</option>{s.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        {!list && <button className={btn} onClick={() => setMaking(m => !m)}><Plus className="w-3 h-3" /> Its own prices</button>}
        {list && <button className={btn} onClick={() => navigate(`${base}/prices?list=${list.id}`)}>Edit {list.name}</button>}
      </>}>
      {making && (
        <div className="flex flex-wrap items-end gap-2 px-4 py-3 bg-[#F8F9FC] border-b border-[#F0EFF6] text-xs">
          <Seg value={mode} onChange={setMode} options={[{ value: 'percent', label: '% off the main list' }, { value: 'copy', label: 'Copy another list' }, { value: 'blank', label: 'Type a few prices' }]} />
          {mode === 'percent' && <input type="number" value={pct} onChange={e => setPct(e.target.value)} className={`${inputSm} w-16`} />}
          {mode === 'copy' && <select value={copy} onChange={e => setCopy(e.target.value)} className={inputSm}>{s.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}
          <button className={btnPrimary} onClick={() => { const lid = createList(`${a.name} prices`, [id], { mode, pct: Number(pct), copyId: copy }); setMaking(false); toast.success('Price list created. Set the prices you agreed'); navigate(`${base}/prices?list=${lid}`); }}>Create</button>
        </div>
      )}
      {list ? (
        <table className="w-full">
          <thead><tr><th className={th}>Item</th><th className={`${th} text-right`}>Main list</th><th className={`${th} text-right`}>{a.name}</th><th className={`${th} text-right`}>Difference</th></tr></thead>
          <tbody>{s.items.filter(it => list.prices[it.id] != null).map(it => { const d = list.prices[it.id] - it.priv; return (
            <tr key={it.id}><td className={`${td} font-medium`}>{it.name}</td><td className={`${td} text-right tabular-nums text-[#717182]`}>{gbp(it.priv)}</td><td className={`${td} text-right tabular-nums font-medium text-[#1565C0]`}>{gbp(list.prices[it.id])}</td><td className={`${td} text-right tabular-nums ${d < 0 ? 'text-[#2E7D32]' : 'text-[#B45309]'}`}>{d > 0 ? '+' : ''}{gbp(d)}</td></tr>); })}</tbody>
        </table>
      ) : null}
      {list && <p className="px-4 py-2 text-[11px] text-[#717182]">{shared.length ? `Shared with ${shared.map(x => x.name).join(', ')}. ` : ''}{list.note ?? ''} NHS items use the NHS price.</p>}
    </Section>
  );
}

export function Notes({ s, id }: { s: V3State; id: string }) {
  const a = account(s, id)!;
  const [text, setText] = useState('');
  return (
    <Section title="Notes" sub="Everyone who opens this account sees them.">
      <ul className="px-4 py-3 space-y-2">
        {a.notes.map((n, k) => <li key={k} className="text-xs"><span className="text-[#A0A0B0]">{fmtShort(n.at)} · {n.by}</span><p className="text-[#030213]">{n.text}{n.remind && <span className="ml-1.5 text-[#1565C0]">· reminder on Home {fmtShort(n.remind)}</span>}</p></li>)}
        {!a.notes.length && <li className="text-xs text-[#A0A0B0]">No notes yet.</li>}
      </ul>
      <div className="flex gap-2 px-4 pb-4"><input value={text} onChange={e => setText(e.target.value)} placeholder="Add a note" className={`${inputSm} flex-1`} /><button className={btn} disabled={!text.trim()} onClick={() => { addNote(id, text.trim()); setText(''); }}><Plus className="w-3 h-3" /> Add</button></div>
    </Section>
  );
}

function RecordPayment({ s, id, onClose }: { s: V3State; id: string; onClose: () => void }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [amount, setAmount] = useState('');
  const [at, setAt] = useState(today());
  const [ref, setRef] = useState('');
  const v = Number(amount);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#030213]/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#030213]">Record a payment from {account(s, id)?.name}</h3>
        <p className="text-xs text-[#717182]">From a remittance email or a glance at the bank. Amount and date, nothing else. We check Xero first, so it's never allocated twice.</p>
        <label className="block text-xs font-medium text-[#030213]">Amount<input autoFocus type="number" value={amount} onChange={e => setAmount(e.target.value)} className={`${input} mt-1`} placeholder="1000.00" /></label>
        <label className="block text-xs font-medium text-[#030213]">Date<input type="date" value={at} onChange={e => setAt(e.target.value)} className={`${input} mt-1`} /></label>
        <label className="block text-xs font-medium text-[#030213]">Reference <span className="font-normal text-[#A0A0B0]">(optional)</span><input value={ref} onChange={e => setRef(e.target.value)} className={`${input} mt-1`} placeholder="e.g. INV-2330" /></label>
        <div className="flex justify-end gap-2 pt-1">
          <button className={btn} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={!(v > 0)} onClick={() => { const pid = recordPayment(id, v, at, ref.trim() || 'Recorded payment'); toast.success('Checked Xero: not allocated there. Now choose the invoices'); onClose(); navigate(allocateUrl(pid)); }}>Next: allocate</button>
        </div>
      </div>
    </div>
  );
}
