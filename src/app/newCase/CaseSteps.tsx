// ─── New Case Flow · case-level steps ────────────────────────────────────────
// Patient, Lab, Scans Source, Prescriber and Delivery. Each shows what Smile
// Genius already knows as a settled row with its source tag, and only asks
// when something is missing. With room to spare ('wide': Guided, Conversation)
// the same answers draw as cards with the context around them: the patient's
// past work, the scan's arches, the signing line, the dates journey. One page
// ('compact') keeps the plain rows.

import { forwardRef, useCallback, useEffect, useRef, useState, DragEvent, ForwardedRef, KeyboardEvent, ReactNode } from 'react';
import {
  BadgeCheck, Box, Building2, CalendarDays, Check, CircleDashed, Clock3, FileUp, HeartPulse, History, Layers, Lock,
  Package, Palette, PenLine, ScanLine, Search, Send, Smile, Star, Stethoscope, Truck, Upload, UserPlus, UserRound, Wallet, Zap,
  Anchor, Mail, MessageCircle, MessageSquare, MoreHorizontal, type LucideIcon,
} from 'lucide-react';
import { IMPRESSION_COURIERS, SCANNER_BRANDS } from '../pages/CreateCasePage';
import { useCase } from './CaseContext';
import { CLINIC, DENTISTS, LABS, LabId, Patient, PriorWork, User, addDentist, dentistsAt, labById, practiceById, userById } from './data';
import { demoNow, fmtCutoff, fmtDay, fmtFull, fmtMonth, fmtShort, fmtTime, fromISO, sameDay } from './dates';
import {
  PRODUCTS, archWord, attestation, fastTrackEligible, fullName, guessFileRole, isPosted,
  itemPhrase, labMakes, labProducts, labSees, optionName, patientAge, patientLine, plural, recordsState, sendMode,
  shadeSwatch, splitSuggestion, teethText, toothText, userTitle, FileRole, type RecordsRoute, type ServiceItem,
} from './rules';
import { learnLogin, toggleFavourite, useFlowStore } from './store';
import { Card, ChoiceChips, LinkButton, Notice, SecondaryButton, Segmented, SourceTag, StepHeading, FOCUS, GRADIENT_BTN } from './ui';
import { NoteView, PRODUCT_ICON } from './ServiceSteps';
import { useRoom } from './room';
import PatientPicker from './PatientLauncher';
import AddStaffModal, { type StaffFormData } from '../components/AddStaffModal';
import type { Practice } from '../data/clinicsData';

/** A settled answer: ✓ value · source tag · action. */
export function Settled({ children, src, action, sub }: { children: React.ReactNode; src?: string; action?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-white border border-[#E0E0E6]">
      <span className="mt-0.5 w-5 h-5 rounded-full bg-[#2E7D32] text-white flex items-center justify-center flex-shrink-0" aria-hidden><Check className="w-3 h-3" strokeWidth={3} /></span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold text-[#030213]">{children}</p>
          <SourceTag src={src} />
        </div>
        {sub && <div className="text-xs text-[#4A4A5A] mt-1">{sub}</div>}
      </div>
      {action}
    </div>
  );
}

// ─── Patient ─────────────────────────────────────────────────────────────────

export const PatientStep = forwardRef<HTMLHeadingElement>(function PatientStep(_, ref) {
  const { patient, ctx, draft, openLauncher, setFunding, readOnly, pickingPatient, closePatientPicker, changePatient, user } = useCase();
  const wide = useRoom() === 'wide';
  // Closing the picker unmounts whatever had focus: hand it back to the heading.
  const heading = useRef<HTMLHeadingElement | null>(null);
  const setHeading = useCallback((el: HTMLHeadingElement | null) => { heading.current = el; assignRef(ref, el); }, [ref]);
  const wasPicking = useRef(pickingPatient);
  useEffect(() => {
    if (wasPicking.current && !pickingPatient) heading.current?.focus();
    wasPicking.current = pickingPatient;
  }, [pickingPatient]);

  // Changing patient happens right here, on the page.
  if (pickingPatient && !readOnly) {
    return (
      <div className="space-y-4">
        <StepHeading ref={setHeading} kicker="Patient" title="Who is this case for?" icon={UserRound}>Currently {patient.first} {patient.last}. Pick someone else, or cancel to keep them.</StepHeading>
        <PatientPicker mode="change" user={user} practice={draft.practice} onClose={closePatientPicker} onOpenDraft={() => {}} onPick={changePatient} />
      </div>
    );
  }
  if (wide) {
    return (
      <div>
        <StepHeading ref={setHeading} kicker="Patient" title="Who is this case for?" icon={UserRound} />
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          {/* 2-Dec: Funding is its own card under the patient's. */}
          <div className="space-y-4 min-w-0">
            <PatientHero />
            {CLINIC.nhsContract && <FundingCard />}
          </div>
          <PatientWork />
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <StepHeading ref={setHeading} kicker="Patient" title="Who is this case for?" icon={UserRound} />
      <Settled
        src={draft.scan ? 'From scan' : 'Patient record'}
        sub={<>The lab sees: <span className="font-semibold text-[#030213]">{labSees(patient, ctx.now)}</span></>}
        action={!readOnly && <SecondaryButton onClick={openLauncher}>Change</SecondaryButton>}
      >
        {patientLine(patient, ctx.now)}
      </Settled>
      {CLINIC.nhsContract && (
        <div>
          <p className="text-xs font-semibold text-[#3A3A4A] mb-2">Order type</p>
          <Segmented label="Order type" value={draft.funding} disabled={readOnly} onChange={f => setFunding(f)} options={[{ id: 'private', label: 'Private' }, { id: 'nhs', label: 'NHS' }]} />
        </div>
      )}
      <p className="text-xs text-[#5A5A6A]">Labs see initials, age, sex and the patient ID. Your group controls this.</p>
    </div>
  );
});

const SEX_WORD: Record<Patient['sex'], string> = { F: 'Female', M: 'Male', X: 'Sex not stated' };
const FUNDING: { id: 'private' | 'nhs'; label: string; icon: LucideIcon }[] = [
  { id: 'private', label: 'Private', icon: Wallet },
  { id: 'nhs', label: 'NHS', icon: HeartPulse },
];

/** Who the case is for and what the lab sees of them. (2-Dec: funding moved to its own card.) */
function PatientHero() {
  const { patient, ctx, draft, openLauncher, readOnly } = useCase();
  return (
    <div className="rounded-2xl border border-[#E0E0E6] bg-white p-5">
      <div className="flex items-start gap-4">
        <Avatar text={`${patient.first[0]}${patient.last[0]}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-base font-semibold text-[#030213]">{fullName(patient)}</p>
            <SourceTag src={draft.scan ? 'From scan' : 'Patient record'} />
          </div>
          <p className="mt-0.5 text-xs text-[#4A4A5A]">{SEX_WORD[patient.sex]} · {patientAge(patient, ctx.now)} years · {patient.id}</p>
          <p className="text-xs text-[#5A5A6A]">DOB {patient.dob}</p>
        </div>
        {!readOnly && <SecondaryButton onClick={openLauncher}>Change</SecondaryButton>}
      </div>
      <div className="mt-4 flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-[#F8F9FC] border border-[#ECECF2]">
        <Lock className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-[#5A5A6A]" strokeWidth={1.75} aria-hidden />
        <p className="min-w-0 text-xs text-[#4A4A5A]">
          Labs see <span className="font-semibold text-[#030213]">{labSees(patient, ctx.now)}</span>
          <span className="block text-[11px] text-[#5A5A6A] mt-0.5">Initials, age, sex and the patient ID only. Your group controls this.</span>
        </p>
      </div>
    </div>
  );
}

/** 2-Dec: how the case is funded, on its own card: the choice and what it changes. */
function FundingCard() {
  const { draft, setFunding, readOnly } = useCase();
  const nhs = draft.funding === 'nhs';
  return (
    <section aria-labelledby="nc-funding" className="rounded-2xl border border-[#E0E0E6] bg-white p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#EEF4FF] text-[#2F62D6] flex items-center justify-center flex-shrink-0" aria-hidden>
            {nhs ? <HeartPulse className="w-4 h-4" strokeWidth={1.75} /> : <Wallet className="w-4 h-4" strokeWidth={1.75} />}
          </span>
          <div className="min-w-0">
            <h3 id="nc-funding" className="text-sm font-semibold text-[#030213]">Order type</h3>
            <p className="text-xs text-[#4A4A5A] mt-0.5">{nhs ? 'NHS: only the options the lab makes on the NHS.' : 'Private: all of the lab’s options.'}</p>
          </div>
        </div>
        <IconSegmented label="Order type" value={draft.funding} disabled={readOnly} onChange={f => setFunding(f)} options={FUNDING} />
      </div>
    </section>
  );
}

/** The patient's last few lab cases, and what's on record that shapes this one. */
function PatientWork() {
  const { patient, user } = useCase();
  const n = user.notation;
  const work = [...(patient.history ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const strong = (s: string) => <span className="font-semibold text-[#030213]">{s}</span>;
  const facts: { key: string; icon: LucideIcon; text: ReactNode }[] = [];
  const ns = patient.nextStage;
  if (ns) facts.push({ key: 'next', icon: PRODUCT_ICON.denture, text: <>Next stage {strong(optionName('denture', ns.stage))} · {archWord(ns.arch)} full denture · {ns.note}</> });
  if (patient.repeat) facts.push({ key: 'repeat', icon: History, text: <>Can repeat {strong(patient.repeat.label)}</> });
  for (const im of patient.implants ?? []) {
    facts.push({ key: `imp-${im.tooth}`, icon: Anchor, text: <>Implant {strong(toothText(im.tooth, n))} · {im.system} {im.platform} {im.diameter} · placed {fmtFull(fromISO(im.placed))}</> });
  }
  if (patient.missing?.length) facts.push({ key: 'missing', icon: CircleDashed, text: <>Missing {strong(teethText(patient.missing, n))}</> });
  if (patient.lastShade && !work.some(w => w.shade === patient.lastShade)) facts.push({ key: 'shade', icon: Palette, text: <>Last shade {strong(patient.lastShade)}</> });

  return (
    <section aria-labelledby="nc-recent-work" className="rounded-2xl border border-[#ECECF2] bg-[#F8F9FC] p-4">
      <div className="flex items-center gap-2 mb-3">
        <History className="w-4 h-4 text-[#4A4A5A]" strokeWidth={1.75} aria-hidden />
        <h3 id="nc-recent-work" className="text-xs font-semibold text-[#3A3A4A]">Recent lab work</h3>
        {work.length > 0 && <span className="ml-auto text-[11px] text-[#5A5A6A]">{plural(patient.history!.length, 'case')}</span>}
      </div>
      {work.length > 0 ? (
        <ul className="space-y-2">{work.map(w => <WorkRow key={w.caseId} work={w} />)}</ul>
      ) : (
        <p className="px-3 py-3 rounded-xl bg-white border border-dashed border-[#E0E0E6] text-xs text-[#5A5A6A]">No lab work on record for {patient.first} yet.</p>
      )}
      {facts.length > 0 && (
        <ul className="mt-3 pt-3 border-t border-[#ECECF2] space-y-1.5">
          {facts.map(({ key, icon: Icon, text }) => (
            <li key={key} className="flex items-start gap-2 text-xs text-[#4A4A5A]">
              <Icon className="w-3.5 h-3.5 mt-px flex-shrink-0 text-[#2F62D6]" strokeWidth={1.75} aria-hidden />
              <span className="min-w-0">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function WorkRow({ work: w }: { work: PriorWork }) {
  const { user } = useCase();
  const Icon = PRODUCT_ICON[w.product];
  const where = w.teeth?.length ? teethText(w.teeth, user.notation) : w.arch ? cap(archWord(w.arch)) : '';
  const spec = [w.option && optionName(w.product, w.option), labById(w.lab).name].filter(Boolean).join(' · ');
  return (
    <li className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white border border-[#ECECF2]">
      <span className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#2F62D6] flex items-center justify-center flex-shrink-0" aria-hidden><Icon className="w-4 h-4" strokeWidth={1.75} /></span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-[#030213] truncate">{PRODUCTS[w.product].label}{where ? ` · ${where}` : ''}</span>
          {w.open && <SourceTag src="Open" />}
        </span>
        <span className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#4A4A5A]">
          {w.shade && <><span className="w-2.5 h-2.5 rounded-full border border-black/10 flex-shrink-0" style={{ background: shadeSwatch(w.shade) }} aria-hidden />{w.shade} ·</>}
          <span className="truncate">{spec}</span>
        </span>
      </span>
      <span className="text-[11px] text-[#5A5A6A] whitespace-nowrap">{w.open ? 'Sent ' : ''}{fmtMonth(fromISO(w.date))}</span>
    </li>
  );
}

// ─── Lab ─────────────────────────────────────────────────────────────────────

const pluralNoun = (n: string) => (n.endsWith('s') ? n : n === 'something else' ? '' : `${n}s`);
export function labSummary(labId: LabId) {
  const lab = LABS.find(l => l.id === labId)!;
  const nouns = labProducts(lab).filter(p => p !== 'other').map(p => pluralNoun(PRODUCTS[p].noun)).filter(Boolean);
  return `Makes ${nouns.slice(0, 3).join(', ')}${nouns.length > 3 ? '…' : ''}`;
}

export const LabStep = forwardRef<HTMLHeadingElement>(function LabStep(_, ref) {
  const { draft, lab, changeLab, readOnly, dates } = useCase();
  const wide = useRoom() === 'wide';
  const picked = draft.labPicked !== false;
  const { favourites } = useFlowStore();
  const [tab, setTab] = useState<'fav' | 'all'>('all');
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const list = LABS
    .filter(l => (tab === 'all' || favourites.includes(l.id)) && (!query || `${l.name} ${l.address}`.toLowerCase().includes(query)))
    .sort((x, y) => Number(y.id === lab.id) - Number(x.id === lab.id));
  return (
    <div>
      <StepHeading ref={ref} kicker="Lab" title="Select Lab to proceed" icon={Building2}>
        Services, materials and dates all come from the lab’s own catalogue.
      </StepHeading>
      {/* The picked lab's working facts, on one slim line. */}
      {wide && picked && (
        <div className="mb-4 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F8F9FC] border border-[#ECECF2] text-xs text-[#4A4A5A] whitespace-nowrap overflow-hidden">
          <span className={`w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-bold flex-shrink-0 ${lab.avatar}`} aria-hidden>{lab.initials}</span>
          <span className="min-w-0 truncate font-semibold text-[#030213]">{lab.name}</span>
          <Fact icon={Clock3}>Cut-off {fmtCutoff(lab.cutoffMin)}</Fact>
          {dates.backBy && dates.route !== 'follow' && <Fact icon={Truck}>Back by {fmtDay(dates.backBy)}</Fact>}
          {lab.fastTrack && <Fact icon={Zap}>Fast-Track</Fact>}
          <Fact>{lab.nhs ? 'NHS and private' : 'Private only'}</Fact>
        </div>
      )}
      <div className="flex items-center border border-[#D4D4DD] rounded-lg overflow-hidden focus-within:border-[#3F6FE8] mb-4 bg-white">
        <Search className="w-4 h-4 text-[#6B6B7B] ml-3" aria-hidden />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find the right lab for your needs.." aria-label="Find a lab" className="flex-1 px-2 py-2.5 text-sm outline-none" />
      </div>
      <div role="tablist" className="flex items-center gap-6 border-b border-[#F0EFF6] mb-4">
        {(['fav', 'all'] as const).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`pb-2 -mb-px text-sm font-medium border-b-2 ${FOCUS} ${tab === t ? 'text-[#030213] border-[#030213]' : 'text-[#5A5A6A] border-transparent hover:text-[#030213]'}`}>
            {t === 'fav' ? 'Favourite labs' : 'All labs'}
          </button>
        ))}
      </div>
      {/* A compact list (name, address, star) so many labs fit at once. The suggested lab
          (clinic's usual, or the one that made the previous stage) is listed first. */}
      <div role="radiogroup" aria-label="Lab" className="max-h-[420px] overflow-y-auto rounded-xl border border-[#E0E0E6] divide-y divide-[#F0EFF6] bg-white">
        {list.map(l => {
          const blocker = draft.items.find(i => !labMakes(l, i.product));
          const selected = picked && l.id === lab.id;
          const fav = favourites.includes(l.id);
          return (
            <div key={l.id} className={`flex items-center gap-3 px-4 py-3 ${selected ? 'bg-[#EEF4FF]' : blocker ? 'bg-[#FAFAFB]' : 'hover:bg-[#F8FAFF]'}`}>
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={!!blocker || readOnly || undefined}
                aria-describedby={blocker ? `lab-block-${l.id}` : undefined}
                onClick={() => { if (!blocker && !readOnly) changeLab(l.id); }}
                className={`flex-1 min-w-0 flex items-center gap-3 text-left rounded-lg ${blocker || readOnly ? 'cursor-not-allowed' : ''} ${FOCUS}`}
              >
                <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${selected ? 'border-[#3F6FE8]' : 'border-[#B8B8C6]'}`} aria-hidden>
                  {selected && <span className="w-2 h-2 rounded-full bg-[#3F6FE8]" />}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold truncate ${blocker ? 'text-[#6B6B7B]' : 'text-[#030213]'}`}>{l.name}</span>
                  <span className="block text-xs text-[#4A4A5A] truncate">{l.address}</span>
                  {blocker && <span id={`lab-block-${l.id}`} className="block text-[11px] text-[#9A3412] mt-0.5">Doesn’t make the {PRODUCTS[blocker.product].noun} in this case.</span>}
                </span>
              </button>
              <button type="button" onClick={() => toggleFavourite(l.id)} aria-pressed={fav} aria-label={fav ? `Remove ${l.name} from favourites` : `Add ${l.name} to favourites`} className={`p-1.5 rounded hover:bg-white flex-shrink-0 ${FOCUS}`}>
                <Star className={`w-4 h-4 ${fav ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#8B8B9E]'}`} />
              </button>
            </div>
          );
        })}
        {list.length === 0 && <p className="px-4 py-10 text-center text-sm text-[#5A5A6A]">{tab === 'fav' ? 'No favourite labs yet. Star a lab from All labs.' : 'No labs match your search.'}</p>}
      </div>
    </div>
  );
});

// ─── Scans Source ────────────────────────────────────────────────────────────

// The product's Scan Source methods, in its order (Quick Create's CaseSourcePopup), plus the flow's Scan to Follow.
const ROUTES: { id: RecordsRoute; label: string; sub: string }[] = [
  { id: 'upload', label: 'Via Scanner', sub: 'Scan files: upper, lower and bite' },
  { id: 'post', label: 'Impressions (By Post)', sub: 'Adds 1 courier working day' },
  { id: 'sms', label: 'SMS', sub: 'The case came in by text message' },
  { id: 'whatsapp', label: 'Whatsapp', sub: 'The case came in on Whatsapp' },
  { id: 'email', label: 'Email', sub: 'The case came in by email' },
  { id: 'other', label: 'Other', sub: 'Any other way' },
  { id: 'follow', label: 'Scan to Follow', sub: 'Send now; the next scan attaches' },
];
const ROUTE_ICON: Record<RecordsRoute, LucideIcon> = { upload: ScanLine, post: Package, sms: MessageSquare, whatsapp: MessageCircle, email: Mail, other: MoreHorizontal, follow: Clock3 };
const ROUTE_NAME = Object.fromEntries(ROUTES.map(r => [r.id, r.label])) as Record<RecordsRoute, string>;

/** Something to look at in 3D: the scan that came in (Via Scanner) or a file in a scan slot. */
export function hasScanFiles(draft: ReturnType<typeof useCase>['draft']): boolean {
  return !!(draft.scan && !draft.records.scanOff) || draft.records.files.some(f => f.role && f.role !== 'other');
}

/** Opens the 3D view drawer; Review shows it beside Scans Source. */
export function View3DButton({ compact }: { compact?: boolean }) {
  const { draft, openDrawer } = useCase();
  if (!hasScanFiles(draft)) return null;
  return (
    <button type="button" onClick={() => openDrawer({ kind: 'scan' })}
      className={`inline-flex items-center gap-1.5 rounded-lg font-semibold ${compact ? 'mt-1.5 px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'} ${GRADIENT_BTN} ${FOCUS}`}>
      <Box className="w-3.5 h-3.5" aria-hidden />View 3D
    </button>
  );
}

export function recordsSummary(api: ReturnType<typeof useCase>): string {
  const { draft, ctx } = api;
  const s = recordsState(draft, ctx);
  if (s === 'scan' && draft.scan) {
    const a = draft.scan.arches;
    const parts = [a.upper && 'upper', a.lower && 'lower', a.bite && 'bite'].filter(Boolean) as string[];
    const txt = parts.length === 3 ? 'Upper, lower and bite' : parts.join(' and ');
    return `${txt.charAt(0).toUpperCase()}${txt.slice(1)} · ${draft.scan.scanner} · today ${draft.scan.time}`;
  }
  if (s === 'nextStage') return 'Models at the lab · box by post';
  if (s === 'post') return draft.records.courier ? `Impressions (By Post) · ${draft.records.courier}` : 'Impressions (By Post)';
  if (s === 'follow') return 'Scan to follow';
  if (s === 'upload') {
    const via = draft.records.scannerBrand ? `Via Scanner · ${draft.records.scannerBrand}` : 'Via Scanner';
    return draft.records.files.length ? `${via} · ${plural(draft.records.files.length, 'file')}` : via;
  }
  if (s === 'sms' || s === 'whatsapp' || s === 'email' || s === 'other') return ROUTE_NAME[s];
  return 'Not chosen yet';
}

export const RecordsStep = forwardRef<HTMLHeadingElement>(function RecordsStep(_, ref) {
  const api = useCase();
  const { draft, ctx, update, openDrawer, patient, readOnly } = api;
  const wide = useRoom() === 'wide';
  const s = recordsState(draft, ctx);
  // A scan's draft: Via Scanner is the scan that came in; any other source sets it aside (and Via Scanner brings it back).
  const setRoute = (route?: RecordsRoute) => update(d => ({ ...d, records: { ...d.records, route, scanOff: d.scan ? route !== 'upload' : undefined } }));
  const nextStage = draft.items.find(i => i.stageSrc === 'Next stage');
  // Dentures and relines always go by post. With no services yet, every choice is open.
  const postOnly = draft.items.length > 0 && draft.items.every(i => ['denture', 'partial', 'reline'].includes(i.product));
  // Every way is always on the step, the one in use ticked (Impressions (By Post) is the default), so the
  // source can be changed at any time; what it needs (the courier, the scanner and files) sits under them.
  // 3-Dec: a scan's draft shows the same options (Via Scanner ticked, its slots filled from the scan).
  const chooser = s !== 'nextStage' && !postOnly && !readOnly;
  const picked = s === 'scan' ? 'upload' : draft.records.route;

  return (
    <div className="space-y-5">
      <StepHeading ref={ref} kicker="Scans Source" title={s === 'none' ? 'How will the lab get the impressions?' : 'Scans and impressions'} icon={ScanLine} />
      {chooser && (wide ? (
        <RouteCards value={picked} onPick={id => setRoute(id as RecordsRoute)} />
      ) : (
        <ChoiceChips label="How will the lab get the impressions?" value={picked} onChange={id => setRoute(id as RecordsRoute)} options={ROUTES} />
      ))}
      {s === 'follow' && (wide ? <FollowSteps first={patient.first} /> : (
        <p className="text-sm text-[#3A3A4A] leading-relaxed">Send now. The lab can read the prescription straight away, and the next scan from your scanners for {patient.first} attaches to this case. You’ll confirm it before it goes to the lab.</p>
      ))}
      {s === 'nextStage' && nextStage && patient.nextStage && (
        <Settled src="Next stage">The lab has the models from {patient.nextStage.caseId} · {LABS.find(l => l.id === patient.nextStage!.lab)!.name}</Settled>
      )}
      {isPosted(s) && (
        <PostBox />
      )}
      {/* 2-Dec (review): the scan slots and Additional files show whatever the source (not only Via Scanner); the
          scanner brand only for Via Scanner. A scan that came in digitally, or a next stage, needs no upload. */}
      {s !== 'nextStage' && <UploadBox scanner={s === 'upload' || s === 'scan'} />}
      {s === 'scan' && <ScanDigitalNote />}
      {(s === 'sms' || s === 'whatsapp' || s === 'email' || s === 'other') && (
        <p className="text-sm text-[#3A3A4A]">{s === 'other' ? 'Came in another way.' : `Came in by ${ROUTE_NAME[s]}.`}</p>
      )}
      {s !== 'scan' && s !== 'none' && postOnly && (
        <p className="text-xs text-[#5A5A6A]">Dentures and relines always go by post.</p>
      )}
    </div>
  );
});

/** A scan's draft: it goes digitally, so the lab has it today and there is no box. */
function ScanDigitalNote() {
  const { dates, lab, ctx } = useCase();
  if (!dates.received) return null;
  return (
    <p className="flex items-center gap-2 text-xs text-[#4A4A5A]">
      <Send className="w-3.5 h-3.5 text-[#5A5A6A]" strokeWidth={1.75} aria-hidden />
      Goes digitally · {lab.name} receives it {sameDay(dates.received, ctx.now) ? 'today' : fmtDay(dates.received)} · no box to post
    </p>
  );
}

/** No records yet: the three routes as small option cards (a radiogroup). */
function RouteCards({ value, onPick }: { value?: string; onPick: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="How will the lab get the impressions?" onKeyDown={roveRadios} className="flex flex-wrap gap-2">
      {ROUTES.map((r, i) => {
        const Icon = ROUTE_ICON[r.id];
        const selected = value === r.id;
        return (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${r.label}, ${r.sub}`}
            title={r.sub}
            tabIndex={selected || (!ROUTES.some(x => x.id === value) && i === 0) ? 0 : -1}
            onClick={() => onPick(r.id)}
            className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-sm transition-colors motion-reduce:transition-none ${FOCUS} ${selected ? 'bg-[#EEF4FF] border-[#3F6FE8] ring-1 ring-[#3F6FE8] font-semibold text-[#1E40AF]' : 'bg-white border-[#D4D4DD] text-[#1F1F2E] hover:border-[#3F6FE8] hover:bg-[#F8FAFF]'}`}
          >
            <Icon className={`w-4 h-4 ${selected ? 'text-[#2F62D6]' : 'text-[#5A5A6A]'}`} strokeWidth={1.75} aria-hidden />
            {r.label}
            {selected && <Check className="w-3.5 h-3.5 text-[#2F62D6]" strokeWidth={3} aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

function FollowSteps({ first }: { first: string }) {
  const steps: { icon: LucideIcon; title: string; sub: string }[] = [
    { icon: Send, title: 'Send now', sub: 'The lab can read the prescription straight away' },
    { icon: ScanLine, title: 'The next scan attaches', sub: `From your scanners, for ${first}` },
    { icon: BadgeCheck, title: 'You confirm it', sub: 'Before it goes to the lab' },
  ];
  return (
    <ol className="grid grid-cols-3 gap-3">
      {steps.map(({ icon: Icon, title, sub }, i) => (
        <li key={title} className="rounded-xl bg-[#F8F9FC] border border-[#ECECF2] p-3.5">
          <span className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-white border border-[#DCE6FD] text-[#2F62D6] flex items-center justify-center" aria-hidden><Icon className="w-4 h-4" strokeWidth={1.75} /></span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#5A5A6A]">Step {i + 1}</span>
          </span>
          <p className="mt-2 text-sm font-semibold text-[#030213]">{title}</p>
          <p className="mt-0.5 text-[11px] text-[#4A4A5A]">{sub}</p>
        </li>
      ))}
    </ol>
  );
}

/** Impressions (By Post): the product's "Courier / Postal service", so the lab can track the parcel. */
function PostBox() {
  const { draft, update, readOnly } = useCase();
  const courier = draft.records.courier ?? '';
  const [other, setOther] = useState(!!courier && !IMPRESSION_COURIERS.includes(courier));
  const set = (c: string) => update(d => ({ ...d, records: { ...d.records, courier: c || undefined } }));
  return (
    <Card className="p-4">
      <div className="grid grid-cols-2 gap-3 max-w-[560px]">
        <label className="block">
          <span className="block text-xs font-semibold text-[#030213] mb-1.5">Courier / Postal service</span>
          <select
            value={other ? 'Other' : courier}
            disabled={readOnly}
            onChange={e => { const v = e.target.value; setOther(v === 'Other'); set(v === 'Other' ? '' : v); }}
            className={`w-full h-9 px-3 text-sm border border-[#E0E0E6] rounded-lg bg-white ${FOCUS}`}
          >
            <option value="">Select courier…</option>
            {IMPRESSION_COURIERS.map(c => <option key={c} value={c}>{c}</option>)}
            <option value="Other">Other (specify)</option>
          </select>
          <span className="block mt-1 text-[11px] text-[#5A5A6A]">So the lab can track the parcel.</span>
        </label>
        {other && (
          <label className="block">
            <span className="block text-xs font-semibold text-[#030213] mb-1.5">Courier name</span>
            <input value={courier} disabled={readOnly} onChange={e => set(e.target.value)} placeholder="e.g. DPD, Lab Courier…" className={`w-full h-9 px-3 text-sm border border-[#E0E0E6] rounded-lg ${FOCUS}`} />
          </label>
        )}
      </div>
    </Card>
  );
}

type ScanSlot = Exclude<FileRole, 'other'>;
const SCAN_SLOTS: { role: ScanSlot; label: string; glyph: 'upper' | 'lower' | 'bite' }[] = [
  { role: 'upper', label: 'Upper Arch', glyph: 'upper' },
  { role: 'lower', label: 'Lower Arch', glyph: 'lower' },
  { role: 'bite', label: 'Bite Scan', glyph: 'bite' },
  { role: 'bite2', label: 'Bite Scan 2', glyph: 'bite' },
];
const SCAN_ACCEPT = '.stl,.ply,.obj,.dcm';

/**
 * Via Scanner (2-Dec, from the portal's Scan Source): bulk upload that sorts files into the four scan slots by
 * file name (what it can't read waits under Needs review), each slot on its own (click or drop one file), and
 * additional files (photos, PDFs) below. Built in the flow's own look; the portal's modal was the reference.
 */
function UploadBox({ scanner }: { scanner?: boolean }) {
  const { draft, update, readOnly, openDrawer } = useCase();
  const wide = useRoom() === 'wide';
  const files = draft.records.files;
  // A scan's draft (Via Scanner): the arches in the scan fill their slots, so they read as uploaded and need nothing.
  const scan = draft.scan && !draft.records.scanOff ? draft.scan : undefined;
  const fromScan = (role: ScanSlot): { name: string; role: ScanSlot } | undefined =>
    scan && role !== 'bite2' && scan.arches[role] ? { name: `${scan.scanner}_${role.charAt(0).toUpperCase()}${role.slice(1)}.stl`, role } : undefined;
  const setFiles = (fn: (f: typeof files) => typeof files) => update(d => ({ ...d, records: { ...d.records, files: fn(d.records.files) } }));
  /** Bulk: each file to the slot its name says, a second bite to Bite Scan 2; a taken slot or an unreadable name waits for review. */
  const bulk = (names: string[]) => setFiles(cur => {
    const next = [...cur];
    const taken = new Set([...next.map(f => f.role), ...SCAN_SLOTS.filter(s => fromScan(s.role)).map(s => s.role)].filter(Boolean));
    for (const name of names) {
      let role: FileRole | undefined = guessFileRole(name);
      if (role === 'bite' && taken.has('bite')) role = 'bite2';
      if (role && taken.has(role)) role = undefined;
      if (role) taken.add(role);
      next.push({ name, role });
    }
    return next;
  });
  /** One file into a slot (replacing what was there). */
  const intoSlot = (role: ScanSlot, name: string) => setFiles(cur => [...cur.filter(f => f.role !== role), { name, role }]);
  const extra = (names: string[]) => setFiles(cur => [...cur, ...names.map(name => ({ name, role: 'other' as const }))]);
  const remove = (i: number) => setFiles(cur => cur.filter((_, j) => j !== i));
  const place = (i: number, role: FileRole) => setFiles(cur => cur
    // A slot holds one file: whatever was in it goes back to review.
    .map((f, j) => (j === i ? { ...f, role } : role !== 'other' && f.role === role ? { ...f, role: undefined } : f)));
  const review = files.map((f, i) => ({ f, i })).filter(x => !x.f.role);
  const others = files.map((f, i) => ({ f, i })).filter(x => x.f.role === 'other');
  const brand = draft.records.scannerBrand ?? scan?.scanner ?? '';
  const free = SCAN_SLOTS.filter(s => !files.some(f => f.role === s.role) && !fromScan(s.role));
  const anySlot = SCAN_SLOTS.some(s => fromScan(s.role) || files.some(f => f.role === s.role));
  return (
    <div className="space-y-4">
      {scanner && (
        <label className="block max-w-[270px]">
          <span className="block text-xs font-semibold text-[#030213] mb-1.5">Scanner brand</span>
          <select value={brand} disabled={readOnly} onChange={e => update(d => ({ ...d, records: { ...d.records, scannerBrand: e.target.value || undefined } }))} className={`w-full h-9 px-3 text-sm border border-[#E0E0E6] rounded-lg bg-white ${FOCUS}`}>
            <option value="">Select scanner…</option>
            {SCANNER_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <span className="block mt-1 text-[11px] text-[#5A5A6A]">So the lab knows the device.</span>
        </label>
      )}

      {!readOnly && (
        <div className="flex items-center gap-3 pr-4 rounded-xl border border-[#DCE6FD] bg-gradient-to-r from-[#F5F8FF] to-[#F7F4FF]">
        <FileDrop multiple accept={SCAN_ACCEPT} onFiles={bulk} label="Bulk upload: choose or drop all scan files" className="flex-1 min-w-0 flex items-center gap-3 pl-4 py-3 rounded-xl">
          <span className="w-9 h-9 rounded-xl bg-white border border-[#DCE6FD] text-[#2F62D6] flex items-center justify-center flex-shrink-0" aria-hidden><Upload className="w-4 h-4" strokeWidth={1.75} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold text-[#030213]">Bulk upload (auto-sort)</span>
            <span className="block text-[11px] text-[#4A4A5A]">Drop all the scan files at once; they go into the slots below by file name. Anything unclear waits under Needs review.</span>
          </span>
          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0 ${anySlot ? 'bg-white border border-[#D4D4DD] text-[#1F1F2E]' : GRADIENT_BTN}`}><Upload className="w-3.5 h-3.5" aria-hidden />Choose files</span>
        </FileDrop>
        {/* 3-Dec: View 3D is the primary action once any slot has a file. */}
        {anySlot && <button type="button" onClick={() => openDrawer({ kind: 'scan' })} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0 ${GRADIENT_BTN} ${FOCUS}`}><Box className="w-3.5 h-3.5" aria-hidden />View 3D</button>}
        </div>
      )}

      <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="text-xs font-semibold text-[#3A3A4A]">Scan files{scan && <span className="ml-1.5 align-middle"><SourceTag src="From scan" /></span>}</p>
        {anySlot && readOnly && <SecondaryButton onClick={() => openDrawer({ kind: 'scan' })}><Box className="w-3.5 h-3.5" aria-hidden />View 3D</SecondaryButton>}
      </div>
      <div className={`grid gap-3 ${wide ? 'grid-cols-4' : 'grid-cols-2'}`}>
        {SCAN_SLOTS.map(s => {
          const i = files.findIndex(f => f.role === s.role);
          const scanned = i < 0 ? fromScan(s.role) : undefined;
          const f = files[i] ?? scanned;
          return (
            <div key={s.role} className="min-w-0">
              <p className="text-xs font-semibold text-[#3A3A4A] mb-1.5">{s.label}</p>
              {f ? (
                <div className="h-[104px] flex flex-col items-center justify-center gap-1.5 px-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] relative">
                  <ArchGlyph part={s.glyph} className="w-8 h-6 text-[#2E7D32]" />
                  <span className="max-w-full truncate text-xs font-medium text-[#030213]" title={f.name}>{f.name}</span>
                  {scanned && <span className="text-[10px] text-[#2E7D32] font-medium">In the scan</span>}
                  {!readOnly && !scanned && (
                    <button type="button" onClick={() => remove(i)} aria-label={`Remove ${f.name} from ${s.label}`} className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-md text-[#5A5A6A] hover:bg-white hover:text-[#B91C1C] flex items-center justify-center ${FOCUS}`}>
                      <span aria-hidden className="text-base leading-none">×</span>
                    </button>
                  )}
                </div>
              ) : readOnly ? (
                <div className="h-[104px] flex items-center justify-center rounded-xl border border-dashed border-[#E0E0E6] bg-[#FAFAFB] text-[11px] text-[#6B6B7B]">Not uploaded</div>
              ) : (
                <FileDrop accept={SCAN_ACCEPT} onFiles={n => n[0] && intoSlot(s.role, n[0])} label={`Upload ${s.label}`} className="h-[104px] flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#C9C9D6] bg-white hover:border-[#3F6FE8] hover:bg-[#F8FAFF]">
                  <Upload className="w-4 h-4 text-[#2F62D6]" aria-hidden />
                  <span className="text-[11px] font-semibold text-[#2F62D6]">Click or drop</span>
                </FileDrop>
              )}
            </div>
          );
        })}
      </div>
      </div>

      {review.length > 0 && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 space-y-2">
          <p className="text-xs font-semibold text-[#8A4B08]">Needs review · {plural(review.length, 'file')} the name didn’t say where it goes</p>
          {review.map(({ f, i }) => (
            <div key={i} className="flex items-center gap-3 flex-wrap px-3 py-2 rounded-lg bg-white border border-[#F5E3A8]">
              <FileUp className="w-4 h-4 text-[#4A4A5A] flex-shrink-0" aria-hidden />
              <span className="text-sm text-[#030213] flex-1 min-w-0 truncate">{f.name}</span>
              {!readOnly && (
                <>
                  <ChoiceChips
                    label={`Where does ${f.name} go?`}
                    size="sm"
                    value={undefined}
                    onChange={r => place(i, r as FileRole)}
                    options={[...free.map(s => ({ id: s.role, label: s.label.replace(' Arch', '').replace(' Scan', '') })), { id: 'other', label: 'Additional' }]}
                  />
                  <button type="button" onClick={() => remove(i)} className={`text-[11px] font-medium text-[#B91C1C] hover:underline rounded ${FOCUS}`}>Remove</button>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <div>
        <p className="text-xs font-semibold text-[#3A3A4A] mb-1.5">Additional files</p>
        {!readOnly && (
          <FileDrop multiple onFiles={extra} label="Upload additional files" className="flex items-center justify-center gap-2 py-4 rounded-xl border-2 border-dashed border-[#C9C9D6] bg-white hover:border-[#3F6FE8] hover:bg-[#F8FAFF]">
            <Upload className="w-4 h-4 text-[#2F62D6]" aria-hidden />
            <span className="text-sm text-[#1F1F2E]">Photos, PDFs or other files · <span className="font-semibold text-[#2F62D6]">Browse</span></span>
          </FileDrop>
        )}
        {others.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {others.map(({ f, i }) => (
              <li key={i} className="flex items-center gap-3 px-3 py-2 rounded-lg border border-[#E0E0E6] bg-white">
                <FileUp className="w-4 h-4 text-[#4A4A5A] flex-shrink-0" aria-hidden />
                <span className="text-sm text-[#030213] flex-1 min-w-0 truncate">{f.name}</span>
                {!readOnly && <button type="button" onClick={() => remove(i)} className={`text-[11px] font-medium text-[#B91C1C] hover:underline rounded ${FOCUS}`}>Remove</button>}
              </li>
            ))}
          </ul>
        )}
        {readOnly && others.length === 0 && <p className="text-[11px] text-[#6B6B7B]">None</p>}
      </div>

      {!readOnly && !scan && files.length === 0 && (
        <LinkButton onClick={() => bulk(['Upper_jaw.stl', 'Lower_jaw.stl', 'Bite_scan.stl', 'scan_0423.ply'])}>Use demo files</LinkButton>
      )}
    </div>
  );
}

/** A click-or-drop target for files (names only, as the demo keeps them). */
function FileDrop({ children, onFiles, multiple, accept, label, className = '' }: {
  children: ReactNode; onFiles: (names: string[]) => void; multiple?: boolean; accept?: string; label: string; className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      tabIndex={0}
      role="button"
      aria-label={label}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
      onClick={() => input.current?.click()}
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); const n = Array.from(e.dataTransfer.files).map(f => f.name); onFiles(multiple ? n : n.slice(0, 1)); }}
      className={`cursor-pointer transition-colors ${over ? '!border-[#3F6FE8] !bg-[#F5F8FF]' : ''} ${FOCUS} ${className}`}
    >
      {children}
      <input ref={input} type="file" multiple={multiple} accept={accept} className="hidden" onClick={e => e.stopPropagation()} onChange={e => { onFiles(Array.from(e.target.files ?? []).map(f => f.name)); e.target.value = ''; }} />
    </div>
  );
}


// ─── Prescriber ──────────────────────────────────────────────────────────────

export const PrescriberStep = forwardRef<HTMLHeadingElement>(function PrescriberStep(_, ref) {
  const { draft, update, user, prescriber, prescriberSrc, notes, dismissNote, readOnly, toast } = useCase();
  const wide = useRoom() === 'wide';
  const [changing, setChanging] = useState(false);
  // The lab side calls the prescriber the Dentist (the product's lab Create Case); the clinic side, the Doctor.
  const lab = draft.side === 'lab';
  const who = lab ? 'Dentist' : 'Doctor';
  const login = draft.login?.split(':');
  const unlinked = notes.find(n => n.kind === 'unlinked');
  const choose = (id: string) => { update(d => ({ ...d, prescriber: id as typeof d.prescriber, prescriberSrc: id === user.id ? 'You' : 'You picked' })); setChanging(false); };
  const ask = !prescriber || changing;
  return (
    <div className="space-y-5">
      {/* 2-Dec: "Prescriber" is called Doctor. */}
      <StepHeading ref={ref} kicker={who} title={ask ? `Who is the ${who.toLowerCase()}?` : who} icon={Stethoscope}>
        {ask ? 'The prescription has to be in a dentist’s name. Search for them, or add them.' : null}
      </StepHeading>
      {!ask && prescriber && (wide ? <PrescriberCard onChange={() => setChanging(true)} /> : (
        <Settled src={prescriberSrc} action={!readOnly && <SecondaryButton onClick={() => setChanging(true)}>Change</SecondaryButton>} sub={<>{practiceById(draft.practice).name}, {practiceById(draft.practice).city} <SourceTag src={draft.scan ? 'From scanner' : lab ? 'The practice' : 'Your clinic'} /></>}>
          {prescriber.name}{prescriber.id === user.id ? ' (you)' : ''}{prescriber.gdc ? ` · GDC ${prescriber.gdc}` : ''}
        </Settled>
      ))}
      {ask && (
        <>
          {wide
            ? <DoctorPicker value={draft.prescriber} onPick={choose} onCancel={prescriber ? () => setChanging(false) : undefined} />
            : <ChoiceChips label="Who is the doctor?" value={draft.prescriber} onChange={choose} options={dentistsAt(draft.practice).map(d => ({ id: d.id, label: userTitle(d) }))} />}
          {draft.login && (
            <label className="flex items-center gap-2.5 text-sm text-[#1F1F2E] cursor-pointer">
              <input type="checkbox" checked={draft.rememberLogin} onChange={e => update(d => ({ ...d, rememberLogin: e.target.checked }))} className="w-4 h-4 accent-[#3F6FE8]" />
              Remember for this {login?.[0]} login
            </label>
          )}
        </>
      )}
      {prescriber && !prescriber.gdc && (
        <Notice tone="block" actions={<SecondaryButton onClick={() => toast.info(`Asked ${CLINIC.practiceManager} to add the GDC number.`)}>Ask {CLINIC.practiceManager} to Add It</SecondaryButton>}>
          {prescriber.name} has no GDC number on file, so the prescription can’t be sent.
        </Notice>
      )}
      {unlinked && user.role === 'dentist' && draft.login && (
        <Notice tone="note" onDismiss={() => dismissNote(unlinked.id)} actions={<SecondaryButton onClick={() => { learnLogin(draft.login!, user.id); dismissNote(unlinked.id); toast.success(`${login?.[0]} login '${login?.[1]}' is now linked to you.`); }}>Link It to Me</SecondaryButton>}>
          {unlinked.text}
        </Notice>
      )}
    </div>
  );
});

const ROLE_WORD: Record<User['role'], string> = { dentist: 'Dentist', nurse: 'Dental nurse', lab: 'Lab' };

/** The prescriber, and the line their Send signs. */
function PrescriberCard({ onChange }: { onChange: () => void }) {
  const { draft, ctx, user, prescriber, prescriberSrc, patient, readOnly } = useCase();
  if (!prescriber) return null;
  const mode = sendMode(user, prescriber);
  // The lab enters a case for the practice's dentist: nothing is signed in their name here.
  const signs = prescriber.gdc && user.role !== 'lab' ? attestation(mode, user, prescriber, patient, recordsState(draft, ctx) === 'follow') : '';
  return (
    <div className="rounded-2xl border border-[#E0E0E6] bg-white p-5">
      <div className="flex items-start gap-4">
        <Avatar text={userInitials(prescriber)} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-base font-semibold text-[#030213]">{prescriber.name}{prescriber.id === user.id ? ' (you)' : ''}</p>
            <SourceTag src={prescriberSrc} />
          </div>
          <p className="mt-0.5 text-xs text-[#4A4A5A]">{ROLE_WORD[prescriber.role]}{prescriber.gdc ? ` · GDC ${prescriber.gdc}` : ''}</p>
          <p className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-[#4A4A5A]">{practiceById(draft.practice).name}, {practiceById(draft.practice).city} <SourceTag src={draft.scan ? 'From scanner' : user.role === 'lab' ? 'The practice' : 'Your clinic'} /></p>
        </div>
        {!readOnly && <SecondaryButton onClick={onChange}>Change</SecondaryButton>}
      </div>
      {signs && (
        <div className="mt-4 rounded-xl border border-[#ECECF2] bg-[#F8F9FC] px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#5A5A6A]">
            <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden />{mode === 'approval' ? 'Approves and signs' : 'Signs the prescription'}
          </p>
          <p aria-hidden className="mt-2 inline-block min-w-[200px] pb-1 border-b border-dashed border-[#C8D8FC] font-serif italic text-lg text-[#1E3A8A]">{prescriber.name}</p>
          <p className="mt-2 text-xs text-[#4A4A5A] leading-relaxed">{signs}</p>
        </div>
      )}
    </div>
  );
}

/**
 * 2-Dec (review: "no search and also no option to add dentist"): search the practice's dentists by name or code,
 * pick one, or invite one with the product's own dentist modal (AddStaffModal, as Create Lab Work uses it:
 * practice and Dentist locked, no draft). The invited dentist is then picked. Laid out as the Patient step's picker.
 */
function DoctorPicker({ value, onPick, onCancel }: { value?: string; onPick: (id: string) => void; onCancel?: () => void }) {
  const { toast, draft } = useCase();
  const [q, setQ] = useState('');
  const [inviting, setInviting] = useState(false);
  const term = q.trim().toLowerCase();
  // The case's practice's own dentists (the clinic side: Elmfield's).
  const pool = dentistsAt(draft.practice);
  const practice = practiceById(draft.practice);
  const list = term ? pool.filter(d => d.name.toLowerCase().includes(term) || (d.gdc ?? '').toLowerCase().includes(term)) : pool;
  const onInvite = (data: StaffFormData) => {
    const code = (data.performerCode ?? '').trim();
    const taken = DENTISTS.find(d => (d.gdc ?? '').toLowerCase() === code.toLowerCase());
    if (taken) { toast.error(`${code} is ${taken.name}, already listed.`); return; }
    const id = addDentist(data.performerName || data.name, code, draft.practice);
    toast.success(`${userById(id)?.name ?? data.name} invited to ${practice.name}.`);
    setQ('');
    onPick(id);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="flex-1 min-w-0 flex items-center gap-2.5 h-11 px-3.5 rounded-xl border border-[#D4D4DD] bg-white focus-within:border-[#3F6FE8] focus-within:ring-2 focus-within:ring-[#3F6FE8]/20">
          <Search className="w-4 h-4 text-[#5A5A6A] flex-shrink-0" aria-hidden />
          <span className="sr-only">Search dentists</span>
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Name or GDC number"
            className="flex-1 min-w-0 bg-transparent text-sm text-[#030213] placeholder:text-[#8A8A9A] focus:outline-none"
          />
        </label>
        {onCancel && <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>}
      </div>
      {list.length > 0
        ? <DentistCards value={value} onPick={onPick} dentists={list} />
        : <p className="px-3 py-3 rounded-xl bg-white border border-dashed border-[#E0E0E6] text-xs text-[#5A5A6A]">No dentist matches “{q.trim()}”. Invite them below.</p>}
      <button type="button" onClick={() => setInviting(true)} className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-[#C8D8FC] bg-white text-left hover:bg-[#F8FAFF] ${FOCUS}`}>
        <span className="w-8 h-8 rounded-full bg-[#EEF4FF] text-[#2F62D6] flex items-center justify-center flex-shrink-0" aria-hidden><UserPlus className="w-4 h-4" strokeWidth={1.75} /></span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[#2F62D6]">Invite a dentist</span>
          <span className="block text-[11px] text-[#5A5A6A]">Not listed? Invite them to {practice.name}.</span>
        </span>
      </button>
      <AddStaffModal
        isOpen={inviting}
        onClose={() => setInviting(false)}
        practices={[{ id: 'clinic', name: practice.name, practiceCode: practice.city, status: 'active', managers: [], dentists: [] }] as unknown as Practice[]}
        defaultPracticeId="clinic"
        lockPractice
        lockStaffType
        hideDraft
        initialData={{ staffType: 'Dentist', practiceId: 'clinic', name: /^\d+$/.test(q.trim()) ? '' : q.trim() }}
        onSubmit={onInvite}
      />
    </div>
  );
}

/** The practice's dentists as small cards (a radiogroup), each saying how Send works with them. */
function DentistCards({ value, onPick, dentists = DENTISTS }: { value?: string; onPick: (id: string) => void; dentists?: User[] }) {
  const { user } = useCase();
  const stop = dentists.some(d => d.id === value) ? value : dentists[0]?.id;
  return (
    <div role="radiogroup" aria-label="Who is the doctor?" onKeyDown={roveRadios} className="grid grid-cols-2 gap-3">
      {dentists.map(d => {
        const selected = value === d.id;
        return (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={userTitle(d)}
            aria-describedby={`nc-rx-${d.id}`}
            tabIndex={d.id === stop ? 0 : -1}
            onClick={() => onPick(d.id)}
            className={`flex items-center gap-3 px-3.5 py-2 rounded-xl border text-left transition-colors motion-reduce:transition-none ${FOCUS} ${selected ? 'bg-[#EEF4FF] border-[#3F6FE8] ring-1 ring-[#3F6FE8]' : 'bg-white border-[#D4D4DD] hover:border-[#3F6FE8] hover:bg-[#F8FAFF]'}`}
          >
            <Avatar text={userInitials(d)} size="sm" />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-semibold text-[#030213] truncate">{d.name}</span>
                {d.id === user.id && <SourceTag src="You" />}
              </span>
              <span id={`nc-rx-${d.id}`} className="block text-[11px] text-[#5A5A6A] truncate">{d.gdc ? `GDC ${d.gdc}` : 'No GDC number on file'}</span>
            </span>
            {selected && <Check className="w-4 h-4 text-[#2F62D6] flex-shrink-0" strokeWidth={3} aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

// ─── Delivery ────────────────────────────────────────────────────────────────

export function backByText(api: ReturnType<typeof useCase>): string {
  const { dates, lab } = api;
  // A day the clinic asked for is fixed: only a lab's lead time counts from the scan.
  if (dates.route === 'follow' && dates.ta != null && dates.backBy && !dates.fixed) {
    return `Back ${plural(dates.ta, 'working day')} after the scan arrives (${fmtDay(dates.backBy)} if it arrives before ${fmtCutoff(lab.cutoffMin)} today)`;
  }
  if (!dates.backBy) return 'Back-by date once every item can be made';
  if (dates.route === 'follow') return `Back by ${fmtDay(dates.backBy)} · requested`;
  return `Back by ${fmtDay(dates.backBy)} · ${plural(dates.ta!, 'working day')}`;
}

export const DeliveryStep = forwardRef<HTMLHeadingElement>(function DeliveryStep(_, ref) {
  const api = useCase();
  const { draft, update, dates, lab, go, ctx, notes, dismissNote, sendSeparately, readOnly } = api;
  const wide = useRoom() === 'wide';
  const eligible = draft.items.filter(i => fastTrackEligible(i, ctx));
  const split = splitSuggestion(draft, ctx, dates);
  const deliveryNotes = notes.filter(n => n.step === 'delivery');
  return (
    <div className="space-y-5">
      <StepHeading ref={ref} kicker="Delivery" title="When will it be back?" icon={CalendarDays} />
      {wide ? <DateJourney /> : (
        <>
          <Settled src={draft.labSrc} action={!readOnly && <SecondaryButton onClick={() => go('lab')}>Change</SecondaryButton>} sub={`${lab.city} · cut-off ${fmtCutoff(lab.cutoffMin)} · ${dates.route === 'post' ? `posted, received ${dates.received ? fmtDay(dates.received) : ''}` : dates.route === 'follow' ? 'received when the scan arrives' : `received ${dates.received ? fmtDay(dates.received) : ''}`}`}>
            {lab.name}
          </Settled>
          <Settled src="Calculated">{backByText(api)}</Settled>
        </>
      )}

      {eligible.length > 0 && lab.fastTrack && !readOnly && (wide ? (
        <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E0E0E6] bg-white cursor-pointer hover:bg-[#F8FAFF] focus-within:ring-2 focus-within:ring-[#3F6FE8]">
          <input type="checkbox" checked={draft.fastTrack} onChange={e => update(d => ({ ...d, fastTrack: e.target.checked }))} className="w-4 h-4 accent-[#3F6FE8]" />
          <span className="w-8 h-8 rounded-lg bg-[#FFF8E1] border border-[#F5D98B] text-[#B45309] flex items-center justify-center flex-shrink-0" aria-hidden><Zap className="w-4 h-4" strokeWidth={1.75} /></span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[#030213]">Fast-Track</span>
            <span className="sr-only"> · </span>
            <span className="block text-xs text-[#4A4A5A]">{lab.fastTrack.daysFaster} working days faster</span>
          </span>
        </label>
      ) : (
        <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E0E0E6] bg-white cursor-pointer">
          <input type="checkbox" checked={draft.fastTrack} onChange={e => update(d => ({ ...d, fastTrack: e.target.checked }))} className="w-4 h-4 accent-[#3F6FE8]" />
          <Zap className="w-4 h-4 text-[#B45309]" aria-hidden />
          <span className="text-sm text-[#1F1F2E]">Fast-Track · {lab.fastTrack.daysFaster} working days faster</span>
        </label>
      ))}

      {/* No fit appointment: dates live on each service. */}
      {split && !draft.keepTogether && !draft.split && !readOnly && (
        <Notice tone="note" actions={<><SecondaryButton onClick={() => sendSeparately(true)}>Send Separately</SecondaryButton><SecondaryButton onClick={() => update(d => ({ ...d, keepTogether: true }))}>Keep Together</SecondaryButton></>}>
          The {PRODUCTS[split.item.product].noun} alone would be back {fmtDay(split.backBy)}.
        </Notice>
      )}
      {draft.split && (
        <Notice tone="success" actions={!readOnly && <SecondaryButton onClick={() => sendSeparately(false)}>Keep Together</SecondaryButton>}>
          Sends as 2 cases: the {shortPhrase(draft.items.find(i => i.id === split?.item.id) ?? draft.items[0], api.user.notation)} goes on its own and is back {split ? fmtDay(split.backBy) : 'sooner'}.
        </Notice>
      )}
      {deliveryNotes.map(n => <NoteView key={n.id} note={n} onDismiss={() => dismissNote(n.id)} />)}
      <p className="text-xs text-[#5A5A6A] flex items-center gap-1.5"><Truck className="w-3.5 h-3.5" aria-hidden />Turnaround includes delivery back to {CLINIC.name}. Working days are Mon–Fri, excluding bank holidays.</p>
    </div>
  );
});

/** Today → the lab receives it → back by, with the back-by day as a calendar page. Only dates the rules work out. */
function DateJourney() {
  const { dates, lab, draft, ctx, go, readOnly } = useCase();
  const cut = fmtCutoff(lab.cutoffMin);
  const follow = dates.route === 'follow';
  const { received, backBy, ta } = dates;
  const receivedSub = dates.route === 'post'
    ? `Posted · ${plural(CLINIC.courierDays, 'courier working day')}`
    : received && sameDay(received, ctx.now) ? `Before the ${cut} cut-off` : 'Next working day';
  const stops: { label: string; value: string; sub?: string }[] = [
    { label: 'Today', value: fmtDay(ctx.now), sub: follow ? 'The prescription goes now' : undefined },
    follow
      ? { label: 'Scan arrives', value: 'When it’s taken', sub: `Lab cut-off ${cut}` }
      : { label: 'Lab receives', value: received ? fmtDay(received) : '—', sub: receivedSub },
    backBy && ta != null
      ? follow
        ? { label: 'Back', value: `${plural(ta, 'working day')} after`, sub: `${fmtDay(backBy)} if it arrives before ${cut} today` }
        : { label: 'Back by', value: fmtDay(backBy), sub: 'Delivered to the practice' }
      : { label: 'Back by', value: 'Not yet', sub: 'Once every item can be made' },
  ];
  return (
    <div className="rounded-2xl border border-[#E0E0E6] bg-white">
      <div className="flex items-center gap-3 px-5 py-3 border-b border-[#F0EFF6]">
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${lab.avatar}`} aria-hidden>{lab.initials}</span>
        <p className="flex-1 min-w-0 truncate text-sm font-semibold text-[#030213]">{lab.name}<span className="font-normal text-[#4A4A5A]"> · {lab.city} · cut-off {cut}</span></p>
        <SourceTag src={draft.labSrc} />
        {!readOnly && <LinkButton onClick={() => go('lab')}>Change Lab</LinkButton>}
      </div>
      <div className="flex items-center gap-6 px-5 py-5">
        {/* Scan to follow: the back-by day only holds if the scan beats the cut-off, so no calendar page. */}
        {backBy && ta != null && !follow && <CalendarPage date={backBy} caption={`${plural(ta, 'working day')}${draft.fastTrack ? ' · Fast-Track' : ''}`} />}
        <ol aria-label="Dates" className="flex-1 min-w-0 grid grid-cols-3">
          {stops.map((s, i) => (
            <li key={s.label} className="min-w-0 pr-3">
              <span className="flex items-center" aria-hidden>
                <span className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${i === stops.length - 1 ? 'border-[#2F62D6] bg-[#2F62D6]' : 'border-[#3F6FE8] bg-white'}`} />
                {i < stops.length - 1 && <span className="flex-1 h-0.5 ml-1 -mr-3 rounded-full bg-[#DCE6FD]" />}
              </span>
              <p className="mt-2.5 text-[10px] font-bold uppercase tracking-widest text-[#5A5A6A]">{s.label}</p>
              <p className="mt-0.5 text-sm font-semibold text-[#030213]">{s.value}</p>
              {s.sub && <p className="mt-0.5 text-[11px] text-[#4A4A5A]">{s.sub}</p>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** A small tear-off calendar page: month band, day, weekday, and a caption under it. */
function CalendarPage({ date, caption }: { date: Date; caption: string }) {
  const [weekday, day, month] = fmtDay(date).split(' ');
  return (
    <div aria-hidden className="w-[88px] flex-shrink-0 text-center">
      <div className="rounded-xl border border-[#DCE6FD] bg-white overflow-hidden shadow-[0_6px_14px_-8px_rgba(47,98,214,0.45)]">
        <p className={`${GRADIENT_BTN} py-1 text-[10px] font-bold uppercase tracking-widest`}>{month}</p>
        <p className="pt-1.5 text-2xl font-semibold leading-none text-[#030213]">{day}</p>
        <p className="pb-1.5 pt-1 text-[11px] text-[#4A4A5A]">{weekday}</p>
      </div>
      <p className="mt-1.5 text-[11px] font-semibold text-[#3A3A4A] leading-tight">{caption}</p>
    </div>
  );
}

// ─── Small pieces ────────────────────────────────────────────────────────────

/** Sets a forwarded ref, object or callback. */
function assignRef<T>(ref: ForwardedRef<T>, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) ref.current = value;
}

const ROVE_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
/** Arrow keys (and Home/End) walk a radiogroup's radios; Enter or Space picks. */
function roveRadios(e: KeyboardEvent<HTMLElement>) {
  const step = ROVE_STEP[e.key];
  if (step === undefined && e.key !== 'Home' && e.key !== 'End') return;
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled):not([aria-disabled="true"])'));
  const i = radios.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  e.preventDefault();
  const n = radios.length;
  radios[e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + step + n) % n].focus();
}

/** Segmented (radios), each option with its icon. */
function IconSegmented<T extends string>({ label, value, options, onChange, disabled }: {
  label: string; value: T; options: { id: T; label: string; icon: LucideIcon }[]; onChange: (v: T) => void; disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={roveRadios} className="inline-flex gap-1 p-1 rounded-xl bg-[#F0EFF6] border border-[#E0E0E6]">
      {options.map(({ id, label: text, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          tabIndex={value === id ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(id)}
          className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-sm font-semibold transition-colors motion-reduce:transition-none ${FOCUS} ${value === id ? 'bg-white text-[#1E40AF] shadow-sm ring-1 ring-[#DCE6FD]' : 'text-[#4A4A5A] hover:text-[#030213] hover:bg-white/70'}`}
        >
          <Icon className={`w-3.5 h-3.5 ${value === id ? 'text-[#2F62D6]' : ''}`} strokeWidth={1.75} aria-hidden />
          {text}
        </button>
      ))}
    </div>
  );
}

function Avatar({ text, size = 'md' }: { text: string; size?: 'sm' | 'md' }) {
  return (
    <span aria-hidden className={`${size === 'md' ? 'w-12 h-12 text-base' : 'w-8 h-8 text-xs'} rounded-full bg-gradient-to-br from-[#EEF4FF] to-[#F3EEFF] border border-[#DCE6FD] text-[#2F62D6] font-semibold flex items-center justify-center flex-shrink-0`}>
      {text}
    </span>
  );
}

/** "· [icon] Cut-off 3pm" on the lab strip. */
function Fact({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <>
      <span aria-hidden className="flex-shrink-0 text-[#B8B8C6]">·</span>
      <span className="inline-flex items-center gap-1 flex-shrink-0">
        {Icon && <Icon className="w-3.5 h-3.5 text-[#5A5A6A]" strokeWidth={1.75} aria-hidden />}
        {children}
      </span>
    </>
  );
}

/** Tiny occlusal arch pictograms: upper (∩), lower (∪), bite (both meeting). Dashes read as teeth. */
function ArchGlyph({ part, className = '' }: { part: 'upper' | 'lower' | 'bite'; className?: string }) {
  const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeDasharray: '3.2 1.6' };
  return (
    <svg viewBox="0 0 32 24" className={className} aria-hidden>
      {part === 'upper' && <path d="M6 21C6 10 10 4 16 4s10 6 10 17" strokeWidth={3.5} {...stroke} />}
      {part === 'lower' && <path d="M6 3c0 11 4 17 10 17s10-6 10-17" strokeWidth={3.5} {...stroke} />}
      {part === 'bite' && (
        <>
          <path d="M7 10.5C7 5.5 11 3 16 3s9 2.5 9 7.5" strokeWidth={3} {...stroke} />
          <path d="M7 13.5c0 5 4 7.5 9 7.5s9-2.5 9-7.5" strokeWidth={3} {...stroke} />
        </>
      )}
    </svg>
  );
}

const BOX_ICON: Record<string, LucideIcon> = { 'Shade tab': Palette, 'Old denture': Smile, 'Implant components': Anchor, 'Recorded bite blocks': Layers };
const BOX_ARCH: Record<string, 'upper' | 'lower' | 'bite'> = { 'Upper impression': 'upper', 'Lower impression': 'lower', 'Bite registration': 'bite' };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** itemPhrase, but past four teeth a count ("crown (30 teeth)"), never a paragraph of tooth numbers. */
const shortPhrase = (i: ServiceItem, n: User['notation']) =>
  i.teeth.length > 4 && !PRODUCTS[i.product].archItem ? `${PRODUCTS[i.product].noun} (${i.teeth.length} teeth)` : itemPhrase(i, n);
/** "Dr Sarah Khan" → "SK" */
const userInitials = (u: User) => u.name.replace(/^Dr\.?\s+/, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
