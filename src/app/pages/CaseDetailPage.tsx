import { useState, useRef, useEffect, useMemo, Fragment, createContext, useContext, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, AlertTriangle, MessageSquare, MessageCircle, ChevronDown, ChevronUp,
  FileText, MapPin, Download, Calendar, Lightbulb, Maximize2, Minimize2,
  StickyNote, X, Bold, Italic, Underline, Strikethrough, Code as CodeIcon,
  Superscript, Subscript, Undo2, Redo2, Paperclip, Eye, Plus, Minus,
  RotateCw, Maximize, Palette, FolderOpen, MoreHorizontal, Printer,
  Check, Clock, CheckCircle2, Archive, ArchiveRestore, Mail, Send, Info, Reply, Pencil,
  Copy, Plug, GitBranch, Lock as LockIcon, ChevronRight, ArrowUp, User as UserIcon, Building2, Microscope, Stethoscope, ScanLine, CalendarDays,
  History as HistoryIcon, Truck, Package, Tag, Link2, Unlink, ClipboardCheck,
} from 'lucide-react';
import { PrintLabelsModal } from '../components/DispatchLabel';
import SideDrawer from '../components/SideDrawer';
import ActionMenu from '../components/ActionMenu';
import ModalPortal from '../components/ModalPortal';
import SplitPrintButton, { type PrintOption } from '../components/SplitPrintButton';
import CasesIcon from '../components/icons/CasesIcon';
import UrgentBadge from '../components/UrgentBadge';
import UrgentConfirmModal from '../components/UrgentConfirmModal';
import { OfflineLabNotice, offlineLabStatusFor } from '../components/OfflineLabNotice';
import ConnectEmailNotice from '../components/ConnectEmailNotice';
import { useCaseScoringEmails, DEFAULT_TEMPLATES, CATEGORY_META, MOCK_LAB_EMAIL, findTemplate, categoryForTier } from '../data/caseScoringEmails';
import type { ScoringEmailCategory, ScoringEmailTemplate } from '../data/caseScoringEmails';
import { ScoreBadge } from '../components/ScoreBadge';
import { partScore, type ScoredService } from '../data/caseScoring';
import { AiSparkle } from '../components/AiSparkle';
import { useCaseScoring } from '../context/CaseScoringContext';
import { useToast } from '../context/ToastContext';
import { useUatLook } from '../uat/UatLook';
import { RemakePill, UatCaseGrid } from '../uat/CaseIdentity';
import { LabLinkCaseFiles } from '../labLink/shared';
import { MISSING_INFO_EMAIL } from '../data/caseScoring';
import {
  BLOCK_REASON_TEXT,
  DEFAULT_WHATSAPP_TEMPLATES,
  WhatsAppTemplate,
  fillTemplateVars,
  findWhatsAppTemplate,
  isValidWhatsAppNumber,
  useWhatsAppComms,
  whatsappBlockReason,
  whatsappNumberFor,
} from '../data/whatsappComms';
import { recordEmail, recordInboundEmail, sendWhatsAppMessage, useCaseCommunications } from '../data/caseCommunications';
import { dentistPhoneFor, dentistPrivateEmailFor, useDentistPrivateInfo } from '../data/dentistPrivateInfo';
import PrivateInformationModal from '../components/PrivateInformationModal';
import WhatsAppAutomationSimulator from '../components/WhatsAppAutomationSimulator';
import { unmatchedAssignedTo, useUnmatchedWhatsApp } from '../data/whatsappUnmatched';
import { WHATSAPP_DEMO_CASE_ID } from './CasesPage';
import { ATTACHMENT_ICON } from '../components/DentistReplyPane';
import type { Case as ListCase } from './CasesPage';
// Edit Case is the Quick edit form (QuickCreateCasePage), as on the live
// product. Loaded lazily: that page imports this one, so a static import
// would be circular.
/** v2 info strip column (11-Dec). 14-Dec (user): clicking it opens a small popup to copy
    each detail (a copy icon shows on hover); clicks on its own controls (lock, date) don't. */
const LAB_ASSIGNEES = ['Unassigned', 'Hannah Cole', 'Marcus Reid', 'Priya Nair', 'Tom Ellis'];

/** An editable detail (14-Dec, as on the live portal: Dentist, Order Type, Assignee are picked inline). */
type InfoEdit = { options: string[]; onChange: (v: string) => void };
type InfoDetail = [string, string | null | undefined, InfoEdit?];
function InfoCol({ label, children, sub, last, details }: { label: string; children: React.ReactNode; sub?: React.ReactNode; last?: boolean; details?: InfoDetail[] }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // Editable rows stay even when empty, so an unset value can be picked.
  const rows = (details ?? []).filter((d): d is [string, string, InfoEdit?] => !!d[2] || (!!d[1] && d[1] !== '—')).map(([k, v, e]) => [k, v || '—', e] as [string, string, InfoEdit?]);
  const copy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(c => (c === key ? null : c)), 1400);
  };
  const canOpen = rows.length > 0;
  return (
    <div className="relative min-w-0">
      <div
        role={canOpen ? 'button' : undefined}
        tabIndex={canOpen ? 0 : undefined}
        aria-expanded={canOpen ? open : undefined}
        title={canOpen ? `Copy ${label.toLowerCase()} details` : undefined}
        onClick={(e) => { if (!canOpen || (e.target as HTMLElement).closest('input,button,select,a')) return; setOpen(o => !o); }}
        onKeyDown={(e) => { if (canOpen && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); setOpen(o => !o); } }}
        className={`group h-full min-w-0 px-4 py-2.5 ${last ? '' : 'md:border-r border-[#EEEEF3]'} ${canOpen ? 'cursor-pointer hover:bg-[#FAFBFF] transition-colors' : ''} ${open ? 'bg-[#F6F9FF]' : ''}`}
      >
        <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#9A9AAA] leading-tight">
          {label}
          {canOpen && <Copy className={`ml-auto w-3 h-3 text-[#8A8A9A] transition-opacity ${open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} aria-hidden />}
        </p>
        <div className="mt-0.5 text-[13px] font-semibold text-[#030213] flex items-center gap-1 min-w-0 leading-tight">{children}</div>
        {sub && <div className="mt-0.5 text-[11px] text-[#6A6A7A] truncate leading-tight">{sub}</div>}
      </div>
      {open && (
        <>
          <span className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className={`absolute top-full mt-1 z-40 w-[272px] rounded-xl border border-[#E0E0E6] bg-white shadow-lg p-1.5 ${last ? 'right-0' : 'left-0'}`}>
            <div className="flex items-center justify-between px-2 pt-1 pb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0]">{label}</span>
              <button type="button" onClick={() => copy('__all', rows.map(([k, v]) => `${k}: ${v}`).join('\n'))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F62D6] hover:underline">
                {copied === '__all' ? <Check className="w-3 h-3" strokeWidth={3} /> : <Copy className="w-3 h-3" />}
                {copied === '__all' ? 'Copied' : 'Copy all'}
              </button>
            </div>
            {rows.map(([k, v, edit]) => (
              <div key={k} className="group/row flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-[#F6F7FA] transition-colors">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-[10px] text-[#8A8A9A] leading-tight">
                    {k}
                    {saved === k && <span className="inline-flex items-center gap-0.5 text-[#15803D] font-semibold"><Check className="w-2.5 h-2.5" strokeWidth={3} />Saved</span>}
                  </span>
                  {edit && editing === k ? (
                    <select autoFocus value={edit.options.includes(v) ? v : ''} aria-label={k}
                      onChange={(e) => { edit.onChange(e.target.value); setEditing(null); setSaved(k); setTimeout(() => setSaved(x => (x === k ? null : x)), 1600); }}
                      onBlur={() => setEditing(null)}
                      className="mt-0.5 w-full h-7 px-1.5 text-[12px] text-[#030213] border border-[#C8D8FC] rounded-md bg-white outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20">
                      {!edit.options.includes(v) && <option value="" disabled>Select {k.toLowerCase()}</option>}
                      {edit.options.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <span className="block text-[12px] text-[#030213] leading-snug break-words">{v}</span>
                  )}
                </span>
                {edit && editing !== k && (
                  <button type="button" onClick={() => setEditing(k)} title={`Change ${k.toLowerCase()}`}
                    className="flex-shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md text-[#8A8A9A] hover:text-[#2F62D6] hover:bg-[#EEF4FF] transition-colors">
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
                {v !== '—' && (
                  <button type="button" onClick={() => copy(k, v)} title={`Copy ${k.toLowerCase()}`}
                    className={`flex-shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md transition-colors ${copied === k ? 'text-[#15803D] bg-[#DCFCE7]' : 'text-[#8A8A9A] hover:text-[#2F62D6] hover:bg-[#EEF4FF]'}`}>
                    {copied === k ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const QuickEditCase = lazy(() => import('./QuickCreateCasePage'));
// Lazy too: OrderForm's imports lead back here (rules.ts), a static import breaks load order.
const OrderFormFullView = lazy(() => import('../newCase/OrderForm').then(m => ({ default: m.OrderFormFullView })));
import {
  EMAIL_REPLY_DEMO_CASE_ID, DEMO_REPLY_ATTACHMENTS, DEMO_REPLY_BODY, DEMO_REPLY_PROPOSED, REPLY_FIELD_LABEL, formatReplyValue,
  useEmailReplyDemo, linkAttachment, unlinkAttachment, applyReplyChanges, addDemoThreadMsg,
  mergeEmailReplyDemo, replyActionFor, replyNeedsAction, replyActionLabel,
  type ReplyAttachment, type ReplyFieldValues, type DemoThreadMsg,
} from '../data/emailReplyDemo';
import RelatedCasesCard, { RelationshipPill } from '../components/RelatedCasesCard';
import RescanDecisionModal from '../components/RescanDecisionModal';
import type { Case as RescanCase } from './CasesPage';
import { CURRENT_USER, SourceIcon } from './CasesPage';
import { recordDispatch, updateDispatch, useDispatchRecord } from '../data/dispatchRecords';
import type { DispatchRecord } from '../data/dispatchRecords';
import CreatedByIcon from '../components/CreatedByIcon';
import { AiReviewNotice } from '../components/AiReviewNotice';
import { SCANNER_SYNC_COPY, caseCreatedBy, needsReview, type CreatedSide, type StatusReach, type ViewerPortal } from '../data/caseProvenance';
import { COURIERS as LAB_COURIERS, updateShipment, ensureCaseValidation, latestDueDateChange, recordDueDateChange, recordReceipt, summariseCase, summaryLabel, SUMMARY_META, useCareStackEnabled, useCaseCareStack } from '../data/carestack';
import type { CaseCareStack, CaseLike as CareStackCaseLike } from '../data/carestack';
import CareStackCaseSection from '../components/carestack/CareStackCaseSection';
import { MappingIcon } from '../components/carestack/shared';
import DueDateChangeModal from '../components/carestack/DueDateChangeModal';
import ReceivedModal from '../components/carestack/ReceivedModal';
import {
  detectRescanMatches,
  linkFor,
  markAsRescan,
  originalIdOf,
  relationshipOf,
  rescanIdsOf,
  subjectFromCase,
  useRescanLinks,
} from '../data/rescanDetection';
import { DENTURE_SERVICES, DENTURE_STAGES, archLabel, isDentureService, findFollowUpMatch, nextStageRow, stageOrdersFor, stageRowsFor, stageRowsFromOrders, isoToCaseDate as isoToStageDate, caseDateToISO, type StageRow } from '../data/dentureStages';
import { StageDatePicker, StageStatusCell } from '../components/DentureStages';
import EmailComposer, { type EmailComposerHandle, type ComposerFile } from '../components/EmailComposer';
import { portalOrderFormModel } from '../newCase/portalOrderForm';

// Conversation hub entry point — parked while the CareStack flow is reviewed.
const SHOW_CONVERSATION_HUB = false;

// ─── Types ────────────────────────────────────────────────────────────────────

type CaseStatus = 'draft' | 'new' | 'sent-for-review' | 'ready-for-dispatch' | 'submitted' | 'in-production' | 'quality-check' | 'shipped' | 'delivered' | 'refinement' | 'on-hold' | 'completed';
type Tab = 'prescription' | 'timeline' | 'invoice' | 'shipping';
type ViewerFormat = '3D' | 'PLY' | 'STL' | 'OBJ';

// ─── Stage order — one fabrication-stage sub-order on a staged service ─────────
// Denture (and later aligner) cases are ordered in stages. The clinic picks a
// set of stages at creation (the "initial" order, which bundles whatever was
// selected — e.g. Special Tray + Bite Registration + Try In into one order),
// then can place further stage orders over time for the remaining stages.
export interface StageOrder {
  id: string;
  stages: string[];               // the stage names this order covers
  status: CaseStatus;
  deliveryDate: string | null;
  createdAt: string;
  /** Requested delivery per stage — a denture has no service-level date. */
  stageDates?: Record<string, string | null>;
  /** Per-stage status once the stages of one order move apart. */
  stageStatuses?: Record<string, CaseStatus>;
  /** Case instructions for this stage order (edited in Quick Stage Order). */
  instructions?: string;
  /** Set when this order arrived as a follow-up prescription (draft / Rx id). */
  followUpFrom?: string;
  /** Denture stages done before the case reached Smile Genius. */
  doneElsewhere?: string[];
}

// Catalog of fabrication stages per staged service. A service whose name is a
// key here renders the stage-order tab strip + "New Stage Order" flow instead
// of the plain single-phase layout. Aligners follow after denture.
export const STAGE_CATALOGS: Record<string, string[]> = Object.fromEntries(
  DENTURE_SERVICES.map(name => [name, DENTURE_STAGES]),
);

// ─── Service Item — one row per service inside a multi-service case ────────────
export interface ServiceItem {
  id: string;
  name: string;
  status: CaseStatus;
  deliveryDate: string | null;
  /** Multi-phase services (e.g. Clear Aligners Phase 1/2) */
  phases?: {
    label: string;
    status: 'pending' | 'in-progress' | 'completed' | 'received';
    deliveryDate?: string;
  }[];
  /** Staged services (denture/aligner) — the stages selected at creation and
      the stage orders placed so far. When absent for a service that has a
      STAGE_CATALOGS entry, CaseDetailPage seeds a sensible initial order. */
  stages?: string[];
  /** Denture: requested delivery per selected stage ("DD-MMM-YYYY"). */
  stageDates?: Record<string, string | null>;
  /** Denture: stages done before the case reached Smile Genius (their date is the done-on date). */
  doneElsewhere?: string[];
  stageOrders?: StageOrder[];
  /** Clear Aligners only — set when the case's "Phasing" field is Yes. Drives
      the open-ended, auto-named Phase 1 / Phase 2 … phase-order tab strip.
      Undefined is treated as enabled for aligners (prototype default). */
  phasing?: boolean;
  /** Per-service prescription data — surfaces in the per-service Details tab and summary cards. */
  fdi?: number[];                  // selected teeth FDI numbers
  material?: string;               // e.g. 'Zirconia', 'PFM', 'E.max'
  shade?: string;                  // e.g. 'A2', 'B1'
  orderType?: string;              // 'NHS' | 'Private'
  instructions?: string;           // service-specific instructions
  scanFileCount?: number;          // number of scan files for this service
  attachmentCount?: number;        // number of attachments for this service
}

export interface CaseForDetail {
  id: string;
  patientName: string;
  practice: string;
  dentist: string;
  /** Lab name — resolves the offline-lab notice (Low Potential /
      Non-participating labs are handled outside Smile Genius). */
  lab?: string;
  services: string[];
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  requestedDelivery: string | null;
  hasAlert: boolean;
  /** How the case arrived — drives whether the Emails thread is shown (only
      for email / iTero-sourced cases) and the Sent-via-Post order-form
      treatment (print-instruction toast + printable Case URL). */
  source?: 'scanner' | 'email' | 'manual' | 'post';
  /** Scanner brand (when scanner-captured or an iTero email export). */
  scanner?: string;
  /** Demo seed — the dentist already replied to the missing-info email, so the
      case opens showing the "score updated" confirmation. */
  emailReplyReceived?: boolean;
  /** Recorded when a user changed the status while requirements were still
      missing — surfaced as a banner (reason + who/when). */
  statusOverride?: {
    reason: string;
    notes?: string;
    by: string;
    at: string;
    fromStatus?: CaseStatus;
    toStatus: CaseStatus;
    missing?: string[];
  };
  /** Service-level detail — one entry per service on this case */
  serviceItems?: ServiceItem[];
  /** Whether this case is archived (hidden from the main Cases list). */
  archived?: boolean;
  /** Email-made cases — the email Smile Genius built the case from. */
  emailPrescription?: { fromName: string; subject: string; receivedAt: string };
  /** Who submitted it through Quick Create (see data/caseProvenance). */
  createdBySide?: CreatedSide;
  createdBy?: string;
  /** Identity-card patient details, where the host has them ("—" when absent). */
  patientAge?: number;
  patientGender?: string;
  patientRef?: string;
  /** The person under Created By (the practice's account when absent). */
  creatorName?: string;
  /** How it arrived, when the host words it itself (e.g. a scan still to follow). */
  receivedVia?: string;
}

// "Received via" label — derived from the real case source so the detail view
// always matches the case's origin (no more hardcoded "Manual upload").
function receivedViaLabel(c: CaseForDetail): string {
  if (c.receivedVia) return c.receivedVia;
  const hasScans = (c.serviceItems ?? []).some(si => (si.scanFileCount ?? 0) > 0);
  if (c.source === 'manual') return 'Manual upload';
  if (c.source === 'scanner') return `Scanner · ${c.scanner ?? '—'}`;
  if (c.source === 'email') return hasScans ? `Email · ${c.scanner ?? 'scan'}` : 'Email';
  if (c.source === 'post') return 'Sent via Post';
  return 'Manual upload';
}

// Public case link printed on the order form — labs receiving a posted case
// can type/scan it to open the digital record.
function caseUrl(c: CaseForDetail): string {
  return `https://app.smilegenius.co.uk/cases/${c.id}`;
}

// Postal addresses for the mock labs — printed on the order form so posted
// cases carry their destination. Keyed by the lab name on the case record.
export const LAB_POSTAL_ADDRESSES: Record<string, string> = {
  'Smile Genius Lab':        '48 Borough High Street, London SE1 1XF',
  'Kingsbridge Dental Lab':  '20 Church Lane, Belfast BT1 4QN',
  'Patterson Dental UK':     '84 Salthouse Road, Northampton NN4 7EX',
  'Eurodontic Ltd':          '2 Napier Court, Sheffield S11 8HA',
  'Smile Ceramics Studio':   '14 Ormond Quay, Dublin D01 X2P4',
  'Dentsply Sirona Lab':     'Building 3, Chiswick Park, London W4 5YA',
  'S4S London':              '58 Marylebone High Street, London W1U 5HT',
  'Harbour Dental Ceramics': '5 Quay Street, Galway H91 F8K2',
  'Westport Denture Works':  '12 Bridge Street, Westport F28 KV82',
  'Henry Schein':            'Medcare House, Centurion Close, Gillingham ME8 0SB',
  'DD Group':                'Ninth Avenue, Burton-on-Trent DE14 3JZ',
  'Dental Directory':        '6 Perry Way, Witham CM8 3SX',
  '3Shape':                  'Holmens Kanal 7, 1060 Copenhagen',
  'Ivoclar':                 'Meridian South, Leicester LE19 1WY',
  'Wrights':                 'Dunn Square, Paisley PA1 1JB',
};

// "Submitted by" username shown on the order form — derived from the practice
// name the way production renders it (PracticeManager_<site>).
function submittedByLabel(c: CaseForDetail): string {
  const site = c.practice.replace(/^Smile Genius\s*/i, '').replace(/\s+/g, '') || c.practice;
  return `PracticeManager_${site}`;
}

// When the dentist's reply supplies the missing prescription info, the case
// reads complete for scoring — fill every scoreable field so the score is 100%
// (matches the "score updated → 100%" confirmation shown on the reply).
function fillMissingForScore(c: CaseForDetail): CaseForDetail {
  return {
    ...c,
    requestedDelivery: c.requestedDelivery || '01-Jan-2030',
    serviceItems: (c.serviceItems ?? []).map(si => ({
      ...si,
      material: si.material || 'Provided',
      shade: si.shade || 'Provided',
      orderType: si.orderType || 'Private',
      instructions: si.instructions && si.instructions.trim() ? si.instructions : 'Provided by dentist',
      scanFileCount: Math.max(si.scanFileCount ?? 0, 4),
      attachmentCount: Math.max(si.attachmentCount ?? 0, 1),
      stages: (si.stages && si.stages.length) ? si.stages : ['Provided'],
    })),
  };
}

// ─── Email reply demo — saved changes and linked files on the case ──────────
function useEmailReplyDemoCase(c: CaseForDetail): CaseForDetail {
  const demo = useEmailReplyDemo();
  return useMemo(() => mergeEmailReplyDemo(c, demo), [c, demo]);
}

interface CaseDetailPageProps {
  caseData: CaseForDetail;
  onBack: () => void;
  /** Toggle this case's archived state — wired from the Cases list. */
  onArchiveToggle?: () => void;
  /** Open the "Change status" modal (which enforces the override flow when the
      case is still missing requirements). Wired from the Cases list. */
  onRequestStatusChange?: () => void;
  /** A status picked from the header dropdown — the host applies it or asks
      first (override reason / Smile Genius-only message). */
  onPickStatus?: (toStatus: CaseStatus) => void;
  /** Directly set the status (no override gate) — used by the in-case
      missing-info email flow (Sent for Review → Submitted). */
  onSetStatus?: (toStatus: CaseStatus) => void;
  /** Clinic portal only — show the offline-lab (Low Potential /
      Non-participating) notice when this case's lab isn't on Smile Genius.
      The lab and DSO portals never pass it, so they never see the banner. */
  showOfflineLabNotice?: boolean;
  /** Every case the host list knows about — the pool rescan detection searches
      and the Related Cases section resolves linked IDs against. */
  allCases?: RescanCase[];
  /** Open another case in place — used by the Related Cases section to move
      between an original and its rescans. */
  onOpenRelatedCase?: (caseId: string) => void;
  /** Opens a draft prescription that is linked to this case. */
  onOpenDraftCase?: (draftId: string) => void;
  /** Lab portal only — when this case has been scored and the lab has NO
      business email connected, show the "Connect Email" notice (automated
      case scoring emails can't be sent until an account is connected). */
  showConnectEmailNotice?: boolean;
  /** The delivery / due date was edited on the identity card — the host list
      keeps its record in step. */
  onDeliveryDateChange?: (next: string) => void;
  /** CareStack — open the shipment-details capture for this case (the case is
      Shipped but courier / tracking haven't been recorded yet). */
  onRequestShipmentDetails?: () => void;
  /** Clinic-side portals only — whether a status changed here reaches the
      lab. When it doesn't, a notice under the status strip says to tell the
      lab directly. The lab portal never passes it. */
  statusReach?: StatusReach;
  /** The portal showing the case — decides the lab / clinic "created by" icon. */
  viewerPortal?: ViewerPortal;
  /** What the host calls its list — "Lab Work" in the clinic portal. */
  listLabel?: string;
  /** yyyy-mm-dd the Ready for Dispatch panel's "Dispatched on" starts at
      (today by default) — a demo host passes its own clock. */
  dispatchToday?: string;
  /** Who dispatches, edits and receipts made here are recorded as (this
      portal's user by default) — a demo host passes its own signed-in user. */
  currentUser?: string;
  /** False while the lab doesn't have the case yet (e.g. its scan is still
      to follow): no Mark as Received. */
  canMarkReceived?: boolean;
  /** The Delivery Date field follows caseData.requestedDelivery when the host moves it (the New Case Flow demo). Off for the Cases page. */
  followRequestedDelivery?: boolean;
  /** 7-Dec · Portal v2 (Flows only): the case in a wide main column with every action for it in a Quick actions
      column on the right. Left out, the page is exactly as before. */
  layout?: 'classic' | 'v2';
}

/**
 * A host's own case status, for lab statuses the portal doesn't have yet (the Accept-on-print flow: Received,
 * Accepted…): its control in the identity card, its look on the service card and the steps of the status strip.
 * Nothing in the portal sets it, so the status dropdown, pills and pipeline show as they are.
 */
export interface CaseStatusHost {
  control: React.ReactNode;
  look: { label: string; bg: string; color: string; border: string; dot: string };
  steps: { label: string; actor: string; when: string; state?: 'current' | 'blocked' }[];
}
export const CaseStatusSlot = createContext<CaseStatusHost | null>(null);

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const STATUS_MAP: Record<CaseStatus, { label: string; bg: string; color: string; border: string; banner: string; dot: string }> = {
  draft:          { label: 'Draft',         bg: '#F3F3F5', color: '#5A5568', border: '#E0E0E6', banner: '#F8F9FC', dot: '#A0A0B0' },
  new:            { label: 'New',           bg: '#EEF4FF', color: '#1565C0', border: '#BFDBFE', banner: '#EFF6FF', dot: '#4D8EF7' },
  'ready-for-dispatch':{ label: 'Ready for Dispatch', bg: '#FFF8E1', color: '#B45309', border: '#FDE68A', banner: '#FFFBEB', dot: '#F59E0B' },
  'sent-for-review':{ label: 'Sent for Review', bg: '#EEF2FF', color: '#4338CA', border: '#C7D2FE', banner: '#EEF2FF', dot: '#6366F1' },
  submitted:      { label: 'Submitted',     bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA', banner: '#FFF7ED', dot: '#F97316' },
  'in-production':{ label: 'In Production', bg: '#F5F3FF', color: '#6D28D9', border: '#DDD6FE', banner: '#F5F3FF', dot: '#8B5CF6' },
  'quality-check':{ label: 'Quality Check', bg: '#FFF7ED', color: '#B45309', border: '#FDE68A', banner: '#FFFBEB', dot: '#F59E0B' },
  shipped:        { label: 'Shipped',       bg: '#ECFDF5', color: '#065F46', border: '#A7F3D0', banner: '#ECFDF5', dot: '#10B981' },
  delivered:      { label: 'Delivered',     bg: '#F0FDF4', color: '#166534', border: '#BBF7D0', banner: '#F0FDF4', dot: '#22C55E' },
  refinement:     { label: 'Refinement',    bg: '#FDF4FF', color: '#7E22CE', border: '#E9D5FF', banner: '#FDF4FF', dot: '#A855F7' },
  'on-hold':      { label: 'On Hold',       bg: '#FFF1F2', color: '#BE123C', border: '#FECDD3', banner: '#FFF1F2', dot: '#E11D48' },
  completed:      { label: 'Completed',     bg: '#DCFCE7', color: '#15803D', border: '#BBF7D0', banner: '#F0FDF4', dot: '#16A34A' },
};

// Statuses offered by the status dropdown — every lifecycle status except Draft.
// No "New" status on the portals — a case starts as Submitted.
const PICKABLE_STATUSES = (Object.keys(STATUS_MAP) as CaseStatus[]).filter(st => st !== 'draft' && st !== 'new');

// Live-portal status control: a split pill (status | ▾). The left half shows
// the current status; the ▾ opens the status list with the current one ticked.
// Picking hands the status to the host, which applies it or asks first.
function StatusDropdown({ status, onPick, uat }: { status: CaseStatus; onPick?: (s: CaseStatus) => void; /** UAT: a gradient split pill, or a plain pill when it can't be changed. */ uat?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const s = STATUS_MAP[status];
  const pickable = !!onPick && status !== 'draft';

  return (
    <div ref={ref} className="relative inline-flex">
      <div className={`inline-flex items-stretch rounded-full overflow-hidden text-[13px] font-semibold ${uat && pickable ? 'text-white bg-gradient-to-r from-[#8F86F2] to-[#3578E5]' : ''}`} style={uat && pickable ? undefined : { background: s.bg, color: s.color, border: `1px solid ${uat ? s.bg : s.border}` }}>
        <span className="inline-flex items-center gap-1.5 pl-3 pr-3 py-1.5">
          {(!uat || pickable) && <CheckCircle2 className={`w-4 h-4 ${uat ? 'text-white' : 'text-[#2E7D32]'}`} />}
          {s.label}
        </span>
        {pickable && (
          <button
            onClick={() => setOpen(o => !o)}
            title="Change case status"
            aria-haspopup="listbox"
            aria-expanded={open}
            className="px-2.5 flex items-center hover:brightness-95 transition"
            style={uat ? { borderLeft: '1px solid rgba(255,255,255,.45)' } : { background: s.border, color: s.color }}
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
      {open && (
        <div role="listbox" className="absolute left-0 top-full mt-1.5 z-40 w-60 max-h-[340px] overflow-y-auto bg-white border border-[#E0E0E6] rounded-xl shadow-xl py-1">
          {PICKABLE_STATUSES.map(st => (
            <button
              key={st}
              role="option"
              aria-selected={st === status}
              onClick={() => { setOpen(false); onPick?.(st); }}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left text-[#030213] border-b border-[#F0EFF6] last:border-b-0 hover:bg-[#F8F9FC] transition-colors"
            >
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                {st === status && <CheckCircle2 className="w-4 h-4 text-[#2E7D32]" />}
              </span>
              {STATUS_MAP[st].label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const SERVICE_ICON_COLOR: Record<string, { bg: string; color: string }> = {
  'Veneers':         { bg: '#FFF7ED', color: '#F59E0B' },
  'Crown':           { bg: '#EEF4FF', color: '#4D8EF7' },
  'Retainer':        { bg: '#F0FDF4', color: '#22C55E' },
  'Night Guard':     { bg: '#F5F3FF', color: '#8B5CF6' },
  'Clear Aligners':  { bg: '#EEF4FF', color: '#3B82F6' },
  'Bridge':          { bg: '#FDF4FF', color: '#A855F7' },
  'Partial Denture': { bg: '#FFF1F2', color: '#EF4444' },
  'Full Denture':    { bg: '#ECFDF5', color: '#10B981' },
};

// ─── Case pipeline timeline ───────────────────────────────────────────────────
// Mirrors the canonical pipeline used by the invoice overlay's timeline modal.
// Each step has a label, done flag, optional timestamp/sub, and an optional
// `state` marker ('current' / 'blocked') so the UI can render the active step
// with a coloured pulse + "You are here" badge.

interface CaseTimelineStep {
  label: string;
  done: boolean;
  timestamp?: string;
  sub?: string;
  state?: 'current' | 'blocked';
}

const PIPELINE_RANK: Record<CaseStatus, number> = {
  draft: 0,
  new: 0, submitted: 1, 'in-production': 2, 'quality-check': 3,
  shipped: 4, delivered: 5,
  // Soft states stay where the case currently sits in the pipeline.
  // "Sent for Review" is an early hold — the case is paused waiting on the dentist.
  'sent-for-review': 1, 'ready-for-dispatch': 0, refinement: 3, 'on-hold': 2, completed: 5,
};

function buildCasePipeline(c: CaseForDetail): CaseTimelineStep[] {
  const rank = PIPELINE_RANK[c.status] ?? 0;
  const blocked = c.status === 'refinement' || c.status === 'on-hold';

  const stages: CaseTimelineStep[] = [
    { label: 'Created',       done: true,             timestamp: c.createdAt, sub: 'Case created' },
    { label: 'Submitted',     done: rank >= 1,        timestamp: rank >= 1 ? c.createdAt : undefined, sub: 'Sent to lab' },
    { label: 'In Production', done: rank >= 2 && !blocked, timestamp: rank >= 2 ? c.updatedAt : undefined, sub: 'Being manufactured' },
    { label: 'Quality Check', done: rank >= 3 && !blocked, timestamp: rank >= 3 ? c.updatedAt : undefined, sub: 'QA review' },
    { label: 'Shipped',       done: rank >= 4,        timestamp: rank >= 4 ? c.updatedAt : undefined, sub: 'On its way' },
    { label: 'Delivered',     done: rank >= 5,        timestamp: rank >= 5 ? c.updatedAt : undefined, sub: 'Received at clinic' },
  ];

  // Mark the live / blocked step so the UI can highlight where the case actually sits.
  if (c.status === 'refinement') {
    stages[3].state = 'blocked';
    stages[3].label = 'Refinement';
    stages[3].sub   = 'Returned for adjustments';
  } else if (c.status === 'on-hold') {
    stages[2].state = 'blocked';
    stages[2].label = 'On Hold';
    stages[2].sub   = 'Awaiting clarification';
  } else if (rank < 5) {
    stages[Math.min(rank, 5)].state = 'current';
  }
  return stages;
}

// Compact case-timeline pill — sits in the identity card header row alongside
// the case number + status, mirrors the invoice overlay's compact pill. Clicking
// opens the full horizontal timeline in a modal.
function CaseTimelinePill({ caseData, onClick }: { caseData: CaseForDetail; onClick: () => void }) {
  const pipeline = buildCasePipeline(caseData);
  const markedIdx = pipeline.findIndex(s => s.state === 'current' || s.state === 'blocked');
  const currentIdx = markedIdx >= 0
    ? markedIdx
    : (() => {
        for (let i = pipeline.length - 1; i >= 0; i--) if (pipeline[i].done) return i;
        return 0;
      })();
  const current = pipeline[currentIdx];
  const isBlocked = current.state === 'blocked';

  // Show only the steps that have actually happened (done) + the current step.
  // We don't render upcoming dots — cases can move forward and backward so future
  // steps shouldn't be predicted.
  const actualSteps = pipeline.filter((s, i) => s.done || i === currentIdx);

  return (
    <button
      onClick={onClick}
      title="Open case timeline"
      className={`inline-flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-full border hover:shadow-sm transition-all group ${
        isBlocked
          ? 'border-[#F9DCDC] bg-gradient-to-r from-[#FFF5F5] via-white to-[#FFF5F5] hover:border-[#C62828]/40'
          : 'border-[#E8EAF6] bg-gradient-to-r from-[#F5F8FF] via-white to-[#FAF7FF] hover:border-[#4D8EF7]/40'
      }`}
    >
      <span className="relative inline-flex items-center justify-center w-5 h-5 flex-shrink-0">
        <span className={`absolute inline-flex w-5 h-5 rounded-full opacity-40 animate-ping ${isBlocked ? 'bg-[#C62828]' : 'bg-[#4D8EF7]'}`} />
        <span className={`relative inline-flex items-center justify-center w-5 h-5 rounded-full ${isBlocked ? 'bg-[#C62828]' : 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]'}`}>
          {isBlocked ? <AlertTriangle className="w-2.5 h-2.5 text-white" /> : <Clock className="w-2.5 h-2.5 text-white" />}
        </span>
      </span>
      <span className="flex flex-col items-start leading-tight">
        <span className={`text-[10px] font-semibold truncate max-w-[180px] ${isBlocked ? 'text-[#C62828]' : 'text-[#030213]'}`}>
          {isBlocked ? `You are here — ${current.label}` : current.label}
        </span>
        <span className="text-[9px] text-[#717182] truncate max-w-[180px]">{current.timestamp ?? '—'}</span>
      </span>
      {/* Mini dots — only the steps that actually happened */}
      <span className="hidden sm:inline-flex items-center gap-0.5 ml-1">
        {actualSteps.map((s, i) => {
          const isCurr = i === actualSteps.length - 1 && (s.state === 'current' || s.state === 'blocked');
          const blocked = s.state === 'blocked';
          return (
            <span
              key={i}
              className={`block w-1.5 h-1.5 rounded-full ${
                isCurr
                  ? (blocked ? 'bg-[#C62828] ring-2 ring-[#C62828]/30' : 'bg-[#4D8EF7] ring-2 ring-[#4D8EF7]/30')
                  : 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]'
              }`}
            />
          );
        })}
      </span>
      <ChevronDown className="w-3 h-3 text-[#A0A0B0] group-hover:text-[#4D8EF7] transition-colors" />
    </button>
  );
}

// Full case timeline rendered inside a modal — portaled to document.body so it
// sits above the layout chrome, with no inner scroll (the timeline fits naturally).
function CaseTimelineModal({ caseData, onClose }: { caseData: CaseForDetail; onClose: () => void }) {
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
            <p className="text-sm font-semibold text-[#030213]">Case Timeline · {caseData.id}</p>
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 bg-gradient-to-br from-[#F8FAFF] via-white to-[#FAF8FF]">
            <CaseTimeline caseData={caseData} />
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// Rescan relationship entries (AC5). Creating a link writes to BOTH
// timelines — the original records the rescan that was created against it, the
// rescan records the case it came from — so either side tells the full story.
function RescanTimelineEntries({ caseId }: { caseId: string }) {
  const links = useRescanLinks();
  const originalId = originalIdOf(caseId, links);
  const rescanIds = rescanIdsOf(caseId, links);
  if (!originalId && rescanIds.length === 0) return null;

  // Both directions — a rescan that was itself re-scanned records the link it
  // came from AND every link made against it.
  const own = linkFor(caseId, links);
  const entries = [
    ...(originalId ? [{
      id: `from-${originalId}`,
      at: own?.linkedAt ?? '—',
      by: own?.linkedBy ?? '—',
      text: `This case was created as a Rescan of ${originalId}.`,
    }] : []),
    ...rescanIds.map(id => {
      const l = linkFor(id, links);
      return {
        id: `to-${id}`,
        at: l?.linkedAt ?? '—',
        by: l?.linkedBy ?? '—',
        text: `Rescan Case ${id} was created and linked to this case.`,
      };
    }),
  ];

  return (
    <div className="border-t border-[#F0EFF6] px-5 py-4 bg-white">
      <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-widest mb-2.5">Case relationships</p>
      <div className="space-y-2.5">
        {entries.map(e => (
          <div key={e.id} className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-lg bg-[#F3EEFF] flex items-center justify-center flex-shrink-0">
              <Copy className="w-3 h-3 text-[#7C3AED]" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#030213] leading-relaxed">{e.text}</p>
              <p className="text-[10px] text-[#A0A0B0] mt-0.5">{e.at} · {e.by}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Communications recorded against the case — automated and manual, email and
// WhatsApp. Failed sends are recorded too (a WhatsApp message attempted while
// the lab's account is disconnected never reaches a chat thread, so the
// timeline is the only place it can surface).
function CommunicationTimelineEntries({ caseId }: { caseId: string }) {
  const comms = useCaseCommunications(caseId);
  if (comms.length === 0) return null;

  return (
    <div className="border-t border-[#F0EFF6] px-5 py-4 bg-white">
      <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-widest mb-2.5">Communications</p>
      <div className="space-y-2.5">
        {[...comms].reverse().map(c => {
          const wa = c.channel === 'whatsapp';
          const failed = c.status === 'failed';
          const Icon = wa ? MessageCircle : Mail;
          const when = new Date(c.at);
          const stamp = Number.isNaN(when.getTime())
            ? c.at
            : `${when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · ${when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
          return (
            <div key={c.id} className="flex items-start gap-2.5">
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  failed ? 'bg-[#FEF2F2]' : wa ? 'bg-[#F0FDF4]' : 'bg-[#EEF4FF]'
                }`}
              >
                <Icon className={`w-3 h-3 ${failed ? 'text-[#DC2626]' : wa ? 'text-[#15803D]' : 'text-[#4D8EF7]'}`} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#030213] leading-relaxed">
                  {failed ? 'Failed to send' : c.status === 'queued' ? 'Queued' : 'Sent'} {wa ? 'WhatsApp message' : 'email'} to {c.recipientName}
                  <span className="font-normal text-[#717182]"> · {c.trigger === 'automated' ? 'Automated' : 'Manual'}{c.source === 'carestack' ? ' · CareStack' : ''}</span>
                </p>
                {c.subject && <p className="text-[11px] text-[#5A5568] mt-0.5 truncate" title={c.subject}>{c.subject}</p>}
                <p className="text-[10px] text-[#A0A0B0] mt-0.5">
                  {stamp} · {c.recipientAddress}
                  {c.cc ? ` · cc ${c.cc}` : ''}
                  {c.sender ? ` · from ${c.sender}` : ''}
                  {c.status === 'queued' ? ' · end-of-day digest' : ''}
                </p>
                {failed && c.failureReason && (
                  <p className="text-[10px] text-[#B91C1C] mt-0.5">{c.failureReason}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Inline case-pipeline timeline — same visual language as the invoice timeline modal.
// Renders ONLY the steps that have actually happened (done + current/blocked).
// Upcoming steps are not predicted — cases can move forward and backward.
function CaseTimeline({ caseData }: { caseData: CaseForDetail }) {
  const fullPipeline = buildCasePipeline(caseData);
  const currentIdx = (() => {
    const marked = fullPipeline.findIndex(s => s.state === 'current' || s.state === 'blocked');
    if (marked >= 0) return marked;
    for (let i = fullPipeline.length - 1; i >= 0; i--) if (fullPipeline[i].done) return i;
    return 0;
  })();
  // Slice to only the journey so far — drop everything after the current step.
  const pipeline = fullPipeline.slice(0, currentIdx + 1);
  const blockedStep = pipeline.find(s => s.state === 'blocked');
  const currentStep = pipeline.find(s => s.state === 'current');

  return (
    <div className="bg-white border border-[#E0E0E6] rounded-2xl shadow-[0_1px_2px_rgba(77,142,247,0.06)] overflow-hidden">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-[#F0EFF6] bg-gradient-to-r from-[#F5F8FF] via-white to-[#FAF7FF] flex-wrap">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
            blockedStep ? 'bg-[#C62828]' : 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]'
          }`}>
            {blockedStep ? <AlertTriangle className="w-3.5 h-3.5 text-white" /> : <Clock className="w-3.5 h-3.5 text-white" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#030213]">Case Timeline</p>
            <p className="text-[11px] text-[#717182]">{caseData.id} · {caseData.practice}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {blockedStep && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FFEBEE] border border-[#F9DCDC] text-[10px] font-bold text-[#C62828] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C62828] animate-pulse" />
              {blockedStep.label}
            </span>
          )}
          {currentStep && !blockedStep && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#EEF4FF] border border-[#C8D8FC] text-[10px] font-bold text-[#1565C0] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1565C0] animate-pulse" />
              {currentStep.label}
            </span>
          )}
        </div>
      </div>

      {/* Horizontal step layout */}
      <div className="px-4 py-5 bg-gradient-to-br from-[#F8FAFF] via-white to-[#FAF8FF]">
        <div>
          <div
            className="grid gap-0 mx-auto"
            style={{
              gridTemplateColumns: pipeline.map(() => 'minmax(0, 1fr)').join(' '),
              gridAutoFlow: 'row',
            }}
          >
            {/* Labels row */}
            {pipeline.map((step, i) => {
              const isBlockedStep = step.state === 'blocked';
              const isCurrentStep = step.state === 'current';
              const isLive = isBlockedStep || isCurrentStep;
              return (
                <div key={`label-${i}`} className="text-center px-2 pb-3">
                  {isLive && (
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider mb-1 ${
                      isBlockedStep
                        ? 'bg-[#FFEBEE] text-[#C62828] border border-[#F9DCDC]'
                        : 'bg-[#EEF4FF] text-[#1565C0] border border-[#C8D8FC]'
                    }`}>
                      <span className={`w-1 h-1 rounded-full ${isBlockedStep ? 'bg-[#C62828]' : 'bg-[#1565C0]'} animate-pulse`} />
                      You are here
                    </span>
                  )}
                  <p className={`text-xs font-semibold leading-tight ${
                    isBlockedStep ? 'text-[#C62828]' :
                    isCurrentStep ? 'text-[#1565C0]' :
                    step.done ? 'text-[#030213]' : 'text-[#A0A0B0]'
                  }`}>
                    {step.label}
                  </p>
                  {step.timestamp && (
                    <p className={`text-[10px] mt-1 leading-tight ${step.done || isLive ? 'text-[#717182]' : 'text-[#C8C8D4]'}`}>
                      {step.timestamp}
                    </p>
                  )}
                  {step.sub && (
                    <p className={`text-[10px] mt-0.5 leading-tight italic ${step.done || isLive ? 'text-[#A0A0B0]' : 'text-[#D4CEE1]'}`}>
                      {step.sub}
                    </p>
                  )}
                </div>
              );
            })}
            {/* Dots row */}
            {pipeline.map((step, i) => {
              const isLast = i === pipeline.length - 1;
              const nextDone = !isLast && pipeline[i + 1].done;
              const isBlockedStep = step.state === 'blocked';
              const isCurrentStep = step.state === 'current';
              const showPulse = isCurrentStep || isBlockedStep || (step.done && !nextDone && !isLast && !pipeline.some(s => s.state === 'current' || s.state === 'blocked'));
              return (
                <div key={`dot-${i}`} className="relative flex items-center justify-center h-6">
                  {i > 0 && (
                    <div className={`absolute left-0 right-1/2 top-1/2 -translate-y-1/2 h-0.5 ${
                      pipeline[i - 1].done && step.done ? 'bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF]' :
                      pipeline[i - 1].done && isBlockedStep ? 'bg-gradient-to-r from-[#4D8EF7] to-[#C62828]' :
                      pipeline[i - 1].done && isCurrentStep ? 'bg-gradient-to-r from-[#4D8EF7] to-[#1565C0]' :
                      pipeline[i - 1].done ? 'bg-gradient-to-r from-[#4D8EF7] to-[#E8E8EC]' : 'bg-[#E8E8EC]'
                    }`} />
                  )}
                  {!isLast && (
                    <div className={`absolute left-1/2 right-0 top-1/2 -translate-y-1/2 h-0.5 ${
                      step.done && nextDone ? 'bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF]' :
                      step.done ? 'bg-gradient-to-r from-[#A59DFF] to-[#E8E8EC]' : 'bg-[#E8E8EC]'
                    }`} />
                  )}
                  <div className="relative z-10 flex items-center justify-center">
                    {showPulse && (
                      <span className={`absolute inline-flex w-6 h-6 rounded-full opacity-30 animate-ping ${
                        isBlockedStep ? 'bg-[#C62828]' : 'bg-[#4D8EF7]'
                      }`} />
                    )}
                    <div className={`relative w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                      isBlockedStep
                        ? 'bg-[#C62828] border-[#C62828] shadow-sm shadow-[#C62828]/40'
                        : isCurrentStep
                          ? 'bg-white border-[#1565C0] ring-2 ring-[#1565C0]/30'
                          : step.done
                            ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] border-transparent shadow-sm shadow-[#4D8EF7]/40'
                            : 'bg-white border-[#D4CEE1]'
                    }`}>
                      {isBlockedStep
                        ? <AlertTriangle className="w-2.5 h-2.5 text-white" />
                        : isCurrentStep
                          ? <span className="w-1.5 h-1.5 rounded-full bg-[#1565C0]" />
                          : step.done
                            ? <Check className="w-3 h-3 text-white" strokeWidth={3} />
                            : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Relationship events — a rescan link is recorded on BOTH timelines. */}
      <RescanTimelineEntries caseId={caseData.id} />

      {/* Every message sent on this case, and every send that failed. */}
      <CommunicationTimelineEntries caseId={caseData.id} />
    </div>
  );
}

// ─── Tooth Chart — illustrated image with selected-teeth chips ────────────────
// The realistic tooth illustration is dropped in as a single image; selected
// tooth numbers from the order are surfaced as colored chips above and below
// it so they're still easy to scan at a glance.

// FDI tooth-number arrays — kept for future per-tooth selection / quadrant overlay
// (the chart currently just shows the illustrated image).
// const UPPER_TEETH = [18,17,16,15,14,13,12,11, 21,22,23,24,25,26,27,28];
// const LOWER_TEETH = [48,47,46,45,44,43,42,41, 31,32,33,34,35,36,37,38];

function ToothChart({ compact = false }: {
  // Kept for backwards compatibility with existing call sites — values are not
  // rendered as separate badge rows any more, the chart only shows the illustration.
  selectedUpper?: number[];
  selectedLower?: number[];
  compact?: boolean;
}) {
  const w = compact ? 200 : 240;
  return (
    <div className="flex justify-center">
      <img
        src="/dental-arch.svg"
        alt="Dental arch chart"
        style={{ width: w, height: 'auto' }}
        className="flex-shrink-0 select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
}

// ─── Lab Notes Modal ──────────────────────────────────────────────────────────

export function LabNotesModal({ onClose, expanded, onToggleExpand }: { onClose: () => void; expanded: boolean; onToggleExpand: () => void; }) {
  const [body, setBody] = useState('');
  const toolbarBtn = 'w-7 h-7 rounded-md hover:bg-[#F0EFF6] flex items-center justify-center text-[#5A5568] transition-colors';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]" onClick={onClose} />
      <div
        className={`relative bg-white rounded-2xl shadow-2xl flex flex-col transition-all ${
          expanded ? 'w-[90vw] h-[88vh]' : 'w-full max-w-xl max-h-[80vh]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#F0EFF6]">
          <button onClick={onToggleExpand} title={expanded ? 'Collapse' : 'Expand'} className="w-7 h-7 rounded-md hover:bg-[#F0EFF6] flex items-center justify-center text-[#5A5568] transition-colors">
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <h3 className="text-sm font-semibold text-[#030213]">Lab Notes</h3>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-[#F3F3F5] flex items-center justify-center text-[#717182] hover:bg-[#E8E8EC] transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Empty-state title row */}
        <div className="px-5 py-4 text-center text-[#A0A0B0] text-sm">Notes</div>

        {/* Rich text toolbar */}
        <div className="px-3 py-2 border-y border-[#F0EFF6] flex items-center gap-0.5 flex-wrap">
          <button className={toolbarBtn} title="Bold"><Bold className="w-3.5 h-3.5" /></button>
          <button className={toolbarBtn} title="Italic"><Italic className="w-3.5 h-3.5" /></button>
          <button className={toolbarBtn} title="Underline"><Underline className="w-3.5 h-3.5" /></button>
          <button className={toolbarBtn} title="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
          <span className="w-px h-4 bg-[#E0E0E6] mx-1" />
          <button className={toolbarBtn} title="Code"><CodeIcon className="w-3.5 h-3.5" /></button>
          <button className={toolbarBtn} title="Superscript"><Superscript className="w-3.5 h-3.5" /></button>
          <button className={toolbarBtn} title="Subscript"><Subscript className="w-3.5 h-3.5" /></button>
          <span className="w-px h-4 bg-[#E0E0E6] mx-1" />
          <button className={toolbarBtn} title="Undo"><Undo2 className="w-3.5 h-3.5" /></button>
          <button className={toolbarBtn} title="Redo"><Redo2 className="w-3.5 h-3.5" /></button>
        </div>

        {/* Body */}
        <div className="flex-1 px-5 py-4 overflow-y-auto">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your notes here…"
            className="w-full h-full min-h-[140px] resize-none outline-none text-sm text-[#030213] placeholder:text-[#A0A0B0]"
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#F0EFF6] flex items-center justify-between bg-[#FAFBFC]">
          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-white transition-colors">
            <Paperclip className="w-3.5 h-3.5" />
            Attach Files
          </button>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-3 py-1.5 text-xs font-medium border border-[#E0E0E6] rounded-lg text-[#5A5568] hover:bg-white transition-colors">
              Cancel
            </button>
            <button onClick={onClose} className="px-4 py-1.5 text-xs font-semibold bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white rounded-lg hover:opacity-90 transition-opacity">
              Save Note
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Viewer & Order-form panels ───────────────────────────────────────────────

function ScanViewer({ format, onFormatChange }: { format: ViewerFormat; onFormatChange: (f: ViewerFormat) => void }) {
  // A host's own order form (OrderFormSlot) sets the height of the row beside it: side by side, the viewer
  // stretches to match it. Without one (the portal) it keeps its fixed height.
  const matchForm = !!useContext(OrderFormSlot)?.render;
  return (
    <div className={`relative bg-[#F0F2F7] rounded-xl border border-[#E0E0E6] overflow-hidden flex items-center justify-center ${matchForm ? 'h-[320px] lg:h-auto lg:min-h-[320px]' : 'h-[320px]'}`}>
      {/* Format tabs */}
      <div className="absolute top-3 left-3 inline-flex items-center bg-white border border-[#E0E0E6] rounded-lg overflow-hidden text-[11px] font-semibold">
        {(['3D','PLY','STL','OBJ'] as ViewerFormat[]).map((f) => (
          <button
            key={f}
            onClick={() => onFormatChange(f)}
            className={`px-2.5 py-1 transition-colors ${format === f ? 'text-[#4D8EF7]' : 'text-[#717182] hover:text-[#030213]'}`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Top-right tool cluster */}
      <div className="absolute top-3 right-3 inline-flex items-center gap-1 bg-[#1B1B2D] rounded-lg p-1.5">
        <button className="w-7 h-7 rounded-md bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center" title="Annotate">
          <Palette className="w-3.5 h-3.5 text-white" />
        </button>
        <button className="w-7 h-7 rounded-md hover:bg-white/10 flex items-center justify-center text-white/80" title="Crop">
          <Maximize className="w-3.5 h-3.5" />
        </button>
        <button className="w-7 h-7 rounded-md hover:bg-white/10 flex items-center justify-center text-white/80" title="More">
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Placeholder render — show the rendered teeth image while no real scan is attached.
          Drop a custom PNG into /public/teeth-3d.png and it will be picked up automatically;
          otherwise the existing dental-arch.svg is used as a fallback. */}
      <img
        src="/teeth-3d.png"
        alt="Teeth preview"
        className="max-h-[80%] max-w-[80%] object-contain select-none pointer-events-none"
        draggable={false}
        onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/dental-arch.svg'; }}
      />

      {/* Bottom viewer controls */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 bg-[#1B1B2D] rounded-full px-2 py-1.5">
        {[Minus, Plus, RotateCw, Maximize, Palette].map((Icon, i) => (
          <button
            key={i}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
              i === 4 ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]' : 'hover:bg-white/10'
            }`}
          >
            <Icon className="w-3.5 h-3.5 text-white" />
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Full View modal — expanded 3D + order form + teeth chart ────────────────
// Compact centered modal — shows ONLY the Order form + Lab Documents tabs.
// Opened from the Eye icon in the Cases list so users can scan the form
// details without leaving the listing or loading the 3D viewer.
export function OrderFormModal({ caseData, onClose, onPrint }: {
  caseData: CaseForDetail;
  onClose: () => void;
  /** When given, Print is live: a footer Print button runs it (the offline-lab dispatch step). */
  onPrint?: () => void;
}) {
  const [orderTab, setOrderTab] = useState<'order-form' | 'lab-documents'>('order-form');

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
            <div>
              <p className="text-sm font-semibold text-[#030213]">Order Form · {caseData.id}</p>
              <p className="text-[11px] text-[#717182] mt-0.5">{caseData.patientName} · {caseData.practice}</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab bar */}
          <div className="flex items-center border-b border-[#F0EFF6] px-5">
            <button
              onClick={() => setOrderTab('order-form')}
              className={`inline-flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 transition-colors ${
                orderTab === 'order-form' ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'
              }`}
            >
              <Eye className="w-4 h-4" />
              Order form
            </button>
            <button
              onClick={() => setOrderTab('lab-documents')}
              className={`inline-flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 transition-colors ${
                orderTab === 'lab-documents' ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'
              }`}
            >
              <FolderOpen className="w-4 h-4" />
              Lab Documents
            </button>
            <button onClick={onPrint} className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#4D8EF7] hover:underline">
              <Printer className="w-3 h-3" />
              Print
            </button>
          </div>

          {/* Body */}
          {orderTab === 'order-form' ? (
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {caseData.source === 'post' && <PostPrintBanner />}
              <OrderFormBody caseData={caseData} />
            </div>
          ) : (
            <div className="flex-1 p-5 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F0EFF6] flex items-center justify-center">
                <FolderOpen className="w-7 h-7 text-[#C8C0F0]" />
              </div>
              <p className="text-sm text-[#A0A0B0]">No lab documents uploaded for this case yet.</p>
            </div>
          )}
          {onPrint && (
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#F0EFF6]">
              <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-[#5A5568] border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors">Close</button>
              <button onClick={onPrint} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity">
                <Printer className="w-3.5 h-3.5" />
                Print order form
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}

// Mirrors the production "Full View" overlay: 3 columns side-by-side that
// expand to fill the screen. The compact inline panels remain on the page —
// this modal is just a richer reading view. Exported so the Case Detail page
// can also open the same overlay from its action bar.
export function FullViewModal({ caseData, onClose, onOpenNotes }: {
  caseData: CaseForDetail;
  onClose: () => void;
  onOpenNotes: () => void;
}) {
  const [viewerFormat, setViewerFormat] = useState<ViewerFormat>('3D');
  const [orderTab, setOrderTab] = useState<'order-form' | 'lab-documents'>('order-form');
  const orderFormHost = useContext(OrderFormSlot);

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex flex-col bg-white">
      {/* ── Top action bar — case ID + actions + close ── */}
      <div className="flex items-center justify-between px-6 py-3.5 border-b border-[#F0EFF6] bg-white flex-shrink-0">
        <h2 className="text-lg font-semibold text-[#030213]">{caseData.id}</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenNotes}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#030213] text-white text-sm font-semibold hover:bg-[#1B1B2D] transition-colors"
          >
            Notes
            <StickyNote className="w-3.5 h-3.5" />
          </button>
          <button className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EEF4FF] border border-[#C8D8FC] text-sm font-medium text-[#1565C0] hover:bg-[#DBEAFE] transition-colors">
            Download all files
            <Download className="w-3.5 h-3.5" />
          </button>
          <button onClick={onClose} className="w-9 h-9 rounded-full bg-[#F3F3F5] flex items-center justify-center text-[#717182] hover:bg-[#E8E8EC] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Body — 3 columns: viewer | order tabs | creation + teeth chart ── */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] overflow-hidden">

        {/* Left — large 3D viewer with thumbnail switcher */}
        <div className="relative bg-[#F0F2F7] border-r border-[#F0EFF6] overflow-hidden flex items-center justify-center">
          <div className="absolute top-4 left-4 inline-flex items-center bg-white border border-[#E0E0E6] rounded-lg overflow-hidden text-xs font-semibold">
            {(['3D','PLY','STL','OBJ'] as ViewerFormat[]).map((f) => (
              <button
                key={f}
                onClick={() => setViewerFormat(f)}
                className={`px-3 py-1.5 transition-colors ${viewerFormat === f ? 'text-[#4D8EF7]' : 'text-[#717182] hover:text-[#030213]'}`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="absolute top-4 right-4 inline-flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${i === 0 ? 'bg-white border border-[#E0E0E6] ring-2 ring-[#4D8EF7]/30' : 'bg-[#1B1B2D]/80 hover:bg-[#1B1B2D]'}`}
                title={`View ${i + 1}`}
              >
                <img src="/dental-arch.svg" alt="" className="w-5 h-5 object-cover" style={{ filter: i === 0 ? 'none' : 'brightness(2) invert(0.9)' }} />
              </button>
            ))}
          </div>
          <img
            src="/teeth-3d.png"
            alt="Teeth preview"
            className="max-h-[70%] max-w-[70%] object-contain select-none pointer-events-none"
            draggable={false}
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/dental-arch.svg'; }}
          />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 bg-[#1B1B2D] rounded-full px-2 py-1.5">
            {[Minus, Plus, RotateCw, Maximize, Palette].map((Icon, i) => (
              <button
                key={i}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${i === 4 ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]' : 'hover:bg-white/10'}`}
              >
                <Icon className="w-3.5 h-3.5 text-white" />
              </button>
            ))}
          </div>
        </div>

        {/* Right — Order form panel (tabs + form sections + creation + teeth chart all together) */}
        <div className="relative flex flex-col bg-white overflow-hidden">
          {/* Tab bar */}
          <div className="flex items-center border-b border-[#F0EFF6] px-5">
            <button
              onClick={() => setOrderTab('order-form')}
              className={`inline-flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 transition-colors ${
                orderTab === 'order-form' ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'
              }`}
            >
              <Eye className="w-4 h-4" />
              Order form
            </button>
            <button
              onClick={() => setOrderTab('lab-documents')}
              className={`inline-flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 transition-colors ${
                orderTab === 'lab-documents' ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'
              }`}
            >
              <FolderOpen className="w-4 h-4" />
              Internal Documents
            </button>
          </div>

          {orderTab === 'order-form' ? (
            <div className="flex-1 overflow-y-auto">
              <div className="p-5 space-y-4">
                {caseData.source === 'post' && <PostPrintBanner />}
                <OrderFormBody caseData={caseData} wide />
              </div>
            </div>
          ) : (
            <div className="p-5 flex flex-col items-center justify-center text-center gap-3 flex-1">
              <div className="w-14 h-14 rounded-2xl bg-[#F0EFF6] flex items-center justify-center">
                <FolderOpen className="w-7 h-7 text-[#C8C0F0]" />
              </div>
              <p className="text-sm text-[#A0A0B0]">No internal documents uploaded for this case yet.</p>
            </div>
          )}

          {/* Floating Print button — sits over the Order form panel */}
          <button onClick={orderFormHost?.onPrint} className="absolute bottom-5 right-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white text-sm font-semibold hover:opacity-90 transition-opacity shadow-lg shadow-[#4D8EF7]/30">
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// ─── Prescription Tab — main content ──────────────────────────────────────────

function PrescriptionTab({ caseData, onOpenNotes, onOpenFullView }: {
  caseData: CaseForDetail;
  onOpenNotes: () => void;
  onOpenFullView: () => void;
}) {
  const [orderOpen, setOrderOpen] = useState(true);
  const [viewerFormat, setViewerFormat] = useState<ViewerFormat>('3D');
  const selectedTeeth = [11,12,13,17,18,21,22,23,24,25,26,27,28];

  return (
    <div className="space-y-4">
      {/* ── Action bar — Notes / Download / Full view ── */}
      <div className="bg-white border border-[#E0E0E6] rounded-xl px-3 py-2 flex items-center justify-end gap-2">
        <button
          onClick={onOpenNotes}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-semibold hover:bg-[#1B1B2D] transition-colors"
        >
          Notes
          <StickyNote className="w-3.5 h-3.5" />
        </button>
        <button
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-[#F8F9FC] transition-colors"
        >
          Download all files
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onOpenFullView}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-[#F8F9FC] transition-colors"
        >
          Full View
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ── Case instructions ── */}
      <div className="bg-white border border-[#E0E0E6] rounded-xl px-5 py-4">
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-xs font-semibold text-[#717182]">Case Instructions</p>
          <span className="text-[10px] text-[#A0A0B0]">Updated: {caseData.updatedAt}</span>
        </div>
        <p className="text-xs text-[#A0A0B0]">No additional instructions provided.</p>
      </div>

      {/* ── 3D viewer + Order form (side-by-side, stacked on mobile) ── */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        {/* Left: scan viewer */}
        <ScanViewer format={viewerFormat} onFormatChange={setViewerFormat} />

        {/* Right: Order form / (Label) / Lab Documents tabs */}
        <OrderFormPanel caseData={caseData} />
      </div>

      {/* ── Order details accordion ── */}
      <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
        <button
          onClick={() => setOrderOpen((v) => !v)}
          className="w-full flex items-center justify-between px-5 py-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] flex items-center justify-center">
              <FileText className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-[#030213]">Order details</p>
              <p className="text-[10px] text-[#A0A0B0]">#{caseData.id}</p>
            </div>
          </div>
          {orderOpen ? <ChevronUp className="w-4 h-4 text-[#A0A0B0]" /> : <ChevronDown className="w-4 h-4 text-[#A0A0B0]" />}
        </button>

        {orderOpen && (
          <div className="border-t border-[#F0EFF6] px-5 py-5">
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center">
                    <span className="text-sm font-bold text-white">{(caseData.services[0] ?? 'S').slice(0, 1)}</span>
                  </div>
                  <span className="text-sm font-semibold text-[#030213]">{caseData.services[0] ?? 'Service'}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-8 gap-y-4 max-w-md">
                  <KV label="Tooth/Arch" value={selectedTeeth.join(', ')} />
                  <KV label="Material" value="—" muted />
                  <KV label="Tooth Shade" value="—" muted />
                  <KV label="Order Type" value="NHS" />
                  <KV label="Delivery Date" value={caseData.requestedDelivery ?? '—'} />
                </div>
              </div>
              <div className="flex flex-col gap-4 items-center">
                <ToothChart selectedUpper={selectedTeeth} selectedLower={[]} compact />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Attachment files / Scans ── */}
      <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-[#F0EFF6]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#F0EFF6] flex items-center justify-center">
              <Download className="w-4 h-4 text-[#717182]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#030213]">Attachment files / Scans</p>
              <p className="text-[10px] text-[#A0A0B0]">No attached files</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-[#F8F9FC] transition-colors">
              <Download className="w-3.5 h-3.5" />
              Download all
            </button>
            <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF4FF] border border-[#C8D8FC] text-xs font-medium text-[#1565C0] hover:bg-[#DBEAFE] transition-colors">
              <FileText className="w-3.5 h-3.5" />
              All
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="px-5 py-10 text-center">
          <p className="text-xs text-[#A0A0B0]">No files attached</p>
        </div>
      </div>
    </div>
  );
}

// ─── Service Mini Timeline — compact progress strip on each summary card ─────────
// Six-stage horizontal track: New → Submitted → In Production → QC → Shipped → Delivered.
// Active dot pulses; blocked stages (on-hold / refinement) render a red warning dot.
// Clicking the strip opens the full CaseTimelineModal.
function ServiceMiniTimeline({ status, onClick }: { status: CaseStatus; onClick?: () => void }) {
  const rank    = PIPELINE_RANK[status] ?? 0;
  const blocked = status === 'refinement' || status === 'on-hold';

  const STAGES = ['Created', 'Submitted', 'In Prod.', 'QC', 'Shipped', 'Delivered'];

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-1 py-1.5 px-1 rounded-lg hover:bg-[#F5F8FF] transition-colors group border border-transparent hover:border-[#D8E6FF]"
      title="View full case timeline"
    >
      {/* 6-dot track with connecting lines */}
      <div className="flex items-center flex-1 min-w-0">
        {STAGES.flatMap((label, i) => {
          const done      = i < rank;
          const isCurrent = i === rank;
          const isBlock   = blocked && isCurrent;
          const items = [];
          if (i > 0) {
            items.push(
              <div
                key={`line-${i}`}
                className={`flex-1 h-px ${rank >= i ? 'bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF]' : 'bg-[#E8E8EC]'}`}
              />
            );
          }
          items.push(
            <div key={`dot-${i}`} className="relative flex-shrink-0" title={label}>
              {isCurrent && !isBlock && (
                <span className="absolute -inset-1 rounded-full bg-[#4D8EF7] opacity-20 animate-ping" />
              )}
              <div className={`relative w-3 h-3 rounded-full flex items-center justify-center ${
                isBlock   ? 'bg-[#C62828]' :
                isCurrent ? 'bg-white border-2 border-[#4D8EF7]' :
                done      ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]' :
                            'bg-[#F0EFF6] border border-[#E0E0E6]'
              }`}>
                {isBlock  && <AlertTriangle className="w-1.5 h-1.5 text-white" />}
                {!isBlock && done && <Check className="w-1.5 h-1.5 text-white" strokeWidth={3.5} />}
              </div>
            </div>
          );
          return items;
        })}
      </div>
      {/* Current stage label */}
      <span className={`ml-2 text-[10px] font-semibold flex-shrink-0 whitespace-nowrap ${
        blocked ? 'text-[#C62828]' : 'text-[#4D8EF7] group-hover:text-[#1565C0]'
      }`}>
        {blocked
          ? (STATUS_MAP[status]?.label ?? STAGES[rank])
          : (STAGES[Math.min(rank, STAGES.length - 1)] ?? '—')}
      </span>
    </button>
  );
}

/** A draft prescription linked to this case: only its new stage(s) are drafts. */
interface MatchedDraft {
  id: string;
  serviceName: string;
  stages: string[];
  dates: Record<string, string | null>;
  createdAt: string;
}

// ─── Case Summary Overview — shown on the default "Case Summary" top tab ────────
// One card per service item. Cards are clickable (navigates to that service tab)
// and surface: status-change dropdown, mini pipeline timeline, and a quick
// "Mark as Received" action — all without leaving the summary view.
// ── Delivery countdown helper — works off the case-wide DD-MMM-YYYY format ────
// Used by the summary cards to surface an at-a-glance "due in N days / Overdue /
// Due today" indicator next to the formatted delivery date. Today is pegged to
// the current demo date (2026-05-26) so the static mock data stays meaningful.
const SUMMARY_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] as const;
function parseSummaryDate(dateStr: string | null): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts;
  const mi = SUMMARY_MONTHS.indexOf(m as typeof SUMMARY_MONTHS[number]);
  if (mi < 0) return null;
  const dt = new Date(Number(y), mi, Number(d));
  return isNaN(dt.getTime()) ? null : dt;
}
function deliveryCountdown(dateStr: string | null): { label: string; tone: 'overdue' | 'today' | 'soon' | 'future' } | null {
  const target = parseSummaryDate(dateStr);
  if (!target) return null;
  const today = new Date(2026, 4, 26); // 2026-05-26
  const ms = target.getTime() - today.getTime();
  const days = Math.round(ms / (1000 * 60 * 60 * 24));
  if (days < 0)  return { label: 'Overdue',          tone: 'overdue' };
  if (days === 0) return { label: 'Due today',       tone: 'today'   };
  if (days <= 3)  return { label: `in ${days} ${days === 1 ? 'day' : 'days'}`, tone: 'soon' };
  return { label: `in ${days} days`, tone: 'future' };
}

function CaseSummaryOverview({
  serviceItems,
  caseData,
  onSelectService,
  onOpenTimeline,
  onMarkReceived,
  drafts = [],
  onOpenDraft,
  readOnlyStatus = false,
  canReceive = true,
  v2 = false,
}: {
  /** 7-Dec · Portal v2: cards in the Lab Work listing's style (compact, step timeline, no filler). */
  v2?: boolean;
  /** Clinics can't change a status; their only route is receiving. */
  readOnlyStatus?: boolean;
  /** False while the lab doesn't have the case yet: no receiving on the cards, denture stages included. */
  canReceive?: boolean;
  drafts?: MatchedDraft[];
  onOpenDraft?: (draftId: string) => void;
  serviceItems: ServiceItem[];
  caseData: CaseForDetail;
  onSelectService: (id: string) => void;
  onOpenTimeline?: () => void;
  /** "Mark as Received" — the host confirms receipt (date/time, user, notes). */
  onMarkReceived?: (si: ServiceItem) => void;
}) {
  const { live } = useUatLook();
  // Per-card status state — starts from the service item's initial status
  const [cardStatuses, setCardStatuses] = useState<Record<string, CaseStatus>>(
    () => Object.fromEntries(serviceItems.map(si => [si.id, si.status])) as Record<string, CaseStatus>
  );
  // Which card's status dropdown is currently open (null = none)
  const [openStatusId, setOpenStatusId] = useState<string | null>(null);
  // Delivery dates edited on the cards ("DD-MMM-YYYY"), keyed by service id,
  // or service id + stage for a denture's next stage.
  const [dateEdits, setDateEdits] = useState<Record<string, string | null>>({});
  // Denture cards — stages ordered from the card ("New Stage Order") and
  // stages ticked as received, keyed by service id / service id + stage.
  const [addedStages, setAddedStages] = useState<Record<string, StageRow[]>>({});
  const [receivedStages, setReceivedStages] = useState<Set<string>>(new Set());
  const [stagePickerFor, setStagePickerFor] = useState<ServiceItem | null>(null);
  // 11-Dec: every service (and each stage of a staged one) carries its own score.
  const { scoreCase: scoreSvc } = useCaseScoring();
  const svcScoreOf = (si: ServiceItem): ScoredService | undefined => scoreSvc({ ...caseData, serviceItems: [si] } as any).services[0];
  const dentureRowsOf = (si: ServiceItem): StageRow[] =>
    [...stageRowsFor(caseData.id, caseData.createdAt, si), ...(addedStages[si.id] ?? [])]
      .map(r => receivedStages.has(`${si.id}::${r.stage}`) ? { ...r, status: 'delivered' as CaseStatus } : r)
      .sort((a, b) => DENTURE_STAGES.indexOf(a.stage) - DENTURE_STAGES.indexOf(b.stage));

  const summaryFiller = (
    <div className="relative flex-1 min-h-0 overflow-hidden pointer-events-none" aria-hidden>
      <div className="absolute inset-0 flex items-center justify-center py-2 select-none">
        <CasesIcon className="h-full max-h-28 w-auto aspect-square max-w-full text-[#A0A0B0] opacity-[0.06]" />
      </div>
    </div>
  );

  return (
    <div className={v2 ? "grid grid-cols-1 xl:grid-cols-2 gap-3 items-start" : "grid grid-cols-1 md:grid-cols-2 md:auto-rows-fr gap-4"} onClick={() => setOpenStatusId(null)}>
      {/* Latest card: a linked draft prescription, only its new stage(s) are drafts. */}
      {drafts.map(d => (
        <div
          key={d.id}
          onClick={() => onOpenDraft?.(d.id)}
          className="relative bg-[#FFFDF5] border border-dashed border-[#FDE68A] rounded-xl p-5 hover:shadow-md hover:border-[#F5C84C] transition-all cursor-pointer flex flex-col gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#FFF8E1]">
                <Pencil className="w-5 h-5 text-[#A16207]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#030213]">{d.serviceName}</p>
                <p className="text-[11px] text-[#717182]">{d.stages.length} new stage{d.stages.length === 1 ? '' : 's'} · from {d.id}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-[#FFF8E1] text-[#A16207] border-[#FDE68A] whitespace-nowrap">
              <Pencil className="w-3 h-3" />
              Draft - New Stage
            </span>
          </div>
          <div className="border border-[#FDE68A]/70 rounded-lg divide-y divide-[#FDE68A]/50 bg-white overflow-hidden">
            {d.stages.map(st => (
              <div key={st} className="flex items-center justify-between gap-2 px-3 py-1.5">
                <span className="text-xs font-semibold text-[#030213]">{st}</span>
                <span className="text-[11px] text-[#717182]">{d.dates[st] ?? 'No date'}</span>
              </div>
            ))}
          </div>
          <div className="relative flex-1 min-h-0 overflow-hidden pointer-events-none" aria-hidden>
            <div className="absolute inset-0 flex items-center justify-center py-2 select-none">
              <Pencil className="h-full max-h-24 w-auto aspect-square max-w-full text-[#A16207] opacity-[0.07]" strokeWidth={1.25} />
            </div>
          </div>
          <div className="mt-auto flex justify-end pt-3 border-t border-[#FDE68A]/60">
            <button
              onClick={(e) => { e.stopPropagation(); onOpenDraft?.(d.id); }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#A16207] border border-[#FDE68A] hover:bg-[#FFF8E1] transition-colors whitespace-nowrap"
            >
              Open draft
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
      {serviceItems.map((si) => {
        const currentStatus = (cardStatuses[si.id] ?? si.status) as CaseStatus;
        const s       = STATUS_MAP[currentStatus];
        const iStyle  = SERVICE_ICON_COLOR[si.name] ?? { bg: '#FFF7ED', color: '#F59E0B' };
        const isReceived = currentStatus === 'delivered' || currentStatus === 'completed';
        const toothCount   = si.fdi?.length ?? 0;
        const orderType    = si.orderType ?? '—';
        const isNHS        = orderType === 'NHS';
        const isPrivate    = orderType === 'Private';
        const scanCount    = si.scanFileCount   ?? 0;
        const attachCount  = si.attachmentCount ?? 0;
        // Denture: no service-level date — the card shows the next open stage.
        const dentureRows  = isDentureService(si.name) ? dentureRowsOf(si) : null;
        const nextStage    = dentureRows ? nextStageRow(dentureRows) : null;
        const dateKey      = nextStage ? `${si.id}::${nextStage.stage}` : si.id;
        const cardDelivery = dateKey in dateEdits
          ? dateEdits[dateKey]
          : isDentureService(si.name) ? (nextStage?.date ?? null) : si.deliveryDate;
        const countdown    = deliveryCountdown(cardDelivery);
        const svcScore     = svcScoreOf(si);
        const countdownTone =
          countdown?.tone === 'overdue' ? 'bg-[#FFEBEE] text-[#C62828] border-[#F9DCDC]' :
          countdown?.tone === 'today'   ? 'bg-[#FFF7ED] text-[#B45309] border-[#FED7AA]' :
          countdown?.tone === 'soon'    ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]' :
                                          'bg-[#EEF4FF] text-[#1565C0] border-[#C8D8FC]';

        return (
          <div
            key={si.id}
            onClick={() => { setOpenStatusId(null); onSelectService(si.id); }}
            className={v2
              ? "relative bg-white border border-[#E0E0E6] rounded-xl px-4 py-3 hover:shadow-[0_4px_14px_rgba(3,2,19,0.07)] transition-shadow cursor-pointer group flex flex-col gap-2.5"
              : "relative bg-white border border-[#E0E0E6] rounded-xl p-5 hover:shadow-md hover:border-[#C8C0F0] transition-all cursor-pointer group flex flex-col gap-3 overflow-hidden"}
          >
            {/* ── Decorative dental-arch corner cue (gives way to the service score) ── */}
            {!v2 && !svcScore?.configured && <img
              src="/dental-arch.svg"
              alt=""
              aria-hidden
              className="absolute top-2 right-2 w-10 h-10 opacity-30 pointer-events-none select-none"
              draggable={false}
            />}

            {/* ── Header row: icon + name + status dropdown ── */}
            <div className="flex items-start justify-between gap-3">
              <div className={`flex items-center min-w-0 ${v2 ? 'gap-2.5' : 'gap-3'}`}>
                <div
                  className={v2 ? 'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0' : 'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0'}
                  style={{ background: iStyle.bg }}
                >
                  <span className={v2 ? 'text-sm font-bold' : 'text-base font-bold'} style={{ color: iStyle.color }}>
                    {si.name.charAt(0)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className={v2 ? 'text-[14px] font-semibold text-[#030213] truncate' : 'text-sm font-semibold text-[#030213]'}>{si.name}</p>
                  <p className={v2 ? 'text-xs text-[#5A5568] truncate' : 'text-[11px] text-[#717182]'}>
                    {(() => {
                      const st = getStaging(si);
                      if (st?.mode === 'catalog') return `${dentureRowsOf(si).length} stages`;
                      if (st?.mode === 'phased')  return 'Phasing enabled';
                      return si.phases ? `${si.phases.length} phases` : 'Single phase';
                    })()}
                    {v2 && <span className="text-[#8A8A9A]"> · Updated {caseData.updatedAt}</span>}
                  </p>
                  {!v2 && <p className="text-[10px] text-[#A0A0B0] mt-0.5">Updated: {caseData.updatedAt}</p>}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
              {/* 11-Dec: the service's own score (a staged service averages its stages). */}
              {!live && svcScore?.configured && (
                <span onClick={(e) => e.stopPropagation()} className="relative z-10">
                  <ScoreBadge score={partScore(si.name, svcScore)} size="xs" />
                </span>
              )}
              {/* Clickable status pill → opens per-card status-change dropdown */}
              <div className={`relative flex-shrink-0 z-10 ${dentureRows ? "hidden" : ""}`} onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => { if (!readOnlyStatus) setOpenStatusId(openStatusId === si.id ? null : si.id); }}
                  disabled={readOnlyStatus}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-opacity ${readOnlyStatus ? 'cursor-default' : 'hover:opacity-80'}`}
                  style={{ background: s.bg, color: s.color, borderColor: s.border }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.dot }} />
                  {s.label}
                  {!readOnlyStatus && <ChevronDown className="w-3 h-3 opacity-60" />}
                </button>
                {openStatusId === si.id && (
                  <div className="absolute right-0 top-full mt-1 z-30 bg-white border border-[#E0E0E6] rounded-lg shadow-xl py-1 min-w-[180px]">
                    {PICKABLE_STATUSES.map((st) => {
                      const ss = STATUS_MAP[st];
                      return (
                        <button
                          key={st}
                          onClick={() => {
                            setCardStatuses(prev => ({ ...prev, [si.id]: st }));
                            setOpenStatusId(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#F8F9FC] transition-colors flex items-center gap-2"
                        >
                          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: ss.dot }} />
                          <span className="text-xs text-[#030213] flex-1">{ss.label}</span>
                          {currentStatus === st && <Check className="w-3 h-3 text-[#4D8EF7]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              </div>
            </div>

            {v2 ? (
              /* Listing-style facts: plain chips, files as counts at the end. */
              <div className="flex items-center flex-wrap gap-1.5">
                {[isDentureService(si.name) && toothCount > 0 ? archLabel(si.fdi ?? []) : `${toothCount} ${toothCount === 1 ? 'tooth' : 'teeth'}`, si.material ?? '—', `Shade ${si.shade ?? '—'}`].map((t, k) => (
                  <span key={k} className="inline-flex items-center h-6 px-2 rounded-md bg-[#F6F7FA] border border-[#EDEDF2] text-[11px] font-medium text-[#3A3A4A]">{t}</span>
                ))}
                <span className={`inline-flex items-center h-6 px-2 rounded-md border text-[11px] font-semibold ${isNHS ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' : isPrivate ? 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]' : 'bg-[#F6F7FA] text-[#3A3A4A] border-[#EDEDF2]'}`}>{orderType}</span>
                <span className="ml-auto inline-flex items-center gap-3 text-[11px] text-[#5A5568]">
                  <span className="inline-flex items-center gap-1" title={`${scanCount} scan file${scanCount === 1 ? '' : 's'}`}><ScanLine className="w-3.5 h-3.5" aria-hidden />{scanCount}</span>
                  <span className="inline-flex items-center gap-1" title={`${attachCount} attachment${attachCount === 1 ? '' : 's'}`}><Paperclip className="w-3.5 h-3.5" aria-hidden />{attachCount}</span>
                </span>
              </div>
            ) : (
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F8F9FC] text-[#5A5568] border border-[#E0E0E6]">
                {isDentureService(si.name) && toothCount > 0 ? archLabel(si.fdi ?? []) : `${toothCount} ${toothCount === 1 ? 'tooth' : 'teeth'}`}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F8F9FC] text-[#5A5568] border border-[#E0E0E6]">
                {si.material ?? '—'}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F8F9FC] text-[#5A5568] border border-[#E0E0E6]">
                Shade {si.shade ?? '—'}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  isNHS
                    ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                    : isPrivate
                      ? 'bg-[#F5F3FF] text-[#7C3AED] border-[#DDD6FE]'
                      : 'bg-[#F8F9FC] text-[#5A5568] border-[#E0E0E6]'
                }`}
              >
                {orderType}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#EEF4FF] text-[#1565C0] border border-[#C8D8FC]" title={`${scanCount} scan file${scanCount === 1 ? '' : 's'}`}>
                {scanCount} scan{scanCount === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F5F3FF] text-[#7C3AED] border border-[#DDD6FE]" title={`${attachCount} attachment${attachCount === 1 ? '' : 's'}`}>
                <Paperclip className="w-2.5 h-2.5" />
                {attachCount}
              </span>
            </div>
            )}

            {/* ── Phase progress (multi-phase services only) — hidden for
                staged services, which use the phase-order strip instead. ── */}
            {si.phases && si.phases.length > 0 && !getStaging(si) && (
              <div className="space-y-1.5">
                {si.phases.map((phase, idx) => {
                  const ps = PHASE_STATUS_MAP[phase.status] ?? PHASE_STATUS_MAP.pending;
                  return (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#717182] flex items-center gap-1.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ background: ps.dot }}
                        />
                        {phase.label}
                      </span>
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                        style={{ background: ps.bg, color: ps.color, borderColor: ps.border }}
                      >
                        {ps.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── Denture — every stage in a list, each with its own status and
                editable delivery date (a denture has no single service date). ── */}
            {dentureRows ? (
              <div className="border border-[#F0EFF6] rounded-lg divide-y divide-[#F0EFF6] overflow-hidden" onClick={(e) => e.stopPropagation()}>
                {/* One simple row per stage — name, status, date, and receiving at the end. */}
                {dentureRows.map(r => {
                  const key = `${si.id}::${r.stage}`;
                  const date = key in dateEdits ? dateEdits[key] : r.date;
                  const received = receivedStages.has(key);
                  const closed = r.status === 'completed' || r.status === 'delivered';
                  return (
                    <div key={r.stage} className={`flex items-center gap-x-2 gap-y-1 px-3 py-1.5 ${v2 ? '' : 'flex-wrap '}${r.doneEarlier ? 'bg-[#FAFAFB]' : 'bg-white'}`}>
                      <p className={`flex-1 min-w-0 text-xs font-semibold truncate ${v2 ? '' : 'basis-[110px] '} ${r.doneEarlier ? 'text-[#717182]' : 'text-[#030213]'}`}>{r.stage}</p>
                      {(() => {
                        const st = svcScore?.stages?.find(x => x.name === r.stage);
                        return st && !r.doneEarlier && !live
                          ? <ScoreBadge score={partScore(`${si.name} · ${r.stage}`, st)} size="xxs" />
                          : <span className="w-[22px] flex-shrink-0" aria-hidden />;
                      })()}
                      <StageStatusCell row={r} size="xs" />
                      {r.doneEarlier ? (
                        <span className="w-[124px] text-[11px] text-[#A0A0B0] whitespace-nowrap text-right">{r.date ? `Done ${r.date}` : 'Done'}</span>
                      ) : (
                        <input
                          type="date"
                          value={date ? caseDateToISO(date) : ''}
                          aria-label={`${si.name} ${r.stage} delivery date`}
                          onChange={(e) => setDateEdits(prev => ({ ...prev, [key]: e.target.value ? isoToStageDate(e.target.value) : null }))}
                          className={`w-[124px] px-2 py-1 text-[11px] text-[#030213] border rounded-md bg-white outline-none focus:border-[#4D8EF7] hover:border-[#C8D8FC] transition-colors ${date ? 'border-[#E0E0E6]' : 'border-[#FCD34D]'}`}
                        />
                      )}
                      {/* Receiving — at the end of the row (undo while it's local). */}
                      <span className={v2 ? 'flex-shrink-0 flex justify-end' : 'w-[112px] flex justify-end'}>
                        {canReceive && !r.doneEarlier && (!closed || received) && (
                          <button
                            type="button"
                            onClick={() => setReceivedStages(prev => {
                              const next = new Set(prev);
                              if (next.has(key)) next.delete(key); else next.add(key);
                              return next;
                            })}
                            title={received ? 'Undo — not received yet' : `Mark ${r.stage} as received`}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap transition-colors ${
                              received
                                ? 'text-[#15803D] bg-[#DCFCE7] border-[#BBF7D0]'
                                : 'text-[#4D8EF7] border-[#C8D8FC] hover:bg-[#EEF4FF]'
                            }`}
                          >
                            <Check className="w-3 h-3" strokeWidth={3} />
                            {received ? 'Received' : v2 ? 'Receive' : 'Mark received'}
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
            /* ── Mini pipeline timeline — click to open full timeline modal ── */
            <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex-1 min-w-0">
                {v2 ? (() => {
                  const STEPS = ['Created', 'Sent to lab', 'In production', 'Quality check', 'Shipped', 'Delivered'];
                  const STEP_OF: Record<CaseStatus, number> = { draft: 0, new: 0, 'sent-for-review': 0, 'ready-for-dispatch': 0, submitted: 1, 'on-hold': 1, 'in-production': 2, refinement: 2, 'quality-check': 3, shipped: 4, delivered: 5, completed: 6 };
                  const step = STEP_OF[currentStatus] ?? 0;
                  const stopped = currentStatus === 'on-hold' ? 'On hold' : currentStatus === 'refinement' ? 'Refinement' : null;
                  return (
                    <button type="button" onClick={() => onOpenTimeline?.()} title="Open the full case timeline" className="w-full rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8]">
                      <ol className="flex items-start" aria-label="Progress">
                        {STEPS.map((label, i) => {
                          const done = i < step, current = i === step, hold = current && stopped;
                          return (
                            <li key={label} className="flex-1 flex flex-col items-center relative min-w-0">
                              {i > 0 && <span aria-hidden className={`absolute top-[6px] right-1/2 w-full h-[2px] ${i <= step ? 'bg-[#4D8EF7]' : 'bg-[#E6E6EC]'}`} />}
                              <span className={`relative z-[1] w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 ${done ? 'bg-[#4D8EF7] border-[#4D8EF7] text-white' : hold ? 'bg-white border-[#BE123C]' : current ? 'bg-white border-[#4D8EF7]' : 'bg-white border-[#D4D4DC]'}`}>
                                {done && <Check className="w-2 h-2" strokeWidth={4} aria-hidden />}
                                {current && <span className={`w-1.5 h-1.5 rounded-full ${hold ? 'bg-[#BE123C]' : 'bg-[#4D8EF7]'}`} />}
                              </span>
                              <span className={`mt-1 text-[10.5px] text-center leading-tight truncate max-w-full px-0.5 ${current ? (hold ? 'font-semibold text-[#BE123C]' : 'font-semibold text-[#030213]') : done ? 'text-[#3A3A4A]' : 'text-[#8A8A9A]'}`}>{hold ? stopped : label}</span>
                            </li>
                          );
                        })}
                      </ol>
                    </button>
                  );
                })() : (
                <ServiceMiniTimeline
                  status={currentStatus}
                  onClick={() => onOpenTimeline?.()}
                />
                )}
              </div>
              <div className={v2 ? 'hidden' : 'flex-shrink-0 flex items-center gap-1.5'}>
                {/* Editable in place — the service's delivery date. */}
                <input
                  type="date"
                  value={cardDelivery ? caseDateToISO(cardDelivery) : ''}
                  disabled={isReceived}
                  aria-label={`${si.name} delivery date`}
                  onChange={(e) => setDateEdits(prev => ({ ...prev, [dateKey]: e.target.value ? isoToStageDate(e.target.value) : null }))}
                  className="px-2 py-1 text-xs font-medium text-[#030213] border border-[#E0E0E6] rounded-md bg-white outline-none focus:border-[#4D8EF7] hover:border-[#C8D8FC] disabled:bg-transparent disabled:border-transparent disabled:px-0 transition-colors"
                />
                {countdown && !isReceived && (
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-semibold border whitespace-nowrap ${countdownTone}`}>
                    {countdown.label}
                  </span>
                )}
              </div>
            </div>
            )}

            {/* Fills any leftover height (cards share one row height) with a very faint icon. */}
            {!v2 && summaryFiller}

            {/* ── Footer: delivery date + countdown + action ── */}
            <div
              className={`flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-[#F0EFF6] mt-auto ${v2 ? 'pt-2.5' : 'pt-3'}`}
              onClick={(e) => e.stopPropagation()}
            >
              {v2 && !dentureRows && (
                <label className="flex items-center gap-1.5 text-xs text-[#5A5568]">
                  Due
                  <input type="date" value={cardDelivery ? caseDateToISO(cardDelivery) : ''} disabled={isReceived}
                    aria-label={`${si.name} delivery date`}
                    onChange={(e) => setDateEdits(prev => ({ ...prev, [dateKey]: e.target.value ? isoToStageDate(e.target.value) : null }))}
                    className="h-7 px-2 text-xs font-medium text-[#030213] border border-[#E0E0E6] rounded-md bg-white outline-none focus:border-[#4D8EF7] hover:border-[#C8D8FC] disabled:bg-transparent disabled:border-transparent disabled:px-0" />
                  {countdown && !isReceived && <span className={`px-1.5 py-px rounded-full border text-[11px] font-semibold whitespace-nowrap ${countdownTone}`}>{countdown.label}</span>}
                </label>
              )}
              <div className="flex items-center gap-2 ml-auto">
                {/* Denture — receiving happens per stage (tick above); the
                    card's main action orders the next stage(s). */}
                {dentureRows ? (<>
                  {/* Two or more stage orders still to receive — one CTA for all. */}
                  {(() => {
                    const pending = dentureRows.filter(r =>
                      !r.doneEarlier && r.status !== 'completed' && r.status !== 'delivered' && !receivedStages.has(`${si.id}::${r.stage}`));
                    if (!canReceive || pending.length < 1 || dentureRows.length < 2) return null;
                    return (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setReceivedStages(prev => {
                            const next = new Set(prev);
                            pending.forEach(r => next.add(`${si.id}::${r.stage}`));
                            return next;
                          });
                        }}
                        title={`Mark ${pending.map(r => r.stage).join(' + ')} as received`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Mark all as Received
                      </button>
                    );
                  })()}
                  <button
                    onClick={(e) => { e.stopPropagation(); setStagePickerFor(si); }}
                    disabled={DENTURE_STAGES.every(st => dentureRows.some(r => r.stage === st))}
                    title={DENTURE_STAGES.every(st => dentureRows.some(r => r.stage === st)) ? 'All stages have been ordered' : 'Order the next stage(s)'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#A59DFF] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity shadow-sm whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Stage Order
                  </button>
                </>) : isReceived ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Received
                  </span>
                ) : onMarkReceived && (!live || (readOnlyStatus && cardStatuses[si.id] === 'shipped')) ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); onMarkReceived(si); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark as Received
                  </button>
                ) : null}
                <button
                  onClick={(e) => { e.stopPropagation(); onSelectService(si.id); }}
                  className={v2
                    ? "inline-flex items-center gap-0.5 px-2 py-1.5 rounded-lg text-xs font-semibold text-[#2F62D6] hover:bg-[#EEF4FF] transition-colors whitespace-nowrap"
                    : "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors border border-[#C8D8FC] whitespace-nowrap"}
                >
                  Details
                  {v2 ? <ChevronRight className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        );
      })}
      {stagePickerFor && (() => {
        const si = stagePickerFor;
        const existing = dentureRowsOf(si);
        return (
          <StageOrderPickerModal
            service={si}
            mode="catalog"
            remaining={DENTURE_STAGES.filter(st => !existing.some(r => r.stage === st))}
            existing={existing}
            nextPhaseName=""
            onCancel={() => setStagePickerFor(null)}
            onConfirm={(stages, dates) => {
              setAddedStages(prev => ({
                ...prev,
                [si.id]: [
                  ...(prev[si.id] ?? []),
                  ...stages.map((stage): StageRow => ({
                    stage, date: dates[stage] ? isoToStageDate(dates[stage]) : null,
                    status: 'submitted', orderIndex: 99, doneEarlier: false, followUp: false,
                  })),
                ],
              }));
              setStagePickerFor(null);
            }}
          />
        );
      })()}
    </div>
  );
}

// ─── Service Detail View — shown when the user clicks a per-service top tab ────
// Sidebar mirrors the main Case Detail sidebar but scoped to the one service:
//   Details  — service phases (or single "Mark as Received") + status + delivery
//   Invoice  — matched invoice lines for this case
//   Shipping — shipment tracking
type ServiceSubTab = 'details' | 'timeline' | 'invoice' | 'shipping' | 'communications';

const PHASE_STATUS_MAP: Record<string, { label: string; bg: string; color: string; border: string; dot: string }> = {
  pending:      { label: 'Pending',     bg: '#F3F3F5', color: '#5A5568', border: '#E0E0E6', dot: '#A0A0B0' },
  'in-progress':{ label: 'In Progress', bg: '#F5F3FF', color: '#7C3AED', border: '#EDE9FE', dot: '#8B5CF6' },
  completed:    { label: 'Completed',   bg: '#DCFCE7', color: '#15803D', border: '#BBF7D0', dot: '#16A34A' },
  received:     { label: 'Received',    bg: '#E0F7FA', color: '#00838F', border: '#B2EBF2', dot: '#0097A7' },
};

// ── Staging model ────────────────────────────────────────────────────────────
// Two flavours of staged service share the same tab strip:
//   • 'catalog' (denture) — a FIXED set of named stages; each order picks from
//     the remaining ones; runs out when all are ordered.
//   • 'phased'  (aligner, when Phasing = Yes) — OPEN-ENDED, auto-named
//     "Phase 1", "Phase 2", … ; never runs out.
type Staging = { mode: 'catalog'; catalog: string[] } | { mode: 'phased' } | null;
function getStaging(service: ServiceItem): Staging {
  if (STAGE_CATALOGS[service.name]) return { mode: 'catalog', catalog: STAGE_CATALOGS[service.name] };
  // Aligners default to phasing-enabled in the prototype; an explicit
  // phasing === false (the "Phasing: No" answer) opts out.
  if (service.name === 'Clear Aligners' && service.phasing !== false) return { mode: 'phased' };
  return null;
}

// Seed the initial stage orders for a staged service when the data doesn't
// carry them yet. Denture uses the service's own `stages` selection (or the
// catalog minus its last stage, leaving one to demo "New Stage Order");
// aligner phasing starts at a single auto-named "Phase 1". Denture orders then
// gain every follow-up prescription appended to the case since.
function seedStageOrders(service: ServiceItem, caseId: string, createdAt: string): StageOrder[] {
  const staging = getStaging(service);
  if (!staging) return service.stageOrders ?? [];
  if (staging.mode === 'catalog') return stageOrdersFor(caseId, createdAt, service) as StageOrder[];
  if (service.stageOrders && service.stageOrders.length) return service.stageOrders;
  return [{ id: 'so-1', status: service.status, deliveryDate: service.deliveryDate, createdAt, stages: ['Phase 1'] }];
}

// ─── New Stage / Phase Order modal ────────────────────────────────────────────
// Lets the user place a follow-up order. Every prescription detail is inherited
// from the service (read-only "auto-filled" summary). Two modes:
//   • catalog (denture) — choose from the REMAINING named stages (already
//     ordered ones never appear).
//   • phased (aligner)  — nothing to choose; the next phase is auto-named
//     ("Phase N") and shown read-only, so it's a one-confirm action.
function StageOrderPickerModal({ service, mode, remaining, existing, nextPhaseName, onCancel, onConfirm }: {
  service: ServiceItem;
  mode: 'catalog' | 'phased';
  remaining: string[];
  /** Denture: stages already ordered on this case — listed with date + status. */
  existing: ReturnType<typeof stageRowsFor>;
  nextPhaseName: string;
  onCancel: () => void;
  /** `dates` — ISO per picked stage (denture only). */
  onConfirm: (stages: string[], dates: Record<string, string>, instructions: string) => void;
}) {
  const [instructions, setInstructions] = useState(service.instructions ?? '');
  // Catalog mode pre-selects the first remaining stage so the common
  // "next stage" path is one click. Phased mode has no selection.
  const [picked, setPicked] = useState<string[]>(remaining.length ? [remaining[0]] : []);
  const [dates, setDates] = useState<Record<string, string>>({});
  const isPhased = mode === 'phased';
  // A denture stage order needs a delivery date on every picked stage.
  const canCreate = isPhased ? true : picked.length > 0 && picked.every(st => !!dates[st]);
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onCancel} />
        <div className={`relative w-full ${isPhased ? 'max-w-md' : 'max-w-lg'} max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150`}>
          {/* Header */}
          <div className="px-5 pt-5 pb-3 border-b border-[#F0EFF6] flex-shrink-0">
            <h3 className="text-sm font-bold text-[#030213]">{isPhased ? 'Quick Phase Order' : 'Quick Stage Order'}</h3>
            <p className="text-xs text-[#717182] mt-0.5">
              {service.name} · {isPhased ? `adds ${nextPhaseName}, auto-filled from the case` : 'pick the stage(s) to order next'}
            </p>
          </div>
          {/* Auto-filled prescription summary — inherited from the service */}
          <div className="px-5 py-3 bg-[#FAFBFF] border-b border-[#F0EFF6]">
            <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Check className="w-3 h-3 text-[#16A34A]" strokeWidth={3} />
              Auto-filled from the case
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                service.material && `Material: ${service.material}`,
                service.shade && `Shade: ${service.shade}`,
                service.orderType && service.orderType,
                (service.fdi?.length ?? 0) > 0 && (isDentureService(service.name) ? archLabel(service.fdi!) : `${service.fdi!.length} teeth`),
              ].filter(Boolean).map((chip, i) => (
                <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-white text-[#5A5568] border border-[#E0E0E6]">
                  {chip as string}
                </span>
              ))}
            </div>
          </div>
          {/* Selection — phased shows the auto-named phase; catalog shows the
              remaining-stage picker. */}
          <div className="px-5 py-4 overflow-y-auto">
            {isPhased ? (
              <>
                <p className="text-[11px] font-semibold text-[#5A5568] uppercase tracking-wider mb-2">New phase</p>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]">
                  <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#A59DFF] text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                    {nextPhaseName.replace(/\D/g, '') || '+'}
                  </span>
                  <span className="text-sm font-semibold text-[#5B21B6]">{nextPhaseName}</span>
                  <span className="ml-auto text-[10px] text-[#A0A0B0]">auto-named</span>
                </div>
              </>
            ) : (
              <>
                <p className="text-[11px] font-semibold text-[#5A5568] uppercase tracking-wider mb-2">Select stage(s) · set delivery dates</p>
                {remaining.length === 0 ? (
                  <p className="text-xs text-[#A0A0B0] italic">All stages have already been ordered.</p>
                ) : (
                  <StageDatePicker
                    stages={picked}
                    dates={dates}
                    existing={existing}
                    allowDoneElsewhere={false}
                    onChange={(st, d) => { setPicked(st); setDates(d); }}
                  />
                )}
              </>
            )}
          </div>
          <div className="px-5 pb-4">
            <label className="block text-[11px] font-semibold text-[#5A5568] uppercase tracking-wider mb-1.5">
              Case instructions
              {(isPhased ? [nextPhaseName] : picked).length > 0 && (
                <span className="normal-case tracking-normal font-medium text-[#4D8EF7]"> · for {(isPhased ? [nextPhaseName] : picked).join(', ')}</span>
              )}
            </label>
            <textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              rows={2}
              placeholder="Add instructions for this order…"
              className="w-full px-3 py-2 rounded-lg border border-[#E0E0E6] text-xs text-[#030213] placeholder:text-[#A0A0B0] resize-none focus:outline-none focus:ring-2 focus:ring-[#4D8EF7]/30 focus:border-[#4D8EF7]"
            />
          </div>
          {/* Footer */}
          <div className="px-5 py-4 border-t border-[#F0EFF6] flex items-center justify-end gap-2 bg-[#FAFBFC] flex-shrink-0">
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#5A5568] bg-[#F0EFF6] hover:bg-[#E5E3ED] transition-colors"
            >
              Cancel
            </button>
            <button
              disabled={!canCreate}
              onClick={() => onConfirm(isPhased ? [nextPhaseName] : picked, dates, instructions.trim())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              <Plus className="w-4 h-4" />
              {isPhased ? 'Create phase order' : 'Create stage order'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// ─── In-case email thread ─────────────────────────────────────────────────────
// Shows the lab's auto "missing info" email to the dentist and any reply — the
// same setup as the dental-group portal. Only appears when the service is scored
// and something is missing (i.e. the auto-email would have fired).
function nameInitials(name: string) {
  return name.split(' ').filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase();
}
function fillTemplate(text: string, vars: Record<string, string>) {
  return text.replace(/{{(\w+)}}/g, (_, k) => vars[k] ?? `{{${k}}}`);
}

// ── Multi-channel conversation (Email + WhatsApp) ────────────────────────────
type Channel = 'email' | 'whatsapp';
interface ConvMsg {
  id: string; channel: Channel; dir: 'in' | 'out';
  name: string; initials: string; date: string; time: string; body: string;
  /** Email messages only — shown as a subject line atop the bubble. */
  subject?: string;
  /** Email replies — which mail this answers (quoted under the subject). */
  replyTo?: { name: string; date: string; time: string; snippet: string };
  // Flagged urgent by the sender — badged in the thread and (in the real app)
  // escalates reminder notifications until the recipient replies.
  urgent?: boolean;
  /** Sender badge override — e.g. "CareStack" for integration notifications. */
  tag?: string;
  /** Small line under the bubble — e.g. where an inbox message came from. */
  note?: string;
  /** Sent by the scoring automation — badged "Automatic", as the live hub does. */
  auto?: boolean;
  /** Email replies — the earlier emails quoted under the new text. Collapsed
      behind "View thread" so the dentist's new message reads first (DS-2460). */
  quoted?: string;
  quotedCount?: number;
  /** Files attached to an inbound email — preview and link to case (DS-2457). */
  attachments?: ReplyAttachment[];
  /** A record line in the thread (e.g. "Order form updated"), not a message. */
  system?: boolean;
  /** Emails written in the open composer keep their formatting. */
  html?: string;
  /** Files the lab attached to an email it sent. */
  sentFiles?: ComposerFile[];
}

// The earlier emails of a thread, quoted the way a mail client does, newest first.
function quoteThread(emails: { name: string; date: string; time: string; body: string }[]): string {
  return emails
    .slice()
    .reverse()
    .map(e => `On ${e.date} at ${e.time}, ${e.name} wrote:\n${e.body.split('\n').map(l => `> ${l}`).join('\n')}`)
    .join('\n\n');
}

// "View thread" — the quoted earlier emails under a reply, collapsed by default.
function QuotedThread({ text, count }: { text: string; count?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 pt-2 border-t border-[#030213]/10">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#4D8EF7] hover:text-[#3578E5]"
        aria-expanded={open}
      >
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
        {open ? 'Hide thread' : `View thread${count ? ` · ${count} earlier email${count === 1 ? '' : 's'}` : ''}`}
      </button>
      {open && (
        <pre className="mt-2 pl-2.5 border-l-2 border-[#C8D8FC] text-[11px] text-[#717182] whitespace-pre-wrap font-sans leading-relaxed">{text}</pre>
      )}
    </div>
  );
}

// Attachments on a dentist's email — eye to preview, then link to the case.
function ReplyAttachments({ files, linkedIds, onPreview, onLink, onUnlink }: {
  files: ReplyAttachment[];
  linkedIds: string[];
  onPreview: (a: ReplyAttachment) => void;
  onLink: (a: ReplyAttachment) => void;
  onUnlink?: (a: ReplyAttachment) => void;
}) {
  return (
    <div className="mt-2.5 pt-2.5 border-t border-[#030213]/10">
      <p className="flex items-center gap-1 text-[10px] font-semibold text-[#717182] mb-1.5">
        <Paperclip className="w-3 h-3" /> {files.length} attachment{files.length === 1 ? '' : 's'}
      </p>
      <ul className="space-y-1.5">
        {files.map(a => {
          const Icon = ATTACHMENT_ICON[a.kind];
          const linked = linkedIds.includes(a.id);
          return (
            <li key={a.id} className="flex items-center gap-2 bg-white border border-[#E0E0E6] rounded-lg pl-2 pr-1 py-1">
              <span className="w-7 h-7 rounded-md bg-[#F3F3F5] flex items-center justify-center flex-shrink-0"><Icon className="w-3.5 h-3.5 text-[#5A5568]" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-[#030213] truncate">{a.name}</span>
                <span className={`block text-[10px] ${linked ? 'text-[#15803D] font-semibold' : 'text-[#A0A0B0]'}`}>{linked ? 'Linked to case' : a.size}</span>
              </span>
              <button
                type="button"
                onClick={() => onPreview(a)}
                title={`Preview ${a.name}`}
                aria-label={`Preview ${a.name}`}
                className="w-7 h-7 rounded-md text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] flex items-center justify-center transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              {linked ? (
                onUnlink && (
                  <button type="button" onClick={() => onUnlink(a)} title="Remove it from the case’s files" className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#5A5568] border border-[#E0E0E6] bg-white hover:text-[#D4183D] hover:border-[#FECACA] transition-colors">
                    <Unlink className="w-3 h-3" /> Unlink
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => onLink(a)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#1565C0] bg-white border border-[#C8D8FC] hover:bg-[#EEF4FF] transition-colors"
                >
                  <Link2 className="w-3 h-3" /> Link to case
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// First meaningful line of an email body — the quoted preview in replies.
// Skips a leading greeting ("Hello Dr …,") so the quote shows actual content.
function bodySnippet(body: string): string {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  const first = lines.find(l => !/^(hi|hello|dear)\b/i.test(l)) ?? lines[0] ?? '';
  return first.slice(0, 90);
}

// Small tooltip (copied from the overview pages — no shared component exists).
function InfoTip({ text }: { text: string }) {
  return (
    <span
      tabIndex={0}
      title={text}
      className="group relative inline-flex items-center justify-center w-4 h-4 rounded-full text-[#A0A0B0] hover:text-[#4D8EF7] focus:text-[#4D8EF7] focus:outline-none cursor-help"
      onClick={(e) => e.stopPropagation()}
    >
      <Info className="w-3 h-3" />
      <span className="pointer-events-none absolute z-50 left-1/2 -translate-x-1/2 top-full mt-1 hidden group-hover:block group-focus:block bg-[#030213] text-white text-[10px] font-medium leading-snug px-2 py-1.5 rounded-md shadow-lg whitespace-normal w-48 text-center">
        {text}
      </span>
    </span>
  );
}

// A single conversation bubble — channel-aware (email = blue, whatsapp = green).
function ChannelBubble({ msg, showChannel, linkedIds = [], onPreview, onLink, onUnlink, onReply, children }: {
  msg: ConvMsg;
  showChannel?: boolean;
  /** Attachments already linked to the case. */
  linkedIds?: string[];
  onPreview?: (a: ReplyAttachment) => void;
  onLink?: (a: ReplyAttachment) => void;
  onUnlink?: (a: ReplyAttachment) => void;
  /** Inbound email — answer it in the same thread (DS-2459). */
  onReply?: (m: ConvMsg) => void;
  /** Extra content under the bubble — e.g. the reply's proposed changes. */
  children?: React.ReactNode;
}) {
  // A record line, not a message — full width in the message column.
  if (msg.system) {
    return (
      <div className="flex gap-2.5">
        {/* Same column as the message bubbles: an avatar-wide gap, then full width. */}
        <span className="w-8 flex-shrink-0" aria-hidden />
        <div className="flex-1 min-w-0 flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
          <ClipboardCheck className="w-3.5 h-3.5 text-[#15803D] flex-shrink-0 mt-px" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#030213]">{msg.subject}</p>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {msg.body.split('\n').filter(Boolean).map(line => (
                <span key={line} className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-white border border-[#BBF7D0] text-[#2F4F3A]">{line}</span>
              ))}
            </div>
            <p className="text-[10px] text-[#A0A0B0] mt-1.5">{msg.name} · {msg.time}</p>
          </div>
        </div>
      </div>
    );
  }
  const out = msg.dir === 'out';
  const wa = msg.channel === 'whatsapp';
  const ChIcon = wa ? MessageCircle : Mail;
  // WhatsApp bubbles are green (outbound a touch deeper); email = white (out) / blue (in).
  // Urgent overrides the channel tint — the red must read at a glance.
  const bubble = msg.urgent
    ? 'bg-[#FEF2F2] border-[#FECACA]'
    : wa
      ? (out ? 'bg-[#DCFCE7] border-[#A7F3C6]' : 'bg-[#F0FDF4] border-[#BBF7D0]')
      : (out ? 'bg-white border-[#E0E0E6]' : 'bg-[#EEF4FF] border-[#DBEAFE]');
  // Lab avatar keeps "SG"; the dentist (inbound) avatar shows the channel icon.
  const avatar = out ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]' : wa ? 'bg-[#25D366]' : 'bg-[#4D8EF7]';
  return (
    <div className="flex gap-2.5">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0 ${avatar}`}>
        {out ? msg.initials : <ChIcon className="w-4 h-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className="text-xs font-semibold text-[#030213]">{msg.name}</span>
          <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-px rounded ${msg.tag ? 'bg-[#ECFEFF] text-[#0F766E]' : out ? 'bg-[#EEF4FF] text-[#1565C0]' : 'bg-[#F3F3F5] text-[#717182]'}`}>{msg.tag ?? (out ? 'Lab' : 'Dentist')}</span>
          {msg.urgent && <UrgentBadge />}
          {msg.auto && <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-px rounded bg-[#F3F3F5] text-[#717182]">Automatic</span>}
          {showChannel && (
            <span className={`inline-flex items-center gap-0.5 text-[9px] font-semibold ${wa ? 'text-[#15803D]' : 'text-[#1565C0]'}`}>
              <ChIcon className="w-2.5 h-2.5" />{wa ? 'WhatsApp' : 'Email'}
            </span>
          )}
          <span className="text-[10px] text-[#A0A0B0]">{msg.time}</span>
        </div>
        <div className={`rounded-xl border px-3 py-2.5 ${bubble}`}>
          {/* Emails carry a subject line, set apart from the body like a mail client. */}
          {!wa && msg.subject && (
            <p className="flex items-baseline gap-1.5 pb-2 mb-2 border-b border-[#030213]/10">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#A0A0B0] flex-shrink-0">Subject</span>
              <span className="text-xs font-semibold text-[#030213]">{msg.subject}</span>
            </p>
          )}
          {/* Replies quote which mail they answer — sender, when, and a snippet. */}
          {!wa && msg.replyTo && (
            <div className="mb-2 pl-2.5 py-0.5 border-l-2 border-[#4D8EF7]/40">
              <p className="flex items-center gap-1 text-[10px] font-semibold text-[#717182]">
                <Reply className="w-3 h-3 flex-shrink-0" />
                Replying to {msg.replyTo.name} · {msg.replyTo.date} {msg.replyTo.time}
              </p>
              <p className="text-[10px] text-[#A0A0B0] italic truncate">“{msg.replyTo.snippet}”</p>
            </div>
          )}
          {msg.html ? (
            <div
              className="text-xs text-[#030213] leading-relaxed break-words [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#1565C0] [&_a]:underline"
              // Sanitised by cleanEmailHtml when it was sent.
              dangerouslySetInnerHTML={{ __html: msg.html }}
            />
          ) : (
            <pre className="text-xs text-[#030213] whitespace-pre-wrap font-sans leading-relaxed">{msg.body}</pre>
          )}
          {!wa && msg.sentFiles && msg.sentFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {msg.sentFiles.map((f, i) => (
                <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/70 border border-[#E0E0E6] text-[10px] text-[#030213]">
                  <Paperclip className="w-3 h-3 text-[#717182]" /> {f.name} <span className="text-[#A0A0B0]">{f.size}</span>
                </span>
              ))}
            </div>
          )}
          {!wa && msg.attachments && msg.attachments.length > 0 && onPreview && onLink && (
            <ReplyAttachments files={msg.attachments} linkedIds={linkedIds} onPreview={onPreview} onLink={onLink} onUnlink={onUnlink} />
          )}
          {!wa && msg.quoted && <QuotedThread text={msg.quoted} count={msg.quotedCount} />}
        </div>
        {msg.note && <p className="text-[10px] text-[#A0A0B0] mt-1">{msg.note}</p>}
        {onReply && !wa && !out && (
          <button
            type="button"
            onClick={() => onReply(msg)}
            className="mt-1.5 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#5A5568] border border-[#E0E0E6] bg-white hover:text-[#1565C0] hover:border-[#C8D8FC] transition-colors"
          >
            <Reply className="w-3 h-3" /> Reply
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

/** The dentist's reply on the email demo case — the one with the changes. */
const EMAIL_REPLY_DEMO_REPLY_ID = 'em5001-reply';

// Seed a mock email + WhatsApp conversation for the case (prototype — local).
function buildConversation(caseData: CaseForDetail, replied: boolean, missing: string[]): ConvMsg[] {
  const dentist = caseData.dentist;
  const dInit = nameInitials(dentist);
  const last = dentist.split(' ').filter(Boolean).slice(-1)[0] || dentist;
  const vars = {
    case_number: caseData.id, dentist_name: dentist,
    missing_requirements: missing.map(m => '• ' + m).join('\n'), lab_name: 'Smile Genius Lab',
  };
  const emailBody = missing.length
    ? fillTemplate(MISSING_INFO_EMAIL.body, vars)
    : `Hello ${dentist},\n\nThanks — we've received the prescription for case ${caseData.id} and everything looks complete. We're starting production now.\n\nSmile Genius Lab`;
  const emailSubject = missing.length
    ? fillTemplate(MISSING_INFO_EMAIL.subject, vars)
    : `Prescription received for Case ${caseData.id}`;
  // The email reply demo (CASE-EM-5001): the automatic missing-info email, then
  // the dentist's reply with attachments, changes to the order form and the
  // earlier email quoted underneath — the four email scenarios start here.
  if (caseData.id === EMAIL_REPLY_DEMO_CASE_ID) {
    const first = { name: 'Smile Genius Lab', date: 'Yesterday', time: '16:20', body: emailBody };
    return [
      { id: 'em-1', channel: 'email', dir: 'out', name: first.name, initials: 'SG', date: first.date, time: first.time, subject: emailSubject, body: emailBody, auto: true },
      {
        id: EMAIL_REPLY_DEMO_REPLY_ID, channel: 'email', dir: 'in', name: dentist, initials: dInit, date: 'Today', time: '09:42',
        subject: `Re: ${emailSubject}`, replyTo: { name: first.name, date: first.date, time: first.time, snippet: bodySnippet(emailBody) },
        body: DEMO_REPLY_BODY, attachments: DEMO_REPLY_ATTACHMENTS,
        quoted: quoteThread([first]), quotedCount: 1,
      },
    ];
  }
  const msgs: ConvMsg[] = [
    { id: 'em-1', channel: 'email', dir: 'out', name: 'Smile Genius Lab', initials: 'SG', date: 'Yesterday', time: '09:12', subject: emailSubject, body: emailBody, auto: true },
    { id: 'wa-1', channel: 'whatsapp', dir: 'out', name: 'Smile Genius Lab', initials: 'SG', date: 'Yesterday', time: '10:40', body: `Hi Dr ${last}, just emailed you about case ${caseData.id} — happy to take the files over WhatsApp if that's quicker 👍` },
    { id: 'wa-2', channel: 'whatsapp', dir: 'in', name: dentist, initials: dInit, date: 'Yesterday', time: '11:05', body: `Thanks! I'll get the outstanding bits over shortly.` },
  ];
  if (replied) {
    msgs.push({ id: 'em-2', channel: 'email', dir: 'in', name: dentist, initials: dInit, date: 'Today', time: '08:30', subject: `Re: ${emailSubject}`, replyTo: { name: 'Smile Genius Lab', date: 'Yesterday', time: '09:12', snippet: bodySnippet(emailBody) }, body: `Thanks — I've uploaded the missing files and updated the case. Please go ahead and start production.`, quoted: quoteThread([{ name: 'Smile Genius Lab', date: 'Yesterday', time: '09:12', body: emailBody }]), quotedCount: 1 });
  } else {
    msgs.push({ id: 'wa-3', channel: 'whatsapp', dir: 'in', name: dentist, initials: dInit, date: 'Today', time: '08:15', body: `Uploading now — should be done in 10 mins 🙌` });
  }
  return msgs;
}

function ConversationPanel({ caseData, service, replied = false, onMarkReceived, initialTab = 'latest', pendingOutbound, initialReview = false }: { caseData: CaseForDetail; service?: ServiceItem; replied?: boolean; onMarkReceived?: () => void; initialTab?: 'latest' | 'email' | 'whatsapp' | 'ai'; pendingOutbound?: { channel: Channel; body: string } | null; /** Email reply demo — open Edit Case on the reply's changes straight away (?review=1). */ initialReview?: boolean }) {
  const { scoreCase } = useCaseScoring();
  const { toast } = useToast();
  // With a service → score that one; without → score the whole case.
  const items = service ? [service] : (caseData.serviceItems ?? []);
  const score = scoreCase({ ...caseData, serviceItems: items } as any);
  const missing = score.services.filter(s => s.configured).flatMap(s => s.fields.filter(f => !f.filled).map(f => f.label));

  const [activeTab, setActiveTab] = useState<'latest' | 'email' | 'whatsapp' | 'ai'>(initialTab);
  const [msgs, setMsgs] = useState<ConvMsg[]>(() => {
    const seeded = buildConversation(caseData, replied, missing);
    // A message the header sent as it opened this drawer — append it so the
    // thread shows what just went out rather than looking untouched.
    return pendingOutbound
      ? [...seeded, {
          id: 'pending-out', channel: pendingOutbound.channel, dir: 'out',
          name: 'Smile Genius Lab', initials: 'SG', date: 'Today', time: 'now',
          body: pendingOutbound.body,
        }]
      : seeded;
  });
  const [draft, setDraft] = useState('');
  const [composeChannel, setComposeChannel] = useState<Channel>('email');

  // ── Email replies (DS-2457 … DS-2460) ──────────────────────────────────────
  // Replying in the thread works on every case; the attachments and the
  // reviewed changes belong to the seeded demo case, whose state is stored so
  // it outlives the drawer.
  const isEmailDemo = caseData.id === EMAIL_REPLY_DEMO_CASE_ID;
  const emailDemo = useEmailReplyDemo();
  const [previewFile, setPreviewFile] = useState<ReplyAttachment | null>(null);
  const [reviewOpen, setReviewOpen] = useState(initialReview && isEmailDemo && !emailDemo.applied);
  const [replyingTo, setReplyingTo] = useState<ConvMsg | null>(null);
  // "Write a new email instead" — the composer stops answering the latest email.
  const [freshEmail, setFreshEmail] = useState(false);
  const composerRef = useRef<EmailComposerHandle>(null);

  // ── WhatsApp channel state ─────────────────────────────────────────────────
  // Manual WhatsApp obeys the lab's WhatsApp communication setting: off, or no
  // connected account, and the channel simply isn't offered here.
  const whatsapp = useWhatsAppComms();
  const waBlocked = whatsappBlockReason(whatsapp);
  const waAvailable = waBlocked === null;
  // Recipient — the same one manual email uses: the case's dentist. The number
  // on file is editable in the composer before sending, exactly as the email
  // draft's "To" is.
  // The number on file — the lab's private one first, then whatever the clinic
  // shared. Blank when there is none, which the composer treats as "can't send
  // yet" rather than inventing a number.
  const [waNumber, setWaNumber] = useState(() => dentistPhoneFor(caseData.dentist) ?? '');
  // The WhatsApp draft modal — the template-led path, mirroring the email draft.
  const [waDraft, setWaDraft] = useState<{ tplId: string; to: string; body: string } | null>(null);
  const [waTplMenuOpen, setWaTplMenuOpen] = useState(false);
  // The channel can be switched off (or the account disconnected) while the
  // drawer is open — fall back to email rather than leaving a dead composer.
  useEffect(() => {
    if (!waAvailable && composeChannel === 'whatsapp') setComposeChannel('email');
  }, [waAvailable, composeChannel]);
  // "Mark as Urgent" arms the next send; confirmed via the reminder-schedule
  // dialog before the message goes out.
  const [urgentArmed, setUrgentArmed] = useState(false);
  const [confirmUrgentOpen, setConfirmUrgentOpen] = useState(false);
  const idRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // Open at the latest message; re-pin to the bottom when messages / tab change.
  // Keep pinning each frame until the content height stops changing — late reflow
  // (wrapping bubbles, the awaiting banner) grows scrollHeight a few frames after
  // commit, so a single measure lands short of the true bottom.
  useEffect(() => {
    if (activeTab === 'ai') return;
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0, last = -1, tries = 0;
    const loop = () => {
      el.scrollTop = el.scrollHeight;
      if (el.scrollHeight !== last && tries < 20) { last = el.scrollHeight; tries++; raf = requestAnimationFrame(loop); }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [msgs, activeTab]);

  // CareStack notifications (Appointment Required, Accepted, Shipped,
  // Received, Due Date Changed) are recorded on the case, so they show in the
  // Email tab alongside the scoring thread — read-only, tagged "CareStack".
  const csEmails = useCaseCommunications(caseData.id).filter(r => r.channel === 'email' && r.source === 'carestack');
  const csMsgs: ConvMsg[] = csEmails.map(r => {
    const when = new Date(r.at);
    const ok = !Number.isNaN(when.getTime());
    return {
      id: r.id, channel: 'email', dir: 'out', name: 'Smile Genius', initials: 'SG',
      date: ok ? when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : r.at,
      time: ok ? when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '',
      subject: r.subject,
      body: `To: ${r.recipientName}${r.cc ? `\nCc: ${r.cc}` : ''}\n\n${r.body}`,
      tag: r.status === 'queued' ? 'CareStack · queued' : 'CareStack',
    };
  });

  // WhatsApp messages the lab assigned to this case from the WhatsApp inbox
  // (they couldn't be matched on arrival). Read from the inbox store, so an
  // unassign takes them straight back out of the thread.
  const inboxAll = useUnmatchedWhatsApp();
  const inboxMsgs: ConvMsg[] = unmatchedAssignedTo(caseData.id, inboxAll).map(m => {
    const when = new Date(m.receivedAt);
    const ok = !Number.isNaN(when.getTime());
    const name = m.assignment!.dentist;
    return {
      id: m.id, channel: 'whatsapp', dir: 'in', name, initials: nameInitials(name),
      date: ok ? when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : m.receivedAt,
      time: ok ? when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '',
      body: m.body,
      note: `From the WhatsApp inbox · assigned by ${m.assignment!.by}`,
    };
  });

  if (!score.applicable && csMsgs.length === 0 && inboxMsgs.length === 0) {
    return (
      <div className="bg-white border border-[#E0E0E6] rounded-xl p-8 flex flex-col items-center text-center">
        <span className="w-10 h-10 rounded-full bg-[#F0FDF4] inline-flex items-center justify-center mb-3"><CheckCircle2 className="w-5 h-5 text-[#15803D]" /></span>
        <p className="text-sm font-semibold text-[#030213]">No conversation for this case</p>
        <p className="text-xs text-[#717182] mt-1">Scoring isn’t set up for this service type.</p>
      </div>
    );
  }

  // Follow-up emails thread under the original subject ("Re: …") and quote
  // which mail they answer.
  const threadSubject = (() => {
    const s = msgs.find(m => m.channel === 'email' && m.subject)?.subject;
    return s ? (s.startsWith('Re:') ? s : `Re: ${s}`) : undefined;
  })();

  // What the lab and the dentist added to the demo thread after the seed.
  const demoMsgs: ConvMsg[] = isEmailDemo ? emailDemo.thread.map((t: DemoThreadMsg) => {
    const answered = [...msgs, ...emailDemo.thread].find(m => m.id === t.replyToId);
    return {
      id: t.id, channel: 'email', dir: t.dir, name: t.name,
      initials: t.dir === 'out' ? 'SG' : nameInitials(t.name),
      date: t.date, time: t.time, body: t.body,
      subject: t.system ? 'Case updated from the dentist’s reply' : threadSubject,
      replyTo: answered ? { name: answered.name, date: answered.date, time: answered.time, snippet: bodySnippet(answered.body) } : undefined,
      quoted: t.quoted, quotedCount: t.quotedCount, system: t.system, html: t.html, sentFiles: t.sentFiles,
    };
  }) : [];

  const allMsgs = [...msgs, ...demoMsgs, ...inboxMsgs, ...csMsgs];
  const emailMsgs = allMsgs.filter(m => m.channel === 'email');
  const waMsgs = allMsgs.filter(m => m.channel === 'whatsapp');
  const shown = activeTab === 'email' ? emailMsgs : activeTab === 'whatsapp' ? waMsgs : allMsgs;
  const hasReply = msgs.some(m => m.channel === 'email' && m.dir === 'in');

  // ── Compose from a case scoring template ────────────────────────────────────
  // "Use template" opens a compose MODAL (same model as the Settings preview):
  // a template switcher, an editable subject and an editable body, with the
  // placeholders resolved from THIS case. The plain composer below stays the
  // non-template path — typed replies thread as "Re: …" like before.
  const { automation, customTemplates } = useCaseScoringEmails();
  const [composeModal, setComposeModal] = useState<{ tplId: string; to: string; subject: string; body: string } | null>(null);
  const [composeTplMenuOpen, setComposeTplMenuOpen] = useState(false);
  // The dentist's email on file. Email-sourced cases carry it (they wrote
  // in); otherwise it's unknown and the compose modal asks for it on the
  // spot — no email, no send.
  const dentistEmailOnFile = dentistPrivateEmailFor(caseData.dentist) ?? (caseData.source === 'email'
    ? `${(caseData.dentist.split(' ').filter(Boolean).slice(-1)[0] ?? 'dentist').toLowerCase()}@${String((caseData as any).practice ?? 'practice').toLowerCase().replace(/[^a-z0-9]+/g, '')}.co.uk`
    : undefined);
  const templateGroups: { label: string; dot?: string; items: ScoringEmailTemplate[] }[] = [
    { label: CATEGORY_META['needs-review'].label, dot: CATEGORY_META['needs-review'].dot, items: DEFAULT_TEMPLATES['needs-review'] },
    { label: CATEGORY_META.incomplete.label, dot: CATEGORY_META.incomplete.dot, items: DEFAULT_TEMPLATES.incomplete },
    ...(customTemplates.length ? [{ label: 'Custom templates', items: customTemplates }] : []),
  ];
  const allTemplates = templateGroups.flatMap(g => g.items);
  const fillScoringTemplate = (text: string) => {
    const vars: Record<string, string> = {
      'Dentist Name': caseData.dentist,
      'Patient Name': caseData.patientName ?? 'the patient',
      'Case ID': caseData.id,
      'Service Name': items[0]?.name ?? 'the service',
      'Missing Items Summary': missing.length ? missing.map(m => `• ${m}`).join('\n') : '• (nothing outstanding)',
      'Case Link': `https://app.smilegenius.co.uk/cases/${caseData.id}`,
      'Lab Name': 'Smile Genius Lab',
    };
    return text.replace(/\{\{([^}]+)\}\}/g, (_, k) => vars[String(k).trim()] ?? `{{${k}}}`);
  };
  // Opens the email draft directly (no dropdown step), seeded with the
  // template configured for this case's band — everything editable inside.
  const openEmailDraft = () => {
    const cat = categoryForTier(score.tier) ?? 'needs-review';
    const tpl = findTemplate(cat, automation[cat].templateId, customTemplates);
    setComposeModal({ tplId: tpl.id, to: dentistEmailOnFile ?? '', subject: fillScoringTemplate(tpl.subject), body: fillScoringTemplate(tpl.body) });
  };
  const switchComposeTemplate = (tpl: ScoringEmailTemplate) => {
    setComposeModal(m => m && ({ ...m, tplId: tpl.id, subject: fillScoringTemplate(tpl.subject), body: fillScoringTemplate(tpl.body) }));
    setComposeTplMenuOpen(false);
  };

  // ── WhatsApp draft ─────────────────────────────────────────────────────────
  // Same shape as the email draft: opens seeded with the message configured for
  // this case's band, with the recipient and the wording both editable before
  // it goes out. The message list is the lab's own WhatsApp content, never the
  // email templates — WhatsApp has no subject and reads on a phone.
  const waCategory: ScoringEmailCategory = categoryForTier(score.tier) ?? 'needs-review';
  const waTemplates: WhatsAppTemplate[] = [...DEFAULT_WHATSAPP_TEMPLATES[waCategory], ...whatsapp.customTemplates];
  const openWhatsAppDraft = () => {
    const tpl = findWhatsAppTemplate(waCategory, whatsapp.automation[waCategory].templateId, whatsapp.customTemplates);
    setWaDraft({ tplId: tpl.id, to: waNumber, body: fillScoringTemplate(tpl.body) });
  };
  const switchWhatsAppTemplate = (tpl: WhatsAppTemplate) => {
    setWaDraft(d => d && ({ ...d, tplId: tpl.id, body: fillScoringTemplate(tpl.body) }));
    setWaTplMenuOpen(false);
  };
  const waToValid = !!waDraft && isValidWhatsAppNumber(waDraft.to);
  const composeToValid = !!composeModal && /\S+@\S+\.\S+/.test(composeModal.to.trim());
  const sendComposed = () => {
    if (!composeModal || !composeModal.body.trim() || !composeToValid) return;
    setMsgs(prev => [...prev, { id: `new-${++idRef.current}`, channel: 'email', dir: 'out', name: 'Smile Genius Lab', initials: 'SG', date: 'Today', time: 'now', subject: composeModal.subject.trim() || undefined, body: composeModal.body }]);
    recordEmail({
      caseId: caseData.id,
      trigger: 'manual',
      recipientName: caseData.dentist,
      recipientAddress: composeModal.to.trim(),
      sender: MOCK_LAB_EMAIL,
      subject: composeModal.subject.trim() || undefined,
      body: composeModal.body,
    });
    toast.success(dentistEmailOnFile
      ? `Email sent to ${composeModal.to.trim()}`
      : `Email sent to ${composeModal.to.trim()} — saved to ${caseData.dentist}'s contact details.`);
    setComposeModal(null);
    setComposeTplMenuOpen(false);
  };
  const quoteOf = (m?: ConvMsg) =>
    m ? { name: m.name, date: m.date, time: m.time, snippet: bodySnippet(m.body) } : undefined;
  // A new outbound email replies to the latest email in the thread.
  const lastEmail = [...msgs].reverse().find(m => m.channel === 'email');
  // The dentist's reply answers the lab's latest outbound email.
  const lastOutEmail = [...msgs].reverse().find(m => m.channel === 'email' && m.dir === 'out');

  // Append an outbound message to the thread. Shared by both channels — the
  // send/record decision happens before this is called.
  const appendOutbound = (channel: Channel, body: string, isUrgent = false) => {
    setMsgs(prev => [...prev, {
      id: `new-${++idRef.current}`, channel, dir: 'out',
      name: 'Smile Genius Lab', initials: 'SG', date: 'Today', time: 'now',
      subject: channel === 'email' ? threadSubject : undefined,
      replyTo: channel === 'email' ? quoteOf(lastEmail) : undefined,
      body, urgent: isUrgent || undefined,
    }]);
  };

  /**
   * Manual WhatsApp send. Goes through the shared send path so the lab's
   * WhatsApp setting and account state are applied exactly as they are for an
   * automated message — and so the communication (or the failure) is recorded
   * against the case either way.
   */
  const sendWhatsApp = (body: string, isUrgent = false, to: string = waNumber): boolean => {
    const result = sendWhatsAppMessage({
      caseId: caseData.id,
      trigger: 'manual',
      recipientName: caseData.dentist,
      recipientAddress: to.trim(),
      body,
    });
    if (result.status !== 'sent') {
      toast.error(result.message);
      return false;
    }
    appendOutbound('whatsapp', body, isUrgent);
    toast.success(isUrgent
      ? `Urgent WhatsApp message sent to ${caseData.dentist} — reminders are scheduled until they reply.`
      : result.message);
    return true;
  };

  // Send the drafted (template-led) WhatsApp message. A number edited in the
  // draft becomes the case's recipient for later quick messages too, the same
  // way the email draft saves an address that wasn't on file.
  const sendWhatsAppDraft = () => {
    if (!waDraft || !waDraft.body.trim() || !waToValid) return;
    if (!sendWhatsApp(waDraft.body, false, waDraft.to)) return;
    setWaNumber(waDraft.to.trim());
    setWaDraft(null);
    setWaTplMenuOpen(false);
  };

  const deliver = (t: string, isUrgent: boolean) => {
    if (composeChannel === 'whatsapp') {
      if (!sendWhatsApp(t, isUrgent)) return;
    } else {
      appendOutbound('email', t, isUrgent);
      recordEmail({
        caseId: caseData.id,
        trigger: 'manual',
        recipientName: caseData.dentist,
        recipientAddress: dentistEmailOnFile ?? `${caseData.dentist} (on file)`,
        sender: MOCK_LAB_EMAIL,
        subject: threadSubject,
        body: t,
      });
      toast.success(isUrgent
        ? 'Urgent message sent — the recipient has been notified.'
        : 'Sent via Email');
    }
    setDraft('');
    setUrgentArmed(false);
  };
  const send = () => {
    const t = draft.trim();
    if (!t) return;
    if (urgentArmed) { setConfirmUrgentOpen(true); return; }
    deliver(t, false);
  };
  // ── Reply in the thread (DS-2459) ──────────────────────────────────────────
  // The lab answers the dentist's email from here: "Re:" the same subject, the
  // earlier emails quoted underneath (collapsed, as the dentist's are).
  const nowTime = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const threadEmails = () => allMsgs.filter(m => m.channel === 'email' && !m.system && !m.tag);
  // The composer answers the email the lab pressed Reply on, else the latest
  // email from the dentist — so typing below just carries the thread on.
  const latestInbound = [...allMsgs].reverse().find(m => m.channel === 'email' && m.dir === 'in' && !m.system && !m.tag) ?? null;
  const replyTarget = freshEmail ? null : (replyingTo ?? latestInbound);
  const startReply = (m: ConvMsg) => {
    setReplyingTo(m);
    setFreshEmail(false);
    setComposeChannel('email');
    requestAnimationFrame(() => composerRef.current?.focus());
  };
  const sendThreadReply = (html: string, body: string, files: ComposerFile[]) => {
    if (!body) return;
    const target = replyTarget;
    const earlier = target ? threadEmails() : [];
    const quoted = target ? quoteThread(earlier) : undefined;
    const sentFiles = files.length ? files : undefined;
    if (isEmailDemo) {
      addDemoThreadMsg({ id: `em5001-out-${Date.now()}`, dir: 'out', name: 'Smile Genius Lab', date: 'Today', time: nowTime(), body, html, sentFiles, quoted, quotedCount: earlier.length || undefined, replyToId: target?.id });
    } else {
      setMsgs(prev => [...prev, { id: `new-${++idRef.current}`, channel: 'email', dir: 'out', name: 'Smile Genius Lab', initials: 'SG', date: 'Today', time: nowTime(), subject: target ? threadSubject : `${caseData.id} · ${caseData.patientName}`, replyTo: target ? quoteOf(target) : undefined, body, html, sentFiles, quoted, quotedCount: earlier.length || undefined }]);
    }
    recordEmail({
      caseId: caseData.id,
      trigger: 'manual',
      recipientName: caseData.dentist,
      recipientAddress: dentistEmailOnFile ?? `${caseData.dentist} (on file)`,
      sender: MOCK_LAB_EMAIL,
      subject: threadSubject,
      body,
    });
    toast.success(target ? `Reply sent to ${caseData.dentist}, in the same email thread` : `Email sent to ${caseData.dentist}`);
    setReplyingTo(null);
    setFreshEmail(false);
  };
  // Demo only: the dentist answers the lab's reply, so the back and forth shows.
  const lastDemo = emailDemo.thread.filter(t => !t.system).slice(-1)[0];
  const awaitingDentist = isEmailDemo && lastDemo?.dir === 'out';
  const simulateDentistAnswer = () => {
    const earlier = threadEmails();
    const answers = emailDemo.thread.filter(t => t.dir === 'in').length;
    addDemoThreadMsg({
      id: `em5001-in-${Date.now()}`, dir: 'in', name: caseData.dentist, date: 'Today', time: nowTime(),
      body: answers === 0
        ? `Thanks for checking. Yes, 21 to match 11: same shade and material. If anything else is missing just reply here.\n\nSophie`
        : `Perfect, thank you.\n\nSophie`,
      quoted: quoteThread(earlier), quotedCount: earlier.length, replyToId: lastDemo?.id,
    });
  };

  // ── The reply's attachments (DS-2457) ──────────────────────────────────────
  const linkToCase = (a: ReplyAttachment) => {
    linkAttachment(a.id);
    toast.success(`${a.name} linked to ${caseData.id}. It’s now in the case’s ${a.kind === 'scan' ? 'scan files' : 'attachments'}.`);
  };

  const unlinkFromCase = (a: ReplyAttachment) => {
    unlinkAttachment(a.id);
    toast.success(`${a.name} unlinked from ${caseData.id}. It stays on the email.`);
  };

  // ── Review and update from the reply (DS-2458) ─────────────────────────────
  const svc0 = items[0];
  const currentValues: ReplyFieldValues = {
    teeth: svc0?.fdi ?? [],
    material: svc0?.material ?? '',
    shade: svc0?.shade ?? '',
    requestedDelivery: caseData.requestedDelivery ?? '',
  };
  const proposedKeys = (Object.keys(DEMO_REPLY_PROPOSED) as (keyof ReplyFieldValues)[]);
  const saveReview = (values: ReplyFieldValues) => {
    const keys = Object.keys(values) as (keyof ReplyFieldValues)[];
    const lines = keys.map(k => `${REPLY_FIELD_LABEL[k]}: ${formatReplyValue(k, currentValues[k])} → ${formatReplyValue(k, values[k])}`);
    applyReplyChanges(values, CURRENT_USER, {
      id: `em5001-sys-${Date.now()}`, dir: 'out', name: CURRENT_USER, date: 'Today', time: nowTime(),
      body: lines.join('\n'), system: true,
    });
    setReviewOpen(false);
    toast.success(`Case updated from ${caseData.dentist}’s reply: ${keys.map(k => REPLY_FIELD_LABEL[k]).join(', ')}`);
  };
  // The card under the reply: what it asks for, and the way into Edit Case.
  const proposalCard = (
    <div className={`mt-2 rounded-xl border px-3 py-2.5 ${emailDemo.applied ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#FFFBEB] border-[#FDE68A]'}`}>
      {emailDemo.applied ? (
        <>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#030213]"><CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" /> Reviewed and saved to the case by {emailDemo.appliedBy}</p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {(Object.keys(emailDemo.applied) as (keyof ReplyFieldValues)[]).map(k => (
              <span key={k} className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-white border border-[#BBF7D0] text-[#2F4F3A]">{REPLY_FIELD_LABEL[k]}: {formatReplyValue(k, emailDemo.applied![k])}</span>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#B45309]"><Pencil className="w-3 h-3" /> This reply asks for changes to the case</p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {proposedKeys.map(k => (
              <span key={k} className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-white border border-[#FDE68A] text-[#5A5568]">{REPLY_FIELD_LABEL[k]}: <span className="font-semibold text-[#030213]">{formatReplyValue(k, DEMO_REPLY_PROPOSED[k])}</span></span>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 mt-2 flex-wrap">
            <span className="text-[10px] text-[#717182]">Nothing on the case changes until you review and update.</span>
            <button
              type="button"
              onClick={() => setReviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity"
            >
              Review and update <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );

  const simulateReply = () => {
    const body = `Thanks — I've uploaded the missing files and updated the case. Please go ahead and start production.`;
    setMsgs(prev => [...prev, { id: `reply-${++idRef.current}`, channel: 'email', dir: 'in', name: caseData.dentist, initials: nameInitials(caseData.dentist), date: 'Today', time: 'now', subject: threadSubject, replyTo: quoteOf(lastOutEmail), body, quoted: quoteThread(threadEmails()), quotedCount: threadEmails().length }]);
    // Recorded as well as shown, so the cases list flags the reply once this
    // drawer is closed — same as the WhatsApp side.
    recordInboundEmail({
      caseId: caseData.id,
      senderName: caseData.dentist,
      senderAddress: dentistEmailOnFile ?? `${caseData.dentist.split(' ').slice(-1)[0].toLowerCase()}@practice.co.uk`,
      subject: threadSubject,
      body,
    });
    onMarkReceived?.();
  };

  // AI-derived summary + drafted reply (mock — from the case + conversation).
  const summaryPoints = [
    `Case ${caseData.id}${caseData.patientName ? ` · ${caseData.patientName}` : ''} — dentist ${caseData.dentist}.`,
    missing.length
      ? `Lab flagged ${missing.length} missing item${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.`
      : `Prescription is complete — no outstanding items.`,
    hasReply
      ? `${caseData.dentist} replied and uploaded the files — case ready for production.`
      : `Awaiting ${caseData.dentist} to send the outstanding files (chased over email + WhatsApp).`,
    `Fastest channel so far: WhatsApp — the dentist responded within the hour.`,
  ];
  const last = caseData.dentist.split(' ').filter(Boolean).slice(-1)[0] || caseData.dentist;
  const draftReply = missing.length
    ? `Hi Dr ${last},\n\nThanks for the update on ${caseData.id}. Could you confirm the ${missing.slice(0, 2).join(' and ')}${missing.length > 2 ? ' (and the remaining items)' : ''} when you get a moment? As soon as they're in we'll start production.\n\nThanks,\nSmile Genius Lab`
    : `Hi Dr ${last},\n\nThanks — everything's in for ${caseData.id}. We've started production and will keep you posted on progress.\n\nSmile Genius Lab`;
  const insertDraft = () => {
    setDraft(draftReply);
    setComposeChannel('email');
    setActiveTab('latest');
    toast.success('Draft inserted — review and send.');
  };

  const tabs: { id: 'latest' | 'email' | 'whatsapp' | 'ai'; label: string; count: number | null }[] = [
    { id: 'latest', label: 'Latest', count: allMsgs.length },
    { id: 'email', label: 'Email', count: emailMsgs.length },
    { id: 'whatsapp', label: 'WhatsApp', count: waMsgs.length },
    { id: 'ai', label: 'AI', count: null },
  ];
  const tabIcon = (id: string) =>
    id === 'latest' ? <MessageSquare className="w-3 h-3" />
    : id === 'email' ? <Mail className="w-3 h-3" />
    : id === 'whatsapp' ? <MessageCircle className="w-3 h-3" />
    : <AiSparkle />;

  let prevDate = '';

  return (
    <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden flex flex-col flex-1 min-h-0">
      {/* Channel tabs */}
      <div className="flex items-center gap-1 p-1 m-3 mb-0 bg-[#F3F3F5] rounded-lg flex-shrink-0">
        {tabs.map(t => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors ${active ? 'bg-white text-[#030213] shadow-sm' : 'text-[#717182] hover:text-[#030213]'}`}
            >
              {tabIcon(t.id)}
              {t.label}
              {t.count != null && <span className={`text-[9px] tabular-nums ${active ? 'text-[#4D8EF7]' : 'text-[#A0A0B0]'}`}>{t.count}</span>}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-4">
        {activeTab === 'ai' ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2]">
              <AiSparkle label title="" className="mt-px" />
              <p className="text-[11px] text-[#5A5568] leading-snug">
                <span className="font-semibold text-[#030213]">Smile Genius AI</span> summarised this conversation and drafted a reply. Review before sending.
              </p>
            </div>
            <div className="bg-white border border-[#E0E0E6] rounded-xl p-4">
              <div className="flex items-center gap-1.5 mb-2.5">
                <p className="text-sm font-semibold text-[#030213]">Conversation summary</p>
                <InfoTip text="An AI recap of the whole email + WhatsApp thread for this case." />
              </div>
              <ul className="space-y-1.5">
                {summaryPoints.map((p, i) => (
                  <li key={i} className="flex gap-2 text-xs text-[#5A5568] leading-relaxed"><span className="w-1.5 h-1.5 rounded-full bg-[#4D8EF7] mt-1.5 flex-shrink-0" />{p}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-[#E0E0E6] rounded-xl p-4">
              <div className="flex items-center gap-1.5 mb-2.5">
                <p className="text-sm font-semibold text-[#030213]">Suggested reply</p>
                <AiSparkle label />
                <span className="text-[10px] text-[#717182]">· Email</span>
              </div>
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3">
                <pre className="text-xs text-[#030213] whitespace-pre-wrap font-sans leading-relaxed">{draftReply}</pre>
              </div>
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                <button onClick={insertDraft} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity">
                  <ArrowRight className="w-3.5 h-3.5" /> Insert into composer
                </button>
                <span className="text-[10px] text-[#A0A0B0]">AI-drafted — edit before sending.</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* The seeded WhatsApp demo case carries the end-to-end automation
                replay — the live automation fires once at scoring time, so this
                is the only way to watch the whole sequence happen. */}
            {activeTab === 'whatsapp' && caseData.id === WHATSAPP_DEMO_CASE_ID && (
              <WhatsAppAutomationSimulator
                caseId={caseData.id}
                patientName={caseData.patientName ?? 'the patient'}
                dentist={caseData.dentist}
                serviceName={items[0]?.name ?? 'the service'}
                missing={missing}
                category={waCategory}
                onReset={() => setMsgs(prev => prev.filter(m => m.channel !== 'whatsapp'))}
                onOutbound={(body) => appendOutbound('whatsapp', body)}
                onInbound={(body) => setMsgs(prev => [...prev, {
                  id: `sim-in-${++idRef.current}`, channel: 'whatsapp', dir: 'in',
                  name: caseData.dentist, initials: nameInitials(caseData.dentist),
                  date: 'Today', time: 'now', body,
                }])}
              />
            )}
            {shown.length === 0 ? (
              <p className="text-xs text-[#A0A0B0] italic text-center py-8">No {activeTab === 'email' ? 'emails' : activeTab === 'whatsapp' ? 'WhatsApp messages' : 'messages'} yet.</p>
            ) : shown.map(m => {
              const showSep = m.date !== prevDate;
              prevDate = m.date;
              return (
                <Fragment key={m.id}>
                  {showSep && (
                    <div className="flex justify-center">
                      <span className="px-3 py-1 text-[10px] font-medium text-[#717182] bg-white border border-[#E0E0E6] rounded-full">{m.date}</span>
                    </div>
                  )}
                  <ChannelBubble
                    msg={m}
                    showChannel={activeTab === 'latest'}
                    linkedIds={emailDemo.linked}
                    onPreview={setPreviewFile}
                    onLink={linkToCase}
                    onUnlink={unlinkFromCase}
                    onReply={m.tag ? undefined : startReply}
                  >
                    {isEmailDemo && m.id === EMAIL_REPLY_DEMO_REPLY_ID && proposalCard}
                  </ChannelBubble>
                </Fragment>
              );
            })}

            {/* Email demo: the lab replied — let the dentist answer back. */}
            {awaitingDentist && activeTab !== 'whatsapp' && (
              <div className="rounded-xl border border-dashed border-[#C8D8FC] bg-white px-4 py-3 flex flex-col items-center text-center gap-1.5">
                <p className="text-[11px] text-[#717182]">Waiting on {caseData.dentist} to answer your reply.</p>
                <button onClick={simulateDentistAnswer} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-[#1565C0] bg-[#EEF4FF] border border-[#C8D8FC] hover:bg-[#E0EBFF] transition-colors">
                  <Reply className="w-3.5 h-3.5" /> Simulate {caseData.dentist}’s answer
                </button>
              </div>
            )}

            {/* Awaiting-reply nudge keeps the missing-info → score loop working */}
            {!hasReply && missing.length > 0 && onMarkReceived && (
              <div className="rounded-xl border border-dashed border-[#C8D8FC] bg-white px-4 py-4 flex flex-col items-center text-center gap-1.5">
                <p className="text-[11px] text-[#717182] max-w-sm">Waiting on {caseData.dentist} for {missing.join(', ')}. When the reply lands, the case score updates to 100%.</p>
                <button onClick={simulateReply} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity">
                  <Check className="w-3.5 h-3.5" /> Simulate dentist reply
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Composer with channel toggle (hidden on the AI tab) */}
      {activeTab !== 'ai' && (
        <div className="border-t border-[#F0EFF6] p-3 flex-shrink-0 bg-white">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1">
              {(['email', 'whatsapp'] as Channel[]).map(ch => {
                const on = composeChannel === ch;
                const wa = ch === 'whatsapp';
                const Icon = wa ? MessageCircle : Mail;
                // WhatsApp is only offered when the lab's WhatsApp
                // communication setting is on AND an account is connected.
                const off = wa && !waAvailable;
                return (
                  <button
                    key={ch}
                    onClick={() => { if (!off) setComposeChannel(ch); }}
                    disabled={off}
                    title={off ? `${BLOCK_REASON_TEXT[waBlocked!]} Lab users can't send a WhatsApp message from this case.` : undefined}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${
                      off
                        ? 'bg-[#F8F8FA] border-[#EDEBF2] text-[#C0BFCC] cursor-not-allowed'
                        : on
                          ? (wa ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#EEF4FF] border-[#C8D8FC] text-[#1565C0]')
                          : 'bg-white border-[#E0E0E6] text-[#717182] hover:border-[#BFDBFE]'
                    }`}
                  >
                    <Icon className="w-3 h-3" />{wa ? 'WhatsApp' : 'Email'}
                  </button>
                );
              })}
              {composeChannel === 'whatsapp' && (
                <button
                  onClick={() => setUrgentArmed(u => !u)}
                  title={urgentArmed ? 'This message will be sent as urgent' : 'Mark as Urgent — the recipient is reminded until they reply'}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${urgentArmed ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]' : 'bg-white border-[#E0E0E6] text-[#717182] hover:text-[#DC2626] hover:border-[#FECACA]'}`}
                >
                  <AlertTriangle className="w-3 h-3" /> Urgent
                </button>
              )}
            </div>
            {composeChannel === 'whatsapp' && (
              <button
                onClick={() => setDraft(draftReply)}
                title="Fill the composer with the AI-suggested reply"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] transition-colors"
              >
                <AiSparkle /> Fill with AI
              </button>
            )}
          </div>
          {/* Why the WhatsApp channel is greyed out — the lab's setting, not a bug. */}
          {!waAvailable && (
            <p className="flex items-center gap-1 mb-2 px-0.5 text-[10px] text-[#A0A0B0]">
              <Info className="w-3 h-3 flex-shrink-0" />
              {BLOCK_REASON_TEXT[waBlocked!]} WhatsApp messages can&apos;t be sent from this case.
            </p>
          )}
          {composeChannel === 'email' ? (
            /* An open email box (DS-2459 feedback): after the first email the
               lab drives the conversation, so it writes freely — formatting,
               attachments — in the case's thread. The template is one click
               away ("Use template") for when items are still missing. */
            <EmailComposer
              ref={composerRef}
              to={caseData.dentist}
              toAddress={dentistEmailOnFile ?? undefined}
              from={MOCK_LAB_EMAIL}
              subject={replyTarget ? threadSubject : undefined}
              replyingToName={replyTarget?.name}
              onClearReplyTo={replyTarget ? () => { setReplyingTo(null); setFreshEmail(true); } : undefined}
              onUseTemplate={openEmailDraft}
              onSend={sendThreadReply}
            />
          ) : (
            <>
              {/* Recipient — the case's dentist, the same recipient the manual
                  email uses. The number is editable inside the draft. */}
              <div className="flex items-center gap-1.5 mb-1.5 px-0.5 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0]">To</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0FDF4] border border-[#BBF7D0] text-[10px] font-semibold text-[#15803D]">
                  <MessageCircle className="w-2.5 h-2.5" />
                  {caseData.dentist}
                  <span className="font-normal text-[#2F4F3A] tabular-nums">· {waNumber}</span>
                </span>
                <button
                  onClick={openWhatsAppDraft}
                  title="Open a WhatsApp draft from your configured message — edit the recipient and wording before sending"
                  className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#15803D] bg-white border border-[#BBF7D0] hover:bg-[#F0FDF4] transition-colors"
                >
                  <Pencil className="w-3 h-3" /> Use template
                </button>
              </div>
              <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 transition-colors ${urgentArmed ? 'border-[#FECACA] ring-1 ring-[#FECACA]/40' : 'border-[#E0E0E6]'}`}>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
                  placeholder={`Message ${caseData.dentist} via WhatsApp…`}
                  className="flex-1 text-sm text-[#030213] bg-transparent outline-none placeholder-[#A0A0B0]"
                />
                <button onClick={send} disabled={!draft.trim()} className={`p-1.5 rounded transition-colors disabled:opacity-40 ${urgentArmed ? 'text-[#DC2626] hover:text-[#B91C1C]' : 'text-[#4D8EF7] hover:text-[#3578E5]'}`}><Send className="w-4 h-4" /></button>
              </div>
              {urgentArmed && (
                <p className="flex items-center gap-1 mt-1.5 px-1 text-[10px] text-[#B91C1C]">
                  <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                  Will be sent as urgent — the recipient gets reminders at 2, 4, 6 and 8 hours until they reply.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Attachment preview (DS-2457) — the eye icon on a reply's file. */}
      {previewFile && (() => {
        const Icon = ATTACHMENT_ICON[previewFile.kind];
        const linked = emailDemo.linked.includes(previewFile.id);
        return (
          <ModalPortal>
            <div className="fixed inset-0 z-[170] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setPreviewFile(null)} />
              <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                <div className="flex items-center gap-3 px-5 py-3.5 border-b border-[#F0EFF6]">
                  <span className="w-8 h-8 rounded-lg bg-[#F3F3F5] flex items-center justify-center"><Icon className="w-4 h-4 text-[#5A5568]" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#030213] truncate">{previewFile.name}</p>
                    <p className="text-[11px] text-[#717182]">{previewFile.size} · from {caseData.dentist}’s reply</p>
                  </div>
                  <button onClick={() => setPreviewFile(null)} aria-label="Close" className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182]"><X className="w-4 h-4" /></button>
                </div>
                <div className="flex-1 min-h-0 overflow-auto bg-[#F8F9FC] p-5 flex items-center justify-center">
                  {previewFile.kind === 'image' ? (
                    <div className="w-full max-w-md aspect-[4/3] rounded-xl bg-gradient-to-br from-[#3B3B48] to-[#1E1E26] flex items-end justify-center gap-3 pb-10 shadow-inner">
                      {['A1', 'A2', 'A3'].map((t, i) => (
                        <div key={t} className="flex flex-col items-center gap-1.5">
                          <div className={`w-10 h-16 rounded-t-full rounded-b-lg ${i === 1 ? 'ring-2 ring-[#FBBF24]' : ''}`} style={{ background: ['#F4EEDF', '#EFE4CC', '#E7D7B6'][i] }} />
                          <span className={`text-[10px] font-semibold ${i === 1 ? 'text-[#FBBF24]' : 'text-white/60'}`}>{t}</span>
                        </div>
                      ))}
                    </div>
                  ) : previewFile.kind === 'scan' ? (
                    <div className="w-full max-w-md aspect-[4/3] rounded-xl bg-white border border-[#E0E0E6] flex flex-col items-center justify-center gap-2">
                      <svg viewBox="0 0 200 120" className="w-56 text-[#C8D8FC]" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round"><path d="M20 100 C 20 30, 180 30, 180 100" /></svg>
                      <p className="text-xs font-semibold text-[#030213]">Upper arch · 3D scan</p>
                      <p className="text-[11px] text-[#A0A0B0]">Drag to rotate in the 3D viewer once linked</p>
                    </div>
                  ) : (
                    <div className="w-full max-w-sm aspect-[1/1.3] rounded-lg bg-white border border-[#E0E0E6] shadow-sm p-6 space-y-2.5">
                      <p className="text-xs font-bold text-[#030213]">Prescription · {caseData.patientName}</p>
                      <p className="text-[10px] text-[#717182]">{caseData.dentist} · {caseData.practice}</p>
                      <div className="pt-2 space-y-1.5">
                        {['Crown · UR1 (11), UL1 (21)', 'Material: E.max', 'Shade: A2', 'Return by 18-Dec-2026'].map(l => <p key={l} className="text-[11px] text-[#030213]">{l}</p>)}
                      </div>
                      {[80, 92, 70, 85, 60].map((w, i) => <div key={i} className="h-1.5 rounded bg-[#F0EFF6]" style={{ width: `${w}%` }} />)}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[#F0EFF6]">
                  {linked ? (<>
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0]"><Check className="w-3.5 h-3.5" /> Linked to case</span>
                    <button onClick={() => unlinkFromCase(previewFile)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5A5568] border border-[#E0E0E6] bg-white hover:text-[#D4183D] hover:border-[#FECACA] transition-colors"><Unlink className="w-3.5 h-3.5" /> Unlink</button>
                  </>
                  ) : (
                    <button onClick={() => linkToCase(previewFile)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity">
                      <Link2 className="w-3.5 h-3.5" /> Link to case
                    </button>
                  )}
                </div>
              </div>
            </div>
          </ModalPortal>
        );
      })()}

      {/* Edit Case from the reply (DS-2458) — the live Quick edit form, opened
          on the case with the reply's values filled in. Nothing updates until Save. */}
      {reviewOpen && isEmailDemo && (
        <ModalPortal>
          <div className="fixed inset-0 z-[160] bg-[#F8F9FC]">
            <Suspense fallback={null}>
              <QuickEditCase
                counterparty="lab"
                prefillDraft={mergeEmailReplyDemo(caseData, { applied: emailDemo.applied ? null : DEMO_REPLY_PROPOSED, linked: [], thread: [] }) as unknown as ListCase}
                onCancel={() => setReviewOpen(false)}
                onSubmitted={() => setReviewOpen(false)}
                editFromReply={{
                  dentist: caseData.dentist,
                  replyTime: 'Today, 09:42',
                  replyBody: DEMO_REPLY_BODY,
                  attachments: DEMO_REPLY_ATTACHMENTS,
                  linkedIds: emailDemo.linked,
                  onPreviewAttachment: setPreviewFile,
                  onLinkAttachment: linkToCase,
                  onUnlinkAttachment: unlinkFromCase,
                  ...(() => {
                    const toThread = (m: ConvMsg) => ({ id: m.id, dir: m.dir, name: m.name, date: m.date, time: m.time, body: m.body, subject: m.subject, auto: m.auto, system: m.system });
                    const i = emailMsgs.findIndex(m => m.id === EMAIL_REPLY_DEMO_REPLY_ID);
                    return i < 0 ? {} : { earlier: emailMsgs.slice(0, i).map(toThread), later: emailMsgs.slice(i + 1).map(toThread) };
                  })(),
                  current: currentValues,
                  proposed: emailDemo.applied ? {} : DEMO_REPLY_PROPOSED,
                  onSave: saveReview,
                }}
              />
            </Suspense>
          </div>
        </ModalPortal>
      )}

      <UrgentConfirmModal
        isOpen={confirmUrgentOpen}
        onCancel={() => setConfirmUrgentOpen(false)}
        onConfirm={() => { setConfirmUrgentOpen(false); deliver(draft.trim(), true); }}
      />

      {/* ── WhatsApp draft — the template-led manual send. Same model as the
          email draft: pick the message, edit the recipient and the wording,
          then send from the lab's connected WhatsApp Business number. ── */}
      {waDraft && (() => {
        const currentTpl = waTemplates.find(t => t.id === waDraft.tplId);
        return (
          <ModalPortal>
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => { setWaDraft(null); setWaTplMenuOpen(false); }} />
              <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6] flex-shrink-0">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-lg bg-[#F0FDF4] flex items-center justify-center flex-shrink-0">
                      <MessageCircle className="w-4 h-4 text-[#15803D]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      {/* The title is the message switcher — same interaction as
                          the email draft's template dropdown. */}
                      <div className="relative">
                        <button
                          onClick={() => setWaTplMenuOpen(o => !o)}
                          className="flex items-center gap-1.5 text-sm font-semibold text-[#030213] hover:text-[#15803D] transition-colors max-w-full"
                          title="Switch message"
                        >
                          <span className="truncate">{currentTpl?.name ?? 'WhatsApp message'}</span>
                          <ChevronDown className={`w-3.5 h-3.5 text-[#717182] flex-shrink-0 transition-transform ${waTplMenuOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {waTplMenuOpen && (
                          <>
                            <span className="fixed inset-0 z-10" onClick={() => setWaTplMenuOpen(false)} />
                            <div className="absolute top-full left-0 mt-1 z-20 w-72 max-h-64 overflow-y-auto rounded-xl border border-[#E0E0E6] bg-white shadow-lg p-1.5">
                              {waTemplates.map(t => {
                                const selected = t.id === waDraft.tplId;
                                return (
                                  <button
                                    key={t.id}
                                    onClick={() => switchWhatsAppTemplate(t)}
                                    className={`w-full flex items-start gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${selected ? 'bg-[#F0FDF4]' : 'hover:bg-[#F8F9FC]'}`}
                                  >
                                    <span className={`w-3.5 h-3.5 mt-0.5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${selected ? 'border-[#15803D]' : 'border-[#D4CEE1]'}`}>
                                      {selected && <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />}
                                    </span>
                                    <span className="min-w-0">
                                      <span className={`block text-xs font-semibold ${selected ? 'text-[#15803D]' : 'text-[#030213]'}`}>{t.name}</span>
                                      <span className="block text-[10px] text-[#A0A0B0] truncate">{t.tone} · {t.body.split('\n')[0]}</span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                      <p className="text-[10px] text-[#A0A0B0] truncate">
                        Sending from {whatsapp.connection.number}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => { setWaDraft(null); setWaTplMenuOpen(false); }} className="p-1.5 rounded-lg text-[#717182] hover:bg-[#F3F3F5] transition-colors flex-shrink-0"><X className="w-4 h-4" /></button>
                </div>

                <div className="p-5 space-y-3 overflow-y-auto">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0] mb-1">
                      To — {caseData.dentist}
                    </p>
                    <input
                      value={waDraft.to}
                      onChange={(e) => setWaDraft(d => d && ({ ...d, to: e.target.value }))}
                      placeholder="+44 7700 900000"
                      className={`w-full px-3 py-2 rounded-lg border text-sm text-[#030213] tabular-nums focus:outline-none transition-colors ${
                        waDraft.to.trim() && !waToValid ? 'border-[#FECACA] focus:border-[#DC2626]' : 'border-[#E0E0E6] focus:border-[#15803D]'
                      }`}
                    />
                    {waDraft.to.trim() && !waToValid && (
                      <p className="text-[10px] text-[#B91C1C] mt-1">Enter a valid WhatsApp number, including the country code.</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#A0A0B0] mb-1">Message</p>
                    <textarea
                      value={waDraft.body}
                      onChange={(e) => setWaDraft(d => d && ({ ...d, body: e.target.value }))}
                      rows={10}
                      className="w-full px-3 py-2 rounded-lg border border-[#E0E0E6] text-sm text-[#030213] leading-relaxed focus:border-[#15803D] focus:outline-none resize-y"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-5 py-4 border-t border-[#F0EFF6] flex-shrink-0">
                  <p className="text-[10px] text-[#A0A0B0]">Recorded against case {caseData.id} once sent.</p>
                  <div className="flex items-center gap-2">
                    <button onClick={() => { setWaDraft(null); setWaTplMenuOpen(false); }} className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#030213] border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors">Cancel</button>
                    <button
                      onClick={sendWhatsAppDraft}
                      disabled={!waDraft.body.trim() || !waToValid}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Send className="w-3.5 h-3.5" /> Send WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </ModalPortal>
        );
      })()}

      {/* ── Compose from template — same model as the Settings preview:
          template switcher up top, then a fully editable subject + body
          (placeholders already resolved from this case). ── */}
      {composeModal && (() => {
        const currentTpl = allTemplates.find(t => t.id === composeModal.tplId);
        return (
          <ModalPortal>
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setComposeModal(null)} />
              <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6] flex-shrink-0">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-lg bg-[#EEF4FF] flex items-center justify-center flex-shrink-0">
                      <Mail className="w-4 h-4 text-[#4D8EF7]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      {/* Template switcher — identical pattern to Settings */}
                      <div className="relative min-w-0">
                        <button
                          onClick={() => setComposeTplMenuOpen(o => !o)}
                          aria-haspopup="listbox"
                          aria-expanded={composeTplMenuOpen}
                          title="Switch template"
                          className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-white transition-colors text-left ${
                            composeTplMenuOpen ? 'border-[#4D8EF7] ring-2 ring-[#4D8EF7]/15' : 'border-[#E0E0E6] hover:border-[#C8D8FC]'
                          }`}
                        >
                          <span className="text-sm font-semibold text-[#030213] truncate">{currentTpl?.name ?? 'Template'}</span>
                          <span className="text-[10px] text-[#A0A0B0] flex-shrink-0">{currentTpl?.tone}</span>
                          <ChevronDown className={`w-3.5 h-3.5 text-[#717182] ml-auto flex-shrink-0 transition-transform ${composeTplMenuOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {composeTplMenuOpen && (
                          <>
                            <span className="fixed inset-0 z-20" onClick={() => setComposeTplMenuOpen(false)} />
                            <div className="absolute top-full left-0 right-0 mt-1 z-30 rounded-xl border border-[#E0E0E6] bg-white shadow-lg" role="listbox">
                              <div className="max-h-60 overflow-y-auto p-1.5">
                                {templateGroups.map(g => (
                                  <div key={g.label}>
                                    <p className="px-2 pt-1 pb-0.5 text-[9px] font-bold uppercase tracking-wider text-[#A0A0B0] flex items-center gap-1">
                                      {g.dot && <span className="w-1.5 h-1.5 rounded-full" style={{ background: g.dot }} />}
                                      {g.label}
                                    </p>
                                    {g.items.map(t => {
                                      const active = t.id === composeModal.tplId;
                                      return (
                                        <button
                                          key={t.id}
                                          role="option"
                                          aria-selected={active}
                                          onClick={() => switchComposeTemplate(t)}
                                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${active ? 'bg-[#EEF4FF]' : 'hover:bg-[#F8F9FC]'}`}
                                        >
                                          <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${active ? 'border-[#4D8EF7]' : 'border-[#D4CEE1]'}`}>
                                            {active && <span className="w-1.5 h-1.5 rounded-full bg-[#4D8EF7]" />}
                                          </span>
                                          <span className="min-w-0">
                                            <span className={`block text-xs font-semibold ${active ? 'text-[#1565C0]' : 'text-[#030213]'}`}>{t.name} <span className="font-normal text-[#A0A0B0]">· {t.tone}</span></span>
                                            <span className="block text-[10px] text-[#A0A0B0] truncate">{t.subject}</span>
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-[#717182] mt-0.5">Email {caseData.dentist} · {caseData.id}</p>
                    </div>
                  </div>
                  <button onClick={() => setComposeModal(null)} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors flex-shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                  {/* To — the dentist's email. When there's none on file, the
                      draft asks for it on the spot: no address, no send. */}
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5A5568] uppercase tracking-wider mb-1">To</label>
                    <input
                      type="email"
                      value={composeModal.to}
                      onChange={(e) => setComposeModal({ ...composeModal, to: e.target.value })}
                      placeholder="dentist@practice.co.uk"
                      className={`w-full px-3 py-2 text-sm font-mono border rounded-lg outline-none focus:ring-2 ${
                        composeToValid || composeModal.to === ''
                          ? 'border-[#E0E0E6] focus:border-[#4D8EF7] focus:ring-[#4D8EF7]/15'
                          : 'border-[#FDE68A] focus:border-[#F59E0B] focus:ring-[#F59E0B]/15'
                      }`}
                    />
                    {!dentistEmailOnFile && !composeToValid && (
                      <p className="flex items-center gap-1 mt-1 text-[10px] text-[#B45309]">
                        <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                        No email on file for {caseData.dentist} — enter it here to send. We'll save it to their contact details.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5A5568] uppercase tracking-wider mb-1">Subject</label>
                    <input
                      value={composeModal.subject}
                      onChange={(e) => setComposeModal({ ...composeModal, subject: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5A5568] uppercase tracking-wider mb-1">Body</label>
                    <textarea
                      value={composeModal.body}
                      onChange={(e) => setComposeModal({ ...composeModal, body: e.target.value })}
                      rows={12}
                      className="w-full px-3 py-2 text-sm border border-[#E0E0E6] rounded-lg outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/15 leading-relaxed resize-y"
                    />
                  </div>
                  <p className="text-[10px] text-[#A0A0B0]">
                    Placeholders were filled from this case — edit anything before sending. Switching template resets
                    the subject and body.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2 px-5 py-4 bg-[#F8F9FC] border-t border-[#F0EFF6] flex-shrink-0">
                  <button onClick={() => setComposeModal(null)} className="px-3 py-2 rounded-lg text-sm font-medium text-[#5A5568] hover:bg-[#F0EFF6] transition-colors">
                    Cancel
                  </button>
                  <button
                    onClick={sendComposed}
                    disabled={!composeModal.body.trim() || !composeToValid}
                    title={!composeToValid ? `Enter ${caseData.dentist}'s email address to send` : undefined}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Send className="w-4 h-4" />
                    Send email
                  </button>
                </div>
              </div>
            </div>
          </ModalPortal>
        );
      })()}
    </div>
  );
}

function ServiceDetailView({ service, caseData, onOpenNotes, onOpenFullView, onMarkReceived, canReceive = true, shipment, dispatch, canEditDispatch, canEditShipment, currentUser, v2 = false }: {
  /** Portal v2: the stage count links up to the Stage orders card. */
  v2?: boolean;
  service: ServiceItem;
  caseData: CaseForDetail;
  onOpenNotes: () => void;
  onOpenFullView: () => void;
  /** "Mark as Received" on a phase — the host confirms receipt. */
  onMarkReceived?: (label: string) => void;
  /** False while the lab doesn't have the case yet: no receiving here (stages and phases). */
  canReceive?: boolean;
  /** Shipment recorded through the CareStack flow — fills the Shipping sub-tab. */
  shipment?: CaseCareStack['shipment'];
  /** What the clinic posted to the lab when it dispatched the case. */
  dispatch?: DispatchRecord;
  /** Only the clinic that dispatched the case can edit the dispatch details. */
  canEditDispatch?: boolean;
  /** Only the lab that shipped the work can edit its shipment details. */
  canEditShipment?: boolean;
  /** Who a dispatch edit is recorded as. */
  currentUser?: string;
}) {
  const { on: uatOn, live } = useUatLook();
  const uat = uatOn && !v2;
  // ?sub=shipping opens straight on the Shipping tab (walkthrough links).
  const [subTab, setSubTab] = useState<ServiceSubTab>(() => new URLSearchParams(window.location.search).get('sub') === 'shipping' ? 'shipping' : 'details');
  // ── Stage / phase orders (denture catalog · aligner phasing) ────────────
  // Denture: one flat vertical list of stages, each with its own status and
  // date; "New Stage Order" picks from the remaining catalog. Aligners
  // (Phasing = Yes) get a tab strip starting at "Phase 1", and "New Phase
  // Order" appends auto-named Phase 2, Phase 3, …
  const staging = getStaging(service);
  const stageCatalog = staging?.mode === 'catalog' ? staging.catalog : null;
  const isPhased = staging?.mode === 'phased';
  const [stageOrders, setStageOrders] = useState<StageOrder[]>(
    () => seedStageOrders(service, caseData.id, caseData.createdAt)
  );
  const [activeStageId, setActiveStageId] = useState<string>(() => seedStageOrders(service, caseData.id, caseData.createdAt)[0]?.id ?? '');
  // The host can move a stage's date itself (the New Case Flow demo: a corrected post day moves a partial's
  // back-by day): the order those dates seeded follows. Same case and service only, and only dates the host
  // gives per stage; follow-up orders and receipts made here are kept.
  const stageDatesKey = service.stageDates ? JSON.stringify(service.stageDates) : '';
  const seenStageDates = useRef({ caseId: caseData.id, serviceId: service.id, key: stageDatesKey });
  useEffect(() => {
    const was = seenStageDates.current;
    seenStageDates.current = { caseId: caseData.id, serviceId: service.id, key: stageDatesKey };
    if (was.caseId !== caseData.id || was.serviceId !== service.id || was.key === stageDatesKey) return;
    if (!stageCatalog || !service.stageDates || service.stageOrders?.length) return;
    const seeded = seedStageOrders(service, caseData.id, caseData.createdAt)[0];
    if (!seeded) return;
    setStageOrders(prev => prev.map(o => (o.id === seeded.id
      ? { ...o, deliveryDate: seeded.deliveryDate, stageDates: { ...(o.stageDates ?? {}), ...seeded.stageDates } }
      : o)));
  }, [caseData.id, service.id, stageDatesKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const { toast: stageToast } = useToast();
  // Receiving a stage (or all open ones) marks just those stages delivered —
  // not the whole case.
  const receiveStages = (stages: string[]) => {
    setStageOrders(prev => prev.map(o => {
      const hit = o.stages.filter(st => stages.includes(st));
      if (!hit.length) return o;
      const stageStatuses = { ...(o.stageStatuses ?? {}) };
      hit.forEach(st => { stageStatuses[st] = 'delivered'; });
      return { ...o, stageStatuses };
    }));
    stageToast.success(`${stages.join(', ')} marked as received`);
  };
  const [stagePickerOpen, setStagePickerOpen] = useState(false);
  const orderedStages = new Set(stageOrders.flatMap(o => o.stages));
  // Catalog services run out of stages; phased services never do.
  const remainingStages = stageCatalog ? stageCatalog.filter(s => !orderedStages.has(s)) : [];
  const canAddOrder = isPhased || remainingStages.length > 0;
  const nextPhaseName = `Phase ${stageOrders.length + 1}`;
  const activeStageOrder = stageOrders.find(o => o.id === activeStageId) ?? stageOrders[0] ?? null;
  // Denture: one row per ordered stage with its own date + status. The
  // service itself has no delivery date.
  const stageRows = stageCatalog ? stageRowsFromOrders(stageOrders, caseData.createdAt) : [];
  // Denture tabs: one per stage order (stages ordered together share a tab),
  // leaving out stages done elsewhere — no lab work happened for those here.
  const doneElsewhereRows = stageRows.filter(r => r.doneEarlier);
  const dentureTabs = stageCatalog
    ? stageOrders
        .map((order, i) => ({ order, rows: stageRows.filter(r => r.orderIndex === i && !r.doneEarlier) }))
        .filter(t => t.rows.length > 0)
    : [];
  const activeDentureTab = dentureTabs.find(t => t.order.id === activeStageId) ?? dentureTabs[0] ?? null;
  const activeOrderLabel = activeDentureTab ? activeDentureTab.rows.map(r => r.stage).join(' + ') : '';
  // The identity card follows the open tab: its next open stage.
  const dentureNextStage = stageCatalog ? nextStageRow(activeDentureTab?.rows ?? stageRows) : null;
  // Per-service viewer + order panel state — scoped to this view so each
  // service tab keeps its own viewer format and accordion state.
  const [viewerFormat, setViewerFormat] = useState<ViewerFormat>('3D');
  const [orderOpen, setOrderOpen] = useState(true);

  // When the service is staged, the active stage order drives the status +
  // delivery shown in the identity card so each stage-order tab reads as its
  // own order. Non-staged services fall back to the service-level values.
  // A denture has no tabs: its next open stage stands in, and it has no single
  // delivery date — each stage carries its own.
  const effectiveStatus = dentureNextStage ? dentureNextStage.status
    : (staging && activeStageOrder) ? activeStageOrder.status : service.status;
  const effectiveDelivery = (staging && activeStageOrder) ? activeStageOrder.deliveryDate : service.deliveryDate;
  const s = useContext(CaseStatusSlot)?.look ?? STATUS_MAP[effectiveStatus];
  const iStyle = SERVICE_ICON_COLOR[service.name] ?? { bg: '#FFF7ED', color: '#F59E0B' };
  // 11-Dec: this service's score — a staged one is scored stage by stage (live with the stage dates edited here).
  const { scoreCase: scoreSvc } = useCaseScoring();
  const svcScore: ScoredService | undefined = scoreSvc({ ...caseData, serviceItems: [{ ...service, stageOrders: staging ? stageOrders : service.stageOrders }] } as any).services[0];

  // The email thread now lives in a case-level side drawer (opened from the
  // header), not a per-service tab.
  const SERVICE_SUB_TABS: { id: ServiceSubTab; label: string; icon: React.ReactNode }[] = uat ? [
    { id: 'details',        label: 'Prescription',   icon: <FileText className="w-4 h-4" /> },
    { id: 'timeline',       label: 'Order Timeline', icon: <Calendar className="w-4 h-4" /> },
    { id: 'invoice',        label: 'Invoice',        icon: <FileText className="w-4 h-4" /> },
    { id: 'shipping',       label: 'Shipping',       icon: <MapPin   className="w-4 h-4" /> },
  ] : [
    { id: 'details',        label: 'Details',        icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'invoice',        label: 'Invoice',        icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'shipping',       label: 'Shipping',       icon: <MapPin   className="w-3.5 h-3.5" /> },
  ];

  // Per-service prescription values — fall back to em-dash when missing.
  const fdiList = service.fdi ?? [];
  // A denture covers a whole jaw — it reads as an arch, not tooth numbers.
  const fdiLabel = !fdiList.length ? '—' : stageCatalog ? archLabel(fdiList) : fdiList.join(', ');
  const upperTeeth = fdiList.filter(t => t < 30);
  const lowerTeeth = fdiList.filter(t => t >= 30);
  const scanCount  = service.scanFileCount ?? 0;
  const attachCount = service.attachmentCount ?? 0;
  // Multi-service cases carry no case-level dates, so each service shows when it was created.
  const showCreatedOn = (caseData.serviceItems?.length ?? 0) > 1 && !stageCatalog;
  const isMultiUat = (caseData.serviceItems?.length ?? 0) > 1 || !!stageCatalog || isPhased;
  // v2 (9-Dec): the stage count jumps to the Stage orders card and flashes it.
  const stageCardRef = useRef<HTMLDivElement>(null);
  const [stageFlash, setStageFlash] = useState(false);
  const showStages = () => {
    stageCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setStageFlash(true);
    window.setTimeout(() => setStageFlash(false), 1400);
  };

  return (
    <div className={uat ? 'flex flex-col flex-1 mt-3 mx-6 mb-6 gap-3' : 'flex flex-col flex-1 overflow-hidden mt-3 mx-6 mb-6 gap-3 min-h-0'}>
      {/* ── Denture stage orders — one tab per order, named by its stages
          ("Special Tray + Bite Registration"). Stages ordered together share a
          tab; each tab has its own Details / Invoice / Shipping below. Stages
          done elsewhere had no lab work here, so they sit in a note above. ── */}
      {stageCatalog && (
        <div ref={stageCardRef} className={`bg-white border rounded-xl flex-shrink-0 overflow-hidden transition-shadow duration-300 ${stageFlash ? 'border-[#4D8EF7] ring-4 ring-[#4D8EF7]/25' : 'border-[#E0E0E6]'}`}>
          <div className="flex items-center justify-between gap-2 px-4 pt-2.5">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">Stage orders</p>
              {remainingStages.length > 0 && (
                <p className="text-[10px] text-[#A0A0B0] mt-0.5">
                  {remainingStages.length} stage{remainingStages.length === 1 ? '' : 's'} not yet ordered
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
            {(() => {
              const pending = (activeDentureTab?.rows ?? []).filter(r => !r.doneEarlier && r.status !== 'completed' && r.status !== 'delivered');
              return canReceive && pending.length > 1 ? (
                <button
                  onClick={() => receiveStages(pending.map(r => r.stage))}
                  title="Confirm receipt of every open stage in this order"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark all as Received
                </button>
              ) : null;
            })()}
            <button
              onClick={() => setStagePickerOpen(true)}
              disabled={!canAddOrder}
              title={remainingStages.length === 0 ? 'All stages have been ordered' : 'Order another stage'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#A59DFF] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Stage Order
            </button>
            </div>
          </div>
          {doneElsewhereRows.length > 0 && (
            <p className="mx-4 mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#717182]">
              <HistoryIcon className="w-3 h-3 text-[#A0A0B0]" />
              <span className="font-semibold text-[#5A5568]">Done elsewhere:</span>
              {doneElsewhereRows.map(r => (
                <span key={r.stage}>{r.stage}{r.date ? ` · ${r.date}` : ''}</span>
              ))}
            </p>
          )}
          {/* Tabs — one per stage; stages ordered together sit close inside
              one group, a new order is a separate group. */}
          <div className="flex items-end gap-4 px-3 pt-2 overflow-x-auto border-b border-[#F0EFF6]">
            {dentureTabs.map(({ order, rows }) => {
              const active = activeDentureTab?.order.id === order.id;
              return (
                <div
                  key={order.id}
                  className={`flex items-center gap-0.5 px-1 rounded-t-lg border-b-2 flex-shrink-0 transition-colors ${
                    active ? 'border-[#7C3AED] bg-[#F5F3FF]' : 'border-transparent bg-[#F8F9FC]'
                  }`}
                >
                  {rows.map(r => (
                    <button
                      key={r.stage}
                      onClick={() => setActiveStageId(order.id)}
                      title={rows.length > 1 ? `${r.stage} — ordered with ${rows.filter(x => x !== r).map(x => x.stage).join(', ')}` : r.stage}
                      className={`px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        active ? 'text-[#5B21B6]' : 'text-[#717182] hover:text-[#030213]'
                      }`}
                    >
                      {r.stage}
                    </button>
                  ))}
                  {order.followUpFrom && (
                    <span className="mr-1 inline-flex items-center px-1.5 py-px rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#EEF4FF] text-[#1565C0] border border-[#C8D8FC]">New stage</span>
                  )}
                </div>
              );
            })}
          </div>
          {/* Active order's stages — status + editable delivery date */}
          {activeDentureTab && (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] text-[#A0A0B0] uppercase tracking-wider">
                  <th className="text-left font-semibold px-4 py-1.5">Stage</th>
                  <th className="text-left font-semibold px-4 py-1.5">Score</th>
                  <th className="text-left font-semibold px-4 py-1.5">Status</th>
                  <th className="text-left font-semibold px-4 py-1.5">Created on</th>
                  <th className="text-left font-semibold px-4 py-1.5">Updated on</th>
                  <th className="text-left font-semibold px-4 py-1.5">Delivery date</th>
                  <th className="px-4 py-1.5" />
                </tr>
              </thead>
              <tbody>
                {activeDentureTab.rows.map(r => (
                  <tr key={r.stage} className="border-t border-[#F5F5F9]">
                    <td className="px-4 py-2 font-semibold whitespace-nowrap text-[#030213]">{r.stage}</td>
                    <td className="px-4 py-1.5">
                      {(() => {
                        const st = svcScore?.stages?.find(x => x.name === r.stage);
                        return st && !r.doneEarlier && !live ? <ScoreBadge score={partScore(`${service.name} · ${r.stage}`, st)} size="xxs" withDetails compact /> : <span className="text-[#A0A0B0]">—</span>;
                      })()}
                    </td>
                    <td className="px-4 py-2"><StageStatusCell row={r} size="xs" /></td>
                    <td className="px-4 py-2 whitespace-nowrap text-[#030213]">{activeDentureTab.order.createdAt || caseData.createdAt}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-[#030213]">{caseData.updatedAt}</td>
                    <td className="px-4 py-1.5 whitespace-nowrap">
                      <input
                        type="date"
                        value={r.date ? caseDateToISO(r.date) : ''}
                        aria-label={`${r.stage} delivery date`}
                        onChange={(e) => {
                          const next = e.target.value ? isoToStageDate(e.target.value) : null;
                          setStageOrders(prev => prev.map((so, i) => i === r.orderIndex
                            ? { ...so, stageDates: { ...(so.stageDates ?? {}), [r.stage]: next } }
                            : so));
                        }}
                        className={`px-2 py-1 text-xs text-[#030213] border rounded-md bg-white outline-none focus:border-[#4D8EF7] hover:border-[#C8D8FC] transition-colors ${r.date ? 'border-[#E0E0E6]' : 'border-[#FCD34D]'}`}
                      />
                    </td>
                    <td className="px-4 py-1.5 whitespace-nowrap text-right">
                      {canReceive && !r.doneEarlier && r.status !== 'completed' && r.status !== 'delivered' && (
                        <button
                          type="button"
                          onClick={() => receiveStages([r.stage])}
                          title={`Mark ${r.stage} as received`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#4D8EF7] border border-[#C8D8FC] hover:bg-[#EEF4FF] transition-colors"
                        >
                          <Check className="w-3 h-3" />
                          Mark received
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Phase order strip (aligner phasing) — one tab per phase, auto-named
          Phase 1, Phase 2, … ; "New Phase Order" is always available. ── */}
      {isPhased && (
        <div className="bg-white border border-[#E0E0E6] rounded-xl flex-shrink-0 overflow-hidden">
          <div className="flex items-center gap-1 px-1.5 pt-1.5 overflow-x-auto">
            {stageOrders.map((o, idx) => (
              <button
                key={o.id}
                onClick={() => setActiveStageId(o.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex-shrink-0 max-w-[260px] ${
                  activeStageId === o.id
                    ? 'border-[#7C3AED] text-[#5B21B6] bg-[#F5F3FF]'
                    : 'border-transparent text-[#717182] hover:text-[#030213] hover:bg-[#F8F9FC]'
                }`}
                title={o.stages[0] ?? `Phase ${idx + 1}`}
              >
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#A59DFF] text-white text-[8px] font-bold flex items-center justify-center flex-shrink-0">
                  {idx + 1}
                </span>
                <span className="truncate">{o.stages[0] ?? `Phase ${idx + 1}`}</span>
              </button>
            ))}
            <button
              onClick={() => setStagePickerOpen(true)}
              disabled={!canAddOrder}
              title="Add the next phase"
              className="ml-auto mr-1 mb-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#A59DFF] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity flex-shrink-0 self-center"
            >
              <Plus className="w-3.5 h-3.5" />
              New Phase Order
            </button>
          </div>
          {/* Active phase */}
          <div className="px-4 py-2.5 border-t border-[#F0EFF6] bg-[#FAFBFF] flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold text-[#A0A0B0] uppercase tracking-wider">Phase:</span>
            {(activeStageOrder?.stages ?? []).map(stage => (
              <span key={stage} className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                {stage}
              </span>
            ))}
            <span className="ml-auto text-[10px] text-[#A0A0B0]">
              {stageOrders.length} phase{stageOrders.length === 1 ? '' : 's'} ordered
            </span>
          </div>
        </div>
      )}

      <div className={uat ? 'flex flex-col md:flex-row flex-1 gap-4' : 'flex flex-1 overflow-hidden gap-4 min-h-0'}>
      {/* Sidebar */}
      <div className={uat ? 'flex gap-1 overflow-x-auto md:block md:w-[232px] flex-shrink-0 bg-white border border-[#E6EAF2] rounded-xl p-2 md:p-3 md:self-start md:sticky md:top-3 md:space-y-1' : 'w-56 flex-shrink-0 bg-white border border-[#E0E0E6] rounded-xl py-3 px-2.5 self-start space-y-1'}>
        {SERVICE_SUB_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={uat ? `md:w-full flex-shrink-0 whitespace-nowrap flex items-center gap-2 px-3 h-11 md:h-[50px] rounded-lg text-[13px] transition-colors ${subTab === tab.id ? 'bg-[#F0F4FE] text-[#3B82F6]' : 'text-[#3A3F4D] hover:bg-[#F8F9FC]'}` : `w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
              subTab === tab.id
                ? 'bg-gradient-to-r from-[#EEF4FF] to-[#F5F3FF] text-[#4D8EF7] font-semibold border border-[#DBEAFE]'
                : 'text-[#5A5568] hover:bg-[#F8F9FC] hover:text-[#030213] border border-transparent'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className={uat ? 'flex-1 min-w-0 space-y-4' : 'flex-1 overflow-y-auto space-y-4'}>
        {uat && subTab === 'timeline' && <div className="bg-white border border-[#E6EAF2] rounded-xl p-4"><TimelineTab caseData={caseData} uat /></div>}
        {subTab === 'details' && (
          <>
            {/* ── Action bar — Notes / Download / Full view (per-service scope) ── */}
            {uat && (
              <div className="bg-white border border-[#B9B2F5] rounded-lg px-2.5 py-2 flex flex-wrap items-center gap-2">
                {!isMultiUat && <span className="inline-flex items-center h-9 px-4 rounded-full text-[13px] font-semibold" style={{ background: s.bg, color: s.color }}>{s.label}</span>}
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  {!canEditDispatch && (
                    <button onClick={onOpenNotes} className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#000] text-white text-sm font-semibold hover:bg-[#1B1B2D] transition-colors">
                      Notes<StickyNote className="w-4 h-4" />
                    </button>
                  )}
                  <button onClick={() => stageToast.success(`Downloading every file for ${service.name}`)} className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#E0E0E2] text-sm font-medium text-[#1F1F2E] hover:bg-[#D4D4D8] transition-colors">
                    Download all files<Download className="w-4 h-4" />
                  </button>
                  <button onClick={onOpenFullView} className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#E0E0E2] text-sm font-medium text-[#1F1F2E] hover:bg-[#D4D4D8] transition-colors">
                    Full View<Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
            {!v2 && !uat && <div className="bg-white border border-[#E0E0E6] rounded-xl px-3 py-2 flex items-center justify-end gap-2">
              <button
                onClick={onOpenNotes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-semibold hover:bg-[#1B1B2D] transition-colors"
              >
                Notes
                <StickyNote className="w-3.5 h-3.5" />
              </button>
              <button
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-[#F8F9FC] transition-colors"
              >
                Download all files
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onOpenFullView}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-[#F8F9FC] transition-colors"
              >
                Full View
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>}

            {/* ── Service identity card ── */}
            {/* UAT has no such card: one service's dates are in the case card. Several services keep it, each has its own. */}
            <div className={uat && !isMultiUat ? 'hidden' : 'bg-white border border-[#E0E0E6] rounded-xl p-5'}>
              <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: iStyle.bg }}>
                    <span className="text-base font-bold" style={{ color: iStyle.color }}>{service.name.charAt(0)}</span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#030213]">{service.name}{activeOrderLabel && <span className="font-normal text-[#717182]"> · {activeOrderLabel}</span>}</p>
                    <p className="text-[11px] text-[#717182]">{caseData.id} · {caseData.patientName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                {!live && svcScore?.configured && <ScoreBadge score={partScore(service.name, svcScore)} size="xs" withDetails compact />}
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border"
                  style={{ background: s.bg, color: s.color, borderColor: s.border }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.dot }} />
                  {s.label}
                </span>
                {v2 && (
                  <>
                    <span className="w-px h-5 bg-[#E9E8F0]" aria-hidden />
                    {([
                      ['Notes', <StickyNote key="n" />, onOpenNotes],
                      ['Download all files', <Download key="d" />, () => stageToast.success(`Downloading every file for ${service.name}`)],
                      ['Full View', <Maximize2 key="f" />, onOpenFullView],
                    ] as const).map(([label, icon, fn]) => (
                      <button key={label} type="button" onClick={fn}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#E0E0E6] bg-white text-xs font-medium text-[#3A3A4A] hover:bg-[#F6F7FA] hover:border-[#D0D0DA] transition-colors [&>svg]:w-3.5 [&>svg]:h-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8]">
                        {icon}{label}
                      </button>
                    ))}
                  </>
                )}
                </div>
              </div>
              <div className={`grid ${showCreatedOn ? 'grid-cols-3' : 'grid-cols-2'} gap-4 text-xs`}>
                {showCreatedOn && (
                  <div>
                    <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider mb-1">Created on</p>
                    <p className="font-medium text-[#030213]">{caseData.createdAt}</p>
                  </div>
                )}
                <div className={stageCatalog ? 'hidden' : ''}>
                  <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider mb-1">{stageCatalog ? 'Next stage' : 'Delivery Date'}</p>
                  <p className="font-medium text-[#030213]">
                    {stageCatalog
                      ? (dentureNextStage ? `${dentureNextStage.stage} · ${dentureNextStage.date ?? 'no date'}` : '—')
                      : (effectiveDelivery ?? '—')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider mb-1">{isPhased ? 'Phase' : stageCatalog ? 'Stages' : 'Phases'}</p>
                  <p className="font-medium text-[#030213]">
                    {isPhased
                      ? (activeStageOrder?.stages[0] ?? '—')
                      : stageCatalog
                        ? (v2
                          ? <button type="button" onClick={showStages} title="Show the stage orders" className="inline-flex items-center gap-1 text-[#2F62D6] hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8]">{activeDentureTab?.rows.length ?? 0} stages<ArrowUp className="w-3.5 h-3.5" /></button>
                          : (activeDentureTab?.rows.length ?? 0))
                        : (service.phases ? service.phases.length : 1)}
                  </p>
                </div>
              </div>
            </div>

            {/* ── Case instructions (service-scoped) ── */}
            <div className="bg-white border border-[#E0E0E6] rounded-xl px-5 py-4">
              <div className="flex items-center justify-between mb-1.5">
                <p className={uat ? 'text-[13px] text-[#5A5568]' : 'text-xs font-semibold text-[#717182]'}>{uat && canEditDispatch ? 'Lab Work Instructions' : 'Case Instructions'}</p>
                <span className={uat ? 'text-xs text-[#6A6A7A]' : 'text-[10px] text-[#A0A0B0]'}>Updated: {caseData.updatedAt}</span>
              </div>
              {service.instructions ? (
                <p className="text-xs text-[#030213] leading-relaxed">{service.instructions}</p>
              ) : (
                <p className="text-xs text-[#A0A0B0]">No additional instructions provided.</p>
              )}
            </div>

            {/* ── 3D viewer + Order form (per-service) ── */}
            <div className={`grid gap-4 grid-cols-1 ${live && caseData.source === 'post' ? '' : 'lg:grid-cols-2'}`}>
              {/* Left: scan viewer (UAT has none when impressions are posted: there is no scan) */}
              {!(live && caseData.source === 'post') && <ScanViewer format={viewerFormat} onFormatChange={setViewerFormat} />}

              {/* Right: Order form / (Label) / Lab Documents tabs */}
              <OrderFormPanel caseData={caseData} service={service} clinic={!!canEditDispatch} />
            </div>

            {/* ── Order details accordion (per-service) ── */}
            <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
              <button
                onClick={() => setOrderOpen((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: iStyle.bg }}>
                    <FileText className="w-4 h-4" style={{ color: iStyle.color }} />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-semibold text-[#030213]">Order details</p>
                    <p className="text-[10px] text-[#A0A0B0]">{service.name} · #{caseData.id}</p>
                  </div>
                </div>
                {orderOpen ? <ChevronUp className="w-4 h-4 text-[#A0A0B0]" /> : <ChevronDown className="w-4 h-4 text-[#A0A0B0]" />}
              </button>

              {orderOpen && (
                <div className="border-t border-[#F0EFF6] px-5 py-5">
                  <div className="flex flex-col lg:flex-row gap-6">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: iStyle.bg }}>
                          <span className="text-sm font-bold" style={{ color: iStyle.color }}>{service.name.slice(0, 1)}</span>
                        </div>
                        <span className="text-sm font-semibold text-[#030213]">{service.name}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-8 gap-y-4 max-w-md">
                        <KV label="Tooth/Arch"   value={fdiLabel} muted={fdiList.length === 0} />
                        <KV label="Material"     value={service.material  ?? '—'} muted={!service.material} />
                        <KV label="Tooth Shade"  value={service.shade     ?? '—'} muted={!service.shade} />
                        <KV label="Order Type"   value={service.orderType ?? '—'} muted={!service.orderType} />
                        {stageCatalog
                          ? <KV label="Delivery Date" value="Per stage" muted />
                          : <KV label="Delivery Date" value={service.deliveryDate ?? '—'} muted={!service.deliveryDate} />}
                      </div>
                    </div>
                    <div className="flex flex-col gap-4 items-center">
                      <ToothChart selectedUpper={upperTeeth} selectedLower={lowerTeeth} compact />
                    </div>
                  </div>

                  {/* Phase cards — kept inline within the accordion for multi-phase services. */}
                  {service.phases && service.phases.length > 0 && !staging && (
                    <div className="mt-6 pt-5 border-t border-[#F0EFF6] space-y-3">
                      <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider font-semibold">Phases</p>
                      {service.phases.map((phase, idx) => {
                        const ps = PHASE_STATUS_MAP[phase.status] ?? PHASE_STATUS_MAP.pending;
                        const isReceived = phase.status === 'received';
                        return (
                          <div key={idx} className="border border-[#E0E0E6] rounded-xl p-4">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] flex items-center justify-center flex-shrink-0">
                                  <span className="text-[10px] font-bold text-white">{idx + 1}</span>
                                </div>
                                <p className="text-sm font-semibold text-[#030213]">{phase.label}</p>
                                <span
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                                  style={{ background: ps.bg, color: ps.color, borderColor: ps.border }}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: ps.dot }} />
                                  {ps.label}
                                </span>
                                <span className="text-[11px] text-[#717182]">· {phase.deliveryDate ?? '—'}</span>
                              </div>
                              {isReceived ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Received
                                </span>
                              ) : canReceive ? (
                                <button
                                  onClick={() => onMarkReceived?.(`${service.name} · ${phase.label}`)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white hover:opacity-90 transition-opacity shadow-sm"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Mark as Received
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── Attachment files / Scans (per-service counts) ── */}
            <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
              <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-[#F0EFF6]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#F0EFF6] flex items-center justify-center">
                    <Download className="w-4 h-4 text-[#717182]" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#030213]">Attachment files / Scans</p>
                    <p className="text-[10px] text-[#A0A0B0]">
                      {scanCount + attachCount === 0
                        ? 'No attached files'
                        : `${scanCount} scan ${scanCount === 1 ? 'file' : 'files'} · ${attachCount} ${attachCount === 1 ? 'attachment' : 'attachments'}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#5A5568] hover:bg-[#F8F9FC] transition-colors">
                    <Download className="w-3.5 h-3.5" />
                    Download all
                  </button>
                  <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF4FF] border border-[#C8D8FC] text-xs font-medium text-[#1565C0] hover:bg-[#DBEAFE] transition-colors">
                    <FileText className="w-3.5 h-3.5" />
                    All
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
              {scanCount + attachCount === 0 ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-xs text-[#A0A0B0]">No files attached</p>
                </div>
              ) : (
                <div className="px-5 py-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {Array.from({ length: scanCount }, (_, idx) => (
                    <div key={`scan-${idx}`} className="border border-[#E0E0E6] rounded-lg p-3 flex items-center gap-2 hover:border-[#C8D8FC] hover:bg-[#F8FAFF] transition-colors cursor-pointer">
                      <div className="w-8 h-8 rounded-md bg-[#EEF4FF] flex items-center justify-center flex-shrink-0">
                        <Eye className="w-4 h-4 text-[#1565C0]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#030213] truncate">scan-{idx + 1}.stl</p>
                        <p className="text-[10px] text-[#A0A0B0]">{(2.3 + idx * 0.6).toFixed(1)} MB</p>
                      </div>
                    </div>
                  ))}
                  {Array.from({ length: attachCount }, (_, idx) => (
                    <div key={`att-${idx}`} className="border border-[#E0E0E6] rounded-lg p-3 flex items-center gap-2 hover:border-[#C8D8FC] hover:bg-[#F8FAFF] transition-colors cursor-pointer">
                      <div className="w-8 h-8 rounded-md bg-[#F5F3FF] flex items-center justify-center flex-shrink-0">
                        <Paperclip className="w-4 h-4 text-[#7C3AED]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#030213] truncate">attachment-{idx + 1}.pdf</p>
                        <p className="text-[10px] text-[#A0A0B0]">{(0.4 + idx * 0.3).toFixed(1)} MB</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
        {/* Denture: invoice + shipping belong to the open stage order. */}
        {activeOrderLabel && subTab !== 'details' && (
          <div className="bg-[#F5F3FF] border border-[#DDD6FE] rounded-xl px-4 py-2.5 text-xs text-[#5B21B6]">
            {subTab === 'invoice' ? 'Invoice' : 'Shipping'} for <span className="font-semibold">{activeOrderLabel}</span>
            {(activeDentureTab?.rows.length ?? 0) > 1 && <span className="text-[#7C3AED]"> — ordered together, so they share one {subTab === 'invoice' ? 'invoice' : 'shipment'}</span>}
          </div>
        )}
        {subTab === 'invoice'  && <InvoiceTab  caseId={caseData.id} />}
        {subTab === 'shipping' && <ShippingTab caseId={caseData.id} currentUser={currentUser} canEdit={canEditDispatch} canEditShipment={canEditShipment} shipment={shipment} dispatch={dispatch} dispatchServices={(caseData.serviceItems?.length ?? 0) > 1 ? caseData.serviceItems?.map(si => si.name).join(', ') : undefined} serviceName={activeOrderLabel ? `${service.name} · ${activeOrderLabel}` : service.name} />}
      </div>
      </div>

      {/* New Stage / Phase Order modal */}
      {stagePickerOpen && staging && (
        <StageOrderPickerModal
          service={service}
          mode={staging.mode}
          remaining={remainingStages}
          existing={stageRows}
          nextPhaseName={nextPhaseName}
          onCancel={() => setStagePickerOpen(false)}
          onConfirm={(stages, dates, instructions) => {
            // Denture: each stage keeps its own date; the order's headline
            // date is the earliest of them.
            const stageDates = Object.fromEntries(stages.map(st => [st, dates[st] ? isoToStageDate(dates[st]) : null]));
            const earliest = stages.map(st => dates[st]).filter(Boolean).sort()[0];
            const newOrder: StageOrder = {
              id: `so-${stageOrders.length + 1}`,
              stages,
              status: 'submitted',
              deliveryDate: earliest ? isoToStageDate(earliest) : null,
              createdAt: caseData.updatedAt,
              ...(instructions ? { instructions } : {}),
              ...(stageCatalog ? { stageDates } : {}),
            };
            setStageOrders(prev => [...prev, newOrder]);
            setActiveStageId(newOrder.id);
            setStagePickerOpen(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * A host's own order form, drawn wherever this page shows one (the service panel, Full View, the Order
 * Form modal). With onFullView / onPrint, the Order form tab bar gets a full-screen button and a working
 * Print. Nothing sets it in the portal, so the form and tab bar below show as they are; the New Case Flow sets it.
 * A host with no render keeps the portal's form and only takes the Print (the Accept-on-print flow).
 */
export type OrderFormRender = (o: { caseData: CaseForDetail; service: ServiceItem | null; wide: boolean }) => React.ReactNode;
/**
 * 12-Nov: renderLabel / onLabelView / onPrintLabel — the lab's optional case label; 13-Nov it sits under the form (and
 * page 2) in the one Order form tab. With a host's own form, Full view, Print label and Print float over the form, as
 * the 3D viewer's controls do.
 */
export interface OrderFormHost {
  render?: OrderFormRender; onFullView?: () => void; onPrint?: () => void;
  renderLabel?: (caseData: CaseForDetail) => React.ReactNode; onLabelView?: () => void; onPrintLabel?: () => void;
  /** 13-Nov: page 2 of the form (the full statement), drawn under the form in the same tab. */
  renderFullStatement?: (caseData: CaseForDetail) => React.ReactNode;
  /** 13-Nov: the parts that can print alone, under the Print button's arrow (Print itself prints everything). */
  printOptions?: PrintOption[];
}

/** The viewer-style floating control pill, over the bottom of a panel. */
function FloatingTools({ items, inline, trailing }: { items: { icon: typeof Printer; label: string; onClick?: () => void; primary?: boolean }[]; inline?: boolean; trailing?: React.ReactNode }) {
  return (
    <div className={`${inline ? 'flex-shrink-0' : 'absolute bottom-3 left-1/2 -translate-x-1/2 z-10'} inline-flex items-center gap-1 bg-[#1B1B2D] rounded-full px-2 py-1.5 shadow-lg`}>
      {items.map(({ icon: Icon, label, onClick, primary }) => (
        <button
          key={label}
          onClick={onClick}
          title={label}
          aria-label={label}
          className={`h-7 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-white transition-colors ${
            primary ? 'px-3 bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF] hover:opacity-90' : 'w-7 hover:bg-white/10'
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
          {primary && label}
        </button>
      ))}
      {trailing}
    </div>
  );
}

/**
 * The Order form / (Label) / Lab Documents panel beside the 3D viewer. In the portal (no host form) it is as before,
 * with Print in the tab bar; a host's own form gets the floating Full view + Print and, when it has one, the Label tab.
 */
function OrderFormPanel({ caseData, service, clinic }: { caseData: CaseForDetail; service?: ServiceItem | null; clinic?: boolean }) {
  const { on: uat, live } = useUatLook();
  const host = useContext(OrderFormSlot);
  const floating = !!host?.onFullView;
  // 13-Nov: no Label tab. A host's Order form tab scrolls through everything that prints: the form, page 2 (the
  // full statement) and the case label, each under a small page heading.
  const fullStatement = floating ? host?.renderFullStatement?.(caseData) : null;
  const label = floating ? host?.renderLabel?.(caseData) : null;
  const pages = !!(fullStatement || label);
  const [tab, setTab] = useState<'order-form' | 'lab-documents'>('order-form');
  const tabs: { id: typeof tab; label: string; icon: typeof Eye }[] = [
    { id: 'order-form', label: uat ? 'SG Order Form' : 'Order form', icon: Eye },
    ...(live && clinic ? [] : [{ id: 'lab-documents' as const, label: 'Lab Documents', icon: FolderOpen }]),
  ];
  const pageHead = (text: string) => (
    <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#717182]">
      <span className="h-px flex-1 bg-[#E0E0E6]" />{text}<span className="h-px flex-1 bg-[#E0E0E6]" />
    </p>
  );
  return (
    <div className="bg-white border border-[#E0E0E6] rounded-xl flex flex-col overflow-hidden">
      <div className="flex items-center border-b border-[#F0EFF6] px-4">
        {tabs.map(({ id, label: text, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={uat ? `inline-flex items-center gap-2 px-1 mr-5 py-3 text-[13px] whitespace-nowrap border-b-2 transition-colors ${tab === id ? 'border-[#1B225D] text-[#1B225D] font-medium' : 'border-transparent text-[#3A3F4D] hover:text-[#1B225D]'}` : `inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
              tab === id ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {text}
          </button>
        ))}
        {!floating && <OrderFormTools />}
      </div>

      {tab === 'order-form' ? (
        <div className="relative">
          <div className={`p-4 space-y-4 overflow-y-auto max-h-[420px] ${floating ? 'pb-14' : ''}`}>
            {caseData.source === 'post' && <PostPrintBanner />}
            {pages && pageHead('Page 1 · Order form')}
            <OrderFormBody caseData={caseData} service={service} />
            {fullStatement && <>{pageHead('Page 2 · Full statement')}{fullStatement}</>}
            {label && (
              <>
                {pageHead('Case label')}
                <div className="flex justify-center rounded-lg bg-[#F3F3F5] p-4">
                  <div className="shadow-[0_2px_12px_rgba(0,0,0,0.15)] h-fit">{label}</div>
                </div>
              </>
            )}
          </div>
          {floating && (
            // 13-Nov: Print prints everything; its arrow prints one part only (as in Full View).
            <FloatingTools
              items={[{ icon: Maximize2, label: 'Full view', onClick: host?.onFullView }]}
              trailing={<SplitPrintButton variant="pill" onPrint={() => host?.onPrint?.()} options={host?.printOptions ?? []} />}
            />
          )}
        </div>
      ) : (
        <div className="p-4 flex flex-col items-center justify-center text-center gap-3 min-h-[300px]">
          <div className="w-12 h-12 rounded-2xl bg-[#F0EFF6] flex items-center justify-center">
            <FolderOpen className="w-6 h-6 text-[#C8C0F0]" />
          </div>
          <p className="text-xs text-[#A0A0B0]">No lab documents uploaded for {service ? 'this service' : 'this case'} yet.</p>
        </div>
      )}
    </div>
  );
}
export const OrderFormSlot = createContext<OrderFormHost | null>(null);

/** The Order form tab bar's right-hand tools: the portal's Print link, or a host's full screen + Print. */
function OrderFormTools() {
  const host = useContext(OrderFormSlot);
  if (!host?.onFullView) {
    return (
      <button onClick={host?.onPrint} className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#4D8EF7] hover:underline">
        <Printer className="w-3 h-3" />
        Print
      </button>
    );
  }
  return (
    <div className="ml-auto flex items-center gap-1">
      <button
        onClick={host.onFullView}
        title="Full view"
        aria-label="Order form full view"
        className="w-7 h-7 rounded-md flex items-center justify-center text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>
      <button onClick={host.onPrint} className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-medium text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors">
        <Printer className="w-3 h-3" />
        Print
      </button>
    </div>
  );
}

// ─── Order form body — shared, matches the production printable form ─────────
// One Details block with hairline group dividers (lab/practice/dentist ·
// patient · shipping/IDs), the creation/meta block (Created On, Created by,
// Submitted by, Received Via), per-service prescription, Scan Files,
// Attachment and the Teeth Chart. Used by the compact Order form panels, the
// Order Form modal and the Full View overlay (`wide` = two-column layout).
function OrderFormBody({ caseData, service, wide = false }: {
  caseData: CaseForDetail;
  service?: ServiceItem | null;
  wide?: boolean;
}) {
  const custom = useContext(OrderFormSlot);
  const svc = service ?? caseData.serviceItems?.[0] ?? null;
  if (custom?.render) return <>{custom.render({ caseData, service: svc, wide })}</>;
  const svcName = svc?.name ?? caseData.services[0] ?? 'Service';
  const fdiList = svc?.fdi ?? [];
  // A denture covers a whole jaw — it reads as an arch, not tooth numbers.
  const fdiLabel = !fdiList.length ? '—' : svc && isDentureService(svc.name) ? archLabel(fdiList) : fdiList.join(', ');
  const scanCount = svc?.scanFileCount ?? 0;
  const attachCount = svc?.attachmentCount ?? 0;
  const instructions = svc?.instructions?.trim() ?? '';
  const url = caseUrl(caseData);

  const formSections = (
    <>
      <Section title="Details">
        <KV label="Lab Name" value={caseData.lab ?? 'Smile Genius Lab'} />
        <KV
          label="Lab Postal Address"
          value={LAB_POSTAL_ADDRESSES[caseData.lab ?? 'Smile Genius Lab'] ?? '—'}
          muted={!LAB_POSTAL_ADDRESSES[caseData.lab ?? 'Smile Genius Lab']}
        />
        <KV label="Practice Name" value={caseData.practice} />
        <KV label="Dentist Name" value={caseData.dentist} />
        {/* The number the lab can actually reach this dentist on — the private
            one it saved, else whatever the clinic shared. */}
        {(() => {
          const phone = dentistPhoneFor(caseData.dentist);
          return <KV label="Dentist Contact Number" value={phone ?? '—'} muted={!phone} />;
        })()}
        <GroupDivider />
        <KV label="Patient Name" value={caseData.patientName} />
        <KV label="DOB / Gender" value="— / —" muted />
        <GroupDivider />
        <KV label="Ship to Address" value="—" muted />
        <KV label="SG Case ID" value={caseData.id} />
        <div className="text-xs flex items-baseline gap-2 min-w-0">
          <span className="text-[#A0A0B0] flex-shrink-0">Case URL:</span>
          <a href={url} target="_blank" rel="noreferrer" className="truncate text-[#4D8EF7] font-medium hover:underline">
            {url}
          </a>
        </div>
      </Section>
      <Section title="Case Instructions">
        {instructions
          ? <p className="text-xs text-[#030213] leading-relaxed">{instructions}</p>
          : <p className="text-xs text-[#A0A0B0]">—</p>}
      </Section>
      <Section title={svcName}>
        <KV label="FDI" value={fdiLabel} muted={fdiList.length === 0} />
        <KV label="Order Type" value={svc?.orderType ?? '—'} muted={!svc?.orderType} />
        {svc?.material && <KV label="Material" value={svc.material} />}
        {svc?.shade && <KV label="Tooth Shade" value={svc.shade} />}
      </Section>
      {svc?.stages && svc.stages.length > 0 && (
        <Section title="Stages">
          {svc.stages.map(st => {
            const elsewhere = svc.doneElsewhere?.includes(st);
            const date = svc.stageDates?.[st];
            return (
              <KV
                key={st}
                label={st}
                value={elsewhere ? `Done elsewhere${date ? ` · ${date}` : ''}` : date ?? '—'}
                muted={!elsewhere && !date}
              />
            );
          })}
        </Section>
      )}
      <Section title="Scan Files">
        {scanCount > 0
          ? <p className="text-xs text-[#030213]">{scanCount} scan file{scanCount === 1 ? '' : 's'} included in this order.</p>
          : <p className="text-xs text-[#A0A0B0]">No scan files included in this order.</p>}
      </Section>
      <Section title="Attachment">
        {attachCount > 0
          ? <p className="text-xs text-[#030213]">{attachCount} additional attachment{attachCount === 1 ? '' : 's'}.</p>
          : <p className="text-xs text-[#A0A0B0]">No additional attachments.</p>}
      </Section>
    </>
  );

  const metaSections = (
    <>
      <Section title="Creation">
        <KV label="Created On" value={caseData.createdAt} />
        {/* No case-level date once dates live lower down: on each service of a
            multi-service case, on each stage of a denture. */}
        {(caseData.serviceItems?.length ?? 0) > 1
          ? <KV label="Requested Delivery Date" value="Per service" muted />
          : svc && isDentureService(svc.name)
            ? <KV label="Requested Delivery Date" value="Per stage" muted />
            : <KV label="Requested Delivery Date" value={caseData.requestedDelivery ?? '—'} muted={!caseData.requestedDelivery} />}
        <GroupDivider />
        <KV label="Created by" value={caseData.practice} />
        <KV label="Submitted by" value={submittedByLabel(caseData)} />
        <KV label="Received Via" value={receivedViaLabel(caseData)} />
      </Section>
      <Section title="Teeth Chart">
        <ToothChart compact={!wide} />
      </Section>
    </>
  );

  if (wide) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
        <div className="space-y-5">{formSections}</div>
        <div className="space-y-5">{metaSections}</div>
      </div>
    );
  }
  return <>{formSections}{metaSections}</>;
}

// Sticky instructional toast floating above the order form for post-received
// cases — the practice must print the form and ship it with the physical case.
// Not part of the order form itself, so it sits outside the form sections and
// stays pinned while the form scrolls beneath it.
function PostPrintBanner() {
  const { on: uat } = useUatLook();
  return (
    <div className="sticky top-0 z-10">
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FFF8E1] border border-[#FDE68A] shadow-sm">
        <span className="w-7 h-7 rounded-lg bg-[#FDE68A]/70 flex items-center justify-center flex-shrink-0">
          <Printer className="w-3.5 h-3.5 text-[#A16207]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold text-[#A16207] uppercase tracking-wider">{uat ? 'Case sent to lab' : 'Case sent via post'}</p>
          <p className="text-[11px] text-[#7A5C0E] leading-snug">
            Please print this order form and include it when sending the case to the lab.
          </p>
        </div>
        <button className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A16207] text-white text-[11px] font-semibold hover:bg-[#8A5306] transition-colors">
          <Printer className="w-3 h-3" />
          Print
        </button>
      </div>
    </div>
  );
}

// Hairline divider between the grouped rows inside an order-form Section.
function GroupDivider() {
  return <div className="border-t border-[#F0EFF6]" />;
}

// Small layout helpers used in the order form panel
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="w-0.5 h-3 bg-[#4D8EF7] rounded-full" />
        <p className="text-[11px] font-bold text-[#4D8EF7] uppercase tracking-wide">{title}</p>
      </div>
      <div className="space-y-1.5 pl-3">{children}</div>
    </div>
  );
}
function KV({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="text-xs flex items-baseline gap-2 min-w-0">
      <span className="text-[#A0A0B0] flex-shrink-0">{label}:</span>
      <span className={`truncate ${muted ? 'text-[#A0A0B0]' : 'text-[#030213] font-medium'}`}>{value}</span>
    </div>
  );
}

// ─── Order Timeline Tab ───────────────────────────────────────────────────────

function TimelineTab({ caseData, uat }: { caseData: CaseForDetail; uat?: boolean }) {
  const { toast } = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [comments, setComments] = useState<string[]>([]);
  // Build the actual journey from the case status — only steps that have happened.
  const fullPipeline = buildCasePipeline(caseData);
  const currentIdx = (() => {
    const marked = fullPipeline.findIndex(s => s.state === 'current' || s.state === 'blocked');
    if (marked >= 0) return marked;
    for (let i = fullPipeline.length - 1; i >= 0; i--) if (fullPipeline[i].done) return i;
    return 0;
  })();
  const pipeline = fullPipeline.slice(0, currentIdx + 1);

  // Best-effort timestamps + actor labels per pipeline step.
  const eventMeta: { time: string; actor: string; detail: string }[] = [
    { time: '09:14', actor: `${caseData.dentist}`,           detail: caseData.practice },
    { time: '09:18', actor: `${caseData.dentist}`,           detail: 'Sent to lab partner' },
    { time: '10:42', actor: 'Lab Production team',           detail: 'Manufacturing started' },
    { time: '14:05', actor: 'Lab QC',                        detail: 'Quality check passed' },
    { time: '16:30', actor: 'Lab Dispatch',                  detail: 'Shipped via courier' },
    { time: '11:15', actor: caseData.practice,               detail: 'Delivered to clinic' },
  ];

  // UAT's Order Timeline: newest first, "date, time  <who>'s Response" over a card per event.
  if (uat) {
    const entries = [
      ...comments.map(text => ({ at: `${caseData.updatedAt}, now`, who: 'You', title: 'Comment added', lines: [text] })),
      ...pipeline.map((step, i) => {
        const lab = i > 1 && step.label !== 'Delivered';
        const who = lab ? (caseData.lab ?? 'Lab') : caseData.practice;
        const t = ['09:14 AM', '09:18 AM', '10:42 AM', '02:05 PM', '04:30 PM', '11:15 AM'][i] ?? '11:30 AM';
        return { at: `${step.timestamp ?? caseData.updatedAt}, ${t}`, who, title: i === 0 ? 'Case created' : `Case status updated to ${step.label}`, lines: [lab ? 'Lab team' : caseData.dentist, who] };
      }).reverse(),
    ];
    return (
      <div>
        <div className="flex justify-end mb-4">
          <button onClick={() => setDraft(d => d === null ? '' : null)} className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] text-sm font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] hover:opacity-90 transition-opacity">
            Comment<MessageSquare className="w-4 h-4" />
          </button>
        </div>
        {draft !== null && (
          <form className="mb-5" onSubmit={e => { e.preventDefault(); if (!draft.trim()) return; setComments(c => [draft.trim(), ...c]); setDraft(null); toast.success('Comment added to the timeline'); }}>
            <textarea autoFocus value={draft} onChange={e => setDraft(e.target.value)} rows={3} aria-label="Comment" placeholder="Write a comment for this case"
              className="w-full rounded-lg border border-[#D6DEEC] px-3 py-2 text-[13px] outline-none focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20" />
            <div className="mt-2 flex justify-end"><button type="submit" disabled={!draft.trim()} className="h-9 px-4 rounded-lg text-[13px] font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] disabled:opacity-50">Post comment</button></div>
          </form>
        )}
        <ol className="space-y-4">
          {entries.map((e, i) => (
            <li key={i} className="relative pl-5">
              <span aria-hidden className="absolute left-0 top-1.5 w-1.5 h-1.5 rounded-full bg-[#6C6CF0]" />
              {i < entries.length - 1 && <span aria-hidden className="absolute left-[2.5px] top-4 -bottom-4 w-px bg-[#DDE3EE]" />}
              <p className="text-xs text-[#6A6A7A]">{e.at}<span className="ml-3 text-[#1B225D] font-medium">{e.who === 'You' ? 'Your Response' : `${e.who}'s Response`}</span></p>
              <div className="mt-2 rounded-xl border border-[#E6EAF2] shadow-sm bg-white p-4 flex gap-3">
                <span className="w-9 h-9 rounded-full bg-[#FFE9CF] flex items-center justify-center flex-shrink-0"><CheckCircle2 className="w-4 h-4 text-[#C2610C]" /></span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#030213]">{e.title}</p>
                  {e.lines.map(l => <p key={l} className="text-xs text-[#5A5568] mt-1">{l}</p>)}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white hover:opacity-90 transition-opacity">
          <MessageSquare className="w-3.5 h-3.5" />
          Comment
        </button>
      </div>
      <div className="space-y-4">
        {pipeline.map((step, i) => {
          const meta = eventMeta[i] ?? { time: '—', actor: '—', detail: '—' };
          const isBlockedStep = step.state === 'blocked';
          const isCurrentStep = step.state === 'current';
          return (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div
                  className={`w-3 h-3 rounded-full mt-1 flex-shrink-0 ${
                    isBlockedStep
                      ? 'bg-[#C62828] ring-2 ring-[#C62828]/20'
                      : isCurrentStep
                        ? 'bg-[#4D8EF7] ring-2 ring-[#4D8EF7]/20'
                        : 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]'
                  }`}
                />
                {i < pipeline.length - 1 && <div className="w-px flex-1 bg-[#E0E0E6] mt-1 min-h-[24px]" />}
              </div>
              <div className="flex-1 pb-4">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <span className="text-[10px] text-[#A0A0B0]">{step.timestamp ?? caseData.updatedAt}, {meta.time}</span>
                  <span className={`text-[10px] font-medium ${isBlockedStep ? 'text-[#C62828]' : 'text-[#4D8EF7]'}`}>{meta.actor}</span>
                  {(isBlockedStep || isCurrentStep) && (
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                      isBlockedStep
                        ? 'bg-[#FFEBEE] text-[#C62828] border border-[#F9DCDC]'
                        : 'bg-[#EEF4FF] text-[#1565C0] border border-[#C8D8FC]'
                    }`}>
                      <span className={`w-1 h-1 rounded-full animate-pulse ${isBlockedStep ? 'bg-[#C62828]' : 'bg-[#1565C0]'}`} />
                      You are here
                    </span>
                  )}
                </div>
                <div className="border border-[#E0E0E6] rounded-xl p-4 bg-white">
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      isBlockedStep
                        ? 'bg-[#FFEBEE]'
                        : isCurrentStep
                          ? 'bg-[#EEF4FF]'
                          : 'bg-[#F0FDF4]'
                    }`}>
                      {isBlockedStep
                        ? <AlertTriangle className="w-4 h-4 text-[#C62828]" />
                        : isCurrentStep
                          ? <Clock className="w-4 h-4 text-[#1565C0]" />
                          : <Check className="w-4 h-4 text-[#2E7D32]" strokeWidth={3} />}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#030213]">{step.label}</p>
                      {step.sub && <p className="text-[10px] text-[#A0A0B0] mt-0.5">{step.sub}</p>}
                    </div>
                  </div>
                  <p className="text-xs text-[#717182] ml-11">{meta.detail}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Invoice Tab (unchanged behaviour, same data) ─────────────────────────────

const MATCHED_INVOICE_ITEMS: Record<string, { invoiceNumber: string; supplier: string; description: string; qty: number; unitPrice: number; total: number; date: string; status: string }[]> = {
  'CASE-001': [
    { invoiceNumber: 'LAB-2024-4821', supplier: 'Kingsbridge Dental Lab', description: 'Full Ceramic Crown – Upper Right 6', qty: 1, unitPrice: 98.50, total: 98.50, date: '12 May 2025', status: 'Payment Processed' },
  ],
  'CASE-002': [
    { invoiceNumber: 'LAB-2024-4821', supplier: 'Kingsbridge Dental Lab', description: 'Zirconia Bridge 3 Unit', qty: 1, unitPrice: 150.00, total: 150.00, date: '12 May 2025', status: 'Payment Processed' },
  ],
  'CASE-003': [
    { invoiceNumber: 'INV-55902', supplier: 'Patterson Dental UK', description: 'Composite Restorative Kit', qty: 2, unitPrice: 340.00, total: 680.00, date: '13 May 2025', status: 'Awaiting Approval' },
  ],
  'CASE-008': [
    { invoiceNumber: 'DL-9003-B', supplier: 'Eurodontic Ltd', description: 'Impression Trays Custom x5', qty: 5, unitPrice: 120.00, total: 600.00, date: '11 May 2025', status: 'Awaiting Approval' },
  ],
  'CASE-009': [
    { invoiceNumber: 'INV-20250509-001', supplier: 'FreshSmile Supplies', description: 'Composite Resin A2', qty: 5, unitPrice: 98.00, total: 490.00, date: '09 May 2025', status: 'Disputed' },
  ],
};

const STATUS_CHIP: Record<string, string> = {
  'Payment Processed':    'bg-[#E0F7FA] text-[#00838F]',
  'Awaiting Approval':    'bg-[#FFF8E1] text-[#E65100]',
  'Approved':             'bg-[#E8F5E9] text-[#2E7D32]',
  'Exported for Payment': 'bg-[#E3F2FD] text-[#1565C0]',
  'Disputed':             'bg-[#FFEBEE] text-[#C62828]',
};

function fmtMoney(n: number) { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n); }

function InvoiceTab({ caseId }: { caseId: string }) {
  const items = MATCHED_INVOICE_ITEMS[caseId] ?? [];
  if (items.length === 0) {
    return (
      <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
        <div className="grid grid-cols-4 px-5 py-3 border-b border-[#F0EFF6] bg-[#F8F9FC]">
          {['Invoice', 'Supplier', 'Description', 'Total'].map(h => (
            <p key={h} className="text-[10px] font-semibold text-[#A0A0B0] uppercase tracking-wider">{h}</p>
          ))}
        </div>
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-16 h-16 rounded-2xl bg-[#F0EFF6] flex items-center justify-center">
            <FileText className="w-8 h-8 text-[#C8C0F0]" />
          </div>
          <p className="text-xs text-[#A0A0B0]">Matched and processed invoices will show up here automatically</p>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-[#717182]">{items.length} matched invoice {items.length === 1 ? 'line item' : 'line items'} from supplier invoices linked to this case.</p>
      <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
        <div className="grid px-5 py-3 border-b border-[#F0EFF6] bg-[#F8F9FC] gap-3" style={{ gridTemplateColumns: '1.4fr 1.6fr 2fr 0.6fr 1fr 1.2fr' }}>
          {['Invoice', 'Supplier', 'Description', 'Qty', 'Total', 'Status'].map(h => (
            <p key={h} className="text-[10px] font-semibold text-[#A0A0B0] uppercase tracking-wider">{h}</p>
          ))}
        </div>
        {items.map((it, i) => (
          <div key={i} className="grid px-5 py-3 border-b border-[#F0EFF6] last:border-b-0 items-center gap-3" style={{ gridTemplateColumns: '1.4fr 1.6fr 2fr 0.6fr 1fr 1.2fr' }}>
            <div>
              <p className="text-xs font-semibold text-[#030213]">{it.invoiceNumber}</p>
              <p className="text-[10px] text-[#A0A0B0]">{it.date}</p>
            </div>
            <p className="text-xs text-[#030213] truncate">{it.supplier}</p>
            <p className="text-xs text-[#5A5568] truncate">{it.description}</p>
            <p className="text-xs text-right text-[#717182]">{it.qty}</p>
            <p className="text-xs font-semibold text-[#030213]">{fmtMoney(it.total)}</p>
            <span className={`inline-flex items-center w-fit text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_CHIP[it.status] ?? 'bg-[#F3F3F5] text-[#717182]'}`}>{it.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Shipping Tab ─────────────────────────────────────────────────────────────

// Who sent the parcel, so clinic and lab can both tell which way it travelled.
function SentByPill({ from }: { from: 'clinic' | 'lab' }) {
  return from === 'clinic'
    ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EEF4FF] text-[#1565C0] border border-[#C8D8FC] whitespace-nowrap">Clinic <ArrowRight className="w-2.5 h-2.5" /> Lab</span>
    : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE] whitespace-nowrap">Lab <ArrowRight className="w-2.5 h-2.5" /> Clinic</span>;
}

// Exported for the New Case Flow demo's dispatched cases (src/app/newCase/dispatch.tsx).
export function ShippingTab({ shipment, dispatch, dispatchServices, serviceName, caseId, canEdit, canEditShipment, currentUser }: { shipment?: CaseCareStack['shipment']; dispatch?: DispatchRecord; /** Who a dispatch edit is recorded as (this portal's user by default). */ currentUser?: string; /** Every service in the parcel the clinic posted. */ dispatchServices?: string; serviceName?: string; caseId?: string; /** Only the clinic that dispatched the case can edit it. */ canEdit?: boolean; /** Only the lab that shipped the work can edit its shipment. */ canEditShipment?: boolean }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [shipmentOpen, setShipmentOpen] = useState(false);
  const fmtDay = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtAt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden">
      <div className="grid grid-cols-6 px-5 py-3 border-b border-[#F0EFF6] bg-[#F8F9FC]">
        {['Sent by', 'Tracking ID', 'Service(s)', 'Courier', 'Tracking Link', 'Shipment Date'].map(h => (
          <p key={h} className="text-[10px] font-semibold text-[#A0A0B0] uppercase tracking-wider">{h}</p>
        ))}
      </div>
      {dispatch && (
        <>
          <button onClick={() => setDetailsOpen(true)} title="Open dispatch details" className="grid grid-cols-6 w-full text-left px-5 py-3 items-center hover:bg-[#F8F9FC] transition-colors">
            <div><SentByPill from="clinic" /></div>
            <p className="text-xs font-semibold text-[#030213] font-mono">{dispatch.tracking || '—'}</p>
            <p className="text-xs text-[#5A5568]">{dispatchServices ?? serviceName ?? '—'}</p>
            <p className="text-xs text-[#5A5568]">{dispatch.courier}</p>
            <p className="text-xs"><span className="text-[#A0A0B0]">—</span></p>
            <p className="text-xs text-[#030213] tabular-nums">{fmtDay(dispatch.dispatchedOn)}</p>
          </button>
          <p className="px-5 py-2.5 border-t border-[#F0EFF6] text-[10px] text-[#A0A0B0]">
            Dispatched by the clinic · {dispatch.packaging.toLowerCase()} · recorded by {dispatch.by} · {fmtAt(dispatch.at)}{dispatch.editedAt && ` · edited by ${dispatch.editedBy} · ${fmtAt(dispatch.editedAt)}`}{dispatch.comment && <> · <span className="text-[#030213]"><span className="font-semibold">Comment:</span> {dispatch.comment}</span></>}
          </p>
          {detailsOpen && caseId && <DispatchDetailsModal caseId={caseId} record={dispatch} canEdit={!!canEdit} onClose={() => setDetailsOpen(false)} currentUser={currentUser} />}
        </>
      )}
      {shipment && (
        <>
          <button onClick={() => setShipmentOpen(true)} title="Open shipment details" className={`grid grid-cols-6 w-full text-left px-5 py-3 items-center hover:bg-[#F8F9FC] transition-colors ${dispatch ? 'border-t border-[#F0EFF6]' : ''}`}>
            <div><SentByPill from="lab" /></div>
            <p className="text-xs font-semibold text-[#030213] font-mono">{shipment.trackingNumber || '—'}</p>
            <p className="text-xs text-[#5A5568]">{serviceName ?? '—'}</p>
            <p className="text-xs text-[#5A5568]">{shipment.courier}</p>
            <p className="text-xs">
              {shipment.trackingUrl
                ? <a href={shipment.trackingUrl} target="_blank" rel="noreferrer" className="text-[#4D8EF7] font-semibold hover:underline">Track parcel</a>
                : <span className="text-[#A0A0B0]">—</span>}
            </p>
            <p className="text-xs text-[#030213] tabular-nums">{shipment.shipmentDate}</p>
          </button>
          <p className="px-5 py-2.5 border-t border-[#F0EFF6] text-[10px] text-[#A0A0B0]">
            Expected delivery {shipment.expectedDelivery || '—'} · recorded by {shipment.by} · {fmtAt(shipment.at)}{shipment.editedAt && ` · edited by ${shipment.editedBy} · ${fmtAt(shipment.editedAt)}`}{shipment.comment && <> · <span className="text-[#030213]"><span className="font-semibold">Comment:</span> {shipment.comment}</span></>}
          </p>
          {shipmentOpen && caseId && <ShipmentDetailsView caseId={caseId} shipment={shipment} canEdit={!!canEditShipment} onClose={() => setShipmentOpen(false)} />}
        </>
      )}
      {!shipment && !dispatch && (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-16 h-16 rounded-2xl bg-[#F0EFF6] flex items-center justify-center">
            <MapPin className="w-8 h-8 text-[#C8C0F0]" />
          </div>
          <p className="text-xs text-[#A0A0B0]">No shipping details attached</p>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const NAV_TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'prescription',  label: 'Prescription',   icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'timeline',      label: 'Order Timeline', icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: 'invoice',       label: 'Invoice',        icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'shipping',      label: 'Shipping',       icon: <MapPin   className="w-3.5 h-3.5" /> },
];

// ─── Ready for dispatch · print the order form + label and ship ───────────────
// A clinic's manual case (Impressions by post) is created as Ready for Dispatch:
// it is not with the lab yet. The receptionist prints the order form and label,
// picks a courier and packaging, optionally adds a tracking number, and sends
// it — which submits the case to the lab.
const DISPATCH_COURIERS = ['Lab Courier', 'Royal Mail', 'DPD', 'DHL'];
const OTHER_COURIER = 'Other';

// Dispatch details: opened from the Shipping tab. Everyone who can see the case can read
// them; only the clinic that dispatched it can edit.
function DispatchDetailsModal({ caseId, record, canEdit, onClose, currentUser = CURRENT_USER }: { caseId: string; record: DispatchRecord; canEdit: boolean; onClose: () => void; /** Who an edit is recorded as (this portal's user by default). */ currentUser?: string }) {
  const { toast } = useToast();
  const known = DISPATCH_COURIERS.includes(record.courier);
  const [courier, setCourier] = useState(known ? record.courier : OTHER_COURIER);
  const [otherCourier, setOtherCourier] = useState(known ? '' : record.courier);
  const [packaging, setPackaging] = useState(record.packaging);
  const [tracking, setTracking] = useState(record.tracking);
  const [dispatchedOn, setDispatchedOn] = useState(record.dispatchedOn);
  const [comment, setComment] = useState(record.comment ?? '');
  const courierName = courier === OTHER_COURIER ? otherCourier.trim() : courier;
  const pick = (active: boolean) =>
    `px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${active ? 'bg-[#EEF4FF] border-[#4D8EF7] text-[#1565C0]' : 'bg-white border-[#E0E0E6] text-[#5A5568] hover:bg-[#F8F9FC]'}`;
  const field = 'w-full px-3 py-2 text-xs bg-white border border-[#E0E0E6] rounded-lg';
  const save = () => {
    updateDispatch(caseId, { courier: courierName, packaging, tracking: tracking.trim(), comment: comment.trim() || undefined, dispatchedOn, editedBy: currentUser, editedAt: new Date().toISOString() });
    toast.success('Dispatch details updated');
    onClose();
  };
  const readOnly = (label: string, value: string) => (
    <div><p className="text-[11px] font-semibold text-[#5A5568] mb-1">{label}</p><p className="text-xs text-[#030213] font-medium">{value || '—'}</p></div>
  );
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
            <div>
              <p className="text-sm font-semibold text-[#030213]">Dispatch details · {caseId}</p>
              <p className="text-[11px] text-[#717182] mt-0.5">{canEdit ? 'Only you, as the clinic that sent it, can edit these.' : 'Only the clinic that sent this can edit it.'}</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-6 py-5 space-y-4">
            {canEdit ? (
              <>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Courier</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[...DISPATCH_COURIERS, OTHER_COURIER].map(c => <button key={c} onClick={() => setCourier(c)} className={pick(courier === c)}>{c}</button>)}
                  </div>
                  {courier === OTHER_COURIER && <input value={otherCourier} onChange={e => setOtherCourier(e.target.value)} placeholder="Enter courier name" className={`${field} mt-2`} />}
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Delivery method</p>
                  <div className="flex gap-1.5">{['Bag', 'Box'].map(p => <button key={p} onClick={() => setPackaging(p.toLowerCase())} className={pick(packaging.toLowerCase() === p.toLowerCase())}>{p}</button>)}</div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Tracking number <span className="font-normal text-[#8B8B9E]">(optional)</span></p>
                  <input value={tracking} onChange={e => setTracking(e.target.value)} placeholder="e.g. RM123456789GB" className={field} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Dispatched on</p>
                  <input type="date" value={dispatchedOn} onChange={e => setDispatchedOn(e.target.value)} className={field} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Comment <span className="font-normal text-[#8B8B9E]">(optional)</span></p>
                  <textarea rows={2} value={comment} onChange={e => setComment(e.target.value)} placeholder="e.g. impressions and bite registration" className={`${field} resize-none`} />
                </div>
              </>
            ) : (
              <>
                {readOnly('Courier', record.courier)}
                {readOnly('Delivery method', record.packaging.charAt(0).toUpperCase() + record.packaging.slice(1))}
                {readOnly('Tracking number', record.tracking)}
                {readOnly('Dispatched on', new Date(`${record.dispatchedOn}T12:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }))}
                {readOnly('Comment', record.comment ?? '')}
                {readOnly('Recorded by', record.by)}
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#F0EFF6]">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-[#5A5568] border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors">{canEdit ? 'Cancel' : 'Close'}</button>
            {canEdit && (
              <button
                onClick={save}
                disabled={!courierName || !dispatchedOn}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save changes
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// The lab's shipment details: open to everyone, editable only by the lab that recorded them.
function ShipmentDetailsView({ caseId, shipment, canEdit, onClose }: { caseId: string; shipment: NonNullable<CaseCareStack['shipment']>; canEdit: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const [courier, setCourier] = useState(shipment.courier);
  const [tracking, setTracking] = useState(shipment.trackingNumber);
  const [trackingUrl, setTrackingUrl] = useState(shipment.trackingUrl ?? '');
  const [comment, setComment] = useState(shipment.comment ?? '');
  const field = 'w-full px-3 py-2 text-xs bg-white border border-[#E0E0E6] rounded-lg';
  const row = (label: string, value?: string) => (
    <div><p className="text-[11px] font-semibold text-[#5A5568] mb-1">{label}</p><p className="text-xs text-[#030213] font-medium">{value || '—'}</p></div>
  );
  const save = () => {
    updateShipment(caseId, { courier, trackingNumber: tracking.trim(), trackingUrl: trackingUrl.trim() || undefined, comment: comment.trim() || undefined }, CURRENT_USER);
    toast.success('Shipment details updated');
    onClose();
  };
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
            <div>
              <p className="text-sm font-semibold text-[#030213]">Shipment details · {caseId}</p>
              <p className="text-[11px] text-[#717182] mt-0.5">{canEdit ? 'Only you, as the lab that shipped it, can edit these.' : 'Only the lab that shipped this can edit it.'}</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors"><X className="w-4 h-4" /></button>
          </div>
          <div className="px-6 py-5 space-y-4">
            {canEdit ? (
              <>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Courier</p>
                  <select value={courier} onChange={e => setCourier(e.target.value)} className={field}>
                    {(LAB_COURIERS.includes(courier) ? LAB_COURIERS : [courier, ...LAB_COURIERS]).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Tracking number</p>
                  <input value={tracking} onChange={e => setTracking(e.target.value)} className={field} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Tracking link <span className="font-normal text-[#8B8B9E]">(optional)</span></p>
                  <input value={trackingUrl} onChange={e => setTrackingUrl(e.target.value)} placeholder="https://" className={field} />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Comment <span className="font-normal text-[#8B8B9E]">(optional)</span></p>
                  <textarea rows={2} value={comment} onChange={e => setComment(e.target.value)} className={`${field} resize-none`} />
                </div>
              </>
            ) : (
              <>
                {row('Courier', shipment.courier)}
                {row('Tracking number', shipment.trackingNumber)}
                {row('Tracking link', shipment.trackingUrl)}
                {row('Shipment date', shipment.shipmentDate)}
                {row('Expected delivery', shipment.expectedDelivery)}
                {row('Comment', shipment.comment)}
                {row('Recorded by', shipment.by)}
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#F0EFF6]">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-[#5A5568] border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors">{canEdit ? 'Cancel' : 'Close'}</button>
            {canEdit && <button onClick={save} disabled={!courier} className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity disabled:opacity-50">Save changes</button>}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// Exported so the New Case Flow demo (src/app/newCase/dispatch.tsx) shows this same panel; the defaults keep this page unchanged.
export function ReadyForDispatchPanel({ lab, caseId, patient, dentist, clinic, offline, orderCase, onDispatch, className = 'mx-6 mt-1', today }: { lab: string; caseId: string; patient: string; dentist: string; clinic: string; offline?: boolean; orderCase?: CaseForDetail; onDispatch: (details: { courier: string; packaging: string; tracking: string; dispatchedOn: string; comment: string }) => void; /** Where the banner sits: this page's margins by default. */ className?: string; /** yyyy-mm-dd "Dispatched on" starts at (today by default). */ today?: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [courier, setCourier] = useState(DISPATCH_COURIERS[0]);
  const [packaging, setPackaging] = useState('Bag');
  const [otherCourier, setOtherCourier] = useState('');
  const [tracking, setTracking] = useState('');
  const [dispatchedOn, setDispatchedOn] = useState(() => today ?? new Date().toISOString().slice(0, 10));
  const [comment, setComment] = useState('');
  const courierName = courier === OTHER_COURIER ? otherCourier.trim() : courier;
  const pick = (active: boolean) =>
    `px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${active ? 'bg-[#EEF4FF] border-[#4D8EF7] text-[#1565C0]' : 'bg-white border-[#E0E0E6] text-[#5A5568] hover:bg-[#F8F9FC]'}`;
  return (
    <>
      <div className={`${className} flex items-center gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-5 py-3`}>
        <Package className="w-4 h-4 text-[#B45309] flex-shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#92400E]">Ready for dispatch</p>
          <p className="text-[11px] text-[#92400E]/80 leading-snug mt-0.5">
            {offline
              ? 'Print the order form and post it with the impressions. This lab doesn’t use Smile Genius, so contact them for progress.'
              : `This case is not with ${lab} yet. Print the label, post the impressions, then mark it as dispatched.`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setPrintOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#5A5568] bg-white border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            {offline ? 'Print Order Form' : 'Print label'}
          </button>
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Truck className="w-3.5 h-3.5" />
            Mark as dispatched
          </button>
        </div>
      </div>
      {open && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
                <div>
                  <p className="text-sm font-semibold text-[#030213]">Mark as dispatched · {lab}</p>
                  <p className="text-[11px] text-[#717182] mt-0.5">Add the shipping details. The case is submitted to the lab.</p>
                </div>
                <button onClick={() => setOpen(false)} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-6 py-5 space-y-4">
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Courier</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[...DISPATCH_COURIERS, OTHER_COURIER].map(c => <button key={c} onClick={() => setCourier(c)} className={pick(courier === c)}>{c}</button>)}
                  </div>
                  {courier === OTHER_COURIER && (
                    <input
                      autoFocus
                      value={otherCourier}
                      onChange={e => setOtherCourier(e.target.value)}
                      placeholder="Enter courier name"
                      className="w-full mt-2 px-3 py-2 text-xs bg-white border border-[#E0E0E6] rounded-lg"
                    />
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Delivery method</p>
                  <div className="flex gap-1.5">
                    {['Bag', 'Box'].map(p => <button key={p} onClick={() => setPackaging(p)} className={pick(packaging === p)}>{p}</button>)}
                  </div>
                  <p className="text-[10px] text-[#8B8B9E] mt-1">Collected from the clinic.</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Dispatched on</p>
                  <input
                    type="date"
                    value={dispatchedOn}
                    onChange={e => setDispatchedOn(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E0E0E6] rounded-lg"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Comment <span className="font-normal text-[#8B8B9E]">(optional)</span></p>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder="e.g. impressions and bite registration"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E0E0E6] rounded-lg resize-none"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A5568] mb-1.5">Tracking number <span className="font-normal text-[#8B8B9E]">(optional)</span></p>
                  <input
                    value={tracking}
                    onChange={e => setTracking(e.target.value)}
                    placeholder="e.g. RM123456789GB"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E0E0E6] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#F0EFF6]">
                <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-[#5A5568] border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors">
                  Cancel
                </button>
                <button
                  onClick={() => { setOpen(false); onDispatch({ courier: courierName, packaging, tracking, dispatchedOn, comment: comment.trim() }); }}
                  disabled={!courierName || !dispatchedOn}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Truck className="w-3.5 h-3.5" />
                  Mark as dispatched
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      {printOpen && offline && orderCase && <OrderFormModal caseData={orderCase} onClose={() => setPrintOpen(false)} onPrint={() => { toast.success('Printing order form…'); setPrintOpen(false); }} />}
      {printOpen && !offline && <PrintLabelsModal caseNumbers={[caseId]} labNames={[lab]} details={[{ patient, dentist, clinic }]} title={`Print label · ${caseId}`} subtitle="Put this sheet in the parcel with the impressions." onClose={() => setPrintOpen(false)} />}
    </>
  );
}

export default function CaseDetailPage({ caseData: caseDataIn, onBack, onArchiveToggle, onRequestStatusChange, onPickStatus, onSetStatus, showOfflineLabNotice, showConnectEmailNotice, allCases, onOpenRelatedCase, onOpenDraftCase, onDeliveryDateChange, onRequestShipmentDetails, statusReach, viewerPortal, listLabel = 'Cases', dispatchToday, currentUser = CURRENT_USER, canMarkReceived = true, followRequestedDelivery = false, layout = 'classic' }: CaseDetailPageProps) {
  // The email reply demo case picks up what the lab saved from the reply and
  // the files it linked, so the page and the score show them.
  const caseData = useEmailReplyDemoCase(caseDataIn);
  const v2 = layout === 'v2';
  const { on: uatOn, live } = useUatLook();
  const uat = uatOn && !v2;
  const isClinicSide = viewerPortal === 'clinic';
  const [orderFormOpen, setOrderFormOpen] = useState(false);
  const [stripEdits, setStripEdits] = useState<{ dentist?: string; orderType?: string; assignee?: string }>({});
  const statusHost = useContext(CaseStatusSlot);
  const [activeTab, setActiveTab] = useState<Tab>('prescription');
  const [timelineOpen, setTimelineOpen] = useState(false);
  // The lab's latest due-date change (if any) is the date the case is working
  // to — same rule as the Delivery Date column on the list.
  const [deliveryDate, setDeliveryDate] = useState(latestDueDateChange(caseData.id)?.next ?? caseData.requestedDelivery ?? '');
  // The host can move the date itself (the New Case Flow demo: a corrected post day moves the back-by day).
  // The field follows it, unless a due-date change was recorded here or it's this page's own edit coming back
  // (a host may write it back reworded mid-typing). Same case only, and only when the host asks for it
  // (followRequestedDelivery): the Cases page re-selects a case from its own list, which would undo an edit.
  const ownDateEdit = useRef(false);
  const seenRequested = useRef({ id: caseData.id, date: caseData.requestedDelivery });
  useEffect(() => {
    const own = ownDateEdit.current;
    ownDateEdit.current = false;
    const was = seenRequested.current;
    seenRequested.current = { id: caseData.id, date: caseData.requestedDelivery };
    // The email reply demo saves its date from the reply here, so it follows too.
    const follows = followRequestedDelivery || caseData.id === EMAIL_REPLY_DEMO_CASE_ID;
    if (!follows || was.id !== caseData.id || was.date === caseData.requestedDelivery || own || latestDueDateChange(caseData.id)) return;
    setDeliveryDate(caseData.requestedDelivery ?? '');
  }, [caseData.id, caseData.requestedDelivery, deliveryDate]);
  // Conversion helpers — the rest of the app uses "DD-MMM-YYYY"; the date input expects ISO.
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] as const;
  const toIsoDate = (d: string): string => {
    if (!d.trim()) return '';
    const [day, mon, year] = d.split('-');
    const m = MONTHS.indexOf(mon as typeof MONTHS[number]);
    if (m < 0 || !day || !year) return '';
    return `${year}-${String(m + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  };
  const fromIsoDate = (iso: string): string => {
    if (!iso) return '';
    const [year, mon, day] = iso.split('-');
    const m = Number(mon) - 1;
    if (m < 0 || m > 11 || !day || !year) return '';
    return `${day.padStart(2, '0')}-${MONTHS[m]}-${year}`;
  };
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [fullViewOpen, setFullViewOpen] = useState(false);
  // Build service items list — derived BEFORE topTab useState so the initial
  // tab can be set correctly for single-service cases.
  const serviceItems: ServiceItem[] = caseData.serviceItems ?? caseData.services.map((svcName, i) => ({
    id: `si-${i}`,
    name: svcName,
    status: caseData.status,
    deliveryDate: caseData.requestedDelivery,
    phases: svcName === 'Clear Aligners' ? [
      { label: 'Phase 1', status: 'in-progress' as const, deliveryDate: caseData.requestedDelivery ?? undefined },
      { label: 'Phase 2', status: 'pending'     as const },
    ] : undefined,
  }));
  const isMultiService = serviceItems.length > 1;

  // ── Rescan relationship ────────────────────────────────────────────────────
  // Where this case sits in the rescan graph, plus — for a case that has never
  // been resolved either way — the live recommendation. Detection runs against
  // the host list's cases; without that pool there is nothing to match on.
  const rescanLinks = useRescanLinks();
  const relationship = relationshipOf(caseData.id, rescanLinks);
  const [rescanDecisionOpen, setRescanDecisionOpen] = useState(false);
  const [rescanDismissed, setRescanDismissed] = useState(false);
  const rescanMatches = useMemo(() => {
    if (relationship !== 'none' || !allCases?.length) return [];
    const self = allCases.find(c => c.id === caseData.id);
    if (!self) return [];
    return detectRescanMatches(subjectFromCase(self), allCases);
  }, [allCases, caseData.id, relationship]);

  // Single-service cases skip the "Case Summary" tab entirely — topTab defaults
  // straight to the one service's ID so no redundant navigation layer exists.
  const [topTab, setTopTab] = useState<string>(
    isMultiService ? 'summary' : (serviceItems[0]?.id ?? 'summary')
  );
  // Draft prescriptions linked to this case (a follow-up for one of its stages).
  const matchedDrafts: MatchedDraft[] = useMemo(() => {
    if (!allCases?.length) return [];
    return allCases.flatMap((d): MatchedDraft[] => {
      if (d.status !== 'draft' || d.serviceItems.length !== 1 || !isDentureService(d.serviceItems[0].name)) return [];
      const si = d.serviceItems[0];
      const m = findFollowUpMatch(
        { patientName: d.patientName, practice: d.practice, dentist: d.dentist, serviceName: si.name },
        si.stages ?? [],
        allCases as any,
      );
      if (!m || m.case.id !== caseData.id) return [];
      return [{ id: d.id, serviceName: si.name, stages: m.toAdd, dates: (si.stageDates ?? {}) as Record<string, string | null>, createdAt: d.createdAt }];
    });
  }, [allCases, caseData.id]);
  // Details card collapses by default to reclaim vertical space.
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Email thread lives in a case-level side drawer, opened from the header.
  // URL-addressable (?conversation=1) so the Conversation hub is deep-linkable
  // and survives refresh / back-forward — e.g. /lab/cases/CASE-054?conversation=1.
  const [searchParams, setSearchParams] = useSearchParams();
  const threadOpen = searchParams.get('conversation') === '1';
  const setThreadOpen = (open: boolean, channel?: 'email' | 'whatsapp' | 'ai', review = false) => {
    const next = new URLSearchParams(searchParams);
    if (open) next.set('conversation', '1'); else next.delete('conversation');
    if (open && channel) next.set('channel', channel);
    if (!open) next.delete('channel');
    // ?review=1 opens Edit Case on the dentist's reply as the hub opens.
    if (open && review) next.set('review', '1'); else next.delete('review');
    setSearchParams(next);
  };
  // A dentist's email reply that still needs the lab (changes to review, files
  // to link) — the header pill says so instead of "awaiting".
  const emailReplyDemoState = useEmailReplyDemo();
  const replyAction = replyActionFor(caseData.id, emailReplyDemoState);
  // A message the header just sent, handed to the hub so the bubble is there
  // when it opens. The panel is unmounted while the drawer is closed, so it
  // reads this once in its initialiser and never needs to clear it.
  const [pendingOutbound, setPendingOutbound] = useState<{ channel: 'email' | 'whatsapp'; body: string } | null>(null);
  // The lab's private record for this case's dentist. Opens on demand, and
  // automatically when a WhatsApp send has no number to go to.
  const [privateInfoOpen, setPrivateInfoOpen] = useState(false);
  // Which chase was blocked for want of a contact: the modal focuses that field, and saving it retries the send.
  const [blockedChannel, setBlockedChannel] = useState<'email' | 'whatsapp'>('whatsapp');

  const { toast } = useToast();
  const { scoreCase } = useCaseScoring();
  // Automated case scoring emails — the lab's business-email connection and
  // sending mode. Reactive: the banner below disappears the moment an account
  // is connected, and "Email dentist" honours Automatic vs Manual sending.
  const { connection: emailConnection, sendMode: emailSendMode } = useCaseScoringEmails();

  // ── Chasing the dentist: which channels are offered ────────────────────────
  // "Email dentist" has always been the follow-up action on the score card.
  // WhatsApp joins it as a second button once the lab has that channel ready —
  // the same three gates the automated send obeys: the setting on, an account
  // linked, and this outcome's automation enabled. With both configured the
  // user picks the channel; with WhatsApp unconfigured, nothing changes.
  const headerWhatsapp = useWhatsAppComms();
  // Subscribe so a number saved in the Private Information modal is picked up
  // without a reload — dentistPhoneFor() reads the same store.
  useDentistPrivateInfo();

  // ── CareStack integration ──────────────────────────────────────────────────
  // Group-level flag. While on: the CareStack section renders, delivery-date
  // edits go through the due-date-change modal, and "Mark as Received"
  // captures receipt details before the case moves to Delivered.
  const csEnabled = useCareStackEnabled();
  const csRecord = useCaseCareStack(caseData.id);
  const dispatchRecord = useDispatchRecord(caseData.id);
  const csCase: CareStackCaseLike = {
    id: caseData.id, patientName: caseData.patientName, practice: caseData.practice, dentist: caseData.dentist,
    lab: caseData.lab ?? '', services: caseData.services, createdAt: caseData.createdAt,
    requestedDelivery: caseData.requestedDelivery, status: caseData.status, source: caseData.source, scanner: caseData.scanner,
  };
  const csComms = useCaseCommunications(caseData.id).filter(r => r.source === 'carestack');
  const [dueDateModal, setDueDateModal] = useState<{ previous: string; next: string } | null>(null);
  const [receivedModal, setReceivedModal] = useState<{ label?: string } | null>(null);
  // Both live in side drawers (opened from the identity-card header) so the
  // case page itself stays compact.
  const [csDrawerOpen, setCsDrawerOpen] = useState(false);
  const [relatedDrawerOpen, setRelatedDrawerOpen] = useState(false);
  const csSummary = summariseCase(csRecord);
  const csMeta = SUMMARY_META[csSummary];
  // Validation runs as soon as the case is opened — not when the drawer is —
  // so the header button reflects the live state straight away.
  useEffect(() => { if (csEnabled) ensureCaseValidation(csCase); }, [csEnabled, caseData.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Completeness score from the case's real data — identical to the cases list.
  // Drives the "what's missing" messaging and the missing-info email/reply loop.
  const baseScore = scoreCase(caseData as any);
  const missingRequirements = baseScore.applicable
    ? baseScore.services.filter(sv => sv.configured).flatMap(sv => sv.fields.filter(f => !f.filled).map(f => f.label))
    : [];
  const isIncomplete = baseScore.applicable && missingRequirements.length > 0;

  // Missing-info loop: the lab emails the dentist the gaps (→ "Sent for Review"),
  // then the dentist replies with the missing items (→ score updated). Both
  // updates surface as header notices alongside the delivery-date warning.
  const [emailSent, setEmailSent]         = useState(caseData.status === 'sent-for-review' || !!caseData.emailReplyReceived);
  const [replyReceived, setReplyReceived] = useState(!!caseData.emailReplyReceived);

  // The score shown on the badge. Once the dentist's reply is in, the missing
  // items are provided, so the badge reads complete (matching the confirmation).
  const caseScore = replyReceived ? scoreCase(fillMissingForScore(caseData) as any) : baseScore;

  // The scoring outcome this case falls in — what both chase channels send for.
  const chaseCategory: ScoringEmailCategory = categoryForTier(baseScore.tier) ?? 'needs-review';
  const whatsappChaseReady =
    whatsappBlockReason(headerWhatsapp) === null && headerWhatsapp.automation[chaseCategory].enabled;

  function sendMissingInfoEmail(afterSave = false) {
    // v2 prototype (9-Dec): the happy path — business email connected, the dentist's address on file.
    if (v2) {
      setEmailSent(true);
      onSetStatus?.('sent-for-review');
      toast.success(`Missing-info email sent to ${caseData.dentist} — case set to “Sent for Review”.`);
      return;
    }
    // Manual sending mode (Settings → Case Scoring → Case Scoring Emails):
    // nothing sends automatically — just open the Conversation hub, where the
    // user picks a template and sends it themselves.
    if (emailSendMode === 'manual') {
      setThreadOpen(true, 'email');
      return;
    }
    // No email on file (no private address, and the case didn't arrive by email):
    // nothing can be sent. Say why and open the lab's private record for this
    // dentist; saving an address retries the send straight away.
    if (!afterSave && !dentistPrivateEmailFor(caseData.dentist) && caseData.source !== 'email') {
      toast.error(`No email on file for ${caseData.dentist} — add a private email to email them.`);
      setBlockedChannel('email');
      setPrivateInfoOpen(true);
      return;
    }
    setEmailSent(true);
    onSetStatus?.('sent-for-review');
    setThreadOpen(true, 'email');
    toast.success(`Missing-info email sent to ${caseData.dentist} — case set to “Sent for Review”.`);
  }

  // The WhatsApp twin of the button above: same outcome, same recipient, same
  // "case has been chased" result — only the channel differs.
  function sendMissingInfoWhatsApp() {
    // v2 prototype (9-Dec): the happy path — WhatsApp Business connected, a number on file, automation on.
    // The message goes, the case is chased, and the conversation opens on it.
    if (v2) {
      const tpl = findWhatsAppTemplate(chaseCategory, headerWhatsapp.automation[chaseCategory].templateId, headerWhatsapp.customTemplates);
      const body = fillTemplateVars(tpl.body, {
        'Dentist Name': caseData.dentist,
        'Patient Name': caseData.patientName ?? 'the patient',
        'Case ID': caseData.id,
        'Service Name': caseData.services?.[0] ?? 'the service',
        'Missing Items Summary': missingRequirements.length ? Array.from(new Set(missingRequirements)).map(m => `• ${m}`).join('\n') : '• (nothing outstanding)',
        'Case Link': `https://app.smilegenius.co.uk/cases/${caseData.id}`,
        'Lab Name': caseData.lab ?? 'Smile Genius Lab',
      });
      setEmailSent(true);
      onSetStatus?.('sent-for-review');
      setPendingOutbound({ channel: 'whatsapp', body });
      toast.success(`Missing-info message sent to ${caseData.dentist} on WhatsApp (${dentistPhoneFor(caseData.dentist) ?? '+44 7700 900490'}) — case set to “Sent for Review”.`);
      return;
    }
    // The channel itself must be on and connected before anything else matters.
    const channelBlocked = whatsappBlockReason(headerWhatsapp);
    if (channelBlocked) {
      toast.error(`${BLOCK_REASON_TEXT[channelBlocked]} ${channelBlocked === 'disabled' ? 'Turn it on' : 'Connect one'} in Settings to message dentists on WhatsApp.`);
      return;
    }
    if (!headerWhatsapp.automation[chaseCategory].enabled && headerWhatsapp.sendMode !== 'manual') {
      toast.error('WhatsApp chasing is switched off for this kind of case. Turn it on in Settings → Case Scoring.');
      return;
    }
    // No number on file — nothing can be sent, on either sending mode. Say why
    // and open the lab's private record for this dentist, which is where a
    // number gets added; saving it retries the send straight away.
    const phone = dentistPhoneFor(caseData.dentist);
    if (!phone) {
      toast.error(`No phone number on file for ${caseData.dentist} — add a private number to message them on WhatsApp.`);
      setBlockedChannel('whatsapp');
      setPrivateInfoOpen(true);
      return;
    }
    if (headerWhatsapp.sendMode === 'manual') {
      setThreadOpen(true, 'whatsapp');
      return;
    }
    const tpl = findWhatsAppTemplate(chaseCategory, headerWhatsapp.automation[chaseCategory].templateId, headerWhatsapp.customTemplates);
    const body = fillTemplateVars(tpl.body, {
      'Dentist Name': caseData.dentist,
      'Patient Name': caseData.patientName ?? 'the patient',
      'Case ID': caseData.id,
      'Service Name': caseData.services?.[0] ?? 'the service',
      'Missing Items Summary': missingRequirements.length ? missingRequirements.map(m => `• ${m}`).join('\n') : '• (nothing outstanding)',
      'Case Link': `https://app.smilegenius.co.uk/cases/${caseData.id}`,
      'Lab Name': caseData.lab ?? 'Smile Genius Lab',
    });
    const result = sendWhatsAppMessage({
      caseId: caseData.id,
      trigger: 'manual',
      event: chaseCategory,
      recipientName: caseData.dentist,
      recipientAddress: phone,
      body,
    });
    if (result.status === 'sent') {
      setEmailSent(true);
      onSetStatus?.('sent-for-review');
      setPendingOutbound({ channel: 'whatsapp', body });
      setThreadOpen(true, 'whatsapp');
      toast.success(`Missing-info message sent to ${caseData.dentist} on WhatsApp — case set to “Sent for Review”.`);
    } else {
      // The send path records the failure; the case is NOT marked as chased,
      // because nothing reached the dentist.
      toast.error(result.message);
    }
  }
  function markReplyReceived() {
    setReplyReceived(true);
    onSetStatus?.('submitted');
    toast.success(`${caseData.dentist} replied — missing items received, score updated to 100%.`);
  }

  // Email thread is available for email- and scanner-sourced cases that are
  // chasing missing info (or already inside the missing-info loop).
  const hasEmailThread = caseData.source === 'email'
    || (caseData.source === 'scanner' && (isIncomplete || emailSent));

  // "Received via" — derived from the real case source so it stays in sync.
  const receivedVia = receivedViaLabel(caseData);

  const s = STATUS_MAP[caseData.status];
  const service = caseData.services[0] ?? 'Service';
  const iconStyle = SERVICE_ICON_COLOR[service] ?? { bg: '#FFF7ED', color: '#F59E0B' };
  // A multi-service case has no case-level delivery date — every service
  // carries its own, and a denture dates each stage. Same for a solo denture.
  const caseDateScope: 'service' | 'stage' | null =
    (caseData.serviceItems?.length ?? 0) > 1 ? 'service'
    : caseData.serviceItems?.length === 1 && isDentureService(caseData.serviceItems[0].name) ? 'stage'
    : null;
  const missingDeliveryDate = !caseDateScope && !deliveryDate.trim();
  // Offline lab (Low Potential / Non-participating) — the lab never sees this
  // case on the platform, so a pinned notice keeps the manual handling visible.
  // Clinic-only: the host passes showOfflineLabNotice; informational only, no
  // effect on status, notifications, or any other workflow.
  const offlineLabStatus = showOfflineLabNotice ? offlineLabStatusFor(caseData.lab) : undefined;

  // ── 7-Dec · Portal v2: Quick actions ────────────────────────────────────────
  // Every action this page offers for the case, in one column on the right: the completeness score and its
  // chase (moved from the header), receiving (the whole case, or per service on a multi-service case), and
  // the rest that sat in the header, the ⋯ menu and inside the tabs. Same handlers as the classic page.
  const DONE_STATUSES: CaseStatus[] = ['delivered', 'completed'];
  const staged = (si: ServiceItem) => (si.stages?.length ?? 0) > 1 || isDentureService(si.name);
  const receiveWhole = canMarkReceived && !DONE_STATUSES.includes(caseData.status) && caseData.status !== 'ready-for-dispatch'
    && serviceItems.length <= 1 && !serviceItems.some(staged);
  const pendingServices = serviceItems.filter(si => !DONE_STATUSES.includes(si.status));
  const qaRow = (icon: React.ReactNode, label: string, onClick: () => void, sub?: string, tone?: 'danger', chips?: string[]) => (
    <button type="button" onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] ${tone === 'danger' ? 'hover:bg-[#FFF5F5]' : 'hover:bg-[#F6F7FA]'}`}>
      <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 [&>svg]:w-4 [&>svg]:h-4 ${tone === 'danger' ? 'bg-[#FFF1F2] text-[#BE123C]' : 'bg-[#F3F6FF] text-[#2F62D6]'}`}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className={`block text-[13px] font-medium ${tone === 'danger' ? 'text-[#BE123C]' : 'text-[#1F1F2E]'}`}>{label}</span>
        {sub && <span className="block text-[11px] text-[#6A6A7A] truncate">{sub}</span>}
        {chips && chips.length > 0 && (
          <span className="flex flex-wrap gap-1 mt-1">
            {chips.map((c, k) => {
              const st = SERVICE_ICON_COLOR[c] ?? { bg: '#F6F7FA', color: '#3A3A4A' };
              return <span key={c + k} className="inline-flex items-center px-1.5 py-px rounded-md text-[10.5px] font-semibold" style={{ background: st.bg, color: st.color }}>{c}</span>;
            })}
          </span>
        )}
      </span>
      <ArrowRight className="w-3.5 h-3.5 text-[#A0A0B0] flex-shrink-0" />
    </button>
  );
  const quickActions = (
    <aside aria-label="Quick actions" className="w-[300px] flex-shrink-0 mr-6 mt-2 mb-6 sticky top-2 space-y-3">
      {/* 10-Dec (user): the order form comes first, then Scans & full view, then the actions;
          completeness and its Email / WhatsApp chase sit below them. */}
      <section className="bg-white border border-[#E0E0E6] rounded-xl p-3 space-y-2">
        <button type="button" onClick={() => setOrderFormOpen(true)}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-lg border border-[#C8D8FC] bg-[#EEF4FF] text-left hover:bg-[#E3EDFF] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2">
          <span className="w-9 h-9 rounded-lg bg-white flex items-center justify-center flex-shrink-0 text-[#2F62D6]"><FileText className="w-[18px] h-[18px]" /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold text-[#1E4FB8]">View order form</span>
            <span className="block text-[11px] text-[#4A5A7A]">Print or download</span>
          </span>
          <ArrowRight className="w-4 h-4 text-[#2F62D6] flex-shrink-0" />
        </button>
        <button type="button" onClick={() => setFullViewOpen(true)}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-lg border border-[#E0E0E6] bg-white text-left hover:bg-[#F6F7FA] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2">
          <span className="w-9 h-9 rounded-lg bg-[#F3F6FF] flex items-center justify-center flex-shrink-0 text-[#2F62D6]"><Eye className="w-[18px] h-[18px]" /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold text-[#1F1F2E]">Scans &amp; full view</span>
            <span className="block text-[11px] text-[#6A6A7A]">3D viewer, order form, teeth chart</span>
          </span>
          <ArrowRight className="w-4 h-4 text-[#A0A0B0] flex-shrink-0" />
        </button>
      </section>

      {/* Everything else for this case */}
      <section className="bg-white border border-[#E0E0E6] rounded-xl p-2">
        <p className="px-2 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#4A4A5A]">Quick actions</p>
        {/* Receiving (9-Dec): primary buttons at the top of Quick actions — the case, or one per service still out. */}
        {(() => {
          const targets: { key: string; label?: string; name?: string }[] = receiveWhole
            ? [{ key: 'case', name: serviceItems.length === 1 ? serviceItems[0].name : undefined }]
            : canMarkReceived && (serviceItems.length > 1 || serviceItems.some(staged))
              ? pendingServices.map(si => ({ key: si.id, label: si.name, name: si.name }))
              : [];
          if (!targets.length) return null;
          return (
            // 10-Dec (user): one row per service — its chip, in the service's own colour, then a primary button.
            <div className="px-1 pt-1 pb-2 mb-1 space-y-1.5 border-b border-[#F0EFF6]">
              {targets.map(t => {
                const st = t.name ? (SERVICE_ICON_COLOR[t.name] ?? { bg: '#F6F7FA', color: '#3A3A4A' }) : null;
                return (
                  <div key={t.key} className="flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-lg border border-[#F0EFF6]">
                    {t.name && st ? (
                      <span title={t.name} className="min-w-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold whitespace-nowrap" style={{ background: st.bg, color: st.color }}>
                        <span className="w-3.5 h-3.5 rounded flex items-center justify-center text-[8px] font-bold bg-white/70 flex-shrink-0">{t.name[0]}</span>
                        <span className="truncate">{t.name}</span>
                      </span>
                    ) : (
                      <span className="text-[12px] font-semibold text-[#1F1F2E]">Whole case</span>
                    )}
                    <button type="button" onClick={() => setReceivedModal(t.label ? { label: t.label } : {})}
                      className="ml-auto flex-shrink-0 h-7 inline-flex items-center gap-1 px-2 rounded-md text-[10.5px] font-semibold whitespace-nowrap text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2">
                      <Check className="w-3 h-3" /> Mark as Received
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })()}
        {(() => {
          const scans = serviceItems.reduce((n, si) => n + (si.scanFileCount ?? 0), 0);
          const files = serviceItems.reduce((n, si) => n + (si.attachmentCount ?? 0), 0);
          return scans + files > 0 && qaRow(<Download />, 'Download all files',
            () => toast.success(`Downloading ${scans + files} file${scans + files === 1 ? '' : 's'} for ${caseData.id} (zip)`),
            `${scans} scan file${scans === 1 ? '' : 's'} · ${files} attachment${files === 1 ? '' : 's'}`);
        })()}
        {qaRow(<StickyNote />, 'Lab notes', () => setNotesOpen(true))}
        {qaRow(<Clock />, 'Case timeline', () => setTimelineOpen(true), 'Every status, who and when')}
        {onRequestStatusChange && qaRow(<Pencil />, 'Change status', onRequestStatusChange)}
        {qaRow(<LockIcon />, 'Dentist’s private information', () => setPrivateInfoOpen(true), caseData.dentist)}
        {relationship !== 'none' && qaRow(<GitBranch />, 'Related cases', () => setRelatedDrawerOpen(true), 'Original and rescans')}
        {csEnabled && qaRow(<Plug />, 'CareStack appointment', () => setCsDrawerOpen(true), summaryLabel(csRecord))}
        {onArchiveToggle && (
          <div className="mt-1 pt-1 border-t border-[#F0EFF6]">
            {caseData.archived
              ? qaRow(<ArchiveRestore />, 'Unarchive case', onArchiveToggle, 'Back to the active list')
              : qaRow(<Archive />, 'Archive case', onArchiveToggle, 'Hidden from the list, restorable', 'danger')}
          </div>
        )}
      </section>
    </aside>
  );
  const completenessBar = (
    <ModalPortal>
      {/* 10-Dec (user): completeness and its chase float at the bottom right, in one row. */}
      <section aria-label="Case completeness" className="fixed bottom-5 right-6 z-40 max-w-[calc(100vw-3rem)] flex items-center gap-3 pl-3 pr-2 py-2 bg-white/95 backdrop-blur border border-[#E0E0E6] rounded-2xl shadow-[0_8px_28px_rgba(3,2,19,0.14)]">
        <span className="min-w-0 max-w-[300px]"><ScoreBadge score={caseScore} withDetails compact /></span>
        <div className="flex items-center gap-2 flex-shrink-0 empty:hidden">
          {replyAction ? (
            replyNeedsAction(replyAction) ? (
              <button type="button" onClick={() => setThreadOpen(true, 'email')} className={`max-w-[280px] flex items-start gap-1.5 px-3 py-2 rounded-lg border text-left text-[11px] font-semibold transition-colors ${replyAction.changes > 0 ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309] hover:bg-[#FEF3C7]' : 'bg-[#EEF4FF] border-[#C8D8FC] text-[#1565C0] hover:bg-[#DBEAFE]'}`}>
                <Mail className="w-3.5 h-3.5 flex-shrink-0 mt-px" />
                <span className="min-w-0 flex-1">{replyAction.changes > 0 ? `${caseData.dentist} replied` : 'Reply reviewed'}<span className="block font-normal text-[#5A5568]">{replyActionLabel(replyAction)}</span></span>
                <ArrowRight className="w-3.5 h-3.5 flex-shrink-0 mt-px" />
              </button>
            ) : (
              <p className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] font-medium text-[#15803D]">
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />{caseData.dentist}’s reply reviewed · case updated
              </p>
            )
          ) : replyReceived ? (
            <p className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] font-medium text-[#15803D]">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />{caseData.dentist} replied · score {baseScore.percent}% → 100%
            </p>
          ) : emailSent ? (
            <button type="button" onClick={() => setThreadOpen(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[11px] font-medium text-[#4338CA] hover:bg-[#E0E7FF]">
              <MessageSquare className="w-3.5 h-3.5" />Awaiting {caseData.dentist}
            </button>
          ) : isIncomplete ? (
            <>
              <button type="button" onClick={() => sendMissingInfoEmail()} className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90">
                <Send className="w-3.5 h-3.5" />Email dentist
              </button>
              <button type="button" onClick={sendMissingInfoWhatsApp} className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534]">
                <MessageCircle className="w-3.5 h-3.5" />WhatsApp dentist
              </button>
            </>
          ) : null}
        </div>
      </section>

    </ModalPortal>
  );

  // The case's heading: ID, status, who created it, archived / rescan marks. Classic: in the identity card. v2: up in the back row.
  const caseHeading = (
    <>
          <h1 className={uat ? 'text-base font-semibold text-[#030213]' : 'text-base font-bold text-[#030213] tracking-tight'}>{caseData.id}</h1>

          {/* Live case status — split pill; ▾ opens the status list (live
              portal pattern). The host applies the pick, or opens the compact
              override / Smile Genius-only popup first. Also flips
              automatically through the missing-info email loop. */}
          {/* Multi-service / staged cases show status per service or stage instead. */}
          {statusHost?.control ?? (!((caseData.serviceItems?.length ?? 0) > 1 || caseData.serviceItems?.some(si => (si.stages?.length ?? 0) > 1 || isDentureService(si.name))) && (
            <StatusDropdown status={caseData.status} onPick={onPickStatus} uat={uat} />
          ))}

          {!uat && <CreatedByIcon createdBy={caseCreatedBy(caseData, viewerPortal)} showName />}

          {caseData.archived && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3F3F5] text-[#616161] border border-[#BDBDBD]">
              <Archive className="w-3 h-3" />
              Archived
            </span>
          )}

          {/* Original / Rescan identity — only on cases in a relationship.
              A button: the related cases themselves live in a side drawer. */}
          {relationship !== 'none' && !uat && (
            <button
              onClick={() => setRelatedDrawerOpen(true)}
              title="View related cases"
              className="inline-flex items-center gap-1.5 rounded-full hover:opacity-80 transition-opacity"
            >
              <RelationshipPill caseId={caseData.id} />
            </button>
          )}

    </>
  );

  return (
    <div className={uat ? 'flex flex-col min-h-full max-w-[1360px]' : 'flex flex-col h-full bg-[#F8F9FC]'}>
      {/* ── Back nav (with delivery-date warning on the right when applicable) ── */}
      {/* UAT's clinic has no back link: Lab Work in the menu is the way back. */}
      <div className={live && isClinicSide ? 'h-5 flex-shrink-0 [&>*]:hidden' : 'px-6 pt-4 pb-2 flex items-center justify-between gap-3 flex-wrap'}>
        {v2 ? (
          /* v2 (9-Dec): the back arrow, then the case heading that used to top the identity card. */
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <button onClick={onBack} aria-label={`Back to ${listLabel}`} title={`Back to ${listLabel}`}
              className="w-8 h-8 rounded-lg border border-[#E0E0E6] bg-white flex items-center justify-center text-[#5A5568] hover:text-[#030213] hover:bg-[#F6F7FA] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8]">
              <ArrowLeft className="w-4 h-4" />
            </button>
            {caseHeading}
          </div>
        ) : (
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[#717182] hover:text-[#030213] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to {listLabel}
        </button>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Case at a glance: patient · practice, how it arrived, and the two
              side-drawer entry points. Kept up here (not in the identity card
              header) so that header carries only status / timeline / alerts. */}
          {/* Received via — synced to the case source */}
          {v2 ? (
            /* v2 (9-Dec): how the case arrived, with the listing's source icon (scanner brand / email / post / manual). */
            <span title="How this case arrived" className="inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-white border border-[#E0E0E6]">
              <SourceIcon source={caseData.source as any} scanner={caseData.scanner as any} size={24} />
              <span className="leading-tight">
                <span className="block text-[10px] text-[#6A6A7A]">Received via</span>
                <span className="block text-xs font-semibold text-[#030213]">{receivedVia}</span>
              </span>
            </span>
          ) : uat ? null : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F3F3F5] text-[#5A5568] border border-[#E0E0E6]" title="How this case arrived">
            {caseData.source === 'email'
              ? <Mail className="w-3 h-3 text-[#717182]" />
              : <Paperclip className="w-3 h-3 text-[#717182]" />}
            {receivedVia}
          </span>
          )}
          {/* Conversation — opens the case-level side drawer (email + WhatsApp).
              Hidden for now (SHOW_CONVERSATION_HUB) while the CareStack flow
              is reviewed; the drawer itself stays deep-linkable. */}
          {SHOW_CONVERSATION_HUB && (hasEmailThread || csComms.length > 0) && (
            <button
              onClick={() => setThreadOpen(true)}
              title="Open the conversation with the dentist (email + WhatsApp)"
              className="relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#1565C0] border border-[#C8D8FC] bg-[#EEF4FF] hover:bg-[#DBEAFE] transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Conversation hub
              {!replyReceived && <span className="w-1.5 h-1.5 rounded-full bg-[#D4183D]" />}
            </button>
          )}
          {!v2 && !live && <>
          <span className={uat ? 'hidden' : 'hidden sm:block w-px h-6 bg-[#E0E0E6] mx-1'} />
          {/* Completeness score + its follow-up action in ONE card — the score
              and "Email dentist" (or the thread state that replaces it) read
              as a single unit: score on the left, what-to-do-about-it right. */}
          <div className="flex items-center gap-2.5 pl-2.5 pr-1.5 py-1 rounded-xl border border-[#E0E0E6] bg-white">
            <ScoreBadge score={caseScore} withDetails compact />
            {(replyReceived || emailSent || isIncomplete || replyAction) && (
              <span className="w-px self-stretch my-1 bg-[#F0EFF6] flex-shrink-0" />
            )}
            {/* Email-thread state when this case is in the missing-info loop. */}
            {replyAction ? (
              replyAction.changes > 0 ? (
                // Replied with changes — open the thread first, so the lab reads
                // the reply; "Review and update" there opens Edit Case.
                <button
                  onClick={() => setThreadOpen(true, 'email')}
                  title={`${caseData.dentist} replied — review the changes they asked for`}
                  className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-semibold text-[#B45309] hover:bg-[#FEF3C7] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {caseData.dentist} replied · {replyActionLabel(replyAction)}
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#D4183D] ring-2 ring-white" />
                </button>
              ) : replyNeedsAction(replyAction) ? (
                // Changes saved, files still in the email.
                <button
                  onClick={() => setThreadOpen(true, 'email')}
                  title="Open the reply to link its files to the case"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF4FF] border border-[#C8D8FC] text-[11px] font-semibold text-[#1565C0] hover:bg-[#DBEAFE] transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                  Reply reviewed · {replyActionLabel(replyAction)}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => setThreadOpen(true, 'email')}
                  title="Open the conversation"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] font-medium text-[#15803D] hover:bg-[#DCFCE7] transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {caseData.dentist}’s reply reviewed · case updated
                </button>
              )
            ) : replyReceived ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] font-medium text-[#15803D]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {caseData.dentist} replied · score updated {baseScore.percent}% → 100%
              </span>
            ) : emailSent ? (
              <button
                onClick={() => setThreadOpen(true)}
                title="Open the conversation"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[11px] font-medium text-[#4338CA] hover:bg-[#E0E7FF] transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Conversation hub · awaiting {caseData.dentist}
              </button>
            ) : isIncomplete ? (
              /* One button per configured channel. Email is always offered;
                 WhatsApp appears beside it once that channel is ready, so a
                 lab running both picks how to chase this case. */
              <span className="inline-flex items-center gap-1.5">
                <button
                  onClick={() => sendMissingInfoEmail()}
                  title={emailSendMode === 'manual'
                    ? 'Open the conversation — manual sending is on, pick a template and send it yourself'
                    : 'Auto-email the dentist the list of missing items'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  Email dentist
                </button>
                {/* Both chase channels are always offered on an incomplete case; if WhatsApp
                    isn't switched on, pressing it says why instead of hiding the button. */}
                {(
                  <button
                    onClick={sendMissingInfoWhatsApp}
                    title={headerWhatsapp.sendMode === 'manual'
                      ? 'Open the conversation — manual sending is on, pick a message and send it yourself'
                      : `Send the list of missing items to ${caseData.dentist} on WhatsApp`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-[#15803D] hover:bg-[#166534] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp dentist
                  </button>
                )}
              </span>
            ) : null}
          </div>
          </>}
          {missingDeliveryDate && !uat && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFEBEE] border border-[#FECDD3] text-[11px] font-medium text-[#BE123C]">
              <AlertTriangle className="w-3.5 h-3.5" />
              Warning — Please enter requested delivery date
            </span>
          )}
          {onArchiveToggle && !v2 && !uat && (
            caseData.archived ? (
              <button
                onClick={onArchiveToggle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4D8EF7] border border-[#C8D8FC] bg-[#EEF4FF] hover:bg-[#DBEAFE] transition-colors"
                title="Restore this case to the active list"
              >
                <ArchiveRestore className="w-3.5 h-3.5" />
                Unarchive
              </button>
            ) : (
              <button
                onClick={onArchiveToggle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5A5568] border border-[#E0E0E6] bg-white hover:bg-[#F8F9FC] hover:text-[#030213] transition-colors"
                title="Archive this case (hidden from the active list, restorable later)"
              >
                <Archive className="w-3.5 h-3.5" />
                Archive
              </button>
            )
          )}
        </div>
      </div>

      {/* v2: main column + Quick actions column. Classic: both wrappers are display:contents, so nothing moves. */}
      <div className={v2 ? 'flex-1 flex items-start min-h-0' : 'contents'}>
      <div className={v2 ? 'flex-1 min-w-0 flex flex-col pb-6' : 'contents'}>
      {/* ── Potential rescan — the same recommendation the creation flow shows,
          for a case that reached the list without anyone deciding. Nothing is
          classified automatically: the user picks. It leads the notices because
          it is the only one asking for a DECISION — the others are
          informational — and that decision shapes how the case is read. ── */}
      {rescanMatches.length > 0 && !rescanDismissed && !live && (
        <div className="mx-6 mt-1 rounded-xl border border-[#DDD6FE] bg-[#F7F4FF] px-4 py-3 flex items-start gap-2.5">
          <span className="w-6 h-6 rounded-lg bg-white border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center flex-shrink-0 mt-0.5">
            <Copy className="w-3.5 h-3.5" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#7C3AED]">Potential Related Case Found</p>
            <p className="text-[11px] text-[#6D5BA6] leading-relaxed mt-0.5">
              We found {rescanMatches.length === 1 ? 'an existing case' : `${rescanMatches.length} existing cases`} that
              closely {rescanMatches.length === 1 ? 'matches' : 'match'} this submission — best match{' '}
              <span className="font-semibold">{rescanMatches[0].case.id}</span> at {rescanMatches[0].score}%. Please
              review the suggested case.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
            <button
              onClick={() => setRescanDismissed(true)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-[#030213] bg-white border border-[#E0E0E6] hover:bg-[#F8F9FC] transition-colors"
            >
              Continue as New Case
            </button>
            <button
              onClick={() => setRescanDecisionOpen(true)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity"
            >
              Review match
            </button>
          </div>
        </div>
      )}

      {/* ── Offline-lab notice — sits ABOVE the scroll area (like the back nav
          and identity card), so it stays pinned while the case content
          scrolls underneath. ── */}
      {offlineLabStatus && caseData.lab && caseData.status !== 'ready-for-dispatch' && (
        <div className="mx-6 mt-1">
          <OfflineLabNotice labName={caseData.lab} status={offlineLabStatus} variant="detailed" />
        </div>
      )}

      {/* ── Connect-email notice — automated case scoring emails. Shown on
          every SCORED case while the lab has no business email connected:
          without a connection the automated emails can't be sent. The
          "Connect Email" action deep-links to Settings → Case Scoring
          Emails; the banner keeps showing until an account is connected.
          Lab portal only (the host passes showConnectEmailNotice). ── */}
      {showConnectEmailNotice && baseScore.applicable && emailConnection.status !== 'connected' && (
        <div className="mx-6 mt-1">
          <ConnectEmailNotice />
        </div>
      )}

      {/* ── AI-review notice — email-made draft, same red banner + PM copy
          as the creation screen. ── */}
      {!live && needsReview(caseData) && <AiReviewNotice className="mx-6 mt-1" />}

      {/* ── Status reach (clinic side) — this case has no live scanner link
          to the lab, so a status changed here won't show up for them. ── */}
      {statusReach && !statusReach.reaches && caseData.status !== 'draft' && (
        <div className="mx-6 mt-1 flex items-start gap-2.5 px-4 py-2.5 rounded-xl border border-[#BFDBFE] bg-[#EEF4FF]">
          <Info className="w-4 h-4 text-[#1565C0] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#35507A] leading-snug">{SCANNER_SYNC_COPY}</p>
        </div>
      )}

      {caseData.status === 'ready-for-dispatch' && (
        <ReadyForDispatchPanel
          lab={caseData.lab ?? 'the lab'}
          caseId={caseData.id}
          patient={caseData.patientName}
          dentist={caseData.dentist}
          clinic={caseData.practice}
          offline={!!offlineLabStatusFor(caseData.lab)}
          orderCase={caseData}
          today={dispatchToday}
          onDispatch={({ courier, packaging, tracking, dispatchedOn, comment }) => {
            recordDispatch(caseData.id, { courier, packaging, tracking, comment: comment || undefined, dispatchedOn, by: currentUser, at: new Date().toISOString() });
            onSetStatus?.('submitted');
            toast.success(`${caseData.id} marked as dispatched — ${courier} (${packaging.toLowerCase()})${tracking ? `, tracking ${tracking}` : ''}. Case submitted to the lab.`);
          }}
        />
      )}

      {/* ── Status timeline strip — mirrors the live portal: each status the
            case has passed through, who did it and when, above the case card.
            Click any step for the full timeline modal. ── */}
      {/* 7-Dec · v2: the status strip in the listing card's style — every step of the pipeline, done steps ticked,
          the current one ringed (red when on hold / in refinement), who and when under each. Click for the full timeline. */}
      {v2 && !statusHost ? (
        <button
          onClick={() => setTimelineOpen(true)}
          title="Open the full case timeline"
          className="mx-6 mt-2 bg-[#EEF4FF] border border-[#DBEAFE] rounded-xl px-5 pt-4 pb-3 text-left hover:bg-[#E6EFFF] transition-colors"
        >
          <ol className="flex items-start" aria-label="Progress">
            {buildCasePipeline(caseData).map((st, i, arr) => {
              const current = st.state === 'current';
              const blocked = st.state === 'blocked';
              const done = st.done && !current && !blocked;
              const reached = done || current || blocked;
              const actor = i <= 1 || st.label === 'Delivered' ? caseData.practice : (caseData.lab ?? 'Lab');
              const last = i === arr.length - 1;
              const when = st.timestamp && reached ? st.timestamp : last && caseData.requestedDelivery ? `Due ${caseData.requestedDelivery}` : null;
              return (
                <li key={st.label + i} className="flex-1 flex flex-col items-center relative min-w-0">
                  {i > 0 && <span aria-hidden className={`absolute top-[9px] right-1/2 w-full h-[2px] ${reached ? 'bg-[#4D8EF7]' : 'bg-[#E6E6EC]'}`} />}
                  <span className={`relative z-[1] w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                    done ? 'bg-[#4D8EF7] border-[#4D8EF7] text-white'
                    : blocked ? 'bg-white border-[#BE123C]'
                    : current ? 'bg-white border-[#4D8EF7]'
                    : 'bg-white border-[#D4D4DC]'}`}>
                    {done && <Check className="w-3 h-3" strokeWidth={3} />}
                    {(current || blocked) && <span className={`w-2 h-2 rounded-full ${blocked ? 'bg-[#BE123C]' : 'bg-[#4D8EF7]'}`} />}
                  </span>
                  <span className={`mt-1.5 text-xs text-center leading-tight ${blocked ? 'font-semibold text-[#BE123C]' : current ? 'font-semibold text-[#030213]' : done ? 'text-[#1F1F2E]' : 'text-[#8A8A9A]'}`}>{st.label}</span>
                  <span className="mt-0.5 text-[10.5px] text-[#6A6A7A] text-center truncate max-w-full px-1 h-3.5">{reached ? actor : ''}</span>
                  <span className="text-[10.5px] text-[#6A6A7A] text-center h-3.5">{when ?? ''}</span>
                </li>
              );
            })}
          </ol>
        </button>
      ) : (
      <button
        onClick={() => setTimelineOpen(true)}
        title="Open the full case timeline"
        className={uat ? 'mx-6 mt-2 rounded-lg border-2 border-[#E3E8F0] bg-[#EBF4FD] px-4 pt-2.5 pb-3 flex items-start gap-10 overflow-x-auto text-left hover:bg-[#E3EFFC] transition-colors' : 'mx-6 mt-2 rounded-xl border border-[#DBEAFE] bg-[#EEF4FF]/60 px-5 py-3 flex items-start gap-8 overflow-x-auto text-left hover:bg-[#EEF4FF] transition-colors'}
      >
        {statusHost ? statusHost.steps.map((s, i, arr) => {
          const current = s.state === 'current';
          const blocked = s.state === 'blocked';
          return (
            <span key={`${s.label}-${i}`} className="relative flex flex-col items-start min-w-[150px] flex-shrink-0">
              {i < arr.length - 1 && <span className="absolute left-2 top-1 h-px w-[calc(100%+2rem)] bg-[#C8D8FC]" />}
              <span className={`relative w-2 h-2 rounded-full mb-2 ${blocked ? 'bg-[#C62828]' : current ? 'bg-[#A59DFF] ring-4 ring-[#A59DFF]/25' : 'bg-[#4D8EF7]'}`} />
              <span className="text-sm font-semibold text-[#030213] leading-tight">{s.label}</span>
              <span className="text-[11px] text-[#717182] mt-0.5 truncate max-w-[150px]">{s.actor}</span>
              <span className="text-[11px] text-[#717182]">{s.when}</span>
            </span>
          );
        }) : buildCasePipeline(caseData).filter(s => s.done || s.state === 'current' || s.state === 'blocked').map((s, i, arr) => {
          const current = s.state === 'current';
          const blocked = s.state === 'blocked';
          const actor = i <= 1 || s.label === 'Delivered' ? caseData.practice : (caseData.lab ?? 'Lab');
          return (
            <span key={s.label} className="relative flex flex-col items-start min-w-[150px] flex-shrink-0">
              {i < arr.length - 1 && <span className="absolute left-2 top-1 h-px w-[calc(100%+2rem)] bg-[#C8D8FC]" />}
              <span className={`relative w-2 h-2 rounded-full mb-2 ${blocked ? 'bg-[#C62828]' : current ? 'bg-[#A59DFF] ring-4 ring-[#A59DFF]/25' : 'bg-[#4D8EF7]'}`} />
              <span className="text-sm font-semibold text-[#030213] leading-tight">{s.label}</span>
              <span className="text-[11px] text-[#717182] mt-0.5 truncate max-w-[150px]">{actor}</span>
              <span className="text-[11px] text-[#717182]">{s.timestamp ? `${s.timestamp}, ${i <= 1 ? '09:15 AM' : '02:40 PM'}` : current ? 'In progress' : '—'}</span>
            </span>
          );
        })}
      </button>
      )}

      {/* ── Identity card (with compact timeline pill in the header row) ── */}
      {/* v2: read-only info sits on light grey; what can be clicked stays white (9-Dec). */}
      <div className={v2 ? 'mx-6 mt-2' : 'mx-6 mt-2 border rounded-xl bg-white border-[#E0E0E6]'}>
        <div className={v2 ? 'hidden' : uat ? 'px-5 py-3 flex items-center gap-3 flex-wrap' : 'px-5 py-4 border-b border-[#F0EFF6] flex items-center gap-3 flex-wrap'}>
          {!v2 && caseHeading}
          {uat && !isClinicSide && caseData.status !== 'draft' && !statusHost && (
            <span title={`Case status updated to ${STATUS_MAP[caseData.status].label} on ${caseData.updatedAt}`} className="inline-flex items-center gap-1.5 h-8 max-w-[230px] px-3 rounded-lg border border-[#FFD9B0] bg-[#FFF3E4] text-xs text-[#8A4B08]">
              <Lightbulb className="w-3.5 h-3.5 flex-shrink-0" /><span className="truncate">Case status updated to {STATUS_MAP[caseData.status].label}</span>
            </span>
          )}

          {/* Right: primary action + overflow menu — the live case card's
              layout. The timeline is reachable from the strip above and the
              menu; the details grid below is always open. */}
          <div className={v2 ? 'hidden' : 'ml-auto flex items-center gap-2 flex-shrink-0'}>
            {/* Multi-service / multi-stage cases are received per service or stage on their cards. */}
            {caseData.status !== 'delivered' && caseData.status !== 'completed' && caseData.status !== 'ready-for-dispatch' && canMarkReceived
              // UAT: only once the lab has shipped it, and only the clinic receives.
              && (!live || (isClinicSide && caseData.status === 'shipped'))
              && (caseData.serviceItems?.length ?? 0) <= 1
              && !caseData.serviceItems?.some(si => (si.stages?.length ?? 0) > 1 || isDentureService(si.name)) && (
              <button
                onClick={() => setReceivedModal({})}
                className={uat ? 'inline-flex items-center h-[49px] px-5 rounded-[10px] text-sm font-semibold text-white bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] hover:opacity-90 transition-opacity whitespace-nowrap' : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap'}
              >
                {!uat && <Check className="w-3.5 h-3.5" />}
                Mark as Received
              </button>
            )}
            {uat && !isClinicSide && (
              <button onClick={() => setThreadOpen(true)} className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg border border-[#C8D8FC] bg-white text-xs font-semibold text-[#3B82F6] hover:bg-[#F3F7FF] transition-colors">
                <MessageSquare className="w-3.5 h-3.5" />Conversation hub
              </button>
            )}
            <ActionMenu
              items={[
                ...(onRequestStatusChange ? [{ label: 'Change status', icon: <Pencil className="w-4 h-4" />, onClick: onRequestStatusChange }] : []),
                { label: 'View timeline', icon: <Clock className="w-4 h-4" />, onClick: () => setTimelineOpen(true) },
                ...(onArchiveToggle ? [{ label: caseData.archived ? 'Unarchive case' : 'Archive case', icon: caseData.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />, onClick: onArchiveToggle, dividerAbove: true }] : []),
              ]}
            />
          </div>
        </div>

        {/* Details grid — always shown, like the live case card */}
        {v2 ? (
          /* 11-Dec (user: "very messy … should take less space"): one white strip, four columns split by
             hairlines — a small label, the name, then a single muted line built only from values that exist.
             Received via (header pill) and Created by (header) aren't repeated here. */
          (() => {
            const join = (...v: (string | null | undefined | false)[]) => v.filter(Boolean).join(' · ');
            // 14-Dec: Dentist, Order Type and Assignee change from the popups (prototype: kept on this page).
            const stripDentist = stripEdits.dentist ?? caseData.dentist;
            const stripOrderType = stripEdits.orderType ?? ([...new Set((caseData.serviceItems ?? []).map(si => si.orderType).filter(Boolean))].join(' / ') || undefined);
            const stripAssignee = stripEdits.assignee ?? 'Unassigned';
            const practiceDentists = [...new Set([caseData.dentist, ...(allCases ?? []).filter(c => c.practice === caseData.practice).map(c => c.dentist)])].sort();
            const submittedBy = caseData.createdBySide === 'lab' ? (caseData.creatorName ?? caseData.lab) : undefined;
            const age = join(caseData.patientAge != null && `${caseData.patientAge} y`, caseData.patientGender, caseData.patientRef && `ID ${caseData.patientRef}`);
            const other = viewerPortal === 'clinic'
              ? { label: offlineLabStatus ? 'Lab · Non-participating' : 'Lab', name: caseData.lab ?? 'Not assigned', mapping: null as React.ReactNode,
                  sub: join('+44 20 7946 0012', LAB_POSTAL_ADDRESSES[caseData.lab ?? '']) }
              : { label: 'Clinic', name: caseData.practice, mapping: csEnabled && csRecord ? <MappingIcon mapping={csRecord.practice} entity="Practice" /> : null,
                  sub: join('+44 20 7946 0000', submittedBy && `Submitted by ${submittedBy}`) };
            const otherDetails: InfoDetail[] = viewerPortal === 'clinic'
              ? [['Lab', caseData.lab], ['Phone', '+44 20 7946 0012'], ['Address', LAB_POSTAL_ADDRESSES[caseData.lab ?? '']]]
              : [['Clinic', caseData.practice], ['Phone', '+44 20 7946 0000'], ['Submitted by', submittedBy ?? caseData.practice]];
            return (
              <div className="grid grid-cols-2 md:grid-cols-4 rounded-xl border border-[#E6E6EE] bg-white">
                <InfoCol label="Patient" sub={age || undefined} details={[
                  ['Patient name', caseData.patientName], ['Age', caseData.patientAge != null ? String(caseData.patientAge) : null],
                  ['Gender', caseData.patientGender], ['Patient ID', caseData.patientRef]]}>
                  <span className="truncate">{caseData.patientName}</span>
                  {csEnabled && csRecord && <MappingIcon mapping={csRecord.patient} entity="Patient" />}
                </InfoCol>
                <InfoCol label={other.label} sub={other.sub ? <span title={other.sub}>{other.sub}</span> : undefined} details={otherDetails}>
                  <span className="truncate">{other.name}</span>{other.mapping}
                </InfoCol>
                <InfoCol label="Dentist" sub={stripOrderType ? `${stripOrderType} order` : undefined} details={[
                  ['Dentist', stripDentist, { options: practiceDentists, onChange: v => setStripEdits(e => ({ ...e, dentist: v })) }],
                  ['Dentist email', dentistPrivateEmailFor(stripDentist)], ['Dentist phone', dentistPhoneFor(stripDentist)],
                  ['Order type', stripOrderType, { options: ['NHS', 'Private'], onChange: v => setStripEdits(e => ({ ...e, orderType: v })) }],
                  ['Practice', caseData.practice],
                  ['Created by', `${caseData.creatorName ?? 'Smile Genius Lab'} (${caseData.createdBySide === 'lab' ? 'Lab' : 'Clinic'})`],
                  ['Received via', receivedVia]]}>
                  <span className="truncate">{stripDentist}</span>
                  {csEnabled && csRecord && <MappingIcon mapping={csRecord.dentist} entity="Dentist" />}
                  <button type="button" onClick={() => setPrivateInfoOpen(true)}
                    title={`Private information — the lab's own email, number and notes for ${caseData.dentist}`}
                    className="flex-shrink-0 inline-flex items-center justify-center w-5 h-5 rounded text-[#8A8A9A] hover:text-[#2F62D6] hover:bg-[#EEF4FF] transition-colors">
                    <LockIcon className="w-3 h-3" />
                  </button>
                </InfoCol>
                <InfoCol label="Created" last details={[
                  ['Case ID', caseData.id], ['Created on', caseData.createdAt],
                  ['Delivery', caseDateScope ? (caseDateScope === 'service' ? 'Per service' : 'Per stage') : deliveryDate],
                  ['Assignee', stripAssignee, viewerPortal === 'clinic' ? undefined : { options: LAB_ASSIGNEES, onChange: v => setStripEdits(e => ({ ...e, assignee: v })) }]]} sub={
                  <span className="flex items-center gap-1.5 min-w-0">
                    {caseDateScope ? <span>Delivery {caseDateScope === 'service' ? 'per service' : 'per stage'}</span> : (
                      <>
                        <span className={missingDeliveryDate ? 'text-[#BE123C] font-semibold' : ''}>Delivery</span>
                        <input type="date" aria-label="Delivery date" value={toIsoDate(deliveryDate)}
                          onChange={(e) => {
                            const next = fromIsoDate(e.target.value);
                            if (csEnabled && next && next !== deliveryDate) { setDueDateModal({ previous: deliveryDate, next }); return; }
                            ownDateEdit.current = true;
                            setDeliveryDate(next);
                            onDeliveryDateChange?.(next);
                          }}
                          className={`h-5 min-w-0 text-[11px] px-1 rounded border outline-none ${missingDeliveryDate ? 'border-[#FECDD3] bg-[#FFF1F2]' : 'border-[#E0E0E6] focus:border-[#4D8EF7]'}`} />
                      </>
                    )}
                    <span className="text-[#C0C0CC]">·</span><span className="truncate">{stripAssignee}</span>
                  </span>
                }>
                  <span className="truncate">{caseData.createdAt}</span>
                  {csEnabled && (
                    <button onClick={() => setCsDrawerOpen(true)} title={summaryLabel(csRecord)}
                      className={`ml-auto flex-shrink-0 inline-flex items-center justify-center w-5 h-5 rounded border hover:opacity-80 ${csMeta.cls}`}>
                      <Plug className="w-3 h-3" />
                    </button>
                  )}
                </InfoCol>
              </div>
            );
          })()
        ) : uat ? (() => {
          const dentist = stripEdits.dentist ?? caseData.dentist;
          const orderType = stripEdits.orderType ?? ([...new Set((caseData.serviceItems ?? []).map(si => si.orderType).filter(Boolean))].join(' / ') || undefined);
          const dentists = [...new Set([caseData.dentist, ...(allCases ?? []).filter(c => c.practice === caseData.practice).map(c => c.dentist)])].sort();
          const lab = caseData.lab ?? '--';
          const relatedId = relationship === 'none' ? null : originalIdOf(caseData.id, rescanLinks) ?? caseData.id;
          const map = (m: 'patient' | 'practice' | 'dentist', entity: string) => csEnabled && !live && csRecord ? <MappingIcon mapping={csRecord[m]} entity={entity as any} /> : null;
          const changeDate = (iso: string) => {
            const next = fromIsoDate(iso);
            if (csEnabled && next && next !== deliveryDate) { setDueDateModal({ previous: deliveryDate, next }); return; }
            ownDateEdit.current = true;
            setDeliveryDate(next);
            onDeliveryDateChange?.(next);
          };
          return (
            <UatCaseGrid
              warning={missingDeliveryDate ? 'Warning - Please enter requested delivery date' : undefined}
              columns={[
                [
                  { label: 'Patient:', value: caseData.patientName, extra: map('patient', 'Patient') },
                  { label: 'Age/Gender:', value: caseData.patientAge != null ? `${caseData.patientAge} yrs${caseData.patientGender ? `, ${caseData.patientGender}` : ''}` : caseData.patientGender ?? '-' },
                  { label: 'Patient ID:', value: caseData.patientRef ?? '-' },
                ],
                isClinicSide ? [
                  { label: 'Lab:', value: lab },
                  { label: 'Postal Delivery Address:', value: LAB_POSTAL_ADDRESSES[caseData.lab ?? ''] ?? '-' },
                  { label: 'Phone:', value: '+44 20 7946 0012' },
                ] : [
                  { label: 'Practice:', value: caseData.practice, extra: map('practice', 'Practice') },
                  { label: 'Address:', value: '-' },
                  { label: 'Phone:', value: '+44 20 7946 0000' },
                ],
                [
                  { label: 'Dentist:', value: dentist, edit: { type: 'list', current: dentist, options: dentists, onChange: v => setStripEdits(e => ({ ...e, dentist: v })) },
                    extra: <>{map('dentist', 'Dentist')}{!live && !isClinicSide && (
                      <button type="button" onClick={() => setPrivateInfoOpen(true)} title={`Private information — the lab's own email, number and notes for ${caseData.dentist}`} className="flex-shrink-0 text-[#8A8A9A] hover:text-[#3578E5]"><LockIcon className="w-3.5 h-3.5" /></button>
                    )}</> },
                  { label: 'Dentist Email:', value: dentistPrivateEmailFor(dentist) || '-' },
                  { label: 'Phone:', value: dentistPhoneFor(dentist) || '-' },
                  { label: 'Order Type:', value: orderType, edit: { type: 'list', current: orderType, options: ['NHS', 'Private'], onChange: v => setStripEdits(e => ({ ...e, orderType: v })) } },
                ],
                [
                  { label: 'Assignee:', value: stripEdits.assignee === 'Unassigned' ? undefined : stripEdits.assignee, edit: { type: 'list', current: stripEdits.assignee, options: LAB_ASSIGNEES, onChange: v => setStripEdits(e => ({ ...e, assignee: v })) } },
                  { label: 'Created On:', value: caseData.createdAt },
                  ...(isClinicSide ? [] : [{ label: 'Submitted By:', value: caseData.createdBySide === 'lab' ? (caseData.creatorName ?? lab) : caseData.practice }]),
                  ...(relatedId ? [{ label: 'Remake:', value: <RemakePill id={relatedId} onClick={() => setRelatedDrawerOpen(true)} /> }] : []),
                ],
                [
                  caseDateScope
                    ? { label: 'Requested delivery date:', value: caseDateScope === 'service' ? 'Per service' : 'Per stage' }
                    : { label: 'Requested delivery date:', value: deliveryDate || undefined, edit: { type: 'date', iso: toIsoDate(deliveryDate), onChange: changeDate } },
                  { label: 'Created By:', value: `${caseData.creatorName ?? 'Smile Genius Lab'} (${caseData.createdBySide === 'lab' ? 'Lab' : 'Clinic'})` },
                  { label: isClinicSide ? 'Sent via:' : 'Received via:', value: receivedVia },
                  ...(csEnabled && !live ? [{ label: 'CareStack Appointment:', value: (
                    <button onClick={() => setCsDrawerOpen(true)} title="Open the CareStack integration for this case (mapping, appointment, sync log)" className={`inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border text-left hover:opacity-80 ${csMeta.cls}`}>
                      <Plug className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" /><span className="leading-snug">{summaryLabel(csRecord)}</span>
                    </button>
                  ) }] : []),
                ],
              ]}
            />
          );
        })() : (
          <div className={`px-5 py-5 grid gap-x-6 gap-y-5 border-t border-[#F0EFF6] ${v2 ? 'grid-cols-2 md:grid-cols-3 2xl:grid-cols-5' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5'}`}>
            {/* Patient */}
            <div>
              <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider font-semibold mb-1">Patient</p>
              <p className="text-xs font-semibold text-[#030213] flex items-center gap-1.5">
                <span className="truncate">{caseData.patientName}</span>
                {csEnabled && csRecord && <MappingIcon mapping={csRecord.patient} entity="Patient" />}
              </p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Age / Gender</p>
              <p className="text-[11px] text-[#717182]">{caseData.patientAge != null || caseData.patientGender ? `${caseData.patientAge ?? '—'} / ${caseData.patientGender ?? '—'}` : '—'}</p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Patient ID</p>
              <p className="text-[11px] text-[#717182]">{caseData.patientRef ?? '—'}</p>
            </div>

            {/* Clinic */}
            <div>
              <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider font-semibold mb-1">Clinic</p>
              <p className="text-xs font-semibold text-[#030213] flex items-center gap-1.5">
                <span className="truncate">{caseData.practice}</span>
                {csEnabled && csRecord && <MappingIcon mapping={csRecord.practice} entity="Practice" />}
              </p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Address</p>
              <p className="text-[11px] text-[#717182]">—</p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Phone</p>
              <p className="text-[11px] text-[#717182]">+44 20 7946 0000</p>
            </div>

            {/* Dentist */}
            <div>
              <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider font-semibold mb-1">Dentist</p>
              <p className="text-xs font-semibold text-[#030213] flex items-center gap-1.5">
                <span className="truncate">{caseData.dentist}</span>
                {csEnabled && csRecord && <MappingIcon mapping={csRecord.dentist} entity="Dentist" />}
                {/* The lab's own record for this dentist — the same modal the
                    WhatsApp send opens when there is no number on file. */}
                <button
                  type="button"
                  onClick={() => setPrivateInfoOpen(true)}
                  title={`Private information — the lab's own email, number and notes for ${caseData.dentist}`}
                  className="flex-shrink-0 inline-flex items-center justify-center w-4 h-4 rounded text-[#A0A0B0] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
                >
                  <LockIcon className="w-3 h-3" />
                </button>
              </p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Created By</p>
              {/* 2-Dec: the side that created it (a case the lab made for a practice says Lab). */}
              <p className="text-[11px] text-[#717182]">{caseData.creatorName ?? 'Smile Genius Lab'} <span className="text-[#A0A0B0]">({caseData.createdBySide === 'lab' ? 'Lab' : 'Clinic'})</span></p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Received via</p>
              <p className="text-[11px] text-[#717182]">{receivedVia}</p>
            </div>

            {/* Assignee / Created */}
            <div>
              <p className="text-[10px] text-[#A0A0B0] uppercase tracking-wider font-semibold mb-1">Assignee</p>
              <p className="text-[11px] text-[#717182]">— Unassigned —</p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Created On</p>
              <p className="text-xs text-[#030213]">{caseData.createdAt}</p>
              <p className="text-[10px] text-[#A0A0B0] mt-2">Submitted By</p>
              {/* A case the lab made was submitted by the lab, not the practice. */}
              <p className="text-[11px] text-[#717182]">{caseData.createdBySide === 'lab' ? (caseData.creatorName ?? caseData.lab) : caseData.practice}</p>
            </div>

            {/* Delivery date / Created by / Received via */}
            <div>
              {/* No case-level date when dates live per service / per stage —
                  the field is left out of the header entirely. */}
              {!caseDateScope && (
                <p className={`text-[10px] uppercase tracking-wider font-semibold mb-1 ${missingDeliveryDate ? 'text-[#D4183D]' : 'text-[#A0A0B0]'}`}>Delivery Date</p>
              )}
              {caseDateScope ? null : (
              <input
                type="date"
                value={toIsoDate(deliveryDate)}
                onChange={(e) => {
                  const next = fromIsoDate(e.target.value);
                  // With CareStack on, a real change is a due-date change: capture
                  // the reason and mirror it (note + email) before committing.
                  if (csEnabled && next && next !== deliveryDate) { setDueDateModal({ previous: deliveryDate, next }); return; }
                  ownDateEdit.current = true;
                  setDeliveryDate(next);
                  onDeliveryDateChange?.(next);
                }}
                className={`w-full text-xs px-2 py-1.5 rounded-md border outline-none transition-colors ${
                  missingDeliveryDate
                    ? 'border-[#FECDD3] bg-[#FFF1F2] focus:border-[#D4183D]'
                    : 'border-[#E0E0E6] focus:border-[#4D8EF7] focus:ring-2 focus:ring-[#4D8EF7]/20'
                }`}
              />
              )}
              {/* CareStack appointment — status (with the linked date/time)
                  opens the CareStack drawer; sits under the delivery date. */}
              {csEnabled && (
                <>
                  <p className="text-[10px] text-[#A0A0B0] mt-3">CareStack Appointment</p>
                  <button
                    onClick={() => setCsDrawerOpen(true)}
                    title="Open the CareStack integration for this case (mapping, appointment, sync log)"
                    className={`mt-1 inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-opacity hover:opacity-80 max-w-full text-left ${csMeta.cls}`}
                  >
                    <Plug className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span className="leading-snug">{summaryLabel(csRecord)}</span>
                  </button>
                  {csRecord?.appointment.state === 'linked' && csRecord.appointment.appointmentId && (
                    <p className="text-[10px] text-[#A0A0B0] mt-1">{csRecord.appointment.appointmentId}</p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Status-override banner — shown when a user advanced this case while
            requirements were still missing (reason + who/when). ── */}
      {caseData.statusOverride && (
        <div className="mx-6 mt-3 rounded-xl border border-[#FDE68A] bg-[#FFF8E1] px-4 py-3 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#B45309] flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#B45309]">
              Status override — moved to “{STATUS_MAP[caseData.statusOverride.toStatus].label}” with requirements still missing
            </p>
            <p className="text-[11px] text-[#92610A] mt-0.5 leading-relaxed">
              Reason: {caseData.statusOverride.reason}{caseData.statusOverride.notes ? ` · ${caseData.statusOverride.notes}` : ''}
            </p>
            {caseData.statusOverride.missing && caseData.statusOverride.missing.length > 0 && (
              <p className="text-[11px] text-[#92610A] mt-0.5">Missing at override: {caseData.statusOverride.missing.join(', ')}</p>
            )}
            <p className="text-[10px] text-[#A0895A] mt-1">Edited by {caseData.statusOverride.by} · {caseData.statusOverride.at}</p>
          </div>
        </div>
      )}

      {/* Files sent through Lab Link for this case (lab, from Flows). */}
      {!isClinicSide && <LabLinkCaseFiles caseId={caseData.id} />}

      {/* ── Top tab bar: Case Summary (multi-service only) + one tab per service ── */}
      {/* v2: the same segmented track as the header menu (9-Dec). */}
      <div className={v2 && !isMultiService && matchedDrafts.length === 0 ? 'hidden' : v2 ? 'mx-6 mt-3 self-start max-w-[calc(100%-3rem)] overflow-x-auto p-1 rounded-xl bg-[#F3F4F8] border border-[#E9E8F0]' : 'mx-6 mt-3 bg-white border border-[#E0E0E6] rounded-xl overflow-x-auto'}>
        <div className={v2 ? 'flex items-center gap-0.5 min-w-0' : uat ? 'flex items-center gap-5 px-3 min-h-[52px] min-w-0' : 'flex items-center px-1 min-w-0'}>
          {/* Case Summary tab — only when 2+ services exist */}
          {isMultiService && (
            <button
              onClick={() => setTopTab('summary')}
              className={v2 ? `h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap flex-shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] ${topTab === 'summary' ? 'bg-white text-[#030213] shadow-[0_1px_3px_rgba(3,2,19,0.10)]' : 'text-[#5A5568] hover:text-[#030213] hover:bg-white/70'}` : uat ? `inline-flex items-center gap-2 px-1 py-3.5 text-[13px] border-b-2 whitespace-nowrap flex-shrink-0 transition-colors ${topTab === 'summary' ? 'border-[#1B1F3B] text-[#030213]' : 'border-transparent text-[#5A5568] hover:text-[#030213]'}` : `inline-flex items-center gap-1.5 px-4 py-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${
                topTab === 'summary'
                  ? 'border-[#4D8EF7] text-[#4D8EF7]'
                  : 'border-transparent text-[#717182] hover:text-[#030213]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Case Summary
            </button>
          )}
          {/* Per-service tabs */}
          {serviceItems.map((si) => {
            const siStyle = SERVICE_ICON_COLOR[si.name] ?? { bg: '#FFF7ED', color: '#F59E0B' };
            return (
              <button
                key={si.id}
                onClick={() => setTopTab(si.id)}
                className={v2 ? `h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap flex-shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] ${topTab === si.id ? 'bg-white text-[#030213] shadow-[0_1px_3px_rgba(3,2,19,0.10)]' : 'text-[#5A5568] hover:text-[#030213] hover:bg-white/70'}` : uat ? `inline-flex items-center gap-2 px-1 py-3.5 text-[13px] border-b-2 whitespace-nowrap flex-shrink-0 transition-colors ${topTab === si.id ? 'border-[#1B1F3B] text-[#030213]' : 'border-transparent text-[#5A5568] hover:text-[#030213]'}` : `inline-flex items-center gap-1.5 px-4 py-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${
                  topTab === si.id
                    ? 'border-[#4D8EF7] text-[#4D8EF7]'
                    : 'border-transparent text-[#717182] hover:text-[#030213]'
                }`}
              >
                <div
                  className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: siStyle.bg }}
                >
                  <span className="text-[8px] font-bold leading-none" style={{ color: siStyle.color }}>
                    {si.name.charAt(0)}
                  </span>
                </div>
                {si.name}
              </button>
            );
          })}
          {/* Drafts tab: shown when a draft prescription is linked to this case */}
          {matchedDrafts.length > 0 && (
            <button
              onClick={() => setTopTab('__drafts')}
              className={v2 ? `h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap flex-shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] ${topTab === '__drafts' ? 'bg-white text-[#030213] shadow-[0_1px_3px_rgba(3,2,19,0.10)]' : 'text-[#5A5568] hover:text-[#030213] hover:bg-white/70'}` : `inline-flex items-center gap-1.5 px-4 py-3.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${
                topTab === '__drafts'
                  ? 'border-[#F59E0B] text-[#A16207]'
                  : 'border-transparent text-[#717182] hover:text-[#030213]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Drafts ({matchedDrafts.length})
            </button>
          )}
          {uat && <span className="ml-auto pr-1 text-xs text-[#6A6A7A] whitespace-nowrap">Updated: {caseData.updatedAt}</span>}
        </div>
      </div>

      {/* ── Body: Case Summary cards OR per-service detail ── */}
      {topTab === 'summary' ? (
        /* Case Summary — one card per service, no sidebar */
        <div className={uat ? 'mt-3 mx-6 mb-6 flex-1 space-y-4' : 'mt-3 mx-6 mb-6 flex-1 overflow-y-auto space-y-4'}>
          <CaseSummaryOverview
            serviceItems={serviceItems}
            caseData={caseData}
            onSelectService={(id) => setTopTab(id)}
            onOpenTimeline={() => setTimelineOpen(true)}
            onMarkReceived={canMarkReceived ? (si) => setReceivedModal({ label: si.name }) : undefined}
            canReceive={canMarkReceived}
            drafts={matchedDrafts}
            onOpenDraft={onOpenDraftCase}
            readOnlyStatus={viewerPortal === 'clinic'}
            v2={v2}
          />
        </div>
      ) : topTab === '__drafts' ? (
        /* Drafts: one row per linked draft prescription */
        <div className="mt-3 mx-6 mb-6 flex-1 overflow-y-auto">
          <div className="bg-white border border-[#E0E0E6] rounded-xl divide-y divide-[#F0EFF6] overflow-hidden">
            {matchedDrafts.map(d => (
              <button
                key={d.id}
                onClick={() => onOpenDraftCase?.(d.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC] transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 px-2 py-px rounded-full text-[10px] font-medium border bg-[#FFF8E1] text-[#A16207] border-[#FDE68A] whitespace-nowrap">
                  <Pencil className="w-2.5 h-2.5" />
                  Draft - New Stage
                </span>
                <span className="text-xs font-bold text-[#030213]">{d.id}</span>
                <span className="text-xs text-[#5A5568] flex-1 min-w-0 truncate">
                  {d.serviceName} · {d.stages.map(st => `${st}${d.dates[st] ? ` (${d.dates[st]})` : ''}`).join(', ')}
                </span>
                <span className="text-[11px] text-[#A0A0B0] whitespace-nowrap">Created {d.createdAt}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#4D8EF7] flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        // Per-service view — find the matching ServiceItem and render its detail
        (() => {
          const activeSi = serviceItems.find(si => si.id === topTab);
          return activeSi
            ? <ServiceDetailView
                service={activeSi}
                caseData={caseData}
                onOpenNotes={() => setNotesOpen(true)}
                onOpenFullView={() => setFullViewOpen(true)}
                onMarkReceived={(label) => setReceivedModal({ label })}
                canReceive={canMarkReceived}
                shipment={csRecord?.shipment}
                dispatch={dispatchRecord}
                canEditDispatch={viewerPortal === 'clinic'}
                canEditShipment={viewerPortal === 'lab'}
                currentUser={currentUser}
                v2={v2}
              />
            : null;
        })()
      )}

      </div>
      {v2 && quickActions}
      {v2 && completenessBar}
      </div>
      {/* Room under the page so the floating completeness bar never covers the last content. */}
      {v2 && <div aria-hidden className="h-20 flex-shrink-0" />}

      {/* Conversation side drawer — portalled so it covers the full viewport
          (over the top bar + sidebar), same right-slide pattern as elsewhere. */}
      {threadOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[100] flex">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setThreadOpen(false)} />
          <div className="relative md:ml-auto flex flex-col bg-white shadow-2xl w-full md:w-[55%] md:max-w-[680px] h-full animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6] flex-shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#EEF4FF] flex items-center justify-center flex-shrink-0"><MessageSquare className="w-4 h-4 text-[#4D8EF7]" /></div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#030213] truncate">Conversation hub</h3>
                  <p className="text-[11px] text-[#717182] truncate">{caseData.id} · {caseData.dentist}</p>
                </div>
              </div>
              <button onClick={() => setThreadOpen(false)} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 min-h-0 bg-[#FAFBFC] p-4 flex flex-col">
              <ConversationPanel
                caseData={caseData}
                replied={replyReceived}
                onMarkReceived={markReplyReceived}
                pendingOutbound={pendingOutbound}
                initialReview={searchParams.get('review') === '1'}
                initialTab={(() => {
                  // ?channel=whatsapp|email|ai opens the hub straight on that
                  // tab — the WhatsApp walkthrough deep-links to the WhatsApp
                  // thread, where the automation replay lives.
                  const ch = searchParams.get('channel');
                  return ch === 'whatsapp' || ch === 'email' || ch === 'ai' ? ch : 'latest';
                })()}
              />
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* The lab's private record for this dentist. Opens on its own when a
          WhatsApp send has no number to go to; saving one retries that send,
          so the user lands back where they were trying to get to. */}
      <PrivateInformationModal
        isOpen={privateInfoOpen}
        dentist={caseData.dentist}
        focusField={blockedChannel === 'email' ? 'email' : 'phone'}
        onClose={() => setPrivateInfoOpen(false)}
        onSaved={(info) => {
          if (blockedChannel === 'email') { if (info.email) sendMissingInfoEmail(true); }
          else if (info.phone) sendMissingInfoWhatsApp();
        }}
      />

      {/* CareStack side drawer — mapping status, the CareStack appointment and
          the sync log. Opened from the "CareStack" button in the header. */}
      {csEnabled && (
        <SideDrawer
          open={csDrawerOpen}
          onClose={() => setCsDrawerOpen(false)}
          title="CareStack Appointment"
          subtitle={`${caseData.id} · ${summaryLabel(csRecord)} · enabled by Smile Genius Group`}
          icon={<Plug className="w-4 h-4 text-[#0F766E]" />}
          iconBg="bg-[#ECFEFF]"
        >
          <CareStackCaseSection
            variant="drawer"
            caseData={csCase}
            onRequestShipmentDetails={() => { setCsDrawerOpen(false); onRequestShipmentDetails?.(); }}
            onMarkReceived={canMarkReceived ? () => { setCsDrawerOpen(false); setReceivedModal({}); } : undefined}
            currentUser={currentUser}
          />
        </SideDrawer>
      )}

      {/* Related cases side drawer — both sides of a rescan pair. Opened from
          the relationship pill in the header. */}
      {relationship !== 'none' && (
        <SideDrawer
          open={relatedDrawerOpen}
          onClose={() => setRelatedDrawerOpen(false)}
          title="Related cases"
          subtitle={`${caseData.id} · ${caseData.patientName}`}
          icon={<GitBranch className="w-4 h-4 text-[#7C3AED]" />}
          iconBg="bg-[#F3EEFF]"
        >
          <RelatedCasesCard
            caseId={caseData.id}
            onOpenCase={(id) => { setRelatedDrawerOpen(false); onOpenRelatedCase?.(id); }}
          />
        </SideDrawer>
      )}

      {/* Lab Notes modal */}
      {notesOpen && (
        <LabNotesModal
          onClose={() => { setNotesOpen(false); setNotesExpanded(false); }}
          expanded={notesExpanded}
          onToggleExpand={() => setNotesExpanded((v) => !v)}
        />
      )}

      {/* Full-view overlay — expanded 3D viewer + order form + teeth chart */}
      {fullViewOpen && (
        <FullViewModal
          caseData={caseData}
          onClose={() => setFullViewOpen(false)}
          onOpenNotes={() => setNotesOpen(true)}
        />
      )}

      {/* 10-Dec (user): v2 opens the latest Dental Order Form (the A4 sheet, the lab's Settings › Order Form look). */}
      {orderFormOpen && (v2
        ? <Suspense fallback={null}><OrderFormFullView model={portalOrderFormModel(caseData, LAB_POSTAL_ADDRESSES[caseData.lab ?? 'Smile Genius Lab'] ?? '—')} onClose={() => setOrderFormOpen(false)} /></Suspense>
        : <OrderFormModal caseData={caseData} onClose={() => setOrderFormOpen(false)} />)}

      {/* Case Timeline modal — opens from the compact pill in the identity card */}
      {timelineOpen && (
        <CaseTimelineModal caseData={caseData} onClose={() => setTimelineOpen(false)} />
      )}

      {/* CareStack — due-date change: reason → record → note (if linked) → email.
          Cancel leaves the date untouched (the input re-renders from state). */}
      {dueDateModal && (
        <DueDateChangeModal
          previous={dueDateModal.previous}
          next={dueDateModal.next}
          onCancel={() => setDueDateModal(null)}
          onConfirm={(reason) => {
            const { previous, next } = dueDateModal;
            ownDateEdit.current = true;
            setDeliveryDate(next);
            onDeliveryDateChange?.(next);
            recordDueDateChange({ ...csCase, requestedDelivery: next }, { previous: previous || null, next, reason }, currentUser);
            setDueDateModal(null);
            toast.success(`Due date updated to ${next} — practice notified`);
          }}
        />
      )}

      {/* Mark as Received — confirm receipt, then the case moves to Delivered. */}
      {receivedModal && (
        <ReceivedModal
          caseId={caseData.id}
          patientName={caseData.patientName}
          serviceLabel={receivedModal.label}
          currentUser={currentUser}
          onClose={() => setReceivedModal(null)}
          onConfirm={({ receivedAt, notes }) => {
            if (csEnabled) recordReceipt(csCase, { receivedAt, receivedBy: currentUser, notes });
            onSetStatus?.('delivered');
            setReceivedModal(null);
            toast.success(`${caseData.id} marked as received`);
          }}
        />
      )}

      {/* Rescan decision — the user's call, never the system's. */}
      {rescanDecisionOpen && rescanMatches.length > 0 && (
        <RescanDecisionModal
          matches={rescanMatches}
          onClose={() => setRescanDecisionOpen(false)}
          onContinueAsNew={() => { setRescanDecisionOpen(false); setRescanDismissed(true); toast.info(`${caseData.id} kept as a new case`); }}
          onMarkAsRescan={(match) => {
            markAsRescan({
              rescanId: caseData.id,
              originalId: match.case.id,
              score: match.score,
              by: caseData.dentist,
            });
            setRescanDecisionOpen(false);
            toast.success(`${caseData.id} linked as a rescan of ${match.case.id}`);
          }}
        />
      )}
    </div>
  );
}
