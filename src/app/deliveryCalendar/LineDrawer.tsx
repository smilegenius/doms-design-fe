import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ExternalLink, Hand, Layers, PackageCheck, PauseCircle, PlayCircle, SkipForward, Truck, Undo2 } from 'lucide-react';
import Modal from '../components/Modal';
import SideDrawer from '../components/SideDrawer';
import Button from '../components/Button';
import { useToast } from '../context/ToastContext';
import { Avatar } from './DeliveryCalendarFlowPage';
import {
  STATUS, TEAM, addDays, addWorkdays, caseLines, fmtDay, isHold, isOpen, isWeekend, kindOf, mondayOf, parse,
  setDue, setOwner, workdaysBetween, type Line, useCalendar, ME,
  acceptLine, pickUp, doneNext, skipStage, passQc, ship, markDelivered, holdLine, releaseHold, sendBack,
} from './data';

// ─── Service drawer ──────────────────────────────────────────────────────────
// Everything about one service without leaving the calendar. The top card
// answers "when, and who has it?" and holds the one-tap date moves; below it,
// the route as a track, the other services on the case, and what changed.
// "Open case" (pinned at the bottom) goes to the real lab Case Details.

type State = ReturnType<typeof useCalendar>;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export default function LineDrawer({ s, l, t, onClose, onOpen }: { s: State; l: Line; t: string; onClose: () => void; onOpen: (id: string) => void }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const k = kindOf(l.service);
  const open = isOpen(l);
  const hold = isHold(l);
  const siblings = caseLines(s, l.caseId);
  const late = open && !!l.due && l.due < t;

  const move = (d: string | null) => {
    if (d === l.due) return;
    setDue(l.id, d);
    toast.success(d ? `Due back ${fmtDay(d)}. Saved on the case` : 'Delivery date cleared');
  };
  const today = isWeekend(t) ? addWorkdays(t, 1) : t;
  const from = l.due && l.due > t ? l.due : t;
  const quick: [string, string][] = [
    ['Today', today],
    ['Tomorrow', addWorkdays(t, 1)],
    [l.due && l.due > t ? '+1 day' : 'In 2 days', addWorkdays(from, l.due && l.due > t ? 1 : 2)],
    ['Next Mon', addDays(mondayOf(t), 7)],
  ];

  const relative = !l.due ? 'No date set'
    : !open ? `${STATUS[l.status].label}${l.shippedOn ? ` ${fmtDay(l.shippedOn)}` : ''}`
    : late ? `${plural(workdaysBetween(l.due, t), 'working day')} late`
    : l.due === t ? 'Due today' : `In ${plural(workdaysBetween(t, l.due), 'working day')}`;

  return (
    <SideDrawer open onClose={onClose} title={l.service} subtitle={`${l.patient} · ${l.caseId}`}
      icon={<span className="w-2.5 h-2.5 rounded-full" style={{ background: k.color }} />} iconBg="bg-white border border-[#ECECF2]" width="md:w-[440px]">
      <div className="flex flex-col min-h-full">
        <div className="space-y-3 flex-1">
          {/* When + who */}
          <section className={`rounded-2xl border p-4 ${late ? 'border-[#F5C2C2] bg-[#FFFBFB]' : 'border-[#ECECF2] bg-white'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ color: STATUS[l.status].fg, background: STATUS[l.status].bg }}>
                {hold && <PauseCircle className="w-3 h-3" />}{!open && <Check className="w-3 h-3" />}{STATUS[l.status].label}
              </span>
              <span className={`text-xs font-semibold ${late ? 'text-[#C62828]' : 'text-[#717182]'}`}>{relative}</span>
            </div>
            <p className="text-[11px] text-[#717182] mt-3">Due back at {l.practice.replace(/^Smile Genius\s+/, '')}</p>
            <p className={`text-xl font-semibold mt-0.5 ${late ? 'text-[#C62828]' : 'text-[#030213]'}`}>
              {l.due ? parse(l.due).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : 'No date set'}
            </p>
            {hold && l.holdReason && <p className="mt-2 rounded-lg bg-[#FFF8E1] px-2.5 py-1.5 text-xs text-[#7A4B00]">{l.holdReason}</p>}

            {open && (
              <>
                <div className="grid grid-cols-4 gap-1 mt-3 p-0.5 rounded-lg bg-[#F3F3F7]">
                  {quick.map(([label, d]) => (
                    <button key={label} onClick={() => move(d)} title={fmtDay(d)}
                      className={`h-8 rounded-md text-[11px] font-semibold transition-colors ${d === l.due ? 'bg-white shadow-sm text-[#1565C0]' : 'text-[#5A5568] hover:bg-white/70 hover:text-[#030213]'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <input type="date" min={t} value={l.due ?? ''} onChange={e => move(e.target.value || null)} aria-label="Pick a date"
                    className="flex-1 h-9 px-2.5 rounded-lg border border-[#E0E0E6] text-sm text-[#030213] focus:outline-none focus:border-[#4D8EF7]" />
                  {l.due && <button onClick={() => move(null)} className="h-9 px-2 text-xs font-semibold text-[#5A5568] hover:text-[#C62828]">Clear</button>}
                </div>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#F0EFF6]">
                  <Avatar name={l.owner} size={26} />
                  <select value={l.owner ?? ''} aria-label="Who has it"
                    onChange={e => { setOwner(l.id, e.target.value || null); toast.success(e.target.value ? `Assigned to ${e.target.value}` : 'Back to the team queue'); }}
                    className="flex-1 min-w-0 h-9 px-2 rounded-lg border border-[#E0E0E6] bg-white text-xs text-[#030213]">
                    <option value="">Team queue (unassigned)</option>
                    {TEAM.map(p => <option key={p.name} value={p.name}>{p.name} · {p.role}</option>)}
                  </select>
                </div>
              </>
            )}
          </section>

          {/* Route */}
          <Card title={k.label} right={open && !hold && l.status !== 'received' ? `Stage ${l.stage + 1} of ${k.stages.length}` : undefined}>
            <div className="flex gap-1">
              {k.stages.map((_, i) => {
                const done = !open || i < l.stage;
                const now = open && i === l.stage && l.status !== 'received';
                return <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: done ? k.color : now ? `${k.color}66` : '#ECECF2' }} />;
              })}
            </div>
            <div className="flex mt-1.5">
              {k.stages.map((name, i) => {
                const now = open && i === l.stage && l.status !== 'received';
                const done = !open || i < l.stage;
                return (
                  <span key={name} className={`flex-1 text-[10px] truncate ${now ? 'font-semibold text-[#030213]' : done ? 'text-[#5A5568]' : 'text-[#A0A0B0]'}`}>
                    {name}
                  </span>
                );
              })}
            </div>
            {open && (
              <p className="text-xs text-[#5A5568] mt-3">
                {l.status === 'received' ? 'Not started yet.'
                  : hold ? <>On hold at <b className="font-semibold text-[#030213]">{k.stages[l.stage]}</b>.</>
                  : <>Now at <b className="font-semibold text-[#030213]">{k.stages[l.stage]}</b>{l.stage < k.stages.length - 1 ? `, then ${k.stages.slice(l.stage + 1).join(' → ')}` : ''}.</>}
              </p>
            )}
          </Card>

          {/* Same case */}
          {siblings.length > 1 && (
            <Card title={`${siblings.length} services on this case`} icon={<Layers className="w-3.5 h-3.5 text-[#6B5BEF]" />}>
              <ul className="-mx-1.5 space-y-0.5">
                {siblings.map(x => {
                  const xLate = isOpen(x) && !!x.due && x.due < t;
                  return (
                    <li key={x.id}>
                      <button onClick={() => onOpen(x.id)} disabled={x.id === l.id}
                        className={`w-full flex items-center gap-2 px-1.5 py-1.5 rounded-lg text-left text-xs ${x.id === l.id ? 'bg-[#F7F5FF]' : 'hover:bg-[#F8F9FC]'}`}>
                        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: kindOf(x.service).color }} />
                        <span className={`truncate text-[#030213] ${x.id === l.id ? 'font-semibold' : ''}`}>{x.service}</span>
                        {x.id === l.id && <span className="text-[10px] text-[#6B5BEF] font-semibold">This one</span>}
                        <span className={`ml-auto flex-shrink-0 text-[11px] ${!isOpen(x) ? 'text-[#15803D]' : xLate ? 'text-[#C62828] font-semibold' : 'text-[#5A5568]'}`}>
                          {!isOpen(x) ? STATUS[x.status].label : x.due ? fmtDay(x.due) : 'No date'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {new Set(siblings.filter(isOpen).map(x => x.due)).size > 1 && (
                <p className="text-[11px] text-[#717182] mt-2">These services go back on different days.</p>
              )}
            </Card>
          )}

          {/* History */}
          <Card title="History">
            <ol className="relative pl-4 space-y-2.5 before:absolute before:left-[3px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-[#ECECF2]">
              {l.changes.slice(0, 4).map((c, i) => (
                <li key={i} className="relative text-xs">
                  <span className={`absolute -left-4 top-1.5 w-[7px] h-[7px] rounded-full ${i === 0 ? 'bg-[#4D8EF7]' : 'bg-[#D6D6E0]'}`} />
                  <p className="text-[#030213]">{c.text}</p>
                  <p className="text-[11px] text-[#A0A0B0]">{c.by} · {new Date(c.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Pinned actions: the next step, then everything else */}
        <Actions l={l} t={t} onOpenCase={() => navigate(`/lab/cases/${encodeURIComponent(l.caseId)}`)} />
      </div>
    </SideDrawer>
  );
}

function Card({ title, icon, right, children }: { title: string; icon?: ReactNode; right?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#ECECF2] bg-white p-4">
      <header className="flex items-center gap-1.5 mb-3">
        {icon}<h4 className="text-xs font-semibold text-[#030213]">{title}</h4>
        {right && <span className="ml-auto text-[11px] text-[#717182] tabular-nums">{right}</span>}
      </header>
      {children}
    </section>
  );
}

// ─── Actions ─────────────────────────────────────────────────────────────────
// The Growth prototype's workflow actions. The main button is always the next
// step for this service; the row under it holds the rest.
function Actions({ l, t, onOpenCase }: { l: Line; t: string; onOpenCase: () => void }) {
  const { toast } = useToast();
  const [modal, setModal] = useState<null | 'hold' | 'back'>(null);
  const k = kindOf(l.service);
  const hold = isHold(l);
  const next = k.stages[l.stage + 1];
  const working = l.status === 'in-production' || l.status === 'qc';
  const run = (fn: () => void, msg: string) => { fn(); toast.success(msg); };

  const primary: { label: ReactNode; icon: ReactNode; go: () => void } | null =
    l.status === 'received' ? { label: 'Accept', icon: <PlayCircle className="w-4 h-4" />, go: () => run(() => acceptLine(l.id), 'Accepted. Practice notified') }
    : hold ? { label: 'Release hold', icon: <PlayCircle className="w-4 h-4" />, go: () => run(() => releaseHold(l.id), 'Hold released') }
    : l.status === 'in-queue' ? { label: 'Pick up', icon: <Hand className="w-4 h-4" />, go: () => run(() => pickUp(l.id), `Picked up: ${l.service}`) }
    : l.status === 'in-production' ? { label: <>Done <ArrowRight className="w-4 h-4 inline" /> {next}</>, icon: null, go: () => run(() => doneNext(l.id), `${k.stages[l.stage]} done → ${next}`) }
    : l.status === 'qc' && !l.qcPassed ? { label: 'Passed QC', icon: <PackageCheck className="w-4 h-4" />, go: () => run(() => passQc(l.id), 'Passed QC: ready to ship') }
    : l.status === 'qc' ? { label: 'Ship', icon: <Truck className="w-4 h-4" />, go: () => run(() => ship(l.id, t), 'Shipped. Practice notified') }
    : l.status === 'shipped' ? { label: 'Mark received (demo)', icon: <PackageCheck className="w-4 h-4" />, go: () => run(() => markDelivered(l.id), 'Received by the practice') }
    : null;

  const secondary: { label: string; icon: ReactNode; go: () => void; title?: string }[] = [];
  if (working && l.owner && l.owner !== ME && !l.qcPassed) secondary.push({ label: 'Take over', icon: <Hand className="w-3.5 h-3.5" />, title: `${l.owner} has it. Taking over is logged on the case`, go: () => run(() => pickUp(l.id), 'Taken over') });
  if (['received', 'in-queue', 'in-production', 'qc'].includes(l.status) && !l.qcPassed) secondary.push({ label: 'Hold', icon: <PauseCircle className="w-3.5 h-3.5" />, go: () => setModal('hold') });
  if (l.status === 'in-production' && l.stage < k.stages.length - 1) secondary.push({ label: 'Skip stage', icon: <SkipForward className="w-3.5 h-3.5" />, title: `Skip ${k.stages[l.stage]} (not needed here)`, go: () => run(() => skipStage(l.id), `Skipped ${k.stages[l.stage]}`) });
  if (working && l.stage > 0) secondary.push({ label: 'Send back', icon: <Undo2 className="w-3.5 h-3.5" />, go: () => setModal('back') });
  secondary.push({ label: 'Open case', icon: <ExternalLink className="w-3.5 h-3.5" />, go: onOpenCase });

  return (
    <div className="sticky bottom-0 -mx-4 -mb-4 mt-4 px-4 py-3 bg-white border-t border-[#F0EFF6] space-y-2">
      {primary && <Button className="w-full justify-center" icon={primary.icon ?? undefined} onClick={primary.go}>{primary.label}</Button>}
      <div className="grid grid-cols-2 gap-1.5">
        {secondary.map(a => (
          <button key={a.label} onClick={a.go} title={a.title}
            className={`h-9 px-2.5 rounded-lg whitespace-nowrap ${secondary.length % 2 && a === secondary[secondary.length - 1] ? 'col-span-2' : ''} border border-[#E0E0E6] bg-white text-xs font-semibold text-[#030213] hover:bg-[#F8F9FC] inline-flex items-center justify-center gap-1.5`}>
            {a.icon}{a.label}
          </button>
        ))}
      </div>
      {modal === 'hold' && <HoldModal l={l} onClose={() => setModal(null)} />}
      {modal === 'back' && <SendBackModal l={l} onClose={() => setModal(null)} />}
    </div>
  );
}

const LAB_REASONS = ['Waiting on material', 'Machine down', 'Rework', 'Other'];
function HoldModal({ l, onClose }: { l: Line; onClose: () => void }) {
  const { toast } = useToast();
  const [kind, setKind] = useState<'lab' | 'practice'>('lab');
  const [reason, setReason] = useState(LAB_REASONS[0]);
  const [detail, setDetail] = useState('');
  const text = kind === 'practice' ? detail.trim() : `${reason}${detail.trim() ? `: ${detail.trim()}` : ''}`;
  return (
    <Modal isOpen onClose={onClose} title={`Hold ${l.service}`} size="sm" zIndex="z-[120]" footer={
      <div className="flex justify-end">
        <Button icon={<PauseCircle className="w-4 h-4" />} disabled={!text}
          onClick={() => { holdLine(l.id, kind, text); toast.success(kind === 'practice' ? 'On hold: practice notified' : 'On hold in the lab'); onClose(); }}>Put on hold</Button>
      </div>
    }>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(['lab', 'practice'] as const).map(x => (
            <button key={x} onClick={() => setKind(x)} className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${kind === x ? 'border-[#4D8EF7] bg-[#F5F9FF]' : 'border-[#E0E0E6] hover:bg-[#F8F9FC]'}`}>
              <p className="text-sm font-semibold text-[#030213]">{x === 'lab' ? 'Lab issue' : 'Waiting on dentist'}</p>
              <p className="text-[11px] text-[#717182] mt-0.5">{x === 'lab' ? 'The practice isn’t told.' : 'The practice is notified.'}</p>
            </button>
          ))}
        </div>
        {kind === 'lab' && (
          <div>
            <p className="text-xs font-semibold text-[#030213] mb-1.5">Why</p>
            <div className="flex flex-wrap gap-1.5">
              {LAB_REASONS.map(x => <button key={x} onClick={() => setReason(x)} className={`px-2.5 py-1 rounded-full border text-xs ${reason === x ? 'border-[#4D8EF7] bg-[#EEF4FF] text-[#1565C0] font-semibold' : 'border-[#E0E0E6] text-[#5A5568]'}`}>{x}</button>)}
            </div>
          </div>
        )}
        <label className="block">
          <span className="text-xs font-semibold text-[#030213]">{kind === 'lab' ? 'Detail (optional)' : 'What you need from the dentist'}</span>
          <input autoFocus value={detail} onChange={e => setDetail(e.target.value)} placeholder={kind === 'lab' ? 'e.g. Mill 2 is down' : 'e.g. A new bite scan'}
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-[#E0E0E6] text-sm focus:outline-none focus:border-[#4D8EF7]" />
        </label>
      </div>
    </Modal>
  );
}

function SendBackModal({ l, onClose }: { l: Line; onClose: () => void }) {
  const { toast } = useToast();
  const st = kindOf(l.service).stages;
  const [to, setTo] = useState(Math.max(0, l.stage - 1));
  const [reason, setReason] = useState('');
  return (
    <Modal isOpen onClose={onClose} title={`Send ${l.service} back`} size="sm" zIndex="z-[120]" footer={
      <div className="flex justify-end">
        <Button icon={<Undo2 className="w-4 h-4" />} disabled={!reason.trim()}
          onClick={() => { sendBack(l.id, to, reason.trim()); toast.success(`Sent back to ${st[to]}`); onClose(); }}>Send back</Button>
      </div>
    }>
      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold text-[#030213] mb-1.5">Back to</p>
          <div className="flex flex-wrap gap-1.5">
            {st.slice(0, l.stage).map((x, i) => <button key={x} onClick={() => setTo(i)} className={`px-2.5 py-1 rounded-full border text-xs ${to === i ? 'border-[#4D8EF7] bg-[#EEF4FF] text-[#1565C0] font-semibold' : 'border-[#E0E0E6] text-[#5A5568]'}`}>{x}</button>)}
          </div>
        </div>
        <label className="block">
          <span className="text-xs font-semibold text-[#030213]">What needs redoing</span>
          <input autoFocus value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Margin open on the distal"
            className="mt-1.5 w-full h-10 px-3 rounded-lg border border-[#E0E0E6] text-sm focus:outline-none focus:border-[#4D8EF7]" />
        </label>
        <p className="text-[11px] text-[#717182]">It goes back to the team queue at {st[to]}, and the reason is kept on the case.</p>
      </div>
    </Modal>
  );
}
