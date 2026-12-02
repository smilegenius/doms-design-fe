// ─── New Case Flow · Guided timeline and bottom bar ──────────────────────────

import { ReactNode, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, ChevronUp, FilePlus, FileText, Package, Send } from 'lucide-react';
import { useCase } from './CaseContext';
import { useController } from './controller';
import { practiceById } from './data';
import { useCaseScoring } from '../context/CaseScoringContext';
import { ScoreBadge } from '../components/ScoreBadge';
import { flowScoreInput } from './FlowCaseDetail';
import { StepNode, isPosted, itemSpec, itemTitle, recordsState, slotsFor, sendLabel, sendMode, plural, isFollowUp, type SlotId } from './rules';
import { fmtDay } from './dates';
import { recordsSummary } from './CaseSteps';
import { RemoveService } from './ServiceSteps';
import { NextArrow, PrimaryButton, SecondaryButton, FOCUS } from './ui';
import { stepName, useStepArrow } from './footerArrow';
import { NodeState, StepTimeline, TimelineBranch, TimelineRow, TimelineSubRow, lineBelow } from './StepTimeline';

// ─── Timeline ────────────────────────────────────────────────────────────────
// One vertical line, Patient to Review and Send, through every step's node (see
// StepTimeline). The open service's sub-steps branch off it; Add Another
// Service sits on it as a small "+".

export function Timeline() {
  const api = useCase();
  const { steps, step, go, draft, patient, lab, ctx, user, prescriber, readOnly } = api;
  const n = user.notation;
  const cur = steps.find(s => s.id === step);
  const gapOf = (id: string): NodeState => (steps.find(s => s.id === id)?.gap ? 'gap' : 'done');
  // The line's entries top to bottom, each drawn once the stretch below it is known.
  const entries: { state: NodeState; draw: (below?: boolean) => ReactNode }[] = [];
  const row = (id: string, label: string, value: string | undefined, state: NodeState = gapOf(id)) => entries.push({
    state,
    draw: below => <TimelineRow key={id} state={state} label={label} value={value} current={step === id} onClick={() => go(id)} below={below} />,
  });

  // 2-Dec: Patient, Lab, Doctor (the prescriber), then the services. The lab side: Practice, Patient, Dentist (no Lab).
  if (draft.side === 'lab') {
    row('practice', 'Practice', draft.practice ? practiceById(draft.practice).name : 'Choose a practice');
    row('patient', 'Patient', `${patient.first} ${patient.last}`);
    row('prescriber', 'Dentist', prescriber?.name ?? 'Who is the dentist?');
  } else {
    row('patient', 'Patient', `${patient.first} ${patient.last}`);
    row('lab', 'Lab', draft.labPicked === false ? 'Choose a lab' : lab.name);
    row('prescriber', 'Doctor', prescriber?.name ?? 'Who is the doctor?');
  }
  if (steps.some(s => s.id === 'services')) row('services', 'Services', draft.items.length ? 'Adding a service' : 'What are we making?');
  for (const item of draft.items) {
    const slots = slotsFor(item, ctx, draft);
    const nodes = steps.filter(s => s.itemId === item.id);
    const gap = nodes.some(s => s.gap);
    const activeHere = cur?.itemId === item.id;
    const first = nodes.find(s => s.gap) ?? nodes[0];
    // Under the service: what's still open while it has gaps, else its material and shade.
    const left = nodes.filter(s => s.gap).length;
    const sub = left ? `${plural(left, 'thing')} left` : itemSpec(item, ctx) || undefined;
    // Each sub-step reads exactly like its section in the service card (answered, needs you, optional),
    // so picking on the right shows here at once, teeth still to confirm included.
    const subs = nodes.map(s => {
      const sl = slots.find(x => s.slot && x.id === s.slot.id)!;
      return { s, sl, state: (sl.answered ? 'done' : sl.required ? 'gap' : 'todo') as Exclude<NodeState, 'action'> };
    });
    const subLines = lineBelow(subs.map(x => x.state));
    entries.push({
      state: gap ? 'gap' : 'done',
      draw: below => (
        <TimelineRow
          key={item.id}
          tone="service"
          state={gap ? 'gap' : 'done'}
          label={itemTitle(item, n)}
          value={sub}
          within={activeHere}
          onClick={() => go(first.id)}
          below={below}
          aside={!readOnly && (
            // Cancel this service from the nav: the × sits beside the row, never inside its button.
            <span className={`absolute right-1 top-1.5 z-10 ${activeHere ? '' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
              <RemoveService item={item} variant="icon" />
            </span>
          )}
        >
          {activeHere && subs.length > 0 && (
            // The elbow is the stretch from the service to its first sub-step: lit once both are settled.
            <TimelineBranch lit={!gap && subs[0].state === 'done'}>
              {subs.map(({ s, sl, state }, i) => (
                <TimelineSubRow
                  key={s.id}
                  state={state}
                  label={sl.label}
                  value={sl.value || undefined}
                  current={step === s.id}
                  disabled={false}
                  onClick={() => go(s.id)}
                  below={subLines[i]}
                />
              ))}
            </TimelineBranch>
          )}
        </TimelineRow>
      ),
    });
  }
  if (draft.items.length > 0 && !readOnly) {
    entries.push({
      state: 'action',
      draw: below => <TimelineRow key="add-service" tone="action" state="action" label="Add Another Service" onClick={() => go('services')} below={below} />,
    });
  }
  row('records', 'Scans Source', recordsSummary(api));
  row('review', readOnly ? 'Case Details' : draft.side === 'lab' ? 'Review and Create' : 'Review and Send', api.gaps ? plural(api.gaps, 'thing') + ' left' : 'Ready', api.gaps ? 'todo' : 'done');

  const lines = lineBelow(entries.map(e => e.state));
  return <StepTimeline label="Case steps">{entries.map((e, i) => e.draw(lines[i]))}</StepTimeline>;
}

// ─── Step arrows and bottom bar ─────────────────────────────────────────────

/** Where the arrows go from here: the previous navigable step, and the next gap (or Review). */
function useStepTargets() {
  const { steps, step } = useCase();
  // Items open in any order, so the current one may sit past a gap: back is the nearest reachable step before it.
  const prev = steps.slice(0, Math.max(0, steps.findIndex(s => s.id === step))).reverse().find(s => s.navigable);
  const after = steps.slice(steps.findIndex(s => s.id === step) + 1).find(s => s.gap && s.navigable);
  const nextId = after?.id ?? steps.find(s => s.gap && s.navigable)?.id ?? 'review';
  return { prev, nextId };
}

/**
 * The step card's top corners: ← back to the previous step (top left) and the
 * round → arrow (top right), each naming where it goes. A step that needs an
 * explicit "that's it" (several teeth, wings, a description) hands its action
 * to the → arrow; otherwise it goes to the next gap. Review has no → (the case
 * is finished from the footer).
 */
/**
 * Under 1024 px the timeline has no column: the card's header carries a stepper instead, one segment per
 * step (each service is one), the current one long and blue, gaps amber. Tapping it opens the timeline.
 */
function MiniStepper({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { steps, step, draft, gaps } = useCase();
  const cur = steps.find(s => s.id === step);
  const nodes: { key: string; gap: boolean; current: boolean }[] = [];
  const top = (id: string) => { const s = steps.find(x => x.id === id); if (s) nodes.push({ key: id, gap: s.gap, current: step === id }); };
  top('practice'); top('patient'); top('lab'); top('prescriber'); top('services');
  for (const it of draft.items) {
    const own = steps.filter(s => s.itemId === it.id);
    nodes.push({ key: it.id, gap: own.some(s => s.gap), current: cur?.itemId === it.id });
  }
  top('records');
  nodes.push({ key: 'review', gap: gaps > 0, current: step === 'review' });
  const at = Math.max(0, nodes.findIndex(n => n.current));
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="nc-header-timeline"
      aria-label={`Step ${at + 1} of ${nodes.length}${gaps ? `, ${plural(gaps, 'thing')} left` : ''}. Show all steps`}
      className={`mt-1.5 w-full sm:w-[280px] max-w-full mx-auto flex items-center gap-2 px-1 py-1 -my-1 rounded-lg ${FOCUS}`}
    >
      <span aria-hidden className="flex-1 min-w-0 flex items-center gap-1">
        {nodes.map(n => (
          <span
            key={n.key}
            className={`h-1.5 rounded-full transition-[flex-grow,background-color] duration-300 motion-reduce:transition-none ${n.current ? 'flex-[3] bg-gradient-to-r from-[#3F6FE8] to-[#6A5CE8]' : 'flex-1'} ${
              n.current ? '' : n.gap ? 'bg-[#F5C969]' : 'bg-[#86C79A]'}`}
          />
        ))}
      </span>
      <span aria-hidden className="flex-shrink-0 text-[11px] font-semibold tabular-nums text-[#5A5A6A]">{at + 1}/{nodes.length}</span>
      <ChevronDown aria-hidden className={`w-3.5 h-3.5 flex-shrink-0 text-[#5A5A6A] transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
    </button>
  );
}

export function StepArrows({ onSlot, folded }: { onSlot?: (el: HTMLElement | null) => void; folded?: boolean }) {
  const { steps, step, go, draft, user, readOnly } = useCase();
  const handed = useStepArrow();
  const { prev, nextId } = useStepTargets();
  const cur = steps.find(s => s.id === step);
  const name = (id: string) => stepName(steps, id, draft, user.notation, cur?.itemId);
  const [tlOpen, setTlOpen] = useState(false);
  useEffect(() => { setTlOpen(false); }, [step]);
  return (
    // Under 1024 px the header (arrows, title, stepper) stays pinned while the step scrolls under it.
    <div className={folded ? `sticky top-0 z-20 -mx-3.5 sm:-mx-6 -mt-4 sm:-mt-5 mb-3 sm:mb-4 px-3.5 sm:px-6 pt-3 pb-2 rounded-t-2xl backdrop-blur-md border-b border-[#ECECF2] ${tlOpen ? 'bg-white shadow-[0_12px_24px_-12px_rgba(3,2,19,0.25)]' : 'bg-white/85'}` : ''}>
    {/* Back · the step's title (rendered into the middle by StepHeading) · next. */}
    <div className={`grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] max-sm:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-4 ${folded ? '' : 'mb-3 sm:mb-4 -mt-1 pb-2.5 sm:pb-3 border-b border-[#F0EFF6]'}`}>
      {/* The sides shrink and their labels truncate, so the title in the middle is never overlapped. */}
      <div className="min-w-0 flex">
        {prev && !readOnly && <NextArrow back compact onClick={() => go(prev.id)} label="Back" next={name(prev.id)} />}
      </div>
      <div className="min-w-0 max-w-[360px]">
        <div ref={onSlot} />
        {folded && <MiniStepper open={tlOpen} onToggle={() => setTlOpen(o => !o)} />}
      </div>
      <div className="min-w-0 flex justify-end">
        {readOnly || step === 'review' ? null : handed ? (
          <NextArrow side="left" compact onClick={handed.run} disabled={handed.disabled} label={handed.label} next={handed.next} hint={handed.hint} />
        ) : (
          <NextArrow side="left" compact onClick={() => go(nextId)} disabled={!!cur?.gap} label="Next" next={name(nextId)} hint="Answer this to move on" />
        )}
      </div>
    </div>
    {folded && tlOpen && <div id="nc-header-timeline" className="mt-2 max-h-[60vh] overflow-y-auto nc-accordion-in"><Timeline /></div>}
    </div>
  );
}

/**
 * Save as draft on the left; on the right the one button that finishes the
 * case — Ready for Dispatch when impressions go by post (the default without a
 * scan), Create Case otherwise, or Send to … to Approve. Until nothing is
 * missing it waits; the case score beside it (2-Dec) lists what is missing and jumps to it.
 */
export function BottomBar({ onSave, onSend, sending }: { onSave: () => void; onSend: () => void; sending: boolean }) {
  const { steps, go, gaps, user, prescriber, draft, ctx, readOnly } = useCase();
  if (readOnly) return null;
  // The lab side: the lab already has the work, so never Ready for Dispatch; it's Create Case.
  const posted = draft.side !== 'lab' && isPosted(recordsState(draft, ctx));
  const label = sendLabel(sendMode(user, prescriber), prescriber, draft.split, posted);
  // A case matched to earlier work (a scan, or a follow-up of an earlier staged case) can start a separate one.
  const matched = !!draft.scan || draft.items.some(isFollowUp);
  return (
    <div className="nc-glass-bar sticky bottom-0 z-20 border-t border-[#E0E0E6]/70 px-3 sm:px-6 py-2.5 flex items-center gap-2 sm:gap-4">
      <button type="button" onClick={onSave} className={`inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-sm font-medium text-[#3A3A4A] hover:bg-[#F8F9FC] ${FOCUS}`}>
        <FileText className="w-4 h-4" aria-hidden /><span className="max-sm:hidden">Save as draft</span><span className="sm:hidden">Save</span>
      </button>
      <div className="flex-1 min-w-0 flex items-center justify-end gap-2 sm:gap-3">
        {/* 2-Dec (review): the product's live case score in place of "N Things Left". */}
        <CaseScorePill />
        <div className="relative inline-flex">
          <PrimaryButton
            className={`whitespace-nowrap max-sm:px-3 ${matched ? 'rounded-r-none' : ''}`}
            onClick={onSend}
            disabled={sending || gaps > 0}
            title={gaps > 0 ? 'Finish what’s left first' : undefined}
          >
            {posted ? <Package className="w-4 h-4" aria-hidden /> : <Send className="w-3.5 h-3.5" aria-hidden />}
            {sending ? 'Sending…' : label}
          </PrimaryButton>
          {/* 2-Dec: a scan's draft (matched to this patient) can start a different job apart; it was in the ⋯ menu. */}
          {matched && <SeparateCaseMenu />}
        </div>
      </div>
    </div>
  );
}

/** Score fields that belong to the case, not one service: listed once however many services want them (as Quick Create). */
const CASE_LEVEL = new Set(['scans', 'scan_upper', 'scan_lower', 'scan_bite', 'scan_bite2', 'instructions', 'attachments', 'delivery', 'orderType']);
/** Score fields the case can go without (review, 2-Dec): the scan slots, photos and the lab instructions. */
const OPTIONAL = new Set(['scans', 'scan_upper', 'scan_lower', 'scan_bite', 'scan_bite2', 'attachments', 'instructions']);
/** A score field → the flow slot that fills it. */
const FIELD_SLOT: Record<string, SlotId> = { teeth: 'teeth', material: 'material', shade: 'shade', stages: 'stages', delivery: 'deliveryDate' };

/**
 * 2-Dec (review: "we are missing case scoring… change the things left CTA to this exactly"): the product's live case
 * score (Quick Create's pill: the service, its score circle, the tier, how many are missing, a chevron), scored with
 * the lab's own Case Scoring settings. Its menu lists the missing requirements and, under them, anything still
 * needed before the case can go; each jumps to the step that fills it.
 */
function CaseScorePill() {
  const { steps, go, draft, ctx, user } = useCase();
  const { scoreCase } = useCaseScoring();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true); };
  }, [open]);

  const score = scoreCase(flowScoreInput(draft, ctx, user.notation) as never);
  const configured = score.services.filter(s => s.configured);
  // Each service's fields still empty, case-level ones once.
  const missing: { key: string; label: string; to: string; optional: boolean }[] = [];
  const seen = new Set<string>();
  score.services.forEach((svc, k) => {
    if (!svc.configured) return;
    const item = draft.items[k];
    const own = steps.filter(s => s.itemId === item?.id);
    for (const fld of svc.fields.filter(x => !x.filled)) {
      const caseLevel = CASE_LEVEL.has(fld.id);
      const key = caseLevel ? fld.id : `${k}:${fld.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const slotStep = FIELD_SLOT[fld.id] && item ? own.find(s => s.slot?.id === FIELD_SLOT[fld.id]) : undefined;
      const to = fld.id.startsWith('scan') || fld.id === 'attachments' ? 'records'
        : fld.id === 'orderType' ? 'patient'
        : slotStep?.id ?? own.find(s => s.navigable)?.id ?? 'review';
      missing.push({ key, label: caseLevel || configured.length === 1 ? fld.label : `${fld.label} · ${svc.serviceName}`, to, optional: OPTIONAL.has(fld.id) });
    }
  });
  const required = missing.filter(m => !m.optional);
  const optional = missing.filter(m => m.optional);
  // What still stops the case being sent (a lab to pick, a service's required answers…).
  // (Not repeated when a missing requirement already goes to the same step: "Teeth selected" covers "Crown · Teeth".)
  const covered = new Set(missing.map(m => m.to));
  const needed = steps.filter(s => s.gap && s.navigable && !covered.has(s.id)).map(s => ({ id: s.id, label: stepName(steps, s.id, draft, user.notation) }));
  // The count is what's still needed; optional items (scans, instructions) only add to the score.
  const count = required.length + needed.length;
  const anything = count + optional.length > 0;
  const title = configured.length === 1 ? configured[0].serviceName : 'Case score';

  const tint = !score.applicable ? 'bg-[#F8F9FC] border-[#E0E0E6]'
    : score.band === 'green' ? 'bg-[#ECFDF5] border-[#A7F3D0]' : score.band === 'amber' ? 'bg-[#FFF8E1] border-[#FDE68A]' : 'bg-[#FEF2F2] border-[#FECACA]';
  const tierCls = score.band === 'green' ? 'text-[#15803D]' : score.band === 'amber' ? 'text-[#B45309]' : 'text-[#B91C1C]';
  const row = (key: string, label: string, onClick: () => void, opt = false) => (
    <button key={key} type="button" role="menuitem" onClick={() => { setOpen(false); onClick(); }} title={`Go to ${label}`}
      className={`group w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-left ${opt ? 'text-[#5A5A6A] hover:bg-[#F8F9FC] hover:text-[#030213]' : 'text-[#3A3A4A] hover:bg-[#FFF8E1] hover:text-[#92610A]'}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${opt ? 'border border-[#A0A0B0]' : 'bg-[#B91C1C]'}`} aria-hidden />
      <span className="flex-1 truncate">{label}</span>
      <ChevronRight className={`w-3.5 h-3.5 opacity-0 group-hover:opacity-100 flex-shrink-0 ${opt ? 'text-[#717182]' : 'text-[#B45309]'}`} aria-hidden />
    </button>
  );
  const heading = (text: string, first: boolean) => (
    <p className={`px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0] ${first ? '' : 'mt-2 pt-2 border-t border-[#F0EFF6]'}`}>{text}</p>
  );
  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        onClick={() => anything && setOpen(o => !o)}
        aria-haspopup={anything ? 'menu' : undefined}
        aria-expanded={anything ? open : undefined}
        title={!score.applicable ? 'The case score starts once a scored service is added' : count ? 'Show what’s missing' : anything ? 'Show what would raise the score' : 'All requirements complete'}
        className={`inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl border max-w-full ${tint} ${anything ? 'cursor-pointer hover:shadow-sm' : 'cursor-default'} ${FOCUS}`}
      >
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#717182] truncate max-sm:hidden">{title}</span>
        <ScoreBadge score={score} size="xs" />
        {score.applicable
          ? <span className={`text-xs font-semibold whitespace-nowrap ${tierCls}`}>{score.tierLabel}</span>
          : <span className="text-[11px] font-medium text-[#717182] whitespace-nowrap max-sm:hidden">{draft.items.length ? 'No score for this service' : 'Add a service to start scoring'}</span>}
        {count > 0 && (
          <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[10px] font-bold border ${!score.applicable ? 'text-[#8A4B08] border-[#F5D98B]' : score.band === 'green' ? 'text-[#15803D] border-[#A7F3D0]' : score.band === 'amber' ? 'text-[#B45309] border-[#FDE68A]' : 'text-[#B91C1C] border-[#FECACA]'}`}>{count}</span>
        )}
        {anything
          // The menu opens upwards, so the arrow points up; it turns down while the menu is open.
          ? <ChevronUp className={`w-3.5 h-3.5 text-[#717182] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
          : score.applicable && <Check className="w-3.5 h-3.5 text-[#15803D]" strokeWidth={3} aria-hidden />}
      </button>
      {open && anything && (
        <div role="menu" className="absolute bottom-full right-0 mb-2 z-30 w-72 max-h-[60vh] overflow-y-auto rounded-xl border border-[#E0E0E6] bg-white shadow-xl p-2.5">
          {required.length > 0 && (
            <>
              {heading('Missing requirements', true)}
              {required.map(m => row(m.key, m.label, () => go(m.to)))}
            </>
          )}
          {needed.length > 0 && (
            <>
              {heading('Needed to send', required.length === 0)}
              {needed.map(n => row(`gap-${n.id}`, n.label, () => go(n.id)))}
            </>
          )}
          {/* 2-Dec (review): scans and instructions are optional; they add to the score but nothing waits on them. */}
          {optional.length > 0 && (
            <>
              {heading('Optional · adds to the score', required.length + needed.length === 0)}
              {optional.map(m => row(m.key, m.label, () => go(m.to), true))}
            </>
          )}
          <p className="mt-1.5 pt-1.5 px-2 border-t border-[#F0EFF6] text-[11px] text-[#A0A0B0]">Click an item to jump to the field that fills it.</p>
        </div>
      )}
    </div>
  );
}

/** The finish button's dropdown: Start a Separate Case (same patient, a different job; this scan stays on this case). */
function SeparateCaseMenu() {
  const c = useController();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true); };
  }, [open]);
  return (
    <div ref={ref} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center px-2 rounded-r-lg border-l border-white/30 text-white bg-[#6A5CE8] hover:opacity-95 ${FOCUS}`}
      >
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute bottom-full right-0 mb-2 w-64 rounded-xl border border-[#E0E0E6] bg-white shadow-xl py-1 z-30 text-left">
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); c.startSeparate(); }}
            className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-[#F8F9FC]"
          >
            <FilePlus className="w-4 h-4 mt-0.5 text-[#3A3A4A] flex-shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#030213]">Start a Separate Case</span>
              <span className="block text-[11px] text-[#5A5A6A] leading-snug">Same patient, a different job. This scan stays on this case.</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
export type { StepNode };
