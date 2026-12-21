import { useState } from 'react';
import { CalendarRange, Download, FileText, Send } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { fmtDate, fmtShort } from '../format';
import { btn, btnPrimary, inputSm, Pill, Seg, td, th } from '../ui';
import { account, accountName, buildStatement, getV3, dentistsOf, prepareMonthEnd, prepareStatement, sendStatement, sendTo, statementPeriods, useV3, type Statement, type V3State } from './store';
import { Section, gbp } from './bits';
import { Modal } from './Credit';
import { BillTo, DocFooter, Letterhead, PayBox } from './Doc';

// ── Statements ───────────────────────────────────────────────────────────────
// For a whole account or one dentist at it; for a closed month (month end) or
// this month so far (month to date). Prepare one at any time, or run month end
// for every account (per dentist where the account wants that). Every
// statement is kept, so past ones can be opened, re-sent or downloaded.

export default function StatementsPage() {
  const s = useV3();
  const { toast } = useToast();
  const [prep, setPrep] = useState(false);
  const [run, setRun] = useState(false);
  const [acc, setAcc] = useState('');
  const [open, setOpen] = useState<Statement | null>(null);
  const rows = s.statements.filter(st => !acc || st.accountId === acc);
  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select value={acc} onChange={e => setAcc(e.target.value)} className={inputSm}><option value="">All accounts</option>{s.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <div className="flex gap-2">
          <button className={btn} onClick={() => setPrep(true)}><FileText className="w-3.5 h-3.5" /> Prepare a statement</button>
          <button className={btnPrimary} data-tour="month-end-run" onClick={() => setRun(true)}><CalendarRange className="w-3.5 h-3.5" /> Month-end statements</button>
        </div>
      </div>
      <StatementTable s={s} rows={rows} onOpen={setOpen} showAccount />
      {prep && <PrepareStatement s={s} onClose={() => setPrep(false)} onMade={id => { setPrep(false); setOpen(getStatement(id)); }} />}
      {run && <MonthEndRun s={s} onClose={() => setRun(false)} onDone={(n, sent) => { setRun(false); toast.success(`${n} statements ${sent ? 'prepared and sent' : 'prepared as drafts'}`); }} />}
      {open && <StatementDoc st={s.statements.find(x => x.id === open.id) ?? open} onClose={() => setOpen(null)} />}
    </div>
  );
}
const getStatement = (id: string) => getV3().statements.find(x => x.id === id) ?? null;

/** The account page's statements: prepare one (whole account or a dentist), and the past ones. */
export function AccountStatements({ s, accountId, dentist }: { s: V3State; accountId: string; dentist?: string | null }) {
  const [prep, setPrep] = useState(false);
  const [open, setOpen] = useState<Statement | null>(null);
  const rows = s.statements.filter(st => st.accountId === accountId && (!dentist || st.dentist === dentist));
  return (
    <Section title="Statements" sub="Month end or month to date, for the whole account or one dentist. Past statements stay here." right={<button className={btn} data-tour="prepare-statement" onClick={() => setPrep(true)}><FileText className="w-3.5 h-3.5" /> Prepare a statement</button>}>
      <StatementTable s={s} rows={rows} onOpen={setOpen} bare />
      {prep && <PrepareStatement s={s} accountId={accountId} onClose={() => setPrep(false)} onMade={id => { setPrep(false); setOpen(getStatement(id)); }} />}
      {open && <StatementDoc st={s.statements.find(x => x.id === open.id) ?? open} onClose={() => setOpen(null)} />}
    </Section>
  );
}

function StatementTable({ s, rows, onOpen, showAccount, bare }: { s: V3State; rows: Statement[]; onOpen: (st: Statement) => void; showAccount?: boolean; bare?: boolean }) {
  const table = (
    <div className="overflow-x-auto max-h-[460px]">
      <table className="w-full">
        <thead className="sticky top-0"><tr><th className={th}>Statement</th>{showAccount && <th className={th}>Account</th>}<th className={th}>For</th><th className={th}>Period</th><th className={`${th} text-right`}>Opening</th><th className={`${th} text-right`}>Closing</th><th className={th}>Status</th></tr></thead>
        <tbody>
          {rows.map(st => (
            <tr key={st.id} className="cursor-pointer hover:bg-[#F8F9FC]" onClick={() => onOpen(st)}>
              <td className={`${td} font-medium`}>{st.number}</td>
              {showAccount && <td className={td}>{accountName(s, st.accountId)}</td>}
              <td className={`${td} text-[#5A5568]`}>{st.dentist ?? 'Whole account'}</td>
              <td className={`${td} text-[#5A5568]`}>{st.kind === 'month-to-date' ? `Month to date, ${fmtShort(st.from)}–${fmtShort(st.to)}` : new Date(st.from).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</td>
              <td className={`${td} text-right tabular-nums text-[#717182]`}>{gbp(st.opening)}</td>
              <td className={`${td} text-right tabular-nums font-medium`}>{gbp(st.closing)}</td>
              <td className={td}>{st.status === 'sent' ? <span className="text-[#5A5568]"><Pill tone="green">Sent</Pill> {fmtShort(st.at)}</span> : <Pill tone="gray">Draft</Pill>}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={7} className="text-center text-xs text-[#A0A0B0] py-8">No statements yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
  return bare ? table : <Section title="Statements" sub={`${rows.length} kept. Click one to open, send or download it.`}>{table}</Section>;
}

export function PrepareStatement({ s, accountId, dentist: d0, onClose, onMade }: { s: V3State; accountId?: string; dentist?: string | null; onClose: () => void; onMade: (id: string) => void }) {
  const { toast } = useToast();
  const periods = statementPeriods();
  const [acc, setAcc] = useState(accountId ?? s.accounts[0].id);
  const [level, setLevel] = useState<'account' | 'dentist'>(d0 || account(s, acc)?.statement === 'dentist' ? 'dentist' : 'account');
  const ds = dentistsOf(s, acc);
  const [dentist, setDentist] = useState(d0 ?? ds[0] ?? '');
  const [period, setPeriod] = useState(periods[0].key);
  const p = periods.find(x => x.key === period)!;
  const who = level === 'dentist' && dentist ? dentist : null;
  const preview = buildStatement(s, acc, who, p.from, p.to, p.kind);
  const make = (send: boolean) => {
    const id = prepareStatement(acc, who, period);
    if (send) { const to = sendStatement(id); toast.success(to.length ? `Statement sent to ${to.join(', ')}` : 'Saved. No statement email on this account: add one, then send'); }
    else toast.success('Statement saved as a draft');
    onMade(id);
  };
  return (
    <Modal title="Prepare a statement" onClose={onClose} wide footer={<>
      <span className="mr-auto text-[#717182]">Closing balance <span className="font-semibold text-[#030213]">{gbp(preview.closing)}</span> · {preview.rows.length} entries</span>
      <button className={btn} onClick={onClose}>Cancel</button>
      <button className={btn} onClick={() => make(false)}>Save as draft</button>
      <button className={btnPrimary} onClick={() => make(true)}><Send className="w-3.5 h-3.5" /> Save and send</button>
    </>}>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="block"><span className="font-medium text-[#030213]">Account</span>
          <select disabled={!!accountId} value={acc} onChange={e => { setAcc(e.target.value); setDentist(dentistsOf(s, e.target.value)[0] ?? ''); }} className={`${inputSm} w-full mt-1`}>{s.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        </label>
        <div><span className="font-medium text-[#030213] block mb-1">For</span>
          <Seg value={level} onChange={setLevel} options={[{ value: 'account', label: 'Whole account' }, { value: 'dentist', label: 'One dentist' }]} />
          {level === 'dentist' && <select value={dentist} onChange={e => setDentist(e.target.value)} className={`${inputSm} w-full mt-1.5`}>{ds.map(d => <option key={d}>{d}</option>)}</select>}
        </div>
        <label className="block"><span className="font-medium text-[#030213]">Period</span>
          <select value={period} onChange={e => setPeriod(e.target.value)} className={`${inputSm} w-full mt-1`}>{periods.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
        </label>
      </div>
      <StatementBody st={{ ...preview, number: 'Preview' }} />
    </Modal>
  );
}

function MonthEndRun({ s, onClose, onDone }: { s: V3State; onClose: () => void; onDone: (n: number, sent: boolean) => void }) {
  const periods = statementPeriods();
  const [period, setPeriod] = useState(periods[1].key);
  const p = periods.find(x => x.key === period)!;
  const perDentist = s.accounts.filter(a => a.statement === 'dentist');
  const noEmail = s.accounts.filter(a => !sendTo(a, 'statements').length);
  return (
    <Modal title="Month-end statements" onClose={onClose} footer={<>
      <button className={btn} onClick={onClose}>Cancel</button>
      <button className={btn} onClick={() => onDone(prepareMonthEnd(period, false), false)}>Prepare as drafts</button>
      <button className={btnPrimary} onClick={() => onDone(prepareMonthEnd(period, true), true)}><Send className="w-3.5 h-3.5" /> Prepare and send all</button>
    </>}>
      <label className="block"><span className="font-medium text-[#030213]">Period</span>
        <select value={period} onChange={e => setPeriod(e.target.value)} className={`${inputSm} w-full mt-1`}>{periods.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
      </label>
      <p className="text-[#5A5568]">One statement per account for {fmtDate(p.from)} to {fmtDate(p.to)}, skipping accounts with nothing to show. {perDentist.length ? `${perDentist.map(a => a.name).join(', ')} ${perDentist.length === 1 ? 'gets' : 'get'} one per dentist (set on the account).` : ''}</p>
      {noEmail.length > 0 && <p className="px-3 py-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]">{noEmail.map(a => a.name).join(', ')}: no statement email, so theirs stay as drafts to print or send later.</p>}
    </Modal>
  );
}

export function StatementDoc({ st, onClose }: { st: Statement; onClose: () => void }) {
  const { toast } = useToast();
  return (
    <Modal title={`${st.number} · ${st.kind === 'month-to-date' ? 'month to date' : 'month end'}`} onClose={onClose} wide footer={<>
      <span className="mr-auto text-[#717182]">{st.status === 'sent' ? `Sent ${fmtDate(st.at)} to ${st.sentTo.join(', ') || '—'}` : 'Draft: not sent yet'}</span>
      <button className={btn} onClick={() => toast.info(`${st.number}.pdf downloaded (demo)`)}><Download className="w-3.5 h-3.5" /> Download PDF</button>
      <button className={btnPrimary} onClick={() => { const to = sendStatement(st.id); toast.success(to.length ? `${st.number} ${st.status === 'sent' ? 're-sent' : 'sent'} to ${to.join(', ')}` : 'No statement email on this account'); }}><Send className="w-3.5 h-3.5" /> {st.status === 'sent' ? 'Send again' : 'Send'}</button>
    </>}>
      <StatementBody st={st} />
    </Modal>
  );
}

function StatementBody({ st }: { st: Statement }) {
  const s = useV3();
  const a = account(s, st.accountId);
  return (
    <div className="border border-[#E0E0E6] rounded-xl p-5 space-y-4">
      <Letterhead s={s} title="Statement of account" meta={[['Statement', st.number], ['Period', `${fmtDate(st.from)} – ${fmtDate(st.to)}`], ['Date', fmtDate(st.at)]]} />
      <div className="grid sm:grid-cols-2 gap-4">
        <BillTo s={s} a={a} dentist={st.dentist ?? undefined} label="Account" what="statements" />
        <div className="grid grid-cols-4 gap-2 text-right">
          {[['Opening', st.opening], ['Invoiced', st.invoiced], ['Paid & credited', st.paid + st.credits], ['Balance', st.closing]].map(([l, v]) => <div key={l as string}><p className="text-[10px] uppercase tracking-wide text-[#A0A0B0]">{l}</p><p className={`tabular-nums ${l === 'Balance' ? 'text-sm font-semibold text-[#030213]' : 'text-[#5A5568]'}`}>{gbp(v as number)}</p></div>)}
        </div>
      </div>
      <table className="w-full border border-[#F0EFF6] rounded-lg">
        <thead><tr><th className={th}>Date</th><th className={th}>Ref</th><th className={th}>Details</th><th className={`${th} text-right`}>Charges</th><th className={`${th} text-right`}>Payments & credits</th><th className={`${th} text-right`}>Balance</th></tr></thead>
        <tbody>
          <tr><td className={td} colSpan={5}><span className="text-[#717182]">Opening balance{!st.dentist && a?.opening ? ' (includes what was owed before go-live)' : ''}</span></td><td className={`${td} text-right tabular-nums`}>{gbp(st.opening)}</td></tr>
          {st.rows.map((r, k) => (
            <tr key={k}>
              <td className={`${td} whitespace-nowrap text-[#5A5568]`}>{fmtShort(r.date)}</td><td className={`${td} font-medium whitespace-nowrap`}>{r.ref}</td><td className={td}>{r.desc}</td>
              <td className={`${td} text-right tabular-nums`}>{r.debit ? gbp(r.debit) : ''}</td><td className={`${td} text-right tabular-nums text-[#2E7D32]`}>{r.credit ? `−${gbp(r.credit)}` : ''}</td><td className={`${td} text-right tabular-nums`}>{gbp(r.balance)}</td>
            </tr>
          ))}
          {!st.rows.length && <tr><td colSpan={6} className="px-3 py-3 text-center text-[#A0A0B0]">Nothing happened in this period.</td></tr>}
          <tr><td colSpan={5} className="px-3 py-2.5 text-right font-medium text-[#030213]">Balance due</td><td className="px-3 py-2.5 text-right text-sm font-semibold tabular-nums">{gbp(st.closing)}</td></tr>
        </tbody>
      </table>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[['Not yet due', st.aged.current], ['1–30 days late', st.aged.d30], ['31–60 days late', st.aged.d60], ['Over 60 days', st.aged.d90]].map(([l, v]) => <div key={l as string} className={`rounded-lg px-2 py-1.5 ${(v as number) > 0 && l !== 'Not yet due' ? 'bg-[#FFF5F5] text-[#C62828]' : 'bg-[#F8F9FC] text-[#5A5568]'}`}><p className="text-[10px]">{l}</p><p className="font-semibold tabular-nums">{gbp(v as number)}</p></div>)}
      </div>
      <PayBox s={s} reference={`${a?.name ?? ''} ${st.number}`.trim()} />
      <DocFooter s={s} />
    </div>
  );
}
