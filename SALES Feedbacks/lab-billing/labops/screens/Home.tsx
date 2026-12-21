import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { confirmAccept, hideChecklist, sendReady, useLab, useViewer } from '../store';
import { heldForMoney } from './compat';
import { canSee, overdueBy, fmtD, invTotal, isOverdue, lateFees, lateTotal, openingLeft, overLimit, owedOn, payerName, practice } from '../engine';
import { daysBetween, lastWorkingDay, monthOf } from '../../format';
import type { LabState, Viewer } from '../model';
import { btn, btnPrimary, Confirm, Empty, gbp, Modal, PageTitle, Panel, Pill, Stat, url } from '../kit';
import { SETUP_STEPS, setupProgress } from './Setup';

// ── Home: setup checklist, three money numbers, To do ────────────────────────
// To do is one list for the whole lab; each person sees only what their access
// allows. Every line opens its list first; nothing runs without a confirm.

interface TodoItem { key: string; label: ReactNode; amount?: number; to?: string; act?: { label: string; run: () => void; danger?: boolean } }
export interface Todo { key: string; label: string; why: string; tone: 'red' | 'amber' | 'blue' | 'gray'; items: TodoItem[]; bulk?: { label: string; run: (keys: string[]) => void; total?: boolean }; open?: string }

const OPEN = ['Shipped', 'Delivered', 'Cancelled', 'Not Approved'];

/** Every To do line this viewer can act on, most urgent first. */
export function todoLines(l: LabState, v: Viewer): Todo[] {
  const out: Todo[] = [];
  const r = v.role;
  const admin = r === 'admin', acc = r === 'accounts', full = r === 'full', money = admin || acc;
  const prices = canSee(v, 'prices');
  const caseLabel = (id: string) => { const c = l.cases.find(x => x.id === id)!; return `${c.caseNo} · ${c.patient} · ${practice(l, c.practiceId)?.name ?? ''}`; };
  const both = l.setup.invoicing.on;

  if (admin && !both && !l.setup.hidden) {
    const p = setupProgress(l);
    out.push({ key: 'setup', label: `Setup: ${p.done} of ${p.total} done`, why: 'Shows until invoicing is switched on.', tone: 'blue', open: url.setup(), items: SETUP_STEPS.filter(s => s.n > 0 || p.show0).filter(s => !l.setup.done[s.n]).map(s => ({ key: `s${s.n}`, label: `Step ${s.n}: ${s.title}${l.setup.assigned[s.n] ? ` · given to ${l.people.find(p2 => p2.id === l.setup.assigned[s.n])?.name}` : ''}`, to: url.setup(s.n) })) });
  }
  // Someone was given a setup step.
  const mine = Object.entries(l.setup.assigned).filter(([n, who]) => who === v.personId && !l.setup.done[Number(n)]);
  if (!admin && mine.length) out.push({ key: 'setup-mine', label: `${mine.length} setup ${mine.length === 1 ? 'step' : 'steps'} given to you`, why: 'An admin asked you to do this step.', tone: 'blue', items: mine.map(([n]) => ({ key: n, label: `Step ${n}: ${SETUP_STEPS.find(s => s.n === Number(n))?.title}`, to: url.setup(Number(n)) })) });

  if (money) {
    const waiting = l.cases.filter(c => c.flags.waitingConfirm && !c.accepted && !c.lines.every(x => OPEN.includes(x.status)));
    if (waiting.length) out.push({ key: 'confirm', label: `${waiting.length} ${waiting.length === 1 ? 'case' : 'cases'} waiting for accounts to confirm`, why: 'The account is over its overdue limit or on stop, so accepting needs a yes from accounts.', tone: 'red',
      items: waiting.map(c => ({ key: c.id, label: <span>{caseLabel(c.id)}<span className="block text-[11px] text-[#C62828]">{c.flags.overLimit ?? practice(l, c.practiceId)?.onStop ?? ''}</span></span>, to: url.case(c.id), act: { label: 'Confirm', run: () => confirmAccept(c.id) } })) });
    const flagged = l.cases.filter(c => c.flags.overLimit && !c.flags.waitingConfirm && c.lines.some(x => !OPEN.includes(x.status)));
    if (flagged.length) out.push({ key: 'over-limit', label: `${flagged.length} ${flagged.length === 1 ? 'scan' : 'scans'} from accounts over their overdue limit`, why: 'Production sees nothing and the work carries on. Chase the money or put the account on stop.', tone: 'red', items: flagged.map(c => ({ key: c.id, label: <span>{caseLabel(c.id)}<span className="block text-[11px] text-[#C62828]">{c.flags.overLimit}</span></span>, to: url.customer(c.practiceId) })) });
    const ready = l.invoices.filter(i => i.status === 'ready');
    if (ready.length) out.push({ key: 'ready', label: `${ready.length} ${ready.length === 1 ? 'invoice' : 'invoices'} ready to send`, why: 'Made at ship but not sent yet: someone chose Send later, or shipped without seeing prices.', tone: 'amber', open: url.invoices('ready'),
      items: ready.map(i => ({ key: i.id, label: `${payerName(l, i.payer)} · ${i.lines.filter(x => x.caseNo).map(x => x.caseNo).filter((x, k, a) => a.indexOf(x) === k).join(', ') || 'no case'}`, amount: invTotal(l, i), to: url.invoice(i.id) })),
      bulk: { label: 'Send', total: true, run: keys => sendReady(keys) } });
    const toAlloc = l.moneyIn.filter(m => m.status === 'to-allocate');
    const byHand = toAlloc.filter(m => !m.to);
    if (byHand.length) out.push({ key: 'unmatched', label: `${byHand.length} ${byHand.length === 1 ? 'payment' : 'payments'} to allocate by hand`, why: 'No invoice number, name or account number in the reference matched an account. Choose who paid, then allocate.', tone: 'red', open: url.money, items: byHand.map(m => ({ key: m.id, label: `${m.payer} · ${m.ref || 'no reference'}`, amount: m.amount, to: url.allocate(m.id) })) });
    const matched = toAlloc.filter(m => !!m.to);
    if (matched.length) out.push({ key: 'money-in', label: `${matched.length} ${matched.length === 1 ? 'payment' : 'payments'} to allocate`, why: 'Money arrived and we know who it is from. Check the invoices it pays, then confirm.', tone: 'amber', open: url.money, items: matched.map(m => ({ key: m.id, label: `${m.payer} · ${m.ref || 'no reference'}`, amount: m.amount, to: url.allocate(m.id) })) });
    const late = l.rules.late.on ? l.practices.map(p => ({ p, f: lateFees(l, { type: 'practice', id: p.id }) })).filter(x => x.f.length && !x.p.lateOff) : [];
    if (late.length && !l.rules.late.auto) out.push({ key: 'late', label: `${late.length} ${late.length === 1 ? 'account' : 'accounts'} with late payment charges due`, why: 'Late payment is on but not automatic: charge them from the account.', tone: 'amber', items: late.map(x => ({ key: x.p.id, label: x.p.name, amount: lateTotal(x.f), to: url.customer(x.p.id) })) });
    const chase = l.practices.map(p => ({ p, o: overdueBy(l, { type: 'practice', id: p.id }), hit: overLimit(l, p.id) })).filter(x => x.o > 0).sort((a, b) => b.o - a.o);
    const dHits = l.dentists.filter(d => d.limit != null).flatMap(d => l.links.filter(k => k.dentistId === d.id).map(k => ({ d, k, hit: overLimit(l, k.practiceId, d.id) })).filter(x => x.hit?.who === 'dentist').slice(0, 1));
    const overN = chase.filter(x => x.hit).length + dHits.length;
    if (chase.length) out.push({ key: 'overdue', label: `${chase.length} ${chase.length === 1 ? 'account' : 'accounts'} with overdue invoices${overN ? `, ${overN} over their limit` : ''}`, why: 'Past their due date and not paid. Open an account to see the invoices, send a statement or put it on stop.', tone: 'red', open: url.accounts,
      items: [...chase.map(x => ({ key: x.p.id, label: `${x.p.name}${x.hit ? ' · over limit' : ''}${x.p.onStop ? ' · on stop' : ''}`, amount: x.o, to: url.customer(x.p.id) })),
        ...dHits.map(x => ({ key: `d-${x.d.id}`, label: `${x.d.name} · over their own dentist limit`, amount: x.hit!.amount, to: url.dentist(x.d.id) }))] });
    const ym = monthOf(l.today); const lwd = lastWorkingDay(ym);
    if (l.setup.invoicing.on && !l.closedMonths.includes(ym) && daysBetween(l.today, lwd) <= 7 && daysBetween(l.today, lwd) >= 0) out.push({ key: 'statements', label: `Statements due on ${fmtD(lwd)}`, why: 'From 5 working days before month end. Month-end invoices go first, then statements.', tone: 'blue', open: url.statements, items: [{ key: 'st', label: 'Open the month-end run', to: url.statements }] });
    const noEmail = l.practices.filter(p => l.cases.some(c => c.practiceId === p.id) && !p.emails.some(e => e.invoices));
    if (noEmail.length) out.push({ key: 'no-email', label: `${noEmail.length} missing billing ${noEmail.length === 1 ? 'email' : 'emails'}`, why: 'Invoices print with the case until an email is added.', tone: 'gray', items: noEmail.map(p => ({ key: p.id, label: p.name, to: url.customer(p.id, 'settings') })) });
  }
  if (admin) {
    const newP = l.practices.filter(p => p.status === 'new' && l.cases.some(c => c.practiceId === p.id));
    if (newP.length) out.push({ key: 'new-practice', label: `${newP.length} new ${newP.length === 1 ? 'practice' : 'practices'} to confirm`, why: 'A case came from a practice we didn’t know. It is on the main price list until you confirm.', tone: 'amber', items: newP.map(p => ({ key: p.id, label: p.name, to: url.customer(p.id) })) });
    const unmapped = l.orderTypes.filter(o => o.productId === null && o.seen > 0);
    if (unmapped.length) out.push({ key: 'map', label: `${unmapped.length} order ${unmapped.length === 1 ? 'type' : 'types'} to map`, why: 'Cases with these wait at £0 with a question. Map it once and every waiting case is priced.', tone: 'amber', open: url.catalog('order-types'), items: unmapped.map(o => ({ key: o.orderType, label: `${o.orderType} (${o.scanner}, seen ${o.seen})`, to: url.catalog('order-types') })) });
  }
  if (money || (full && v.seesPrices)) {
    const questions = l.cases.filter(c => c.questions.some(q => !q.answer) && c.lines.some(x => !OPEN.includes(x.status)));
    if (questions.length) out.push({ key: 'questions', label: `${questions.length} ${questions.length === 1 ? 'case' : 'cases'} with a question`, why: 'The system wasn’t sure (which product, NHS or private). Production carries on; only Send now waits.', tone: 'amber', items: questions.map(c => ({ key: c.id, label: <span>{caseLabel(c.id)}<span className="block text-[11px] text-[#92400E]">{c.questions.find(q => !q.answer)?.text}</span></span>, to: url.case(c.id) })) });
    // Held for overdue money (automatic hold): Accounts releases them.
    const held = l.cases.filter(c => heldForMoney(c) && c.lines.some(x => x.status === 'On Hold (Lab)'));
    if (money && held.length) out.push({ key: 'held', label: `${held.length} ${held.length === 1 ? 'case' : 'cases'} held for overdue money`, why: 'The account is set to hold new cases automatically while it is over its limit. The practice isn’t told. Release when you’re happy.', tone: 'red', items: held.map(c => ({ key: c.id, label: caseLabel(c.id), to: url.case(c.id) })) });
  }
  // People who don't see prices never get a £ in To do.
  return prices ? out : out.map(t => ({ ...t, items: t.items.map(i => ({ ...i, amount: undefined })), bulk: t.bulk ? { ...t.bulk, total: false } : undefined }));
}

export default function Home() {
  const l = useLab();
  const v = useViewer();
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ t: Todo; keys: string[] } | null>(null);
  const todos = todoLines(l, v);
  const money = canSee(v, 'customerMoney');
  const setupOn = canSee(v, 'setup') && !l.setup.invoicing.on && !l.setup.hidden;
  const t = todos.find(x => x.key === open);
  const me = l.people.find(p => p.id === v.personId);

  // The three money numbers.
  const open$ = l.invoices.reduce((n, i) => n + owedOn(l, i), 0) + l.practices.reduce((n, p) => n + openingLeft(l, p.id), 0);
  const overdue$ = l.invoices.filter(i => isOverdue(l, i)).reduce((n, i) => n + owedOn(l, i), 0) + l.practices.reduce((n, p) => n + openingLeft(l, p.id), 0);
  const overdueN = l.invoices.filter(i => isOverdue(l, i)).length;
  const ready = l.invoices.filter(i => i.status === 'ready');
  const overAccounts = l.practices.filter(p => overLimit(l, p.id)).length + l.dentists.filter(d => d.limit != null && l.links.some(k => k.dentistId === d.id && overLimit(l, k.practiceId, d.id)?.who === 'dentist')).length;

  return (
    <div className="space-y-5">
      <PageTitle title={`Good ${new Date().getHours() < 12 ? 'morning' : 'afternoon'}${me ? `, ${me.name.split(' ')[0]}` : ''}`} sub={`${l.name} · ${fmtD(l.today)}. Here is what needs you today.`} />

      {setupOn && <SetupCard l={l} />}

      {money && l.setup.invoicing.on && (
        <div data-tour="money-numbers" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Stat label="Owed to you" value={gbp(open$)} sub="Sent and not paid, with balances from before go-live" onClick={() => navigate(url.invoices('sent'))} />
          <Stat label="Overdue" value={gbp(overdue$)} tone={overdue$ > 0 ? 'red' : 'green'} sub={`${overdueN} ${overdueN === 1 ? 'invoice' : 'invoices'}${overAccounts ? ` · ${overAccounts} over their limit` : ''}`} onClick={() => navigate(url.accounts)} />
          <Stat label="Ready to send" value={gbp(ready.reduce((n, i) => n + invTotal(l, i), 0))} tone={ready.length ? 'amber' : undefined} sub={`${ready.length} ${ready.length === 1 ? 'invoice' : 'invoices'} waiting`} onClick={() => navigate(url.invoices('ready'))} />
        </div>
      )}

      <Panel tour="todo" title="To do" sub="Each line opens its list first. Nothing runs until you confirm.">
        {todos.length === 0 ? <Empty>Nothing needs you right now.</Empty> : (
          <ul className="divide-y divide-[#F0EFF6]">
            {todos.map(x => (
              <li key={x.key} data-tour={`todo-${x.key}`}>
                <button onClick={() => setOpen(x.key)} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC]">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${x.tone === 'red' ? 'bg-[#E53935]' : x.tone === 'amber' ? 'bg-[#F59E0B]' : x.tone === 'blue' ? 'bg-[#4D8EF7]' : 'bg-[#A0A0B0]'}`} />
                  <span className="flex-1 min-w-0"><span className="block text-sm font-medium text-[#030213]">{x.label}</span><span className="block text-[11px] text-[#717182] truncate">{x.why}</span></span>
                  <ArrowRight className="w-4 h-4 text-[#A0A0B0] flex-shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {t && (
        <Modal title={t.label} sub={t.why} onClose={() => setOpen(null)} wide
          footer={<>
            {t.open && <button className={btn} onClick={() => { setOpen(null); navigate(t.open!); }}>Open the full list</button>}
            {t.bulk && t.items.length > 0 && <button className={btnPrimary} onClick={() => setConfirm({ t, keys: t.items.map(i => i.key) })}>{t.bulk.label} {t.items.length === 1 ? 'it' : `all ${t.items.length}`}…</button>}
          </>}>
          <ul className="divide-y divide-[#F0EFF6]">
            {t.items.map(i => (
              <li key={i.key} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="flex-1 min-w-[180px] text-xs text-[#030213]">{i.label}</span>
                {i.amount != null && <span className="text-xs tabular-nums text-[#5A5568]">{gbp(i.amount)}</span>}
                {i.act && <button className={btn} onClick={() => setConfirm({ t: { ...t, bulk: { label: i.act!.label, run: () => i.act!.run() } }, keys: [i.key] })}>{i.act.label}</button>}
                {i.to && <button className={btn} onClick={() => { setOpen(null); navigate(i.to!); }}>Open</button>}
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {confirm && (
        <Confirm title={`${confirm.t.bulk!.label}: ${confirm.keys.length === 1 ? 'one item' : `${confirm.keys.length} items`}`}
          items={confirm.t.items.filter(i => confirm.keys.includes(i.key)).map(i => ({ key: i.key, label: i.label, amount: confirm.t.bulk?.total ? i.amount : undefined }))}
          total={confirm.t.bulk?.total ? confirm.t.items.filter(i => confirm.keys.includes(i.key)).reduce((n, i) => n + (i.amount ?? 0), 0) : undefined}
          action={confirm.t.bulk!.label} onClose={() => setConfirm(null)}
          onConfirm={() => { confirm.t.bulk!.run(confirm.keys); setOpen(null); }} />
      )}
    </div>
  );
}

function SetupCard({ l }: { l: LabState }) {
  const navigate = useNavigate();
  const p = setupProgress(l);
  const steps = SETUP_STEPS.filter(s => s.n > 0 || p.show0);
  const nextStep = steps.find(s => !l.setup.done[s.n]);
  return (
    <Panel tour="setup-checklist" title={`Set up invoicing: ${p.done} of ${p.total} done`} sub="Each step opens filled in from what the portal already has. Confirm, don’t configure. Invoicing starts only when you press its switch."
      right={<>{nextStep && <button className={btnPrimary} onClick={() => navigate(url.setup(nextStep.n))}>Continue: step {nextStep.n}</button>}<button className={btn} onClick={() => hideChecklist()}>Hide</button></>}>
      <div className="px-4 py-3">
        <div className="h-1.5 rounded-full bg-[#F0EFF6] overflow-hidden mb-3"><div className="h-full bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF]" style={{ width: `${(p.done / p.total) * 100}%` }} /></div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {steps.map(s => (
            <li key={s.n}><button onClick={() => navigate(url.setup(s.n))} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs hover:bg-[#F8F9FC]">
              {l.setup.done[s.n] ? <CheckCircle2 className="w-4 h-4 text-[#047857]" /> : <Circle className="w-4 h-4 text-[#C8C8D0]" />}
              <span className={l.setup.done[s.n] ? 'text-[#717182]' : 'text-[#030213] font-medium'}>{s.n}. {s.title}</span>
              {l.setup.assigned[s.n] && !l.setup.done[s.n] && <Pill tone="purple">{l.people.find(x => x.id === l.setup.assigned[s.n])?.name.split(' ')[0]}</Pill>}
            </button></li>
          ))}
          <li><button onClick={() => navigate(url.setup())} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs hover:bg-[#F8F9FC]">{l.setup.production.on ? <CheckCircle2 className="w-4 h-4 text-[#047857]" /> : <Circle className="w-4 h-4 text-[#C8C8D0]" />}<span className="font-medium text-[#717182]">Production switch</span><Pill tone="gray">Release 2</Pill></button></li>
          <li><button onClick={() => navigate(url.setup())} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs hover:bg-[#F8F9FC]">{l.setup.invoicing.on ? <CheckCircle2 className="w-4 h-4 text-[#047857]" /> : <Circle className="w-4 h-4 text-[#C8C8D0]" />}<span className="font-medium">Invoicing switch</span></button></li>
        </ul>
      </div>
    </Panel>
  );
}

