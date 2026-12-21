import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BellRing, CheckCircle2, ChevronDown, ChevronRight, Coins, FileText, HelpCircle, Mail, Percent, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { useToast } from '../../../src/app/context/ToastContext';
import { fmtShort } from '../format';
import { btn, btnPrimary, td, th } from '../ui';
import { chargeLateFees, sendReady, useV3, type V3State } from './store';
import { HealthChip, Section, accountUrl, base, gbp, lastPayment, numbers, todo, type TodoRow } from './bits';
import { owedBy, overdueBy } from './store';

// ── Home: "what am I owed, and what needs me today?" ─────────────────────────
// Three numbers, a To do of at most five kinds, one accounts table. Everything
// else (reports, logs, nudges) is a click away. An account page uses the same
// ThreeNumbers and TodoList for that account.

export function ThreeNumbers({ s, accountId }: { s: V3State; accountId?: string }) {
  const navigate = useNavigate();
  const n = numbers(s, accountId);
  const q = accountId ? `&account=${encodeURIComponent(accountId)}` : '';
  const card = 'text-left bg-white border border-[#E0E0E6] rounded-xl px-4 py-3.5 hover:border-[#C8D8FC] transition-colors';
  return (
    <div data-tour="home-numbers" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <button className={card} onClick={() => navigate(`${base}/invoices?tab=sent${q}`)}>
        <p className="text-xs text-[#717182]">Owed to you</p>
        <p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{gbp(n.owed)}</p>
        <p className={`text-xs mt-0.5 tabular-nums ${n.overdue > 0 ? 'text-[#C62828] font-medium' : 'text-[#A0A0B0]'}`}>{n.overdue > 0 ? `${gbp(n.overdue)} overdue` : 'Nothing overdue'}</p>
      </button>
      <button className={card} onClick={() => navigate(`${base}/invoices?tab=paid${q}`)}>
        <p className="text-xs text-[#717182]">Paid this month</p>
        <p className="text-2xl font-semibold text-[#2E7D32] mt-0.5 tabular-nums">{gbp(n.paid)}</p>
        <p className="text-xs text-[#A0A0B0] mt-0.5">Allocated here, matched in Xero</p>
      </button>
      <button className={card} onClick={() => navigate(`${base}/invoices?tab=ready${q}`)}>
        <p className="text-xs text-[#717182]">Ready to send</p>
        <p className="text-2xl font-semibold text-[#030213] mt-0.5 tabular-nums">{gbp(n.ready)}</p>
        <p className="text-xs text-[#A0A0B0] mt-0.5">{n.readyCount ? `${n.readyCount} shipped, sending later` : 'Nothing waiting'}</p>
      </button>
    </div>
  );
}

const ICON = { send: Send, allocate: Coins, statements: FileText, decide: HelpCircle, chase: Mail, remind: BellRing, limit: ShieldAlert, late: Percent };
const DOT = { blue: 'bg-[#EEF4FF] text-[#1565C0]', green: 'bg-[#E8F5E9] text-[#2E7D32]', amber: 'bg-[#FFF8E1] text-[#B45309]', red: 'bg-[#FFEBEE] text-[#C62828]' };
const CONFIRM: Record<string, (n: number) => string> = { 'send-all': n => `Send these ${n}`, chase: n => `Chase these ${n}`, late: n => `Charge these ${n}` };

export function TodoList({ s, accountId }: { s: V3State; accountId?: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const rows = todo(s, accountId);
  const [open, setOpen] = useState<string | null>(null);
  const act = (r: TodoRow) => {
    if (r.act === 'send-all') {
      const sent = sendReady(r.items.map(i => i.id));
      toast.success(sent.length ? `${sent.length} sent and posted to Xero: ${sent.join(', ')}` : 'Nothing could be sent: answer the open questions first');
    }
    if (r.act === 'chase') toast.success(`Reminders sent to ${r.items.length} ${r.items.length === 1 ? 'account' : 'accounts'} with their statement of overdue invoices (demo: nothing emailed)`);
    if (r.act === 'late') { const n = r.items.map(i => chargeLateFees(i.id)).filter(Boolean); toast.success(`${n.length} late payment invoices sent: ${n.join(', ')}`); }
    setOpen(null);
  };
  return (
    <Section title="To do" sub={accountId ? undefined : 'Only what needs you today. Open any line to see exactly what\'s behind it before you act.'} tour="todo">
      {rows.length === 0 ? (
        <div className="flex items-center gap-2 px-4 py-6 text-sm text-[#2E7D32]"><CheckCircle2 className="w-4 h-4" /> Nothing needs you</div>
      ) : (
        <ul className="divide-y divide-[#F0EFF6]">
          {rows.map(r => {
            const Icon = ICON[r.key as keyof typeof ICON] ?? Send;
            const isOpen = open === r.key;
            const sum = r.items.reduce((n, i) => n + (i.amount ?? 0), 0);
            return (
              <li key={r.key} data-tour={`todo-${r.key}`}>
                <div className={`flex items-center gap-3 px-4 py-3 ${isOpen ? 'bg-[#F8F9FC]' : ''}`}>
                  <button onClick={() => setOpen(isOpen ? null : r.key)} className="flex items-center gap-3 flex-1 min-w-0 text-left group" data-tour={`todo-open-${r.key}`}>
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${DOT[r.tone]}`}><Icon className="w-4 h-4" /></span>
                    <p className="flex-1 min-w-0 text-sm text-[#030213]"><span className="font-semibold tabular-nums">{r.count}</span> <span className="text-[#5A5568]">{r.text}</span></p>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#4D8EF7] group-hover:underline whitespace-nowrap">{isOpen ? 'Hide' : 'Details'} <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} /></span>
                  </button>
                  {r.act ? <button className={r.key === 'send' ? btnPrimary : btn} onClick={() => setOpen(r.key)}>{r.button} <ArrowRight className="w-3 h-3" /></button>
                    : <button className={r.key === 'allocate' ? btnPrimary : btn} onClick={() => r.to && navigate(r.to)}>{r.button} <ArrowRight className="w-3 h-3" /></button>}
                </div>
                {isOpen && (
                  <div className="px-4 pb-4 bg-[#F8F9FC]" data-tour={`todo-detail-${r.key}`}>
                    <p className="text-[11px] text-[#717182] mb-2">{r.detail}</p>
                    <div className="bg-white border border-[#E0E0E6] rounded-lg overflow-hidden">
                      <table className="w-full">
                        <tbody className="divide-y divide-[#F0EFF6]">
                          {r.items.map(it => (
                            <tr key={it.id} className={it.to ? 'cursor-pointer hover:bg-[#F8F9FC]' : ''} onClick={() => it.to && navigate(it.to)}>
                              <td className="px-3 py-2"><p className={`text-xs font-medium ${it.warn ? 'text-[#C62828]' : 'text-[#030213]'}`}>{it.title}</p>{it.sub && <p className="text-[11px] text-[#717182] mt-0.5">{it.sub}</p>}</td>
                              <td className="px-3 py-2 text-right whitespace-nowrap">{it.amount != null && <p className="text-xs font-semibold tabular-nums text-[#030213]">{gbp(it.amount)}</p>}{it.extra && <p className="text-[10px] text-[#B45309]">{it.extra}</p>}</td>
                              <td className="px-2 py-2 w-6 text-[#A0A0B0]">{it.to && <ChevronRight className="w-3.5 h-3.5" />}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 mt-2.5">
                      {sum > 0 && <span className="mr-auto text-[11px] text-[#717182]">{r.items.length} {r.items.length === 1 ? 'item' : 'items'} · {gbp(sum)}</span>}
                      <button className={btn} onClick={() => setOpen(null)}>Close</button>
                      {r.act ? <button className={btnPrimary} data-tour={`todo-confirm-${r.key}`} onClick={() => act(r)}>{CONFIRM[r.act]?.(r.items.length) ?? r.button}</button>
                        : r.to && <button className={btnPrimary} onClick={() => navigate(r.to!)}>{r.button} <ArrowRight className="w-3 h-3" /></button>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

function NotLive() {
  const navigate = useNavigate();
  return (
    <div data-tour="turn-on" className="relative overflow-hidden bg-white border border-[#C8D8FC] rounded-2xl p-6 sm:p-8 max-w-3xl">
      <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-gradient-to-br from-[#4D8EF7]/15 to-[#A59DFF]/20" />
      <span className="relative inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[11px] font-semibold text-[#1565C0]"><Sparkles className="w-3 h-3" /> New</span>
      <h2 className="relative text-2xl font-semibold text-[#030213] mt-3">Invoicing is here</h2>
      <p className="relative text-sm text-[#5A5568] mt-2 max-w-xl">We already know your practices, dentists and services from your cases. Setup is five steps, about 15 minutes, and mostly confirming what we found.</p>
      <ul className="relative mt-4 grid sm:grid-cols-2 gap-2 text-sm text-[#030213]">
        {['Every case carries a priced draft from arrival', 'One question at shipping: send now or later', 'Payments allocated here, one click in Xero', 'Your numbering and old balances carry on'].map(t => <li key={t} className="flex items-start gap-2"><CheckCircle2 className="w-4 h-4 text-[#4D8EF7] mt-0.5 flex-shrink-0" />{t}</li>)}
      </ul>
      <button className={`${btnPrimary} relative mt-6 !px-5 !py-2.5 !text-sm`} onClick={() => navigate(`${base}/setup`)}>Turn on invoicing <ArrowRight className="w-4 h-4" /></button>
    </div>
  );
}

export default function HomeV3() {
  const s = useV3();
  const navigate = useNavigate();
  if (!s.live) return <NotLive />;
  const accs = [...s.accounts].sort((a, b) => owedBy(s, b.id) - owedBy(s, a.id));
  return (
    <div className="space-y-5 max-w-5xl">
      <ThreeNumbers s={s} />
      <TodoList s={s} />
      <Section title="Accounts" sub="Who owes what. Click an account for its invoices, payments and notes." tour="home-accounts">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={th}>Account</th><th className={`${th} text-right`}>Owed</th><th className={`${th} text-right`}>Overdue</th><th className={th}>Last payment</th><th className={th}>Health</th></tr></thead>
            <tbody>
              {accs.map(a => {
                const lp = lastPayment(s, a.id);
                const od = overdueBy(s, a.id);
                return (
                  <tr key={a.id} onClick={() => navigate(accountUrl(a.id))} className="cursor-pointer hover:bg-[#F8F9FC]">
                    <td className={`${td} font-medium`}>{a.name}{a.billing === 'month-end' && <span className="ml-1.5 text-[10px] text-[#A0A0B0]">month-end</span>}</td>
                    <td className={`${td} text-right tabular-nums`}>{gbp(owedBy(s, a.id))}</td>
                    <td className={`${td} text-right tabular-nums ${od > 0 ? 'text-[#C62828] font-medium' : 'text-[#A0A0B0]'}`}>{od > 0 ? gbp(od) : '—'}</td>
                    <td className={`${td} text-[#5A5568]`}>{lp ? fmtShort(lp) : '—'}</td>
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
