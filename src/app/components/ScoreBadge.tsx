import React, { useState } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import type { CaseScore, ScoredService } from '../data/caseScoring';

// ─── Case completeness score badge ───────────────────────────────────────────
// Shared between the Cases list, the Case Detail page and the QuickCreate draft
// screen so the score reads identically everywhere: RAG-coloured % for scored
// services, a muted "No score" chip when scoring isn't set up, or an amber
// "Score unavailable" chip when scoring is out of sync with the Prescription
// Builder (clickable for the lab to fix).

const SCORE_BAND_STYLES: Record<'red' | 'amber' | 'green', string> = {
  green: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  amber: 'bg-[#FFF8E1] text-[#B45309] border-[#FDE68A]',
  red:   'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};
const SCORE_TEXT: Record<'red' | 'amber' | 'green', string> = {
  green: 'text-[#047857]', amber: 'text-[#B45309]', red: 'text-[#B91C1C]',
};

// What's missing, named by service and stage when the case has more than one
// part (11-Dec: services and stages are scored on their own).
export function missingItems(score: CaseScore): string[] {
  const svcs = score.services.filter(s => s.configured);
  const several = svcs.length > 1;
  return svcs.flatMap(s => {
    const pre = several ? `${s.serviceName} · ` : '';
    if (s.stages?.length) return s.stages.flatMap(st => st.fields.filter(f => !f.filled).map(f => `${pre}${st.name}: ${f.label}`));
    return s.fields.filter(f => !f.filled).map(f => `${pre}${f.label}`);
  });
}

/** The missing items with their service and stage, for headed lists (11-Dec). */
export function missingRows(score: CaseScore): { group: string; stage?: string; label: string }[] {
  return score.services.filter(s => s.configured).flatMap(s =>
    s.stages?.length
      ? s.stages.flatMap(st => st.fields.filter(f => !f.filled).map(f => ({ group: s.serviceName, stage: st.name, label: f.label })))
      : s.fields.filter(f => !f.filled).map(f => ({ group: s.serviceName, label: f.label })));
}

// Full hover tooltip — the per-service (and per-stage) breakdown.
function scoreDetail(score: CaseScore): string {
  const head = `${score.tierLabel} — ${score.percent}%`;
  const svcs = score.services.filter(s => s.configured);
  const lines = svcs.flatMap(s => {
    const parts = s.stages?.length
      ? s.stages.map(st => `   ${st.name} ${st.percent}%${st.fields.some(f => !f.filled) ? ` — missing ${st.fields.filter(f => !f.filled).map(f => f.label).join(', ')}` : ''}`)
      : s.fields.filter(f => !f.filled).map(f => `   ✗ ${f.label}`);
    return svcs.length > 1 || s.stages?.length ? [`${s.serviceName} ${s.percent ?? ''}%`, ...parts] : parts;
  });
  return [head, ...lines].join('\n');
}

// A round score badge (colour = band, number = completeness %). With
// `withDetails` it also prints the tier label + what's missing (or earned/total)
// beside the circle so the score reads at a glance — no hover needed.
export function ScoreBadge({ score, size = 'sm', onFix, withDetails, compact }: { score: CaseScore; size?: 'sm' | 'xs' | 'xxs'; onFix?: () => void; withDetails?: boolean; compact?: boolean }) {
  const dim = size === 'xxs' ? 'w-[22px] h-[22px] text-[8.5px]' : size === 'xs' ? 'w-7 h-7 text-[9px]' : 'w-8 h-8 text-[10px]';
  const base = `${dim} rounded-full inline-flex items-center justify-center font-bold border flex-shrink-0`;
  // `compact` keeps the "Missing: …" line to ONE line (truncated) with a chevron
  // that reveals the full list in a small click-popover — used inside the case
  // detail / draft screen where a wrapped 2-line list looks cramped.
  const [open, setOpen] = useState(false);

  let badge: React.ReactNode;
  let label = '';
  let sub = '';
  let labelCls = '';
  let missing: string[] = [];

  if (score.unavailable) {
    // Out of sync with the Prescription Builder — only the lab (onFix) can fix it.
    const cls = `${base} bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]`;
    const icon = <AlertTriangle className={size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />;
    badge = onFix
      ? <button onClick={(e) => { e.stopPropagation(); onFix(); }} title="Score unavailable — scoring is out of sync with the Prescription Builder. Click to set it up." className={`${cls} hover:bg-[#FFEDD5] transition-colors`}>{icon}</button>
      : <span title="Score unavailable — the lab is updating scoring for this service." className={cls}>{icon}</span>;
    label = 'Score unavailable'; sub = onFix ? 'Set up scoring' : 'out of sync'; labelCls = 'text-[#C2410C]';
  } else if (!score.applicable) {
    badge = (
      <span title="No scoring set up for this service type" className={`${dim} rounded-full inline-flex items-center justify-center font-semibold border border-dashed bg-[#F8F9FC] text-[#A0A0B0] border-[#D4CEE1] flex-shrink-0`}>–</span>
    );
    label = 'No score'; sub = 'not set up'; labelCls = 'text-[#A0A0B0]';
  } else {
    badge = <span title={scoreDetail(score)} className={`${base} ${SCORE_BAND_STYLES[score.band]}`}>{score.percent}</span>;
    label = score.tierLabel; labelCls = SCORE_TEXT[score.band];
    // For anything short of complete, surface WHAT is missing — not just the
    // numbers — so the gap is readable without hovering.
    missing = missingItems(score);
    sub = missing.length ? `Missing: ${missing.join(', ')}` : `${score.earned}/${score.total} weight`;
  }

  if (!withDetails) return <>{badge}</>;

  // Compact: keep everything on one line, reveal the full missing list on click.
  if (compact) {
    return (
      <span className="inline-flex items-center gap-2 min-w-0 max-w-full">
        {badge}
        <span className="leading-tight min-w-0 flex-1 max-w-[260px]">
          <span className={`block text-[11px] font-semibold truncate ${labelCls}`}>{label}</span>
          <span className="relative flex items-center gap-1 min-w-0">
            <span className="block text-[10px] text-[#A0A0B0] truncate">{sub}</span>
            {missing.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
                  title="Show all missing items"
                  className="flex-shrink-0 inline-flex items-center justify-center w-4 h-4 rounded text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
                >
                  <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <>
                    <span className="fixed inset-0 z-20" onClick={(e) => { e.stopPropagation(); setOpen(false); }} />
                    <span className="absolute top-full left-0 mt-1 z-30 w-56 rounded-lg border border-[#E0E0E6] bg-white shadow-lg p-2.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0] mb-1">Missing requirements</span>
                      {/* 11-Dec (user): headed by service, then stage — no headings for a lone, unstaged service. */}
                      <span className="block max-h-[320px] overflow-y-auto">
                        {(() => {
                          const rows = missingRows(score);
                          const headed = new Set(rows.map(x => x.group)).size > 1 || rows.some(x => x.stage);
                          return rows.map((m, i) => {
                            const prev = rows[i - 1];
                            const newGroup = headed && (!prev || prev.group !== m.group);
                            const newStage = m.stage && (newGroup || prev?.stage !== m.stage);
                            return (
                              <span key={`${m.group}:${m.stage ?? ''}:${m.label}`} className="block">
                                {newGroup && (
                                  <span className={`flex items-center gap-1.5 pb-0.5 text-[10.5px] font-semibold text-[#030213] ${i ? 'mt-2 pt-2 border-t border-[#F0EFF6]' : ''}`}>
                                    {m.group}
                                    <span className="text-[10px] font-normal text-[#A0A0B0]">{rows.filter(x => x.group === m.group).length}</span>
                                  </span>
                                )}
                                {newStage && <span className="block pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A9A]">{m.stage}</span>}
                                <span className="flex items-center gap-1.5 py-0.5 text-[11px] text-[#5A5568]">
                                  <span className="w-1 h-1 rounded-full bg-[#B45309] flex-shrink-0" />
                                  {m.label}
                                </span>
                              </span>
                            );
                          });
                        })()}
                      </span>
                    </span>
                  </>
                )}
              </>
            )}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      {badge}
      <span className="leading-tight min-w-0 max-w-[220px]">
        <span className={`block text-[11px] font-semibold truncate ${labelCls}`}>{label}</span>
        <span className="block text-[10px] text-[#A0A0B0] whitespace-normal leading-tight">{sub}</span>
      </span>
    </span>
  );
}

// ─── Stage scores (11-Dec) ───────────────────────────────────────────────────
// A staged service's stages as small chips — the stage, its % in the band's
// colour, and what it's missing on hover. Used on the draft screen under the
// stage picker and on Case Details under a denture's stage list.
export function StageScoreStrip({ service, className = '' }: { service?: ScoredService; className?: string }) {
  if (!service?.stages?.length) return null;
  return (
    <div className={`flex items-center flex-wrap gap-1 ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A9A] mr-0.5">Stage scores</span>
      {service.stages.map(st => {
        const miss = st.fields.filter(f => !f.filled).map(f => f.label);
        return (
          <span key={st.name} title={miss.length ? `${st.name} · ${st.tierLabel} — missing ${miss.join(', ')}` : `${st.name} · ${st.tierLabel}`}
            className={`inline-flex items-center gap-1 h-5 pl-1.5 pr-1 rounded-full border text-[10.5px] font-medium ${SCORE_BAND_STYLES[st.band]}`}>
            <span className="text-[#3A3A4A]">{st.name}</span>
            <span className="font-bold tabular-nums">{st.percent}</span>
          </span>
        );
      })}
    </div>
  );
}
