import { Fragment, useMemo, useState, useEffect, useRef } from 'react';
import {
  User, FlaskConical, Stethoscope, Calendar, FileText, Search,
  Plus, X, Check, ChevronDown, ChevronRight,
  Pencil, Zap, Star, Upload, UploadCloud, Box, Image as ImageIcon,
  AlertCircle, Mail, Paperclip, ArrowLeft, PanelLeftClose, PanelLeftOpen, Copy, ExternalLink, Building2,
  CloudOff, Loader2, CalendarDays, GitMerge, Info, ArrowRight,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useCaseScoring } from '../context/CaseScoringContext';
import CareStackDraftPanel from '../components/carestack/CareStackDraftPanel';
import { MappingIcon } from '../components/carestack/shared';
import { useCareStackEnabled, useCaseCareStack } from '../data/carestack';
import { extractCaseEntities } from '../data/instructionExtraction';
import ModalPortal from '../components/ModalPortal';
import { OFFLINE_LABS, OfflineLabNotice } from '../components/OfflineLabNotice';
import ConnectEmailNotice from '../components/ConnectEmailNotice';
import { useCaseScoringEmails, categoryForTier, findTemplate, CATEGORY_META, MOCK_LAB_EMAIL } from '../data/caseScoringEmails';
import {
  fillTemplateVars, findWhatsAppTemplate, useWhatsAppComms, whatsappBlockReason, whatsappNumberFor,
} from '../data/whatsappComms';
import { recordEmail, sendWhatsAppMessage } from '../data/caseCommunications';
import AddPracticeModal from '../components/AddPracticeModal';
import AddStaffModal from '../components/AddStaffModal';
import { mockSuppliers } from '../data/suppliersData';
import { mockStaffMembers, mockClinics } from '../data/clinicsData';
import RescanDecisionModal from '../components/RescanDecisionModal';
import { addCreatedCase, getCreatedCases, nextCaseId, useCreatedCases } from '../data/createdCases';
import {
  DEMO_TODAY, RescanMatch, RescanSubject, detectRescanMatches, formatCaseDate, markAsRescan,
} from '../data/rescanDetection';

// ─── Counterparty (Lab ↔ Clinic) ─────────────────────────────────────────────
// The Quick Create flow is shared by both portals. In the CLINIC portal the
// case is sent TO a lab, so step 2 asks for the Lab. In the LAB portal the lab
// is entering a case it received FROM a clinic, so the same step asks for the
// Clinic instead. Everything else (patient, services, order form) is identical.
// The searchable picker takes a minimal option shape both directories satisfy.
export interface CounterpartyOption {
  id: string;
  name: string;
  country?: string;
  categories?: string[];
  initials?: string;
  avatarColor?: string;
  /** Labs that are not on Smile Genius. 'low_potential' labs may be onboarded
      one day; 'non_participating' labs never will be. Either way the case is
      handled offline — the lab never sees it on the platform, so the clinic
      owns status updates and the order form goes out by email/print. */
  platformStatus?: 'low_potential' | 'non_participating';
}
// Soft avatar palette for clinic options (mockClinics has no avatarColor).
const CLINIC_AVATAR_COLORS = [
  'bg-[#EEF4FF] text-[#1565C0]',
  'bg-[#F3EEFF] text-[#5B21B6]',
  'bg-[#F0FDF4] text-[#1A5C2A]',
  'bg-[#FFF7ED] text-[#C2410C]',
  'bg-[#FFF1F2] text-[#BE123C]',
  'bg-[#ECFEFF] text-[#0F766E]',
];
// A newly-created clinic (lab portal) carries a few extra contact fields the
// details drawer captures. Extends the picker option shape.
type NewClinic = CounterpartyOption & { city?: string; phone?: string; email?: string };
function initialsFor(name: string): string {
  const letters = name.replace(/[^A-Za-z ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('');
  return (letters || name.slice(0, 2)).toUpperCase();
}
import { mockCases, CURRENT_USER } from './CasesPage';
import { AiReviewNotice } from '../components/AiReviewNotice';
import type { Case, EmailPrescription } from './CasesPage';
import { LAB_POSTAL_ADDRESSES } from './CaseDetailPage';
import { ScoreBadge, StageScoreStrip } from '../components/ScoreBadge';
import { partScore } from '../data/caseScoring';
import { AiSparkle } from '../components/AiSparkle';
import {
  SERVICE_CATEGORIES,
  ORDER_TYPES,
  MATERIAL_TYPES,
  TOOTH_SHADES,
  CASE_SOURCES,
  CASE_SOURCE_UPLOAD_SLOTS,
  SCANNER_BRANDS,
  IMPRESSION_COURIERS,
  IMPLANT_BRAND_CATALOG,
  IMPLANT_ABUTMENT_MATERIALS,
  RETAINER_TYPES,
  OCCLUSION_CLASSES,
  OCCLUSION_SIDES,
  YES_NO,
  ALIGNER_DURATIONS,
  ALIGNER_INCISAL_EDGE,
  ALIGNER_CROWDING,
  ALIGNER_SPACING,
  ALIGNER_OVERJET,
  ALIGNER_OVERBITE,
  ALIGNER_OPENBITE,
  ALIGNER_CROSSBITE,
  ALIGNER_MIDLINE,
  ALIGNER_BIOTYPE,
  MILLERS_CLASS,
  DENTURE_STAGES,
  ServiceSelection,
  ServicePickerModal,
  Mini,
  ShadeSelector,
  InteractiveToothChart,
  ToothGlyph,
  getCategoryForItem,
  getApplianceConfig,
  findServiceItem,
} from './CreateCasePage';
import {
  isDentureItem, isUpperTooth, isPastISO, caseDateToISO, archLabel, archOf, archTeeth, toggleArch, groupTeeth, findFollowUpMatch, addStageAppend, TODAY_ISO as TODAY_ISO_FOR_DATES,
  type FollowUpMatch,
} from '../data/dentureStages';
import { ArchPicker, StageDatePicker, StageDateList, stagesComplete } from '../components/DentureStages';
import CreateCustomServiceModal from '../components/CreateCustomServiceModal';
import { useCustomServices } from '../data/customServices';
import DentistReplyPane, { type ThreadEmail } from '../components/DentistReplyPane';
import RequestPane from '../labLink/RequestPane';
import { samePractice, surname } from '../labLink/matching';
import { ALL_SERVICE_IDS, serviceName } from '../labLink/services';
import type { LinkRequest } from '../labLink/store';
import { REPLY_FIELD_LABEL, formatReplyValue, type ReplyAttachment, type ReplyFieldValues } from '../data/emailReplyDemo';

/** Edit Case opened from a dentist's email reply (DS-2458). The form opens on
    the case with the reply's values already in; nothing changes until Save. */
export interface EditFromReply {
  dentist: string;
  replyTime: string;
  replyBody: string;
  attachments: ReplyAttachment[];
  linkedIds: string[];
  onPreviewAttachment?: (a: ReplyAttachment) => void;
  onLinkAttachment?: (a: ReplyAttachment) => void;
  onUnlinkAttachment?: (a: ReplyAttachment) => void;
  /** The rest of the email thread, around the reply. */
  earlier?: ThreadEmail[];
  later?: ThreadEmail[];
  /** The case as it is now. */
  current: ReplyFieldValues;
  /** What the reply asks for. */
  proposed: ReplyFieldValues;
  onSave: (values: ReplyFieldValues) => void;
}

// A field the dentist's reply changed — sits where the AI marks sit.
function FromReplyTag() {
  return (
    <span title="Changed by the dentist’s reply — review before saving" className="inline-flex items-center gap-0.5 px-1 py-px rounded-full text-[8px] font-bold uppercase tracking-wider bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] flex-shrink-0">
      <Mail className="w-2.5 h-2.5" /> From reply
    </span>
  );
}

// ── Per-category visibility + completeness rules ────────────────────────────
// Some categories don't ask for material/shade (Orthodontics, Appliances) —
// those fields would be confusing for a retainer or whitening tray. Others
// add their own required fields on top of the base trio.
function showsMaterialShade(itemId: string): boolean {
  const cat = getCategoryForItem(itemId);
  return cat !== 'orthodontics' && cat !== 'appliances';
}

// Category-aware "complete" check — drives the chip green tick + the
// "Add details" hint banner above the chips row.
function isSelectionComplete(sel: ServiceSelection): boolean {
  const teeth = sel.teeth ?? [];
  if (teeth.length === 0) return false;
  const cat = getCategoryForItem(sel.itemId);

  // Generic base for the categories that use Material + Shade. In per-tooth
  // mode (sameForAllTeeth === false) the user may leave the service-level
  // material/shade blank and only fill them per tooth — so every selected
  // tooth needs an effective material+shade (per-tooth entry OR the
  // service-level fallback). Otherwise the single service-level pair is
  // enough.
  const baseOk = sel.sameForAllTeeth === false
    ? teeth.every(code => {
        const mat   = sel.perTooth?.[code]?.material || sel.material;
        const shade = sel.perTooth?.[code]?.shade    || sel.shade;
        return !!mat && !!shade;
      })
    : (!!sel.material && !!sel.shade);

  if (cat === 'bridge') {
    return baseOk && !!sel.brand && !!sel.abutmentMaterial;
  }
  if (cat === 'orthodontics') {
    // Clear Aligners don't use Retainer Type — selecting teeth is enough to
    // count as configured (every aligner detail is optional). Retainers still
    // require a Retainer Type.
    if (sel.itemId === 'or-clear-aligners') return true;  // teeth already checked
    return !!sel.retainerType;
  }
  if (cat === 'denture') {
    // Every selected stage needs its own delivery date — a denture has no
    // service-level date to fall back to. A stage done elsewhere needs none.
    return baseOk && stagesComplete(sel.stages ?? [], sel.stageDates, sel.doneElsewhere);
  }
  if (cat === 'appliances') {
    return !!sel.applianceOption;
  }
  if (cat === 'others') {
    return baseOk && !!sel.customServiceName?.trim();
  }
  // single-unit (and any future default)
  return baseOk;
}

// Resolve the user-facing name for a service selection. For "Others", the
// user-typed customServiceName overrides the catalogue label ("Other"); when
// it's blank we fall back to "Other (untitled)" so the gap is obvious. Every
// surface that renders a service name should go through this helper so the
// picker chip, the page card, the legend, the aggregated chart, and the
// order-form preview all agree.
function getServiceDisplayName(sel: ServiceSelection): string {
  const item = findServiceItem(sel.itemId);
  const cat = getCategoryForItem(sel.itemId);
  const fallback = item?.label ?? sel.itemId;
  if (cat === 'others') {
    const trimmed = sel.customServiceName?.trim();
    return trimmed || `${fallback} (untitled)`;
  }
  return fallback;
}

// True when the user has filled any field on the selection — used to switch
// the service card from the "Add details" placeholder to a partial detail
// strip, even when the selection isn't fully configured yet.
function hasAnyData(sel: ServiceSelection): boolean {
  if ((sel.teeth?.length ?? 0) > 0) return true;
  if (sel.material || sel.shade) return true;
  if (sel.brand || sel.abutmentMaterial) return true;
  if (sel.retainerType || sel.applianceOption) return true;
  if (sel.alignerDuration || sel.phasing || sel.ipr || sel.attachment || sel.incisalEdge ||
      sel.crowding || sel.spacing || sel.overjet || sel.overbite || sel.openbite ||
      sel.crossbite || sel.midline || sel.biotype || sel.millersClass || sel.alignerItems?.trim()) return true;
  if (sel.anglesClass || sel.skeletalClass || sel.dentalClass) return true;
  if ((sel.stages?.length ?? 0) > 0) return true;
  if (sel.customServiceName?.trim()) return true;
  if (sel.perTooth && Object.values(sel.perTooth).some(pt => pt?.material || pt?.shade)) return true;
  return false;
}

// Short summary string for the chip subtitle when complete — keeps the chip
// compact while surfacing the most useful detail per category.
function selectionSummary(sel: ServiceSelection): string {
  const teethCount = sel.teeth?.length ?? 0;
  const cat = getCategoryForItem(sel.itemId);
  const parts: string[] = [];
  if (cat === 'orthodontics') {
    if (sel.itemId === 'or-clear-aligners') {
      if (sel.alignerDuration) parts.push(sel.alignerDuration);
      if (sel.phasing === 'Yes') parts.push('Phased');
    } else if (sel.retainerType) parts.push(sel.retainerType);
  } else if (cat === 'appliances') {
    if (sel.applianceOption) parts.push(sel.applianceOption);
  } else if (cat === 'denture') {
    if (sel.shade)    parts.push(sel.shade);
    if (sel.material) parts.push(sel.material);
    if ((sel.stages?.length ?? 0) > 0) parts.push(`${sel.stages!.length} stage${sel.stages!.length === 1 ? '' : 's'}`);
  } else {
    if (sel.shade)    parts.push(sel.shade);
    if (sel.material) parts.push(sel.material);
    if (cat === 'bridge' && sel.brand) parts.push(sel.brand);
    if (cat === 'others' && sel.customServiceName) parts.unshift(sel.customServiceName);
  }
  parts.push(`${teethCount} ${teethCount === 1 ? 'tooth' : 'teeth'}`);
  return parts.join(' · ');
}

// ─── Quick Create Case ───────────────────────────────────────────────────────
// Stripped-down, single-screen create flow that surfaces the bare essentials
// first — patient name, lab, services — and tucks every other field behind
// "Add additional details" drawers. The dentist, order type, requested
// delivery, and case source are auto-picked at the top with sensible
// defaults; the user can adjust them inline or leave them alone.
//
// Per-service drilldown (material / shade / teeth / notes) opens in a right
// drawer too, so this page stays a single legible card.

type PatientExtras = {
  patientId: string;
  email: string;
  phoneCountry: string;
  phoneNumber: string;
  dob: string;
  gender: '' | 'male' | 'female' | 'other' | 'prefer-not';
};
const EMPTY_EXTRAS: PatientExtras = {
  patientId: '', email: '', phoneCountry: '+44', phoneNumber: '',
  dob: '', gender: '',
};
const COUNTRY_CODES = ['+44', '+1', '+91', '+92', '+61', '+353', '+49', '+33', '+34', '+39'];
const GENDER_OPTIONS: { value: PatientExtras['gender']; label: string }[] = [
  { value: '',           label: 'Prefer not to say' },
  { value: 'male',       label: 'Male' },
  { value: 'female',     label: 'Female' },
  { value: 'other',      label: 'Other' },
  { value: 'prefer-not', label: 'Prefer not to say' },
];

// ── Scan-file → slot auto-matcher ───────────────────────────────────────────
// Powers the Case Source "Bulk upload" flow. Given a filename, returns the
// best Upper Arch / Lower Arch / Bite Scan / Bite Scan 2 slot guess plus a
// confidence band. Anything `high` drops straight into the matching slot;
// `low` / `none` goes to the Needs-review queue so the user picks manually.
function matchScanFile(filename: string): { slot: string | null; confidence: 'high' | 'low' | 'none' } {
  const lower = filename.toLowerCase().replace(/\.[a-z0-9]+$/, ''); // strip extension
  // Bite-registration files — usually labelled bite / occlusion / registration.
  if (/(?:^|[_\-\s.])(bite|occlus|registr|jaw[_\-\s.]?rel|interocc)/.test(lower)) {
    if (/(bite[_\-\s.]?2|bite2|second|^b2[_\-.]|_b2[_\-.])/.test(lower)) {
      return { slot: 'Bite Scan 2', confidence: 'high' };
    }
    return { slot: 'Bite Scan', confidence: 'high' };
  }
  if (/(?:^|[_\-\s.])(upper|maxill|maxilla|ux\b|max[_\-\s.]?arch|upper[_\-\s.]?arch)/.test(lower)) {
    return { slot: 'Upper Arch', confidence: 'high' };
  }
  if (/(?:^|[_\-\s.])(lower|mandib|mandible|mand[_\-\s.]?arch|low[_\-\s.]?arch|lower[_\-\s.]?arch)/.test(lower)) {
    return { slot: 'Lower Arch', confidence: 'high' };
  }
  // Low-confidence — single-letter or numeric patterns the lab sometimes
  // ships. We surface these to the user for confirmation.
  if (/(?:^|[_\-\s.])(up|u)(?=[_\-\s.0-9])/.test(lower)) return { slot: 'Upper Arch', confidence: 'low' };
  if (/(?:^|[_\-\s.])(lo|low|l)(?=[_\-\s.0-9])/.test(lower)) return { slot: 'Lower Arch', confidence: 'low' };
  if (/(?:^|[_\-\s.])(b|bs)(?=[_\-\s.0-9])/.test(lower)) return { slot: 'Bite Scan', confidence: 'low' };
  return { slot: null, confidence: 'none' };
}

// ── Lab Link ────────────────────────────────────────────────────────────────
// What a dentist sent through the lab's form, as this form's starting values. A practice or
// dentist the lab doesn't have yet is added. Teeth, shade, material and dates named in the note
// are read from it and marked AI, the same as Read instructions does.
function seedFromRequest(r: LinkRequest) {
  const clinicMatch = mockClinics.find(c => c.status === 'active' && samePractice(c.name, r.practice));
  const clinic: NewClinic | null = clinicMatch ? null
    : { id: 'request-clinic', name: r.practice, initials: initialsFor(r.practice), avatarColor: CLINIC_AVATAR_COLORS[0] };
  const labId = clinicMatch?.id ?? 'request-clinic';
  const dentistMatch = mockStaffMembers.find(d => d.staffType === 'Dentist' && d.practiceId === labId && surname(d.name) === surname(r.dentist));
  const dentist = dentistMatch ? null : {
    id: 'request-dentist', practiceId: labId, practiceName: clinicMatch?.name ?? r.practice,
    name: r.dentist, staffType: 'Dentist', status: 'active', email: r.email,
  } as typeof mockStaffMembers[number];

  // Scans go to their slot by file name; photos and PDFs beside the instructions; the rest to Case Source.
  const slots: Record<string, string | null> = {};
  const extras: string[] = [];
  const documents: string[] = [];
  for (const f of r.files) {
    const { slot, confidence } = matchScanFile(f.name);
    if (f.kind === 'image' || f.kind === 'pdf') documents.push(f.name);
    else if (f.kind === 'scan' && slot && confidence === 'high' && !slots[slot]) slots[slot] = f.name;
    else extras.push(f.name);
  }

  const ex = extractCaseEntities(r.note);
  const picked = ALL_SERVICE_IDS.find(id => serviceName(id) === r.service);
  const itemId = picked ?? ex.service?.itemId;
  const ai: Record<string, number> = {};
  const selections: ServiceSelection[] = [];
  if (itemId) {
    const denture = isDentureItem(itemId);
    const teeth = denture ? undefined : ex.teeth;
    const mark = teeth?.confidence ?? (picked ? undefined : ex.service?.confidence);
    if (mark != null) ai[`service:${itemId}`] = mark;
    if (ex.material) ai[`service:${itemId}:material`] = ex.material.confidence;
    if (ex.shade) ai[`service:${itemId}:shade`] = ex.shade.confidence;
    if (ex.deliveryISO && !denture) ai.delivery = ex.deliveryISO.confidence;
    selections.push({
      itemId, expanded: false, sameForAllTeeth: true,
      ...(denture ? {} : { requestedDelivery: ex.deliveryISO?.value ?? defaultDeliveryISO() }),
      ...(teeth ? { teeth: teeth.codes } : {}),
      ...(ex.material ? { material: ex.material.value } : {}),
      ...(ex.shade ? { shade: ex.shade.value } : {}),
    } as ServiceSelection);
  }
  if (ex.orderType) ai.orderType = ex.orderType.confidence;
  return { labId, clinic, dentistId: dentistMatch?.id ?? 'request-dentist', dentist, slots, extras, documents, selections, ai, orderType: ex.orderType?.value };
}

// Default delivery date — 14 days out so the form lands with a reasonable
// turnaround pre-filled. ISO format for the native date input.
function defaultDeliveryISO(): string {
  // No Date.now() in workflows, but a regular component renders fine.
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

// ── Draft persistence ───────────────────────────────────────────────────────
// "Save as draft" writes the entire form state to localStorage. When the user
// returns to /clinic/cases/quick-new the page restores that draft so they
// can continue editing. Successful submission clears the draft.
const DRAFT_KEY = 'quickCase.draft';
type SavedDraft = {
  patientName: string;
  patientExtras: PatientExtras;
  labId: string;
  dentistId: string;
  orderType: string;
  deliveryDate: string;
  caseSource: string;
  caseSourceFiles: Record<string, string | null>;
  caseSourceExtraFiles: string[];
  // Scanner brand when caseSource === 'Via Scanner'. One of SCANNER_BRANDS
  // OR a free-text label the user typed under "Other". Empty when not set
  // or when the source isn't Via Scanner.
  caseSourceScanner: string;
  // Courier when caseSource === 'Impressions (By Post)'. One of
  // IMPRESSION_COURIERS or free-text under "Other". Empty otherwise.
  caseSourceCourier: string;
  selections: ServiceSelection[];
  caseInstructions: string;
  caseInstructionsFiles: string[];
  savedAt: string;
};
function loadDraft(): SavedDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) as SavedDraft : null;
  } catch {
    return null;
  }
}
function persistDraft(draft: SavedDraft) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch {}
}
function clearDraft() {
  if (typeof window === 'undefined') return;
  try { localStorage.removeItem(DRAFT_KEY); } catch {}
}

// ── Mock existing patients ───────────────────────────────────────────────────
// Stand-in for the practice's patient database. Each one carries the full
// set of fields the drawer captures so picking an existing patient pre-fills
// every detail (ID, email, phone, DOB, gender). Sorted alphabetically by
// first name so the unfocused dropdown is browsable.
type ExistingPatient = {
  id: string;
  name: string;
  patientId: string;
  email: string;
  phoneCountry: string;
  phoneNumber: string;
  dob: string;
  gender: PatientExtras['gender'];
};
const MOCK_PATIENTS: ExistingPatient[] = [
  { id: 'p01', name: 'Amelia Thompson', patientId: 'PAT-2024-0118', email: 'amelia.t@gmail.com',     phoneCountry: '+44', phoneNumber: '7700 900118', dob: '1985-03-12', gender: 'female' },
  { id: 'p02', name: 'Benjamin Carter',  patientId: 'PAT-2024-0099', email: 'benc@outlook.com',       phoneCountry: '+44', phoneNumber: '7700 900099', dob: '1992-07-04', gender: 'male' },
  { id: 'p03', name: 'Charlotte Lee',    patientId: 'PAT-2025-0023', email: 'charlotte.lee@me.com',    phoneCountry: '+44', phoneNumber: '7700 900023', dob: '1978-11-22', gender: 'female' },
  { id: 'p04', name: 'Daniel Park',      patientId: 'PAT-2023-0567', email: 'd.park@gmail.com',        phoneCountry: '+44', phoneNumber: '7700 900567', dob: '1989-01-30', gender: 'male' },
  { id: 'p05', name: 'Emily Watson',     patientId: 'PAT-2025-0084', email: 'emily.watson@yahoo.com', phoneCountry: '+44', phoneNumber: '7700 900084', dob: '1995-05-15', gender: 'female' },
  { id: 'p06', name: 'Harper Smith',     patientId: 'PAT-2024-0241', email: 'harper@gmail.com',        phoneCountry: '+44', phoneNumber: '7700 900241', dob: '1982-09-08', gender: 'female' },
  { id: 'p07', name: 'Isabella Brown',   patientId: 'PAT-2024-0312', email: 'isabella.b@icloud.com',   phoneCountry: '+44', phoneNumber: '7700 900312', dob: '1990-04-19', gender: 'female' },
  { id: 'p08', name: 'James Wilson',     patientId: 'PAT-2023-0411', email: 'jwilson@hotmail.com',     phoneCountry: '+44', phoneNumber: '7700 900411', dob: '1975-12-02', gender: 'male' },
  { id: 'p09', name: 'Lucas Davies',     patientId: 'PAT-2025-0117', email: 'lucas.d@gmail.com',       phoneCountry: '+44', phoneNumber: '7700 900117', dob: '1998-08-25', gender: 'male' },
  { id: 'p10', name: 'Michael Anderson', patientId: 'PAT-2024-0455', email: 'michael.a@outlook.com',   phoneCountry: '+44', phoneNumber: '7700 900455', dob: '1986-06-11', gender: 'male' },
  { id: 'p11', name: 'Olivia Martin',    patientId: 'PAT-2025-0006', email: 'olivia.m@gmail.com',      phoneCountry: '+44', phoneNumber: '7700 900006', dob: '2001-02-28', gender: 'female' },
  { id: 'p12', name: 'Sarah Patel',      patientId: 'PAT-2026-0118', email: 'sarah.patel@gmail.com',  phoneCountry: '+44', phoneNumber: '7700 900222', dob: '1988-10-17', gender: 'female' },
  { id: 'p13', name: 'Sebastian Rivera', patientId: 'PAT-2024-0789', email: 'seb.rivera@gmail.com',   phoneCountry: '+44', phoneNumber: '7700 900789', dob: '1993-03-21', gender: 'male' },
  { id: 'p14', name: 'Sophia Khan',      patientId: 'PAT-2025-0142', email: 'sophia.k@yahoo.com',     phoneCountry: '+44', phoneNumber: '7700 900142', dob: '1991-12-14', gender: 'female' },
  { id: 'p15', name: 'William Garcia',   patientId: 'PAT-2024-0028', email: 'w.garcia@outlook.com',   phoneCountry: '+44', phoneNumber: '7700 900028', dob: '1980-07-09', gender: 'male' },
];

// Map a Cases-page service name to the in-form service catalogue ID.
// Used when a draft case (email or manual source) is opened — the
// QuickCreate form's service catalogue keys off these IDs, not the display
// names, so we translate before seeding selections.
const SERVICE_NAME_TO_CATALOG_ID: Record<string, string> = {
  'Crown':           'su-crown',
  'Veneers':         'su-veneer',
  'Bridge':          'br-abutment',
  'Clear Aligners':  'or-clear-aligners',
  'Retainer':        'or-retainers',
  'Night Guard':     'ap-night-guard',
  'Partial Denture': 'de-partial-denture',
  'Full Denture':    'de-full-denture',
};

// Reverse lookup for the live case score: the scoring config keys off the
// Cases-page service names ('Veneers', 'Bridge'), NOT the catalogue labels
// ('Veneer', 'Abutment'), so form selections must be translated back before
// they can be scored.
const CATALOG_ID_TO_SERVICE_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(SERVICE_NAME_TO_CATALOG_ID).map(([name, id]) => [id, name])
);

// Score fields that belong to the CASE (shared inputs), not to one service —
// used to dedupe the pinned missing-requirements list when several services
// all miss the same case-level input (e.g. every service wants a Bite Scan).
const CASE_LEVEL_SCORE_FIELDS = new Set([
  'scans', 'scan_upper', 'scan_lower', 'scan_bite', 'scan_bite2',
  'instructions', 'attachments', 'delivery', 'orderType',
]);

// The practice a clinic-portal user is creating from. The clinic form has no
// practice picker (the user IS the practice), so the created case records this
// stand-in — the same practice the mock prescription extraction uses.
const CLINIC_PORTAL_PRACTICE = 'Smile Genius Manchester';
// The lab a lab-portal user is entering cases for, mirrored from the lab
// portal's own identity elsewhere in the app.
const LAB_PORTAL_LAB = 'Smile Genius Lab';

// ISO date from the form's date input → the "DD-MMM-YYYY" case records use.
function isoToCaseDate(iso: string): string {
  const [year, mon, day] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = Number(mon) - 1;
  if (!year || !day || m < 0 || m > 11) return iso;
  return `${day.padStart(2, '0')}-${months[m]}-${year}`;
}

// In-app tooth code (UR6) → FDI numeric (16). Inverse of fdiNumberToCode —
// case records store FDI numbers, the form works in codes.
function codeToFdiNumber(code: string): number | null {
  const m = /^(UR|UL|LL|LR)(\d)$/.exec(code.trim().toUpperCase());
  if (!m) return null;
  const quadrant = { UR: 1, UL: 2, LL: 3, LR: 4 }[m[1] as 'UR' | 'UL' | 'LL' | 'LR'];
  const position = Number(m[2]);
  if (position < 1 || position > 8) return null;
  return quadrant * 10 + position;
}

// FDI numeric (16, 26, etc.) → in-app tooth code (UR6, UL6) used by the
// teeth chart + per-tooth field grids. First digit is the quadrant; second
// digit is the tooth position from the midline.
function fdiNumberToCode(fdi: number): string {
  const quadrant = Math.floor(fdi / 10);
  const position = fdi % 10;
  const prefix = ['', 'UR', 'UL', 'LL', 'LR'][quadrant] ?? '';
  if (!prefix || position < 1 || position > 8) return '';
  return `${prefix}${position}`;
}

// Which view the left preview pane is showing. 'primary' = the flow-specific
// first tab — source email for email drafts, live order form for scanner
// cases, Add-Prescription upload for manual entry — only ever ONE of those.
// 'model' = the 3D scan viewer, which is always available alongside.
type PreviewPaneTab = 'primary' | 'model';

// ─── Prescription upload pane ───────────────────────────────────────────────
// "Source" tab of the left preview pane on every non-email Quick Create
// flow. Mirrors the scrolling behaviour of EmailPreviewPane so the form on
// the right stays the same regardless of source. Empty state nudges the
// user to drop a prescription file (WhatsApp screenshot, posted scan,
// PDF e-mail attachment — anything that landed outside the auto-fetch).
// After "upload" (mocked — no real file picker in the prototype) the
// pane surfaces a stylised Rx preview and an Apply-to-form CTA.
function PrescriptionUploadPane({ onApply, aiDescribe }: {
  onApply: (prefill: {
    patientName: string;
    serviceName: string;
    fdi: number[];
    material: string;
    shade: string;
    instructions: string;
  }) => void;
  /** "Describe the case in plain words" — the AI quick-fill, surfaced HERE
      (above the upload card) so writing a sentence and uploading a
      prescription read as two clear, equal ways to start. Bound to the same
      Case Instructions field the form uses, so both stay in sync. */
  aiDescribe?: {
    value: string;
    onChange: (v: string) => void;
    onFill: () => void;
    filling: boolean;
  };
}) {
  const [uploaded, setUploaded] = useState<{
    filename: string;
    size: string;
    receivedVia: string;
  } | null>(null);
  const [processing, setProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hard-coded mock OCR output. In production this would come from the
  // server's extraction service after the file is uploaded.
  const MOCK_DETECTED = {
    patientName: 'John Doe',
    dentistName: 'Dr. Webb',
    practice: 'Smile Genius Manchester',
    serviceName: 'Crown',
    fdi: [16],
    material: 'Zirconia',
    shade: 'A2',
    instructions: 'Single crown UR6, match adjacent shade A2. Patient sensitive to nickel.',
  };

  const handleFakeUpload = (filename: string, source: string) => {
    setProcessing(true);
    setTimeout(() => {
      setUploaded({
        filename,
        size: '184 KB',
        receivedVia: source,
      });
      setProcessing(false);
    }, 700);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Pane title */}
      <div className="flex-shrink-0 px-4 py-2.5 border-b border-[#F0EFF6] bg-[#F8F9FC] flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-[#F3EEFF] flex items-center justify-center">
          <UploadCloud className="w-3.5 h-3.5 text-[#7C3AED]" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider leading-tight">Add Prescription / Order Form</p>
          <p className="text-[10px] text-[#717182] leading-tight truncate">
            {uploaded ? 'Detected — review and apply' : 'Upload manually — details auto-fetch into the form'}
          </p>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Hidden native file input — actual upload is mocked, but we
            wire onChange so the picker UI feels real. */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFakeUpload(f.name, 'Manual upload');
          }}
        />

        {!uploaded ? (
          <>
            {/* Describe-in-plain-words — the AI quick fill, first so it reads
                as the fastest way to start. */}
            {aiDescribe && (
              <>
                <AiDescribeCard {...aiDescribe} />
                <div className="flex items-center gap-2 px-1">
                  <span className="flex-1 h-px bg-[#E0E0E6]" />
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#A0A0B0]">or</span>
                  <span className="flex-1 h-px bg-[#E0E0E6]" />
                </div>
              </>
            )}

            {/* Empty-state upload card */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processing}
              className="w-full bg-gradient-to-br from-[#F5F8FF] to-[#F3EEFF] border-2 border-dashed border-[#C8D8FC] hover:border-[#7C3AED] hover:bg-[#EEF4FF] rounded-xl p-5 text-center transition-all disabled:opacity-60"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white shadow-sm border border-[#E0E0E6] flex items-center justify-center mb-3">
                {processing ? (
                  <Zap className="w-6 h-6 text-[#7C3AED] animate-pulse" />
                ) : (
                  <UploadCloud className="w-6 h-6 text-[#7C3AED]" />
                )}
              </div>
              <p className="text-sm font-bold text-[#030213] leading-tight">
                {processing ? 'Reading prescription…' : 'Upload prescription'}
              </p>
              <p className="text-[11px] text-[#5A5568] leading-snug mt-1">
                Drop a PDF or photo — we'll pull out the patient, service, teeth and material so the form on the right fills itself.
              </p>
              <p className="text-[10px] text-[#A0A0B0] mt-2 font-medium">
                PDF · JPG · PNG · max 10 MB
              </p>
            </button>

            {/* Footer hint */}
            <div className="text-[10px] text-[#717182] text-center leading-relaxed px-2 py-1">
              No prescription handy?
              <br />
              Skip this and fill the form on the right manually.
            </div>
          </>
        ) : (
          <>
            {/* Uploaded file card */}
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-white border border-[#BBF7D0] flex items-center justify-center flex-shrink-0">
                <Check className="w-4 h-4 text-[#15803D]" strokeWidth={3} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-[#030213] leading-tight truncate">{uploaded.filename}</p>
                <p className="text-[10px] text-[#15803D] leading-tight">{uploaded.receivedVia} · {uploaded.size}</p>
              </div>
              <button
                type="button"
                onClick={() => setUploaded(null)}
                className="text-[#717182] hover:text-[#C62828] p-1 rounded transition-colors"
                title="Remove this file"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Detected Rx preview — same visual chrome as the
                EmailPreviewPane card so the two paths feel cohesive. */}
            <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden shadow-sm">
              <div className="px-3 py-2 bg-gradient-to-r from-[#F3EEFF] to-[#EEF4FF] border-b border-[#E0E0E6] flex items-center justify-between">
                <p className="text-[10px] font-bold text-[#5B21B6] uppercase tracking-wider">Detected from upload</p>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white border border-[#DDD6FE] text-[8px] font-bold text-[#5B21B6] uppercase tracking-wider">
                  <Zap className="w-2 h-2" /> Auto-read
                </span>
              </div>
              <div className="p-3 space-y-2 text-[10px] text-[#030213]">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Patient</p>
                    <p className="text-[11px] font-bold leading-tight">{MOCK_DETECTED.patientName}</p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Dentist</p>
                    <p className="text-[11px] font-bold leading-tight">{MOCK_DETECTED.dentistName}</p>
                  </div>
                </div>
                <div className="border-t border-dashed border-[#E0E0E6] pt-2 grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Service</p>
                    <p className="text-[10px] font-semibold leading-tight">{MOCK_DETECTED.serviceName}</p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Material</p>
                    <p className="text-[10px] font-semibold leading-tight">{MOCK_DETECTED.material}</p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Shade</p>
                    <p className="text-[10px] font-semibold leading-tight">{MOCK_DETECTED.shade}</p>
                  </div>
                </div>
                <div className="border-t border-dashed border-[#E0E0E6] pt-2">
                  <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Tooth (FDI)</p>
                  <p className="text-[10px] font-mono font-semibold leading-tight">
                    {MOCK_DETECTED.fdi.map(fdi => {
                      const q = Math.floor(fdi / 10), p = fdi % 10;
                      const prefix = ['', 'UR', 'UL', 'LL', 'LR'][q] ?? '';
                      return prefix ? `${prefix}${p}` : '';
                    }).filter(Boolean).join(', ')}
                  </p>
                </div>
                <div className="border-t border-dashed border-[#E0E0E6] pt-2">
                  <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Notes</p>
                  <p className="text-[10px] leading-snug text-[#5A5568]">{MOCK_DETECTED.instructions}</p>
                </div>
              </div>
            </div>

            {/* Apply-to-form CTA — once clicked, populates the form on
                the right with the detected values via the onApply prop. */}
            <button
              type="button"
              onClick={() => onApply({
                patientName: MOCK_DETECTED.patientName,
                serviceName: MOCK_DETECTED.serviceName,
                fdi: MOCK_DETECTED.fdi,
                material: MOCK_DETECTED.material,
                shade: MOCK_DETECTED.shade,
                instructions: MOCK_DETECTED.instructions,
              })}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#7C3AED] to-[#4D8EF7] hover:opacity-95 transition-opacity shadow-[0_4px_12px_rgba(124,58,237,0.3)]"
            >
              <Zap className="w-3.5 h-3.5" />
              Apply to form
            </button>
            <p className="text-[10px] text-[#717182] text-center leading-relaxed px-2">
              Review the detected values above, then apply them to the form on the right.
              You can still edit every field afterwards.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Email preview pane ─────────────────────────────────────────────────────
// "Source" tab of the left preview pane when the case was opened from an
// inbox-fetched email draft. Surfaces the original message + the attached prescription so the
// user can sanity-check the auto-populated form against the source content.
// The prescription is rendered as a stylized HTML mock modelled on the S4S
// London prescription pad (the sample the user provided): green brand bar,
// boxed patient + practice details, ticked appliance type list, materials
// strip, instructions, and a signature line. Drives every value from the
// case data so the preview always lines up with what's in the form on
// the right.
function EmailPreviewPane({ caseData }: { caseData: Case }) {
  const data = caseData.emailPrescription!;
  const primaryService = caseData.serviceItems[0];
  // Map our internal service display names to the S4S-style appliance type
  // list. The matched row gets a green tick + bold label so the user can
  // see which option the email Rx triggered.
  const APPLIANCE_ROWS: { label: string; matches: (svcName: string) => boolean }[] = [
    { label: 'Soft Splint',         matches: s => /night ?guard|soft splint/i.test(s) },
    { label: 'Hard Splint',         matches: s => /hard splint/i.test(s) },
    { label: 'Whitening Tray',      matches: s => /whitening/i.test(s) },
    { label: 'Sports Guard',        matches: s => /sport/i.test(s) },
    { label: 'Snore Guard / MAD',   matches: s => /snore|apnoea|apnea/i.test(s) },
    { label: 'Retainer (Essix)',    matches: s => /retainer/i.test(s) },
    { label: 'Clear Aligner',       matches: s => /aligner/i.test(s) },
    { label: 'Crown / Veneer',      matches: s => /crown|veneer/i.test(s) },
  ];
  const svcName = primaryService?.name ?? '';
  // Format the FDI numbers (16, 26, …) as a comma-separated string of UR/UL/LL/LR
  // codes for the prescription. Matches the form's expected tooth syntax.
  const teethDisplay = (primaryService?.fdi ?? [])
    .map(fdi => {
      const q = Math.floor(fdi / 10), p = fdi % 10;
      const prefix = ['', 'UR', 'UL', 'LL', 'LR'][q] ?? '';
      return prefix ? `${prefix}${p}` : '';
    })
    .filter(Boolean)
    .join(', ');

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Pane title */}
      <div className="flex-shrink-0 px-4 py-2.5 border-b border-[#F0EFF6] bg-[#F8F9FC] flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-[#EEF4FF] flex items-center justify-center">
          <Mail className="w-3.5 h-3.5 text-[#1565C0]" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider leading-tight">Source email</p>
          <p className="text-[10px] text-[#717182] leading-tight truncate">Auto-fetched from practice inbox</p>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Email header card */}
        <div className="bg-white border border-[#E0E0E6] rounded-xl p-3 space-y-2">
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0">
              {data.fromName.split(' ').map(p => p[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#030213] leading-tight truncate">{data.fromName}</p>
              <p className="text-[10px] text-[#717182] leading-tight truncate">{data.fromEmail}</p>
            </div>
            <span className="text-[10px] text-[#717182] flex-shrink-0">{data.receivedAt}</span>
          </div>
          <div className="pt-1.5 border-t border-[#F0EFF6]">
            <p className="text-[11px] font-semibold text-[#030213] leading-snug">{data.subject}</p>
            <p className="text-[11px] text-[#5A5568] mt-1 leading-relaxed">{data.bodyPreview}</p>
          </div>
        </div>

        {/* Attachment card */}
        <div className="bg-[#FFF8E1] border border-[#FDE68A] rounded-xl p-3 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-white border border-[#FDE68A] flex items-center justify-center flex-shrink-0">
            <Paperclip className="w-4 h-4 text-[#A16207]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-[#030213] leading-tight truncate">{data.attachmentName}</p>
            <p className="text-[10px] text-[#A16207] leading-tight">Prescription · PDF · 1 page</p>
          </div>
        </div>

        {/* S4S London prescription mock ─────────────────────────────────
            Stylized to match the layout of the S4S interactive Rx pad
            the user provided as the reference sample. Every value is
            sourced from the case data so the preview tracks the form. */}
        <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden shadow-sm">
          {/* Green brand bar — S4S house style */}
          <div className="px-3 py-2 bg-[#00A88B] text-white flex items-end justify-between">
            <div>
              <p className="text-base font-black leading-none tracking-tight">
                <span className="lowercase">s4s</span>
                <span className="ml-1.5 text-[11px] font-bold tracking-[0.2em]">LONDON</span>
              </p>
              <p className="text-[8px] font-semibold uppercase tracking-[0.18em] opacity-90 mt-1">Dental Laboratory</p>
            </div>
            <div className="text-right text-[8px] leading-snug opacity-95">
              <p>23–25 Beak Street</p>
              <p>London W1F 9RP</p>
              <p>info@s4sdental.com</p>
            </div>
          </div>

          {/* Form title strip */}
          <div className="px-3 py-1.5 bg-[#F0FDF4] border-b border-[#BBF7D0] flex items-center justify-between">
            <p className="text-[9px] font-bold text-[#065F46] uppercase tracking-wider">Lab Prescription · Work Authorisation</p>
            <p className="text-[8px] text-[#0F766E] font-semibold">Ref · {caseData.id.replace('CASE-', 'S4S-')}</p>
          </div>

          {/* Patient + practice grid */}
          <div className="p-2 grid grid-cols-2 gap-1.5 border-b border-[#F0EFF6]">
            <div className="border border-[#E0E0E6] rounded-md p-1.5 bg-[#FAFBFD]">
              <p className="text-[8px] font-bold text-[#0F766E] uppercase tracking-wider mb-1">Patient details</p>
              <div className="space-y-1">
                <div>
                  <p className="text-[8px] text-[#A0A0B0] uppercase tracking-wide">Name</p>
                  <p className="text-[10px] font-bold text-[#030213] leading-tight">{caseData.patientName}</p>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div>
                    <p className="text-[8px] text-[#A0A0B0] uppercase tracking-wide">DOB</p>
                    <p className="text-[9px] text-[#030213] leading-tight">—</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-[#A0A0B0] uppercase tracking-wide">Patient Ref</p>
                    <p className="text-[9px] text-[#030213] leading-tight">{caseData.id.replace('CASE-DRAFT-', 'PR-')}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="border border-[#E0E0E6] rounded-md p-1.5 bg-[#FAFBFD]">
              <p className="text-[8px] font-bold text-[#0F766E] uppercase tracking-wider mb-1">Practice / Dentist</p>
              <div className="space-y-1">
                <div>
                  <p className="text-[8px] text-[#A0A0B0] uppercase tracking-wide">Practice</p>
                  <p className="text-[10px] font-bold text-[#030213] leading-tight truncate">{caseData.practice}</p>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div>
                    <p className="text-[8px] text-[#A0A0B0] uppercase tracking-wide">Dentist</p>
                    <p className="text-[9px] text-[#030213] leading-tight truncate">{caseData.dentist}</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-[#A0A0B0] uppercase tracking-wide">GDC #</p>
                    <p className="text-[9px] text-[#030213] leading-tight">—</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Appliance type list */}
          <div className="p-2 border-b border-[#F0EFF6]">
            <p className="text-[8px] font-bold text-[#0F766E] uppercase tracking-wider mb-1.5">Appliance Type</p>
            <div className="grid grid-cols-2 gap-y-1 gap-x-2.5">
              {APPLIANCE_ROWS.map(row => {
                const checked = row.matches(svcName);
                return (
                  <div key={row.label} className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-sm border flex items-center justify-center flex-shrink-0 ${
                      checked ? 'bg-[#00A88B] border-[#00A88B]' : 'bg-white border-[#D4CEE1]'
                    }`}>
                      {checked && <Check className="w-2 h-2 text-white" strokeWidth={4} />}
                    </span>
                    <span className={`text-[9px] leading-tight ${checked ? 'font-bold text-[#030213]' : 'text-[#5A5568]'}`}>
                      {row.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Materials + delivery strip */}
          <div className="p-2 border-b border-[#F0EFF6] grid grid-cols-3 gap-1.5 bg-[#FAFBFD]">
            <div>
              <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Material</p>
              <p className="text-[9px] font-bold text-[#030213] leading-tight mt-0.5">{primaryService?.material ?? '—'}</p>
            </div>
            <div>
              <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Shade</p>
              <p className="text-[9px] font-bold text-[#030213] leading-tight mt-0.5">{primaryService?.shade ?? '—'}</p>
            </div>
            <div>
              <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider">Required by</p>
              <p className="text-[9px] font-bold text-[#030213] leading-tight mt-0.5">{caseData.requestedDelivery ?? 'TBC'}</p>
            </div>
          </div>

          {/* Teeth + arch */}
          {teethDisplay && (
            <div className="p-2 border-b border-[#F0EFF6]">
              <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider mb-0.5">Tooth Notation (FDI)</p>
              <p className="text-[9px] font-mono text-[#030213] leading-tight">{teethDisplay}</p>
            </div>
          )}

          {/* Instructions */}
          <div className="p-2 border-b border-[#F0EFF6]">
            <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider mb-1">Special Instructions</p>
            <p className="text-[9px] text-[#030213] leading-snug">{primaryService?.instructions ?? data.bodyPreview}</p>
          </div>

          {/* Signature row */}
          <div className="p-2 grid grid-cols-2 gap-2">
            <div>
              <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider mb-1">Dentist Signature</p>
              <div className="h-5 border-b border-[#030213] flex items-end">
                <p className="text-[11px] italic text-[#1565C0] font-bold leading-tight pb-0.5" style={{ fontFamily: '"Brush Script MT", cursive' }}>
                  {data.fromName}
                </p>
              </div>
            </div>
            <div>
              <p className="text-[8px] font-bold text-[#717182] uppercase tracking-wider mb-1">Date</p>
              <div className="h-5 border-b border-[#030213] flex items-end">
                <p className="text-[10px] text-[#030213] leading-tight pb-0.5">{caseData.createdAt}</p>
              </div>
            </div>
          </div>

          {/* Footer hint */}
          <div className="px-2 py-1.5 bg-[#F8F9FC] border-t border-[#F0EFF6] text-center">
            <p className="text-[8px] text-[#A0A0B0]">www.s4sdental.com · 0114 250 0176</p>
          </div>
        </div>

        <div className="text-[10px] text-[#717182] text-center leading-relaxed px-2 py-1">
          The form on the right is auto-populated from this prescription.
          <br />
          Review and edit any field before submitting.
        </div>
      </div>
    </div>
  );
}

// Small iTero brand mark — reuses the scanner logo asset. Sized via className
// so it can sit in the pane tab (w-4) or the pane header (w-5).
function IteroLogo({ className = '' }: { className?: string }) {
  return <img src="/scanner-itero.svg" alt="iTero" className={`${className} rounded object-contain`} draggable={false} />;
}

// ─── iTero email pane ────────────────────────────────────────────────────────
// "Primary" left-pane tab when an email case came from an iTero scanner. We
// deliberately DON'T surface the source email here — for iTero the email is
// just the delivery channel, so we show the iTero brand, a "how to upload the
// zip" helper, and the Upload Zip File action. Once the zip is "uploaded"
// (mocked — fills the scan slots) it flips to a success state with a jump to
// the 3D Model tab.
// "Describe the case" AI quick-fill — one card shared by every left-pane
// variant (Add Prescription, iTero) so the plain-language fill is always a
// visible way to start, whatever the case source.
export interface AiDescribeProps {
  value: string;
  onChange: (v: string) => void;
  onFill: () => void;
  filling: boolean;
}

function AiDescribeCard({ value, onChange, onFill, filling }: AiDescribeProps) {
  return (
    <div className="bg-white border border-[#FECACA] rounded-xl p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <AiSparkle label title="" />
        <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider">Describe the case</p>
      </div>
      <p className="text-[10px] text-[#5A5568] leading-snug mb-2">
        Write it in plain words — e.g. “Emax crown on 26, shade A2, patient Sarah Whitfield, deliver by
        12 Aug” — and Smile Genius pre-fills the form on the right. You review every field before creating.
      </p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        placeholder="Describe the case in plain language…"
        className="w-full px-2.5 py-2 text-[11px] text-[#030213] placeholder-[#A0A0B0] border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/15 resize-y leading-relaxed"
      />
      <button
        type="button"
        onClick={onFill}
        disabled={!value.trim() || filling}
        className="mt-1.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {filling
          ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Reading your description…</>
          : <><Zap className="w-3.5 h-3.5" /> Fill the form with AI</>}
      </button>
    </div>
  );
}

function IteroUploadPane({ uploadedCount, onUploadZip, onView3D, orderNumber = 'Order210398', aiDescribe }: {
  /** Kept for callers but no longer surfaced — we don't show the zip filename. */
  attachmentName?: string;
  uploadedCount: number;
  onUploadZip: () => void;
  onView3D: () => void;
  /** iTero order reference — the user searches for this when they open iTero. */
  orderNumber?: string;
  /** The plain-language AI quick-fill, available here too. */
  aiDescribe?: AiDescribeProps;
}) {
  const { toast } = useToast();
  const uploaded = uploadedCount > 0;
  const copyOrder = () => {
    navigator.clipboard?.writeText(orderNumber);
    toast.success(`${orderNumber} copied`);
  };
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Case received from iTero + the iTero order reference (copyable) */}
        <div className="bg-white border border-[#E0E0E6] rounded-xl p-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[#EEF4FF] border border-[#C8D8FC] flex items-center justify-center flex-shrink-0">
              <Mail className="w-4 h-4 text-[#1565C0]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-[#030213] leading-tight">Case received from <span className="text-[#1565C0]">iTero</span></p>
            </div>
            <IteroLogo className="w-6 h-6 flex-shrink-0" />
          </div>
          {/* Order ref — copy it, then find this order in iTero */}
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#F8F9FC] border border-[#E8EAF6]">
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-bold text-[#A0A0B0] uppercase tracking-wider">iTero order</p>
              <p className="text-xs font-bold text-[#030213] font-mono leading-tight truncate">{orderNumber}</p>
            </div>
            <button
              type="button"
              onClick={copyOrder}
              title="Copy order number"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#1565C0] border border-[#C8D8FC] bg-white hover:bg-[#EEF4FF] transition-colors flex-shrink-0"
            >
              <Copy className="w-3 h-3" />
              Copy
            </button>
            {/* CTA — jump straight to the iTero portal to find this order */}
            <a
              href="https://www.myitero.com"
              target="_blank"
              rel="noopener noreferrer"
              title="Open the iTero portal"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-white bg-[#1565C0] hover:bg-[#0F4FA0] transition-colors flex-shrink-0"
            >
              <ExternalLink className="w-3 h-3" />
              Go to iTero
            </a>
          </div>
        </div>

        {/* How to upload iTero zip? — always visible (not collapsible) */}
        <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
          <div className="w-full flex items-center gap-1.5 px-3 py-2.5">
            <AlertCircle className="w-3.5 h-3.5 text-[#1565C0] flex-shrink-0" />
            <span className="text-xs font-semibold text-[#1565C0] truncate">How to upload iTero zip?</span>
          </div>
          <div className="px-4 pb-3 pt-1 border-t border-[#F0EFF6]">
            <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1.5">Steps to upload your iTero scan</p>
            <ol className="space-y-1.5">
              {[
                <>Open iTero and find order <span className="font-semibold text-[#030213] font-mono">{orderNumber}</span>, then download its scan zip file.</>,
                <>Come back to this page.</>,
                <>Click <span className="font-semibold text-[#030213]">Upload Zip File</span> and upload the downloaded zip file.</>,
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-[11px] text-[#5A5568] leading-snug">
                  <span className="w-4 h-4 rounded-full bg-[#EEF4FF] text-[#1565C0] text-[9px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Upload Zip File — or the uploaded success state */}
        {uploaded ? (
          <>
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg bg-white border border-[#BBF7D0] flex items-center justify-center flex-shrink-0">
                <Check className="w-4 h-4 text-[#15803D]" strokeWidth={3} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-[#030213] leading-tight">iTero zip uploaded</p>
                <p className="text-[10px] text-[#15803D] leading-tight">{uploadedCount} scan{uploadedCount === 1 ? '' : 's'} extracted</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onView3D}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold text-[#5B21B6] border border-[#DDD6FE] bg-[#F5F3FF] hover:bg-[#E9D5FF] transition-colors"
            >
              <Box className="w-3.5 h-3.5" />
              View in 3D
            </button>
            <button
              type="button"
              onClick={onUploadZip}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold text-[#717182] border border-dashed border-[#C8D8FC] bg-white hover:border-[#4D8EF7] hover:text-[#1565C0] transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Re-upload zip
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onUploadZip}
              className="w-full bg-gradient-to-br from-[#F5F8FF] to-[#EEF4FF] border-2 border-dashed border-[#C8D8FC] hover:border-[#4D8EF7] rounded-xl p-5 text-center transition-all"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white shadow-sm border border-[#E0E0E6] flex items-center justify-center mb-3">
                <UploadCloud className="w-6 h-6 text-[#1565C0]" />
              </div>
              <p className="text-sm font-bold text-[#030213] leading-tight">Upload Zip File</p>
              <p className="text-[11px] text-[#5A5568] leading-snug mt-1">
                Upload the iTero scan zip you downloaded — we'll extract the arches + bite.
              </p>
              <p className="text-[10px] text-[#A0A0B0] mt-2 font-medium">.zip · iTero export</p>
            </button>
            <div className="text-[10px] text-[#717182] text-center leading-relaxed px-2">
              Not sure how? Follow the <span className="font-semibold text-[#1565C0]">steps above</span> to download your scan from iTero.
            </div>
          </>
        )}

        {/* Plain-language AI quick-fill — available for iTero cases too. */}
        {aiDescribe && (
          <>
            <div className="flex items-center gap-2 px-1">
              <span className="flex-1 h-px bg-[#E0E0E6]" />
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#A0A0B0]">or</span>
              <span className="flex-1 h-px bg-[#E0E0E6]" />
            </div>
            <AiDescribeCard {...aiDescribe} />
          </>
        )}
      </div>
    </div>
  );
}

export default function QuickCreateCasePage({ onCancel, onSubmitted, prefillDraft, counterparty = 'clinic', editFromReply, fromRequest }: {
  onCancel: () => void;
  /** With the id of the case that was made, or added to. */
  onSubmitted: (caseId?: string) => void;
  /** No longer rendered — kept on the parent so the route survives, but
      the in-page switch button has been removed. */
  onUseDetailed?: () => void;
  /** When the user opens an email-fetched or manual draft from the Cases
      list, this is the corresponding draftCases entry. We seed every form
      field from it AND (for email source) render a left preview pane with
      the email + prescription mock. */
  prefillDraft?: Case | null;
  /** Who the case counterparty is. 'clinic' (default) = the clinic sends the
      case to a lab → step asks for the Lab. 'lab' = the lab is entering a case
      received from a clinic → the same step asks for the Clinic. */
  counterparty?: 'lab' | 'clinic';
  /** Edit Case from a dentist's reply — Quick edit mode. */
  editFromReply?: EditFromReply;
  /** Create a case from a Lab Link request: starts with the dentist's details and files. */
  fromRequest?: LinkRequest;
}) {
  // Lab portal enters cases on behalf of a clinic; clinic portal picks a lab.
  const isLab = counterparty === 'lab';
  const cpLabel = isLab ? 'Clinic' : 'Lab';   // field label / order-form label
  const cpNoun  = isLab ? 'clinic' : 'lab';   // lowercase for copy
  const { toast } = useToast();
  const { scoreCase } = useCaseScoring();
  // Automated case scoring emails (lab portal) — the business-email connection
  // + per-outcome automation config. Drives the "Connect Email" notice on
  // scored drafts and the auto-send simulation when the case is created.
  const scoringEmails = useCaseScoringEmails();
  // The WhatsApp half of the same automated communication workflow — same
  // trigger events, same recipient, its own channel setting and message content.
  const whatsappComms = useWhatsAppComms();
  // Fields seeded from an email/document-sourced draft were extracted by AI, so
  // they're flagged with a sparkle for the user to review.
  const aiPrefilled = !editFromReply && !!prefillDraft && prefillDraft.source === 'email';
  // CareStack mapping state for this draft — drives the tick / cross shown
  // next to the Patient and Dentist labels while the integration is on.
  const csEnabled = useCareStackEnabled();
  const csRec = useCaseCareStack(prefillDraft?.id ?? 'CASE-NEW');

  // Load any pending draft once on mount. If present, every useState below
  // seeds itself with the draft value instead of the bare default.
  // When a prefillDraft is provided (clicked from the Cases list), it
  // takes priority — the localStorage draft is ignored so the user always
  // sees the email/manual-derived form on open.
  const draft = useMemo(() => (prefillDraft || fromRequest ? null : loadDraft()), [prefillDraft, fromRequest]);
  // Read once: the form is the user's from then on. The saved draft is left alone.
  const [sent] = useState(() => (fromRequest ? seedFromRequest(fromRequest) : null));
  const discardSavedDraft = () => { if (!fromRequest) clearDraft(); };

  // Seed values derived from prefillDraft. The Cases-page Case shape
  // doesn't match the form state exactly, so we translate fields here
  // once (looking up lab/dentist IDs by name, converting FDI numerics
  // to UR/UL/LL/LR codes, etc.). Used as a fallback chain:
  //   draft (localStorage) → prefillDraftSeed → bare default
  const prefillDraftSeed = useMemo(() => {
    if (!prefillDraft) return null;
    const labMatch = mockSuppliers.find(s => s.name === prefillDraft.lab) ?? null;
    const dentistMatch = mockStaffMembers.find(d =>
      d.staffType === 'Dentist' && (d.name === prefillDraft.dentist || prefillDraft.dentist.includes(d.name.split(' ').slice(-1)[0]))
    ) ?? null;
    const selections: ServiceSelection[] = prefillDraft.serviceItems
      .map(si => {
        const itemId = SERVICE_NAME_TO_CATALOG_ID[si.name];
        if (!itemId) return null;
        const teeth = (si.fdi ?? [])
          .map(fdiNumberToCode)
          .filter(Boolean);
        // Dates arrive per service — or per stage for a denture.
        const isDenture = isDentureItem(itemId);
        const serviceDate = si.deliveryDate ?? prefillDraft.requestedDelivery;
        const stageDates = isDenture && si.stageDates
          ? Object.fromEntries(Object.entries(si.stageDates).filter(([, d]) => !!d).map(([s, d]) => [s, caseDateToISO(d!)]))
          : undefined;
        // Stages the Rx flags as done — or dates in the past — were done
        // before the case reached Smile Genius.
        const doneElsewhere = isDenture
          ? (si.doneElsewhere ?? (si.stages ?? []).filter(s => isPastISO(stageDates?.[s])))
          : undefined;
        return {
          itemId,
          orderType: si.orderType,
          // A denture is picked by arch — widen a partial tooth list to its jaw(s).
          teeth: isDenture && teeth.length ? archTeeth(archOf(teeth)!) : teeth,
          material: si.material,
          shade: si.shade,
          sameForAllTeeth: true,
          ...(isDenture
            ? { stages: si.stages, stageDates, doneElsewhere }
            : { requestedDelivery: serviceDate ? caseDateToISO(serviceDate) : undefined }),
        } as ServiceSelection;
      })
      .filter((s): s is ServiceSelection => s !== null);
    return {
      patientName: prefillDraft.patientName,
      labId: labMatch?.id ?? '',
      dentistId: dentistMatch?.id ?? '',
      selections,
      // One shared instructions note — seed from the first service that
      // carried any, falling back to the email body preview.
      caseInstructions: prefillDraft.serviceItems.find(si => si.instructions)?.instructions
        ?? prefillDraft.emailPrescription?.bodyPreview ?? '',
      // Email-sourced cases default to the Email case source so the lab
      // sees how the data arrived. Manual cases leave it blank for the
      // user to pick.
      caseSource: prefillDraft.source === 'email' ? 'Email' : '',
    };
  }, [prefillDraft]);
  // New Lab Work in the clinic portal starts on Impressions (By Post) — the
  // case is then printed and shipped by the clinic rather than sent straight
  // to the lab. Still editable.
  const defaultCaseSource = !isLab && !prefillDraft ? 'Impressions (By Post)' : '';
  const [isResumedDraft, setIsResumedDraft] = useState(!!draft);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(draft?.savedAt ?? null);

  // Auto-populated defaults — sit in a small strip at the top, all editable.
  const [orderType, setOrderType]       = useState(sent?.orderType ?? draft?.orderType ?? (editFromReply ? prefillDraft?.serviceItems?.[0]?.orderType : undefined) ?? ORDER_TYPES[0]);
  const [deliveryDate, setDeliveryDate] = useState(draft?.deliveryDate ?? defaultDeliveryISO());
  // Case Source — the way the case data reached the lab. Left blank by
  // default so the user explicitly picks Via Scanner / Impressions / SMS
  // / etc. rather than silently committing to "Via Scanner" on every case.
  // Email-sourced drafts default to 'Email' so the lab can see the origin.
  const [caseSource, setCaseSource]                 = useState(fromRequest ? 'Lab Link' : draft?.caseSource ?? prefillDraftSeed?.caseSource ?? defaultCaseSource);
  const [caseSourceFiles, setCaseSourceFiles]       = useState<Record<string, string | null>>(sent?.slots ?? draft?.caseSourceFiles ?? {});
  const [caseSourceExtraFiles, setCaseSourceExtras] = useState<string[]>(sent?.extras ?? draft?.caseSourceExtraFiles ?? []);
  const [caseSourceScanner, setCaseSourceScanner]   = useState(draft?.caseSourceScanner ?? '');
  const [caseSourceCourier, setCaseSourceCourier]   = useState(draft?.caseSourceCourier ?? '');
  const [caseSourceOpen, setCaseSourceOpen]         = useState(false);

  // Required minimum surface — Patient name, Lab/Clinic, Services.
  const [patientName, setPatientName] = useState(fromRequest?.patient ?? draft?.patientName ?? prefillDraftSeed?.patientName ?? '');
  const [labId, setLabId]             = useState(sent?.labId ?? draft?.labId ?? (editFromReply && isLab ? 'edit-clinic' : prefillDraftSeed?.labId) ?? '');
  const [selections, setSelections]   = useState<ServiceSelection[]>(sent?.selections ?? draft?.selections ?? prefillDraftSeed?.selections ?? []);

  // ── Lab portal: create clinics & dentists inline (like patient creation) ──
  // A case can arrive from a clinic/dentist not yet on the platform, so the lab
  // types a new name to create one on the fly. New records live in local state
  // (merged into the pickers) and would persist on submit.
  const newIdRef = useRef(0);
  // Edit Case opens on an existing case: its clinic and dentist join the
  // pickers (as the live form shows them) even when the demo directory
  // doesn't list them.
  const editClinic: NewClinic | null = editFromReply && prefillDraft && isLab
    ? { id: 'edit-clinic', name: prefillDraft.practice, initials: initialsFor(prefillDraft.practice), avatarColor: CLINIC_AVATAR_COLORS[0] } as NewClinic
    : null;
  const [customClinics, setCustomClinics]   = useState<NewClinic[]>(() => (editClinic ? [editClinic] : sent?.clinic ? [sent.clinic] : []));
  const [customDentists, setCustomDentists] = useState<typeof mockStaffMembers>(() => (editClinic && prefillDraft
    ? [{ ...mockStaffMembers.find(m => m.staffType === 'Dentist')!, id: 'edit-dentist', practiceId: editClinic.id, practiceName: editClinic.name, name: prefillDraft.dentist }]
    : sent?.dentist ? [sent.dentist] : []));
  // Reuse the group-portal's Add Practice / Add Staff modals for consistency.
  const [practiceModalOpen, setPracticeModalOpen] = useState(false);
  const [staffModalOpen, setStaffModalOpen]       = useState(false);
  const [practiceEditId, setPracticeEditId]       = useState<string | null>(null);
  const [staffEditId, setStaffEditId]             = useState<string | null>(null);
  const [prefillName, setPrefillName]             = useState('');

  // Dentists — full directory in the clinic portal; scoped to the chosen clinic
  // (plus any just-created dentists for it) when the lab is entering the case.
  const dentists = useMemo(() => {
    const all = mockStaffMembers.filter(s => s.staffType === 'Dentist');
    if (!isLab) return all;
    const custom = customDentists.filter(d => d.practiceId === labId);
    return [...custom, ...all.filter(d => d.practiceId === labId)];
  }, [isLab, labId, customDentists]);
  const [dentistId, setDentistId] = useState(() =>
    sent?.dentistId ?? draft?.dentistId ?? (editFromReply && isLab ? 'edit-dentist' : prefillDraftSeed?.dentistId) ??
    (isLab ? '' : (mockStaffMembers.find(s => s.staffType === 'Dentist')?.id ?? ''))
  );
  // When the lab switches clinic, re-point the dentist to that clinic's first
  // dentist (or clear it if the current one doesn't belong to the new clinic).
  useEffect(() => {
    if (!isLab) return;
    setDentistId(prev => (prev && dentists.some(d => d.id === prev)) ? prev : (dentists[0]?.id ?? ''));
  }, [isLab, dentists]);

  // Optional extras kept behind drawers / collapsibles.
  const [patientExtras, setPatientExtras] = useState<PatientExtras>(draft?.patientExtras ?? EMPTY_EXTRAS);
  // Case Instructions — ONE shared note for the whole case (not per service).
  // Editable both on the page card and inside any service's details drawer;
  // switching services keeps the same text.
  const [caseInstructions, setCaseInstructions] = useState(fromRequest?.note ?? draft?.caseInstructions ?? prefillDraftSeed?.caseInstructions ?? '');
  // Files attached to the Case Instructions — separate from Case Source
  // uploads. These are general supporting docs (photos, x-rays, refs).
  const [caseInstructionsFiles, setCaseInstructionsFiles] = useState<string[]>(sent?.documents ?? draft?.caseInstructionsFiles ?? []);

  // ── Natural-language instruction extraction (mock AI) ─────────────────────
  // The Case Instructions textarea doubles as a case entry point: on blur or
  // the explicit "Read instructions" action, extractCaseEntities() pre-fills
  // the structured fields. AI suggests, the user confirms — fill-empty-only,
  // never submits, never rewrites the instruction text.
  //
  // aiFields is the per-field provenance map (fieldKey → confidence %) that
  // drives the "AI · N%" pills; editing a field deletes its key. Keys:
  //   'patientName' | 'delivery' | 'orderType'
  //   `service:${itemId}` (teeth) | `service:${itemId}:material` | `:shade`
  // (Markers are session-only — intentionally not persisted into SavedDraft.)
  const [aiFields, setAiFields] = useState<Record<string, number>>(sent?.ai ?? {});
  const [aiFilledCount, setAiFilledCount] = useState(0);   // review strip; 0 = hidden
  const [readingInstructions, setReadingInstructions] = useState(false);
  // Feature-intro note above the instructions box. Session-local on purpose:
  // it reappears for every new case (per PM ask, "for a while") until the
  // user dismisses it or runs an extraction on this case.
  const lastParsedRef = useRef(fromRequest?.note.trim() ?? '');          // blur only re-runs when text changed
  // Delivery + order type carry non-empty defaults, so "user touched it" must
  // be tracked separately from "has a value".
  const deliveryTouchedRef = useRef(!!draft?.deliveryDate);
  const orderTypeTouchedRef = useRef(!!draft?.orderType);
  const preExtractSnapshotRef = useRef<null | {
    patientName: string; deliveryDate: string; orderType: string; selections: ServiceSelection[];
  }>(null);

  function clearAiMark(...keys: string[]) {
    setAiFields(prev => {
      if (!keys.some(k => k in prev)) return prev;
      const next = { ...prev };
      keys.forEach(k => delete next[k]);
      return next;
    });
  }

  // Drawer state
  const [patientDrawerOpen, setPatientDrawerOpen] = useState(false);
  const [pickerOpen, setPickerOpen]               = useState(false);
  const [activeDetailsId, setActiveDetailsId]     = useState<string | null>(null);
  // "Custom service" action in the Services section header — opens the same
  // Create Custom Service modal as Settings without leaving the page.
  const [customServiceModalOpen, setCustomServiceModalOpen] = useState(false);
  // Subscribe to the custom-services store so renames/creates made while this
  // page is mounted resolve immediately in every service-name lookup.
  useCustomServices();
  // Header preview modals — small screens only; on md+ the same previews
  // live in the left pane tabs.
  const [model3DOpen, setModel3DOpen]             = useState(false);
  const [orderFormOpen, setOrderFormOpen]         = useState(false);
  // Left preview pane tab (md+). The primary tab's content adapts to the
  // flow (see PreviewPaneTab); picking "Via Scanner" mid-flow pulls the pane
  // back to it so the order form is front-and-centre for scanner cases.
  const [previewTab, setPreviewTab] = useState<PreviewPaneTab>('primary');
  useEffect(() => {
    if (caseSource === 'Via Scanner') setPreviewTab('primary');
  }, [caseSource]);
  // Collapse the left preview pane to a slim icon rail pinned at the left
  // edge — gives the form the full width while keeping the previews one
  // click away. Clicking a rail icon expands the pane on that tab.
  const [paneCollapsed, setPaneCollapsed] = useState(false);
  // Removing a service is destructive — drops the user-entered material,
  // shade, teeth, brand, notes, etc. We gate it behind a small confirm
  // modal owned at the page so both the service card X and the drawer
  // Remove button funnel through it.
  const [confirmRemoveId, setConfirmRemoveId]     = useState<string | null>(null);

  // Picker options — labs (clinic portal) or active clinics (lab portal),
  // mapped into the shared CounterpartyOption shape the searchable picker reads.
  const labOptions: CounterpartyOption[] = useMemo(() => {
    if (!isLab) return [...mockSuppliers, ...OFFLINE_LABS];
    const base = mockClinics
      .filter(c => c.status === 'active')
      .map(c => ({
        id: c.id,
        name: c.name,
        country: c.city || c.country || '',
        categories: [c.city, c.practiceCode].filter(Boolean) as string[],
        initials: initialsFor(c.name),
        avatarColor: CLINIC_AVATAR_COLORS[Number(c.id) % CLINIC_AVATAR_COLORS.length],
      }));
    // Newly-created clinics sit at the top so they're easy to find again.
    return [...customClinics, ...base];
  }, [isLab, customClinics]);
  const selectedLab: CounterpartyOption | null = labOptions.find(l => l.id === labId) ?? null;

  // ── Inline creation (lab portal only) — reuses the group-portal's Add
  // Practice / Add Staff modals so the design matches the rest of the app. ──
  function openAddClinic(name = '') { setPracticeEditId(null); setPrefillName(name.trim()); setPracticeModalOpen(true); }
  function openEditClinic() { if (!selectedLab) return; setPracticeEditId(selectedLab.id); setPracticeModalOpen(true); }
  function openAddDentist(name = '') {
    if (!labId) { toast.error('Pick or create a clinic first.'); return; }
    setStaffEditId(null); setPrefillName(name.trim()); setStaffModalOpen(true);
  }
  function openEditDentist() { if (!selectedDentist) return; setStaffEditId(selectedDentist.id); setStaffModalOpen(true); }

  // Practices list the Add Staff modal shows in its (locked) practice select —
  // custom clinics prepended so a just-created clinic is selectable.
  const practicesForModal = useMemo(
    () => [
      ...customClinics.map(c => ({ id: c.id, name: c.name, practiceCode: '', status: 'active' as const, managers: [], dentists: [] })),
      ...mockClinics,
    ],
    [customClinics],
  );
  const practiceInitial = useMemo(() => {
    if (!practiceEditId) return undefined;
    const c = customClinics.find(x => x.id === practiceEditId);
    return c ? { id: c.id, name: c.name, city: c.city, email: c.email, phone: c.phone, status: 'active' as const, managers: [], dentists: [] } : undefined;
  }, [practiceEditId, customClinics]);
  const staffInitial = useMemo(() => {
    if (staffEditId) {
      const d = customDentists.find(x => x.id === staffEditId);
      return d ? { practiceId: d.practiceId, name: d.name, staffType: 'Dentist', email: d.email, phone: d.phone, performerCode: d.performerCode, performerName: d.performerName } : undefined;
    }
    return { staffType: 'Dentist', practiceId: labId, name: prefillName };
  }, [staffEditId, customDentists, labId, prefillName]);

  function handlePracticeSubmit(data: { name: string; practiceCode?: string; city?: string; email?: string; phone?: string }) {
    if (practiceEditId) {
      setCustomClinics(prev => prev.map(c => c.id === practiceEditId ? {
        ...c, name: data.name, city: data.city, phone: data.phone, email: data.email,
        country: data.city || c.country, initials: initialsFor(data.name),
        categories: [data.city, data.practiceCode].filter(Boolean) as string[],
      } : c));
      toast.success(`Clinic "${data.name}" updated`);
    } else {
      const id = `new-clinic-${++newIdRef.current}`;
      setCustomClinics(prev => [{
        id, name: data.name, country: data.city || '',
        categories: [data.city, data.practiceCode].filter(Boolean) as string[],
        initials: initialsFor(data.name), avatarColor: 'bg-[#F0FDF4] text-[#1A5C2A]',
        city: data.city, phone: data.phone, email: data.email,
      }, ...prev]);
      setLabId(id);
      toast.success(`New clinic "${data.name}" added`);
    }
    setPracticeEditId(null);
  }
  function handleStaffSubmit(data: { practiceId: string; name: string; email?: string; phone?: string; performerCode?: string; performerName?: string }) {
    const display = data.performerName || data.name;
    if (staffEditId) {
      setCustomDentists(prev => prev.map(d => d.id === staffEditId ? {
        ...d, name: display, email: data.email, phone: data.phone,
        performerCode: data.performerCode, performerName: data.performerName,
      } : d));
      toast.success(`Dentist "${display}" updated`);
    } else {
      const id = `new-dentist-${++newIdRef.current}`;
      const clinicName = labOptions.find(c => c.id === (data.practiceId || labId))?.name ?? '';
      setCustomDentists(prev => [{
        id, practiceId: data.practiceId || labId, practiceName: clinicName,
        name: display, staffType: 'Dentist', status: 'active',
        email: data.email, phone: data.phone, performerCode: data.performerCode, performerName: data.performerName,
      } as typeof mockStaffMembers[number], ...prev]);
      setDentistId(id);
      toast.success(`New dentist "${display}" added`);
    }
    setStaffEditId(null);
  }
  const selectedDentist = dentists.find(d => d.id === dentistId) ?? null;

  // ── Service-level dates ────────────────────────────────────────────────────
  // There is no case-level delivery date any more: every non-denture service
  // carries its own, every denture stage carries its own. The case's headline
  // date (list column, CareStack, scoring) is the earliest upcoming one.
  const earliestRequestedISO = useMemo(() => {
    const all = selections.flatMap(sel => isDentureItem(sel.itemId)
      ? (sel.stages ?? []).filter(s => !sel.doneElsewhere?.includes(s)).map(s => sel.stageDates?.[s])
      : [sel.requestedDelivery]
    ).filter((d): d is string => !!d).sort();
    return all.find(d => d >= TODAY_ISO_FOR_DATES) ?? all[all.length - 1] ?? '';
  }, [selections]);

  // ── Denture follow-up prescriptions ────────────────────────────────────────
  // A denture-only prescription for a patient who already has that denture
  // case (same practice + dentist) is a follow-up: its stages are appended to
  // the existing case as a new stage order instead of creating a new case.
  // The incoming prescription's own practice/dentist win when it came from a
  // draft — that's what the prescription says, whatever the pickers show.
  const createdCases = useCreatedCases();
  const followUpMatch: FollowUpMatch | null = useMemo(() => {
    if (selections.length !== 1 || !isDentureItem(selections[0].itemId)) return null;
    const sel = selections[0];
    return findFollowUpMatch(
      {
        patientName,
        practice: prefillDraft?.practice ?? (isLab ? (selectedLab?.name ?? CLINIC_PORTAL_PRACTICE) : CLINIC_PORTAL_PRACTICE),
        dentist: prefillDraft?.dentist ?? selectedDentist?.name ?? '',
        serviceName: CATALOG_ID_TO_SERVICE_NAME[sel.itemId] ?? getServiceDisplayName(sel),
      },
      sel.stages ?? [],
      [...createdCases, ...mockCases],
    );
  }, [selections, patientName, prefillDraft, isLab, selectedLab, selectedDentist, createdCases]);
  // The matched case can be ignored: "Create a new case" in the submit menu.
  const [submitMode, setSubmitMode] = useState<'append' | 'new'>('append');
  const [submitMenuOpen, setSubmitMenuOpen] = useState(false);
  const followUp: FollowUpMatch | null = submitMode === 'append' ? followUpMatch : null;
  // Past ("done elsewhere") stages come only from a prescription; manual entry has no old dates.
  const allowDoneElsewhere = !!prefillDraft;
  const activeDetailsService = activeDetailsId
    ? selections.find(s => s.itemId === activeDetailsId) ?? null
    : null;

  // Has the user filled any optional patient field? Drives the "X details
  // added" pill on the Patient card so they see what's stashed away.
  const patientExtrasCount = useMemo(() => {
    return [
      patientExtras.patientId, patientExtras.email,
      patientExtras.phoneNumber, patientExtras.dob, patientExtras.gender,
    ].filter(v => v && String(v).trim().length > 0).length;
  }, [patientExtras]);

  // Validation gate
  // A denture follow-up joins a case that already has its lab, so only the
  // patient and the service are needed.
  const canSubmit = patientName.trim().length > 0 && (!!labId || !!followUp) && selections.length > 0;

  // Teeth tapped on the aggregated chart before any service exists. They're
  // applied to the first service the user adds (teeth-first flow), so the
  // chart works both ways: service → teeth or teeth → service.
  const [pendingTeeth, setPendingTeeth] = useState<string[]>([]);

  function toggleChartTooth(code: string) {
    if (selections.length === 0) {
      setPendingTeeth(prev => prev.includes(code) ? prev.filter(t => t !== code) : [...prev, code]);
      return;
    }
    // With services present, route the tap to the service being edited, or
    // the most recently added one.
    const targetId = activeDetailsId ?? selections[selections.length - 1].itemId;
    setSelections(prev => prev.map(s => {
      if (s.itemId !== targetId) return s;
      const teeth = s.teeth ?? [];
      return { ...s, teeth: teeth.includes(code) ? teeth.filter(t => t !== code) : [...teeth, code] };
    }));
    clearAiMark(`service:${targetId}`);
  }

  function toggleService(itemId: string) {
    const exists = selections.some(s => s.itemId === itemId);
    if (exists) {
      setSelections(prev => prev.filter(s => s.itemId !== itemId));
      return;
    }
    // Teeth-first flow: teeth tapped on the chart before any service existed
    // attach to the first service added.
    const seedTeeth = selections.length === 0 && pendingTeeth.length > 0 ? pendingTeeth : undefined;
    // Delivery is per service now: a new service starts from the default date
    // (dentures date each stage instead).
    const seedDate = isDentureItem(itemId) ? {} : { requestedDelivery: deliveryDate };
    setSelections(prev => [...prev, { itemId, expanded: false, ...seedDate, ...(seedTeeth ? { teeth: seedTeeth } : {}) }]);
    if (seedTeeth) {
      setPendingTeeth([]);
      toast.success(`${seedTeeth.length} pre-selected ${seedTeeth.length === 1 ? 'tooth' : 'teeth'} applied to the service`);
    }
  }
  function updateService(itemId: string, patch: Partial<ServiceSelection>) {
    setSelections(prev => prev.map(s => s.itemId === itemId ? { ...s, ...patch } : s));
    // Every drawer edit funnels through here (extraction deliberately doesn't),
    // so a user edit of an AI-filled field clears its provenance marker.
    const cleared: string[] = [];
    if ('material' in patch) cleared.push(`service:${itemId}:material`);
    if ('shade' in patch) cleared.push(`service:${itemId}:shade`);
    if ('teeth' in patch) cleared.push(`service:${itemId}`);
    if (cleared.length) clearAiMark(...cleared);
  }
  function removeService(itemId: string) {
    setSelections(prev => prev.filter(s => s.itemId !== itemId));
    if (activeDetailsId === itemId) setActiveDetailsId(null);
    clearAiMark(`service:${itemId}`, `service:${itemId}:material`, `service:${itemId}:shade`);
  }

  // ── Instruction-extraction runner ──────────────────────────────────────────
  // Applies extracted entities fill-empty-only: user-entered values are never
  // overwritten, the textarea is never rewritten, nothing is ever submitted.
  function applyExtraction(text: string) {
    const ex = extractCaseEntities(text);
    preExtractSnapshotRef.current = {
      patientName, deliveryDate, orderType, selections: selections.map(s => ({ ...s })),
    };
    let filled = 0;
    const marks: Record<string, number> = {};

    if (ex.patientName && !patientName.trim()) {
      setPatientName(ex.patientName.value);
      marks.patientName = ex.patientName.confidence;
      filled++;
    }
    if (ex.deliveryISO && !deliveryTouchedRef.current) {
      setDeliveryDate(ex.deliveryISO.value);
      // The date lands on every non-denture service (dentures date per stage).
      setSelections(prev => prev.map(s => isDentureItem(s.itemId) ? s : { ...s, requestedDelivery: ex.deliveryISO!.value }));
      marks.delivery = ex.deliveryISO.confidence;
      filled++;
    }
    if (ex.orderType && !orderTypeTouchedRef.current && ex.orderType.value !== orderType) {
      setOrderType(ex.orderType.value);
      marks.orderType = ex.orderType.confidence;
      filled++;
    }

    // Service target: the extracted service, or — when only teeth/material/
    // shade were found — the single existing selection (ambiguous → skip).
    const targetId = ex.service?.itemId
      ?? (selections.length === 1 && (ex.teeth || ex.material || ex.shade) ? selections[0].itemId : undefined);
    if (targetId) {
      const existing = selections.find(s => s.itemId === targetId);
      const fillTeeth = ex.teeth && (existing ? (existing.teeth?.length ?? 0) === 0 : true);
      const fillMaterial = ex.material && (existing ? !existing.material : true);
      const fillShade = ex.shade && (existing ? !existing.shade : true);
      if (!existing) {
        setSelections(prev => [...prev, {
          itemId: targetId,
          expanded: false,
          sameForAllTeeth: true,
          ...(fillTeeth ? { teeth: ex.teeth!.codes } : {}),
          ...(fillMaterial ? { material: ex.material!.value } : {}),
          ...(fillShade ? { shade: ex.shade!.value } : {}),
        }]);
        marks[`service:${targetId}`] = ex.teeth && fillTeeth ? ex.teeth.confidence : ex.service!.confidence;
        filled++;
      } else if (fillTeeth || fillMaterial || fillShade) {
        // Direct setSelections (NOT updateService — that's the user-edit
        // choke point that clears markers).
        setSelections(prev => prev.map(s => s.itemId !== targetId ? s : {
          ...s,
          ...(fillTeeth ? { teeth: ex.teeth!.codes } : {}),
          ...(fillMaterial ? { material: ex.material!.value } : {}),
          ...(fillShade ? { shade: ex.shade!.value } : {}),
        }));
        if (fillTeeth) { marks[`service:${targetId}`] = ex.teeth!.confidence; filled++; }
      }
      if (fillMaterial) { marks[`service:${targetId}:material`] = ex.material!.confidence; filled++; }
      if (fillShade) { marks[`service:${targetId}:shade`] = ex.shade!.confidence; filled++; }
    }

    if (filled === 0) {
      preExtractSnapshotRef.current = null;
      toast.info('Nothing new to fill — details already set or not recognised.');
      return;
    }
    setAiFields(prev => ({ ...prev, ...marks }));
    setAiFilledCount(filled);
  }

  function runInstructionExtraction(trigger: 'blur' | 'button') {
    const text = caseInstructions.trim();
    if (!text || readingInstructions) return;   // also swallows blur→click double-fire
    if (trigger === 'blur' && text === lastParsedRef.current) return;
    lastParsedRef.current = text;
    setReadingInstructions(true);
    window.setTimeout(() => {
      setReadingInstructions(false);
      applyExtraction(text);
    }, 700);
  }

  function undoExtraction() {
    const snap = preExtractSnapshotRef.current;
    if (!snap) return;
    setPatientName(snap.patientName);
    setDeliveryDate(snap.deliveryDate);
    setOrderType(snap.orderType);
    setSelections(snap.selections);
    preExtractSnapshotRef.current = null;
    setAiFields({});
    setAiFilledCount(0);
    lastParsedRef.current = '';   // allow a later blur to re-run
    toast.info('Extraction undone — the form is back to how it was.');
  }

  // ── Rescan detection ───────────────────────────────────────────────────────
  // The case this form would produce, reduced to the attributes the matching
  // engine compares. Dates use the demo clock the Cases list runs on, so a
  // freshly created case sits inside the lookback window with the mock data.
  function buildCaseRecord(id: string): Case {
    const created = formatCaseDate(DEMO_TODAY);
    // A clinic's impressions-by-post case waits for the clinic to print and
    // ship it; it only becomes Submitted (at the lab) once dispatched.
    const initialStatus: Case['status'] = !isLab && caseSource === 'Impressions (By Post)' ? 'ready-for-dispatch' : 'submitted';
    // Dates are per service; a denture has none of its own — each stage
    // carries one instead.
    const serviceItems = selections.map((sel, i) => ({
      id: `${id}-s${i + 1}`,
      name: CATALOG_ID_TO_SERVICE_NAME[sel.itemId] ?? getServiceDisplayName(sel),
      status: initialStatus,
      deliveryDate: !isDentureItem(sel.itemId) && sel.requestedDelivery ? isoToCaseDate(sel.requestedDelivery) : null,
      stageDates: isDentureItem(sel.itemId)
        ? Object.fromEntries((sel.stages ?? []).map(s => [s, sel.stageDates?.[s] ? isoToCaseDate(sel.stageDates[s]) : null]))
        : undefined,
      doneElsewhere: isDentureItem(sel.itemId) ? sel.doneElsewhere : undefined,
      fdi: (sel.teeth ?? []).map(codeToFdiNumber).filter((n): n is number => n !== null),
      material: sel.material,
      shade: sel.shade,
      orderType,
      instructions: caseInstructions,
      scanFileCount: scanFileCount,
      attachmentCount: caseInstructionsFiles.length + caseSourceExtraFiles.length,
      stages: sel.stages,
    }));
    return {
      id,
      patientName: patientName.trim(),
      practice: isLab ? (selectedLab?.name ?? CLINIC_PORTAL_PRACTICE) : CLINIC_PORTAL_PRACTICE,
      dentist: selectedDentist?.name ?? '—',
      lab: isLab ? LAB_PORTAL_LAB : (selectedLab?.name ?? LAB_PORTAL_LAB),
      services: serviceItems.map(si => si.name),
      serviceItems,
      status: initialStatus,
      createdAt: created,
      updatedAt: created,
      requestedDelivery: earliestRequestedISO ? isoToCaseDate(earliestRequestedISO) : null,
      hasAlert: false,
      scanner: (caseSourceScanner || 'iTero') as Case['scanner'],
      source: caseSource === 'Via Scanner' ? 'scanner'
        : caseSource === 'Email' ? 'email'
        : caseSource === 'Impressions (By Post)' ? 'post'
        : 'manual',
      // An email draft keeps its email, so the case page can still say where
      // it came from; the submitter is recorded as its reviewer.
      emailPrescription: caseSource === 'Email' ? prefillDraft?.emailPrescription : undefined,
      createdBy: CURRENT_USER,
      createdBySide: isLab ? 'lab' : 'clinic',
    };
  }

  function rescanSubject(record: Case): RescanSubject {
    return {
      patientName: record.patientName,
      practice: record.practice,
      dentist: record.dentist,
      lab: record.lab,
      services: record.services,
      teeth: selections.flatMap(sel => sel.teeth ?? []),
      scanFileCount,
      createdAt: record.createdAt,
    };
  }

  // Pending submission held while the user decides on a potential rescan.
  const [rescanPrompt, setRescanPrompt] = useState<{ record: Case; matches: RescanMatch[] } | null>(null);

  function handleSubmit() {
    if (!canSubmit) {
      toast.error(`Add a patient name, pick a ${cpNoun}, and at least one service.`);
      return;
    }
    // Denture follow-up — add the new stages to the existing case. Stages it
    // already has are never ordered twice; nothing new means nothing to do.
    if (followUp) {
      if (followUp.toAdd.length === 0) {
        toast.info(`${followUp.case.id} already has ${followUp.duplicates.join(', ')} — no duplicate stage order created.`);
        return;
      }
      const sel = selections[0];
      addStageAppend({
        caseId: followUp.case.id,
        serviceName: followUp.serviceName,
        stages: followUp.toAdd,
        stageDates: Object.fromEntries(followUp.toAdd.map(s => [s, sel.stageDates?.[s] ? isoToCaseDate(sel.stageDates[s]) : null])),
        createdAt: formatCaseDate(DEMO_TODAY),
        fromId: prefillDraft?.id ?? 'Quick Create',
        by: CURRENT_USER,
      });
      discardSavedDraft();
      toast.success(`${followUp.toAdd.join(', ')} added to ${followUp.case.id} as a new stage order — no new case created.`);
      if (followUp.duplicates.length) {
        toast.info(`${followUp.duplicates.join(', ')} ${followUp.duplicates.length === 1 ? 'was' : 'were'} already on the case and ${followUp.duplicates.length === 1 ? 'was' : 'were'} skipped.`);
      }
      onSubmitted(followUp.case.id);
      return;
    }
    // Every new case is checked against recent cases before it's completed.
    // A hit pauses here for the user's decision — Smile Genius never
    // classifies a rescan on its own.
    const record = buildCaseRecord(nextCaseId());
    const matches = detectRescanMatches(rescanSubject(record), [...getCreatedCases(), ...mockCases]);
    if (matches.length > 0) {
      setRescanPrompt({ record, matches });
      return;
    }
    finalizeSubmission(record);
  }

  /**
   * Complete the submission. `rescanOf` is set when the user chose "Mark as
   * Rescan" — the created case is linked to the original, which writes the
   * relationship both case timelines read from.
   */
  function finalizeSubmission(record: Case, rescanOf?: RescanMatch) {
    addCreatedCase(record);
    if (rescanOf) {
      markAsRescan({
        rescanId: record.id,
        originalId: rescanOf.case.id,
        score: rescanOf.score,
        by: selectedDentist?.name ?? 'Case creator',
      });
    }
    // Successful submission — discard any pending draft and move on.
    discardSavedDraft();
    toast.success(
      rescanOf
        ? `${record.id} created and linked as a rescan of ${rescanOf.case.id}`
        : `Case created for ${patientName}`
    );
    // Offline lab: one last nudge that the case lives on the clinic's side —
    // the lab won't see it on the platform or move the status along.
    if (!isLab && selectedLab?.platformStatus) {
      toast.info(`${selectedLab.name} is an offline lab — send them the order form and update the case status from your side.`);
    }
    // ── Automated case scoring email — fires once scoring completes at
    // creation. Complete → never sends. Needs Review / Incomplete → sends the
    // category's selected template automatically, from the lab's CONNECTED
    // business email account. No connection → nothing is sent and the
    // "Connect Email" notice stays on the case instead.
    if (isLab && liveScore.applicable) {
      const category = categoryForTier(liveScore.tier);
      const dentistName = dentists.find(d => d.id === dentistId)?.name ?? 'the dentist';
      // Placeholder values shared by both channels — the message content
      // differs per channel, the case data behind it does not.
      const templateVars: Record<string, string> = {
        'Dentist Name': dentistName,
        'Patient Name': patientName || 'the patient',
        'Case ID': record.id,
        'Service Name': record.services[0] ?? 'the service',
        'Missing Items Summary': missingRequirements.length
          ? missingRequirements.map(m => `• ${m.label}`).join('\n')
          : '• (nothing outstanding)',
        'Case Link': `https://app.smilegenius.co.uk/cases/${record.id}`,
        'Lab Name': 'Smile Genius Lab',
      };

      if (category && scoringEmails.automation[category].enabled) {
        if (scoringEmails.connection.status === 'connected') {
          if (scoringEmails.sendMode === 'automatic') {
            const tpl = findTemplate(category, scoringEmails.automation[category].templateId, scoringEmails.customTemplates);
            recordEmail({
              caseId: record.id,
              trigger: 'automated',
              event: category,
              recipientName: dentistName,
              recipientAddress: scoringEmails.connection.email ?? MOCK_LAB_EMAIL,
              sender: scoringEmails.connection.email,
              subject: fillTemplateVars(tpl.subject, templateVars),
              body: fillTemplateVars(tpl.body, templateVars),
            });
            toast.info(`Case scored ${CATEGORY_META[category].label} — "${tpl.name}" sent automatically to ${dentistName} from ${scoringEmails.connection.email}.`);
          } else {
            // Manual mode — nothing sends by itself; nudge toward the case.
            toast.info(`Case scored ${CATEGORY_META[category].label} — manual sending is on, so email the dentist from the case's Conversation hub.`);
          }
        }
      }

      // ── Automated WhatsApp — the same trigger event and the same recipient
      // as the email above, sent from the lab's WhatsApp Business number using
      // the message configured for this outcome. The channel is independent of
      // the email connection: a lab can run WhatsApp with no mailbox linked.
      // Nothing sends while the WhatsApp setting is off; an attempt made while
      // the account is disconnected is recorded on the case as a failure.
      if (category && whatsappComms.automation[category].enabled && whatsappComms.enabled) {
        const tpl = findWhatsAppTemplate(category, whatsappComms.automation[category].templateId, whatsappComms.customTemplates);
        if (whatsappComms.sendMode === 'manual') {
          // Manual mode — nothing sends by itself; nudge toward the case, the
          // same way the email half above does.
          toast.info(`Case scored ${CATEGORY_META[category].label} — manual sending is on, so message the dentist from the case's Conversation hub.`);
        } else {
          const result = sendWhatsAppMessage({
            caseId: record.id,
            trigger: 'automated',
            event: category,
            recipientName: dentistName,
            recipientAddress: whatsappNumberFor(dentistName),
            body: fillTemplateVars(tpl.body, templateVars),
          });
          if (result.status === 'sent') {
            toast.info(`Case scored ${CATEGORY_META[category].label} — "${tpl.name}" sent automatically to ${dentistName} on WhatsApp from ${result.sender}.`);
          } else if (result.status === 'failed') {
            toast.error(`Automated WhatsApp message for ${record.id} could not be sent — ${whatsappBlockReason(whatsappComms) === 'disconnected' ? 'no WhatsApp Business account is connected' : 'WhatsApp is unavailable'}. The failure is recorded on the case.`);
          }
        }
      }
    }
    onSubmitted(record.id);
  }

  // Snapshot the current form state into localStorage. The next visit to
  // /clinic/cases/quick-new will rehydrate from this draft.
  function handleSaveDraft() {
    const savedAt = new Date().toISOString();
    persistDraft({
      patientName,
      patientExtras,
      labId,
      dentistId,
      orderType,
      deliveryDate,
      caseSource,
      caseSourceFiles,
      caseSourceExtraFiles,
      caseSourceScanner,
      caseSourceCourier,
      selections,
      caseInstructions,
      caseInstructionsFiles,
      savedAt,
    });
    setIsResumedDraft(true);
    setDraftSavedAt(savedAt);
    toast.success(
      patientName.trim()
        ? `Draft saved for ${patientName.trim()}`
        : 'Draft saved'
    );
  }

  // Discard the draft entirely — used by the "Clear draft" button when the
  // user is editing a restored draft and wants to start fresh.
  function handleDiscardDraft() {
    clearDraft();
    setIsResumedDraft(false);
    setDraftSavedAt(null);
    toast.info('Draft discarded — keep editing or cancel to leave.');
  }

  // Full-screen layout: the page is mounted in place of Layout (no sidebar
  // or top bar from the shell). We provide our own minimal top strip + a
  // horizontal flex so the email-source preview pane can sit on the left.
  const sourcePillTone =
    prefillDraft?.source === 'email'
      ? 'bg-[#EEF4FF] text-[#1565C0] border-[#BFDBFE]'
      : prefillDraft?.source === 'manual'
        ? 'bg-[#F3F3F5] text-[#5A5568] border-[#E0E0E6]'
        : 'bg-[#ECFEFF] text-[#0F766E] border-[#A5F3FC]';
  // Email cases that arrived with scanner exports surface the scanner brand
  // too — "Email · iTero" — so the origin reads at a glance.
  const emailHasScans = prefillDraft?.source === 'email'
    && (prefillDraft.serviceItems?.[0]?.scanFileCount ?? 0) > 0
    && !!prefillDraft.scanner;
  const sourcePillLabel =
    prefillDraft?.source === 'email' ? (emailHasScans ? `Email · ${prefillDraft.scanner}` : 'Email draft')
    : prefillDraft?.source === 'manual' ? 'Manual entry'
    : fromRequest ? `Lab Link · ${fromRequest.id}`
    : 'Quick create';
  const SourcePillIcon =
    prefillDraft?.source === 'email' ? Mail
    : prefillDraft?.source === 'manual' ? Pencil
    : Zap;

  // Shared by the header action buttons (small screens) and the left pane
  // tabs (md+): how many Case Source slot files are attached, and whether
  // this is an email-fetched draft.
  // iTero email cases are a special flow: the email is just the delivery
  // channel, so we never show the sender email — instead the pane shows the
  // iTero brand + "upload the scan zip" helper. Generic email flow excludes it.
  const isIteroEmail = prefillDraft?.source === 'email' && prefillDraft.scanner === 'iTero';
  const isEmailFlow = prefillDraft?.source === 'email' && !!prefillDraft.emailPrescription && !isIteroEmail;
  const scanFileCount = Object.values(caseSourceFiles).filter(Boolean).length;
  const has3DFiles = scanFileCount > 0;

  // ── Live case score ────────────────────────────────────────────────────────
  // Rebuilt from form state on every render so the pinned score strip tracks
  // the form as it's filled (unlike the old prefillDraft strip, which was a
  // one-shot snapshot of the incoming draft). Selections are translated back
  // to scoring service names — the config keys off those, not catalogue labels.
  const liveScore = scoreCase({
    id: 'draft',
    serviceItems: selections.map(sel => ({
      name: CATALOG_ID_TO_SERVICE_NAME[sel.itemId] ?? getServiceDisplayName(sel),
      fdi: sel.teeth ?? [],
      material: sel.material,
      shade: sel.shade,
      orderType,
      instructions: caseInstructions,
      scanFileCount,
      attachmentCount: caseInstructionsFiles.length + caseSourceExtraFiles.length,
      stages: sel.stages,
      // 11-Dec: stages are scored one by one — each needs its own date.
      stageDates: sel.stageDates,
      doneElsewhere: sel.doneElsewhere,
      deliveryDate: sel.requestedDelivery || null,
    })),
    requestedDelivery: earliestRequestedISO,
  } as any);

  // Missing requirements with their click targets. Case-level inputs (scans,
  // instructions, delivery…) dedupe across services; per-service fields keep
  // the service name in the label when more than one service is being scored.
  const scoredServiceCount = liveScore.services.filter(s => s.configured).length;
  // 11-Dec (user): grouped under headings — the whole case (scans, instructions,
  // delivery…) first, then each service, and a staged service by stage.
  const missingRequirements: { key: string; fieldId: string; serviceName: string; label: string; group: string; stage?: string }[] = [];
  {
    const seen = new Set<string>();
    const nice = (id: string, label: string) => (id.startsWith('scan_') && !/scan/i.test(label) ? `${label} scan` : label);
    const add = (svc: string, fld: { id: string; label: string }, stage?: string) => {
      const caseLevel = CASE_LEVEL_SCORE_FIELDS.has(fld.id);
      const key = caseLevel ? fld.id : `${svc}:${stage ?? ''}:${fld.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      missingRequirements.push({ key, fieldId: fld.id, serviceName: svc, label: nice(fld.id, fld.label),
        group: caseLevel ? 'Whole case' : svc, stage: caseLevel ? undefined : stage });
    };
    for (const svc of liveScore.services.filter(s => s.configured)) {
      if (svc.stages?.length) {
        for (const st of svc.stages) for (const fld of st.fields.filter(f => !f.filled)) add(svc.serviceName, fld, st.name);
      } else {
        for (const fld of svc.fields.filter(f => !f.filled)) add(svc.serviceName, fld);
      }
    }
    // Whole case first, then services in order.
    missingRequirements.sort((x, y) => (x.group === 'Whole case' ? 0 : 1) - (y.group === 'Whole case' ? 0 : 1));
  }
  void scoredServiceCount;

  // Clicking a missing requirement jumps to the field that fills it: inline
  // fields scroll into view + flash; fields living inside the Case Source
  // popup or a service's details drawer open that surface directly.
  // (Same ref + flash pattern as the invoice drawer's required-field list.)
  const scoreFieldRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [flashedField, setFlashedField] = useState<string | null>(null);
  // Click-popover on the heading score widget listing the missing requirements.
  const [scoreMenuOpen, setScoreMenuOpen] = useState(false);
  const flashField = (key: string) => {
    const el = scoreFieldRefs.current[key];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlashedField(key);
    setTimeout(() => setFlashedField(prev => (prev === key ? null : prev)), 1800);
  };
  const flashCls = (key: string) =>
    flashedField === key ? 'ring-2 ring-[#DC2626] rounded-lg animate-pulse' : '';
  const goToRequirement = (m: { fieldId: string; serviceName: string }) => {
    if (m.fieldId === 'delivery')  { flashField('delivery');  return; }
    if (m.fieldId === 'orderType') { flashField('orderType'); return; }
    if (m.fieldId === 'instructions' || m.fieldId === 'attachments') { flashField('instructions'); return; }
    // Upper / Lower / Bite Scan slots live inside the Case Source popup.
    if (m.fieldId.startsWith('scan')) { setCaseSourceOpen(true); return; }
    // Teeth / Material / Shade / Stages live inside the service's details drawer.
    const catalogId = SERVICE_NAME_TO_CATALOG_ID[m.serviceName];
    const sel = selections.find(s => s.itemId === catalogId);
    if (sel) setActiveDetailsId(sel.itemId);
  };

  // ── Edit from a dentist's reply ─────────────────────────────────────────────
  // The reply's changes live on the first service. Reading them back from the
  // form keeps the banner, the marks and the save in step with what the lab
  // edits by hand.
  const replyFormValues = (): ReplyFieldValues => {
    const sel = selections[0];
    return {
      teeth: (sel?.teeth ?? []).map(codeToFdiNumber).filter((n): n is number => n !== null).sort((a, b) => a - b),
      material: sel?.material ?? '',
      shade: sel?.shade ?? '',
      requestedDelivery: sel?.requestedDelivery ? isoToCaseDate(sel.requestedDelivery) : '',
    };
  };
  const sameReplyValue = (a: unknown, b: unknown) => {
    const norm = (v: unknown) => (v == null || v === '' || (Array.isArray(v) && !v.length) ? '' : JSON.stringify(v));
    return norm(a) === norm(b);
  };
  const replyKeys = editFromReply
    ? (Object.keys(editFromReply.proposed) as (keyof ReplyFieldValues)[]).filter(k => !sameReplyValue(editFromReply.proposed[k], editFromReply.current[k]))
    : [];
  const formNow = editFromReply ? replyFormValues() : null;
  const replyChanges = replyKeys.map(key => ({ key, usingReply: sameReplyValue(formNow?.[key], editFromReply!.proposed[key]) }));
  const setReplyField = (key: keyof ReplyFieldValues, v: ReplyFieldValues[keyof ReplyFieldValues]) => {
    setSelections(prev => prev.map((sel, i) => {
      if (i > 0) return sel;
      if (key === 'teeth') return { ...sel, teeth: ((v as number[] | undefined) ?? []).map(fdiNumberToCode).filter(Boolean) };
      if (key === 'requestedDelivery') return { ...sel, requestedDelivery: v ? caseDateToISO(v as string) : undefined };
      return { ...sel, [key]: (v as string) ?? '' };
    }));
  };
  const saveEditFromReply = () => {
    if (!editFromReply) return;
    const now = replyFormValues();
    const keys = (Object.keys(now) as (keyof ReplyFieldValues)[]).filter(k => !sameReplyValue(now[k], editFromReply.current[k]));
    if (keys.length === 0) { toast.info('No changes to save'); onCancel(); return; }
    editFromReply.onSave(Object.fromEntries(keys.map(k => [k, now[k]])) as ReplyFieldValues);
  };

  // Left-pane primary tab — exactly ONE of Order Form / iTero / Email / Add
  // Prescription, depending on how the case data arrives:
  //   • Case Source "Via Scanner" → live Order Form preview (no email here)
  //   • iTero email               → iTero brand + Upload Zip File (no email)
  //   • other email-fetched draft → the source email + prescription
  //   • manual / everything else  → upload card to auto-fetch the details
  // The 3D Model tab is always available next to it.
  const primaryTab = editFromReply
    ? { label: 'Dentist’s reply', icon: Mail, hint: 'The email the changes come from' }
    : fromRequest
    ? { label: 'What was sent', icon: Mail, hint: 'What the dentist sent through Lab Link' }
    : caseSource === 'Via Scanner'
    ? { label: 'Order Form',       icon: FileText,    hint: 'Preview the order form the lab will receive' }
    : isIteroEmail
      ? { label: 'iTero',            icon: IteroLogo,   hint: 'iTero scans received by email — upload the zip' }
    : isEmailFlow
      ? { label: 'Email',            icon: Mail,        hint: 'View the source email + prescription' }
      : { label: 'Add Prescription', icon: UploadCloud, hint: 'Add a prescription / order form manually to auto-fetch the details' };

  return (
    <div className="h-screen flex flex-col bg-[#F8F9FC] overflow-hidden">
      {/* ── Full-screen top bar ───────────────────────────────────────────
          Replaces the Layout's sidebar + top bar. Keeps a compact "Back to
          Cases" button on the left, a source-aware pill in the middle
          (Email draft / Manual entry / Quick create) and a Close button on
          the right. The pill makes the active flow legible at a glance so
          the user knows whether they're looking at an inbox-fetched case
          or starting fresh. */}
      <header className="flex-shrink-0 h-14 bg-white border-b border-[#E0E0E6] flex items-center justify-between px-3 sm:px-4 gap-3">
        <button
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#5A5568] hover:bg-[#F0EFF6] hover:text-[#030213] transition-colors"
          title={editFromReply ? 'Back to the case' : fromRequest ? 'Back to the request' : 'Back to Cases'}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{editFromReply ? 'Back to case' : fromRequest ? 'Back to request' : 'Back to Cases'}</span>
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-[#030213] truncate">{editFromReply ? 'Edit Case' : 'Create Case'}</h1>
          {editFromReply ? (
            <>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-[#ECFEFF] text-[#0F766E] border-[#A5F3FC]">
                <Pencil className="w-2.5 h-2.5" /> Quick edit
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]">
                <Mail className="w-2.5 h-2.5" /> From {editFromReply.dentist}’s reply
              </span>
            </>
          ) : (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${sourcePillTone}`}>
              <SourcePillIcon className="w-2.5 h-2.5" />
              {sourcePillLabel}
            </span>
          )}
        </div>
        <button
          onClick={onCancel}
          className="w-8 h-8 rounded-lg text-[#717182] hover:bg-[#F0EFF6] hover:text-[#030213] flex items-center justify-center transition-colors"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* ── Main split — same 380px left pane on every flow so the right
          column has a stable width. The pane is tabbed: the primary tab is
          flow-specific (source email for email drafts, live order form for
          scanner cases, an Add-Prescription upload card for manual entry —
          never more than one of those at a time) and "3D Model" is always
          available next to it. Hidden below md — small screens keep the
          header buttons + modals instead. ───────────────────────────── */}
      <div className="flex-1 flex overflow-hidden">
        {/* Collapsed rail — slim icon strip pinned at the left edge. Each
            icon expands the pane straight onto that tab. */}
        {paneCollapsed && (
          <aside className="hidden md:flex w-12 flex-shrink-0 bg-white border-r border-[#E0E0E6] flex-col items-center pt-2 pb-3 gap-1">
            <button
              onClick={() => setPaneCollapsed(false)}
              title="Expand preview panel"
              className="w-8 h-8 rounded-lg text-[#717182] hover:bg-[#F0EFF6] hover:text-[#030213] flex items-center justify-center transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            <div className="w-6 h-px bg-[#E0E0E6] my-1" />
            <button
              onClick={() => { setPreviewTab('primary'); setPaneCollapsed(false); }}
              title={primaryTab.hint}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                previewTab === 'primary' ? 'bg-[#EEF4FF] text-[#1565C0]' : 'text-[#5A5568] hover:bg-[#F8F9FC]'
              }`}
            >
              <primaryTab.icon className="w-4 h-4" />
            </button>
            <button
              onClick={() => { setPreviewTab('model'); setPaneCollapsed(false); }}
              title="View attached scan files in 3D"
              className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                previewTab === 'model' ? 'bg-[#EEF4FF] text-[#1565C0]' : 'text-[#5A5568] hover:bg-[#F8F9FC]'
              }`}
            >
              <Box className="w-4 h-4" />
              {scanFileCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#4D8EF7] text-white text-[8px] font-bold flex items-center justify-center">
                  {scanFileCount}
                </span>
              )}
            </button>
          </aside>
        )}
        {!paneCollapsed && (
        <aside className="hidden md:flex w-[380px] flex-shrink-0 bg-white border-r border-[#E0E0E6] flex-col overflow-hidden">
          {/* Tab strip */}
          <div className="flex-shrink-0 flex items-center gap-1 p-1.5 border-b border-[#E0E0E6]">
            {([
              { id: 'primary', label: primaryTab.label, icon: primaryTab.icon, hint: primaryTab.hint },
              { id: 'model',   label: '3D Model',       icon: Box,             hint: 'View attached scan files in 3D' },
            ] as const).map(t => {
              const TabIcon = t.icon;
              const active = previewTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setPreviewTab(t.id)}
                  title={t.hint}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors min-w-0 ${
                    active
                      ? 'bg-[#EEF4FF] text-[#1565C0] border-[#BFDBFE]'
                      : 'text-[#5A5568] border-transparent hover:bg-[#F8F9FC] hover:text-[#030213]'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{t.label}</span>
                  {t.id === 'model' && scanFileCount > 0 && (
                    <span className={`inline-flex items-center justify-center min-w-[15px] h-[15px] px-0.5 rounded-full text-[9px] font-bold flex-shrink-0 ${
                      active ? 'bg-white text-[#1565C0] border border-[#BFDBFE]' : 'bg-[#F3EEFF] text-[#5B21B6]'
                    }`}>
                      {scanFileCount}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              onClick={() => setPaneCollapsed(true)}
              title="Collapse preview panel"
              className="w-7 h-7 rounded-lg text-[#717182] hover:bg-[#F8F9FC] hover:text-[#030213] flex items-center justify-center flex-shrink-0 transition-colors"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          </div>
          {previewTab === 'primary' && editFromReply ? (
            <DentistReplyPane
              dentist={editFromReply.dentist}
              time={editFromReply.replyTime}
              body={editFromReply.replyBody}
              attachments={editFromReply.attachments}
              linkedIds={editFromReply.linkedIds}
              onPreview={editFromReply.onPreviewAttachment}
              onLink={editFromReply.onLinkAttachment}
              onUnlink={editFromReply.onUnlinkAttachment}
              earlier={editFromReply.earlier}
              later={editFromReply.later}
            />
          ) : previewTab === 'primary' && fromRequest ? (
            <RequestPane r={fromRequest} />
          ) : previewTab === 'primary' && (caseSource === 'Via Scanner' ? (
            <OrderFormPane
              patientName={patientName}
              patientExtras={patientExtras}
              lab={selectedLab}
              partyLabel={cpLabel}
              dentist={selectedDentist}
              orderType={orderType}
              deliveryDate={deliveryDate}
              caseSource={caseSource}
              caseSourceFiles={caseSourceFiles}
              caseSourceExtraFiles={caseSourceExtraFiles}
              caseSourceScanner={caseSourceScanner}
              caseSourceCourier={caseSourceCourier}
              selections={selections}
              notes={caseInstructions}
            />
          ) : isIteroEmail ? (
          <IteroUploadPane
            attachmentName={prefillDraft?.emailPrescription?.attachmentName}
            uploadedCount={scanFileCount}
            aiDescribe={{
              value: caseInstructions,
              onChange: setCaseInstructions,
              onFill: () => runInstructionExtraction('button'),
              filling: readingInstructions,
            }}
            onView3D={() => setPreviewTab('model')}
            onUploadZip={() => {
              // Mock the zip extraction — fill the scan slots so the 3D Model
              // tab and order form light up just like a real iTero import.
              setCaseSourceFiles({
                'Upper Arch': 'iTero_upper.stl',
                'Lower Arch': 'iTero_lower.stl',
                'Bite Scan':  'iTero_bite.stl',
              });
              toast.success('iTero zip uploaded — 3 scans extracted');
            }}
          />
        ) : prefillDraft?.source === 'email' && prefillDraft.emailPrescription ? (
          <EmailPreviewPane caseData={prefillDraft} />
        ) : (
          <PrescriptionUploadPane
            aiDescribe={{
              value: caseInstructions,
              onChange: setCaseInstructions,
              onFill: () => runInstructionExtraction('button'),
              filling: readingInstructions,
            }}
            onApply={(p) => {
              setPatientName(p.patientName);
              setCaseInstructions(p.instructions);
              // Find a matching service in the catalogue and seed the
              // selection with the detected teeth + material + shade so
              // the right column lights up just like an email-prefilled
              // case would.
              const itemId = SERVICE_NAME_TO_CATALOG_ID[p.serviceName];
              if (itemId) {
                const teeth = p.fdi
                  .map(fdiNumberToCode)
                  .filter(Boolean);
                setSelections([{
                  itemId,
                  teeth,
                  material: p.material,
                  shade: p.shade,
                  sameForAllTeeth: true,
                }]);
              }
              toast.success(`Form auto-filled from ${p.patientName}'s prescription`);
            }}
          />
        ))}
          {previewTab === 'model' && (
            <Model3DPane
              files={caseSourceFiles}
              onUploadScans={() => setCaseSourceOpen(true)}
            />
          )}
        </aside>
        )}
        <div className="flex-1 flex flex-col overflow-y-auto">
      <div className="flex-1 p-4 sm:p-6 lg:p-8 pb-28">
        {/* ── Page header ── compact title row with action buttons on the right.
            • Case Source picks the delivery method + attaches files.
            • View 3D Model / View Order Form only render below md — on md+
              those previews live in the left pane tabs. When scan files are
              attached the 3D button opens the viewer; when no scans yet it
              opens the Case Source popup so the user can upload first. */}
        {(() => {
          return (
            <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-[#030213] leading-tight">{editFromReply ? 'Edit Case' : 'Create Case'}</h1>
                <p className="text-[11px] text-[#717182] leading-tight">
                  {editFromReply ? 'Update the case details below.' : fromRequest ? 'Filled in from Lab Link. Check the details and add what’s missing.' : 'Fill the essentials — everything else has defaults.'}
                </p>
              </div>
              <div className="flex items-center gap-2 sm:flex-shrink-0 flex-wrap">
                {/* ── Live case score — recomputed from form state on every
                    keystroke. The chevron reveals the missing requirements;
                    clicking one jumps to (and flashes) the field that fills
                    it, or opens the drawer/popup that owns it. Before any
                    scoreable service is picked the widget shows a neutral
                    placeholder so the feature is discoverable from the start. ── */}
                {(() => {
                  if (!liveScore.applicable) {
                    return (
                      <div
                        title="The case score starts once you add a service — it tracks how complete the prescription is as you fill the form"
                        className="flex items-center gap-2 pl-3 pr-3 py-1.5 rounded-xl border bg-[#F8F9FC] border-[#E0E0E6]"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#717182]">Case score</span>
                        <ScoreBadge score={liveScore} size="xs" />
                        <span className="text-[11px] font-medium text-[#A0A0B0]">Add a service to start scoring</span>
                      </div>
                    );
                  }
                  const tint =
                    liveScore.band === 'green' ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                    : liveScore.band === 'amber' ? 'bg-[#FFF8E1] border-[#FDE68A]'
                    : 'bg-[#FEF2F2] border-[#FECACA]';
                  const tierCls =
                    liveScore.band === 'green' ? 'text-[#15803D]'
                    : liveScore.band === 'amber' ? 'text-[#B45309]'
                    : 'text-[#B91C1C]';
                  return (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => missingRequirements.length > 0 && setScoreMenuOpen(o => !o)}
                        title={missingRequirements.length > 0 ? 'Show missing requirements' : 'All requirements complete'}
                        className={`flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl border transition-colors ${tint} ${missingRequirements.length > 0 ? 'cursor-pointer hover:shadow-sm' : 'cursor-default'}`}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#717182]">Case score</span>
                        <ScoreBadge score={liveScore} size="xs" />
                        <span className={`text-[11px] font-semibold ${tierCls}`}>{liveScore.tierLabel}</span>
                        {missingRequirements.length > 0 ? (
                          <>
                            <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-white text-[9px] font-bold text-[#B45309] border border-[#FDE68A]">
                              {missingRequirements.length}
                            </span>
                            <ChevronDown className={`w-3 h-3 text-[#717182] transition-transform ${scoreMenuOpen ? 'rotate-180' : ''}`} />
                          </>
                        ) : (
                          <Check className="w-3 h-3 text-[#15803D]" strokeWidth={3} />
                        )}
                      </button>
                      {scoreMenuOpen && missingRequirements.length > 0 && (
                        <>
                          <span className="fixed inset-0 z-20" onClick={() => setScoreMenuOpen(false)} />
                          <div className="absolute top-full right-0 mt-1 z-30 w-64 rounded-lg border border-[#E0E0E6] bg-white shadow-lg p-2.5">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0] mb-1">Missing requirements</span>
                            <div className="max-h-[320px] overflow-y-auto -mx-1 px-1">
                              {missingRequirements.map((m, i) => {
                                const prev = missingRequirements[i - 1];
                                const newGroup = !prev || prev.group !== m.group;
                                const newStage = m.stage && (newGroup || prev?.stage !== m.stage);
                                return (
                                <Fragment key={m.key}>
                                {newGroup && (
                                  <span className={`flex items-center gap-1.5 px-1.5 pb-0.5 text-[10.5px] font-semibold text-[#030213] ${i ? 'mt-2 pt-2 border-t border-[#F0EFF6]' : ''}`}>
                                    {m.group}
                                    <span className="text-[10px] font-normal text-[#A0A0B0]">{missingRequirements.filter(x => x.group === m.group).length}</span>
                                  </span>
                                )}
                                {newStage && (
                                  <span className="block px-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A9A]">{m.stage}</span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => { setScoreMenuOpen(false); goToRequirement(m); }}
                                  title={`Jump to ${m.label}${m.stage ? ` (${m.stage})` : ''}`}
                                  className="group w-full flex items-center gap-1.5 px-1.5 py-1 rounded-md text-[11px] text-[#5A5568] hover:bg-[#FFF8E1] hover:text-[#92610A] text-left transition-colors"
                                >
                                  <span className="w-1 h-1 rounded-full bg-[#B45309] flex-shrink-0" />
                                  <span className="flex-1 truncate">{m.label}</span>
                                  <ChevronRight className="w-3 h-3 text-[#B45309] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                                </button>
                                </Fragment>
                                );
                              })}
                            </div>
                            <p className="mt-1.5 pt-1.5 border-t border-[#F0EFF6] text-[10px] text-[#A0A0B0]">
                              Click an item to jump to the field that fills it.
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
                <button
                  onClick={() => has3DFiles ? setModel3DOpen(true) : setCaseSourceOpen(true)}
                  className={`md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    has3DFiles
                      ? 'text-[#5B21B6] border-[#DDD6FE] bg-[#F3EEFF] hover:bg-[#E9D5FF] hover:border-[#A78BFA]'
                      : 'text-[#7C3AED] border-dashed border-[#C8D8FC] bg-white hover:border-[#4D8EF7] hover:bg-[#F5F8FF]'
                  }`}
                  title={has3DFiles ? 'View 3D model' : 'No scan files yet — click to upload'}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">View 3D Model</span>
                  <span className="sm:hidden">3D</span>
                  {has3DFiles ? (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-white text-[9px] font-bold text-[#5B21B6] border border-[#DDD6FE]">
                      {scanFileCount}
                    </span>
                  ) : (
                    <span className="ml-0.5 inline-flex items-center gap-0.5 text-[10px] font-medium text-[#A0A0B0]">
                      <Upload className="w-2.5 h-2.5" />
                      Upload
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setOrderFormOpen(true)}
                  className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1565C0] border border-[#BFDBFE] bg-[#EEF4FF] hover:bg-[#DBEAFE] hover:border-[#60A5FA] transition-colors"
                  title="Preview the order form the lab will receive"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">View Order Form</span>
                  <span className="sm:hidden">Form</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* ── Draft banner — shown when the page loaded a saved draft, so
            the user can tell they're resuming an in-progress case. Includes
            a Discard action to wipe the draft and start fresh. ── */}
        {isResumedDraft && (
          <div className="max-w-6xl mx-auto mb-3 flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-gradient-to-r from-[#EEF4FF] to-[#F3EEFF] border border-[#BFDBFE]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-lg bg-white border border-[#BFDBFE] flex items-center justify-center flex-shrink-0">
                <FileText className="w-3 h-3 text-[#1565C0]" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#030213] leading-tight">Editing saved draft</p>
                {draftSavedAt && (
                  <p className="text-[10px] text-[#717182] leading-tight truncate">
                    Last saved {new Date(draftSavedAt).toLocaleString('en-GB', {
                      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={handleDiscardDraft}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#C62828] border border-[#F9DCDC] bg-white hover:bg-[#FFEBEE] transition-colors flex-shrink-0"
              title="Discard the saved draft and reset the form"
            >
              <X className="w-3 h-3" />
              Discard draft
            </button>
          </div>
        )}

        {/* Small screens have no left pane, so what was sent opens here. */}
        {fromRequest && (
          <details className="md:hidden mb-3 bg-white border border-[#E0E0E6] rounded-xl">
            <summary className="px-4 py-3 text-sm font-semibold text-[#030213] cursor-pointer">What was sent · {fromRequest.files.length} {fromRequest.files.length === 1 ? 'file' : 'files'}</summary>
            <RequestPane r={fromRequest} />
          </details>
        )}

        {/* ── AI-review notice (email-made drafts only) — PM copy, red, same
            component on the case page and the list tag. ── */}
        {aiPrefilled && <AiReviewNotice className="max-w-6xl mx-auto mb-3" />}
        {editFromReply && replyChanges.length > 0 && (
          <div className="max-w-6xl mx-auto mb-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
              <Mail className="w-3.5 h-3.5" />
              {editFromReply.dentist}’s reply asks for {replyChanges.length} change{replyChanges.length === 1 ? '' : 's'}. They’re filled in below. Nothing on the case changes until you press Update.
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {replyChanges.map(c => (
                <span key={c.key} className={`inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-lg text-[11px] border ${c.usingReply ? 'bg-white border-[#FDE68A] text-[#5A5568]' : 'bg-[#F8F9FC] border-[#E0E0E6] text-[#A0A0B0]'}`}>
                  <span className="font-semibold text-[#030213]">{REPLY_FIELD_LABEL[c.key]}</span>
                  {c.usingReply
                    ? <>{formatReplyValue(c.key, editFromReply.current[c.key])} <ArrowRight className="w-3 h-3" /> <span className="font-semibold text-[#B45309]">{formatReplyValue(c.key, editFromReply.proposed[c.key])}</span></>
                    : <>kept as {formatReplyValue(c.key, editFromReply.current[c.key])}</>}
                  <button
                    type="button"
                    onClick={() => setReplyField(c.key, c.usingReply ? editFromReply.current[c.key] : editFromReply.proposed[c.key])}
                    className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-[#4D8EF7] hover:bg-[#EEF4FF]"
                  >
                    {c.usingReply ? 'Undo' : 'Use reply'}
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Offline-lab notice — appears the moment a Low Potential or
            Non-participating lab is picked and STAYS pinned to the top of
            the scroll area, so the offline handling is never out of sight
            while the clinic fills the rest of the form. ── */}
        {!isLab && selectedLab?.platformStatus && (
          <div className="sticky top-0 z-30 max-w-6xl mx-auto mb-3 -mt-1 pt-1 pb-1 bg-[#F8F9FC]">
            <OfflineLabNotice labName={selectedLab.name} status={selectedLab.platformStatus} />
          </div>
        )}

        {/* ── Connect-email notice — automated case scoring emails (lab).
            Appears as soon as this draft HAS a score and the lab has no
            business email connected: the automated Needs Review / Incomplete
            emails can't be sent without one. "Connect Email" deep-links to
            Settings → Case Scoring Emails; the notice keeps showing on scored
            cases until an account is connected. ── */}
        {isLab && liveScore.applicable && scoringEmails.connection.status !== 'connected' && (
          <div className="max-w-6xl mx-auto mb-3">
            {!editFromReply && <ConnectEmailNotice variant="compact" />}
          </div>
        )}

        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
          {/* ── LEFT COLUMN — main form. Uses flex+order so Patient+Lab
              renders first visually while Case Details stays second in
              source, without moving large JSX blocks. ── */}
          <div className="flex flex-col gap-4 min-w-0 lg:order-1">

          {/* ── Case Details — single card that holds EVERY top-of-form field
              (Patient · Lab · Dentist · Order Type · Delivery · Case Source)
              with consistent Mini labels + text-xs inputs so they all read
              at the same altitude. ── */}
          <div className="bg-white border border-[#E0E0E6] rounded-2xl p-4 order-1">
            <div className="flex items-center gap-1.5 mb-2.5">
              <span className="w-5 h-5 rounded-md bg-[#EEF4FF] text-[#4D8EF7] flex items-center justify-center">
                <User className="w-3 h-3" />
              </span>
              <h3 className="text-xs font-bold text-[#030213] uppercase tracking-wider">Case Details</h3>
            </div>
            {/* Row 1 — Patient + Lab (the headline who/where) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <Mini label="Patient" required accessory={
                aiPrefilled && patientName ? <AiSparkle label />
                : aiFields.patientName != null && patientName ? <AiSparkle label confidence={aiFields.patientName} />
                : undefined
              }>
                <PatientSearchSelect
                  trailing={csEnabled && csRec && patientName ? <MappingIcon mapping={csRec.patient} entity="Patient" /> : undefined}
                  value={patientName}
                  onChange={(v) => { setPatientName(v); clearAiMark('patientName'); }}
                  onPickExisting={(p) => {
                    setPatientName(p.name);
                    clearAiMark('patientName');
                    setPatientExtras({
                      patientId:    p.patientId,
                      email:        p.email,
                      phoneCountry: p.phoneCountry,
                      phoneNumber:  p.phoneNumber,
                      dob:          p.dob,
                      gender:       p.gender,
                    });
                    toast.success(`${p.name} loaded from records`);
                  }}
                />
                <button
                  onClick={() => setPatientDrawerOpen(true)}
                  className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4D8EF7] hover:text-[#1565C0]"
                >
                  <Plus className="w-2.5 h-2.5" />
                  {patientExtrasCount > 0
                    ? `Patient details added (${patientExtrasCount})`
                    : 'Add additional details'}
                </button>
              </Mini>
              <Mini label={cpLabel} required accessory={aiPrefilled && labId ? <AiSparkle label /> : undefined}>
                <LabSearchSelect
                  labs={labOptions}
                  selectedId={labId}
                  onSelect={setLabId}
                  noun={cpNoun}
                  favoritesKey={isLab ? 'cases.favoriteClinics' : 'cases.favoriteLabs'}
                  allowCreate={isLab}
                  onCreate={openAddClinic}
                />
                {isLab && (
                  selectedLab && String(selectedLab.id).startsWith('new-clinic-') ? (
                    <button
                      onClick={openEditClinic}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4D8EF7] hover:text-[#1565C0]"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                      Edit clinic details
                    </button>
                  ) : (
                    <button
                      onClick={() => openAddClinic('')}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#1A5C2A] hover:text-[#0F5132]"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      Add a new clinic
                    </button>
                  )
                )}
              </Mini>
            </div>
            {/* Row 2 — case-level metadata (Case Source moved to the header
                action bar at the top of the page). */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#F0EFF6]">
              <Mini label="Dentist" accessory={aiPrefilled && dentistId ? <AiSparkle label /> : undefined}>
                <DentistSearchSelect
                  trailing={csEnabled && csRec && dentistId ? <MappingIcon mapping={csRec.dentist} entity="Dentist" /> : undefined}
                  dentists={dentists}
                  value={dentistId}
                  onChange={setDentistId}
                  allowCreate={isLab}
                  onCreate={openAddDentist}
                />
                {isLab && labId && (
                  selectedDentist && String(selectedDentist.id).startsWith('new-dentist-') ? (
                    <button
                      onClick={openEditDentist}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4D8EF7] hover:text-[#1565C0]"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                      Edit dentist details
                    </button>
                  ) : (
                    <button
                      onClick={() => openAddDentist('')}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#1A5C2A] hover:text-[#0F5132]"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      Add a new dentist
                    </button>
                  )
                )}
              </Mini>
              <div ref={el => { scoreFieldRefs.current.orderType = el; }} className={`transition-all ${flashCls('orderType')}`}>
                <Mini label="Order Type" accessory={
                  aiFields.orderType != null ? <AiSparkle label confidence={aiFields.orderType} /> : undefined
                }>
                  <div className="relative">
                    <select
                      value={orderType}
                      onChange={(e) => { setOrderType(e.target.value); orderTypeTouchedRef.current = true; clearAiMark('orderType'); }}
                      className="w-full appearance-none px-2.5 py-1.5 pr-7 text-xs text-[#030213] border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
                    >
                      {ORDER_TYPES.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                    <ChevronDown className="w-3 h-3 text-[#A0A0B0] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </Mini>
              </div>
              {/* No case-level Delivery here any more — the requested
                  delivery date sits on each service (and on each stage of a
                  denture), in the Services card below. */}
            </div>
          </div>

          {/* ── Case Source — sits directly above the Services card so the
              delivery method + file uploads are picked before services.
              Styled as a dropdown trigger: greyed placeholder when unset,
              teal accent once a method is picked; a small count badge shows
              attached files. Click opens the method-picker popup. ── */}
          <div className="order-2 flex items-center justify-end gap-2 flex-wrap">
            {(() => {
              const fileCount = Object.values(caseSourceFiles).filter(Boolean).length + caseSourceExtraFiles.length;
              return (
                <button
                  onClick={() => setCaseSourceOpen(true)}
                  className={`inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 rounded-lg text-xs font-semibold transition-colors min-w-[160px] ${
                    caseSource
                      ? 'text-[#0F766E] border border-[#A5F3FC] bg-[#ECFEFF] hover:bg-[#CFFAFE] hover:border-[#67E8F9]'
                      : 'text-[#A0A0B0] border border-[#E0E0E6] bg-white hover:border-[#4D8EF7] hover:text-[#1565C0]'
                  }`}
                  title="Choose how the case data is delivered + attach files"
                >
                  <UploadCloud className={`w-3.5 h-3.5 flex-shrink-0 ${caseSource ? '' : 'text-[#A0A0B0]'}`} />
                  <span className={`flex-1 text-left truncate ${caseSource ? '' : 'font-medium italic'}`}>
                    {caseSource
                      ? (isIteroEmail
                          ? `Scanner · ${prefillDraft?.scanner ?? 'iTero'}`
                          : caseSource === 'Via Scanner' && caseSourceScanner
                            ? `Via Scanner · ${caseSourceScanner}`
                            : caseSource === 'Impressions (By Post)' && caseSourceCourier
                              ? `Impressions · ${caseSourceCourier}`
                              : caseSource)
                      : 'Case Source'}
                  </span>
                  {fileCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-white text-[9px] font-bold text-[#0F766E] border border-[#A5F3FC] flex-shrink-0">
                      {fileCount}
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                </button>
              );
            })()}
            {/* CareStack appointment — the same control as the cases-list
                column, sized like the picker beside it. Renders nothing while
                the group's integration is off. */}
            <CareStackDraftPanel
              caseLike={{
                id: prefillDraft?.id ?? 'CASE-NEW',
                patientName,
                practice: isLab ? (selectedLab?.name ?? CLINIC_PORTAL_PRACTICE) : CLINIC_PORTAL_PRACTICE,
                dentist: dentists.find(d => d.id === dentistId)?.name ?? '',
                lab: isLab ? 'Smile Genius Lab' : (selectedLab?.name ?? ''),
                services: selections.map(sel => CATALOG_ID_TO_SERVICE_NAME[sel.itemId] ?? getServiceDisplayName(sel)),
                createdAt: prefillDraft?.createdAt ?? '',
                requestedDelivery: earliestRequestedISO || null,
                status: 'draft',
                source: prefillDraft?.source,
                scanner: prefillDraft?.scanner,
              }}
            />
          </div>

          {/* ── Services — multi-select with cards. Card background uses the
              same soft pink→teal wash as the sidebar so the SERVICES surface
              feels like the focal panel of the form. ── */}
          <div
            ref={el => { scoreFieldRefs.current.delivery = el; }}
            className={`bg-gradient-to-br from-[#F7E2F8]/40 to-[#AEE3E6]/40 border border-[#E0E0E6] rounded-2xl p-4 order-3 transition-all ${flashCls('delivery')}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-5 h-5 rounded-md bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] text-white flex items-center justify-center">
                  <Stethoscope className="w-3 h-3" />
                </span>
                <h3 className="text-xs font-bold text-[#030213] uppercase tracking-wider">Services</h3>
                <span className="text-[#D4183D] text-[10px]">*</span>
                {selections.length > 0 && (
                  <span className="ml-1 text-[10px] font-bold text-[#5A5568] tabular-nums">
                    {selections.length} added
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {/* Inline create — the same Create Custom Service modal that
                    lives in Settings, so the case flow never breaks. */}
                <button
                  onClick={() => setCustomServiceModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#1565C0] bg-white/70 border border-[#C8D8FC] hover:border-[#4D8EF7] hover:bg-white transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Custom service
                </button>
                <button
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 transition-opacity"
                >
                  <Plus className="w-3 h-3" />
                  Add services
                </button>
              </div>
            </div>
            {selections.length === 0 ? (
              <button
                onClick={() => setPickerOpen(true)}
                className="w-full py-6 text-center rounded-lg border border-dashed border-[#D4CEE1] text-xs text-[#A0A0B0] hover:border-[#4D8EF7] hover:text-[#1565C0] transition-colors"
              >
                No services yet — click <span className="font-semibold">Add services</span> to pick from the catalogue.
              </button>
            ) : (
              <>
                {/* Hint banner — neutral grey, only appears when at least one
                    service still has no details. Details are optional, so
                    the tone is informational, not warning. */}
                {selections.some(s => !isSelectionComplete(s)) && (
                  <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5F8FF] border border-[#E8EAF6] text-[11px] text-[#5A5568]">
                    <Pencil className="w-3 h-3 text-[#4D8EF7]" />
                    <span><span className="font-semibold text-[#030213]">Tap any service card</span> below to add material, shade, and teeth.</span>
                  </div>
                )}
                {/* Service cards — full-width rows so each service's details
                    read at a glance. Complete = green tint + summary chips;
                    incomplete = amber tint + "Add details" call-out. */}
                <div className="space-y-2">
                  {selections.map((sel, idx) => {
                    const item = findServiceItem(sel.itemId);
                    if (!item) return null;
                    const hasDetails = isSelectionComplete(sel);
                    const partiallyFilled = !hasDetails && hasAnyData(sel);
                    const cat = getCategoryForItem(sel.itemId);
                    const displayName = getServiceDisplayName(sel);
                    const teethCount = sel.teeth?.length ?? 0;
                    const color = SERVICE_PALETTE[idx % SERVICE_PALETTE.length];
                    return (
                      <div
                        key={sel.itemId}
                        className="group rounded-xl border border-[#E8EAF6] bg-white hover:border-[#BFDBFE] hover:shadow-sm overflow-hidden transition-all"
                      >
                        {/* Top row — colored stripe + title + status + remove */}
                        <div className="flex items-stretch">
                          {/* Left colour band — matches the service's swatch in the legend */}
                          <div className="w-1 flex-shrink-0" style={{ background: color }} />
                          {/* Title block — title, requested delivery (non-denture),
                              Edit. The date sits outside the title button so the
                              input isn't nested in a button. */}
                          <div className="flex-1 flex flex-wrap items-center justify-end gap-x-2 pr-2.5 min-w-0 hover:bg-[#FAFBFF] transition-colors">
                          <button
                            onClick={() => setActiveDetailsId(sel.itemId)}
                            className="flex-1 basis-[160px] flex items-center gap-2 pl-2.5 py-2 text-left min-w-0"
                            title="Tap to edit material, shade, and teeth"
                          >
                            <span className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${
                              hasDetails
                                ? 'bg-gradient-to-br from-[#16A34A] to-[#0F766E] text-white'
                                : 'bg-[#EEF4FF] text-[#4D8EF7]'
                            }`}>
                              {hasDetails
                                ? <Check className="w-3 h-3" strokeWidth={3} />
                                : <Pencil className="w-3 h-3" strokeWidth={2.5} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs font-bold text-[#030213] truncate">{displayName}</p>
                                <span className="inline-flex items-center gap-0.5 px-1 py-0 rounded-full bg-[#F0EFF6] text-[9px] font-bold text-[#5A5568] uppercase tracking-wider">
                                  {cat}
                                </span>
                                {/* 11-Dec: this service's own score. */}
                                {liveScore.services[idx]?.configured && <ScoreBadge score={partScore(displayName, liveScore.services[idx])} size="xxs" />}
                                {aiPrefilled && hasDetails && <AiSparkle label title="Teeth, material & shade extracted from the prescription by AI — please review" />}
                                {editFromReply && sel === selections[0] && replyChanges.some(c => c.usingReply) && <FromReplyTag />}
                                {!aiPrefilled && aiFields[`service:${sel.itemId}`] != null && <AiSparkle label confidence={aiFields[`service:${sel.itemId}`]} />}
                              </div>
                              {hasDetails ? (
                                <p className="text-[10px] text-[#1A5C2A] font-medium mt-0.5 truncate">
                                  ✓ Configured · {isDentureItem(sel.itemId) ? archLabel(sel.teeth ?? []) : `${teethCount} ${teethCount === 1 ? 'tooth' : 'teeth'} selected`}
                                </p>
                              ) : partiallyFilled ? (
                                <p className="text-[10px] text-[#5A5568] font-medium mt-0.5 truncate">
                                  In progress · {teethCount > 0 ? `${isDentureItem(sel.itemId) ? archLabel(sel.teeth ?? []) : `${teethCount} ${teethCount === 1 ? 'tooth' : 'teeth'}`} · ` : ''}tap to finish
                                </p>
                              ) : (
                                <p className="text-[10px] text-[#717182] mt-0.5">
                                  <span className="font-semibold text-[#4D8EF7]">Add details</span>
                                  <span> — material, shade, and teeth</span>
                                </p>
                              )}
                            </div>
                          </button>
                          {/* Requested delivery — per service. A denture has no
                              service date: its stages are dated below. */}
                          {!isDentureItem(sel.itemId) && (
                            <label className="flex items-center gap-1.5 flex-shrink-0 py-1">
                              <span className="text-[10px] font-semibold text-[#5A5568] uppercase tracking-wider whitespace-nowrap">Delivery</span>
                              {aiFields.delivery != null && <AiSparkle label confidence={aiFields.delivery} />}
                              <input
                                type="date"
                                value={sel.requestedDelivery ?? ''}
                                aria-label={`${displayName} requested delivery date`}
                                onChange={(e) => { updateService(sel.itemId, { requestedDelivery: e.target.value }); deliveryTouchedRef.current = true; clearAiMark('delivery'); }}
                                className={`px-2 py-1 text-[11px] text-[#030213] border rounded-md bg-white outline-none focus:border-[#4D8EF7] ${sel.requestedDelivery ? 'border-[#E0E0E6]' : 'border-[#FCD34D]'}`}
                              />
                            </label>
                          )}
                          <button
                            onClick={() => setActiveDetailsId(sel.itemId)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#BFDBFE] bg-white text-[10px] font-semibold text-[#4D8EF7] group-hover:bg-[#EEF4FF] transition-colors flex-shrink-0"
                          >
                            <Pencil className="w-2.5 h-2.5" /> Edit
                          </button>
                          </div>
                          {/* Remove button — its own bordered zone */}
                          <div className="w-px bg-[#E8EAF6]" />
                          <button
                            onClick={() => setConfirmRemoveId(sel.itemId)}
                            className="px-2.5 flex items-center justify-center hover:bg-[#FFEBEE] hover:text-[#C62828] text-[#A0A0B0] transition-colors flex-shrink-0"
                            title="Remove service"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={2.5} />
                          </button>
                        </div>
                        {/* Denture — no service date: its stages are ticked
                            and dated right here on the card, one per row. */}
                        {/* Denture follow-up — the prescription matches a case
                            already on the platform: a slim strip on the card
                            says so, and that case's stages sit locked above
                            the new one in the same stage list. */}
                        {isDentureItem(sel.itemId) && followUp && <FollowUpStrip match={followUp} />}
                        {isDentureItem(sel.itemId) && (
                          <div className="pl-[18px] pr-3 py-2 border-t border-[#F0EFF6] bg-[#FCFCFE]">
                            <div className="flex items-center gap-2 mb-1.5">
                              <CalendarDays className="w-3 h-3 text-[#A0A0B0] flex-shrink-0" />
                              <span className="text-[10px] font-semibold text-[#5A5568] uppercase tracking-wider">Stages & delivery dates</span>
                            </div>
                            <StageDatePicker
                              compact
                              stages={sel.stages ?? []}
                              dates={sel.stageDates ?? {}}
                              doneElsewhere={sel.doneElsewhere}
                              allowDoneElsewhere={allowDoneElsewhere || (sel.doneElsewhere?.length ?? 0) > 0}
                              existing={followUp?.existing}
                              onChange={(stages, stageDates, doneElsewhere) => updateService(sel.itemId, { stages, stageDates, doneElsewhere })}
                            />
                            <StageScoreStrip service={liveScore.services[idx]} className="mt-2" />
                          </div>
                        )}
                        {/* Detail strip — small chips showing the spec at a
                            glance. Renders whenever the user has filled at
                            least one field (even partial selections), so
                            half-entered services still show what's there
                            instead of the "Add details" prompt. When
                            sameForAllTeeth === false the material + shade
                            chips collapse into a row per tooth. */}
                        {(hasDetails || partiallyFilled) && (() => {
                          const perTooth = sel.sameForAllTeeth === false && teethCount > 0;
                          // Chips that apply to the whole service regardless
                          // of per-tooth mode (brand, retainer, etc.).
                          const sideChips = (
                            <>
                              {sel.brand && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] text-[10px] font-semibold text-[#1A5C2A]">
                                  <span className="text-[#5A5568] font-normal">Brand:</span>
                                  {sel.brand}
                                </span>
                              )}
                              {sel.retainerType && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] text-[10px] font-semibold text-[#1A5C2A]">
                                  <span className="text-[#5A5568] font-normal">Type:</span>
                                  {sel.retainerType}
                                </span>
                              )}
                              {sel.applianceOption && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] text-[10px] font-semibold text-[#1A5C2A]">
                                  <span className="text-[#5A5568] font-normal">Option:</span>
                                  {sel.applianceOption}
                                </span>
                              )}
                            </>
                          );
                          if (perTooth) {
                            const sortedTeeth = (sel.teeth ?? []).slice().sort();
                            // Tint the rows + tooth pill with the service's
                            // palette colour so per-tooth specs visually
                            // belong to their parent service (matches the
                            // left band on the card + the legend swatch).
                            // 8-digit hex appends an alpha channel — 12 ≈ 7%
                            // for the row fill, 55 ≈ 33% for the border.
                            const rowBg     = `${color}12`;
                            const rowBorder = `${color}55`;
                            return (
                              <div className="px-2.5 pb-2 pt-0.5 ml-[8px] space-y-1">
                                {/* Per-tooth header — narrow column labels */}
                                <div className="grid grid-cols-[40px_1fr_1fr] gap-2 px-1.5 text-[9px] font-bold text-[#A0A0B0] uppercase tracking-wider">
                                  <span>Tooth</span>
                                  <span>Material</span>
                                  <span>Shade</span>
                                </div>
                                {sortedTeeth.map(code => {
                                  const pt = sel.perTooth?.[code];
                                  const mat = pt?.material || sel.material;
                                  const shade = pt?.shade || sel.shade;
                                  return (
                                    <div
                                      key={code}
                                      className="grid grid-cols-[40px_1fr_1fr] gap-2 items-center px-1.5 py-1 rounded-md border"
                                      style={{ background: rowBg, borderColor: rowBorder }}
                                    >
                                      <span
                                        className="inline-flex items-center justify-center px-1 py-0.5 rounded text-[10px] font-mono font-bold bg-white border"
                                        style={{ color, borderColor: rowBorder }}
                                      >
                                        {code}
                                      </span>
                                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#030213] min-w-0">
                                        <span className="truncate">{mat || <span className="text-[#A0A0B0] italic font-normal">—</span>}</span>
                                        {aiPrefilled && mat && <AiSparkle label />}
                                      </span>
                                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#030213] min-w-0">
                                        <span className="truncate">{shade || <span className="text-[#A0A0B0] italic font-normal">—</span>}</span>
                                        {aiPrefilled && shade && <AiSparkle label />}
                                      </span>
                                    </div>
                                  );
                                })}
                                {/* Other non-per-tooth chips, if any */}
                                {(sel.brand || sel.retainerType || sel.applianceOption || (sel.stages?.length ?? 0) > 0) && (
                                  <div className="flex flex-wrap items-center gap-1 pt-1">{sideChips}</div>
                                )}
                              </div>
                            );
                          }
                          // Single material+shade across all teeth — same
                          // row layout as the per-tooth grid (Teeth |
                          // Material | Shade) so the card reads
                          // consistently in both modes. Header + data row
                          // share one parent grid + `grid-cols-subgrid`
                          // on the row so the columns line up regardless
                          // of how wide the tooth-pill cell ends up being.
                          const sortedTeeth = (sel.teeth ?? []).slice().sort();
                          const rowBg     = `${color}12`;
                          const rowBorder = `${color}55`;
                          return (
                            <div className="px-2.5 pb-2 pt-0.5 ml-[8px] space-y-1">
                              <div className="grid grid-cols-[auto_1fr_1fr] gap-x-2 gap-y-1">
                                {/* Header row — column labels */}
                                <span className="px-1.5 text-[9px] font-bold text-[#A0A0B0] uppercase tracking-wider">{isDentureItem(sel.itemId) ? 'Arch' : 'Teeth'}</span>
                                <span className="text-[9px] font-bold text-[#A0A0B0] uppercase tracking-wider">Material</span>
                                <span className="text-[9px] font-bold text-[#A0A0B0] uppercase tracking-wider">Shade</span>
                                {/* Data row — spans the 3 parent cols with
                                    subgrid so its cells align to header. */}
                                {/* One row; a denture with both jaws stacks an Upper and a Lower pill in its first cell. */}
                                {[sortedTeeth].map((rowTeeth, rowIdx) => (
                                <div
                                  key={rowIdx}
                                  className="col-span-3 grid grid-cols-subgrid items-center px-1.5 py-1 rounded-md border"
                                  style={{ background: rowBg, borderColor: rowBorder }}
                                >
                                  <div className="flex flex-wrap items-center gap-1">
                                    {/* A denture reads as its arch, not tooth by tooth. */}
                                    {isDentureItem(sel.itemId) && rowTeeth.length > 0 ? (
                                      <div className="flex flex-col items-start gap-1">
                                        {(rowTeeth.some(t => isUpperTooth(t)) && rowTeeth.some(t => !isUpperTooth(t))
                                          ? ['Upper arch', 'Lower arch']
                                          : [archLabel(rowTeeth)]
                                        ).map(label => (
                                          <span
                                            key={label}
                                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-white border whitespace-nowrap"
                                            style={{ color, borderColor: rowBorder }}
                                          >
                                            {label}
                                          </span>
                                        ))}
                                      </div>
                                    ) : sortedTeeth.length > 0 ? [
                                      ...groupTeeth(sortedTeeth).arches.map(a => (
                                        <span
                                          key={a}
                                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-white border whitespace-nowrap"
                                          style={{ color, borderColor: rowBorder }}
                                        >
                                          {a}
                                        </span>
                                      )),
                                      ...groupTeeth(sortedTeeth).rest.map(code => (
                                      <span
                                        key={code}
                                        className="inline-flex items-center justify-center px-1 py-0.5 rounded text-[10px] font-mono font-bold bg-white border"
                                        style={{ color, borderColor: rowBorder }}
                                      >
                                        {code}
                                      </span>
                                    ))] : <span className="text-[#A0A0B0] italic text-[10px]">—</span>}
                                  </div>
                                  <span className="flex items-center gap-1 text-[10px] font-semibold text-[#030213] min-w-0">
                                    <span className="truncate">{sel.material || <span className="text-[#A0A0B0] italic font-normal">—</span>}</span>
                                    {aiPrefilled && sel.material && <AiSparkle label />}
                                    {editFromReply && sel === selections[0] && replyChanges.some(c => c.key === 'material' && c.usingReply) && <FromReplyTag />}
                                    {!aiPrefilled && sel.material && aiFields[`service:${sel.itemId}:material`] != null && <AiSparkle label confidence={aiFields[`service:${sel.itemId}:material`]} />}
                                  </span>
                                  <span className="flex items-center gap-1 text-[10px] font-semibold text-[#030213] min-w-0">
                                    <span className="truncate">{sel.shade || <span className="text-[#A0A0B0] italic font-normal">—</span>}</span>
                                    {aiPrefilled && sel.shade && <AiSparkle label />}
                                    {editFromReply && sel === selections[0] && replyChanges.some(c => c.key === 'shade' && c.usingReply) && <FromReplyTag />}
                                    {!aiPrefilled && sel.shade && aiFields[`service:${sel.itemId}:shade`] != null && <AiSparkle label confidence={aiFields[`service:${sel.itemId}:shade`]} />}
                                  </span>
                                </div>
                                ))}
                              </div>
                              {/* Other non-per-tooth chips, if any */}
                              {(sel.brand || sel.retainerType || sel.applianceOption || (sel.stages?.length ?? 0) > 0) && (
                                <div className="flex flex-wrap items-center gap-1 pt-1">{sideChips}</div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* ── Case Instructions — ONE shared note for the whole case.
              The same text is editable here and inside any service's details
              drawer ("Instructions for the lab"); switching services keeps it
              filled. File uploads are general supporting docs. ── */}
          <div
            ref={el => { scoreFieldRefs.current.instructions = el; }}
            className={`bg-white border border-[#E0E0E6] rounded-2xl p-4 order-4 transition-all ${flashCls('instructions')}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-[#EEF4FF] text-[#4D8EF7] flex items-center justify-center">
                  <FileText className="w-3 h-3" />
                </span>
                <h3 className="text-xs font-bold text-[#030213] uppercase tracking-wider">Case Instructions</h3>
                <span className="text-[10px] text-[#A0A0B0] italic">— optional</span>
                {aiPrefilled && caseInstructions.trim().length > 0 && <AiSparkle label title="Pulled from the prescription email by AI — please review" />}
              </div>
              {(caseInstructions.trim().length > 0 || caseInstructionsFiles.length > 0) && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#16A34A] uppercase tracking-wider">
                  <Check className="w-3 h-3" strokeWidth={3} />
                  Added
                </span>
              )}
            </div>
            {/* The "describe in plain language" explainer moved to the LEFT
                pane (above Upload prescription), where writing a sentence and
                uploading read as two clear ways to start. This textarea keeps
                the same extraction behaviour (blur / Read instructions). */}
            {/* Review strip — extraction never commits silently: it reports
                what it filled and offers Undo. Field edits don't dismiss it
                (the user is mid-review); Undo / × do. */}
            {aiFilledCount > 0 && (
              <div className="mb-2 flex items-center gap-2 px-3 py-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2]">
                <AiSparkle label title="" />
                <p className="flex-1 text-[11px] text-[#5A5568] leading-snug">
                  Filled <span className="font-bold text-[#030213]">{aiFilledCount} field{aiFilledCount === 1 ? '' : 's'}</span> from
                  your instructions — review before creating.
                </p>
                <button
                  type="button"
                  onClick={undoExtraction}
                  className="text-[10px] font-semibold text-[#DC2626] hover:underline flex-shrink-0"
                >
                  Undo
                </button>
                <button type="button" onClick={() => setAiFilledCount(0)} title="Dismiss" className="flex-shrink-0">
                  <X className="w-3 h-3 text-[#A0A0B0] hover:text-[#5A5568]" />
                </button>
              </div>
            )}
            {/* Plain instructions field — the AI plain-language fill lives in
                the LEFT pane ("Describe the case"); this box is simply the
                written instructions that go to the lab. Both stay in sync
                (same field), so text typed in either shows in both. */}
            <div className="relative mb-2">
              <textarea
                value={caseInstructions}
                onChange={(e) => setCaseInstructions(e.target.value)}
                rows={3}
                placeholder="Any specific instructions for the lab… (optional)"
                className="w-full px-3 py-2 text-xs text-[#030213] placeholder-[#A0A0B0] border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7] resize-none"
              />
            </div>
            {/* Upload zone — clicking adds a fake attachment for the demo.
                In production this would open the OS file picker. */}
            <button
              type="button"
              onClick={() => {
                setCaseInstructionsFiles(prev => [...prev, `attachment-${prev.length + 1}.pdf`]);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border-2 border-dashed border-[#C8D8FC] bg-white text-[#4D8EF7] hover:border-[#4D8EF7] hover:bg-[#F5F8FF] transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span className="text-[11px] font-semibold">Upload additional files</span>
              <span className="text-[10px] text-[#717182]">— photos, x-rays, references</span>
            </button>
            {caseInstructionsFiles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {caseInstructionsFiles.map((f, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#EEF4FF] border border-[#BFDBFE] text-[10px] font-semibold text-[#1565C0]">
                    <FileText className="w-3 h-3" />
                    {f}
                    <button
                      onClick={() => setCaseInstructionsFiles(prev => prev.filter((_, j) => j !== i))}
                      className="hover:text-[#C62828]"
                      title="Remove"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          </div>
          {/* ── RIGHT COLUMN — aggregated teeth map across all services ── */}
          <aside className="lg:order-2 lg:sticky lg:top-4 lg:self-start">
            <AggregatedTeethChart
              selections={selections}
              pendingTeeth={pendingTeeth}
              onToggleTooth={toggleChartTooth}
              onAddService={() => setPickerOpen(true)}
            />
          </aside>
        </div>
      </div>

      {/* Sticky footer — beefed up with a coloured top accent, upward shadow,
          and a big Create case CTA so the primary action stays visible
          without scrolling. */}
      <div className="sticky bottom-0 left-0 right-0 z-30 bg-white border-t-2 border-[#E8EAF6] shadow-[0_-8px_24px_-12px_rgba(77,142,247,0.18)]">
        {/* Thin gradient accent strip — gives the bar a clear "primary
            action lives here" visual. */}
        <div className="h-0.5 bg-gradient-to-r from-[#4D8EF7] via-[#A59DFF] to-[#4D8EF7]" />
        <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={onCancel}
              className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#F0EFF6] text-[#5A5568] hover:bg-[#E5E3ED] transition-colors"
            >
              Cancel
            </button>
            {/* A request has no draft: it waits in Lab Link until its case is created. */}
            {!editFromReply && !fromRequest && <button
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#5A5568] border border-[#E0E0E6] bg-white hover:bg-[#F8F9FC] hover:border-[#BFDBFE] hover:text-[#1565C0] transition-colors"
              title="Save the current form state so you can finish it later"
            >
              <FileText className="w-4 h-4" />
              Save as draft
            </button>}
          </div>
          <div className="flex items-center gap-4 ml-auto flex-wrap">
            {/* Status pills — each essential field gets its own coloured
                indicator. Green when done, grey when pending. Reads as a
                live to-do list at the bottom of the screen. */}
            <div className="hidden sm:flex items-center gap-1.5">
              {[
                { label: 'Patient',  done: !!patientName.trim() },
                { label: cpLabel,    done: !!labId },
                { label: 'Services', done: selections.length > 0 },
              ].map(s => (
                <span
                  key={s.label}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold border ${
                    s.done
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#1A5C2A]'
                      : 'bg-[#F8F9FC] border-[#E0E0E6] text-[#717182]'
                  }`}
                >
                  {s.done
                    ? <Check className="w-3 h-3" strokeWidth={3} />
                    : <span className="w-2.5 h-2.5 rounded-full border border-[#D4CEE1] bg-white" />}
                  {s.label}
                </span>
              ))}
            </div>
            <div className="relative flex items-center gap-2">
              {followUpMatch && (
                <span
                  tabIndex={0}
                  title={`A matching denture case (${followUpMatch.case.id}) already exists for this patient. Add the new stage(s) to it, or create a separate case instead.`}
                  className="text-[#A0A0B0] hover:text-[#4D8EF7] cursor-help"
                >
                  <Info className="w-4 h-4" />
                </span>
              )}
              <div className="flex items-stretch">
            {editFromReply ? (
              <button
                onClick={saveEditFromReply}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 shadow-[0_4px_12px_rgba(77,142,247,0.35)] transition-all"
              >
                <Check className="w-4 h-4" strokeWidth={3} />
                Update
              </button>
            ) : (
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              title={followUp ? `Add the new stages to ${followUp.case.id}` : canSubmit ? 'Submit this case' : 'Fill patient, lab, and at least one service to submit'}
              className={`inline-flex items-center gap-2 px-7 py-3 rounded-l-xl ${followUpMatch ? "" : "rounded-r-xl"} text-sm font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 shadow-[0_4px_12px_rgba(77,142,247,0.35)] transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none`}
            >
              {followUp ? <GitMerge className="w-4 h-4" /> : <Check className="w-4 h-4" strokeWidth={3} />}
              {followUp ? `Add to ${followUp.case.id}` : !isLab && caseSource === 'Impressions (By Post)' ? 'Ready for Dispatch' : 'Create case'}
            </button>
            )}

                {followUpMatch && (
                  <button
                    type="button"
                    onClick={() => setSubmitMenuOpen(o => !o)}
                    aria-label="More ways to submit"
                    aria-expanded={submitMenuOpen}
                    className="px-2.5 rounded-r-xl text-white bg-gradient-to-r from-[#8F9CF9] to-[#A59DFF] border-l border-white/30 hover:opacity-95 shadow-[0_4px_12px_rgba(77,142,247,0.35)]"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                )}
              </div>
              {followUpMatch && submitMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setSubmitMenuOpen(false)} />
                  <div className="absolute right-0 bottom-full mb-2 z-50 w-72 bg-white border border-[#E0E0E6] rounded-xl shadow-xl py-1">
                    {([
                      { mode: 'append' as const, icon: <GitMerge className="w-4 h-4" />, label: `Add to ${followUpMatch.case.id}`, hint: 'New stage order on the existing case' },
                      { mode: 'new' as const, icon: <Plus className="w-4 h-4" />, label: 'Create a new case', hint: 'Ignore the match and make a separate case' },
                    ]).map(o => (
                      <button
                        key={o.mode}
                        type="button"
                        onClick={() => { setSubmitMode(o.mode); setSubmitMenuOpen(false); }}
                        className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-[#F8F9FC]"
                      >
                        <span className="mt-0.5 text-[#4D8EF7]">{o.icon}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-semibold text-[#030213]">{o.label}</span>
                          <span className="block text-[11px] text-[#717182]">{o.hint}</span>
                        </span>
                        {submitMode === o.mode && <Check className="w-3.5 h-3.5 text-[#4D8EF7] mt-1" strokeWidth={3} />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
        </div> {/* end right scrollable column */}
      </div> {/* end horizontal flex */}

      {/* ── Patient extras drawer ── */}
      {patientDrawerOpen && (
        <PatientExtrasDrawer
          value={patientExtras}
          onChange={setPatientExtras}
          onClose={() => setPatientDrawerOpen(false)}
        />
      )}

      {/* ── Add / Edit clinic — reuses the group-portal Add Practice modal ── */}
      <AddPracticeModal
        isOpen={practiceModalOpen}
        onClose={() => { setPracticeModalOpen(false); setPracticeEditId(null); }}
        initialData={practiceInitial as any}
        defaultName={prefillName}
        onSubmit={handlePracticeSubmit}
      />

      {/* ── Add / Edit dentist — reuses the group-portal Add Staff modal ── */}
      <AddStaffModal
        isOpen={staffModalOpen}
        onClose={() => { setStaffModalOpen(false); setStaffEditId(null); }}
        practices={practicesForModal as any}
        defaultPracticeId={labId}
        lockPractice
        lockStaffType
        hideDraft
        mode={staffEditId ? 'edit' : 'add'}
        initialData={staffInitial as any}
        onSubmit={handleStaffSubmit}
      />

      {/* ── Combined service picker + details drawer ──
          One drawer with two panes: pick services on the left, fill in
          the active service's details (teeth chart, material, shade,
          category-specific fields) on the right. Opens from "+ Add
          services" and from clicking any service chip on the page. */}
      {(pickerOpen || activeDetailsId) && (
        <ServicePickerWithDetails
          selections={selections}
          followUp={followUp}
          allowDoneElsewhere={allowDoneElsewhere}
          initialActiveId={activeDetailsId}
          caseInstructions={caseInstructions}
          onCaseInstructionsChange={setCaseInstructions}
          onToggle={toggleService}
          onUpdate={updateService}
          onRemove={(itemId) => setConfirmRemoveId(itemId)}
          onClose={() => {
            setPickerOpen(false);
            setActiveDetailsId(null);
          }}
        />
      )}

      {/* ── Create Custom Service — page-level entry point ──
          Same modal as Settings → Custom Services. On save the service is
          added to the catalogue AND auto-selected for this case, so the
          user keeps building the case without a trip to Settings. */}
      <CreateCustomServiceModal
        isOpen={customServiceModalOpen}
        onClose={() => setCustomServiceModalOpen(false)}
        onCreated={(svc) => toggleService(svc.id)}
      />


      {/* ── Case Source popup ── method selector + optional file uploads ── */}
      {caseSourceOpen && (
        <CaseSourcePopup
          title={isLab ? 'Case Source' : 'Scan Source'}
          method={caseSource}
          files={caseSourceFiles}
          extraFiles={caseSourceExtraFiles}
          scanner={caseSourceScanner}
          courier={caseSourceCourier}
          onSave={(next) => {
            setCaseSource(next.method);
            setCaseSourceFiles(next.files);
            setCaseSourceExtras(next.extraFiles);
            // Drop the scanner brand when the user switches away from
            // "Via Scanner" so a stale brand label can't be saved.
            setCaseSourceScanner(next.method === 'Via Scanner' ? next.scanner : '');
            // Same idea for the courier when switching off Impressions.
            setCaseSourceCourier(next.method === 'Impressions (By Post)' ? next.courier : '');
            setCaseSourceOpen(false);
          }}
          onClose={() => setCaseSourceOpen(false)}
        />
      )}

      {/* ── 3D Model preview modal ── only meaningful when Via Scanner files
          have been attached. Renders the case's tooth model so the user can
          eyeball the scan before submitting. */}
      {model3DOpen && (
        <Model3DPreview
          files={caseSourceFiles}
          onClose={() => setModel3DOpen(false)}
        />
      )}

      {/* ── Order Form preview modal ── compiled snapshot of every field for
          the lab. Read-only; the user can close and continue editing or
          submit from the bottom footer. */}
      {orderFormOpen && (
        <OrderFormPreview
          patientName={patientName}
          patientExtras={patientExtras}
          lab={selectedLab}
          partyLabel={cpLabel}
          dentist={selectedDentist}
          orderType={orderType}
          deliveryDate={deliveryDate}
          caseSource={caseSource}
          caseSourceFiles={caseSourceFiles}
          caseSourceExtraFiles={caseSourceExtraFiles}
          caseSourceScanner={caseSourceScanner}
          caseSourceCourier={caseSourceCourier}
          selections={selections}
          notes={caseInstructions}
          onClose={() => setOrderFormOpen(false)}
        />
      )}

      {/* ── Confirm-remove modal ── the X on a service card and the Remove
          button in the drawer both funnel through here. Surfaces what's
          about to be lost (material / shade / teeth) so the click feels
          deliberate rather than instantly destructive. */}
      {confirmRemoveId && (
        <ConfirmRemoveServiceModal
          selection={selections.find(s => s.itemId === confirmRemoveId) ?? null}
          onCancel={() => setConfirmRemoveId(null)}
          onConfirm={() => {
            removeService(confirmRemoveId);
            setConfirmRemoveId(null);
          }}
        />
      )}

      {/* ── Potential rescan — shown BEFORE the case is completed. Either
          answer finishes the submission; only "Mark as Rescan" links it. ── */}
      {rescanPrompt && (
        <RescanDecisionModal
          matches={rescanPrompt.matches}
          onClose={() => setRescanPrompt(null)}
          onContinueAsNew={() => { const p = rescanPrompt; setRescanPrompt(null); finalizeSubmission(p.record); }}
          onMarkAsRescan={(match) => { const p = rescanPrompt; setRescanPrompt(null); finalizeSubmission(p.record, match); }}
        />
      )}
    </div>
  );
}

// ─── Confirm-remove service modal ────────────────────────────────────────────
// A destructive-action confirmation rendered through the page-level modal
// portal so it covers everything (including the picker drawer if it's open).
// Lists the bits of state that will be discarded — material, shade, teeth,
// notes — so the user doesn't lose half-entered data to a stray click.
function ConfirmRemoveServiceModal({ selection, onCancel, onConfirm }: {
  selection: ServiceSelection | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!selection) return null;
  const name = getServiceDisplayName(selection);
  const cat = getCategoryForItem(selection.itemId);
  const teethCount = selection.teeth?.length ?? 0;
  // Which fields actually have data the user would lose. Drives the bullet
  // list under the prompt — we only mention the fields that aren't empty
  // so a barely-touched service shows a short confirmation.
  const lostBits: string[] = [];
  if (teethCount > 0)            lostBits.push(`${teethCount} ${teethCount === 1 ? 'tooth' : 'teeth'} selected`);
  if (selection.material)        lostBits.push(`material (${selection.material})`);
  if (selection.shade)           lostBits.push(`shade (${selection.shade})`);
  if (selection.brand)           lostBits.push(`brand (${selection.brand})`);
  if (selection.abutmentMaterial) lostBits.push(`abutment (${selection.abutmentMaterial})`);
  if (selection.retainerType)    lostBits.push(`retainer (${selection.retainerType})`);
  if (selection.applianceOption) lostBits.push(`type (${selection.applianceOption})`);
  if ((selection.stages?.length ?? 0) > 0) lostBits.push(`${selection.stages!.length} stage${selection.stages!.length === 1 ? '' : 's'}`);
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onCancel} />
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header — red accent strip + warning icon */}
          <div className="flex items-start gap-3 px-5 pt-5 pb-3">
            <div className="w-10 h-10 rounded-full bg-[#FFEBEE] flex items-center justify-center flex-shrink-0">
              <X className="w-5 h-5 text-[#C62828]" strokeWidth={2.5} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-[#030213]">Remove "{name}"?</h3>
              <p className="text-xs text-[#5A5568] mt-0.5 capitalize">{cat} service</p>
            </div>
          </div>
          {/* Body — list of details that will be lost (if any) */}
          <div className="px-5 pb-4">
            {lostBits.length > 0 ? (
              <>
                <p className="text-xs text-[#5A5568] mb-2">
                  This will permanently discard:
                </p>
                <ul className="space-y-1">
                  {lostBits.map((bit) => (
                    <li key={bit} className="flex items-start gap-1.5 text-[11px] text-[#5A5568]">
                      <span className="text-[#C62828] mt-0.5">•</span>
                      <span className="capitalize">{bit}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-[#A0A0B0] italic mt-2">You can always add the service back from the catalogue, but its details won't come back.</p>
              </>
            ) : (
              <p className="text-xs text-[#5A5568]">
                No details have been entered yet, but you can also dismiss this if you tapped X by accident.
              </p>
            )}
          </div>
          {/* Footer — Cancel + destructive Remove */}
          <div className="flex items-center justify-end gap-2 px-5 py-3 bg-[#FAFBFF] border-t border-[#F0EFF6]">
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#5A5568] bg-white border border-[#E0E0E6] hover:bg-[#F0EFF6] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#C62828] hover:bg-[#B71C1C] transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2.5} />
              Remove service
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// ─── Patient extras drawer — optional patient details ────────────────────────
function PatientExtrasDrawer({ value, onChange, onClose }: {
  value: PatientExtras;
  onChange: (next: PatientExtras) => void;
  onClose: () => void;
}) {
  const set = <K extends keyof PatientExtras>(k: K, v: PatientExtras[K]) =>
    onChange({ ...value, [k]: v });
  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative ml-auto bg-white shadow-2xl w-full max-w-md flex flex-col animate-in slide-in-from-right duration-200">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6] flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EEF4FF] flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4 text-[#4D8EF7]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#030213]">Patient details</h3>
              <p className="text-[11px] text-[#717182]">Optional fields — fill what's available.</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <Mini label="Patient ID">
            <input
              type="text"
              value={value.patientId}
              onChange={(e) => set('patientId', e.target.value)}
              placeholder="e.g. PAT-2026-0118"
              className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
            />
          </Mini>
          <Mini label="Email">
            <input
              type="email"
              value={value.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="patient@example.com"
              className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
            />
          </Mini>
          <Mini label="Phone">
            <div className="flex gap-2">
              <select
                value={value.phoneCountry}
                onChange={(e) => set('phoneCountry', e.target.value)}
                className="px-2 py-2 text-sm border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7]"
              >
                {COUNTRY_CODES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="tel"
                value={value.phoneNumber}
                onChange={(e) => set('phoneNumber', e.target.value)}
                placeholder="Phone number"
                className="flex-1 px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
              />
            </div>
          </Mini>
          <Mini label="Date of birth">
            <input
              type="date"
              value={value.dob}
              onChange={(e) => set('dob', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
            />
          </Mini>
          <Mini label="Gender">
            <div className="relative">
              <select
                value={value.gender}
                onChange={(e) => set('gender', e.target.value as PatientExtras['gender'])}
                className="w-full appearance-none px-3 py-2 pr-9 text-sm border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
              >
                {GENDER_OPTIONS.map(g => (
                  <option key={g.value || 'none'} value={g.value}>{g.label}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#A0A0B0] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </Mini>
        </div>
        <div className="px-5 py-3 border-t border-[#F0EFF6] bg-[#F8F9FC] flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ─── Combined picker + details drawer ────────────────────────────────────────
// Two panes inside one wide drawer:
//   LEFT  — service catalogue (search, categories, items). Clicking an item
//           adds it to the case AND makes it the active detail target on
//           the right. Already-added items show a green "Added" badge and
//           clicking them re-selects them for editing.
//   RIGHT — active service's detail form (Material, Shade, Teeth, Notes,
//           plus the per-category extras). Mirrors the same fields as the
//           standalone ServiceDetailsDrawer.
function ServicePickerWithDetails({
  selections, initialActiveId,
  caseInstructions, onCaseInstructionsChange,
  onToggle, onUpdate, onRemove, onClose, followUp, allowDoneElsewhere,
}: {
  selections: ServiceSelection[];
  followUp?: FollowUpMatch | null;
  /** "Done elsewhere" is offered only when the case came from a prescription (email / AI), not manual entry. */
  allowDoneElsewhere?: boolean;
  initialActiveId: string | null;
  /** Shared case-level instructions — same text across every service. */
  caseInstructions: string;
  onCaseInstructionsChange: (v: string) => void;
  /** Add a service (or remove it if already added). */
  onToggle: (itemId: string) => void;
  /** Patch a selection's fields. */
  onUpdate: (itemId: string, patch: Partial<ServiceSelection>) => void;
  /** Remove a service entirely. */
  onRemove: (itemId: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  // Inline "Create Custom Service" — same modal as Settings → Custom Services.
  const [createOpen, setCreateOpen] = useState(false);
  const customServices = useCustomServices();
  // Active service in the right pane. Defaults to the explicitly-opened
  // chip's id (when the user tapped a chip on the page), then falls back
  // to the most recently added selection.
  const [activeId, setActiveId] = useState<string | null>(
    initialActiveId ?? selections[selections.length - 1]?.itemId ?? null
  );

  const selectedIds = selections.map(s => s.itemId);
  const activeSel = selections.find(s => s.itemId === activeId) ?? null;

  // If the active selection gets removed (page-level confirm modal), slide
  // focus to the next remaining selection so the right pane keeps something
  // useful in view instead of falling back to the empty placeholder.
  useEffect(() => {
    if (activeId && !selectedIds.includes(activeId)) {
      setActiveId(selections[selections.length - 1]?.itemId ?? null);
    }
  }, [activeId, selectedIds, selections]);

  const q = search.trim().toLowerCase();
  // Static catalogue + the user's own custom services as a trailing group.
  const allCats = useMemo(() => {
    if (customServices.length === 0) return SERVICE_CATEGORIES;
    return [
      ...SERVICE_CATEGORIES,
      { id: 'custom', label: 'Custom Services', items: customServices.map(s => ({ id: s.id, label: s.name })) },
    ];
  }, [customServices]);
  const filteredCats = useMemo(() => {
    if (!q) return allCats;
    return allCats
      .map(cat => ({ ...cat, items: cat.items.filter(i => i.label.toLowerCase().includes(q) || cat.label.toLowerCase().includes(q)) }))
      .filter(cat => cat.items.length > 0);
  }, [q, allCats]);

  function handlePick(itemId: string) {
    const exists = selectedIds.includes(itemId);
    if (!exists) onToggle(itemId);
    setActiveId(itemId);
  }

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative ml-auto bg-white shadow-2xl w-full max-w-5xl flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6] flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center flex-shrink-0">
              <Stethoscope className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#030213] truncate">Pick &amp; configure services</h3>
              <p className="text-[11px] text-[#717182] truncate">Tap a service on the left to add it, then fill its details on the right.</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body — 2 panes */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[320px_1fr] min-h-0">
          {/* ── LEFT PANE — catalogue ── */}
          <div className="flex flex-col border-r border-[#F0EFF6] min-h-0">
            <div className="px-4 py-3 border-b border-[#F0EFF6] flex-shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#A0A0B0] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search service…"
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#E0E0E6] rounded-md outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {filteredCats.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs text-[#A0A0B0] italic">No service matches "{search}".</p>
                  <button
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1565C0] border border-[#C8D8FC] bg-[#F5F8FF] hover:border-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
                  >
                    <Plus className="w-3 h-3" strokeWidth={2.5} />
                    Create "{search.trim()}" as a custom service
                  </button>
                </div>
              ) : filteredCats.map(cat => (
                <div key={cat.id}>
                  <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1.5 px-1">{cat.label}</p>
                  <div className="space-y-1">
                    {cat.items.map(item => {
                      const sel = selections.find(s => s.itemId === item.id);
                      const added = !!sel;
                      const isActive = activeId === item.id;
                      // For added Others, show the user-typed name (or the
                      // "(untitled)" hint when blank). Catalogue items that
                      // haven't been added always show their generic label.
                      const chipLabel = sel ? getServiceDisplayName(sel) : item.label;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handlePick(item.id)}
                          title={added ? 'Edit this service' : `Add ${item.label}`}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-gradient-to-r from-[#EEF4FF] to-[#F3EEFF] border border-[#4D8EF7] text-[#1565C0]'
                              : added
                                ? 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#1A5C2A] hover:border-[#86EFAC]'
                                : 'bg-white border border-[#E0E0E6] text-[#030213] hover:border-[#4D8EF7] hover:bg-[#F5F8FF]'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                            added ? 'border-[#BBF7D0] bg-white' : 'border-[#C8D8FC] bg-white'
                          }`}>
                            <ToothGlyph filled={added} />
                          </span>
                          <span className="flex-1 truncate">{chipLabel}</span>
                          {added
                            ? <Check className="w-3 h-3 text-[#16A34A] flex-shrink-0" strokeWidth={3} />
                            : <Plus className="w-3 h-3 text-[#A0A0B0] flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {/* Persistent inline-create entry point — a service missing from
                  the catalogue shouldn't force a detour to Settings. */}
              {filteredCats.length > 0 && (
                <button
                  onClick={() => setCreateOpen(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-semibold text-[#1565C0] border border-dashed border-[#C8D8FC] bg-white hover:border-[#4D8EF7] hover:bg-[#F5F8FF] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                  Create custom service
                </button>
              )}
            </div>
          </div>

          {/* ── RIGHT PANE — details for the active service ── */}
          <div className="flex flex-col min-h-0 bg-[#FAFBFF]">
            {activeSel ? (
              <ServiceDetailsBody
                selection={activeSel}
                followUp={followUp}
                allowDoneElsewhere={allowDoneElsewhere}
                caseInstructions={caseInstructions}
                onCaseInstructionsChange={onCaseInstructionsChange}
                onUpdate={(patch) => onUpdate(activeSel.itemId, patch)}
                onRemove={() => onRemove(activeSel.itemId)}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-[#F3EEFF] flex items-center justify-center mb-3">
                  <Stethoscope className="w-6 h-6 text-[#7C3AED]" />
                </div>
                <p className="text-sm font-semibold text-[#030213] mb-1">Pick a service to configure</p>
                <p className="text-xs text-[#717182] max-w-sm">
                  Tap any item on the left to add it. Its detail form (teeth, material, shade, and category-specific fields) appears here.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#F0EFF6] bg-[#F8F9FC] flex items-center justify-between flex-shrink-0">
          <span className="text-[11px] text-[#717182]">
            <span className="font-bold text-[#030213]">{selections.length}</span>
            {' '}service{selections.length === 1 ? '' : 's'} added so far
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>

      {/* Same Create Custom Service modal as Settings. On save the new
          service lands in the Custom Services group, is added to the case,
          and becomes the active service in the right pane. */}
      <CreateCustomServiceModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultName={search.trim()}
        onCreated={(svc) => {
          handlePick(svc.id);
          setSearch('');
        }}
      />
    </div>
    </ModalPortal>
  );
}

// ─── Nested implant brand picker ─────────────────────────────────────────────
// Drill-down accordion for the implant-abutment brand: Brand → System →
// Platform, one level at a time (e.g. Adin → Touareg → RP). Replaces the flat
// brand dropdown. The chosen leaf is stored on `selection.brand` as a single
// " · "-joined path string ("Adin · Touareg · RP") so every existing surface
// (chip summary, order-form preview) shows the full selection unchanged.
// Brands with no systems (catalog "Other") are a one-tap flat choice.
const BRAND_PATH_SEP = ' · ';
function NestedBrandPicker({ value, onChange }: {
  value?: string;
  onChange: (v: string) => void;
}) {
  const selectedPath = value ? value.split(BRAND_PATH_SEP) : [];
  // Auto-expand to the saved selection so re-opening lands on the chosen leaf.
  const [openBrand, setOpenBrand]   = useState<string | null>(selectedPath[0] ?? null);
  const [openSystem, setOpenSystem] = useState<string | null>(
    selectedPath[0] && selectedPath[1] ? `${selectedPath[0]}/${selectedPath[1]}` : null
  );
  // Dropdown open + floating-panel position. The panel renders in a portal at
  // <body> with `fixed` positioning anchored to the trigger, so it floats over
  // everything instead of being clipped by the drawer's overflow scroll.
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; maxH: number } | null>(null);

  const openPanel = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const spaceAbove = r.top;
    const desired = 340;
    // Drop below unless there's clearly more room above (e.g. trigger near the
    // bottom of the viewport) — then flip up.
    if (spaceBelow >= 220 || spaceBelow >= spaceAbove) {
      setPos({ top: r.bottom + 4, left: r.left, width: r.width, maxH: Math.min(desired, spaceBelow - 12) });
    } else {
      setPos({ bottom: window.innerHeight - r.top + 4, left: r.left, width: r.width, maxH: Math.min(desired, spaceAbove - 12) });
    }
    setOpen(true);
  };

  // Close on scroll (capture, so it catches the drawer's inner scroll) or
  // resize — the panel is anchored to a snapshot of the trigger's position, so
  // rather than chase it we just close, like a native <select>.
  useEffect(() => {
    if (!open) return;
    // Ignore scrolls that originate inside the panel's own list (it scrolls
    // internally when long) — only outer scrolls should dismiss it.
    const onScroll = (e: Event) => {
      if (panelRef.current && e.target instanceof Node && panelRef.current.contains(e.target)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const select = (path: string[]) => { onChange(path.join(BRAND_PATH_SEP)); setOpen(false); };
  const isSelected = (path: string[]) => value === path.join(BRAND_PATH_SEP);

  return (
    <>
      {/* Trigger — looks like a select; shows the chosen path or a placeholder */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openPanel())}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg bg-white hover:border-[#4D8EF7] focus:border-[#4D8EF7] outline-none transition-colors text-left"
      >
        <span className={`truncate ${value ? 'text-[#030213] font-medium' : 'text-[#A0A0B0]'}`}>
          {value || 'Select brand'}
        </span>
        <span className="flex items-center gap-1 flex-shrink-0">
          {value && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onChange(''); }}
              className="text-[#A0A0B0] hover:text-[#C62828]"
              title="Clear brand"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-[#A0A0B0] transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {/* Floating panel — portalled to <body>, fixed-positioned, above the modal */}
      {open && pos && (
        <ModalPortal>
          <div className="fixed inset-0 z-[300]" onClick={() => setOpen(false)}>
            <div
              ref={panelRef}
              onClick={(e) => e.stopPropagation()}
              style={{ position: 'fixed', top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxH }}
              className="bg-white border border-[#E0E0E6] rounded-lg shadow-[0_12px_32px_rgba(77,142,247,0.22)] overflow-y-auto divide-y divide-[#F0EFF6]"
            >
              {IMPLANT_BRAND_CATALOG.map(b => {
                const hasSystems = b.systems.length > 0;
                const brandOpen = openBrand === b.brand;
                const brandSelected = isSelected([b.brand]);
                return (
                  <div key={b.brand}>
                    {/* Level 1 — Brand */}
                    <button
                      type="button"
                      onClick={() => hasSystems ? setOpenBrand(brandOpen ? null : b.brand) : select([b.brand])}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                        brandSelected ? 'bg-[#F5F3FF] text-[#5B21B6]' : 'text-[#030213] hover:bg-[#F8F9FC]'
                      }`}
                    >
                      <span className="truncate">{b.brand}</span>
                      {hasSystems
                        ? <ChevronDown className={`w-4 h-4 text-[#A0A0B0] flex-shrink-0 transition-transform ${brandOpen ? '' : '-rotate-90'}`} />
                        : <ChevronRight className="w-4 h-4 text-[#A0A0B0] flex-shrink-0" />}
                    </button>
                    {/* Level 2 — System */}
                    {brandOpen && b.systems.map(sys => {
                      const hasPlatforms = sys.platforms.length > 0;
                      const sysKey = `${b.brand}/${sys.name}`;
                      const sysOpen = openSystem === sysKey;
                      const sysSelected = isSelected([b.brand, sys.name]);
                      return (
                        <div key={sys.name} className="bg-[#FAFBFF]">
                          <button
                            type="button"
                            onClick={() => hasPlatforms ? setOpenSystem(sysOpen ? null : sysKey) : select([b.brand, sys.name])}
                            className={`w-full flex items-center justify-between gap-2 pl-7 pr-3 py-2 text-left text-[13px] transition-colors ${
                              sysSelected ? 'text-[#5B21B6] font-semibold bg-[#F0EBFF]' : 'text-[#1565C0] hover:bg-[#EEF4FF]'
                            }`}
                          >
                            <span className="truncate">{sys.name}</span>
                            {hasPlatforms
                              ? <ChevronDown className={`w-3.5 h-3.5 text-[#A0A0B0] flex-shrink-0 transition-transform ${sysOpen ? '' : '-rotate-90'}`} />
                              : <ChevronRight className="w-3.5 h-3.5 text-[#A0A0B0] flex-shrink-0" />}
                          </button>
                          {/* Level 3 — Platform (leaf) */}
                          {sysOpen && sys.platforms.map(p => {
                            const leafSelected = isSelected([b.brand, sys.name, p]);
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={() => select([b.brand, sys.name, p])}
                                className={`w-full flex items-center justify-between gap-2 pl-12 pr-3 py-2 text-left text-[13px] transition-colors ${
                                  leafSelected ? 'bg-[#EEF4FF] text-[#1565C0] font-semibold' : 'text-[#5A5568] hover:bg-[#EEF4FF]'
                                }`}
                              >
                                <span className="truncate">{p}</span>
                                {leafSelected
                                  ? <Check className="w-3.5 h-3.5 text-[#4D8EF7] flex-shrink-0" strokeWidth={3} />
                                  : <ChevronRight className="w-3.5 h-3.5 text-[#D1D5DB] flex-shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}

// Compact labelled dropdown used across the aligner prescription. Mirrors the
// Occlusion Class/Side selects so the whole aligner block reads consistently.
function AlignerSelect({ label, value, options, placeholder = 'Select', onChange }: {
  label: string;
  value?: string;
  options: string[];
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="min-w-0">
      <label className="block text-[11px] font-semibold text-[#5A5568] mb-1">{label}</label>
      <div className="relative">
        <select
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none px-2.5 py-1.5 pr-7 text-xs border border-[#E0E0E6] rounded-md bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
        >
          <option value="">{placeholder}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <ChevronDown className="w-3 h-3 text-[#A0A0B0] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    </div>
  );
}

// ─── Clear Aligners prescription block ───────────────────────────────────────
// Replaces the generic Retainer-Type block when the orthodontics service is
// Clear Aligners. Captures the full aligner Rx: treatment setup, the per-issue
// corrections, soft-tissue assessment, occlusion, and free-text items. Shared
// by both the picker drawer and the standalone details drawer.
function AlignerSpecifics({ selection, onUpdate }: {
  selection: ServiceSelection;
  onUpdate: (patch: Partial<ServiceSelection>) => void;
}) {
  return (
    <CategoryBlock label="Aligner specifics" tint="blue" icon={<Stethoscope className="w-3 h-3" />}>
      {/* Treatment setup */}
      <div className="space-y-2.5">
        <AlignerSelect label="Aligner Duration" value={selection.alignerDuration} options={ALIGNER_DURATIONS} placeholder="Wear interval" onChange={(v) => onUpdate({ alignerDuration: v })} />
        <div className="grid grid-cols-3 gap-2">
          <AlignerSelect label="Phasing"    value={selection.phasing}    options={YES_NO} onChange={(v) => onUpdate({ phasing: v })} />
          <AlignerSelect label="IPR"        value={selection.ipr}        options={YES_NO} onChange={(v) => onUpdate({ ipr: v })} />
          <AlignerSelect label="Attachment" value={selection.attachment} options={YES_NO} onChange={(v) => onUpdate({ attachment: v })} />
        </div>
      </div>

      {/* Corrections */}
      <div>
        <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Corrections</p>
        <div className="grid grid-cols-2 gap-2">
          <AlignerSelect label="Incisal Edge Alignment" value={selection.incisalEdge} options={ALIGNER_INCISAL_EDGE} onChange={(v) => onUpdate({ incisalEdge: v })} />
          <AlignerSelect label="Crowding"  value={selection.crowding}  options={ALIGNER_CROWDING}  onChange={(v) => onUpdate({ crowding: v })} />
          <AlignerSelect label="Spacing"   value={selection.spacing}   options={ALIGNER_SPACING}   onChange={(v) => onUpdate({ spacing: v })} />
          <AlignerSelect label="Overjet"   value={selection.overjet}   options={ALIGNER_OVERJET}   onChange={(v) => onUpdate({ overjet: v })} />
          <AlignerSelect label="Overbite"  value={selection.overbite}  options={ALIGNER_OVERBITE}  onChange={(v) => onUpdate({ overbite: v })} />
          <AlignerSelect label="Openbite"  value={selection.openbite}  options={ALIGNER_OPENBITE}  onChange={(v) => onUpdate({ openbite: v })} />
          <AlignerSelect label="Crossbite" value={selection.crossbite} options={ALIGNER_CROSSBITE} onChange={(v) => onUpdate({ crossbite: v })} />
          <AlignerSelect label="Midline"   value={selection.midline}   options={ALIGNER_MIDLINE}   onChange={(v) => onUpdate({ midline: v })} />
        </div>
      </div>

      {/* Assessment */}
      <div>
        <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Assessment</p>
        <div className="grid grid-cols-2 gap-2">
          <AlignerSelect label="Biotype"        value={selection.biotype}      options={ALIGNER_BIOTYPE} onChange={(v) => onUpdate({ biotype: v })} />
          <AlignerSelect label="Miller's Class" value={selection.millersClass} options={MILLERS_CLASS}   onChange={(v) => onUpdate({ millersClass: v })} />
        </div>
      </div>

      {/* Occlusion — shared Angle's / Skeletal / Dental rows */}
      <div>
        <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Occlusion</p>
        <div className="space-y-3">
          <OcclusionRow label="Angle's Class" classValue={selection.anglesClass}  sideValue={selection.anglesSide}  onClassChange={(v) => onUpdate({ anglesClass: v })}  onSideChange={(v) => onUpdate({ anglesSide: v })} />
          <OcclusionRow label="Skeletal"      classValue={selection.skeletalClass} sideValue={selection.skeletalSide} onClassChange={(v) => onUpdate({ skeletalClass: v })} onSideChange={(v) => onUpdate({ skeletalSide: v })} />
          <OcclusionRow label="Dental"        classValue={selection.dentalClass}   sideValue={selection.dentalSide}   onClassChange={(v) => onUpdate({ dentalClass: v })}   onSideChange={(v) => onUpdate({ dentalSide: v })} />
        </div>
      </div>

      {/* Additional items */}
      <div>
        <label className="block text-[11px] font-semibold text-[#5A5568] mb-1">Additional Items</label>
        <textarea
          value={selection.alignerItems || ''}
          onChange={(e) => onUpdate({ alignerItems: e.target.value })}
          rows={2}
          placeholder="e.g. buttons, elastics, power ridges, bite ramps…"
          className="w-full px-2.5 py-2 text-xs text-[#030213] placeholder-[#A0A0B0] border border-[#E0E0E6] rounded-md outline-none focus:border-[#4D8EF7] resize-none"
        />
      </div>
    </CategoryBlock>
  );
}

// ─── Service details body — shared by both drawers ───────────────────────────
// The set of form fields that render for a single service selection. Used by
// the standalone ServiceDetailsDrawer + the right pane of
// ServicePickerWithDetails.
function ServiceDetailsBody({ selection, onUpdate, onRemove, caseInstructions, onCaseInstructionsChange, followUp, allowDoneElsewhere }: {
  selection: ServiceSelection;
  /** Denture follow-up match — its ordered stages show locked in the picker. */
  followUp?: FollowUpMatch | null;
  allowDoneElsewhere?: boolean;
  onUpdate: (patch: Partial<ServiceSelection>) => void;
  onRemove?: () => void;
  /** Shared case-level instructions — same value across all services. */
  caseInstructions: string;
  onCaseInstructionsChange: (v: string) => void;
}) {
  const item = findServiceItem(selection.itemId);
  const teeth = selection.teeth ?? [];
  const category    = getCategoryForItem(selection.itemId);
  const isBridge    = category === 'bridge';
  const isOrtho     = category === 'orthodontics';
  const isAligner   = selection.itemId === 'or-clear-aligners';
  const isDenture   = category === 'denture';
  const isAppliance = category === 'appliances';
  const isOther     = category === 'others';
  const showMaterialShade = !isOrtho && !isAppliance;
  const applianceConfig = isAppliance ? getApplianceConfig(selection.itemId) : null;
  const displayName = getServiceDisplayName(selection);
  return (
    <>
      {/* Breadcrumb header — name + category + remove */}
      <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-[#F0EFF6] flex-shrink-0 bg-white">
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">{category}</p>
          <h4 className="text-sm font-bold text-[#030213] truncate">{displayName}</h4>
        </div>
        {onRemove && (
          <button
            onClick={onRemove}
            title="Remove this service from the case"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#C62828] border border-[#F9DCDC] bg-white hover:bg-[#FFEBEE] transition-colors flex-shrink-0"
          >
            <X className="w-3 h-3" strokeWidth={2.5} />
            Remove
          </button>
        )}
      </div>
      {/* Body — 2-column layout. Teeth chart sits on the LEFT so it's the
          first thing the user sees and interacts with (tooth selection is
          step 1 of every service); the form fields scroll on the right. */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-[280px_1fr] overflow-hidden min-h-0">
      {/* ── Left column — teeth chart, the entry point of every service.
          Stays visible while the user scrolls the form on the right.
          Slightly wider than the form's category blocks so the chart can
          render at a readable size without crowding the FDI numbers.
          A denture covers a whole jaw: the chart switches to arch mode,
          where a click selects or clears the whole jaw. ── */}
      <div className="hidden md:flex flex-col border-r border-[#F0EFF6] bg-[#FAFBFF] p-3 overflow-y-auto">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">
            {isDenture ? `1. Arch${teeth.length ? ` (${archLabel(teeth)})` : ''}` : `1. Teeth (${teeth.length})`}
          </p>
          {teeth.length > 0 && (
            <button
              onClick={() => onUpdate({ teeth: [] })}
              className="text-[10px] text-[#717182] hover:text-[#C62828]"
            >
              Clear
            </button>
          )}
        </div>
        <div className="bg-white border border-[#E0E0E6] rounded-xl p-3 flex justify-center">
          {/* Width is viewport-aware: caps at 240px on tall screens, scales
              down to whatever (100vh − drawer chrome) can fit on shorter
              laptops so the chart never forces an internal scrollbar.
              Chrome offset (~250px) covers: drawer header (60) + footer
              (50) + column padding (24) + "1. TEETH" row (30) + chart
              inner padding (24) + 60px breathing room for browser chrome
              / OS taskbar / DPI quirks. The selected-teeth chip strip
              now lives on the right column above the form fields so the
              left column doesn't need to budget vh for it.
              0.589 ≈ 327/555 (FDI viewBox ratio). */}
          <InteractiveToothChart
            activeService={selection}
            width="min(240px, calc((100vh - 250px) * 0.589))"
            onArchToggle={isDenture ? (jaw) => onUpdate({ teeth: toggleArch(teeth, jaw) }) : undefined}
            onTeethSet={(next) => onUpdate({ teeth: next })}
            onToothToggle={(code) => {
              const next = teeth.includes(code) ? teeth.filter(c => c !== code) : [...teeth, code];
              onUpdate({ teeth: next });
            }}
          />
        </div>
      </div>

      {/* ── Right column — form fields. Pinned at the top: a strip showing
          which teeth are currently selected, so as the user fills in
          material / shade / notes they can see at a glance what those
          values apply to. Numbered "2." cue echoes the "1." on the chart. ── */}
      <div className="overflow-y-auto p-5 space-y-5">
        {/* Denture — stages and their dates come first, then the arch. */}
        {isDenture && (
          <>
            <Mini label="Stages & delivery dates">
              <StageDatePicker
                stages={selection.stages ?? []}
                dates={selection.stageDates ?? {}}
                doneElsewhere={selection.doneElsewhere}
                allowDoneElsewhere={allowDoneElsewhere || (selection.doneElsewhere?.length ?? 0) > 0}
                existing={followUp?.existing}
                onChange={(stages, stageDates, doneElsewhere) => onUpdate({ stages, stageDates, doneElsewhere })}
              />
            </Mini>
            {/* The arch is picked on the chart; phones have no chart column,
                so they get the same choice as buttons. */}
            <div className="md:hidden">
              <Mini label="Arch">
                <ArchPicker teeth={teeth} onChange={(next) => onUpdate({ teeth: next })} />
              </Mini>
            </div>
          </>
        )}
        {/* Selected-teeth summary strip — pinned to the top of the form. */}
        {!isDenture && <div className={`rounded-xl px-3 py-2 border ${
          teeth.length > 0
            ? 'bg-gradient-to-r from-[#EEF4FF] to-[#F3EEFF] border-[#BFDBFE]'
            : 'bg-[#FAFBFF] border-dashed border-[#E0E0E6]'
        }`}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">
              2. Selected Teeth ({teeth.length})
            </p>
            {teeth.length > 0 && (
              <button
                onClick={() => onUpdate({ teeth: [] })}
                className="text-[10px] text-[#717182] hover:text-[#C62828]"
              >
                Clear
              </button>
            )}
          </div>
          {teeth.length === 0 ? (
            <p className="text-[11px] text-[#A0A0B0] italic">
              Tap teeth on the chart at left — they'll appear here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {/* A full jaw collapses into one "Upper Arch" / "Lower Arch" chip. */}
              {(() => { const g = groupTeeth(teeth); return [
                ...g.arches.map(a => (
                  <span key={a} className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-[#1565C0] border border-[#BFDBFE]">{a}</span>
                )),
                ...g.rest.slice().sort().map(c => (
                  <span
                    key={c}
                    className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-white text-[#1565C0] border border-[#BFDBFE]"
                  >
                    {c}
                  </span>
                )),
              ]; })()}
            </div>
          )}
        </div>}
        {/* ── Requested delivery — per service. Dentures date each stage
            at the top of the form instead. ── */}
        {!isDenture && (
          <Mini label="Requested delivery date">
            <input
              type="date"
              value={selection.requestedDelivery ?? ''}
              onChange={(e) => onUpdate({ requestedDelivery: e.target.value })}
              className="w-full sm:w-[200px] px-3 py-2 text-sm text-[#030213] border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7]"
            />
          </Mini>
        )}

        {/* ── Others — custom service name (required) ── */}
        {isOther && (
          <Mini label="Service Name">
            <input
              type="text"
              value={selection.customServiceName || ''}
              onChange={(e) => onUpdate({ customServiceName: e.target.value })}
              placeholder="e.g. Periodontal Splint, Sleep Appliance…"
              className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
            />
          </Mini>
        )}

        {/* ── Generic Material + Shade — for categories that use them. The
            "Same for all teeth" toggle (default ON) collapses to one
            material + one shade for every selected tooth. Flipping it OFF
            reveals a per-tooth grid so each tooth can have its own. ── */}
        {showMaterialShade && (
          <MaterialShadeBlock selection={selection} onUpdate={onUpdate} />
        )}

        {/* Bridge specifics */}
        {isBridge && (
          <CategoryBlock label="Bridge specifics" tint="purple" icon={<FlaskConical className="w-3 h-3" />}>
            <Mini label="Brand">
              <NestedBrandPicker value={selection.brand} onChange={(v) => onUpdate({ brand: v })} />
            </Mini>
            <Mini label="Implant Abutment Material">
              <RadioGrid value={selection.abutmentMaterial} options={IMPLANT_ABUTMENT_MATERIALS} onChange={(v) => onUpdate({ abutmentMaterial: v })} />
            </Mini>
          </CategoryBlock>
        )}

        {/* Orthodontics specifics — Clear Aligners get the full aligner Rx;
            retainers keep the simpler Retainer Type + Occlusion block. */}
        {isOrtho && (isAligner ? (
          <AlignerSpecifics selection={selection} onUpdate={onUpdate} />
        ) : (
          <CategoryBlock label="Orthodontics specifics" tint="blue" icon={<Stethoscope className="w-3 h-3" />}>
            <Mini label="Retainer Type">
              <RadioGrid value={selection.retainerType} options={RETAINER_TYPES} onChange={(v) => onUpdate({ retainerType: v })} />
            </Mini>
            <div>
              <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Occlusion</p>
              <div className="space-y-3">
                <OcclusionRow label="Angle's Class" classValue={selection.anglesClass}  sideValue={selection.anglesSide}  onClassChange={(v) => onUpdate({ anglesClass: v })}  onSideChange={(v) => onUpdate({ anglesSide: v })} />
                <OcclusionRow label="Skeletal"      classValue={selection.skeletalClass} sideValue={selection.skeletalSide} onClassChange={(v) => onUpdate({ skeletalClass: v })} onSideChange={(v) => onUpdate({ skeletalSide: v })} />
                <OcclusionRow label="Dental"        classValue={selection.dentalClass}   sideValue={selection.dentalSide}   onClassChange={(v) => onUpdate({ dentalClass: v })}   onSideChange={(v) => onUpdate({ dentalSide: v })} />
              </div>
            </div>
          </CategoryBlock>
        ))}

        {/* Appliances specifics */}
        {isAppliance && applianceConfig && (
          <CategoryBlock label="Appliance specifics" tint="teal" icon={<Stethoscope className="w-3 h-3" />}>
            <Mini label={applianceConfig.label}>
              <RadioGrid value={selection.applianceOption} options={applianceConfig.options} onChange={(v) => onUpdate({ applianceOption: v })} />
            </Mini>
          </CategoryBlock>
        )}

        {/* ── Instructions — ONE shared note for the whole case. Bound to the
            page-level Case Instructions, so it stays filled when switching
            between services and mirrors the card outside the drawer. ── */}
        <Mini label="Instructions for the lab">
          <textarea
            value={caseInstructions}
            onChange={(e) => onCaseInstructionsChange(e.target.value)}
            rows={3}
            placeholder="e.g. shade matching, fit notes, patient sensitivities…"
            className="w-full px-3 py-2 text-sm text-[#030213] placeholder-[#A0A0B0] border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7] resize-none"
          />
          <p className="text-[10px] text-[#A0A0B0] mt-1">Shared across all services in this case.</p>
        </Mini>

      </div>
      </div>
    </>
  );
}

// ─── Per-service details drawer ──────────────────────────────────────────────
// Renders a different field set per category:
//   single-unit  → Material + Shade
//   bridge       → Material + Shade + Brand + Implant Abutment Material
//   orthodontics → Retainer Type + Occlusion (Angle's / Skeletal / Dental)
//   denture      → Material + Shade + Stage (multi-checkbox)
//   appliances   → per-item radio (Reservoirs / Type)
//   others       → free-text Service Name + Material + Shade
// Teeth chart + Notes are common to every category.
function ServiceDetailsDrawer({ selection, onUpdate, onClose }: {
  selection: ServiceSelection;
  onUpdate: (patch: Partial<ServiceSelection>) => void;
  onClose: () => void;
}) {
  const item = findServiceItem(selection.itemId);
  const teeth = selection.teeth ?? [];
  const category    = getCategoryForItem(selection.itemId);
  const isBridge    = category === 'bridge';
  const isOrtho     = category === 'orthodontics';
  const isAligner   = selection.itemId === 'or-clear-aligners';
  const isDenture   = category === 'denture';
  const isAppliance = category === 'appliances';
  const isOther     = category === 'others';
  const showMaterialShade = !isOrtho && !isAppliance;
  const applianceConfig = isAppliance ? getApplianceConfig(selection.itemId) : null;

  // Title — single source of truth for the service name. For Others the
  // typed name takes precedence; otherwise the catalogue label is used.
  const displayName = getServiceDisplayName(selection);

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative ml-auto bg-white shadow-2xl w-full max-w-xl flex flex-col animate-in slide-in-from-right duration-200">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6] flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center flex-shrink-0">
              <Stethoscope className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#030213] truncate">{displayName} details</h3>
              <p className="text-[11px] text-[#717182] capitalize">{category} · all fields optional</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* ── Teeth chart FIRST — tooth selection is step 1 of every
              service. Sits at the top so the user starts there and the
              rest of the form (material, shade, notes) follows. ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">
                1. Teeth ({teeth.length})
              </p>
              {teeth.length > 0 && (
                <button
                  onClick={() => onUpdate({ teeth: [] })}
                  className="text-[10px] text-[#717182] hover:text-[#C62828]"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="bg-white border border-[#E0E0E6] rounded-xl p-3 flex flex-col items-center justify-center">
              {/* Viewport-aware width so the chart never overflows on small
                  laptops. Caps at 260px on tall screens; chrome offset is a
                  bit larger because the Detailed drawer is single-column so
                  it stacks the form + chart vertically and they share vh. */}
              <InteractiveToothChart
                activeService={selection}
                width="min(260px, calc((100vh - 360px) * 0.589))"
                onTeethSet={(next) => onUpdate({ teeth: next })}
                onToothToggle={(code) => {
                  const next = teeth.includes(code) ? teeth.filter(c => c !== code) : [...teeth, code];
                  onUpdate({ teeth: next });
                }}
              />
            </div>
          </div>

          {/* ── Others — custom service name (required) ── */}
          {isOther && (
            <Mini label="Service Name">
              <input
                type="text"
                value={selection.customServiceName || ''}
                onChange={(e) => onUpdate({ customServiceName: e.target.value })}
                placeholder="e.g. Periodontal Splint, Sleep Appliance…"
                className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
              />
            </Mini>
          )}

          {/* ── Generic Material + Shade — for categories that use them ── */}
          {showMaterialShade && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Mini label="Material">
                <div className="relative">
                  <select
                    value={selection.material || ''}
                    onChange={(e) => onUpdate({ material: e.target.value })}
                    className="w-full appearance-none px-3 py-2 pr-9 text-sm border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
                  >
                    <option value="">Select material</option>
                    {MATERIAL_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#A0A0B0] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </Mini>
              <Mini label="Tooth Shade">
                <ShadeSelector
                  value={selection.shade}
                  onChange={(v) => onUpdate({ shade: v })}
                />
              </Mini>
            </div>
          )}

          {/* ── Bridge specifics ── */}
          {isBridge && (
            <CategoryBlock label="Bridge specifics" tint="purple" icon={<FlaskConical className="w-3 h-3" />}>
              <Mini label="Brand">
                <NestedBrandPicker value={selection.brand} onChange={(v) => onUpdate({ brand: v })} />
              </Mini>
              <Mini label="Implant Abutment Material">
                <RadioGrid
                  value={selection.abutmentMaterial}
                  options={IMPLANT_ABUTMENT_MATERIALS}
                  onChange={(v) => onUpdate({ abutmentMaterial: v })}
                />
              </Mini>
            </CategoryBlock>
          )}

          {/* ── Orthodontics specifics — aligner Rx vs retainer ── */}
          {isOrtho && (isAligner ? (
            <AlignerSpecifics selection={selection} onUpdate={onUpdate} />
          ) : (
            <CategoryBlock label="Orthodontics specifics" tint="blue" icon={<Stethoscope className="w-3 h-3" />}>
              <Mini label="Retainer Type">
                <RadioGrid
                  value={selection.retainerType}
                  options={RETAINER_TYPES}
                  onChange={(v) => onUpdate({ retainerType: v })}
                />
              </Mini>
              <div>
                <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Occlusion</p>
                <div className="space-y-3">
                  <OcclusionRow
                    label="Angle's Class"
                    classValue={selection.anglesClass}
                    sideValue={selection.anglesSide}
                    onClassChange={(v) => onUpdate({ anglesClass: v })}
                    onSideChange={(v) => onUpdate({ anglesSide: v })}
                  />
                  <OcclusionRow
                    label="Skeletal"
                    classValue={selection.skeletalClass}
                    sideValue={selection.skeletalSide}
                    onClassChange={(v) => onUpdate({ skeletalClass: v })}
                    onSideChange={(v) => onUpdate({ skeletalSide: v })}
                  />
                  <OcclusionRow
                    label="Dental"
                    classValue={selection.dentalClass}
                    sideValue={selection.dentalSide}
                    onClassChange={(v) => onUpdate({ dentalClass: v })}
                    onSideChange={(v) => onUpdate({ dentalSide: v })}
                  />
                </div>
              </div>
            </CategoryBlock>
          ))}

          {/* ── Denture specifics ── multi-select Stage ── */}
          {isDenture && (
            <CategoryBlock label="Denture specifics" tint="amber" icon={<Stethoscope className="w-3 h-3" />}>
              <Mini label="Stage">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DENTURE_STAGES.map(stage => {
                    const isActive = (selection.stages ?? []).includes(stage);
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => {
                          const current = selection.stages ?? [];
                          const next = isActive ? current.filter(s => s !== stage) : [...current, stage];
                          onUpdate({ stages: next });
                        }}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-colors ${
                          isActive
                            ? 'border-[#4D8EF7] bg-[#EEF4FF] text-[#1565C0] font-semibold'
                            : 'border-[#E0E0E6] bg-white text-[#5A5568] hover:border-[#BFDBFE] hover:bg-[#F5F8FF]'
                        }`}
                      >
                        <span className="truncate">{stage}</span>
                        <span className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          isActive ? 'border-[#4D8EF7] bg-[#4D8EF7]' : 'border-[#D1D5DB] bg-white'
                        }`}>
                          {isActive && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Mini>
            </CategoryBlock>
          )}

          {/* ── Appliances specifics ── per-item radio ── */}
          {isAppliance && applianceConfig && (
            <CategoryBlock label="Appliance specifics" tint="teal" icon={<Stethoscope className="w-3 h-3" />}>
              <Mini label={applianceConfig.label}>
                <RadioGrid
                  value={selection.applianceOption}
                  options={applianceConfig.options}
                  onChange={(v) => onUpdate({ applianceOption: v })}
                />
              </Mini>
            </CategoryBlock>
          )}
        </div>
        <div className="px-5 py-3 border-t border-[#F0EFF6] bg-[#F8F9FC] flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ─── Case Source popup ──────────────────────────────────────────────────────
// Centered modal (not a side drawer) because the file-upload grid + drop
// zone read better as a horizontal layout. Modal stays in a local draft
// state until the user clicks Save — that way Cancel truly discards the
// in-progress edits.
function CaseSourcePopup({
  method, files, extraFiles, scanner, courier, title = 'Case Source', onSave, onClose,
}: {
  title?: string;
  method: string;
  files: Record<string, string | null>;
  extraFiles: string[];
  scanner: string;
  courier: string;
  onSave: (next: { method: string; files: Record<string, string | null>; extraFiles: string[]; scanner: string; courier: string }) => void;
  onClose: () => void;
}) {
  // Local draft state — committed on Save, discarded on Cancel.
  const [draftMethod, setDraftMethod]       = useState(method);
  const [draftFiles, setDraftFiles]         = useState<Record<string, string | null>>(files);
  const [draftExtras, setDraftExtras]       = useState<string[]>(extraFiles);
  // Slot confidence + pending-review queue for the bulk upload flow. After
  // a bulk pick, each filename runs through `matchScanFile` — high
  // confidence matches drop straight into the named slots (and we record
  // 'auto' here so we can show a ✓ badge); ambiguous filenames go into
  // `pendingReview` so the user picks a slot manually.
  const [slotConfidence, setSlotConfidence] = useState<Record<string, 'auto' | 'manual'>>({});
  const [pendingReview, setPendingReview]   = useState<Array<{
    id: string;
    name: string;
    suggested: string | null;
    assigned: string | null;
  }>>([]);
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  // Scanner brand picker — only meaningful when method === 'Via Scanner'.
  // Two pieces of state: which row of the dropdown is selected (a brand
  // name OR the literal 'Other' sentinel) + the typed-in custom name used
  // when the user picks 'Other'. We rehydrate from the incoming `scanner`
  // prop so the popup remembers what was previously saved.
  const isKnownBrand = SCANNER_BRANDS.includes(scanner);
  const [draftScannerChoice, setDraftScannerChoice] = useState<string>(
    scanner ? (isKnownBrand ? scanner : 'Other') : ''
  );
  const [draftScannerOther, setDraftScannerOther]   = useState<string>(
    scanner && !isKnownBrand ? scanner : ''
  );
  // Resolves to the value that flows to the parent on save.
  const resolvedScanner =
    draftScannerChoice === 'Other'
      ? draftScannerOther.trim()
      : draftScannerChoice;
  // Courier picker — mirrors the scanner picker, but only shows when the
  // method is "Impressions (By Post)". Same Other-with-free-text pattern.
  const isKnownCourier = IMPRESSION_COURIERS.includes(courier);
  const [draftCourierChoice, setDraftCourierChoice] = useState<string>(
    courier ? (isKnownCourier ? courier : 'Other') : ''
  );
  const [draftCourierOther, setDraftCourierOther]   = useState<string>(
    courier && !isKnownCourier ? courier : ''
  );
  const resolvedCourier =
    draftCourierChoice === 'Other'
      ? draftCourierOther.trim()
      : draftCourierChoice;

  // Mock "upload" — toggle the slot between filled and empty. In production
  // this would open the OS file picker; for the prototype we generate a
  // deterministic fake filename so the UI reads as filled.
  const toggleSlot = (slot: string) => {
    setDraftFiles(prev => ({
      ...prev,
      [slot]: prev[slot] ? null : `${slot.toLowerCase().replace(/\s+/g, '-')}.stl`,
    }));
  };
  const addExtra = () => {
    setDraftExtras(prev => [...prev, `attachment-${prev.length + 1}.pdf`]);
  };
  const removeExtra = (idx: number) => {
    setDraftExtras(prev => prev.filter((_, i) => i !== idx));
  };

  // Bulk file handler — opens the OS picker, then routes each picked file to
  // a slot based on filename keywords. Unambiguous matches drop straight in;
  // the rest land in `pendingReview` for the user to slot manually.
  const handleBulkFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    // Start from current state; track what's been claimed THIS round so a
    // second "Upper" file doesn't overwrite the first — it slides to
    // pending instead.
    const nextFiles: Record<string, string | null> = { ...draftFiles };
    const nextConfidence: Record<string, 'auto' | 'manual'> = { ...slotConfidence };
    const claimedThisRound = new Set<string>();
    const stillPending: Array<{ id: string; name: string; suggested: string | null; assigned: string | null }> = [];

    incoming.forEach((f, i) => {
      const match = matchScanFile(f.name);
      const slot = match.slot;
      const canFill = slot && match.confidence === 'high' && !nextFiles[slot] && !claimedThisRound.has(slot);
      if (canFill) {
        nextFiles[slot!]    = f.name;
        nextConfidence[slot!] = 'auto';
        claimedThisRound.add(slot!);
      } else {
        stillPending.push({
          id: `${Date.now().toString(36)}-${i}`,
          name: f.name,
          suggested: slot,             // may be null if no keyword
          assigned: slot,              // user can change this
        });
      }
    });

    setDraftFiles(nextFiles);
    setSlotConfidence(nextConfidence);
    setPendingReview(prev => [...prev, ...stillPending]);
    // Reset the input so picking the same files again still fires onChange.
    if (bulkInputRef.current) bulkInputRef.current.value = '';
  };

  // Commit a single pending-review row to its assigned slot.
  const acceptPending = (id: string) => {
    const row = pendingReview.find(r => r.id === id);
    if (!row || !row.assigned) return;
    if (draftFiles[row.assigned]) {
      // Slot already filled — refuse to overwrite silently. Could surface a
      // confirm here later; for now ignore so the user re-assigns.
      return;
    }
    setDraftFiles(prev => ({ ...prev, [row.assigned!]: row.name }));
    setSlotConfidence(prev => ({ ...prev, [row.assigned!]: 'manual' }));
    setPendingReview(prev => prev.filter(r => r.id !== id));
  };
  const discardPending = (id: string) => {
    setPendingReview(prev => prev.filter(r => r.id !== id));
  };
  const reassignPending = (id: string, slot: string | null) => {
    setPendingReview(prev => prev.map(r => r.id === id ? { ...r, assigned: slot } : r));
  };

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6] flex-shrink-0">
          <h3 className="text-lg font-bold text-[#030213]">{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-[#F3F3F5] hover:bg-[#E8E8EC] flex items-center justify-center text-[#717182]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Method radio row */}
          <div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {(method === 'Lab Link' ? ['Lab Link', ...CASE_SOURCES] : CASE_SOURCES).map(m => {
                const isActive = draftMethod === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDraftMethod(m)}
                    className="inline-flex items-center gap-2 text-sm text-[#030213]"
                  >
                    <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                      isActive ? 'border-[#4D8EF7] bg-white' : 'border-[#D1D5DB] bg-white'
                    }`}>
                      {isActive && <span className="w-2 h-2 rounded-full bg-[#4D8EF7]" />}
                    </span>
                    <span className={isActive ? 'font-semibold' : ''}>{m}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scanner Brand picker — only when method is "Via Scanner". The
              dropdown options are the known brands plus an "Other" sentinel
              that reveals a free-text input so clinics can name an unlisted
              scanner. The label tells the lab which device the STL/PLY
              files came from. */}
          {draftMethod === 'Via Scanner' && (
            <div className="bg-[#F8F9FC] border border-[#E0E0E6] rounded-2xl px-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#030213] mb-1.5">
                    Scanner brand
                    <span className="text-[10px] font-normal text-[#A0A0B0] ml-1">— so the lab knows the device</span>
                  </label>
                  <div className="relative">
                    <select
                      value={draftScannerChoice}
                      onChange={(e) => setDraftScannerChoice(e.target.value)}
                      className="w-full appearance-none px-3 py-2 pr-8 text-sm border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
                    >
                      <option value="">Select scanner…</option>
                      {SCANNER_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
                      <option value="Other">Other (specify)</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A0A0B0] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                {draftScannerChoice === 'Other' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#030213] mb-1.5">
                      Scanner name
                      <span className="text-[#D4183D] ml-0.5">*</span>
                    </label>
                    <input
                      type="text"
                      value={draftScannerOther}
                      onChange={(e) => setDraftScannerOther(e.target.value)}
                      placeholder="e.g. CS-3700, Aoralscan…"
                      className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Courier picker — only when method is "Impressions (By Post)".
              Mirrors the Scanner Brand block: dropdown of known couriers
              plus "Other (specify)" that reveals a free-text input. */}
          {draftMethod === 'Impressions (By Post)' && (
            <div className="bg-[#F8F9FC] border border-[#E0E0E6] rounded-2xl px-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#030213] mb-1.5">
                    Courier / Postal service
                    <span className="text-[10px] font-normal text-[#A0A0B0] ml-1">— so the lab can track the parcel</span>
                  </label>
                  <div className="relative">
                    <select
                      value={draftCourierChoice}
                      onChange={(e) => setDraftCourierChoice(e.target.value)}
                      className="w-full appearance-none px-3 py-2 pr-8 text-sm border border-[#E0E0E6] rounded-lg bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
                    >
                      <option value="">Select courier…</option>
                      {IMPRESSION_COURIERS.map(c => <option key={c} value={c}>{c}</option>)}
                      <option value="Other">Other (specify)</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A0A0B0] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                {draftCourierChoice === 'Other' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#030213] mb-1.5">
                      Courier name
                      <span className="text-[#D4183D] ml-0.5">*</span>
                    </label>
                    <input
                      type="text"
                      value={draftCourierOther}
                      onChange={(e) => setDraftCourierOther(e.target.value)}
                      placeholder="e.g. FedEx, ParcelForce, UPS…"
                      className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bulk upload (auto-sort) — opens the OS picker so the user can
              drop multiple scan files at once. The system reads each
              filename and routes confident matches (upper/lower/bite) into
              the right slot. Ambiguous filenames fall into the Needs-review
              strip below so the user picks the slot manually. */}
          <div className="bg-gradient-to-r from-[#EEF4FF] to-[#F3EEFF] border border-[#BFDBFE] rounded-2xl px-4 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#4D8EF7] flex-shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#030213]">Bulk upload (auto-sort)</p>
              <p className="text-[11px] text-[#5A5568] leading-snug">
                Pick all your scan files at once — we'll route them into the slots below by filename. Anything we can't read goes to <span className="font-semibold">Needs review</span>.
              </p>
            </div>
            <input
              ref={bulkInputRef}
              type="file"
              multiple
              accept=".stl,.ply,.obj,.dcm,.zip,.3oxz,.3dm,.dxd"
              onChange={(e) => handleBulkFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => bulkInputRef.current?.click()}
              className="px-3 py-2 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 flex-shrink-0 inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={2.5} />
              Choose files
            </button>
          </div>

          {/* Needs-review strip — only when ambiguous bulk-uploaded files
              are waiting for a slot. Each row shows the filename, the
              system's best guess (if any), and a slot picker so the user
              can confirm or override. Discard removes the file outright. */}
          {pendingReview.length > 0 && (
            <div className="bg-[#FFFBEB] border border-[#FCD34D] rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-[#B45309]" />
                <p className="text-xs font-bold text-[#92400E] uppercase tracking-wider">
                  Needs review · {pendingReview.length} file{pendingReview.length === 1 ? '' : 's'}
                </p>
              </div>
              <p className="text-[11px] text-[#92400E] mb-3 leading-snug">
                We couldn't tell where these go from the filename. Pick a slot for each, or discard if it doesn't belong.
              </p>
              <div className="space-y-1.5">
                {pendingReview.map(row => {
                  const slotTaken = row.assigned && draftFiles[row.assigned];
                  return (
                    <div key={row.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 items-center bg-white border border-[#FCD34D] rounded-lg px-2.5 py-1.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#030213] truncate" title={row.name}>{row.name}</p>
                        {row.suggested && (
                          <p className="text-[10px] text-[#B45309]">Best guess: {row.suggested}</p>
                        )}
                      </div>
                      <div className="relative">
                        <select
                          value={row.assigned ?? ''}
                          onChange={(e) => reassignPending(row.id, e.target.value || null)}
                          className="appearance-none text-[11px] border border-[#E0E0E6] rounded-md px-2 py-1 pr-6 bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
                        >
                          <option value="">Pick slot…</option>
                          {CASE_SOURCE_UPLOAD_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <ChevronDown className="w-3 h-3 text-[#A0A0B0] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      <button
                        type="button"
                        disabled={!row.assigned || !!slotTaken}
                        onClick={() => acceptPending(row.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        title={slotTaken ? `${row.assigned} slot is already filled — clear it first` : 'Drop into the chosen slot'}
                      >
                        <Check className="w-3 h-3" strokeWidth={3} /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => discardPending(row.id)}
                        className="w-6 h-6 rounded-md text-[#A0A0B0] hover:text-[#C62828] hover:bg-[#FFEBEE] flex items-center justify-center"
                        title="Discard this file"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Named upload slots */}
          <div className="bg-[#F8F9FC] border border-[#E0E0E6] rounded-2xl px-4 py-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {CASE_SOURCE_UPLOAD_SLOTS.map(slot => {
                const filled = !!draftFiles[slot];
                const conf = slotConfidence[slot];
                return (
                  <div key={slot} className="text-center">
                    <p className="text-xs font-semibold text-[#030213] mb-2">{slot}</p>
                    <button
                      type="button"
                      onClick={() => {
                        // Toggle off clears the file + its confidence record.
                        if (draftFiles[slot]) {
                          setDraftFiles(prev => ({ ...prev, [slot]: null }));
                          setSlotConfidence(prev => {
                            const next = { ...prev }; delete next[slot]; return next;
                          });
                        } else {
                          toggleSlot(slot);
                        }
                      }}
                      className={`w-full aspect-square rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-colors ${
                        filled
                          ? 'border-[#16A34A] bg-[#F0FDF4] text-[#1A5C2A]'
                          : 'border-[#C8D8FC] bg-white text-[#4D8EF7] hover:border-[#4D8EF7] hover:bg-[#F5F8FF]'
                      }`}
                    >
                      {filled ? (
                        <>
                          <Check className="w-5 h-5" strokeWidth={3} />
                          <span className="text-[11px] font-semibold">Uploaded</span>
                          <span className="text-[9px] text-[#5A5568] truncate max-w-full px-1">{draftFiles[slot]}</span>
                          {/* Confidence badge — visible once a bulk upload
                              dropped the file here automatically. Manual
                              picks get a neutral "Set" badge. */}
                          {conf === 'auto' && (
                            <span className="text-[8px] font-bold uppercase tracking-wider px-1 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
                              Auto-matched
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <Upload className="w-5 h-5" />
                          <span className="text-[11px] font-medium">Click to upload files</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Additional files drop zone */}
          <div>
            <p className="text-sm font-semibold text-[#030213] mb-2">Upload additional files</p>
            <button
              type="button"
              onClick={addExtra}
              className="w-full rounded-2xl border-2 border-dashed border-[#C8D8FC] bg-white py-8 flex flex-col items-center justify-center gap-1.5 hover:border-[#4D8EF7] hover:bg-[#F5F8FF] transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-[#EEF4FF] flex items-center justify-center">
                <UploadCloud className="w-5 h-5 text-[#4D8EF7]" />
              </div>
              <span className="text-sm font-semibold text-[#030213]">Click to upload files</span>
              <span className="text-[11px] text-[#717182]">Attach your files here</span>
            </button>
            {draftExtras.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {draftExtras.map((f, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#EEF4FF] border border-[#BFDBFE] text-[10px] font-semibold text-[#1565C0]">
                    <FileText className="w-3 h-3" />
                    {f}
                    <button onClick={() => removeExtra(i)} className="hover:text-[#C62828]">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#F0EFF6] flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-semibold text-[#5A5568] bg-[#F0EFF6] hover:bg-[#E5E3ED] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave({
              method: draftMethod,
              files: draftFiles,
              extraFiles: draftExtras,
              scanner: resolvedScanner,
              courier: resolvedCourier,
            })}
            className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-95 transition-opacity"
          >
            Save
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ─── Material + Tooth Shade block ───────────────────────────────────────────
// One Material + one Tooth Shade dropdown by default, with a "Same for all
// teeth" toggle. Flipping it OFF reveals a per-tooth table so each selected
// tooth can have its own material and shade — useful when a multi-unit
// service needs different prosthetic materials per position.
// ─── OtherableSelect — dropdown + Other (specify) free-text fallback ───────
// Used by every Material / Shade picker so unlisted materials or special
// shades can still be captured verbatim. The value the consumer receives is
// always a plain string (either a standard option or the user-typed custom
// text). Internal `otherMode` state remembers when the input should stay
// open — even after the user clears it back to empty — so they're not
// kicked back to the dropdown view mid-edit.
function OtherableSelect({ options, value, onChange, placeholder, otherPlaceholder, compact = false }: {
  options: string[];
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  otherPlaceholder: string;
  compact?: boolean;
}) {
  const isStandard = !value || options.includes(value);
  // Boot in Other mode if the incoming value isn't one of the known options.
  const [otherMode, setOtherMode] = useState<boolean>(!isStandard && !!value);
  // If the parent flips the value to a known option (or clears it via Clear),
  // re-sync so the dropdown re-asserts itself. Keep Other mode when the
  // user is mid-edit (value empty but otherMode set by the user).
  useEffect(() => {
    if (value && options.includes(value)) {
      setOtherMode(false);
    } else if (value && !options.includes(value)) {
      setOtherMode(true);
    }
  }, [value, options]);
  const selectValue = otherMode ? 'Other' : (value || '');
  const baseSize = compact
    ? 'px-2 py-1 pr-6 text-[11px]'
    : 'px-2.5 py-1.5 pr-7 text-xs';
  const inputSize = compact
    ? 'mt-1 px-2 py-1 text-[11px]'
    : 'mt-1.5 px-2.5 py-1.5 text-xs';
  return (
    <div>
      <div className="relative">
        <select
          value={selectValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'Other') {
              setOtherMode(true);
              onChange('');  // clear until user types into the input
            } else {
              setOtherMode(false);
              onChange(v);
            }
          }}
          className={`w-full appearance-none border border-[#E0E0E6] rounded-${compact ? 'md' : 'lg'} bg-white outline-none focus:border-[#4D8EF7] cursor-pointer truncate ${baseSize}`}
        >
          <option value="">{placeholder}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
          <option value="Other">Other (specify)</option>
        </select>
        <ChevronDown className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} text-[#A0A0B0] absolute ${compact ? 'right-1.5' : 'right-2'} top-1/2 -translate-y-1/2 pointer-events-none`} />
      </div>
      {otherMode && (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={otherPlaceholder}
          autoFocus
          className={`w-full border border-[#E0E0E6] rounded-${compact ? 'md' : 'lg'} bg-white outline-none focus:border-[#4D8EF7] ${inputSize}`}
        />
      )}
    </div>
  );
}

function MaterialShadeBlock({ selection, onUpdate }: {
  selection: ServiceSelection;
  onUpdate: (patch: Partial<ServiceSelection>) => void;
}) {
  // A denture is one appliance for the whole arch — never per tooth.
  const isDenture = isDentureItem(selection.itemId);
  const sameForAll = isDenture || selection.sameForAllTeeth !== false; // default true
  const teeth = selection.teeth ?? [];
  const perTooth = selection.perTooth ?? {};
  // Custom "Others" services rarely match any catalogued material / shade,
  // so the dropdown gets in the way. Skip OtherableSelect entirely for that
  // category and render plain text inputs for both fields.
  const isOtherCategory = getCategoryForItem(selection.itemId) === 'others';

  const setPerTooth = (code: string, patch: { material?: string; shade?: string }) => {
    onUpdate({
      perTooth: {
        ...perTooth,
        [code]: { ...perTooth[code], ...patch },
      },
    });
  };

  return (
    <div className="bg-white border border-[#E8EAF6] rounded-xl p-3">
      {/* Toggle row — "Same for all teeth" + small toggle switch */}
      {!isDenture && <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-[#F0EFF6]">
        <div>
          <p className="text-[11px] font-bold text-[#030213]">Same material &amp; shade for all teeth</p>
          <p className="text-[10px] text-[#717182] leading-tight">
            {sameForAll
              ? 'Toggle off to pick a different material or shade per tooth.'
              : 'Each selected tooth gets its own dropdowns below.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sameForAll}
          onClick={() => onUpdate({ sameForAllTeeth: !sameForAll })}
          className={`relative inline-flex w-9 h-5 rounded-full transition-colors flex-shrink-0 ${
            sameForAll ? 'bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF]' : 'bg-[#D4CEE1]'
          }`}
        >
          <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${
            sameForAll ? 'translate-x-4' : 'translate-x-0.5'
          }`} />
        </button>
      </div>}

      {sameForAll ? (
        /* Single Material + Shade pair — applies to every selected tooth.
            Others category drops the dropdowns entirely (custom services
            rarely match the catalogued options). */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Mini label="Material">
            {isOtherCategory ? (
              <input
                type="text"
                value={selection.material || ''}
                onChange={(e) => onUpdate({ material: e.target.value })}
                placeholder="Type the material…"
                className="w-full px-2.5 py-1.5 text-xs border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
              />
            ) : (
              <OtherableSelect
                options={MATERIAL_TYPES}
                value={selection.material || ''}
                onChange={(v) => onUpdate({ material: v })}
                placeholder="Select material"
                otherPlaceholder="Type the material name…"
              />
            )}
          </Mini>
          <Mini label="Tooth Shade">
            {isOtherCategory ? (
              <input
                type="text"
                value={selection.shade || ''}
                onChange={(e) => onUpdate({ shade: e.target.value })}
                placeholder="Type the shade…"
                className="w-full px-2.5 py-1.5 text-xs border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7]"
              />
            ) : (
              <OtherableSelect
                options={TOOTH_SHADES}
                value={selection.shade || ''}
                onChange={(v) => onUpdate({ shade: v })}
                placeholder="Select shade"
                otherPlaceholder="Type the shade name…"
              />
            )}
          </Mini>
        </div>
      ) : (
        /* Per-tooth rows — each selected tooth gets its own dropdowns. */
        <div>
          {teeth.length === 0 ? (
            <p className="text-[11px] text-[#A0A0B0] italic text-center py-4">
              Pick teeth on the chart below first, then set material/shade per tooth here.
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="grid grid-cols-[80px_1fr_1fr] gap-2 text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider px-1">
                <span>Tooth</span>
                <span>Material</span>
                <span>Shade</span>
              </div>
              {teeth.slice().sort().map(code => {
                const entry = perTooth[code] ?? {};
                return (
                  <div key={code} className="grid grid-cols-[80px_1fr_1fr] gap-2 items-start">
                    <span className="inline-flex items-center justify-center px-2 py-1 rounded-md bg-[#EEF4FF] border border-[#BFDBFE] text-[11px] font-mono font-bold text-[#1565C0] mt-0.5">
                      {code}
                    </span>
                    {isOtherCategory ? (
                      <input
                        type="text"
                        value={entry.material || ''}
                        onChange={(e) => setPerTooth(code, { material: e.target.value })}
                        placeholder="Material…"
                        className="w-full px-2 py-1 text-[11px] border border-[#E0E0E6] rounded-md outline-none focus:border-[#4D8EF7]"
                      />
                    ) : (
                      <OtherableSelect
                        compact
                        options={MATERIAL_TYPES}
                        value={entry.material || ''}
                        onChange={(v) => setPerTooth(code, { material: v })}
                        placeholder="Material…"
                        otherPlaceholder="Type material…"
                      />
                    )}
                    {isOtherCategory ? (
                      <input
                        type="text"
                        value={entry.shade || ''}
                        onChange={(e) => setPerTooth(code, { shade: e.target.value })}
                        placeholder="Shade…"
                        className="w-full px-2 py-1 text-[11px] border border-[#E0E0E6] rounded-md outline-none focus:border-[#4D8EF7]"
                      />
                    ) : (
                      <OtherableSelect
                        compact
                        options={TOOTH_SHADES}
                        value={entry.shade || ''}
                        onChange={(v) => setPerTooth(code, { shade: v })}
                        placeholder="Shade…"
                        otherPlaceholder="Type shade…"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Per-category section wrapper ───────────────────────────────────────────
// Adds a coloured pill label + top divider so the category-specific fields
// read as a distinct block within the drawer.
function CategoryBlock({ label, tint, icon, children }: {
  label: string;
  tint: 'purple' | 'blue' | 'amber' | 'teal';
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const palette = {
    purple: 'bg-[#F3EEFF] border-[#DDD6FE] text-[#5B21B6]',
    blue:   'bg-[#EEF4FF] border-[#BFDBFE] text-[#1565C0]',
    amber:  'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]',
    teal:   'bg-[#ECFEFF] border-[#A5F3FC] text-[#0F766E]',
  }[tint];
  return (
    <div className="space-y-4 pt-4 border-t border-[#F0EFF6]">
      <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${palette}`}>
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}

// Simple single-select radio grid — used by Bridge abutment, Orthodontics
// retainer type, and Appliances per-item option.
function RadioGrid({ value, options, onChange }: {
  value?: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {options.map(opt => {
        const isActive = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-colors ${
              isActive
                ? 'border-[#4D8EF7] bg-[#EEF4FF] text-[#1565C0] font-semibold'
                : 'border-[#E0E0E6] bg-white text-[#5A5568] hover:border-[#BFDBFE] hover:bg-[#F5F8FF]'
            }`}
          >
            <span className="truncate">{opt}</span>
            <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
              isActive ? 'border-[#4D8EF7] bg-[#4D8EF7]' : 'border-[#D1D5DB] bg-white'
            }`}>
              {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Occlusion row — Angle's Class / Skeletal / Dental each have a class
// (Class I/II/III) plus a side (Left/Right/Both/N/A). Compact two-column row.
function OcclusionRow({ label, classValue, sideValue, onClassChange, onSideChange }: {
  label: string;
  classValue?: string;
  sideValue?: string;
  onClassChange: (v: string) => void;
  onSideChange: (v: string) => void;
}) {
  return (
    <div className="bg-[#FAFBFF] border border-[#E8EAF6] rounded-lg p-2.5">
      <p className="text-[11px] font-semibold text-[#030213] mb-1.5">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <select
            value={classValue || ''}
            onChange={(e) => onClassChange(e.target.value)}
            className="w-full appearance-none px-2.5 py-1.5 pr-7 text-xs border border-[#E0E0E6] rounded-md bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
          >
            <option value="">Class</option>
            {OCCLUSION_CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <ChevronDown className="w-3 h-3 text-[#A0A0B0] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <div className="relative">
          <select
            value={sideValue || ''}
            onChange={(e) => onSideChange(e.target.value)}
            className="w-full appearance-none px-2.5 py-1.5 pr-7 text-xs border border-[#E0E0E6] rounded-md bg-white outline-none focus:border-[#4D8EF7] cursor-pointer"
          >
            <option value="">Side</option>
            {OCCLUSION_SIDES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <ChevronDown className="w-3 h-3 text-[#A0A0B0] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>
    </div>
  );
}

// ─── Aggregated teeth chart ──────────────────────────────────────────────────
// Renders the real FDI dental SVG with per-tooth colored ellipses overlaid.
// Each service in the case gets a colour from a fixed palette; teeth picked
// by multiple services render with a split (linear-gradient) fill that
// includes every service's colour in equal bands. Hover any tooth to see
// which services are using it.
const SERVICE_PALETTE = [
  '#4D8EF7', // blue
  '#7C3AED', // purple
  '#F59E0B', // amber
  '#16A34A', // green
  '#C62828', // red
  '#0F766E', // teal
  '#DB2777', // pink
  '#0EA5E9', // sky
];

// Tooth coordinates on the FDI.svg viewBox — measured from path centroids
// in /public/FDI.svg so the highlight ellipses land on the tooth SHAPES,
// not on the FDI number labels drawn above/outside them. Must stay in
// sync with InteractiveToothChart's TEETH constant in CreateCasePage.tsx
// (the user-facing tooth picker uses the same coords for its hit areas).
const FDI_TEETH: Record<string, { cx: number; cy: number; rx: number; ry: number }> = {
  // Upper Q1 (patient's right = viewer's left)
  '11': { cx: 144, cy:  44, rx: 12, ry: 11 },
  '12': { cx: 108, cy:  51, rx: 11, ry: 10 },
  '13': { cx:  81, cy:  67, rx: 14, ry: 13 },
  '14': { cx:  68, cy:  97, rx: 15, ry: 15 },
  '15': { cx:  57, cy: 129, rx: 17, ry: 15 },
  '16': { cx:  46, cy: 166, rx: 22, ry: 22 },
  '17': { cx:  42, cy: 209, rx: 20, ry: 19 },
  '18': { cx:  42, cy: 247, rx: 20, ry: 18 },
  // Upper Q2 (patient's left = viewer's right)
  '21': { cx: 184, cy:  44, rx: 12, ry: 11 },
  '22': { cx: 219, cy:  51, rx: 11, ry: 10 },
  '23': { cx: 246, cy:  67, rx: 14, ry: 13 },
  '24': { cx: 259, cy:  97, rx: 15, ry: 15 },
  '25': { cx: 270, cy: 129, rx: 17, ry: 15 },
  '26': { cx: 280, cy: 166, rx: 22, ry: 22 },
  '27': { cx: 284, cy: 209, rx: 20, ry: 19 },
  '28': { cx: 284, cy: 247, rx: 20, ry: 18 },
  // Lower Q4 (patient's right = viewer's left)
  '48': { cx:  49, cy: 332, rx: 21, ry: 18 },
  '47': { cx:  57, cy: 370, rx: 22, ry: 21 },
  '46': { cx:  66, cy: 411, rx: 22, ry: 22 },
  '45': { cx:  71, cy: 447, rx: 16, ry: 15 },
  '44': { cx:  83, cy: 474, rx: 15, ry: 14 },
  '43': { cx: 102, cy: 496, rx: 16, ry: 17 },
  '42': { cx: 126, cy: 511, rx: 13, ry: 11 },
  '41': { cx: 151, cy: 520, rx: 11, ry:  6 },
  // Lower Q3 (patient's left = viewer's right)
  '31': { cx: 175, cy: 520, rx: 11, ry:  6 },
  '32': { cx: 200, cy: 511, rx: 13, ry: 11 },
  '33': { cx: 224, cy: 496, rx: 16, ry: 17 },
  '34': { cx: 242, cy: 474, rx: 15, ry: 14 },
  '35': { cx: 254, cy: 447, rx: 16, ry: 15 },
  '36': { cx: 260, cy: 412, rx: 22, ry: 22 },
  '37': { cx: 269, cy: 372, rx: 22, ry: 21 },
  '38': { cx: 277, cy: 333, rx: 21, ry: 18 },
};

function AggregatedTeethChart({ selections, pendingTeeth = [], onToggleTooth, onAddService }: {
  selections: ServiceSelection[];
  // Teeth tapped before any service exists — rendered dashed-blue, applied to
  // the first added service by the parent.
  pendingTeeth?: string[];
  onToggleTooth?: (code: string) => void;
  /** Opens the service picker straight from the chart — shown as a centred
      button once teeth are selected (and on hover otherwise), so the
      teeth-first flow finishes without leaving the chart. */
  onAddService?: () => void;
}) {
  // Map FDI code → list of {service color + label} entries that include it.
  const teethMap = useMemo(() => {
    const map = new Map<string, { color: string; label: string }[]>();
    selections.forEach((sel, idx) => {
      const displayName = getServiceDisplayName(sel);
      const color = SERVICE_PALETTE[idx % SERVICE_PALETTE.length];
      (sel.teeth ?? []).forEach(code => {
        const list = map.get(code) ?? [];
        list.push({ color, label: displayName });
        map.set(code, list);
      });
    });
    return map;
  }, [selections]);

  const totalTeeth = teethMap.size + pendingTeeth.filter(t => !teethMap.has(t)).length;
  // SVG gradient defs for multi-service teeth — one per multi-hit tooth.
  const multiHits = useMemo(() => {
    return Array.from(teethMap.entries()).filter(([, hits]) => hits.length > 1);
  }, [teethMap]);

  return (
    <div className="bg-white border border-[#E0E0E6] rounded-2xl p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5">
          <Stethoscope className="w-3.5 h-3.5 text-[#4D8EF7]" />
          <span className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">
            Selected Teeth
          </span>
        </div>
        <span className="text-[10px] font-bold text-[#5A5568] tabular-nums">
          {totalTeeth}{totalTeeth === 1 ? ' tooth' : ' teeth'}
        </span>
      </div>

      {/* Tooth chart — FDI SVG, always interactive: every tooth is a click
          target. With no services yet, taps collect "pending" teeth (dashed
          blue) that attach to the first service added — so the flow works
          both ways: service → teeth or teeth → service. */}
      <div className="flex justify-center">
        <div
          className="relative select-none w-full max-w-xs"
          style={{ aspectRatio: '327 / 555' }}
        >
          {/* Static FDI background */}
          <img
            src="/FDI.svg"
            alt="FDI dental chart"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            draggable={false}
          />
          {/* Overlay — coloured ellipse per used tooth */}
          <svg
            viewBox="0 0 327 555"
            className="absolute inset-0 w-full h-full"
          >
            {/* Defs — one linear gradient per multi-service tooth so each
                service's colour gets an equal horizontal band. */}
            <defs>
              {multiHits.map(([code, hits]) => {
                const gid = `agg-grad-${code}`;
                const stops: React.ReactNode[] = [];
                hits.forEach((hit, i) => {
                  const start = (i / hits.length) * 100;
                  const end   = ((i + 1) / hits.length) * 100;
                  stops.push(
                    <stop key={`${i}-a`} offset={`${start}%`} stopColor={hit.color} stopOpacity={0.85} />,
                    <stop key={`${i}-b`} offset={`${end}%`}   stopColor={hit.color} stopOpacity={0.85} />,
                  );
                });
                return (
                  <linearGradient key={gid} id={gid} x1="0%" y1="0%" x2="100%" y2="0%">
                    {stops}
                  </linearGradient>
                );
              })}
            </defs>
            {Object.entries(FDI_TEETH).map(([id, { cx, cy, rx, ry }]) => {
              const hits = teethMap.get(id);
              const isPending = pendingTeeth.includes(id);
              const isMulti = (hits?.length ?? 0) > 1;
              const clickable = !!onToggleTooth;
              const common = {
                cx, cy, rx, ry,
                onClick: clickable ? () => onToggleTooth!(id) : undefined,
                style: { cursor: clickable ? 'pointer' : 'help' } as React.CSSProperties,
              };
              if (hits) {
                const fill = isMulti ? `url(#agg-grad-${id})` : hits[0].color;
                const stroke = isMulti ? '#030213' : hits[0].color;
                return (
                  <ellipse
                    key={id}
                    {...common}
                    fill={fill}
                    fillOpacity={isMulti ? 1 : 0.65}
                    stroke={stroke}
                    strokeWidth={isMulti ? 1.2 : 1.5}
                    strokeOpacity={isMulti ? 0.6 : 1}
                  >
                    <title>{`Tooth ${id} — ${hits.map(h => h.label).join(', ')}${clickable ? ' · click to toggle' : ''}`}</title>
                  </ellipse>
                );
              }
              if (isPending) {
                return (
                  <ellipse
                    key={id}
                    {...common}
                    fill="#4D8EF7"
                    fillOpacity={0.35}
                    stroke="#4D8EF7"
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                  >
                    <title>{`Tooth ${id} — pending, attaches to the first service you add`}</title>
                  </ellipse>
                );
              }
              // Invisible hit target so unmarked teeth can be tapped too.
              if (!clickable) return null;
              return (
                <ellipse
                  key={id}
                  {...common}
                  fill="transparent"
                  className="hover:fill-[#4D8EF7]/20 transition-[fill]"
                >
                  <title>{`Tooth ${id} — click to select`}</title>
                </ellipse>
              );
            })}
          </svg>

          {/* Centred "Add service" — appears only once the clinician has
              clicked teeth on the chart, as the flow's next step. System
              primary button style; sits in the gap between the arches. */}
          {onAddService && pendingTeeth.length > 0 && (
            <button
              type="button"
              onClick={onAddService}
              title={`Add a service for the ${pendingTeeth.length} selected ${pendingTeeth.length === 1 ? 'tooth' : 'teeth'}`}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Add service
            </button>
          )}
        </div>
      </div>

      {/* Teeth-first hint — shown until the first service is added */}
      {selections.length === 0 && (
        <div className="flex flex-col items-center">
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF4FF] border border-[#BFDBFE] text-[11px] font-semibold text-[#1565C0]">
            <Stethoscope className="w-3 h-3" />
            {pendingTeeth.length > 0
              ? `${pendingTeeth.length} ${pendingTeeth.length === 1 ? 'tooth' : 'teeth'} selected — now add a service`
              : 'Tap teeth or add a service'}
          </div>
          <p className="text-[10px] text-[#A0A0B0] mt-1 text-center max-w-[200px]">
            {pendingTeeth.length > 0
              ? 'They\'ll attach to the first service you add from the Services card.'
              : 'Works both ways — tap teeth here first, or pick a service and add its teeth.'}
          </p>
        </div>
      )}

      {/* Multi-service hint */}
      {multiHits.length > 0 && (
        <p className="text-[10px] text-[#717182] italic text-center mt-2">
          {multiHits.length} {multiHits.length === 1 ? 'tooth is' : 'teeth are'} shared across services — hover to see which.
        </p>
      )}

      {/* Legend — colour swatch + service name + tooth count */}
      {selections.length > 0 && (
        <div className="mt-4 pt-3 border-t border-[#F0EFF6]">
          <p className="text-[9px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1.5">Legend</p>
          <div className="space-y-1">
            {selections.map((sel, idx) => {
              const name = getServiceDisplayName(sel);
              const color = SERVICE_PALETTE[idx % SERVICE_PALETTE.length];
              const teethCount = sel.teeth?.length ?? 0;
              return (
                <div key={sel.itemId} className="flex items-center gap-1.5 text-[10px]">
                  <span
                    className="w-3 h-3 rounded-sm flex-shrink-0 border border-black/10"
                    style={{ background: color, opacity: 0.7 }}
                  />
                  <span className="text-[#030213] font-medium truncate flex-1">{name}</span>
                  <span className="text-[#A0A0B0] tabular-nums flex-shrink-0">{teethCount}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Patient search select — autocomplete over the practice's patient list ───
// Behaves like a combobox: clicking the input opens a dropdown of every
// existing patient, typing filters the list in real time, and picking a row
// fills both the name AND the extra fields (ID, email, phone, DOB, gender).
// Typing a brand-new name that doesn't match any patient is preserved as a
// free-text entry so the user can register a new patient without clicking
// out of the field.
function PatientSearchSelect({ value, onChange, onPickExisting, trailing }: {
  value: string;
  onChange: (v: string) => void;
  onPickExisting: (patient: ExistingPatient) => void;
  /** Adornment shown inside the input, left of the search icon (e.g. the
      CareStack mapping tick). */
  trailing?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Filter by name (case-insensitive) OR by Patient ID. If the field is
  // empty we show every patient so a focused field reveals the list.
  const q = value.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!q) return MOCK_PATIENTS;
    return MOCK_PATIENTS.filter(p =>
      p.name.toLowerCase().includes(q) || p.patientId.toLowerCase().includes(q)
    );
  }, [q]);
  // Exact-name match → highlights "this patient already exists" in the trigger.
  const exactMatch = useMemo(
    () => MOCK_PATIENTS.find(p => p.name.toLowerCase() === q),
    [q]
  );

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        {/* Leading icon chip mirrors the Lab trigger so both Row-1 fields sit
            at the same height; h-[38px] matches the trigger's computed size. */}
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md bg-[#F3F3F5] flex items-center justify-center pointer-events-none">
          <User className="w-3 h-3 text-[#A0A0B0]" />
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search existing or type new patient name"
          className={`w-full h-[38px] pl-9 py-2 ${trailing ? 'pr-14' : 'pr-7'} text-xs text-[#030213] placeholder-[#A0A0B0] border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20`}
        />
        {trailing && (
          <span className="absolute right-8 top-1/2 -translate-y-1/2 flex items-center">{trailing}</span>
        )}
        {/* Search icon on the right doubles as the dropdown affordance */}
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md hover:bg-[#F8F9FC] flex items-center justify-center text-[#A0A0B0]"
          title="Browse existing patients"
        >
          <Search className="w-3 h-3" />
        </button>
      </div>
      {/* Patient summary under the input — confirms an existing-patient match
          and shows their record details at a glance. */}
      {value.trim().length > 0 && exactMatch && (
        <div className="mt-1.5 px-2.5 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
          <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1A5C2A]">
            <Check className="w-2.5 h-2.5" strokeWidth={3} />
            {exactMatch.patientId}
          </p>
          <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-[#5A5568]">
            <span>
              <span className="text-[#8A8A99]">DOB: </span>
              {new Date(exactMatch.dob).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <span className="capitalize">
              <span className="text-[#8A8A99]">Gender: </span>
              {exactMatch.gender}
            </span>
            {/* Email + Phone share one row; min-w-0 lets each cell shrink so
                a long address ellipsizes instead of stretching the card. */}
            <span className="truncate min-w-0" title={exactMatch.email}>
              <span className="text-[#8A8A99]">Email: </span>
              {exactMatch.email}
            </span>
            <span className="truncate min-w-0">
              <span className="text-[#8A8A99]">Phone: </span>
              {exactMatch.phoneCountry} {exactMatch.phoneNumber}
            </span>
          </div>
        </div>
      )}
      {open && (
        <div className="absolute z-30 mt-1 left-0 right-0 bg-white border border-[#E8EAF6] rounded-xl shadow-[0_10px_30px_rgba(77,142,247,0.15)] overflow-hidden">
          <div className="px-3 py-2 border-b border-[#F0EFF6] bg-[#F8F9FC] flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">
              Existing patients
            </span>
            <span className="text-[10px] font-bold text-[#5A5568] tabular-nums">
              {matches.length}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto py-1">
            {matches.length === 0 ? (
              <div className="px-3 py-4 text-center">
                <p className="text-xs text-[#A0A0B0] italic">No matches for "{value}".</p>
                <p className="text-[10px] text-[#7C3AED] font-semibold mt-1">
                  Press Enter to register them as a new patient.
                </p>
              </div>
            ) : matches.map(p => {
              const isHov = hovered === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onMouseEnter={() => setHovered(p.id)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => {
                    onPickExisting(p);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors ${
                    isHov ? 'bg-[#F5F8FF]' : ''
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#EEF4FF] to-[#F3EEFF] flex items-center justify-center text-[10px] font-bold text-[#4D8EF7] flex-shrink-0">
                    {p.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#030213] truncate">{p.name}</p>
                    <p className="text-[10px] text-[#717182] truncate">
                      {p.patientId} · DOB {p.dob}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="px-3 py-2 border-t border-[#F0EFF6] bg-[#F8F9FC]">
            <p className="text-[10px] text-[#717182]">
              Can't find the patient? Just type their name — they'll be created on submit.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Dentist search select — searchable dropdown over the practice roster ───
// Native <select> with 100+ dentists is unusable; this lets the user type
// part of a name to narrow the list. Same pattern as LabSearchSelect.
function DentistSearchSelect({ dentists, value, onChange, allowCreate = false, onCreate, trailing }: {
  dentists: typeof mockStaffMembers;
  value: string;
  onChange: (id: string) => void;
  /** Lab portal: allow typing a new name to create a dentist on the fly. */
  allowCreate?: boolean;
  onCreate?: (name: string) => void;
  /** Adornment shown inside the trigger, left of the chevron (e.g. the
      CareStack mapping tick). */
  trailing?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);
  useEffect(() => {
    if (open) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  const selected = dentists.find(d => d.id === value) ?? null;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return dentists;
    // Search by dentist name only — the user is already inside their own
    // clinic so matching by practice name would be misleading.
    return dentists.filter(d => d.name.toLowerCase().includes(q));
  }, [dentists, query]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={`w-full inline-flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-left border rounded-lg bg-white outline-none focus:ring-2 focus:ring-[#4D8EF7]/20 transition-colors ${
          open ? 'border-[#4D8EF7]' : 'border-[#E0E0E6] hover:border-[#BFDBFE]'
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#030213]' : 'text-[#A0A0B0] italic'}`}>
          {selected?.name || 'Pick a dentist…'}
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 flex-shrink-0">
          {trailing}
          <ChevronDown className={`w-3 h-3 text-[#A0A0B0] flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 left-0 right-0 bg-white border border-[#E8EAF6] rounded-lg shadow-[0_10px_30px_rgba(77,142,247,0.15)] overflow-hidden">
          <div className="px-2 py-1.5 border-b border-[#F0EFF6] bg-[#F8F9FC]">
            <div className="relative">
              <Search className="w-3 h-3 text-[#A0A0B0] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dentist…"
                className="w-full pl-6 pr-2 py-1 text-[11px] border border-[#E0E0E6] rounded-md outline-none focus:border-[#4D8EF7]"
              />
            </div>
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {allowCreate && !dentists.some(d => d.name.toLowerCase() === query.trim().toLowerCase()) && (
              <button
                type="button"
                onClick={() => { onCreate?.(query.trim()); setOpen(false); setQuery(''); }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left border-b border-[#F0EFF6] hover:bg-[#F0FDF4] transition-colors"
              >
                <span className="w-5 h-5 rounded-full bg-[#F0FDF4] text-[#1A5C2A] flex items-center justify-center flex-shrink-0"><Plus className="w-3 h-3" /></span>
                <p className="text-[11px] font-semibold text-[#1A5C2A] truncate">
                  {query.trim() ? `Add new dentist: "${query.trim()}"` : 'Add a new dentist'}
                </p>
              </button>
            )}
            {visible.length === 0 ? (
              <p className="px-2 py-3 text-center text-[11px] text-[#A0A0B0] italic">
                {allowCreate ? 'Type a name above to add a new dentist.' : 'No matches.'}
              </p>
            ) : visible.map(d => {
              const isSelected = d.id === value;
              return (
                <button
                  key={d.id}
                  onClick={() => { onChange(d.id); setOpen(false); setQuery(''); }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors ${
                    isSelected ? 'bg-[#EEF4FF]' : 'hover:bg-[#FAFBFF]'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#EEF4FF] to-[#F3EEFF] flex items-center justify-center text-[9px] font-bold text-[#4D8EF7] flex-shrink-0">
                    {d.name.split(' ').slice(-1)[0]?.[0] || '?'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-[11px] truncate ${isSelected ? 'font-bold text-[#1565C0]' : 'font-semibold text-[#030213]'}`}>
                      {d.name}
                    </p>
                  </div>
                  {isSelected && <Check className="w-3 h-3 text-[#1565C0] flex-shrink-0" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Lab search select — searchable dropdown with Favourites tab ─────────────
// Behaves like a native <select> but with three upgrades:
//   1. Search input filters the list as you type.
//   2. Tabs let the user flip between Favourites and All labs.
//   3. Per-row star toggle persists to localStorage so favourites survive
//      reloads (same key the detailed flow uses).
function LabSearchSelect({ labs, selectedId, onSelect, noun = 'lab', favoritesKey = 'cases.favoriteLabs', allowCreate = false, onCreate }: {
  labs: CounterpartyOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** Singular noun for the picker copy — 'lab' (clinic portal) or 'clinic' (lab portal). */
  noun?: string;
  /** localStorage key for favourites, so lab + clinic favourites don't collide. */
  favoritesKey?: string;
  /** Lab portal: allow typing a new name to create a record on the fly. */
  allowCreate?: boolean;
  onCreate?: (name: string) => void;
}) {
  const nounPlural = `${noun}s`;
  const FallbackIcon = noun === 'clinic' ? Building2 : FlaskConical;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'favorites'>('all');
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try { return JSON.parse(localStorage.getItem(favoritesKey) || '[]'); } catch { return []; }
  });
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Auto-focus the search input when the panel opens
  useEffect(() => {
    if (open) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  function toggleFavorite(id: string) {
    setFavorites(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try { localStorage.setItem(favoritesKey, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  const selected = labs.find(l => l.id === selectedId) ?? null;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = labs;
    if (tab === 'favorites') list = list.filter(l => favorites.includes(l.id));
    if (q) list = list.filter(l =>
      l.name.toLowerCase().includes(q) ||
      (l.country || '').toLowerCase().includes(q) ||
      (l.categories || []).some(c => c.toLowerCase().includes(q))
    );
    return list;
  }, [labs, query, tab, favorites]);

  return (
    <div ref={wrapperRef} className="relative">
      {/* Trigger — mimics a select button but renders the lab's logo + meta */}
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={`w-full flex items-center gap-2 px-2.5 py-2 text-left border rounded-lg bg-white outline-none focus:ring-2 focus:ring-[#4D8EF7]/20 transition-colors ${
          open ? 'border-[#4D8EF7]' : 'border-[#E0E0E6] hover:border-[#BFDBFE]'
        }`}
      >
        {selected ? (
          <div className="relative flex-shrink-0">
            <div className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold ${selected.avatarColor || 'bg-[#030213] text-white'}`}>
              {selected.initials || selected.name.slice(0, 2).toUpperCase()}
            </div>
            {noun === 'lab' && !selected.platformStatus && (
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#16A34A] border border-white flex items-center justify-center">
                <Check className="w-1.5 h-1.5 text-white" strokeWidth={4} />
              </span>
            )}
          </div>
        ) : (
          <div className="w-5 h-5 rounded-md bg-[#F3F3F5] flex items-center justify-center flex-shrink-0">
            <FallbackIcon className="w-3 h-3 text-[#A0A0B0]" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          {selected ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-xs font-semibold text-[#030213] truncate leading-tight">{selected.name}</p>
                {selected.platformStatus && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-px rounded-full text-[9px] font-bold bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] flex-shrink-0">
                    <CloudOff className="w-2.5 h-2.5" />
                    Offline
                  </span>
                )}
              </div>
              <p className="text-[10px] text-[#717182] truncate leading-tight">
                {(selected.categories?.slice(0, 3).join(' · ')) || selected.country || ''}
              </p>
            </>
          ) : (
            <p className="text-xs text-[#A0A0B0] italic">Search or pick a {noun}…</p>
          )}
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-[#A0A0B0] flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Panel — search + tabs + list. min-w keeps the panel readable when
          the trigger column is squeezed (names/tabs were truncating); it
          overhangs the trigger to the right like a normal dropdown. */}
      {open && (
        <div className="absolute z-30 mt-1 left-0 right-0 min-w-[320px] max-w-[calc(100vw-2rem)] bg-white border border-[#E8EAF6] rounded-xl shadow-[0_10px_30px_rgba(77,142,247,0.15)] overflow-hidden">
          {/* Search */}
          <div className="px-3 py-2.5 border-b border-[#F0EFF6]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#A0A0B0] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${nounPlural} by name, country, category…`}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#E0E0E6] rounded-md outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20"
              />
            </div>
          </div>
          {/* Tabs */}
          <div className="flex items-center gap-1 px-2 pt-2 border-b border-[#F0EFF6]">
            {(['all', 'favorites'] as const).map(t => {
              const count = t === 'favorites' ? favorites.length : labs.length;
              return (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 -mb-px text-[11px] font-semibold border-b-2 whitespace-nowrap transition-colors ${
                    tab === t
                      ? 'text-[#030213] border-[#030213]'
                      : 'text-[#717182] border-transparent hover:text-[#030213]'
                  }`}
                >
                  {t === 'favorites' ? (
                    <Star className={`w-3 h-3 ${tab === 'favorites' ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#A0A0B0]'}`} />
                  ) : null}
                  {t === 'favorites' ? 'Favourites' : `All ${nounPlural}`}
                  <span className="ml-0.5 text-[9px] font-bold text-[#A0A0B0] tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
          {/* List */}
          <div className="max-h-72 overflow-y-auto py-1">
            {allowCreate && !labs.some(l => l.name.toLowerCase() === query.trim().toLowerCase()) && (
              <button
                type="button"
                onClick={() => { onCreate?.(query.trim()); setOpen(false); setQuery(''); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left border-b border-[#F0EFF6] hover:bg-[#F0FDF4] transition-colors"
              >
                <span className="w-7 h-7 rounded-lg bg-[#F0FDF4] text-[#1A5C2A] flex items-center justify-center flex-shrink-0"><Plus className="w-3.5 h-3.5" /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#1A5C2A] truncate">
                    {query.trim() ? `Create new ${noun}: "${query.trim()}"` : `Add a new ${noun}`}
                  </p>
                  <p className="text-[10px] text-[#717182]">Added to this case — saved on submit</p>
                </div>
              </button>
            )}
            {visible.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-[#A0A0B0] italic">
                {tab === 'favorites'
                  ? `No favourites yet — tap the star next to any ${noun} to add it here.`
                  : query
                    ? `No ${nounPlural} match "${query}".`
                    : `No ${nounPlural} available.`}
              </p>
            ) : (
              visible.map(lab => {
                const isSelected = lab.id === selectedId;
                const isFav = favorites.includes(lab.id);
                return (
                  <div
                    key={lab.id}
                    className={`w-full flex items-center gap-2 px-3 py-2 transition-colors ${
                      isSelected ? 'bg-[#EEF4FF]' : 'hover:bg-[#FAFBFF]'
                    }`}
                  >
                    <button
                      onClick={() => {
                        onSelect(lab.id);
                        setOpen(false);
                        setQuery('');
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                    >
                      {/* Avatar — onboarded labs get a green tick so the
                          clinic can tell at a glance which labs receive the
                          case digitally vs. the Offline (manual) ones. */}
                      <div
                        className="relative flex-shrink-0"
                        title={noun === 'lab' ? (lab.platformStatus ? 'Offline lab — handled manually' : 'On Smile Genius — receives cases digitally') : undefined}
                      >
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold ${lab.avatarColor || 'bg-[#030213] text-white'}`}>
                          {lab.initials || lab.name.slice(0, 2).toUpperCase()}
                        </div>
                        {noun === 'lab' && !lab.platformStatus && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#16A34A] border border-white flex items-center justify-center">
                            <Check className="w-2 h-2 text-white" strokeWidth={4} />
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className={`text-xs truncate ${isSelected ? 'font-bold text-[#1565C0]' : 'font-semibold text-[#030213]'}`}>
                            {lab.name}
                          </p>
                          {lab.platformStatus && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-px rounded-full text-[9px] font-bold bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] flex-shrink-0">
                              <CloudOff className="w-2.5 h-2.5" />
                              Offline
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[#717182] truncate">
                          {(lab.categories?.slice(0, 3).join(' · ')) || lab.country || ''}
                        </p>
                      </div>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#1565C0] flex-shrink-0" strokeWidth={3} />
                      )}
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleFavorite(lab.id); }}
                      className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-[#FEF3C7] transition-colors flex-shrink-0"
                      title={isFav ? 'Remove from favourites' : 'Add to favourites'}
                    >
                      <Star className={`w-3.5 h-3.5 transition-colors ${
                        isFav ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D1D5DB] hover:text-[#F59E0B]'
                      }`} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── 3D Model preview modal ──────────────────────────────────────────────────
// Mimics the production viewer — format tabs (3D / PLY / STL / OBJ) on the
// left, view-mode tool dock on the right, dental arch render against a grey
// background. The real product mounts a WebGL viewer; the demo uses the
// teeth-3d.png asset.
function Model3DPreview({ files, onClose }: {
  files: Record<string, string | null>;
  onClose: () => void;
}) {
  const filled = Object.entries(files).filter(([, v]) => !!v) as [string, string][];
  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6] flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#7C3AED] to-[#A78BFA] flex items-center justify-center">
              <Box className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#030213]">3D Model Viewer</h3>
              <p className="text-[11px] text-[#717182]">
                {filled.length} scan file{filled.length === 1 ? '' : 's'} attached
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-[#F3F3F5] hover:bg-[#E8E8EC] flex items-center justify-center text-[#717182]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewer canvas — shared with the left-pane 3D tab */}
        <Model3DCanvas className="aspect-[4/3] sm:aspect-[16/9]" />

        {/* File list strip */}
        <div className="px-6 py-3 bg-[#F8F9FC] border-t border-[#F0EFF6] flex-shrink-0">
          <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1.5">Attached scans</p>
          <ScanFileChips filled={filled} />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-3 border-t border-[#F0EFF6] flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-semibold text-[#5A5568] bg-[#F0EFF6] hover:bg-[#E5E3ED] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ─── 3D viewer canvas ────────────────────────────────────────────────────────
// Grey stage with format tabs (top-left), tool dock (top-right), the mock
// model render and an orbit hint. Shared between the full-size Model3DPreview
// modal and the compact left-pane "3D Model" tab — the caller controls the
// aspect ratio / framing via className.
function Model3DCanvas({ className }: { className: string }) {
  const [activeFormat, setActiveFormat] = useState<'3D' | 'PLY' | 'STL' | 'OBJ'>('3D');
  const [activeTool, setActiveTool] = useState<'view' | 'measure' | 'paint'>('view');
  return (
    <div className={`relative bg-[#BFC4CC] ${className}`}>
      {/* Format tabs (top-left) */}
      <div className="absolute top-3 left-3 flex items-center gap-0.5 bg-white rounded-lg shadow-sm p-1 z-10">
        {(['3D', 'PLY', 'STL', 'OBJ'] as const).map(fmt => (
          <button
            key={fmt}
            onClick={() => setActiveFormat(fmt)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
              activeFormat === fmt
                ? 'text-[#4D8EF7]'
                : 'text-[#5A5568] hover:bg-[#F8F9FC]'
            }`}
          >
            {fmt}
          </button>
        ))}
      </div>
      {/* Tool dock (top-right) */}
      <div className="absolute top-3 right-3 flex items-center gap-0 bg-[#1F2937] rounded-lg shadow-lg p-1 z-10">
        {(
          [
            { id: 'view',    label: 'Orbit',   icon: <Box className="w-3.5 h-3.5" /> },
            { id: 'measure', label: 'Measure', icon: <Pencil className="w-3.5 h-3.5" /> },
            { id: 'paint',   label: 'Paint',   icon: <FlaskConical className="w-3.5 h-3.5" /> },
          ] as const
        ).map((tool, i) => (
          <button
            key={tool.id}
            onClick={() => setActiveTool(tool.id)}
            title={tool.label}
            className={`relative w-8 h-8 rounded-md flex items-center justify-center text-white transition-colors ${
              activeTool === tool.id
                ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]'
                : 'hover:bg-white/10'
            } ${i > 0 ? 'border-l border-white/10' : ''}`}
          >
            {tool.icon}
          </button>
        ))}
      </div>
      {/* Model render */}
      <div className="absolute inset-0 flex items-center justify-center">
        <img
          src="/teeth-3d.png"
          alt="3D dental model"
          className="max-w-[70%] max-h-[80%] object-contain drop-shadow-lg"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      </div>
      {/* Bottom hint */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm text-[10px] font-medium text-white whitespace-nowrap">
        <Box className="w-3 h-3" />
        Drag to orbit · scroll to zoom
      </div>
    </div>
  );
}

// Attached-scan chips list — shared by the 3D modal's file strip and the
// left-pane 3D tab.
function ScanFileChips({ filled }: { filled: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {filled.length === 0 ? (
        <span className="text-[11px] italic text-[#A0A0B0]">No scan files attached yet.</span>
      ) : filled.map(([slot, name]) => (
        <span key={slot} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-[#BBF7D0] text-[10px]">
          <Check className="w-2.5 h-2.5 text-[#16A34A]" strokeWidth={3} />
          <span className="font-semibold text-[#030213]">{slot}</span>
          <span className="text-[#717182] font-mono">·</span>
          <span className="text-[#717182] font-mono">{name}</span>
        </span>
      ))}
    </div>
  );
}

// ─── 3D model pane ───────────────────────────────────────────────────────────
// "3D Model" tab of the left preview pane. With scan files attached it shows
// the shared viewer canvas + the file list; with none it nudges the user to
// upload via the Case Source popup (onUploadScans opens it).
function Model3DPane({ files, onUploadScans }: {
  files: Record<string, string | null>;
  onUploadScans: () => void;
}) {
  const filled = Object.entries(files).filter(([, v]) => !!v) as [string, string][];
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Pane title */}
      <div className="flex-shrink-0 px-4 py-2.5 border-b border-[#F0EFF6] bg-[#F8F9FC] flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-[#F3EEFF] flex items-center justify-center">
          <Box className="w-3.5 h-3.5 text-[#7C3AED]" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider leading-tight">3D Model</p>
          <p className="text-[10px] text-[#717182] leading-tight truncate">
            {filled.length > 0
              ? `${filled.length} scan file${filled.length === 1 ? '' : 's'} attached`
              : 'No scan files yet'}
          </p>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {filled.length === 0 ? (
          <>
            {/* Empty state — same dashed-CTA chrome as the Rx upload pane */}
            <button
              type="button"
              onClick={onUploadScans}
              className="w-full bg-gradient-to-br from-[#F5F8FF] to-[#F3EEFF] border-2 border-dashed border-[#C8D8FC] hover:border-[#7C3AED] hover:bg-[#EEF4FF] rounded-xl p-5 text-center transition-all"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white shadow-sm border border-[#E0E0E6] flex items-center justify-center mb-3">
                <Box className="w-6 h-6 text-[#7C3AED]" />
              </div>
              <p className="text-sm font-bold text-[#030213] leading-tight">No scans to render yet</p>
              <p className="text-[11px] text-[#5A5568] leading-snug mt-1">
                Attach Upper / Lower arch and bite scans via Case Source and the 3D model shows up here.
              </p>
              <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-gradient-to-r from-[#7C3AED] to-[#4D8EF7]">
                <Upload className="w-3 h-3" />
                Upload scan files
              </span>
            </button>
            <div className="text-[10px] text-[#717182] text-center leading-relaxed px-2 py-1">
              Sent from a scanner? Files land here automatically
              <br />
              once the case source is connected.
            </div>
          </>
        ) : (
          <>
            <Model3DCanvas className="aspect-square rounded-xl overflow-hidden border border-[#E0E0E6]" />
            <div>
              <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1.5">Attached scans</p>
              <ScanFileChips filled={filled} />
            </div>
            <button
              type="button"
              onClick={onUploadScans}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold text-[#7C3AED] border border-dashed border-[#C8D8FC] bg-white hover:border-[#7C3AED] hover:bg-[#F5F8FF] transition-colors"
            >
              <Upload className="w-3 h-3" />
              Manage scan files
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Every field the lab order form snapshot needs — shared by the modal
// (small screens) and the left pane's "Order Form" tab (md+).
type OrderFormData = {
  patientName: string;
  patientExtras: PatientExtras;
  lab: CounterpartyOption | null;
  /** Label for the lab/clinic field — 'Lab' (clinic portal) or 'Clinic' (lab portal). */
  partyLabel?: string;
  dentist: typeof mockStaffMembers[number] | null;
  orderType: string;
  deliveryDate: string;
  caseSource: string;
  caseSourceFiles: Record<string, string | null>;
  caseSourceExtraFiles: string[];
  caseSourceScanner: string;
  caseSourceCourier: string;
  selections: ServiceSelection[];
  notes: string;
};

// ─── Order form pane ─────────────────────────────────────────────────────────
// "Order Form" tab of the left preview pane — the same compiled snapshot the
// OrderFormPreview modal shows, rendered compact. Reads straight from form
// state so it updates live as the user types.
function OrderFormPane(props: OrderFormData) {
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Pane title */}
      <div className="flex-shrink-0 px-4 py-2.5 border-b border-[#F0EFF6] bg-[#F8F9FC] flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-[#EEF4FF] flex items-center justify-center">
          <FileText className="w-3.5 h-3.5 text-[#1565C0]" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider leading-tight">Order form</p>
          <p className="text-[10px] text-[#717182] leading-tight truncate">What the lab will receive</p>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <OrderFormSheet {...props} compact />
        <div className="text-[10px] text-[#717182] text-center leading-relaxed px-2 py-1">
          Updates live as you fill the form on the right.
        </div>
      </div>
    </div>
  );
}

// ─── Order Form preview modal ────────────────────────────────────────────────
// Read-only printable snapshot of every field the user has filled in. Mirrors
// what the lab will see in the order form once the case is submitted.
function OrderFormPreview({ onClose, ...data }: OrderFormData & { onClose: () => void }) {
  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6] flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#030213]">Order Form Preview</h3>
              <p className="text-[11px] text-[#717182]">Snapshot of what the lab will receive</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-[#F3F3F5] hover:bg-[#E8E8EC] flex items-center justify-center text-[#717182]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 bg-[#F8F9FC]">
          <OrderFormSheet {...data} />
        </div>
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#F0EFF6] flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-semibold text-[#5A5568] bg-[#F0EFF6] hover:bg-[#E5E3ED] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ─── Order form sheet ────────────────────────────────────────────────────────
// The white "Lab Order Form" card itself — compiled from live form state and
// shared by the modal (full-size) and the left pane tab (`compact`, which
// tightens padding + collapses the grids for the 380px column).
function OrderFormSheet({
  patientName, patientExtras,
  lab, partyLabel = 'Lab', dentist,
  orderType,
  caseSource, caseSourceFiles, caseSourceExtraFiles, caseSourceScanner, caseSourceCourier,
  selections, notes,
  compact = false,
}: OrderFormData & { compact?: boolean }) {
  const fileCount = Object.values(caseSourceFiles).filter(Boolean).length + caseSourceExtraFiles.length;
  return (
          <div className={`bg-white border border-[#E0E0E6] rounded-2xl shadow-sm ${compact ? 'p-4 space-y-4' : 'p-6 space-y-5'}`}>
            {/* Header row */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#F0EFF6]">
              <div>
                <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">Smile Genius</p>
                <h4 className={`${compact ? 'text-base' : 'text-lg'} font-bold text-[#030213] mt-0.5`}>Lab Order Form</h4>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                orderType === 'NHS' ? 'bg-[#EEF4FF] text-[#1565C0] border border-[#BFDBFE]' : 'bg-[#F0FDF4] text-[#1A5C2A] border border-[#BBF7D0]'
              }`}>
                {orderType}
              </span>
            </div>

            {/* Patient + Lab + Dentist grid */}
            <div className={compact ? 'grid grid-cols-2 gap-3 text-sm' : 'grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm'}>
              <FormField label="Patient" value={patientName || '—'} />
              {/* Clinic portal: the lab's postal address rides along so a
                  printed/posted order form carries its destination. */}
              <FormField
                label={partyLabel}
                value={lab?.name || '—'}
                sub={partyLabel === 'Lab' && lab ? LAB_POSTAL_ADDRESSES[lab.name] : undefined}
              />
              <FormField label="Dentist" value={dentist?.name || '—'} />
              <FormField
                label="Case Source"
                value={
                  caseSource === 'Via Scanner' && caseSourceScanner
                    ? `Via Scanner — ${caseSourceScanner}`
                    : caseSource === 'Impressions (By Post)' && caseSourceCourier
                      ? `Impressions (By Post) — ${caseSourceCourier}`
                      : caseSource
                }
                sub={fileCount > 0 ? `${fileCount} file${fileCount === 1 ? '' : 's'} attached` : 'No files attached'}
              />
              <FormField label="Order Type" value={orderType} />
            </div>

            {/* Patient extras */}
            {(patientExtras.email || patientExtras.phoneNumber || patientExtras.dob || patientExtras.patientId) && (
              <div className="pt-2">
                <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Patient Details</p>
                <div className={`${compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'} text-xs text-[#5A5568]`}>
                  {patientExtras.patientId && <div><span className="font-semibold text-[#030213]">ID:</span> {patientExtras.patientId}</div>}
                  {patientExtras.email && <div><span className="font-semibold text-[#030213]">Email:</span> {patientExtras.email}</div>}
                  {patientExtras.phoneNumber && <div><span className="font-semibold text-[#030213]">Phone:</span> {patientExtras.phoneCountry} {patientExtras.phoneNumber}</div>}
                  {patientExtras.dob && <div><span className="font-semibold text-[#030213]">DOB:</span> {patientExtras.dob}</div>}
                </div>
              </div>
            )}

            {/* Services */}
            <div className="pt-2">
              <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">
                Services ({selections.length})
              </p>
              {selections.length === 0 ? (
                <p className="text-xs italic text-[#A0A0B0]">No services added yet.</p>
              ) : (
                <div className="space-y-2">
                  {selections.map(sel => {
                    const item = findServiceItem(sel.itemId);
                    if (!item) return null;
                    const teethCount = sel.teeth?.length ?? 0;
                    const cat = getCategoryForItem(sel.itemId);
                    const displayName = getServiceDisplayName(sel);
                    return (
                      <div key={sel.itemId} className="bg-[#FAFBFF] border border-[#E8EAF6] rounded-lg px-3 py-2">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="text-xs font-bold text-[#030213] truncate">{displayName}</p>
                          <span className="text-[9px] text-[#A0A0B0] uppercase tracking-wider font-semibold">{cat}</span>
                        </div>
                        <div className={`${compact ? 'grid grid-cols-2' : 'grid grid-cols-2 sm:grid-cols-3'} gap-1.5 text-[10px] text-[#5A5568]`}>
                          {sel.material && <span><span className="text-[#A0A0B0]">Material:</span> {sel.material}</span>}
                          {sel.shade && <span><span className="text-[#A0A0B0]">Shade:</span> {sel.shade}</span>}
                          {teethCount > 0 && (isDentureItem(sel.itemId)
                            ? <span><span className="text-[#A0A0B0]">Arch:</span> {archLabel(sel.teeth ?? [])}</span>
                            : <span><span className="text-[#A0A0B0]">Teeth:</span> {teethCount}</span>)}
                          {sel.brand && <span><span className="text-[#A0A0B0]">Brand:</span> {sel.brand}</span>}
                          {sel.abutmentMaterial && <span><span className="text-[#A0A0B0]">Abutment:</span> {sel.abutmentMaterial}</span>}
                          {sel.retainerType && <span><span className="text-[#A0A0B0]">Retainer:</span> {sel.retainerType}</span>}
                          {sel.applianceOption && <span><span className="text-[#A0A0B0]">Type:</span> {sel.applianceOption}</span>}
                          {!isDentureItem(sel.itemId) && (
                            <span><span className="text-[#A0A0B0]">Delivery:</span> {sel.requestedDelivery ? isoToCaseDate(sel.requestedDelivery) : '—'}</span>
                          )}
                        </div>
                        {/* Denture — no service-level date; one requested date per stage. */}
                        {isDentureItem(sel.itemId) && (sel.stages?.length ?? 0) > 0 && (
                          <div className="mt-1.5 pt-1.5 border-t border-[#E8EAF6]">
                            <p className="text-[9px] text-[#A0A0B0] uppercase tracking-wider font-semibold mb-0.5">Stages · requested delivery</p>
                            <StageDateList stages={sel.stages!} dates={sel.stageDates ?? {}} doneElsewhere={sel.doneElsewhere} format={isoToCaseDate} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notes */}
            {notes.trim() && (
              <div className="pt-2 border-t border-[#F0EFF6]">
                <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1">Notes for the lab</p>
                <p className="text-xs text-[#030213] whitespace-pre-line">{notes}</p>
              </div>
            )}
          </div>
  );
}

// Small data display row for the Order Form preview.
function FormField({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">{label}</p>
      <p className="text-sm font-semibold text-[#030213] truncate">{value}</p>
      {sub && <p className="text-[10px] text-[#717182] truncate">{sub}</p>}
    </div>
  );
}

// Suppress unused warning on the icon import — kept for parity with the
// detailed flow's drawer header palette in case scans get added here later.
void ImageIcon;
void Calendar;

// ─── Denture follow-up strip ─────────────────────────────────────────────────
// Sits inside the denture service card when the prescription is a follow-up for
// a case already on the platform. The earlier stages themselves are listed,
// locked, in the card's stage list. Submitting appends a stage order to that
// case — no new case is created.
function FollowUpStrip({ match }: { match: FollowUpMatch }) {
  return (
    <div className="pl-[18px] pr-3 py-2 border-t border-[#DCFCE7] bg-[#F0FDF4]">
      <div className="flex items-start gap-2">
        <GitMerge className="w-3.5 h-3.5 text-[#15803D] flex-shrink-0 mt-px" />
        <p className="text-[11px] text-[#166534] leading-relaxed min-w-0">
          <span className="font-bold text-[#14532D]">Matching case found — {match.case.id}.</span>{' '}
          {match.toAdd.length > 0
            ? <>Adds <span className="font-semibold">{match.toAdd.join(', ')}</span> to it as a new stage order — no new case is created.</>
            : <>Every stage is already on that case, so nothing new will be ordered.</>}
        </p>
      </div>
      {match.duplicates.length > 0 && (
        <p className="mt-1 ml-[22px] flex items-start gap-1 text-[11px] text-[#92400E]">
          <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
          {match.duplicates.join(', ')} {match.duplicates.length === 1 ? 'is' : 'are'} already on the case — skipped, no duplicate stage order.
        </p>
      )}
    </div>
  );
}
