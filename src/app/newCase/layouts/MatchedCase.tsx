// ─── New Case Flow · matched earlier case · 2-Dec-2026 ───────────────────────
// Review: "add the scenario of case matching: if the patient already matches an
// older case with stages, show them after selecting that patient." Once a
// patient is picked and the case has no services yet, a patient whose staged
// denture is under way (patient.nextStage) shows that earlier case here, above
// the step: its lab, each stage made (with its dates), the next one and the
// ones still to come. Continue picks that lab and adds the next stage as a
// follow-up (the stages before it done on the earlier case); Start a new case
// carries on fresh. Either way the card goes.

import { useState } from 'react';
import { ArrowRight, Check, CircleDashed, Link2 } from 'lucide-react';
import { useCase } from '../CaseContext';
import { labById } from '../data';
import { fmtDay, fromISO } from '../dates';
import { DENTURE_STAGES, archWord, isFollowUp, nextStageExtra, stageName, type DentureStageId } from '../rules';
import { FOCUS, PrimaryButton, SecondaryButton } from '../ui';

export function MatchedCase() {
  const { draft, patient, readOnly, changeLab, addService } = useCase();
  // Dismissed for this patient (Start a new case), for this visit.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const ns = patient.nextStage;
  if (readOnly || !ns || dismissed === patient.id || draft.items.length > 0 || draft.items.some(isFollowUp)) return null;
  // The lab side matches only its own earlier work (the case can't move to another lab).
  if (draft.side === 'lab' && ns.lab !== draft.lab) return null;
  const prior = patient.history?.find(h => h.caseId === ns.caseId);
  const lab = labById(ns.lab);
  const nextAt = DENTURE_STAGES.findIndex(s => s.id === ns.stage);
  const made = new Map((prior?.stages ?? []).map(s => [s.id, s]));
  const next = stageName(ns.stage as DentureStageId);
  const day = (iso?: string) => (iso ? fmtDay(fromISO(iso)) : '');

  const carryOn = () => {
    if (draft.side !== 'lab') changeLab(ns.lab);
    addService('denture', nextStageExtra(ns));
  };

  return (
    <section aria-labelledby="nc-match-title" className="mb-4 rounded-2xl border border-[#C8D8FC] bg-gradient-to-r from-[#F5F8FF] to-[#F7F4FF] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-white border border-[#DCE6FD] text-[#2F62D6] flex items-center justify-center flex-shrink-0" aria-hidden>
          <Link2 className="w-4 h-4" strokeWidth={1.75} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#2F62D6]">Matched case</p>
          <h3 id="nc-match-title" className="mt-0.5 text-sm font-semibold text-[#030213]">
            {patient.first} has a{archWord(ns.arch) === 'upper' ? 'n upper' : ` ${archWord(ns.arch)}`} full denture under way · {ns.caseId}
          </h3>
          <p className="mt-0.5 text-xs text-[#4A4A5A]">
            Made at {lab.name}. {made.size ? `${made.size === 1 ? 'One stage is' : `${made.size} stages are`} done; ${next} is next.` : `${next} is next.`}
          </p>
        </div>
      </div>

      {/* Each stage of the denture: made on the earlier case (with its dates), next, or still to come. */}
      <ol className="mt-4 grid gap-2 grid-cols-2 sm:grid-cols-5" aria-label={`Stages of ${ns.caseId}`}>
        {DENTURE_STAGES.map((s, i) => {
          const rec = made.get(s.id);
          const state = rec || i < nextAt ? 'done' : i === nextAt ? 'next' : 'later';
          return (
            <li
              key={s.id}
              className={`rounded-xl border px-3 py-2.5 min-w-0 ${
                state === 'done' ? 'bg-white border-[#BBF7D0]' : state === 'next' ? 'bg-white border-[#3F6FE8] ring-1 ring-[#3F6FE8]' : 'bg-white/60 border-dashed border-[#D4D4DD]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {state === 'done'
                  ? <span className="w-4 h-4 rounded-full bg-[#2E7D32] text-white flex items-center justify-center flex-shrink-0" aria-hidden><Check className="w-2.5 h-2.5" strokeWidth={3} /></span>
                  : state === 'next'
                    ? <span className="w-4 h-4 rounded-full bg-[#3F6FE8] text-white flex items-center justify-center flex-shrink-0" aria-hidden><ArrowRight className="w-2.5 h-2.5" strokeWidth={3} /></span>
                    : <CircleDashed className="w-4 h-4 text-[#B8B8C6] flex-shrink-0" aria-hidden />}
                <span className={`text-xs font-semibold truncate ${state === 'later' ? 'text-[#6B6B7B]' : 'text-[#030213]'}`}>{s.name}</span>
              </span>
              <span className="block mt-1 text-[11px] text-[#5A5A6A] truncate">
                {state === 'done'
                  ? rec ? `Made · back ${day(rec.due)}` : 'Done'
                  : state === 'next' ? 'Next stage' : 'Not yet'}
              </span>
            </li>
          );
        })}
      </ol>

      {prior?.note && (
        <p className="mt-3 text-[11px] text-[#5A5A6A] line-clamp-2"><span className="font-semibold text-[#3A3A4A]">Last instruction:</span> {prior.note}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <SecondaryButton onClick={() => setDismissed(patient.id)}>Start a new case</SecondaryButton>
        <PrimaryButton onClick={carryOn} className={FOCUS}>Continue with {next}<ArrowRight className="w-4 h-4" aria-hidden /></PrimaryButton>
      </div>
    </section>
  );
}
