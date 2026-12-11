// ─── Case scoring ───────────────────────────────────────────────────────────
// A lab assigns a WEIGHT to each prescription field, per service type. A case's
// score is a *completeness* measure: it earns a field's weight whenever that
// field is actually filled in on the case. The score is the earned weight as a
// percentage of the service's total configured weight.
//
//   score% = (Σ weight of filled fields) ÷ (Σ weight of all configured fields)
//
// The config lives in CaseScoringContext (editable in the Lab portal's
// Configuration page) and is read wherever cases are listed — so both the
// clinic and the lab see the same score. A service type with NO configured
// fields yields "No score applicable".
import type { Case } from '../pages/CasesPage';
import type { ServiceItem } from '../pages/CaseDetailPage';

// ── The master list of fields a lab can put weight on ────────────────────────
// Each def knows how to detect whether the field is "filled" on a given case
// service. Only fields that actually exist on persisted case data are listed,
// so the score reflects what the clinic genuinely submitted.
export interface ScoreFieldDef {
  id: string;
  label: string;
  hint: string;
  /** Parent group id for nested sub-fields (e.g. the 3D-scan slots). */
  parent?: string;
  /** True when this field is considered "provided" for the given service. */
  isFilled: (si: ServiceItem, c: Case) => boolean;
}

// The "3D scan files" field is scored per intra-oral scan slot. These slots are
// hardcoded (not from the Prescription Builder) so the lab can weight each scan
// type per service. We derive each slot from the case's scan file count.
export const SCAN_SLOT_DEFS: ScoreFieldDef[] = [
  { id: 'scan_upper', label: 'Upper',        hint: 'Upper arch scan',  parent: 'scans', isFilled: (si) => (si.scanFileCount ?? 0) >= 1 },
  { id: 'scan_lower', label: 'Lower',        hint: 'Lower arch scan',  parent: 'scans', isFilled: (si) => (si.scanFileCount ?? 0) >= 2 },
  { id: 'scan_bite',  label: 'Bite Scan',    hint: 'Bite registration', parent: 'scans', isFilled: (si) => (si.scanFileCount ?? 0) >= 3 },
  { id: 'scan_bite2', label: 'Bite Scan 2',  hint: 'Second bite scan',  parent: 'scans', isFilled: (si) => (si.scanFileCount ?? 0) >= 4 },
];
export const SCAN_SLOT_IDS = SCAN_SLOT_DEFS.map(d => d.id);

export const SCORE_FIELD_DEFS: ScoreFieldDef[] = [
  { id: 'teeth',        label: 'Teeth selected',      hint: 'At least one tooth marked on the chart', isFilled: (si) => (si.fdi?.length ?? 0) > 0 },
  { id: 'material',     label: 'Material',            hint: 'Restoration material chosen',            isFilled: (si) => !!si.material },
  { id: 'shade',        label: 'Shade',               hint: 'Tooth shade specified',                  isFilled: (si) => !!si.shade },
  { id: 'scans',        label: '3D scan files',       hint: 'Intra-oral scan files attached',         isFilled: (si) => (si.scanFileCount ?? 0) > 0 },
  ...SCAN_SLOT_DEFS,
  { id: 'attachments',  label: 'Photos / attachments', hint: 'Supporting photos or files attached',   isFilled: (si) => (si.attachmentCount ?? 0) > 0 },
  { id: 'instructions', label: 'Lab instructions',    hint: 'Written instructions for the lab',       isFilled: (si) => !!(si.instructions && si.instructions.trim()) },
  { id: 'delivery',     label: 'Requested delivery',  hint: 'A delivery date was requested',          isFilled: (si, c) => !!si.deliveryDate || !!c.requestedDelivery },
  { id: 'orderType',    label: 'Order type',          hint: 'NHS / Private marked',                   isFilled: (si) => !!si.orderType },
  { id: 'stages',       label: 'Stages',              hint: 'Lab stages selected (dentures)',         isFilled: (si) => (si.stages?.length ?? 0) > 0 },
];

export const SCORE_FIELD_DEF_MAP: Record<string, ScoreFieldDef> =
  Object.fromEntries(SCORE_FIELD_DEFS.map(d => [d.id, d]));

// ── A configured field: a def id + the weight the lab assigned it ────────────
export interface ScoreField {
  id: string;       // matches a ScoreFieldDef id
  label: string;    // cached label (kept in sync with the def)
  weight: number;
}

// Config keyed by service-type name (matches the names on Case.serviceItems).
export type ScoringConfig = Record<string, ScoreField[]>;

// Services grouped by category — mirrors the case-creation form so the config
// reads the same way. The flat SCOREABLE_SERVICE_TYPES is derived from it.
export interface ServiceGroup { category: string; services: string[]; }
export const SERVICE_GROUPS: ServiceGroup[] = [
  { category: 'Single Unit',  services: ['Crown', 'Veneers', 'Inlay/Onlay', 'Implant Abutment', 'Post & Core Crown', 'Screw-Retained Crown'] },
  { category: 'Bridge',       services: ['Bridge'] },
  { category: 'Orthodontics', services: ['Clear Aligners', 'Retainer'] },
  { category: 'Denture',      services: ['Full Denture', 'Partial Denture', 'Immediate Denture'] },
  { category: 'Appliances',   services: ['Night Guard', 'Whitening Tray', 'Splint'] },
  { category: 'Others',       services: ['Other'] },
];
export const SCOREABLE_SERVICE_TYPES: string[] = SERVICE_GROUPS.flatMap(g => g.services);

const f = (id: string, weight: number): ScoreField => ({
  id, label: SCORE_FIELD_DEF_MAP[id]?.label ?? id, weight,
});

// Default seed. Some services are intentionally LEFT OUT (Night Guard,
// Retainer) so those cases demonstrate the "No score applicable" fallback
// until the lab configures them.
export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  'Crown':          [f('teeth', 20), f('material', 20), f('shade', 20), f('scan_upper', 10), f('scan_lower', 10), f('scan_bite', 5), f('instructions', 15)],
  'Veneers':        [f('teeth', 15), f('material', 20), f('shade', 30), f('scan_upper', 8), f('scan_lower', 8), f('scan_bite', 4), f('instructions', 15)],
  'Bridge':         [f('teeth', 20), f('material', 25), f('shade', 20), f('scan_upper', 8), f('scan_lower', 8), f('scan_bite', 4), f('instructions', 15)],
  'Clear Aligners': [f('teeth', 20), f('scan_upper', 12), f('scan_lower', 12), f('scan_bite', 6), f('instructions', 20), f('delivery', 15), f('attachments', 15)],
  'Full Denture':   [f('teeth', 15), f('material', 20), f('shade', 20), f('stages', 30), f('instructions', 15)],
  'Partial Denture':[f('teeth', 15), f('material', 20), f('shade', 20), f('stages', 30), f('instructions', 15)],
  // 'Night Guard' and 'Retainer' deliberately unconfigured → "No score applicable".
};

// ── Missing-info auto-email ──────────────────────────────────────────────────
// When a case is missing required prescription info (a low score), the lab can
// auto-email the dentist the list of missing items. This is the default
// template; the lab can edit it in Configuration → Case Scoring → Auto-Email.
export const MISSING_INFO_EMAIL = {
  subject: 'Additional information required for Case {{case_number}}',
  body: `Hello {{dentist_name}},

We have reviewed Case {{case_number}} and identified missing information required to begin production.

Missing Items:
{{missing_requirements}}

Please update the case at your earliest convenience.

Thank you,
{{lab_name}}`,
};
export const MISSING_INFO_EMAIL_PLACEHOLDERS = ['case_number', 'dentist_name', 'missing_requirements', 'lab_name'];

// ── Score bands & thresholds ─────────────────────────────────────────────────
// The lab decides where the cut-offs sit. Three tiers — Incomplete / Need
// Attention / Complete — each with an upper % bound and an on/off switch. A
// score lands in the first enabled tier whose `upTo` it doesn't exceed; a
// disabled tier merges its range into the next enabled tier above it.
export type ScoreBand = 'red' | 'amber' | 'green';
export type ScoreTierId = 'incomplete' | 'attention' | 'complete';

export interface ScoreThreshold {
  id: ScoreTierId;
  label: string;
  enabled: boolean;
  upTo: number;        // inclusive upper bound (the 'complete' tier is fixed at 100)
}

// Each tier maps to a RAG colour for the pills.
export const TIER_BAND: Record<ScoreTierId, ScoreBand> = {
  incomplete: 'red',
  attention: 'amber',
  complete: 'green',
};

export const DEFAULT_THRESHOLDS: ScoreThreshold[] = [
  { id: 'incomplete', label: 'Incomplete',     enabled: true, upTo: 49 },
  { id: 'attention',  label: 'Need Attention', enabled: true, upTo: 79 },
  { id: 'complete',   label: 'Complete',       enabled: true, upTo: 100 },
];

export interface ResolvedTier { id: ScoreTierId; label: string; band: ScoreBand; }

// Which tier a percentage falls into, honouring enable/disable + cut-offs.
export function resolveTier(percent: number, thresholds: ScoreThreshold[] = DEFAULT_THRESHOLDS): ResolvedTier {
  const enabled = thresholds.filter(t => t.enabled).sort((a, b) => a.upTo - b.upTo);
  if (enabled.length === 0) return { id: 'complete', label: 'Complete', band: 'green' };
  for (const t of enabled) {
    if (percent <= t.upTo) return { id: t.id, label: t.label, band: TIER_BAND[t.id] };
  }
  const last = enabled[enabled.length - 1];
  return { id: last.id, label: last.label, band: TIER_BAND[last.id] };
}

// Legacy default-threshold helper (kept for callers that don't pass config).
export function scoreBand(percent: number): ScoreBand {
  return resolveTier(percent, DEFAULT_THRESHOLDS).band;
}

export interface ScoredField {
  id: string;
  label: string;
  weight: number;
  filled: boolean;
}

/** One stage of a staged service (denture), scored on its own (11-Dec). */
export interface ScoredStage {
  name: string;
  earned: number;
  total: number;
  percent: number;
  band: ScoreBand;
  tierLabel: string;
  fields: ScoredField[];
}

export interface ScoredService {
  serviceName: string;
  configured: boolean;     // does this service type have a scoring config?
  earned: number;
  total: number;
  fields: ScoredField[];
  /** 11-Dec: the service's own score (0 when not configured). */
  percent?: number;
  band?: ScoreBand;
  tierLabel?: string;
  /** Staged service: one score per stage. The service score is their average,
      and `fields` then marks a field filled only when every stage has it. */
  stages?: ScoredStage[];
}

export interface CaseScore {
  applicable: boolean;     // false when no service on the case has a config
  /** Scoring exists but is out of sync with the Prescription Builder — the lab
      disabled/removed a weighted field, so the score can't be trusted yet. */
  unavailable: boolean;
  percent: number;         // 0–100 (0 when not applicable)
  earned: number;
  total: number;
  band: ScoreBand;
  tier: ScoreTierId;       // which configured tier the score falls into
  tierLabel: string;       // the tier's label, e.g. "Need Attention"
  services: ScoredService[];
}

// Compute a case's completeness score against a scoring config. Aggregates
// across every service item that has a configured service type. The optional
// thresholds decide which tier (and colour) the resulting % falls into. When a
// `staleServices` predicate is supplied, a contributing service flagged stale
// makes the whole score "unavailable".
export function computeCaseScore(
  c: Case,
  config: ScoringConfig,
  thresholds: ScoreThreshold[] = DEFAULT_THRESHOLDS,
  isStale?: (service: string) => boolean,
): CaseScore {
  const services: ScoredService[] = [];
  let earned = 0;
  let total = 0;

  const pct = (e: number, t: number) => (t > 0 ? Math.round((e / t) * 100) : 0);
  for (const si of c.serviceItems ?? []) {
    const fields = config[si.name];
    if (!fields || fields.length === 0) {
      services.push({ serviceName: si.name, configured: false, earned: 0, total: 0, fields: [] });
      continue;
    }
    const scoreOn = (item: ServiceItem, list: ScoreField[]): ScoredField[] => list.map(fld => {
      const def = fld.id === STAGE_DATE_FIELD.id ? STAGE_DATE_FIELD : SCORE_FIELD_DEF_MAP[fld.id];
      const filled = def ? def.isFilled(item, c) : false;
      return { id: fld.id, label: fld.label, weight: fld.weight, filled };
    });
    const svcTotal = fields.reduce((s, x) => s + x.weight, 0);
    const stageList = stagesToScore(si);

    if (stageList.length > 0 && fields.some(f => f.id === 'stages')) {
      // Staged (11-Dec): each stage is scored on its own — the service's fields, with "Stages"
      // standing for that stage's own delivery date and the instructions of its stage order.
      const stageFields = fields.map(f => (f.id === 'stages' ? { id: STAGE_DATE_FIELD.id, label: STAGE_DATE_FIELD.label, weight: f.weight } : f));
      const stages: ScoredStage[] = stageList.map(st => {
        const sf = scoreOn({ ...si, deliveryDate: st.date, instructions: st.instructions }, stageFields);
        const e = sf.reduce((s, x) => s + (x.filled ? x.weight : 0), 0);
        const p = pct(e, svcTotal);
        const t = resolveTier(p, thresholds);
        return { name: st.name, earned: e, total: svcTotal, percent: p, band: t.band, tierLabel: t.label, fields: sf };
      });
      const avg = Math.round(stages.reduce((s, x) => s + x.percent, 0) / stages.length);
      const svcEarned = Math.round((avg / 100) * svcTotal);
      const merged = stageFields.map((f, k) => ({ id: f.id, label: f.label, weight: f.weight, filled: stages.every(st => st.fields[k].filled) }));
      const t = resolveTier(avg, thresholds);
      earned += svcEarned;
      total  += svcTotal;
      services.push({ serviceName: si.name, configured: true, earned: svcEarned, total: svcTotal, fields: merged, percent: avg, band: t.band, tierLabel: t.label, stages });
      continue;
    }

    const scored = scoreOn(si, fields);
    const svcEarned = scored.reduce((s, x) => s + (x.filled ? x.weight : 0), 0);
    earned += svcEarned;
    total  += svcTotal;
    const t = resolveTier(pct(svcEarned, svcTotal), thresholds);
    services.push({ serviceName: si.name, configured: true, earned: svcEarned, total: svcTotal, fields: scored, percent: pct(svcEarned, svcTotal), band: t.band, tierLabel: t.label });
  }

  const applicable = total > 0;
  const percent = applicable ? Math.round((earned / total) * 100) : 0;
  const tier = resolveTier(percent, thresholds);
  // Out of sync if any service that contributes a score is flagged stale.
  const unavailable = applicable && !!isStale && (c.serviceItems ?? []).some(si =>
    (config[si.name]?.some(f => f.weight > 0) ?? false) && isStale(si.name),
  );
  return { applicable, unavailable, percent, earned, total, band: tier.band, tier: tier.id, tierLabel: tier.label, services };
}

// ── Stage-level scoring (11-Dec) ─────────────────────────────────────────────
// A staged service (denture) is ordered stage by stage, so each stage is scored
// on its own: it needs its own delivery date, and its instructions come from the
// stage order it was placed in (falling back to the service's). Stages done
// before the case reached Smile Genius aren't scored.
export const STAGE_DATE_FIELD: ScoreFieldDef = {
  id: 'stage_date', label: 'Stage date', hint: 'A delivery date for this stage',
  isFilled: (si) => !!si.deliveryDate,
};

export function stagesToScore(si: ServiceItem): { name: string; date: string | null; instructions?: string }[] {
  const elsewhere = new Set([...(si.doneElsewhere ?? []), ...(si.stageOrders ?? []).flatMap(o => o.doneElsewhere ?? [])]);
  const out: { name: string; date: string | null; instructions?: string }[] = [];
  const seen = new Set<string>();
  for (const o of si.stageOrders ?? []) {
    for (const st of o.stages) {
      if (seen.has(st) || elsewhere.has(st)) continue;
      seen.add(st);
      out.push({ name: st, date: o.stageDates?.[st] ?? (o.stages.length === 1 ? o.deliveryDate : null) ?? null, instructions: o.instructions ?? si.instructions });
    }
  }
  for (const st of si.stages ?? []) {
    if (seen.has(st) || elsewhere.has(st)) continue;
    seen.add(st);
    out.push({ name: st, date: si.stageDates?.[st] ?? null, instructions: si.instructions });
  }
  return out;
}

/** A service's or a stage's score in CaseScore shape, so ScoreBadge can draw it. */
export function partScore(name: string, part: { earned: number; total: number; percent?: number; band?: ScoreBand; tierLabel?: string; fields: ScoredField[] }, thresholds: ScoreThreshold[] = DEFAULT_THRESHOLDS): CaseScore {
  const percent = part.percent ?? (part.total > 0 ? Math.round((part.earned / part.total) * 100) : 0);
  const t = resolveTier(percent, thresholds);
  return {
    applicable: part.total > 0, unavailable: false, percent, earned: part.earned, total: part.total,
    band: part.band ?? t.band, tier: t.id, tierLabel: part.tierLabel ?? t.label,
    services: [{ serviceName: name, configured: part.total > 0, earned: part.earned, total: part.total, fields: part.fields }],
  };
}
