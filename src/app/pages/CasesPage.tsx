import React, { useState, useMemo, useEffect, useRef } from 'react';
import CaseDetailPage, { OrderFormModal, ServiceItem } from './CaseDetailPage';
import {
  Plus,
  Download,
  Eye,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronsUpDown,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  Printer,
  AlertTriangle,
  RefreshCw,
  Settings2,
  X,
  Grid3x3,
  List,
  Filter,
  MoreHorizontal,
  Check,
  Mail,
  PenLine,
  Archive,
  ArchiveRestore,
  Lock,
  Sparkles,
  Copy,
  GitBranch,
  MessageCircle,
  CalendarRange,
  Info,
  Layers,
} from 'lucide-react';
import Button from '../components/Button';
import ModalPortal from '../components/ModalPortal';
import { ScoreBadge } from '../components/ScoreBadge';
import SearchInput from '../components/SearchInput';
import SortDropdown from '../components/SortDropdown';
import Pagination from '../components/Pagination';
import FilterDrawer from '../components/FilterDrawer';
import ScannerExpiryNotice from '../components/ScannerExpiryNotice';
import CreatedByIcon from '../components/CreatedByIcon';
import { AiReviewTag } from '../components/AiReviewNotice';
import { SCANNER_SYNC_COPY, scannerSyncUnsupported, caseCreatedBy, needsReview, statusReach, type CreatedSide, type StatusReach, type ViewerPortal } from '../data/caseProvenance';
import { useScannerConnections } from '../data/scannerConnections';
import { useUatLook } from '../uat/UatLook';
import FilesToMatchPill from '../labLink/FilesToMatchPill';
import { TotalCard, UatButton } from '../uat/ui';
import { CASE_PRESETS, CasePreset, daysAgo } from '../uat/casePresets';
import { getCreatedCases, useCreatedCases } from '../data/createdCases';
import { isDentureService, stageRowsFor, findFollowUpMatch, nextStageRow, useStageAppends, type StageRow } from '../data/dentureStages';
import { StageStatusCell } from '../components/DentureStages';
import { hasEmailReply, hasWhatsAppReply, useCaseCommunications } from '../data/caseCommunications';
import {
  RescanLink, originalIdOf, relatedIdsOf, relationshipOf, rescanIdsOf, useRescanLinks,
} from '../data/rescanDetection';
import { useToast } from '../context/ToastContext';
import { useCaseScoring } from '../context/CaseScoringContext';
import {
  CaseCareStackSummary, DueDateChange, ensureCaseValidation, formatStamp, hasReceipt, hasShipment, latestDueDateChange, recordAcceptance, recordReceipt,
  summariseCase, useAllCaseCareStack, useCareStackEnabled, useDueDateChanges,
} from '../data/carestack';
import CareStackAppointmentCell from '../components/carestack/CareStackAppointmentCell';
import { PrintLabelsModal } from '../components/DispatchLabel';
import { offlineLabStatusFor } from '../components/OfflineLabNotice';
import ShipmentDetailsModal from '../components/carestack/ShipmentDetailsModal';
import AddAppointmentModal from '../components/carestack/AddAppointmentModal';
import AppointmentNotRequiredModal from '../components/carestack/AppointmentNotRequiredModal';
import { EMAIL_REPLY_DEMO_CASE_ID, useEmailReplyDemo, replyActionFor, replyNeedsAction, replyActionLabel, mergeEmailReplyDemo } from '../data/emailReplyDemo';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CaseStatus =
  | 'draft'
  | 'new'
  | 'sent-for-review'
  | 'ready-for-dispatch'
  | 'submitted'
  | 'in-production'
  | 'quality-check'
  | 'shipped'
  | 'delivered'
  | 'refinement'
  | 'on-hold'
  | 'completed';

export type Scanner = 'iTero' | '3Shape' | 'Medit' | 'Carestream';

// How the case data physically reached the clinic.
//   scanner — captured by a chairside intra-oral scanner
//   email   — auto-fetched from the practice inbox with a prescription PDF
//   manual  — typed by a clinic user (optionally from an uploaded prescription)
export type CaseSource = 'scanner' | 'email' | 'manual' | 'post';

// Metadata for an email-sourced case. Surfaces on the case detail header AND
// in the preview pane when the user opens the case-creation full-screen view.
export interface EmailPrescription {
  fromName: string;
  fromEmail: string;
  subject: string;
  receivedAt: string;        // human-readable, e.g. "2 hr ago" or "12-Jun-2026 09:14"
  attachmentName: string;    // prescription file name
  bodyPreview: string;       // 1-2 sentence excerpt of the email body
}

/**
 * How a case should open. The portal shell turns this into the URL, so a row
 * action can land on the Conversation hub's WhatsApp thread rather than just
 * the case.
 */
export interface OpenCaseOptions {
  conversation?: 'whatsapp' | 'email';
}

export interface Case {
  id: string;
  patientName: string;
  practice: string;
  dentist: string;
  // Lab/supplier where the case was sent for manufacturing.
  lab: string;
  services: string[];
  serviceItems: ServiceItem[];
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  requestedDelivery: string | null;
  hasAlert: boolean;
  scanner: Scanner;
  // Where this case came from. Drives the leftmost source icon and (for
  // email) the prescription preview pane shown during case creation.
  source: CaseSource;
  emailPrescription?: EmailPrescription;
  // Demo seed: the dentist has already replied to the missing-info email and the
  // missing items were fetched from that reply (the case opens showing the
  // "score updated" confirmation). Orthogonal to status.
  emailReplyReceived?: boolean;
  // Demo seed: the dentist answered on WhatsApp. Live replies are recorded in
  // data/caseCommunications instead — the list flags either.
  whatsappReplyReceived?: boolean;
  // Recorded when a user changes the status while requirements are still missing
  // (proceeding without waiting for the dentist). Surfaced on the case as the
  // override reason + who edited it.
  statusOverride?: StatusOverride;
  // Archived cases are hidden from the main list and surfaced only under the
  // "View Archived" toggle. Orthogonal to lifecycle `status`, so any case
  // (draft, in-production, completed…) can be archived and later restored.
  archived?: boolean;
  // Demo seed (lab only): opening this case always surfaces the plan-limit
  // upgrade paywall, regardless of how many cases have been viewed. Used to
  // showcase the upgrade popup as the first received case in the lab portal.
  forceUpgrade?: boolean;
  // Scanner-supplied identifiers, when the integration provides them. Used as
  // SUPPORTING signals by rescan detection (data/rescanDetection.ts) — most
  // cases have neither, which is why they never affect the confidence score.
  scannerPatientId?: string;
  scannerCaseRef?: string;
  // The user who submitted it through Quick Create. Seed cases derive their
  // creator from the source instead (data/caseProvenance.ts).
  createdBy?: string;
  // Which side created it, when known (Quick Create stamps it). Otherwise
  // derived from the source — see caseCreatedBy.
  createdBySide?: CreatedSide;
  // When the scan was taken on the scanner, if the integration supplies it.
  // The clinic list's "Scanner Creation Date" falls back to Created On.
  scannerCreatedAt?: string;
}

type ViewMode = 'table' | 'grid';
type SortColumn = 'createdAt' | 'updatedAt' | null;
type SortDir = 'asc' | 'desc';

// ─── Mock Data ────────────────────────────────────────────────────────────────

const ALL_SERVICES = ['Clear Aligners', 'Night Guard', 'Retainer', 'Veneers', 'Crown', 'Bridge', 'Partial Denture', 'Full Denture'];
const PRACTICES = ['Smile Genius Belfast', 'Smile Genius Birmingham 1', 'Smile Genius Birmingham 2', 'Smile Genius Manchester', 'Smile Genius London Central', 'Smile Genius Glasgow', 'Smile Genius Leeds'];
const DENTISTS = ['Dr. Anderson', 'Dr. Campbell', 'Dr. Davies', 'Dr. Murphy', 'Dr. White', 'Sophie Wilson'];
// Lab/supplier the case was sent to — pulled from the same supplier registry the rest of the app uses.
// The last two are OFFLINE labs (Low Potential / Non-participating — see
// components/OfflineLabNotice.tsx): cases naming them get the offline-lab
// notice pinned to the top of the case detail view.
const LABS = ['Smile Genius Lab', 'Kingsbridge Dental Lab', 'Patterson Dental UK', 'Eurodontic Ltd', 'Smile Ceramics Studio', 'Dentsply Sirona Lab', 'Harbour Dental Ceramics', 'Westport Denture Works'];
// STATUSES intentionally excludes 'draft' — mock generator + service items
// shouldn't randomly produce drafts; the draft-status seed cases below are
// hand-rolled and live in `draftCases`.
const STATUSES: Exclude<CaseStatus, 'draft'>[] = ['submitted', 'in-production', 'quality-check', 'shipped', 'delivered', 'refinement', 'on-hold', 'completed'];
const PATIENT_FIRST = ['James', 'Emma', 'Oliver', 'Sophia', 'William', 'Isabella', 'Benjamin', 'Mia', 'Elijah', 'Charlotte', 'Lucas', 'Amelia', 'Mason', 'Harper', 'Logan', 'Evelyn', 'Alexander', 'Abigail', 'Ethan', 'Emily', 'Daniel', 'Elizabeth', 'Michael', 'Sofia', 'Henry', 'Avery', 'Jackson', 'Ella', 'Sebastian', 'Scarlett'];
const PATIENT_LAST = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Wilson', 'Taylor', 'Anderson', 'Thomas', 'Jackson', 'White', 'Harris', 'Martin', 'Thompson', 'Young', 'Allen', 'King'];
const DATES_CREATED = ['02-Jan-2026', '15-Jan-2026', '28-Jan-2026', '03-Feb-2026', '14-Feb-2026', '22-Feb-2026', '07-Mar-2026', '17-Mar-2026', '25-Mar-2026', '01-Apr-2026', '10-Apr-2026', '18-Apr-2026', '28-Apr-2026', '05-May-2026', '12-May-2026'];
const DATES_UPDATED = ['10-Jan-2026', '20-Jan-2026', '05-Feb-2026', '18-Feb-2026', '28-Feb-2026', '10-Mar-2026', '20-Mar-2026', '30-Mar-2026', '08-Apr-2026', '17-Apr-2026', '26-Apr-2026', '07-May-2026', '14-May-2026', '17-May-2026', '18-May-2026'];
const DELIVERY_DATES = ['20-May-2026', '25-May-2026', '30-May-2026', '05-Jun-2026', '10-Jun-2026', '15-Jun-2026', '01-Jun-2026', '28-May-2026', '10-May-2026', '05-May-2026', '28-Apr-2026', '15-Apr-2026'];
const SCANNERS: Scanner[] = ['iTero', '3Shape', 'Medit', 'Carestream'];

function ScannerIcon({ scanner, size = 32 }: { scanner: Scanner; size?: number }) {
  const imgs: Record<Scanner, string> = {
    iTero:      '/scanner-itero.svg',
    '3Shape':   '/scanner-3shape.png.png',
    Medit:      '/scanner-medit.png.png',
    Carestream: '/scanner-3shape.png.png',
  };

  return (
    <span title={scanner}>
      <img src={imgs[scanner]} alt={scanner} style={{ width: size, height: size, minWidth: size }} className="flex-shrink-0 rounded-full object-cover" />
    </span>
  );
}

// Leftmost-column source indicator. Cases captured by a chairside scanner
// fall back to the brand-specific ScannerIcon (the existing pattern); email
// and manual sources get a flat coloured tile so the case origin is
// immediately readable at row glance.
export function SourceIcon({ source, scanner, size = 32 }: { source: CaseSource; scanner: Scanner; size?: number }) {
  if (source === 'scanner') return <ScannerIcon scanner={scanner} size={size} />;
  if (source === 'email') {
    return (
      <span
        title="Auto-fetched from email"
        style={{ width: size, height: size, minWidth: size }}
        className="flex-shrink-0 rounded-full bg-[#EEF4FF] border border-[#C8D8FC] inline-flex items-center justify-center"
      >
        <Mail className="w-4 h-4 text-[#1565C0]" />
      </span>
    );
  }
  if (source === 'post') {
    return (
      <span
        title="Sent via post"
        style={{ width: size, height: size, minWidth: size }}
        className="flex-shrink-0 rounded-full bg-[#FFF8E1] border border-[#FDE68A] inline-flex items-center justify-center"
      >
        <Package className="w-4 h-4 text-[#A16207]" />
      </span>
    );
  }
  return (
    <span
      title="Manual entry"
      style={{ width: size, height: size, minWidth: size }}
      className="flex-shrink-0 rounded-full bg-[#F3F3F5] border border-[#E0E0E6] inline-flex items-center justify-center"
    >
      <PenLine className="w-4 h-4 text-[#5A5568]" />
    </span>
  );
}

// Short text label for a case's origin. Email cases that also carry a scanner
// export read "Email · iTero" so the row shows it arrived by email AND has
// scanner scans; scanner cases show the brand; manual shows "Manual".
export function sourceLabel(source: CaseSource, scanner: Scanner, hasScanFiles = false): string {
  if (source === 'scanner') return scanner;
  if (source === 'email')   return hasScanFiles ? `Email · ${scanner}` : 'Email';
  if (source === 'post')    return 'Post';
  return 'Manual';
}

// Case completeness score badge lives in a shared component so the list, the
// case detail and the QuickCreate draft screen all render the score identically.

function pick<T>(arr: T[], i: number): T { return arr[i % arr.length]; }

// Randomised bulk of the demo list. `mockCases` below prepends the
// purpose-built rescan pairs to these.
const generatedCases: Case[] = Array.from({ length: 50 }, (_, i) => {
  const firstName   = pick(PATIENT_FIRST, i * 3 + 1);
  const lastName    = pick(PATIENT_LAST,  i * 7 + 2);
  const statusIndex = (i * 11 + 3) % STATUSES.length;
  const hasDelivery = i % 4 !== 3;
  const deliveryIndex = i % DELIVERY_DATES.length;
  const primaryDelivery = hasDelivery ? DELIVERY_DATES[deliveryIndex] : null;
  const primarySvc  = ALL_SERVICES[(i * 7) % ALL_SERVICES.length];

  // Build typed ServiceItem list — ~20 % get 3 services, ~30% get 2, rest 1.
  const phases = primarySvc === 'Clear Aligners' ? [
    {
      label: 'Phase 1',
      status: (statusIndex >= 4 ? 'received' : statusIndex >= 2 ? 'completed' : 'in-progress') as 'received' | 'completed' | 'in-progress' | 'pending',
      deliveryDate: DELIVERY_DATES[deliveryIndex],
    },
    {
      label: 'Phase 2',
      status: (statusIndex >= 5 ? 'received' : statusIndex >= 4 ? 'in-progress' : 'pending') as 'received' | 'completed' | 'in-progress' | 'pending',
      deliveryDate: DELIVERY_DATES[(deliveryIndex + 3) % DELIVERY_DATES.length],
    },
  ] : undefined;

  // ── Per-service prescription mock — deterministic, seeded off an integer so
  // every render produces the same values for the same service slot. Surfaces
  // in the per-service Details tab and the Case Summary cards.
  const FDI_POOL = [11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28,31,32,33,34,35,36,37,38,41,42,43,44,45,46,47,48];
  const MATERIALS = ['Zirconia', 'PFM', 'E.max', 'Composite', 'Cobalt Chrome'];
  const SHADES    = ['A1', 'A2', 'A3', 'B1', 'C2'];
  const ORDER_TYPES = ['NHS', 'Private'];
  function svcExtras(seed: number) {
    // Pick 2-6 FDI teeth deterministically — stride through the pool.
    const teethCount = 2 + (seed % 5);
    const start = (seed * 7) % FDI_POOL.length;
    const stride = 1 + (seed % 4);
    const fdi: number[] = [];
    const seen = new Set<number>();
    for (let k = 0; k < teethCount; k++) {
      const idx = (start + k * stride) % FDI_POOL.length;
      const tooth = FDI_POOL[idx];
      if (!seen.has(tooth)) { fdi.push(tooth); seen.add(tooth); }
    }
    return {
      fdi: fdi.sort((a, b) => a - b),
      material: MATERIALS[seed % MATERIALS.length],
      shade:    SHADES[seed % SHADES.length],
      orderType: ORDER_TYPES[seed % ORDER_TYPES.length],
      instructions: seed % 3 === 0
        ? 'Match adjacent tooth shade exactly. Patient sensitive to nickel.'
        : undefined,
      scanFileCount:   seed % 5,
      attachmentCount: (seed + 2) % 4,
    };
  }

  const s1: ServiceItem = {
    id: `${i}-s1`,
    name: primarySvc,
    status: STATUSES[statusIndex],
    deliveryDate: primaryDelivery,
    phases,
    ...svcExtras(i),
  };

  const serviceItems: ServiceItem[] = i % 5 === 0
    ? [
        s1,
        {
          id: `${i}-s2`,
          name: ALL_SERVICES[(i * 3 + 2) % ALL_SERVICES.length],
          status: STATUSES[(statusIndex + 3) % STATUSES.length],
          deliveryDate: DELIVERY_DATES[(deliveryIndex + 2) % DELIVERY_DATES.length],
          ...svcExtras(i * 3 + 2),
        },
        {
          id: `${i}-s3`,
          name: ALL_SERVICES[(i * 5 + 4) % ALL_SERVICES.length],
          status: STATUSES[(statusIndex + 5) % STATUSES.length],
          deliveryDate: DELIVERY_DATES[(deliveryIndex + 4) % DELIVERY_DATES.length],
          ...svcExtras(i * 5 + 4),
        },
      ]
    : i % 3 === 0
      ? [
          s1,
          {
            id: `${i}-s2`,
            name: ALL_SERVICES[(i * 3 + 2) % ALL_SERVICES.length],
            status: STATUSES[(statusIndex + 3) % STATUSES.length],
            deliveryDate: DELIVERY_DATES[(deliveryIndex + 2) % DELIVERY_DATES.length],
            ...svcExtras(i * 3 + 2),
          },
        ]
      : [s1];

  const services = serviceItems.map(si => si.name);

  return {
    id: `CASE-${String(i + 1).padStart(3, '0')}`,
    patientName: `${firstName} ${lastName}`,
    practice: pick(PRACTICES, i * 2 + 1),
    dentist: pick(DENTISTS, i * 3 + 2),
    lab: pick(LABS, i * 5 + 1),
    services,
    serviceItems,
    status: STATUSES[statusIndex],
    createdAt: pick(DATES_CREATED, i * 2),
    updatedAt: pick(DATES_UPDATED, i * 3 + 1),
    requestedDelivery: primaryDelivery,
    hasAlert: i % 7 === 0,
    scanner: SCANNERS[i % SCANNERS.length],
    source: 'scanner',
  };
});

// ── Rescan demo cases ───────────────────────────────────────────────────────
// The randomised mock cases above never coincidentally share a patient,
// clinic, dentist, lab AND service, so rescan detection would have nothing to
// find. These four are purpose-built pairs, dated around the list's demo
// "today" (19-May-2026) and inside the 14-day lookback:
//   • RS-2001 / RS-2002 — already linked, so Related Cases, the relationship
//     pills, the timeline entries and the Rescan filter all have data.
//   • RS-2003 / RS-2004 — an unlinked 100% match, so Case Details shows the
//     live recommendation and the user can make the decision themselves.
// Both rescans carry more scan files than their original ("Scan file changed").
// Clinic, dentist and lab are deliberately drawn from the values the CREATION
// form's pickers offer (Smile Genius Manchester / Dr. Webb, and a supplier the
// clinic portal can pick), so a case built in Quick Create can actually reach
// the matching gate — one pair per portal:
//   • RS-2001/2002 → lab "Smile Genius Lab", matched by LAB-portal creations
//   • RS-2003/2004 → lab "Henry Schein", matched by CLINIC-portal creations
export const rescanDemoCases: Case[] = [
  {
    id: 'CASE-RS-2001',
    patientName: 'Isabella Hughes',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'rs2001-s1', name: 'Crown', status: 'refinement', deliveryDate: '22-May-2026',
      fdi: [16], material: 'Zirconia', shade: 'A2', orderType: 'Private',
      instructions: 'Full contour crown UR6. Check occlusal clearance.',
      scanFileCount: 4, attachmentCount: 1,
    }],
    status: 'refinement',
    createdAt: '06-May-2026',
    updatedAt: '14-May-2026',
    requestedDelivery: '22-May-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
    scannerPatientId: 'ITR-88213',
    scannerCaseRef: 'ITR-CASE-55120',
  },
  {
    id: 'CASE-RS-2002',
    patientName: 'Isabella Hughes',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'rs2002-s1', name: 'Crown', status: 'in-production', deliveryDate: '28-May-2026',
      fdi: [16], material: 'Zirconia', shade: 'A2', orderType: 'Private',
      instructions: 'Re-scan after margin correction. Same shade as original order.',
      scanFileCount: 6, attachmentCount: 1,
    }],
    status: 'in-production',
    createdAt: '14-May-2026',
    updatedAt: '18-May-2026',
    requestedDelivery: '28-May-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
    scannerPatientId: 'ITR-88213',
    scannerCaseRef: 'ITR-CASE-55984',
  },
  {
    id: 'CASE-RS-2003',
    patientName: 'Marcus Reed',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Henry Schein',
    services: ['Night Guard'],
    serviceItems: [{
      id: 'rs2003-s1', name: 'Night Guard', status: 'quality-check', deliveryDate: '26-May-2026',
      fdi: [36, 37], material: 'Acrylic', shade: 'Clear', orderType: 'Private',
      instructions: 'Hard/soft night guard, lower left quadrant.',
      scanFileCount: 3, attachmentCount: 1,
    }],
    status: 'quality-check',
    createdAt: '11-May-2026',
    updatedAt: '16-May-2026',
    requestedDelivery: '26-May-2026',
    hasAlert: false,
    scanner: '3Shape',
    source: 'scanner',
    scannerPatientId: '3SH-40551',
    scannerCaseRef: '3SH-REF-77310',
  },
  {
    id: 'CASE-RS-2004',
    patientName: 'Marcus Reed',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Henry Schein',
    services: ['Night Guard'],
    serviceItems: [{
      id: 'rs2004-s1', name: 'Night Guard', status: 'submitted', deliveryDate: '30-May-2026',
      fdi: [36, 37], material: 'Acrylic', shade: 'Clear', orderType: 'Private',
      instructions: 'Patient returned — impression distorted, new scan taken.',
      scanFileCount: 5, attachmentCount: 0,
    }],
    status: 'submitted',
    createdAt: '18-May-2026',
    updatedAt: '18-May-2026',
    requestedDelivery: '30-May-2026',
    hasAlert: false,
    scanner: '3Shape',
    source: 'scanner',
    scannerPatientId: '3SH-40551',
    scannerCaseRef: '3SH-REF-78002',
  },
];

// ── Denture stage demo cases (Oct-2026 round) ───────────────────────────────
// A denture has no service-level delivery date: each stage is dated on its own
// and listed under the service. DN-3001 is the case the follow-up draft
// CASE-DRAFT-DN1 (same patient / practice / dentist / Partial Denture) is
// appended to; DN-3002 is the multi-service example (denture + crown, the
// crown keeping its own service-level date). Practice + dentist come from the
// creation pickers' values so Quick Create can match them.
export const dentureDemoCases: Case[] = [
  {
    id: 'CASE-DN-3001',
    patientName: 'John Smith',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Partial Denture'],
    serviceItems: [{
      id: 'dn3001-s1', name: 'Partial Denture', status: 'in-production', deliveryDate: null,
      fdi: [14, 15, 16, 24, 25, 26], material: 'Acrylic', shade: 'A2', orderType: 'Private',
      instructions: 'Upper partial denture, acrylic base. Clasp on UR7 and UL7.',
      scanFileCount: 2, attachmentCount: 1,
      stages: ['Special Tray', 'Bite Registration', 'Try In'],
      stageOrders: [{
        id: 'so-1',
        stages: ['Special Tray', 'Bite Registration', 'Try In'],
        status: 'in-production',
        deliveryDate: '01-Jul-2026',
        createdAt: '29-Jun-2026',
        stageDates: { 'Special Tray': '01-Jul-2026', 'Bite Registration': '06-Jul-2026', 'Try In': '13-Jul-2026' },
        stageStatuses: { 'Special Tray': 'completed', 'Bite Registration': 'completed', 'Try In': 'in-production' },
      }],
    }],
    status: 'in-production',
    createdAt: '29-Jun-2026',
    updatedAt: '30-Jun-2026',
    requestedDelivery: '13-Jul-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
  },
  {
    id: 'CASE-DN-3002',
    patientName: 'Amira Khan',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Partial Denture', 'Crown'],
    serviceItems: [
      {
        id: 'dn3002-s1', name: 'Partial Denture', status: 'in-production', deliveryDate: null,
        fdi: [34, 35, 36, 44, 45, 46], material: 'Chrome Cobalt', shade: 'A3', orderType: 'Private',
        scanFileCount: 1, attachmentCount: 0,
        // Three separate stage orders, placed one after the other.
        stages: ['Special Tray', 'Bite Registration', 'Try In'],
        stageOrders: [
          {
            id: 'so-1', stages: ['Special Tray'], status: 'completed',
            deliveryDate: '03-Jul-2026', createdAt: '30-Jun-2026',
            stageDates: { 'Special Tray': '03-Jul-2026' },
          },
          {
            id: 'so-2', stages: ['Bite Registration'], status: 'in-production',
            deliveryDate: '10-Jul-2026', createdAt: '01-Jul-2026',
            stageDates: { 'Bite Registration': '10-Jul-2026' },
          },
          {
            id: 'so-3', stages: ['Try In'], status: 'submitted',
            deliveryDate: '24-Jul-2026', createdAt: '03-Jul-2026',
            stageDates: { 'Try In': '24-Jul-2026' },
          },
        ],
      },
      {
        id: 'dn3002-s2', name: 'Crown', status: 'submitted', deliveryDate: '17-Jul-2026',
        fdi: [11], material: 'E.max', shade: 'A3', orderType: 'Private',
        scanFileCount: 2, attachmentCount: 0,
      },
    ],
    status: 'in-production',
    createdAt: '30-Jun-2026',
    updatedAt: '03-Jul-2026',
    requestedDelivery: '10-Jul-2026',
    hasAlert: false,
    scanner: '3Shape',
    source: 'scanner',
  },
  // DN-3003: a Full Denture that arrived part-way through — Special Tray and
  // Bite Registration were done at the patient's previous lab ("Done
  // elsewhere"), so the list shows them as done with their dates and Try In
  // is the next stage.
  {
    id: 'CASE-DN-3003',
    patientName: 'Helen Brooks',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Full Denture'],
    serviceItems: [{
      id: 'dn3003-s1', name: 'Full Denture', status: 'in-production', deliveryDate: null,
      fdi: [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27], material: 'Acrylic', shade: 'A2', orderType: 'Private',
      instructions: 'Tray and bite done at the previous lab — records attached. Please continue from try-in.',
      scanFileCount: 1, attachmentCount: 2,
      stages: ['Special Tray', 'Bite Registration', 'Try In', 'Finish'],
      doneElsewhere: ['Special Tray', 'Bite Registration'],
      stageOrders: [{
        id: 'so-1',
        stages: ['Special Tray', 'Bite Registration', 'Try In', 'Finish'],
        status: 'in-production',
        deliveryDate: '08-Jul-2026',
        createdAt: '30-Jun-2026',
        stageDates: { 'Special Tray': '12-May-2026', 'Bite Registration': '02-Jun-2026', 'Try In': '08-Jul-2026', Finish: '22-Jul-2026' },
        stageStatuses: { 'Try In': 'in-production', Finish: 'submitted' },
        doneElsewhere: ['Special Tray', 'Bite Registration'],
      }],
    }],
    status: 'in-production',
    createdAt: '30-Jun-2026',
    updatedAt: '01-Jul-2026',
    requestedDelivery: '08-Jul-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
  },
  // DN-3004: scenario 3 — a multi-service case whose Partial Denture stages
  // were all ordered here and are Completed. A scanner-created follow-up draft
  // (CASE-DRAFT-DN3, Finish) matches it, and so do its earlier stages.
  {
    id: 'CASE-DN-3004',
    patientName: 'Priya Shah',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Partial Denture', 'Crown'],
    serviceItems: [
      {
        id: 'dn3004-s1', name: 'Partial Denture', status: 'in-production', deliveryDate: null,
        fdi: [14, 15, 16, 24, 25, 26], material: 'Chrome Cobalt', shade: 'A2', orderType: 'Private',
        scanFileCount: 1, attachmentCount: 0,
        stages: ['Special Tray', 'Bite Registration', 'Try In'],
        stageOrders: [{
          id: 'so-1',
          stages: ['Special Tray', 'Bite Registration', 'Try In'],
          status: 'completed',
          deliveryDate: '13-Jul-2026',
          createdAt: '30-Jun-2026',
          stageDates: { 'Special Tray': '01-Jul-2026', 'Bite Registration': '06-Jul-2026', 'Try In': '13-Jul-2026' },
          stageStatuses: { 'Special Tray': 'completed', 'Bite Registration': 'completed', 'Try In': 'completed' },
        }],
      },
      {
        id: 'dn3004-s2', name: 'Crown', status: 'submitted', deliveryDate: '20-Jul-2026',
        fdi: [21], material: 'E.max', shade: 'A2', orderType: 'Private',
        scanFileCount: 1, attachmentCount: 0,
      },
    ],
    status: 'in-production',
    createdAt: '30-Jun-2026',
    updatedAt: '13-Jul-2026',
    requestedDelivery: '13-Jul-2026',
    hasAlert: false,
    scanner: '3Shape',
    source: 'scanner',
  },
  // DN-3005: scenario 4 — a multi-service case where the earlier stages were
  // done at the patient's previous lab ("Done elsewhere"). A scanner-created
  // follow-up draft (CASE-DRAFT-DN4, Finish) matches the case, not those stages.
  {
    id: 'CASE-DN-3005',
    patientName: 'Daniel Ortiz',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Full Denture', 'Night Guard'],
    serviceItems: [
      {
        id: 'dn3005-s1', name: 'Full Denture', status: 'in-production', deliveryDate: null,
        fdi: [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27], material: 'Acrylic', shade: 'A3', orderType: 'Private',
        instructions: 'Tray and bite done at the previous lab — records attached.',
        scanFileCount: 1, attachmentCount: 1,
        stages: ['Special Tray', 'Bite Registration', 'Try In'],
        doneElsewhere: ['Special Tray', 'Bite Registration'],
        stageOrders: [{
          id: 'so-1',
          stages: ['Special Tray', 'Bite Registration', 'Try In'],
          status: 'in-production',
          deliveryDate: '15-Jul-2026',
          createdAt: '30-Jun-2026',
          stageDates: { 'Special Tray': '14-May-2026', 'Bite Registration': '04-Jun-2026', 'Try In': '15-Jul-2026' },
          stageStatuses: { 'Try In': 'in-production' },
          doneElsewhere: ['Special Tray', 'Bite Registration'],
        }],
      },
      {
        id: 'dn3005-s2', name: 'Night Guard', status: 'submitted', deliveryDate: '22-Jul-2026',
        fdi: [16, 17, 26, 27, 36, 37, 46, 47], material: 'Soft EVA', shade: 'Clear', orderType: 'Private',
        scanFileCount: 1, attachmentCount: 0,
      },
    ],
    status: 'in-production',
    createdAt: '30-Jun-2026',
    updatedAt: '02-Jul-2026',
    requestedDelivery: '15-Jul-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
  },
];

export const mockCases: Case[] = [...dentureDemoCases, ...rescanDemoCases, ...generatedCases];

// ── Upgrade-paywall demo case (lab only) ────────────────────────────────────
// A freshly received case that always triggers the plan-limit upgrade popup
// when opened. Dated today so it sorts to the very top of the lab list under
// the default "created-newest" order — the first case a viewer clicks.
export const upgradeDemoCase: Case = {
  id: 'CASE-RX-1042',
  patientName: 'Grace Bennett',
  practice: 'Smile Genius London Central',
  dentist: 'Dr. White',
  lab: 'Smile Genius Lab',
  services: ['Crown'],
  serviceItems: [{
    id: 'rx1042-s1',
    name: 'Crown',
    status: 'submitted',
    deliveryDate: null,
    fdi: [26],
    material: 'E.max',
    shade: 'A2',
    orderType: 'Private',
    instructions: 'Single crown UL6. Match shade A2 to adjacent.',
    scanFileCount: 2,
    attachmentCount: 1,
  }],
  status: 'submitted',
  createdAt: '29-Jun-2026',
  updatedAt: '29-Jun-2026',
  requestedDelivery: '10-Jul-2026',
  hasAlert: false,
  scanner: 'iTero',
  source: 'scanner',
  forceUpgrade: true,
};

// ── Email + manual draft cases ───────────────────────────────────────────────
// Sit at the top of the list (most recent first) so the inbox-fetched cases
// surface immediately. Each carries enough prescription metadata to power the
// left preview pane in the case-creation full-screen view.
// Exported so the routing layer can look up a draft by id when the user
// clicks one — the URL becomes /clinic/cases/quick-new/CASE-DRAFT-001 and
// QuickCreateCasePage prefills from the matching entry.
export const draftCases: Case[] = [
  {
    id: 'CASE-DRAFT-001',
    patientName: 'Lauren Hughes',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Murphy',
    lab: 'S4S London',
    services: ['Night Guard'],
    serviceItems: [{
      id: 'd1-s1',
      name: 'Night Guard',
      status: 'submitted',
      deliveryDate: null,
      fdi: [16, 17, 26, 27, 36, 37, 46, 47],
      material: 'Soft EVA',
      shade: 'Clear',
      orderType: 'Private',
      instructions: 'Upper soft splint, 2mm. Patient grinds.',
      scanFileCount: 0,
      attachmentCount: 1,
    }],
    status: 'draft',
    createdAt: '12-Jun-2026',
    updatedAt: '12-Jun-2026',
    requestedDelivery: '26-Jun-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'email',
    emailPrescription: {
      fromName: 'Dr. Murphy',
      fromEmail: 'dr.murphy@smilegenius.co.uk',
      subject: 'New Rx — Lauren Hughes — Upper Night Guard',
      receivedAt: '2 hr ago',
      attachmentName: 'Hughes_L_Rx_S4S.pdf',
      bodyPreview: 'Hi team, please find attached the prescription for Lauren Hughes — upper soft splint, 2mm. Impressions taken today, sending by courier.',
    },
  },
  {
    id: 'CASE-DRAFT-002',
    patientName: 'Ravi Patel',
    practice: 'Smile Genius Birmingham 1',
    dentist: 'Dr. Davies',
    lab: 'Kingsbridge Dental Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'd2-s1',
      name: 'Crown',
      status: 'submitted',
      deliveryDate: null,
      fdi: [16],
      material: 'Zirconia',
      shade: 'A2',
      orderType: 'Private',
      instructions: 'Single crown UR6. Match shade A2.',
      scanFileCount: 0,
      attachmentCount: 1,
    }],
    status: 'draft',
    createdAt: '12-Jun-2026',
    updatedAt: '12-Jun-2026',
    requestedDelivery: null,
    hasAlert: false,
    scanner: 'iTero',
    source: 'email',
    emailPrescription: {
      fromName: 'Reception — Birmingham 1',
      fromEmail: 'reception.b1@smilegenius.co.uk',
      subject: 'Crown Rx — Ravi Patel (UR6) — please action',
      receivedAt: '5 hr ago',
      attachmentName: 'Patel_R_Crown_Rx.pdf',
      bodyPreview: 'Forwarding Rx from Dr. Davies for Ravi Patel — zirconia crown on UR6, shade A2. Impressions in the post.',
    },
  },
  {
    id: 'CASE-DRAFT-003',
    patientName: 'Hannah Clarke',
    practice: 'Smile Genius London Central',
    dentist: 'Dr. White',
    lab: 'Smile Genius Lab',
    services: ['Clear Aligners'],
    serviceItems: [{
      id: 'd3-s1',
      name: 'Clear Aligners',
      status: 'submitted',
      deliveryDate: null,
      fdi: [11, 12, 13, 21, 22, 23, 31, 32, 33, 41, 42, 43],
      material: 'Composite',
      shade: 'Clear',
      orderType: 'Private',
      scanFileCount: 0,
      attachmentCount: 1,
    }],
    status: 'draft',
    createdAt: '11-Jun-2026',
    updatedAt: '11-Jun-2026',
    requestedDelivery: null,
    hasAlert: false,
    scanner: 'iTero',
    source: 'email',
    emailPrescription: {
      fromName: 'Dr. White',
      fromEmail: 'dr.white@smilegenius.co.uk',
      subject: 'Aligner Rx — Hannah Clarke — Phase 1',
      receivedAt: '1 day ago',
      attachmentName: 'Clarke_H_Aligners_Rx.pdf',
      bodyPreview: 'Hi lab team, attached is the aligner prescription for Hannah Clarke. Phase 1 only for now; treatment plan to follow.',
    },
  },
  {
    id: 'CASE-DRAFT-004',
    patientName: 'Tom Bennett',
    practice: 'Smile Genius Glasgow',
    dentist: 'Dr. Anderson',
    lab: 'Eurodontic Ltd',
    services: ['Retainer'],
    serviceItems: [{
      id: 'd4-s1',
      name: 'Retainer',
      status: 'submitted',
      deliveryDate: null,
      fdi: [11, 12, 13, 21, 22, 23],
      material: 'Composite',
      shade: 'Clear',
      orderType: 'NHS',
      scanFileCount: 0,
      attachmentCount: 0,
    }],
    status: 'draft',
    createdAt: '11-Jun-2026',
    updatedAt: '11-Jun-2026',
    requestedDelivery: null,
    hasAlert: false,
    scanner: 'iTero',
    source: 'manual',
    // Keyed in by the lab on the practice's behalf — shows the lab icon.
    createdBySide: 'lab',
  },
  {
    // Email-received case whose attached files are iTero scans — surfaces the
    // combined "Email · iTero" source label so the lab can see it arrived by
    // email AND carries a scanner export, not just a paper Rx.
    id: 'CASE-DRAFT-005',
    patientName: 'Grace Mitchell',
    practice: 'Smile Genius Leeds',
    dentist: 'Dr. Foster',
    lab: 'Smile Genius Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'd5-s1',
      name: 'Crown',
      status: 'submitted',
      deliveryDate: null,
      fdi: [36],
      material: 'E.max',
      shade: 'A1',
      orderType: 'Private',
      instructions: 'Single crown LL6. iTero scans attached — upper, lower and bite.',
      scanFileCount: 3,
      attachmentCount: 1,
    }],
    status: 'draft',
    createdAt: '13-Jun-2026',
    updatedAt: '13-Jun-2026',
    requestedDelivery: '27-Jun-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'email',
    emailPrescription: {
      fromName: 'Dr. Foster',
      fromEmail: 'dr.foster@smilegenius.co.uk',
      subject: 'Crown Rx — Grace Mitchell (LL6) — iTero scans attached',
      receivedAt: '40 min ago',
      attachmentName: 'Mitchell_G_iTero_Export.zip',
      bodyPreview: 'Hi team, exporting straight from iTero — upper, lower and bite scans attached for Grace Mitchell. E.max crown on LL6, shade A1.',
    },
  },
  // ── Denture follow-up prescriptions (Oct-2026 round) ──────────────────────
  // DN1: the Finish stage for John Smith — matches CASE-DN-3001, so Quick
  // Create appends it to that case instead of creating a new one.
  {
    id: 'CASE-DRAFT-DN1',
    patientName: 'John Smith',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Partial Denture'],
    serviceItems: [{
      id: 'ddn1-s1', name: 'Partial Denture', status: 'submitted', deliveryDate: null,
      fdi: [14, 15, 16, 24, 25, 26], material: 'Acrylic', shade: 'A2', orderType: 'Private',
      instructions: 'Try-in approved — please proceed to finish.',
      scanFileCount: 0, attachmentCount: 1,
      stages: ['Finish'],
      stageDates: { Finish: '24-Jul-2026' },
    }],
    status: 'draft',
    createdAt: '30-Jun-2026',
    updatedAt: '30-Jun-2026',
    requestedDelivery: '24-Jul-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'email',
    emailPrescription: {
      fromName: 'Dr. Webb',
      fromEmail: 'dr.webb@smilegenius.co.uk',
      subject: 'Follow-up Rx — John Smith — Partial Denture, Finish',
      receivedAt: '25 min ago',
      attachmentName: 'Smith_J_Finish_Rx.pdf',
      bodyPreview: 'Hi team, the try-in went well. Please go ahead and finish the upper partial denture for John Smith — same arch, material and shade.',
    },
  },
  // DN2: a Full Denture for Margaret Lee, never on the platform before. The
  // prescription lists the earlier stages with their (past) dates plus Finish —
  // a new case is created and the past stages show as "Done elsewhere".
  {
    id: 'CASE-DRAFT-DN2',
    patientName: 'Margaret Lee',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Full Denture'],
    serviceItems: [{
      id: 'ddn2-s1', name: 'Full Denture', status: 'submitted', deliveryDate: null,
      fdi: [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27], material: 'Acrylic', shade: 'A1', orderType: 'Private',
      instructions: 'Special tray and bite were done at our previous lab. Please finish from the records attached.',
      scanFileCount: 0, attachmentCount: 2,
      stages: ['Special Tray', 'Bite Registration', 'Finish'],
      stageDates: { 'Special Tray': '20-Mar-2026', 'Bite Registration': '10-Apr-2026', Finish: '05-Jun-2026' },
      doneElsewhere: ['Special Tray', 'Bite Registration'],
    }],
    status: 'draft',
    createdAt: '30-Jun-2026',
    updatedAt: '30-Jun-2026',
    requestedDelivery: '05-Jun-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'email',
    emailPrescription: {
      fromName: 'Dr. Webb',
      fromEmail: 'dr.webb@smilegenius.co.uk',
      subject: 'New Rx — Margaret Lee — Full Denture, Finish',
      receivedAt: '1 hr ago',
      attachmentName: 'Lee_M_FullDenture_Records.pdf',
      bodyPreview: 'Hi team, Margaret moved to us mid-treatment. Special tray (20 Mar) and bite (10 Apr) were done elsewhere, records attached. Please finish the upper full denture.',
    },
  },
  // DN3 / DN4: scanner-created follow-up prescriptions (Finish) for patients who
  // already have a multi-service case — scenarios 3 and 4 of the flow.
  {
    id: 'CASE-DRAFT-DN3',
    patientName: 'Priya Shah',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Partial Denture'],
    serviceItems: [{
      id: 'ddn3-s1', name: 'Partial Denture', status: 'submitted', deliveryDate: null,
      fdi: [14, 15, 16, 24, 25, 26], material: 'Chrome Cobalt', shade: 'A2', orderType: 'Private',
      scanFileCount: 1, attachmentCount: 0,
      stages: ['Finish'],
      stageDates: { Finish: '27-Jul-2026' },
    }],
    status: 'draft',
    createdAt: '14-Jul-2026',
    updatedAt: '14-Jul-2026',
    requestedDelivery: '27-Jul-2026',
    hasAlert: false,
    scanner: '3Shape',
    source: 'scanner',
  },
  {
    id: 'CASE-DRAFT-DN4',
    patientName: 'Daniel Ortiz',
    practice: 'Smile Genius Manchester',
    dentist: 'Dr. Webb',
    lab: 'Smile Genius Lab',
    services: ['Full Denture'],
    serviceItems: [{
      id: 'ddn4-s1', name: 'Full Denture', status: 'submitted', deliveryDate: null,
      fdi: [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27], material: 'Acrylic', shade: 'A3', orderType: 'Private',
      scanFileCount: 1, attachmentCount: 0,
      stages: ['Finish'],
      stageDates: { Finish: '29-Jul-2026' },
    }],
    status: 'draft',
    createdAt: '15-Jul-2026',
    updatedAt: '15-Jul-2026',
    requestedDelivery: '29-Jul-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
  },
];

mockCases.unshift(...draftCases);

// Three non-draft, scanner-sourced cases that arrived INCOMPLETE. They open in
// the read-only Case Detail page (not the draft creation flow) and together
// demonstrate the missing-info loop end to end:
//   • CASE-051 — iTero, status New: click "Email dentist" to send the missing-
//     info email (→ Sent for Review), then simulate the dentist's reply.
//   • CASE-052 — 3Shape, already "Sent for Review": the missing-info email has
//     gone out; the case is awaiting the dentist's reply (thread readable).
//   • CASE-053 — iTero, dentist already replied: the missing items were fetched
//     from the reply and the score adjusted (green "score updated" banner on open).
export const scannerIncompleteCases: Case[] = [
  {
    id: 'CASE-051',
    patientName: 'Olivia Bennett',
    practice: 'Smile Genius Bristol',
    dentist: 'Dr. Harper',
    lab: 'Smile Genius Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'sc-inc-s1', name: 'Crown', status: 'submitted', deliveryDate: null,
      fdi: [46], material: 'Zirconia',
      shade: '',                 // ← missing
      orderType: 'Private',
      instructions: '',          // ← missing
      scanFileCount: 1,          // ← only the upper arch arrived (lower + bite missing)
      attachmentCount: 0,
    }],
    status: 'submitted',
    createdAt: '18-Jun-2026',
    updatedAt: '18-Jun-2026',
    requestedDelivery: null,     // ← missing → also triggers the delivery-date warning
    hasAlert: true,
    scanner: 'iTero',
    source: 'scanner',
  },
  {
    // 3Shape case already in the missing-info loop — the email has been sent and
    // the case sits at "Sent for Review" awaiting the dentist's reply.
    id: 'CASE-052',
    patientName: 'Daniel Foster',
    practice: 'Smile Genius Sheffield',
    dentist: 'Dr. Reed',
    lab: 'Smile Genius Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'sfr-s1', name: 'Crown', status: 'submitted', deliveryDate: '03-Jul-2026',
      fdi: [24], material: 'E.max',
      shade: '',                 // ← missing
      orderType: 'Private',
      instructions: '',          // ← missing
      scanFileCount: 1,          // ← upper only (lower + bite missing)
      attachmentCount: 0,
    }],
    status: 'sent-for-review',
    createdAt: '19-Jun-2026',
    updatedAt: '19-Jun-2026',
    requestedDelivery: '03-Jul-2026',
    hasAlert: true,
    scanner: '3Shape',
    source: 'scanner',
    // The chase went out and Dr. Reed answered on WhatsApp — the row carries
    // the WhatsApp indicator so the lab can see it without opening the case.
    whatsappReplyReceived: true,
  },
  {
    // iTero case whose dentist has REPLIED — the missing items were fetched from
    // the reply and the score adjusted; the case has moved into production.
    id: 'CASE-053',
    patientName: 'Sophie Turner',
    practice: 'Smile Genius Cardiff',
    dentist: 'Dr. Evans',
    lab: 'Smile Genius Lab',
    services: ['Crown'],
    serviceItems: [{
      id: 'rr-s1', name: 'Crown', status: 'in-production', deliveryDate: '05-Jul-2026',
      fdi: [14], material: 'Zirconia',
      shade: '',                 // ← was missing — now received via the reply
      orderType: 'Private',
      instructions: '',          // ← was missing — now received via the reply
      scanFileCount: 1,
      attachmentCount: 0,
    }],
    status: 'in-production',
    createdAt: '19-Jun-2026',
    updatedAt: '19-Jun-2026',
    requestedDelivery: '05-Jul-2026',
    hasAlert: false,
    scanner: 'iTero',
    source: 'scanner',
    emailReplyReceived: true,
  },
];
mockCases.unshift(...scannerIncompleteCases);

// ── Post-received case ───────────────────────────────────────────────────────
// Physical impressions posted to the lab — no scans. Opens the Case Detail
// page with the "Sent via Post" order-form treatment: sticky print-instruction
// toast floating above the order form + the printable Case URL on the form.
export const postReceivedCase: Case = {
  id: 'CASE-054',
  patientName: 'Harry Lewis',
  practice: 'Smile Genius Cardiff',
  dentist: 'Dr. Evans',
  lab: 'Smile Genius Lab',
  services: ['Crown'],
  serviceItems: [{
    id: 'post-s1', name: 'Crown', status: 'submitted', deliveryDate: '10-Jul-2026',
    fdi: [16], material: 'Zirconia', shade: 'A3', orderType: 'Private',
    instructions: 'Impressions sent by Royal Mail — tracking RM 1234 5678 9GB.',
    scanFileCount: 0,
    attachmentCount: 0,
  }],
  status: 'submitted',
  createdAt: '20-Jun-2026',
  updatedAt: '20-Jun-2026',
  requestedDelivery: '10-Jul-2026',
  hasAlert: false,
  scanner: 'iTero',   // unused for post-sourced rows (SourceIcon shows the parcel tile)
  source: 'post',
};
mockCases.unshift(postReceivedCase);

// ── Automated WhatsApp demo case ─────────────────────────────────────────────
// Purpose-built to show the WhatsApp automation from scratch: a freshly
// received case with NO scans attached, so it scores Needs Review and the
// automation has something real to chase. Its Conversation hub carries the
// step-by-step simulation (components/WhatsAppAutomationSimulator.tsx) — the
// live automation fires once, silently, at scoring time, so a seeded case with
// a replay is the only way to watch the whole sequence.
export const WHATSAPP_DEMO_CASE_ID = 'CASE-WA-3001';
export const whatsappDemoCase: Case = {
  id: WHATSAPP_DEMO_CASE_ID,
  patientName: 'Nadia Farrell',
  practice: 'Smile Genius Manchester',
  dentist: 'Dr. Amelia Hart',
  lab: 'Smile Genius Lab',
  services: ['Crown'],
  serviceItems: [{
    id: 'wa3001-s1', name: 'Crown', status: 'submitted', deliveryDate: '12-Jul-2026',
    fdi: [26], material: 'E.max', shade: 'A2', orderType: 'Private',
    instructions: 'Emax crown UL6. Scans to follow — dentist ran out of time at the appointment.',
    scanFileCount: 0,
    attachmentCount: 0,
  }],
  status: 'submitted',
  // Dated just under the upgrade-paywall demo so it sits near the top of the
  // lab list under the default "created-newest" sort — a demo case nobody can
  // find is no demo at all.
  createdAt: '28-Jun-2026',
  updatedAt: '28-Jun-2026',
  requestedDelivery: '12-Jul-2026',
  hasAlert: false,
  scanner: 'iTero',
  source: 'scanner',
};
mockCases.unshift(whatsappDemoCase);

// ── Email reply demo case ────────────────────────────────────────────────────
// The lab's automatic missing-info email went out and the dentist has replied
// with attachments and changes to the order form. Its Conversation hub carries
// the four email scenarios (data/emailReplyDemo.ts): View thread, preview and
// link attachments, review the changes in Edit Case, and reply in the thread.
export const emailReplyDemoCase: Case = {
  id: EMAIL_REPLY_DEMO_CASE_ID,
  patientName: 'Liam Turner',
  practice: 'Smile Genius Leeds',
  dentist: 'Dr. Sophie Clarke',
  lab: 'Smile Genius Lab',
  services: ['Crown'],
  serviceItems: [{
    id: 'em5001-s1', name: 'Crown', status: 'sent-for-review', deliveryDate: null,
    fdi: [11], material: '', shade: '', orderType: 'Private',
    instructions: 'Crown UR1. Patient prefers a natural look.',
    scanFileCount: 2,
    attachmentCount: 0,
  }],
  status: 'sent-for-review',
  createdAt: '08-Dec-2026',
  updatedAt: '09-Dec-2026',
  requestedDelivery: null,
  hasAlert: false,
  scanner: 'iTero',
  source: 'email',
};
mockCases.unshift(emailReplyDemoCase);

// ── Ready-for-dispatch demo case (clinic portal) ─────────────────────────────
// A manual impressions case waiting to be printed and shipped — the example the
// "new stage in manual case creation" walkthrough opens. Dispatching it from
// the case moves it to Submitted for the session. Lab / DSO lists never show it:
// it is not with the lab yet.
export const DISPATCH_DEMO_CASE_ID = 'CASE-DISP-4001';
export const dispatchDemoCase: Case = {
  id: DISPATCH_DEMO_CASE_ID,
  patientName: 'Maya Fernandez',
  practice: 'Smile Genius Belfast',
  dentist: 'Dr. Webb',
  lab: 'Smile Genius Lab',
  services: ['Crown'],
  serviceItems: [{
    id: 'disp4001-s1', name: 'Crown', status: 'ready-for-dispatch', deliveryDate: '03-Jul-2026',
    fdi: [36], material: 'Zirconia', shade: 'A3', orderType: 'Private',
    instructions: 'Impressions to follow by post.',
    scanFileCount: 0,
    attachmentCount: 0,
  }],
  status: 'ready-for-dispatch',
  createdAt: '28-Jun-2026',
  updatedAt: '28-Jun-2026',
  requestedDelivery: '03-Jul-2026',
  hasAlert: false,
  scanner: 'iTero',
  source: 'post',
  createdBy: 'Sana Khan',
  createdBySide: 'clinic',
};
// Two more waiting to be posted, so the list's bulk Print labels / Mark as
// dispatched has something to select.
const dispatchDemoExtras: Case[] = [
  { name: 'Oliver Grant', tooth: 14, service: 'Veneers', id: 'CASE-DISP-4002', dentist: 'Dr. Anderson' },
  { name: 'Priya Nair', tooth: 46, service: 'Crown', id: 'CASE-DISP-4003', dentist: 'Dr. Campbell' },
].map(x => ({
  ...dispatchDemoCase,
  id: x.id,
  patientName: x.name,
  dentist: x.dentist,
  services: [x.service],
  serviceItems: [{ ...dispatchDemoCase.serviceItems[0], id: x.id + '-s1', name: x.service, fdi: [x.tooth] }],
}));
// Offline-lab scenario: the lab isn't on Smile Genius, so there is no label to
// print — the clinic prints the order form and posts it with the impressions.
export const OFFLINE_DISPATCH_DEMO_CASE_ID = 'CASE-DISP-4004';
export const offlineDispatchDemoCase: Case = {
  ...dispatchDemoCase,
  id: OFFLINE_DISPATCH_DEMO_CASE_ID,
  patientName: 'Declan Murphy',
  dentist: 'Dr. Murphy',
  lab: 'Westport Denture Works',
  services: ['Partial Denture'],
  serviceItems: [{ ...dispatchDemoCase.serviceItems[0], id: 'disp4004-s1', name: 'Partial Denture', fdi: [], material: 'Acrylic', shade: 'A2', deliveryDate: '08-Jul-2026' }],
  requestedDelivery: '08-Jul-2026',
};
export const multiDispatchDemoCase: Case = {
  ...dispatchDemoCase,
  id: 'CASE-DISP-4005',
  patientName: 'Sana Iqbal',
  dentist: 'Dr. Davies',
  services: ['Crown', 'Veneers'],
  serviceItems: [
    { ...dispatchDemoCase.serviceItems[0], id: 'disp4005-s1', name: 'Crown', fdi: [24] },
    { ...dispatchDemoCase.serviceItems[0], id: 'disp4005-s2', name: 'Veneers', fdi: [11, 21], deliveryDate: '05-Jul-2026' },
  ],
};
// Already dispatched multi-service case (one box, two services) for the Shipping tab.
export const multiDispatchedDemoCase: Case = {
  ...multiDispatchDemoCase,
  id: 'CASE-DISP-4006',
  patientName: 'Tom Reeves',
  dentist: 'Dr. Campbell',
  status: 'submitted',
  serviceItems: multiDispatchDemoCase.serviceItems.map((si, i) => ({ ...si, id: 'disp4006-s' + (i + 1), status: 'submitted' as const })),
};
mockCases.unshift(multiDispatchedDemoCase, offlineDispatchDemoCase, multiDispatchDemoCase, ...dispatchDemoExtras, dispatchDemoCase);

// ── Case scoring by service & stage (11-Dec) ────────────────────────────────
// Three kinds of case, each scored where it's ordered: a single service, several
// services (each its own score, an unscored one shows "No score"), and staged
// services (dentures: each stage scored on its own date and instructions, the
// service averaging its stages). Seeded as cases (Case Details) and drafts
// (Quick Create) for the /flows/case-scoring walkthrough.
const SC = { practice: 'Smile Genius Manchester', dentist: 'Dr. Webb', lab: 'Smile Genius Lab', hasAlert: false, scanner: '3Shape' as const, source: 'scanner' as const };
export const scoringDemoCases: Case[] = [
  {
    ...SC, id: 'CASE-SC-4001', patientName: 'Ella Hughes', services: ['Crown'],
    serviceItems: [{ id: 'sc4001-s1', name: 'Crown', status: 'submitted', deliveryDate: '18-Jan-2027',
      fdi: [36], material: 'Zirconia', orderType: 'Private', instructions: 'Match the adjacent premolar.', scanFileCount: 2, attachmentCount: 1 }],
    status: 'submitted', createdAt: '09-Dec-2026', updatedAt: '10-Dec-2026', requestedDelivery: '18-Jan-2027',
  },
  {
    ...SC, id: 'CASE-SC-4002', patientName: 'Noah Patel', services: ['Crown', 'Bridge', 'Night Guard'],
    serviceItems: [
      { id: 'sc4002-s1', name: 'Crown', status: 'submitted', deliveryDate: '15-Jan-2027',
        fdi: [11], material: 'E.max', shade: 'A1', orderType: 'Private', instructions: 'High translucency, incisal halo.', scanFileCount: 3, attachmentCount: 2 },
      { id: 'sc4002-s2', name: 'Bridge', status: 'submitted', deliveryDate: '22-Jan-2027',
        fdi: [44, 45, 46], shade: 'A2', orderType: 'Private', scanFileCount: 3, attachmentCount: 0 },
      { id: 'sc4002-s3', name: 'Night Guard', status: 'submitted', deliveryDate: '22-Jan-2027', orderType: 'Private', scanFileCount: 3 },
    ],
    status: 'submitted', createdAt: '08-Dec-2026', updatedAt: '10-Dec-2026', requestedDelivery: '15-Jan-2027',
  },
  {
    ...SC, id: 'CASE-SC-4003', patientName: 'Grace Doyle', services: ['Full Denture'],
    serviceItems: [{ id: 'sc4003-s1', name: 'Full Denture', status: 'in-production', deliveryDate: null,
      fdi: [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27], material: 'Acrylic', shade: 'A2', orderType: 'Private',
      scanFileCount: 2, attachmentCount: 1,
      stages: ['Special Tray', 'Bite Registration', 'Try In'],
      stageOrders: [
        { id: 'so-1', stages: ['Special Tray'], status: 'completed', deliveryDate: '14-Dec-2026', createdAt: '01-Dec-2026',
          stageDates: { 'Special Tray': '14-Dec-2026' }, instructions: 'Upper full denture. Spaced tray, handle at the midline.' },
        { id: 'so-2', stages: ['Bite Registration'], status: 'in-production', deliveryDate: '05-Jan-2027', createdAt: '09-Dec-2026',
          stageDates: { 'Bite Registration': '05-Jan-2027' } },
        { id: 'so-3', stages: ['Try In'], status: 'submitted', deliveryDate: null, createdAt: '10-Dec-2026',
          stageDates: { 'Try In': null } },
      ] }],
    status: 'in-production', createdAt: '01-Dec-2026', updatedAt: '10-Dec-2026', requestedDelivery: '05-Jan-2027',
  },
  {
    ...SC, id: 'CASE-SC-4004', patientName: 'Oliver Grant', services: ['Partial Denture', 'Crown'],
    serviceItems: [
      { id: 'sc4004-s1', name: 'Partial Denture', status: 'in-production', deliveryDate: null,
        fdi: [34, 35, 36, 44, 45, 46], material: 'Chrome Cobalt', shade: 'A3', orderType: 'Private', scanFileCount: 2, attachmentCount: 0,
        stages: ['Special Tray', 'Try In'],
        stageOrders: [
          { id: 'so-1', stages: ['Special Tray'], status: 'in-production', deliveryDate: '20-Dec-2026', createdAt: '05-Dec-2026',
            stageDates: { 'Special Tray': '20-Dec-2026' }, instructions: 'Lower partial, lingual bar.' },
          { id: 'so-2', stages: ['Try In'], status: 'submitted', deliveryDate: null, createdAt: '10-Dec-2026', stageDates: { 'Try In': null } },
        ] },
      { id: 'sc4004-s2', name: 'Crown', status: 'submitted', deliveryDate: '12-Jan-2027',
        fdi: [16], material: 'PFM', orderType: 'Private', instructions: 'Shoulder margin.', scanFileCount: 3, attachmentCount: 1 },
    ],
    status: 'in-production', createdAt: '05-Dec-2026', updatedAt: '10-Dec-2026', requestedDelivery: '20-Dec-2026',
  },
  // Drafts — the same three kinds, scored live while the lab / clinic fills them in.
  {
    ...SC, id: 'CASE-DRAFT-SC1', patientName: 'Ruby Shaw', services: ['Crown'],
    serviceItems: [{ id: 'dsc1-s1', name: 'Crown', status: 'submitted', deliveryDate: '20-Jan-2027',
      fdi: [26], material: 'Zirconia', orderType: 'Private', scanFileCount: 2 }],
    status: 'draft', createdAt: '11-Dec-2026', updatedAt: '11-Dec-2026', requestedDelivery: '20-Jan-2027',
  },
  {
    ...SC, id: 'CASE-DRAFT-SC2', patientName: 'Leo Barnes', services: ['Crown', 'Bridge'],
    serviceItems: [
      { id: 'dsc2-s1', name: 'Crown', status: 'submitted', deliveryDate: '14-Jan-2027', fdi: [21], material: 'E.max', shade: 'B1', orderType: 'Private', scanFileCount: 3 },
      { id: 'dsc2-s2', name: 'Bridge', status: 'submitted', deliveryDate: '21-Jan-2027', fdi: [34, 35, 36], orderType: 'Private', scanFileCount: 3 },
    ],
    status: 'draft', createdAt: '11-Dec-2026', updatedAt: '11-Dec-2026', requestedDelivery: '14-Jan-2027',
  },
  {
    ...SC, id: 'CASE-DRAFT-SC3', patientName: 'Isla Murray', services: ['Full Denture', 'Crown'],
    serviceItems: [
      { id: 'dsc3-s1', name: 'Full Denture', status: 'submitted', deliveryDate: null,
        fdi: [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27], material: 'Acrylic', shade: 'A2', orderType: 'Private', scanFileCount: 2,
        stages: ['Special Tray', 'Bite Registration', 'Try In'],
        stageDates: { 'Special Tray': '18-Dec-2026', 'Bite Registration': '08-Jan-2027', 'Try In': null } },
      { id: 'dsc3-s2', name: 'Crown', status: 'submitted', deliveryDate: '15-Jan-2027', fdi: [46], material: 'Zirconia', shade: 'A2', orderType: 'Private', scanFileCount: 2 },
    ],
    status: 'draft', createdAt: '11-Dec-2026', updatedAt: '11-Dec-2026', requestedDelivery: '15-Jan-2027',
  },
];
mockCases.unshift(...scoringDemoCases);

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<CaseStatus, string> = {
  draft: 'Draft',
  new: 'New',
  'sent-for-review': 'Sent for Review',
  'ready-for-dispatch': 'Ready for Dispatch',
  submitted: 'Submitted',
  'in-production': 'In Production',
  'quality-check': 'Quality Check',
  shipped: 'Shipped',
  delivered: 'Delivered',
  refinement: 'Refinement',
  'on-hold': 'On Hold',
  completed: 'Completed',
};

export const STATUS_STYLE: Record<CaseStatus, { bg: string; text: string; border: string; icon: any }> = {
  draft:           { bg: '#FFF8E1', text: '#A16207', border: '#FDE68A', icon: PenLine },
  new:             { bg: '#F3F3F5', text: '#5A5568', border: '#E0E0E6', icon: Package },
  'sent-for-review':{ bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE', icon: Mail },
  'ready-for-dispatch':{ bg: '#FFF8E1', text: '#B45309', border: '#FDE68A', icon: Package },
  submitted:       { bg: '#EEF4FF', text: '#1565C0', border: '#C8D8FC', icon: Package },
  'in-production': { bg: '#F5F3FF', text: '#7C3AED', border: '#EDE9FE', icon: RefreshCw },
  'quality-check': { bg: '#FFF7ED', text: '#E65100', border: '#FED7AA', icon: CheckCircle2 },
  shipped:         { bg: '#F0FDF4', text: '#2E7D32', border: '#BBF7D0', icon: Truck },
  delivered:       { bg: '#E0F7FA', text: '#00838F', border: '#B2EBF2', icon: CheckCircle2 },
  refinement:      { bg: '#FDF2F8', text: '#BE185D', border: '#FBCFE8', icon: Settings2 },
  'on-hold':       { bg: '#FFF1F2', text: '#BE123C', border: '#FECACA', icon: Clock },
  completed:       { bg: '#DCFCE7', text: '#15803D', border: '#BBF7D0', icon: CheckCircle2 },
};

function parseDate(d: string): Date {
  const months: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const [day, mon, year] = d.split('-');
  return new Date(Number(year), months[mon], Number(day));
}

// ─── Rescan relationship pill (case rows) ─────────────────────────────────────
// Lets a user tell an original from a rescan straight off the list (AC7).
// Cases with no relationship render nothing.
function RescanRowPill({ caseId, links }: { caseId: string; links: RescanLink[] }) {
  const rel = relationshipOf(caseId, links);
  if (rel === 'none') return null;
  const rescanCount = rescanIdsOf(caseId, links).length;
  return rel === 'rescan' ? (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#F3EEFF] text-[#7C3AED] border border-[#DDD6FE]"
      title={`Rescan of ${originalIdOf(caseId, links)}`}
    >
      <Copy className="w-2.5 h-2.5" />
      Rescan
    </span>
  ) : (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#EEF4FF] text-[#1565C0] border border-[#BFDBFE]"
      title={`${rescanCount} rescan${rescanCount === 1 ? '' : 's'} linked to this case`}
    >
      <GitBranch className="w-2.5 h-2.5" />
      Original · {rescanCount}
    </span>
  );
}

function isOverdue(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const today = new Date(2026, 4, 19);
  return parseDate(dateStr) < today;
}

export function StatusBadge({ status, compact }: { status: CaseStatus; compact?: boolean }) {
  const s = STATUS_STYLE[status];
  const Icon = s.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap border ${compact ? 'px-2 py-px text-[10px]' : 'px-2.5 py-0.5 text-xs'}`}
      style={{ background: s.bg, color: s.text, borderColor: s.border }}
    >
      <Icon className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      {STATUS_LABEL[status]}
    </span>
  );
}

// ─── Status override ──────────────────────────────────────────────────────────
// When a user moves a case forward while required information is still missing
// (i.e. without waiting for the dentist's reply), they must pick a reason. The
// reason + who/when is recorded on the case and shown in the detail + listing.
export interface StatusOverride {
  reason: string;
  notes?: string;
  by: string;        // the user who overrode the missing-info check
  at: string;        // display timestamp, e.g. "19-Jun-2026 14:30"
  fromStatus: CaseStatus;
  toStatus: CaseStatus;
  missing: string[]; // requirements still missing at the moment of override
}

export const OVERRIDE_REASONS = [
  'Dentist confirmed the missing details verbally',
  'Missing information not required for this case',
  'Urgent case — proceeding now, will follow up',
  'Clinical judgement — enough to begin production',
  'Other (explain in notes)',
];

// The signed-in lab user — stamped onto overrides as "edited by".
export const CURRENT_USER = 'Sana Khan';

// Statuses a user can move a case to from the listing/detail (excludes 'draft',
// which only exists pre-submission).
const CHANGEABLE_STATUSES: CaseStatus[] = [
  'sent-for-review', 'submitted', 'in-production',
  'quality-check', 'shipped', 'delivered', 'refinement', 'on-hold', 'completed',
];

function formatNow(): string {
  const d = new Date();
  const MM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}-${MM[d.getMonth()]}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// Small amber chip flagging an overridden case in the listing (tooltip = reason).
function OverrideTag({ override }: { override: StatusOverride }) {
  return (
    <span
      title={`Override: ${override.reason}${override.notes ? ` — ${override.notes}` : ''} · by ${override.by} on ${override.at}`}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF3C7] text-[#92610A] border border-[#FDE68A]"
    >
      <AlertTriangle className="w-2.5 h-2.5" />
      Override
    </span>
  );
}

// The one message for a status change that stays in Smile Genius — the
// scanner doesn't support it (iTero: anything but On Hold) or the case has
// no live scanner link (clinic side). PM copy, verbatim; informational only.
function ScannerSyncNotice() {
  return (
    <div className="rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] p-3 flex items-start gap-2">
      <Info className="w-4 h-4 text-[#1565C0] flex-shrink-0 mt-0.5" />
      <p className="text-[11px] text-[#35507A] leading-relaxed">{SCANNER_SYNC_COPY}</p>
    </div>
  );
}

// Amber chip next to a delivery date the lab has moved — hover shows the
// previous date, the reason (when given) and who changed it, when.
function DueDateChangedTag({ change }: { change: DueDateChange }) {
  const tip = `Previously ${change.previous ?? '—'} · ${change.reason ?? 'No reason given'} · changed by ${change.by} · ${formatStamp(change.at)}`;
  return (
    <span tabIndex={0} title={tip} className="group relative inline-flex ml-1.5 align-middle cursor-help focus:outline-none">
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF8E1] text-[#92400E] border border-[#FDE68A]">
        <RefreshCw className="w-2.5 h-2.5" />
        Changed
      </span>
      <span className="pointer-events-none absolute z-50 left-1/2 -translate-x-1/2 top-full mt-1 hidden group-hover:block group-focus:block bg-[#030213] text-white text-[10px] font-medium leading-snug px-2 py-1.5 rounded-md shadow-lg whitespace-normal w-56 text-left">
        <span className="block"><span className="text-white/60">Previous</span> {change.previous ?? '—'} → <span className="font-semibold">{change.next}</span></span>
        <span className="block mt-0.5"><span className="text-white/60">Reason</span> {change.reason ?? 'Not given'}</span>
        <span className="block mt-0.5 text-white/60">{change.by} · {formatStamp(change.at)}</span>
      </span>
    </span>
  );
}

// Checkbox with indeterminate support — used for bulk row selection. A parent
// (case-level) checkbox shows the indeterminate dash when only some of its
// sub-case services are selected.
function TriCheckbox({ checked, indeterminate, onChange, disabled, title }: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  disabled?: boolean;
  title?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !checked && !!indeterminate;
  }, [checked, indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      title={title}
      className="w-4 h-4 rounded border-[#E0E0E6] accent-[#4D8EF7] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
    />
  );
}

// The selectable units of a case: its service items (sub-cases). Cases without
// service items fall back to a single synthetic unit so they still select as a
// whole case.
function unitIdsOf(c: Case): string[] {
  return c.serviceItems.length > 0 ? c.serviceItems.map(si => si.id) : ['__self__'];
}

// Modal for changing a case's status. Two shapes, both matching the live portal:
//   • compact — `initialStatus` set: the status was already picked from the
//     status dropdown on the case, so only what stands in the way shows (the
//     missing-information override and/or the Smile Genius-only message) with
//     Cancel / Confirm Override.
//   • picker — no `initialStatus` (list row action): the status list first,
//     then the same blocks underneath.
function StatusChangeModal({ caseData, missing, reach, initialStatus, onClose, onConfirm }: {
  caseData: Case;
  missing: string[];
  /** Clinic-side portals only — whether the new status will reach the lab. */
  reach?: StatusReach;
  /** Status already chosen from the dropdown → compact confirm popup. */
  initialStatus?: CaseStatus;
  onClose: () => void;
  onConfirm: (toStatus: CaseStatus, override?: StatusOverride) => void;
}) {
  const compact = !!initialStatus;
  const [toStatus, setToStatus] = useState<CaseStatus>(initialStatus ?? caseData.status);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const changed = toStatus !== caseData.status;
  const needsOverride = changed && missing.length > 0;
  const syncOnly = changed && (scannerSyncUnsupported(caseData, toStatus) || (!!reach && !reach.reaches));
  const canConfirm = changed && (!needsOverride || !!reason);

  function confirm() {
    if (!canConfirm) return;
    const override: StatusOverride | undefined = needsOverride
      ? { reason, notes: notes.trim() || undefined, by: CURRENT_USER, at: formatNow(), fromStatus: caseData.status, toStatus, missing }
      : undefined;
    onConfirm(toStatus, override);
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
        <div className={`relative bg-white rounded-2xl shadow-2xl w-full ${compact ? 'max-w-[680px]' : 'max-w-lg'} max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150`}>
          {!compact && (
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0EFF6]">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[#030213]">Change status</h3>
                <p className="text-[11px] text-[#717182] truncate">{caseData.id} · {caseData.patientName}</p>
              </div>
              <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors"><X className="w-4 h-4" /></button>
            </div>
          )}

          <div className={`${compact ? 'px-6 pt-6' : 'p-6'} space-y-4`}>
            {!compact && (
              <div>
                <label className="block text-[11px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">New status</label>
                <div className="rounded-xl border border-[#E0E0E6] overflow-hidden">
                  {CHANGEABLE_STATUSES.map(st => (
                    <button
                      key={st}
                      onClick={() => setToStatus(st)}
                      className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left border-b border-[#F0EFF6] last:border-b-0 transition-colors ${toStatus === st ? 'bg-[#EEF4FF] text-[#030213] font-medium' : 'text-[#030213] hover:bg-[#F8F9FC]'}`}
                    >
                      <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                        {st === toStatus && <CheckCircle2 className="w-4 h-4 text-[#2E7D32]" />}
                      </span>
                      <span className="truncate">{STATUS_LABEL[st]}</span>
                      {st === caseData.status && <span className="ml-auto text-[10px] text-[#A0A0B0] flex-shrink-0">current</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {needsOverride && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEA] p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#B45309] flex-shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#92400E]">This case is still missing required information</p>
                    <p className="text-xs text-[#92400E] mt-1 leading-relaxed">Missing: {missing.join(', ')}. Moving it to “{STATUS_LABEL[toStatus]}” without waiting for the dentist requires an override reason.</p>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#92400E] mb-1.5">Override reason <span className="text-[#B91C1C]">*</span></label>
                  <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-3 rounded-lg border border-[#E0C56B] bg-white text-sm text-[#030213] focus:border-[#B45309] focus:outline-none">
                    <option value="">Select a reason…</option>
                    {OVERRIDE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                {!compact && (
                  <div>
                    <label className="block text-xs font-semibold text-[#92400E] mb-1.5">Additional notes <span className="font-normal text-[#A0895A]">(optional)</span></label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Add context for the override…" className="w-full px-3 py-2 rounded-lg border border-[#E0C56B] bg-white text-sm text-[#030213] focus:border-[#B45309] focus:outline-none resize-none" />
                  </div>
                )}
              </div>
            )}

            {syncOnly && <ScannerSyncNotice />}
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-5">
            <button onClick={onClose} className="min-w-[140px] px-5 py-3 rounded-xl text-sm font-semibold text-[#1E1B4B] bg-[#F3F3F5] hover:bg-[#E9E9EE] transition-colors">Cancel</button>
            <button
              onClick={confirm}
              disabled={!canConfirm}
              className={`min-w-[180px] px-5 py-3 rounded-xl text-sm font-semibold transition-opacity ${canConfirm ? 'text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90' : 'text-[#5A5568] bg-[#E0E0E6] cursor-not-allowed'}`}
            >
              {needsOverride ? 'Confirm Override' : 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// ─── Bulk status update ───────────────────────────────────────────────────────
// One entry per selected case: which of its sub-case services are checked, and
// whether the whole case is covered (full ⇒ the case-level status moves too).
export interface BulkSelection {
  c: Case;
  subIds: Set<string>;
  full: boolean;
}

// Modal for updating the status of every selected case — and, for multi-service
// cases, each checked sub-case — in one action. Two steps: pick the target
// status (plus a mandatory override reason when any selected case is still
// missing required information), then an explicit confirmation summary. Nothing
// is applied until the user confirms.
function BulkStatusModal({ selections, missingByCase, onClose, onConfirm }: {
  selections: BulkSelection[];
  missingByCase: Map<string, string[]>;
  onClose: () => void;
  onConfirm: (toStatus: CaseStatus, reason?: string, notes?: string) => void;
}) {
  const [toStatus, setToStatus] = useState<CaseStatus | null>(null);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [confirming, setConfirming] = useState(false);

  const caseCount = selections.length;
  const unitCount = selections.reduce((n, s) => n + s.subIds.size, 0);
  const partialCount = selections.filter(s => !s.full).length;
  const fullCount = caseCount - partialCount;
  const missingSelected = selections.filter(s => missingByCase.has(s.c.id));
  const needsOverride = missingSelected.length > 0;
  const canContinue = !!toStatus && (!needsOverride || !!reason);
  // Selected iTero cases whose new status can't be pushed to the scanner portal.
  const scannerOnlyCount = toStatus ? selections.filter(s => scannerSyncUnsupported(s.c, toStatus)).length : 0;
  // "current" tag only makes sense when every selected case shares one status.
  const commonStatus = selections.every(s => s.c.status === selections[0].c.status) ? selections[0].c.status : null;
  const pl = (n: number) => (n === 1 ? '' : 's');

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#F0EFF6]">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-[#030213]">{confirming ? 'Confirm bulk update' : 'Bulk status update'}</h3>
              <p className="text-[11px] text-[#717182] truncate">{caseCount} case{pl(caseCount)} · {unitCount} service{pl(unitCount)} selected</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors"><X className="w-4 h-4" /></button>
          </div>

          {!confirming ? (
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">New status for all selected</label>
                <div className="grid grid-cols-2 gap-2">
                  {CHANGEABLE_STATUSES.map(st => {
                    const sty = STATUS_STYLE[st];
                    const Icon = sty.icon;
                    const active = toStatus === st;
                    return (
                      <button
                        key={st}
                        onClick={() => setToStatus(st)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${active ? 'border-[#4D8EF7] bg-[#EEF4FF] text-[#1565C0]' : 'border-[#E0E0E6] bg-white text-[#5A5568] hover:border-[#C8D8FC]'}`}
                      >
                        <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{STATUS_LABEL[st]}</span>
                        {st === commonStatus && <span className="ml-auto text-[9px] text-[#A0A0B0] flex-shrink-0">current</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#A0A0B0] uppercase tracking-wider mb-2">Applies to</label>
                <div className="rounded-xl border border-[#F0EFF6] divide-y divide-[#F0EFF6] max-h-56 overflow-y-auto">
                  {selections.map(({ c, subIds, full }) => {
                    const multi = c.serviceItems.length > 1;
                    return (
                      <div key={c.id} className="px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-semibold text-[#030213] flex-shrink-0">{c.id}</span>
                          <span className="text-[11px] text-[#717182] truncate">{c.patientName}</span>
                          {!multi && <span className="ml-auto flex-shrink-0"><StatusBadge status={c.status} /></span>}
                        </div>
                        {multi && (full ? (
                          <p className="text-[10px] text-[#717182] mt-1">All {c.serviceItems.length} services will be updated</p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1 mt-1.5">
                            {c.serviceItems.map((si, idx) => subIds.has(si.id) && (
                              <span key={si.id} className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#F5F8FF] border border-[#DBEAFE] text-[10px] font-medium text-[#1565C0]">
                                {c.id}-{idx + 1} · {si.name}
                              </span>
                            ))}
                            <span className="text-[10px] text-[#A0A0B0]">{subIds.size} of {c.serviceItems.length} services — case status stays “{STATUS_LABEL[c.status]}”</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>

              {needsOverride && toStatus && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFF8E1] p-3 space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B45309] flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#B45309]">{missingSelected.length} selected case{pl(missingSelected.length)} {missingSelected.length === 1 ? 'is' : 'are'} still missing required information</p>
                      <p className="text-[11px] text-[#92610A] mt-0.5 leading-relaxed">
                        {missingSelected.slice(0, 3).map(s => `${s.c.id}: ${(missingByCase.get(s.c.id) ?? []).join(', ')}`).join(' · ')}
                        {missingSelected.length > 3 && ` · +${missingSelected.length - 3} more`}
                        {' '}— moving {missingSelected.length === 1 ? 'it' : 'them'} to “{STATUS_LABEL[toStatus]}” without waiting for the dentist requires an override reason.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#92610A] mb-1">Override reason <span className="text-[#B91C1C]">*</span></label>
                    <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E0C56B] bg-white text-sm text-[#030213] focus:border-[#B45309] focus:outline-none">
                      <option value="">Select a reason…</option>
                      {OVERRIDE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#92610A] mb-1">Additional notes <span className="font-normal text-[#A0895A]">(optional)</span></label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Add context for the override…" className="w-full px-3 py-2 rounded-lg border border-[#E0C56B] bg-white text-sm text-[#030213] focus:border-[#B45309] focus:outline-none resize-none" />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 space-y-4">
              <div className="rounded-xl border border-[#C8D8FC] bg-[#EEF4FF] px-4 py-5 text-center">
                <span className="w-11 h-11 rounded-xl bg-white border border-[#DBEAFE] inline-flex items-center justify-center mb-2 shadow-sm">
                  <RefreshCw className="w-5 h-5 text-[#4D8EF7]" />
                </span>
                <p className="text-sm font-semibold text-[#030213]">Update {caseCount} case{pl(caseCount)} ({unitCount} service{pl(unitCount)}) to</p>
                <div className="mt-2 flex justify-center"><StatusBadge status={toStatus!} /></div>
              </div>
              <ul className="space-y-2 text-xs text-[#5A5568]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#15803D] flex-shrink-0 mt-0.5" strokeWidth={3} />
                  Every checked service (sub-case) moves to “{STATUS_LABEL[toStatus!]}”.
                </li>
                {fullCount > 0 && (
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-[#15803D] flex-shrink-0 mt-0.5" strokeWidth={3} />
                    {fullCount} fully-selected case{pl(fullCount)} also update{fullCount === 1 ? 's' : ''} the case-level status.
                  </li>
                )}
                {partialCount > 0 && (
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] flex-shrink-0 mt-0.5" />
                    {partialCount} partially-selected case{pl(partialCount)} keep{partialCount === 1 ? 's' : ''} the current case-level status — only the checked services change.
                  </li>
                )}
                {scannerOnlyCount > 0 && (
                  <li className="flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 text-[#B45309] flex-shrink-0 mt-0.5" />
                    <span>{SCANNER_SYNC_COPY} <span className="text-[#A0A0B0]">({scannerOnlyCount} case{pl(scannerOnlyCount)})</span></span>
                  </li>
                )}
                {needsOverride && (
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] flex-shrink-0 mt-0.5" />
                    Override reason “{reason}” will be recorded on {missingSelected.length} case{pl(missingSelected.length)} still missing required information.
                  </li>
                )}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[#F0EFF6] bg-[#FAFBFC]">
            {!confirming ? (
              <>
                <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-[#5A5568] border border-[#E0E0E6] bg-white hover:bg-[#F3F3F5] transition-colors">Cancel</button>
                <button
                  onClick={() => canContinue && setConfirming(true)}
                  disabled={!canContinue}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity ${canContinue ? 'bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90' : 'bg-[#C8C0F0] cursor-not-allowed opacity-60'}`}
                >
                  Review &amp; apply <ChevronRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setConfirming(false)} className="px-4 py-2 rounded-lg text-sm font-medium text-[#5A5568] border border-[#E0E0E6] bg-white hover:bg-[#F3F3F5] transition-colors">Back</button>
                <button
                  onClick={() => onConfirm(toStatus!, needsOverride ? reason : undefined, needsOverride ? notes : undefined)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity"
                >
                  {needsOverride ? <><AlertTriangle className="w-4 h-4" /> Confirm with override</> : <><Check className="w-4 h-4" /> Confirm &amp; update</>}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// Plan-limit paywall — shown when a plan-limited portal (the lab) opens a case
// beyond its quota. Asks the user to upgrade; "Back to cases" returns to the list.
function UpgradeModal({ onUpgrade, onBack }: { onUpgrade: () => void; onBack: () => void }) {
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[3px]" onClick={onBack} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="bg-gradient-to-br from-[#EEF4FF] to-[#F5F3FF] px-6 pt-7 pb-6 text-center border-b border-[#E0E7FF]">
            <span className="w-14 h-14 rounded-2xl bg-white border border-[#DBEAFE] inline-flex items-center justify-center mb-3 shadow-sm"><Lock className="w-7 h-7 text-[#4D8EF7]" /></span>
            <h3 className="text-lg font-bold text-[#030213]">You've reached your plan limit</h3>
            <p className="text-[13px] text-[#5A5568] mt-1 leading-relaxed">Your <span className="font-semibold text-[#030213]">Starter</span> plan includes 2 case views. Upgrade to keep reviewing cases without limits.</p>
          </div>
          <div className="px-6 py-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A0A0B0] mb-2.5">Pro plan includes</p>
            <ul className="space-y-2">
              {['Unlimited case views', 'Advanced case scoring & analytics', 'Auto-email the dentist + priority support'].map((b) => (
                <li key={b} className="flex items-center gap-2 text-sm text-[#030213]">
                  <span className="w-4 h-4 rounded-full bg-[#ECFDF5] flex items-center justify-center flex-shrink-0"><Check className="w-2.5 h-2.5 text-[#15803D]" strokeWidth={3} /></span>
                  {b}
                </li>
              ))}
            </ul>
          </div>
          <div className="px-6 pb-6 flex flex-col gap-2">
            <button onClick={onUpgrade} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity">
              <Sparkles className="w-4 h-4" /> Upgrade plan
            </button>
            <button onClick={onBack} className="px-4 py-2 rounded-xl text-sm font-medium text-[#5A5568] hover:bg-[#F3F3F5] transition-colors">Back to cases</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

// ─── Tree guide for nested list rows ─────────────────────────────────────────
// Drawn in the source-icon column of a child row: a line that drops from the
// centre of the parent's icon and turns into the row with a rounded elbow.
// Depth 2 (a denture's stages under its service row) keeps the depth-1
// line running when more services follow, and turns in one step further.
// Positions are measured from the cell's left edge: the icon cell is pl-3
// (12px) and the icon 32px wide, so its centre is at 28px.
const TREE_X1 = 28;          // under the parent case's icon
const TREE_X2 = 44;          // where the depth-1 elbow ends (under a service row)
const TREE_STUB = 14;
const TREE_COLOR = '#C8D8FC';
export function TreeGuide({ depth, first, last, parentLast = true }: {
  depth: 1 | 2;
  /** First child of its parent — the line reaches up to the parent instead of the row above. */
  first: boolean;
  /** Last child — the line stops at the elbow. */
  last: boolean;
  /** Depth 2 only: whether the parent service is the last one (no depth-1 line passes by). */
  parentLast?: boolean;
}) {
  const x = depth === 1 ? TREE_X1 : TREE_X2;
  // Rows sit 4px apart (border-spacing-y-1). The first child reaches back to
  // the parent: to the icon's bottom edge (depth 1) or the service row's
  // elbow (depth 2); later children only bridge the gap from the row above.
  const top = first ? (depth === 1 ? -16 : -26) : -4;
  return (
    <span aria-hidden className="pointer-events-none">
      {depth === 2 && !parentLast && (
        <span className="absolute" style={{ left: TREE_X1, top: -4, bottom: -4, width: 1, background: TREE_COLOR }} />
      )}
      <span
        className="absolute"
        style={{
          left: x, top, height: `calc(50% - ${top}px)`, width: TREE_STUB,
          borderLeft: `1px solid ${TREE_COLOR}`, borderBottom: `1px solid ${TREE_COLOR}`,
          borderBottomLeftRadius: 6,
        }}
      />
      {!last && (
        <span className="absolute" style={{ left: x, top: '50%', bottom: -4, width: 1, background: TREE_COLOR }} />
      )}
    </span>
  );
}

export default function CasesPage({ portal = 'dso', initialCaseId, onCreateCase, onOpenDraft, onConfigureScoring, onCaseSelected, detailLayout, preset, presetDentist, backLabel, ...proposals }: {
  /** Where the open case's back link goes, when it isn't this list (the host navigates there). */
  backLabel?: string;
  /** Opened from an overview tile: the list starts on what the tile counted. */
  preset?: CasePreset;
  presetDentist?: string;
  // The portal showing the list. The Clinic portal follows the live clinic
  // portal: the page is "Lab Work" and the default columns are Status · Case ID
  // · Scanner Creation Date · Created / Updated On · Delivery Date · Patient ·
  // Service · Dentist · Lab. It also decides the lab / clinic "created by" icon
  // for email drafts.
  portal?: ViewerPortal;
  initialCaseId?: string;
  onCreateCase?: () => void;
  // Called when the user clicks a draft case (status === 'draft'). The host
  // navigates to the case-creation flow with this draft pre-filled instead of
  // opening the read-only Case Detail page.
  onOpenDraft?: (caseData: Case) => void;
  // Only the lab passes this — lets a user jump to the scoring config when a
  // case's score is "unavailable" (out of sync). Absent in clinic/group, so
  // there the unavailable pill is non-interactive.
  onConfigureScoring?: () => void;
  // Plan-limited portals (the lab) pass a max number of case-detail views per
  // session. Opening a further (distinct) case shows the upgrade paywall. Demo:
  // with a limit of 2, the 3rd case opened triggers it.
  caseViewLimit?: number;
  // Clinic portal only — surface the offline-lab (Low Potential /
  // Non-participating) notice on the Case Details page. Lab + DSO portals
  // omit it, so the banner never shows there.
  showOfflineLabNotice?: boolean;
  // Lab portal only — on scored cases with no business email connected, the
  // Case Details page shows the "Connect Email" notice for the Automated Case
  // Scoring Emails feature. Clinic/DSO portals omit it.
  showConnectEmailNotice?: boolean;
  // Lab portal only — show the scanner token-expiry reminder above the case
  // list while a scanner token is expiring or has lapsed.
  showScannerExpiryNotice?: boolean;
  // Clinic-side portals (Clinic + DSO) — a status changed here only reaches
  // the lab through a live scanner integration. When it won't, the status
  // modal, the case page and the confirmation toast say so and ask the user
  // to tell the lab directly. The lab portal omits it.
  showStatusReachNotice?: boolean;
  // Fired when the open case changes (id, or null on back-to-list) so the
  // host shell can keep the URL in sync — /…/cases/<id> is deep-linkable.
  onCaseSelected?: (caseId: string | null, opts?: OpenCaseOptions) => void;
  /** 7-Dec · Portal v2 (Flows only): Case Details with the Quick actions column. Left out: as before. */
  detailLayout?: 'classic' | 'v2';
} = {}) {
  // 15-Dec: in the clinic and lab portals the list follows UAT. `live` also drops what UAT
  // doesn't have yet (reply chasing, the paywall demo, notices…); Flows bring it back.
  const { on: uat, live } = useUatLook();
  const { caseViewLimit, showOfflineLabNotice, showConnectEmailNotice, showScannerExpiryNotice, showStatusReachNotice }: typeof proposals = live ? {} : proposals;
  const { toast } = useToast();
  const { scoreCase } = useCaseScoring();
  // Plan-limited portals (the lab) lead with the upgrade-paywall demo case so
  // the very first case opened showcases the upgrade popup.
  // Cases created through Quick Create join the list alongside the mock data,
  // so a case marked as a rescan at creation is a real record its original can
  // link to and open.
  const createdCases = useCreatedCases();
  // Every message recorded against a case. Read here so a WhatsApp reply that
  // lands while the list is open lights up its row without a refresh.
  const allComms = useCaseCommunications();
  const rescanLinks = useRescanLinks();
  // CareStack integration (group-level flag). Drives the CareStack column and
  // the milestone hooks below; the due-date history is flag-independent.
  const csEnabled = useCareStackEnabled() && !live;
  const dueDateChanges = useDueDateChanges();
  const csRecords = useAllCaseCareStack();
  // Scanner integrations decide whether a clinic-side status change reaches
  // the lab (only read when showStatusReachNotice is on).
  const scannerConnections = useScannerConnections();
  const reachFor = (c: Case) => statusReach(c, scannerConnections);
  const [shipmentModalCase, setShipmentModalCase] = useState<Case | null>(null);
  // Appointment actions taken straight from the list's CareStack column.
  const [apptAction, setApptAction] = useState<{ c: Case; kind: 'link' | 'not-required' } | null>(null);
  const [cases, setCases] = useState<Case[]>(() => {
    const base = caseViewLimit != null ? [upgradeDemoCase, ...mockCases] : mockCases;
    // A case still waiting to be posted is the clinic's alone.
    return [...getCreatedCases(), ...base].filter(c => portal === 'clinic' || c.status !== 'ready-for-dispatch');
  });
  // Merge in anything created after mount (the user submitting the creation
  // form) without disturbing edits already made to the cases in state.
  React.useEffect(() => {
    setCases(prev => {
      const fresh = createdCases.filter(c => !prev.some(p => p.id === c.id));
      return fresh.length ? [...fresh, ...prev] : prev;
    });
  }, [createdCases]);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedCase, setSelectedCase] = useState<Case | null>(() => {
    if (initialCaseId) {
      const c = [...getCreatedCases(), ...mockCases].find(c => c.id === initialCaseId);
      // Drafts go to the creation flow (handled by the effect below), never the
      // read-only detail — so don't seed a draft into selectedCase here.
      if (c && !(c.status === 'draft' && onOpenDraft)) return c;
    }
    return null;
  });
  // Open the requested case when the prop changes after mount. A cleared id
  // (browser back to the list URL) closes the open detail, so back/forward
  // navigate the case detail like real pages.
  React.useEffect(() => {
    if (!initialCaseId) { setSelectedCase(null); return; }
    const c = [...getCreatedCases(), ...mockCases].find(c => c.id === initialCaseId);
    if (!c) return;
    // A deep-linked draft opens the prefilled creation flow, matching a click.
    if (c.status === 'draft' && onOpenDraft) { onOpenDraft(c); return; }
    setSelectedCase(c);
  }, [initialCaseId]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [practiceFilter, setPracticeFilter] = useState<string>('all');
  const [dentistFilter, setDentistFilter] = useState<string>(presetDentist ?? 'all');
  const [presetFilter, setPresetFilter] = useState<CasePreset | null>(preset ?? null);
  // Lab, as in UAT: tabs by how complete the prescription is.
  const [completeness, setCompleteness] = useState<'all' | 'complete' | 'attention' | 'incomplete'>('all');
  useEffect(() => {
    if (initialCaseId) return;
    setPresetFilter(preset ?? null);
    setDentistFilter(presetDentist ?? 'all');
  }, [preset, presetDentist]); // eslint-disable-line react-hooks/exhaustive-deps
  const [scannerFilter, setScannerFilter] = useState<string>('all');
  const [alertFilter, setAlertFilter] = useState<'all' | 'alerts'>('all');
  // Rescan relationship filter (AC7) — isolate rescans or the originals they
  // were submitted against.
  const [rescanFilter, setRescanFilter] = useState<'all' | 'rescan' | 'original'>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'overdue' | 'upcoming' | 'no-date'>('all');
  // CareStack appointment state — only offered while the integration is on.
  const [appointmentFilter, setAppointmentFilter] = useState<'all' | 'linked' | 'required' | 'not-required' | 'mapping-incomplete' | 'checking'>('all');
  // Quick time-window chip — operates on the case's last updated timestamp.
  const [timeFilter, setTimeFilter] = useState<'all' | '1h' | '1d' | '7d'>('all');
  // Quick filter: dentist replies that still need the lab (changes to review,
  // files to link). Lab only — the clinic is the side that replies.
  const replyDemo = useEmailReplyDemo();
  const [replyFilter, setReplyFilter] = useState(false);

  // ── Column visibility — saved per-user in localStorage so preferences persist ──
  type ColId = 'status' | 'caseId' | 'scannerDate' | 'createdAt' | 'updatedAt' | 'deliveryDate' | 'patient' | 'service' | 'score' | 'practice' | 'dentist' | 'lab' | 'carestack' | 'scannerCaseId';
  const isClinic = portal === 'clinic';
  const DEFAULT_COLS: Record<ColId, boolean> = {
    status: true,
    caseId: true,
    scannerDate: isClinic && !uat,
    scannerCaseId: uat && !isClinic,
    createdAt: true,
    updatedAt: true,
    deliveryDate: true,
    patient: true,
    service: true,
    score: !isClinic,       // the clinic list on live has no score column
    practice: !isClinic,    // merged "Practice / Dentist" column (lab / DSO)
    dentist: isClinic || uat, // a clinic is one practice — Dentist on its own (UAT: the lab's too)
    lab: isClinic && !uat,  // clinic: always on; elsewhere opt-in
    carestack: true,        // only rendered while the CareStack integration is on
  };
  const COL_LABELS: Record<ColId, string> = {
    status: 'Status',
    score: 'Score',
    caseId: 'Case ID',
    scannerDate: 'Scanner Creation Date',
    scannerCaseId: 'Scanner Case ID',
    createdAt: 'Created On',
    updatedAt: 'Updated On',
    // One column for the date the lab is working to — the requested delivery
    // date, or the lab's revised due date (flagged "Changed") when it moved.
    deliveryDate: uat && !isClinic ? 'Requested Delivery Date' : 'Delivery Date',
    patient: 'Patient Name',
    service: 'Service(s)',
    practice: uat ? 'Practice' : 'Practice / Dentist',
    dentist: 'Dentist',
    lab: 'Lab',
    carestack: 'Appointment',
  };
  // Saved per portal — the clinic's column set differs from the lab's.
  const COLS_KEY = `${isClinic ? 'cases.columns.clinic' : 'cases.columns'}${uat ? '.uat' : ''}`;
  const [visibleCols, setVisibleCols] = useState<Record<ColId, boolean>>(() => {
    if (typeof window === 'undefined') return DEFAULT_COLS;
    try {
      const saved = localStorage.getItem(COLS_KEY);
      if (saved) return { ...DEFAULT_COLS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_COLS;
  });
  function toggleCol(id: ColId) {
    setVisibleCols((prev) => ({ ...prev, [id]: !prev[id] }));
  }
  function persistCols() {
    try { localStorage.setItem(COLS_KEY, JSON.stringify(visibleCols)); } catch {}
  }
  // UAT gives the lab Dentist, then Practice, each in its own column at the end.
  const practiceMerged = visibleCols.practice && !uat;
  const practiceOwn = visibleCols.practice && uat;
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const colMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) setColMenuOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Centered order-form modal triggered from the Eye icon on a row.
  const [orderFormCase, setOrderFormCase] = useState<Case | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [sortBy, setSortBy] = useState(uat ? 'updated-newest' : 'created-newest');
  const [colSort, setColSort] = useState<SortColumn>(null);
  const [colDir, setColDir] = useState<SortDir>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [gridMenuOpen, setGridMenuOpen] = useState<string | null>(null);
  // The case whose "Change status" modal is currently open (from listing or detail).
  const [statusModalCase, setStatusModalCase] = useState<Case | null>(null);
  // Status already picked from the case page dropdown → compact popup.
  const [statusModalTarget, setStatusModalTarget] = useState<CaseStatus | undefined>(undefined);
  const closeStatusModal = () => { setStatusModalCase(null); setStatusModalTarget(undefined); };
  // Plan-limit paywall (lab only): distinct case-detail views this session + the
  // upgrade popup shown when a further case is opened past the limit.
  const [viewedCaseIds, setViewedCaseIds] = useState<Set<string>>(() => new Set());
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  // Nested rows (services, denture stages) start OPEN — this tracks the ones
  // the user has closed.
  // (live starts them closed, as UAT does, so there it tracks the ones opened).
  const [collapsedRows, setCollapsedRows] = useState<Set<string>>(new Set());
  const rowOpen = (key: string) => collapsedRows.has(key) === live;
  // Follow-up prescriptions append denture stages to existing cases — re-read
  // the stage rows whenever one lands.
  useStageAppends();
  // Denture services list their stages under the service, each with its own
  // requested delivery date. One accordion per case (in the Status column)
  // opens everything underneath: service rows, and the stages of every denture.
  const stageKey = (caseId: string, serviceId: string) => `${caseId}::${serviceId}`;
  // ONE expand control for every level (case → services, case or service →
  // stages): an arrow before the status that turns when open. Rows with
  // nothing nested get the same-width spacer so every status pill lines up.
  const expandArrow = (open: boolean, onToggle: () => void, title: string) => (
    <button
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      title={title}
      aria-expanded={open}
      className="w-6 h-6 -m-0.5 flex-shrink-0 rounded-md flex items-center justify-center text-[#717182] hover:bg-[#EEF4FF] hover:text-[#4D8EF7] transition-colors"
    >
      <ChevronRight
        className={`w-3.5 h-3.5 transition-transform ${open ? 'text-[#4D8EF7]' : ''}`}
        style={{ transform: open ? 'rotate(90deg)' : 'none' }}
      />
    </button>
  );
  // Parent of stage rows: a count pill instead of an empty cell (like "2 Services").
  const stageCountPill = (n: number, open = false) => (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap border bg-[#EEF4FF] text-[#1565C0] border-[#C8D8FC]">
      <Layers className="w-3 h-3" />
      {n} Stage{n === 1 ? '' : 's'}
      {uat && <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />}
    </span>
  );
  // The yellow Draft pill for a stage that is only on a prescription so far.
  const draftStagePill = (size: 'xs' | 'sm' = 'xs') => (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap border bg-[#FFF8E1] text-[#A16207] border-[#FDE68A] ${
      size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-2 py-px text-[10px]'
    }`}>
      <PenLine className={size === 'sm' ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
      Draft - New Stage
    </span>
  );
  const arrowSpacer = <span className="w-5 h-5 flex-shrink-0" aria-hidden />;
  // One row per STAGE, in the order they happen — no order grouping. Each row
  // carries its own status (or "Done elsewhere") and its own date; that is the
  // only place a denture shows a date in the list.
  function renderStageRows(c: Case, rawRows: StageRow[], nested = false, parentLast = true, targetFor?: (r: StageRow) => Case) {
    // Stages ordered together read as ONE row — names comma-separated, one
    // status (the next open stage's) and that stage's date.
    const groups: StageRow[][] = [];
    for (const r of rawRows) {
      const g = groups.find(g => g[0].orderIndex === r.orderIndex && g[0].doneEarlier === r.doneEarlier && g[0].status !== 'draft' === (r.status !== 'draft'));
      if (g) g.push(r); else groups.push([r]);
    }
    const rows: StageRow[] = groups.map(g => {
      const lead = g.length === 1 ? g[0] : (nextStageRow(g) ?? g[g.length - 1]);
      return { ...lead, stage: g.map(x => x.stage).join(', '), followUp: g.some(x => x.followUp) };
    });
    return rows.map((r, i) => (
      <tr
        key={`${c.id}-stage-${r.stage}`}
        onClick={() => openCase(targetFor ? targetFor(r) : c)}
        className="bg-[#FAF8FF] hover:bg-[#F5F3FF] transition-colors cursor-pointer [&>td:first-child]:rounded-l-[4px] [&>td:last-child]:rounded-r-[4px]"
      >
        <td className="pl-4 pr-1 py-2" onClick={(e) => e.stopPropagation()}>
          {isSelectable(c) && (
            <TriCheckbox
              checked={(selectedSubs.get(c.id)?.size ?? 0) >= unitIdsOf(c).length}
              onChange={() => setCaseSelected(c, (selectedSubs.get(c.id)?.size ?? 0) < unitIdsOf(c).length)}
              title={`Select ${c.id}`}
            />
          )}
        </td>
        <td className="pl-3 pr-2 py-2 relative">
          <TreeGuide depth={nested ? 2 : 1} first={i === 0} last={i === rows.length - 1} parentLast={parentLast} />
        </td>
        {visibleCols.status && (
          <td className="pr-4 py-2 whitespace-nowrap" style={{ paddingLeft: nested ? 68 : 42 }}>
            {r.status === 'draft' && !r.doneEarlier
              ? draftStagePill()
              : <StageStatusCell row={r} size="xs" />}
          </td>
        )}
        {visibleCols.score && <td className="px-4 py-2" />}
        {csEnabled && visibleCols.carestack && <td className="px-4 py-2" />}
        {visibleCols.caseId && (
          <td className={`${nested ? 'pl-8' : 'pl-4'} pr-4 py-2`}>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={`text-[11px] font-bold ${r.doneEarlier ? 'text-[#717182]' : 'text-[#5B21B6]'}`}>{r.stage}</span>
              {r.followUp && r.status !== 'draft' && (
                <span className="inline-flex items-center px-1.5 py-px rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#EEF4FF] text-[#1565C0] border border-[#C8D8FC]">New stage</span>
              )}
            </div>
          </td>
        )}
        {visibleCols.scannerDate && <td className="px-4 py-2" />}
        {visibleCols.scannerCaseId && <td className="px-4 py-2" />}
        {visibleCols.createdAt   && <td className="px-4 py-2" />}
        {visibleCols.updatedAt   && <td className="px-4 py-2 whitespace-nowrap text-xs text-[#717182]">{(targetFor ? targetFor(r) : c).updatedAt}</td>}
        {visibleCols.deliveryDate && (
          <td className="px-4 py-2 whitespace-nowrap text-[11px]">
            {r.doneEarlier
              ? <span className="text-[#A0A0B0]">{r.date ? `Done ${r.date}` : 'Done'}</span>
              : r.date ? <span className="text-[#030213]">{r.date}</span> : <span className="text-[#D97706]">No date</span>}
          </td>
        )}
        {visibleCols.patient  && <td className="px-4 py-2" />}
        {visibleCols.service  && (
          <td className="px-4 py-2" />
        )}
        {practiceMerged && <td className="px-4 py-2" />}
        {visibleCols.dentist  && <td className="px-4 py-2" />}
        {visibleCols.lab      && <td className="px-4 py-2" />}
        {practiceOwn && <td className="px-4 py-2" />}
        <td className="px-4 py-2" />
      </tr>
    ));
  }
  function toggleRow(id: string) {
    setCollapsedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  // ── Bulk selection — granular to the service item (sub-case) so multi-service
  // cases can be partially selected. Keyed caseId → Set of selected service ids.
  // Checking a case checks all of its sub-cases; a partial set renders the
  // parent checkbox indeterminate and leaves the case-level status untouched.
  const [selectedSubs, setSelectedSubs] = useState<Map<string, Set<string>>>(new Map());
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkPrintOpen, setBulkPrintOpen] = useState(false);
  // Drafts (no lifecycle status yet) and the plan-limit teaser row can't be
  // bulk-updated — same rule as the single-row "Change status" action.
  // The clinic can't change statuses by hand, but it can select the cases waiting to be
  // posted to print their labels / mark them dispatched together.
  const isSelectable = (c: Case) => isClinic ? c.status === 'ready-for-dispatch' && !offlineLabStatusFor(c.lab) : c.status !== 'draft' && !c.forceUpgrade;

  function setCaseSelected(c: Case, on: boolean) {
    setSelectedSubs(prev => {
      const next = new Map(prev);
      if (on) next.set(c.id, new Set(unitIdsOf(c)));
      else next.delete(c.id);
      return next;
    });
  }

  function toggleSubSelected(c: Case, siId: string) {
    setSelectedSubs(prev => {
      const next = new Map(prev);
      const cur = new Set(next.get(c.id) ?? []);
      if (cur.has(siId)) cur.delete(siId); else cur.add(siId);
      if (cur.size === 0) next.delete(c.id); else next.set(c.id, cur);
      return next;
    });
  }

  function clearSelection() {
    setSelectedSubs(new Map());
  }

  // Stats
  const stats = useMemo(() => ({
    total: cases.length,
    ready: cases.filter(c => c.status === 'new' || c.status === 'submitted').length,
    partial: cases.filter(c => c.status === 'in-production' || c.status === 'quality-check').length,
    missingInfo: cases.filter(c => c.hasAlert).length,
  }), [cases]);

  // Complete / Needs attention / Incomplete: the score bands behind the lab's tabs.
  function completenessOf(c: Case): 'complete' | 'attention' | 'incomplete' | null {
    const s = scoreCase(c);
    if (!s.applicable) return null;
    return s.percent >= 100 ? 'complete' : s.band === 'red' ? 'incomplete' : 'attention';
  }

  // Filter
  const filtered = useMemo(() => {
    // The mock "today" for the demo. parseDate works with the DD-MMM-YYYY strings used in mock data.
    const today = new Date(2026, 4, 19);
    const cutoff = (() => {
      if (timeFilter === 'all') return null;
      const t = new Date(today);
      if (timeFilter === '1h') t.setHours(t.getHours() - 1);
      if (timeFilter === '1d') t.setDate(t.getDate() - 1);
      if (timeFilter === '7d') t.setDate(t.getDate() - 7);
      return t;
    })();

    return cases.filter(c => {
      // Archive view shows ONLY archived; the main list excludes archived.
      if (showArchived) { if (!c.archived) return false; }
      else if (c.archived) return false;
      const q = searchQuery.toLowerCase();
      // Searching either side of a rescan pair returns both cases, so an
      // original case ID finds its rescans and vice versa (AC7).
      const linkedIds = relatedIdsOf(c.id, rescanLinks);
      const matchSearch = !q || c.patientName.toLowerCase().includes(q) || c.practice.toLowerCase().includes(q) || c.dentist.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
        || linkedIds.some(id => id.toLowerCase().includes(q));
      const rel = relationshipOf(c.id, rescanLinks);
      const matchRescan = rescanFilter === 'all' || rel === rescanFilter;
      const matchStatus  = statusFilter   === 'all' || c.status === statusFilter;
      const matchService = serviceFilter  === 'all' || c.services.includes(serviceFilter);
      const matchPractice = practiceFilter === 'all' || c.practice === practiceFilter;
      const matchDentist = dentistFilter  === 'all' || c.dentist === dentistFilter;
      const matchScanner = scannerFilter  === 'all' || c.scanner === scannerFilter;
      const matchAlert   = alertFilter    === 'all' || c.hasAlert;
      let matchDelivery = true;
      if (deliveryFilter === 'overdue')   matchDelivery = isOverdue(c.requestedDelivery);
      if (deliveryFilter === 'upcoming')  matchDelivery = !!c.requestedDelivery && !isOverdue(c.requestedDelivery);
      if (deliveryFilter === 'no-date')   matchDelivery = !c.requestedDelivery;
      // Time window — uses last-updated timestamp ("recent activity").
      const matchTime = !cutoff || parseDate(c.updatedAt) >= cutoff;
      // CareStack appointment state — 'checking' groups everything still in flight.
      let matchAppointment = true;
      if (appointmentFilter !== 'all') {
        const s: CaseCareStackSummary = summariseCase(csRecords[c.id]);
        matchAppointment = appointmentFilter === 'checking' ? (s === 'pending' || s === 'checking' || s === 'searching') : s === appointmentFilter;
      }
      if (presetFilter && !CASE_PRESETS[presetFilter].test(c)) return false;
      if (completeness !== 'all' && completenessOf(c) !== completeness) return false;
      const matchReply = !replyFilter || replyNeedsAction(replyActionFor(c.id, replyDemo));
      return matchSearch && matchStatus && matchService && matchPractice && matchDentist && matchScanner && matchAlert && matchDelivery && matchTime && matchRescan && matchAppointment && matchReply;
    });
  }, [cases, showArchived, searchQuery, statusFilter, serviceFilter, practiceFilter, dentistFilter, scannerFilter, alertFilter, deliveryFilter, timeFilter, rescanFilter, rescanLinks, appointmentFilter, csRecords, replyFilter, replyDemo, presetFilter, completeness]);

  // How many replies are waiting on the lab — the quick filter's red count.
  const repliesToReview = useMemo(
    () => cases.filter(c => !c.archived && replyNeedsAction(replyActionFor(c.id, replyDemo))).length,
    [cases, replyDemo],
  );

  // Archived count for the toggle label.
  const archivedCount = useMemo(() => cases.filter(c => c.archived).length, [cases]);

  // Sort
  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (colSort) {
      arr.sort((a, b) => {
        const da = parseDate(colSort === 'createdAt' ? a.createdAt : a.updatedAt).getTime();
        const db = parseDate(colSort === 'createdAt' ? b.createdAt : b.updatedAt).getTime();
        return colDir === 'asc' ? da - db : db - da;
      });
      return arr;
    }
    switch (sortBy) {
      case 'name-asc':       arr.sort((a, b) => a.patientName.localeCompare(b.patientName)); break;
      case 'name-desc':      arr.sort((a, b) => b.patientName.localeCompare(a.patientName)); break;
      case 'created-newest': arr.sort((a, b) => parseDate(b.createdAt).getTime() - parseDate(a.createdAt).getTime()); break;
      case 'created-oldest': arr.sort((a, b) => parseDate(a.createdAt).getTime() - parseDate(b.createdAt).getTime()); break;
      case 'updated-newest': arr.sort((a, b) => parseDate(b.updatedAt).getTime() - parseDate(a.updatedAt).getTime()); break;
    }
    // Cases waiting to be printed and shipped need the clinic's action — keep
    // them at the top whatever the sort (the demo clock puts a new case
    // behind older seeded ones otherwise).
    if (portal === 'clinic') arr.sort((a, b) => Number(b.status === 'ready-for-dispatch') - Number(a.status === 'ready-for-dispatch'));
    return arr;
  }, [filtered, sortBy, colSort, colDir, portal]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / itemsPerPage));
  const paginated = sorted.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // CareStack validation is a background job that runs after case creation —
  // for the demo it kicks off for the rows on screen, so the column shows real
  // states (Linked / Appointment required …) without opening each case.
  useEffect(() => {
    if (!csEnabled) return;
    paginated.forEach(c => { if (c.status !== 'draft') ensureCaseValidation(c); });
  }, [csEnabled, paginated]);

  // Header select-all is scoped to the current page (matching the Invoices
  // pattern): checked when every eligible case on the page is fully selected,
  // indeterminate when only some rows/services are.
  const pageSelectable = paginated.filter(isSelectable);
  const pageAllSelected = pageSelectable.length > 0 && pageSelectable.every(c => (selectedSubs.get(c.id)?.size ?? 0) >= unitIdsOf(c).length);
  const pageSomeSelected = pageSelectable.some(c => (selectedSubs.get(c.id)?.size ?? 0) > 0);
  function toggleSelectPage() {
    setSelectedSubs(prev => {
      const next = new Map(prev);
      if (pageAllSelected) pageSelectable.forEach(c => next.delete(c.id));
      else pageSelectable.forEach(c => next.set(c.id, new Set(unitIdsOf(c))));
      return next;
    });
  }

  function handleColSort(col: SortColumn) {
    if (colSort === col) setColDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setColSort(col); setColDir('desc'); }
    setCurrentPage(1);
  }

  function clearFilters() {
    setSearchQuery('');
    setPresetFilter(null);
    setCompleteness('all');
    setReplyFilter(false);
    setStatusFilter('all');
    setServiceFilter('all');
    setPracticeFilter('all');
    setDentistFilter('all');
    setScannerFilter('all');
    setAlertFilter('all');
    setDeliveryFilter('all');
    setTimeFilter('all');
    setRescanFilter('all');
    setAppointmentFilter('all');
    setCurrentPage(1);
  }

  // Filter option lists for the drawer — values are 'all' + every unique value
  // present in the current case list.
  const statusOptions   = useMemo(() => [{ value: 'all', label: 'All Statuses' }, ...(isClinic ? ['ready-for-dispatch' as CaseStatus] : []).concat(STATUSES).map(s => ({ value: s, label: STATUS_LABEL[s] }))], [isClinic]);
  const serviceOptions  = useMemo(() => [{ value: 'all', label: 'All Services' },  ...Array.from(new Set(cases.flatMap(c => c.services))).sort().map(s => ({ value: s, label: s }))], [cases]);
  const practiceOptions = useMemo(() => [{ value: 'all', label: 'All Practices' }, ...Array.from(new Set(cases.map(c => c.practice))).sort().map(p => ({ value: p, label: p }))], [cases]);
  const dentistOptions  = useMemo(() => [{ value: 'all', label: 'All Dentists' },  ...Array.from(new Set(cases.map(c => c.dentist))).sort().map(d => ({ value: d, label: d }))], [cases]);
  const scannerOptions  = useMemo(() => [{ value: 'all', label: 'All Scanners' },  ...Array.from(new Set(cases.map(c => c.scanner))).sort().map(s => ({ value: s, label: s }))], [cases]);
  const alertOptions    = [
    { value: 'all',    label: 'All cases (with or without alert)' },
    { value: 'alerts', label: 'Cases with active alerts' },
  ];
  const rescanOptions = [
    { value: 'all',      label: 'All cases' },
    { value: 'rescan',   label: 'Rescan cases only' },
    { value: 'original', label: 'Originals with rescans' },
  ];
  const deliveryOptions = [
    { value: 'all',      label: 'All delivery dates' },
    { value: 'overdue',  label: 'Overdue' },
    { value: 'upcoming', label: 'Upcoming (not yet due)' },
    { value: 'no-date',  label: 'No delivery date set' },
  ];
  const appointmentOptions = [
    { value: 'all',                label: 'All cases' },
    { value: 'linked',             label: 'Linked' },
    { value: 'required',           label: 'Appointment required' },
    { value: 'not-required',       label: 'Not required' },
    { value: 'mapping-incomplete', label: 'Mapping incomplete' },
    { value: 'checking',           label: 'Checking / finding appointment' },
  ];

  // Count of currently-active drawer filters (used for the chip group below)
  const activeFilters: { label: string; value: string; onClear: () => void }[] = [];
  if (statusFilter   !== 'all') activeFilters.push({ label: 'Status',    value: STATUS_LABEL[statusFilter as CaseStatus], onClear: () => setStatusFilter('all') });
  if (serviceFilter  !== 'all') activeFilters.push({ label: 'Service',   value: serviceFilter,                            onClear: () => setServiceFilter('all') });
  if (practiceFilter !== 'all') activeFilters.push({ label: 'Practice',  value: practiceFilter,                           onClear: () => setPracticeFilter('all') });
  if (dentistFilter  !== 'all') activeFilters.push({ label: 'Dentist',   value: dentistFilter,                            onClear: () => setDentistFilter('all') });
  if (scannerFilter  !== 'all') activeFilters.push({ label: 'Scanner',   value: scannerFilter,                            onClear: () => setScannerFilter('all') });
  if (alertFilter    !== 'all') activeFilters.push({ label: 'Alerts',    value: 'With alerts',                            onClear: () => setAlertFilter('all') });
  if (deliveryFilter !== 'all') activeFilters.push({ label: 'Delivery',  value: deliveryOptions.find(o => o.value === deliveryFilter)?.label ?? deliveryFilter, onClear: () => setDeliveryFilter('all') });
  if (rescanFilter   !== 'all') activeFilters.push({ label: 'Rescan',    value: rescanOptions.find(o => o.value === rescanFilter)?.label ?? rescanFilter,       onClear: () => setRescanFilter('all') });
  if (presetFilter) activeFilters.push({ label: 'Showing', value: CASE_PRESETS[presetFilter].label, onClear: () => setPresetFilter(null) });
  if (replyFilter) activeFilters.push({ label: 'Quick filter', value: 'Replies to review', onClear: () => setReplyFilter(false) });
  if (appointmentFilter !== 'all') activeFilters.push({ label: 'Appointment', value: appointmentOptions.find(o => o.value === appointmentFilter)?.label ?? appointmentFilter, onClear: () => setAppointmentFilter('all') });

  const sortOptions = [
    { value: 'created-newest', label: 'Created (Newest)' },
    { value: 'created-oldest', label: 'Created (Oldest)' },
    { value: 'updated-newest', label: 'Updated (Newest)' },
    { value: 'name-asc',       label: 'Name A–Z' },
    { value: 'name-desc',      label: 'Name Z–A' },
  ];

  // Draft cases route to the case-creation flow instead of the read-only
  // detail page — they get prefilled from the imported email/manual seed.
  function openCase(c: Case, opts?: OpenCaseOptions) {
    // Clinic + lab pass onOpenDraft → a draft opens the QuickCreate screen
    // pre-filled (in draft state) instead of the read-only Case Detail page.
    if (c.status === 'draft' && onOpenDraft) {
      onOpenDraft(c);
      return;
    }
    // Demo seed: this case always surfaces the upgrade popup, so it works as a
    // standalone showcase even before the view quota is reached.
    if (c.forceUpgrade) {
      setSelectedCase(c);
      onCaseSelected?.(c.id);
      setUpgradeOpen(true);
      return;
    }
    // Plan-limit paywall: once the lab has viewed its quota of distinct cases,
    // opening a further one surfaces the upgrade popup over the case.
    if (caseViewLimit != null && !viewedCaseIds.has(c.id) && viewedCaseIds.size >= caseViewLimit) {
      setSelectedCase(c);
      onCaseSelected?.(c.id);
      setUpgradeOpen(true);
      return;
    }
    if (caseViewLimit != null) setViewedCaseIds(prev => new Set(prev).add(c.id));
    setSelectedCase(c);
    onCaseSelected?.(c.id, opts);
  }

  // Archive / unarchive a case. Updates the list AND the open detail snapshot
  // so the detail page reflects the new state immediately.
  function toggleArchive(c: Case) {
    const nextArchived = !c.archived;
    setCases(prev => prev.map(x => x.id === c.id ? { ...x, archived: nextArchived } : x));
    setSelectedCase(prev => prev && prev.id === c.id ? { ...prev, archived: nextArchived } : prev);
    setGridMenuOpen(null);
    toast.success(`${c.id} ${nextArchived ? 'archived' : 'restored'}`);
  }

  // Apply a status change to a case (from the listing or the detail page),
  // updating both the list and the open detail snapshot. When an override is
  // supplied it's recorded on the case so the reason + who/when shows everywhere.
  function applyStatusChange(c: Case, toStatus: CaseStatus, override?: StatusOverride, quiet = false) {
    setCases(prev => prev.map(x => x.id === c.id ? { ...x, status: toStatus, statusOverride: override ?? x.statusOverride } : x));
    setSelectedCase(prev => prev && prev.id === c.id ? { ...prev, status: toStatus, statusOverride: override ?? prev.statusOverride } : prev);
    if (!quiet) {
      if (override) toast.success(`${c.id} → ${STATUS_LABEL[toStatus]} (override recorded)`);
      else toast.success(`${c.id} → ${STATUS_LABEL[toStatus]}`);
    }
    if (!quiet && toStatus !== c.status && (scannerSyncUnsupported(c, toStatus) || (showStatusReachNotice && !reachFor(c).reaches))) {
      toast.info(SCANNER_SYNC_COPY);
    }
    // CareStack milestones — mirrored onto the linked appointment as notes and
    // emailed to the practice. Accepted by Lab = In Production; Shipped asks
    // for courier/tracking; Received by Practice = Delivered.
    if (csEnabled && toStatus !== c.status) {
      if (toStatus === 'in-production') recordAcceptance(c, CURRENT_USER);
      if (toStatus === 'shipped' && !hasShipment(c.id)) setShipmentModalCase({ ...c, status: 'shipped' });
      if (toStatus === 'delivered' && !hasReceipt(c.id)) recordReceipt(c, { receivedAt: new Date().toISOString(), receivedBy: CURRENT_USER });
    }
  }

  // Delivery / due date edited on the detail page — keep list + open snapshot
  // in step (the CareStack history + notifications are recorded by the caller).
  function applyDeliveryDateChange(c: Case, next: string) {
    setCases(prev => prev.map(x => x.id === c.id ? { ...x, requestedDelivery: next || null } : x));
    setSelectedCase(prev => prev && prev.id === c.id ? { ...prev, requestedDelivery: next || null } : prev);
  }

  // Missing requirements for the case in the status modal — drives whether an
  // override reason is required.
  const statusModalMissing = useMemo(() => {
    if (!statusModalCase) return [];
    const sc = scoreCase(statusModalCase);
    return sc.applicable ? sc.services.filter(s => s.configured).flatMap(s => s.fields.filter(f => !f.filled).map(f => f.label)) : [];
  }, [statusModalCase, scoreCase]);

  // A status picked from the case page dropdown (live-portal pattern). Goes
  // straight through unless something needs the user first: missing
  // information (override reason) or a change that stays in Smile Genius.
  function pickStatus(c: Case, toStatus: CaseStatus) {
    if (toStatus === c.status) return;
    const sc = scoreCase(c);
    const missing = sc.applicable ? sc.services.filter(s => s.configured).some(s => s.fields.some(f => !f.filled)) : false;
    const stays = scannerSyncUnsupported(c, toStatus) || (!!showStatusReachNotice && !reachFor(c).reaches);
    if (!missing && !stays) { applyStatusChange(c, toStatus); return; }
    setStatusModalTarget(toStatus);
    setStatusModalCase(c);
  }

  // The current bulk selection, resolved against the live case list. Selection
  // survives paging/filtering — the bulk bar reflects everything checked so far.
  const selectionSummary = useMemo(() => {
    const entries: BulkSelection[] = [];
    let unitCount = 0;
    for (const c of cases) {
      const sel = selectedSubs.get(c.id);
      if (!sel || sel.size === 0) continue;
      unitCount += sel.size;
      entries.push({ c, subIds: sel, full: sel.size >= unitIdsOf(c).length });
    }
    return { entries, caseCount: entries.length, unitCount };
  }, [cases, selectedSubs]);

  // Missing requirements per selected case — any hit forces the override-reason
  // step in the bulk modal (same gate as the single-case flow).
  const bulkMissing = useMemo(() => {
    const m = new Map<string, string[]>();
    if (!bulkModalOpen) return m;
    for (const { c } of selectionSummary.entries) {
      const sc = scoreCase(c);
      const miss = sc.applicable ? sc.services.filter(s => s.configured).flatMap(s => s.fields.filter(f => !f.filled).map(f => f.label)) : [];
      if (miss.length > 0) m.set(c.id, miss);
    }
    return m;
  }, [bulkModalOpen, selectionSummary, scoreCase]);

  // Apply the confirmed bulk update: every checked service (sub-case) moves to
  // the target status; fully-selected cases also move their case-level status,
  // while partially-selected cases keep it. Cases missing required info get the
  // override recorded, mirroring the single-case flow.
  function applyBulkStatusChange(toStatus: CaseStatus, reason?: string, notes?: string) {
    const { entries, caseCount, unitCount } = selectionSummary;
    const byId = new Map(entries.map(e => [e.c.id, e]));
    setCases(prev => prev.map(c => {
      const e = byId.get(c.id);
      if (!e) return c;
      const missing = bulkMissing.get(c.id) ?? [];
      const override: StatusOverride | undefined = reason && missing.length > 0
        ? { reason, notes: notes?.trim() || undefined, by: CURRENT_USER, at: formatNow(), fromStatus: c.status, toStatus, missing }
        : undefined;
      return {
        ...c,
        serviceItems: c.serviceItems.map(si => e.subIds.has(si.id) ? { ...si, status: toStatus } : si),
        status: e.full ? toStatus : c.status,
        statusOverride: override ?? c.statusOverride,
      };
    }));
    toast.success(
      `${caseCount} case${caseCount === 1 ? '' : 's'} updated → ${STATUS_LABEL[toStatus]}` +
      (unitCount > caseCount ? ` (${unitCount} services)` : '')
    );
    setBulkModalOpen(false);
    clearSelection();
  }

  if (selectedCase) {
    // Drafts route to the QuickCreate flow via onOpenDraft, so selectedCase
    // here is always a non-draft case opening the read-only detail. (The
    // supplier portal, which has no draft flow, can still open a draft here.)
    return (
      <>
        <CaseDetailPage
          caseData={selectedCase as any}
          onBack={() => { setSelectedCase(null); onCaseSelected?.(null); }}
          onArchiveToggle={() => toggleArchive(selectedCase)}
          // Clinics can't change a status by hand: receiving is their only way.
          onRequestStatusChange={isClinic ? undefined : () => setStatusModalCase(selectedCase)}
          onPickStatus={isClinic ? undefined : (s) => pickStatus(selectedCase, s as CaseStatus)}
          // Dispatching a Ready for Dispatch case speaks for itself: the detail page shows its own single confirmation.
          onSetStatus={(toStatus) => applyStatusChange(selectedCase, toStatus, undefined, selectedCase.status === 'ready-for-dispatch')}
          onDeliveryDateChange={(next) => applyDeliveryDateChange(selectedCase, next)}
          onRequestShipmentDetails={() => setShipmentModalCase(selectedCase)}
          showOfflineLabNotice={showOfflineLabNotice}
          showConnectEmailNotice={showConnectEmailNotice}
          statusReach={showStatusReachNotice ? reachFor(selectedCase) : undefined}
          viewerPortal={portal}
          listLabel={backLabel ?? (isClinic ? 'Lab Work' : 'Cases')}
          layout={detailLayout}
          allCases={cases}
          onOpenRelatedCase={(id) => {
            const target = cases.find(c => c.id === id);
            if (!target) return;
            setSelectedCase(target);
            onCaseSelected?.(target.id);
          }}
          onOpenDraftCase={(id) => {
            const target = cases.find(c => c.id === id);
            if (target) openCase(target);
          }}
        />
        {shipmentModalCase && (
          <ShipmentDetailsModal caseData={shipmentModalCase} onClose={() => setShipmentModalCase(null)} currentUser={CURRENT_USER} />
        )}
        {statusModalCase && (
          <StatusChangeModal
            caseData={statusModalCase}
            missing={statusModalMissing}
            reach={showStatusReachNotice ? reachFor(statusModalCase) : undefined}
            initialStatus={statusModalTarget}
            onClose={closeStatusModal}
            onConfirm={(toStatus, override) => { applyStatusChange(statusModalCase, toStatus, override); closeStatusModal(); }}
          />
        )}
        {upgradeOpen && (
          <UpgradeModal
            onUpgrade={() => { setUpgradeOpen(false); toast.success('Redirecting to billing — upgrade flow (demo)'); }}
            onBack={() => { setUpgradeOpen(false); setSelectedCase(null); onCaseSelected?.(null); }}
          />
        )}
      </>
    );
  }

  function ColSortIcon({ col }: { col: SortColumn }) {
    if (colSort !== col) return <ChevronsUpDown className="w-3.5 h-3.5 text-[#B0B0C0]" />;
    return colDir === 'asc'
      ? <ChevronUp className="w-3.5 h-3.5 text-[#4D8EF7]" />
      : <ChevronDown className="w-3.5 h-3.5 text-[#4D8EF7]" />;
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">

      {/* Scanner token expiry (lab only) — a lapsed token silently stops case
          imports, so the reminder rides above the case list until the lab
          reconnects. Informational; it never blocks the list. */}
      {showScannerExpiryNotice && <ScannerExpiryNotice className="mb-5" />}

      {uat && (
        <>
          <div className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 ${isClinic ? 'mb-4' : 'mb-5'}`}>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-semibold text-[#030213]">{isClinic ? 'Lab Work' : 'Cases'}</h1>
                {!isClinic && <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold text-white tabular-nums bg-gradient-to-r from-[#7F76E8] to-[#3A74DC]">{cases.filter(c => !c.archived).length}</span>}
              </div>
              {isClinic && <p className="text-sm text-[#5A5568] mt-1">Manage and track all lab work for your practice</p>}
            </div>
            {onCreateCase && <UatButton onClick={onCreateCase}>{isClinic ? 'Create Lab Work' : 'Create Case'}</UatButton>}
          </div>
          {isClinic && <div className="mb-5"><TotalCard outlined label="Total Lab Work" value={cases.filter(c => !c.archived).length} /></div>}
        </>
      )}

      {/* Header — count badge inline with title, no separate card */}
      <div className={uat ? 'hidden' : 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6'}>
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#030213]">{isClinic ? 'Lab Work' : 'Cases'}</h1>
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-semibold text-[#1565C0] border"
              style={{
                background: 'linear-gradient(white, white) padding-box, linear-gradient(to right, #4D8EF7, #A59DFF) border-box',
                border: '2px solid transparent',
              }}
            >
              {cases.length}
            </span>
          </div>
          <p className="text-sm text-[#717182]">
            {isClinic ? 'Track the work you’ve sent to your labs' : 'Manage and track all lab cases across your practices'}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {onCreateCase && (
            <Button
              variant="primary"
              icon={<Plus className="w-5 h-5" />}
              className="whitespace-nowrap"
              onClick={onCreateCase}
            >
              New Case
            </Button>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-6">
        <div className={uat ? 'flex flex-wrap md:flex-nowrap items-center gap-3 [&>div:first-child]:min-w-[220px]' : 'flex items-center gap-3'}>
          <SearchInput
            placeholder={uat ? `Search by case ID, patient name or ID, scanner order ID, lab, practice, dentist or service...` : 'Search by patient, practice, dentist, or case ID...'}
            value={searchQuery}
            onChange={(v) => { setSearchQuery(v); setCurrentPage(1); }}
          />
          {(!live || isClinic) && <SortDropdown
            options={sortOptions}
            value={sortBy}
            onChange={(v) => { setSortBy(v); setColSort(null); setCurrentPage(1); }}
          />}
          {!uat && <button
            onClick={() => setViewMode(viewMode === 'table' ? 'grid' : 'table')}
            className="p-3 bg-white border border-[#E0E0E6] hover:bg-[#F8F9FC] rounded-lg transition-colors flex-shrink-0"
            title={viewMode === 'table' ? 'Grid view' : 'Table view'}
          >
            {viewMode === 'table' ? (
              <Grid3x3 className="w-5 h-5 text-[#717182]" />
            ) : (
              <List className="w-5 h-5 text-[#717182]" />
            )}
          </button>}
          <button
            onClick={() => setFilterDrawerOpen(true)}
            className="relative p-3 bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 rounded-lg transition-opacity flex-shrink-0"
            title="Filters"
          >
            <Filter className="w-5 h-5 text-white" />
            {activeFilters.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#4D8EF7] text-[10px] font-bold flex items-center justify-center ring-2 ring-white shadow">
                {activeFilters.length}
              </span>
            )}
          </button>
          {/* View Archived toggle — matches the Suppliers / Practices pattern */}
          <button
            onClick={() => { setShowArchived(s => !s); setCurrentPage(1); clearSelection(); }}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium border transition-colors flex-shrink-0 whitespace-nowrap ${
              showArchived
                ? 'bg-[#F3F3F5] text-[#030213] border-[#BDBDBD]'
                : 'bg-white text-[#5A5568] border-[#E0E0E6] hover:bg-[#F8F9FC]'
            }`}
            title={showArchived ? 'Back to active cases' : 'View archived cases'}
          >
            <Archive className="w-4 h-4" />
            {showArchived ? 'Hide Archived' : `View Archived (${archivedCount})`}
          </button>
        </div>

        {/* Quick filters (lab) — what needs acting on, with a red count. */}
        {!live && !isClinic && !showArchived && (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => { setReplyFilter(f => !f); setCurrentPage(1); }}
              aria-pressed={replyFilter}
              title="Cases where the dentist replied and the lab still has changes to review or files to link"
              className={`inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                replyFilter
                  ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                  : 'bg-white border-[#E0E0E6] text-[#5A5568] hover:border-[#FDE68A] hover:bg-[#FFFBEB]'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Replies to review
              <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${repliesToReview > 0 ? 'bg-[#D4183D] text-white' : 'bg-[#F3F3F5] text-[#A0A0B0]'}`}>
                {repliesToReview}
              </span>
            </button>
            {uat && <FilesToMatchPill />}
          </div>
        )}

        {/* UAT's lab list: tabs by completeness, then three activity cards. */}
        {uat && !isClinic && !showArchived && (() => {
          const active = cases.filter(c => !c.archived);
          const tabs = [
            { id: 'all', label: 'All Cases', icon: <List />, n: active.length },
            { id: 'complete', label: 'Complete', icon: <CheckCircle2 />, n: active.filter(c => completenessOf(c) === 'complete').length },
            { id: 'attention', label: 'Needs Attention', icon: <Clock />, n: active.filter(c => completenessOf(c) === 'attention').length },
            { id: 'incomplete', label: 'Incomplete', icon: <AlertTriangle />, n: active.filter(c => completenessOf(c) === 'incomplete').length },
          ] as const;
          const cards = [
            { label: 'Last Hour', sub: 'Recent activity', n: 0, icon: <Clock />, tone: 'bg-[#FBD5D5] text-[#8A1F1F]' },
            { label: 'New Cases Today', sub: 'Last 24 hours', n: active.filter(c => daysAgo(c.createdAt) >= 0 && daysAgo(c.createdAt) <= 1).length, icon: <Package />, tone: 'bg-[#DAD4B8] text-[#4F481F]' },
            { label: 'This Week', sub: '', n: active.filter(c => daysAgo(c.createdAt) >= 0 && daysAgo(c.createdAt) <= 7).length, icon: <CalendarRange />, tone: 'bg-[#FFCBA4] text-[#8A3D06]' },
          ];
          return (
            <>
              <div role="tablist" aria-label="Completeness" className="flex flex-wrap items-center gap-1 mt-4">
                {tabs.map(t => {
                  const on = completeness === t.id;
                  return (
                    <button key={t.id} role="tab" aria-selected={on} onClick={() => { setCompleteness(t.id); setCurrentPage(1); }}
                      className={`inline-flex items-center gap-2 h-11 px-4 rounded-lg text-sm transition-colors [&>svg]:w-4 [&>svg]:h-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7] ${on ? 'bg-white border border-[#E6EAF2] shadow-sm font-semibold text-[#030213] [&>svg]:text-[#4D8EF7]' : 'text-[#5A6478] hover:bg-white'}`}>
                      {t.icon}{t.label}
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${on ? 'text-white bg-[#3578E5]' : 'bg-[#E4E9F1] text-[#3A3A4A]'}`}>{t.n}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                {cards.map(c => (
                  <div key={c.label} className="bg-white border border-[#E6EAF2] rounded-lg px-4 py-3 flex items-center gap-4 shadow-sm">
                    <span className="text-2xl text-[#030213] tabular-nums">{c.n}</span>
                    <span className="leading-tight"><span className="block text-sm text-[#030213]">{c.label}</span>{c.sub && <span className="block text-xs text-[#5A5568]">{c.sub}</span>}</span>
                    <span className={`ml-auto w-9 h-9 rounded-md flex items-center justify-center [&>svg]:w-5 [&>svg]:h-5 ${c.tone}`}>{c.icon}</span>
                  </div>
                ))}
              </div>
            </>
          );
        })()}

        {/* Active filter chips — surfaces every drawer filter that's been applied */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="text-sm text-[#717182]">Active Filters:</span>
            {activeFilters.map((f) => (
              <div key={`${f.label}-${f.value}`} className="inline-flex items-center gap-2 px-3 py-1 bg-[#E3F2FD] text-[#1565C0] rounded-full text-sm">
                <span><span className="font-medium">{f.label}:</span> {f.value}</span>
                <button onClick={() => { f.onClear(); setCurrentPage(1); }} className="hover:text-[#D4183D] transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear All
            </Button>
          </div>
        )}
      </div>

      {/* Bulk action bar — appears when any case/service row is selected */}
      {selectionSummary.caseCount > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 px-4 py-3 bg-[#EEF4FF] border border-[#C8D8FC] rounded-xl">
          <span className="text-sm font-semibold text-[#1565C0]">
            {selectionSummary.caseCount} case{selectionSummary.caseCount === 1 ? '' : 's'} selected
            {selectionSummary.unitCount > selectionSummary.caseCount && (
              <span className="font-normal"> · {selectionSummary.unitCount} services</span>
            )}
          </span>
          <button
            onClick={clearSelection}
            className="text-sm text-[#717182] hover:text-[#030213] underline underline-offset-2 transition-colors"
          >
            Clear selection
          </button>
          <div className="ml-auto flex items-center gap-2">
            {isClinic ? (
              <Button variant="primary" size="sm" icon={<Printer className="w-4 h-4" />} onClick={() => setBulkPrintOpen(true)}>
                Print labels
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={() => setBulkModalOpen(true)}
              >
                Update Status
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Empty state */}
      {sorted.length === 0 && (
        <div className="bg-white rounded-lg border border-[#E0E0E6] flex flex-col items-center justify-center py-20 text-center">
          <Package className="w-12 h-12 text-[#E0E0E6] mb-4" />
          <p className="text-[#030213] font-medium mb-1">No cases found</p>
          <p className="text-sm text-[#717182] mb-4">Try adjusting your search or filters</p>
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>
        </div>
      )}

      {/* TABLE VIEW */}
      {sorted.length > 0 && viewMode === 'table' && (
        <div className={uat ? 'bg-white rounded-xl border border-[#E6EAF2] overflow-hidden' : 'bg-[#F3F3F5] rounded-xl border border-[#E0E0E6] overflow-hidden'}>
          <div className="overflow-x-auto">
            <table className={uat ? `w-full min-w-[940px] border-separate border-spacing-0 [&_td]:border-b [&_td]:border-[#F0EFF6] [&_td]:!rounded-none ${isClinic ? '' : '[&_tbody_td:first-child]:border-l-4 [&_tbody_td:first-child]:border-l-[#22B95B]'}` : 'w-full min-w-[940px] border-separate border-spacing-y-1'}>
              <thead>
                <tr className="bg-[#F3F3F5] [&>th]:border-b [&>th]:border-[#E0E0E6]">
                  {/* Select-all — scoped to the current page */}
                  <th className="w-8 pl-4 pr-1 py-3" onClick={(e) => e.stopPropagation()}>
                    <TriCheckbox
                      checked={pageAllSelected}
                      indeterminate={!pageAllSelected && pageSomeSelected}
                      onChange={toggleSelectPage}
                      disabled={pageSelectable.length === 0}
                      title="Select all on this page"
                    />
                  </th>
                  <th className="w-12 px-4 py-3"></th>
                  {visibleCols.status && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">Status</th>
                  )}
                  {visibleCols.score && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">Score</th>
                  )}
                  {csEnabled && visibleCols.carestack && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">Appointment</th>
                  )}
                  {visibleCols.caseId && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">Case ID</th>
                  )}
                  {visibleCols.scannerDate && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">Scanner Creation Date</th>
                  )}
                  {visibleCols.scannerCaseId && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">Scanner Case ID</th>
                  )}
                  {visibleCols.createdAt && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">
                      <button className="inline-flex items-center gap-1 hover:text-[#030213] transition-colors" onClick={() => handleColSort('createdAt')}>
                        Created On
                        <ColSortIcon col="createdAt" />
                      </button>
                    </th>
                  )}
                  {visibleCols.updatedAt && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">
                      <button className="inline-flex items-center gap-1 hover:text-[#030213] transition-colors" onClick={() => handleColSort('updatedAt')}>
                        Updated On
                        <ColSortIcon col="updatedAt" />
                      </button>
                    </th>
                  )}
                  {visibleCols.deliveryDate && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider whitespace-nowrap">{COL_LABELS.deliveryDate}</th>
                  )}
                  {visibleCols.patient && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider">Patient</th>
                  )}
                  {visibleCols.service && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider">Service</th>
                  )}
                  {practiceMerged && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider">Practice / Dentist</th>
                  )}
                  {visibleCols.dentist && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider">Dentist</th>
                  )}
                  {visibleCols.lab && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider">Lab</th>
                  )}
                  {practiceOwn && (
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#717182] uppercase tracking-wider">Practice</th>
                  )}
                  {/* Settings / column picker — last column. Sticky so the
                      actions column never scrolls out of reach when many
                      columns overflow horizontally. */}
                  <th className="text-right px-4 py-3 sticky right-0 z-20 bg-transparent" onClick={(e) => e.stopPropagation()}>
                    <div className="relative inline-block" ref={colMenuRef}>
                      <button
                        onClick={() => setColMenuOpen((v) => !v)}
                        title="Customise columns"
                        className="p-1.5 rounded-lg text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
                      >
                        <Settings2 className="w-4 h-4" />
                      </button>
                      {colMenuOpen && (
                        <div className="absolute right-0 top-full mt-1 z-30 w-64 bg-white border border-[#E0E0E6] rounded-xl shadow-2xl py-2">
                          <div className="px-3 py-1.5 text-[10px] font-bold text-[#A0A0B0] uppercase tracking-widest">Columns</div>
                          <div className="max-h-[260px] overflow-y-auto">
                            {(Object.keys(COL_LABELS) as ColId[]).filter(id => (id !== 'carestack' || csEnabled) && (id !== 'scannerCaseId' || uat)).map((id) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => toggleCol(id)}
                                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F8F9FC] transition-colors text-left normal-case"
                              >
                                <span className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                                  visibleCols[id] ? 'bg-[#4D8EF7] border-[#4D8EF7]' : 'bg-white border-[#D4CEE1]'
                                }`}>
                                  {visibleCols[id] && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                                </span>
                                <span className="text-sm text-[#030213]">{COL_LABELS[id]}</span>
                              </button>
                            ))}
                          </div>
                          <div className="px-3 pt-2 mt-1 border-t border-[#F0EFF6]">
                            <button
                              type="button"
                              onClick={() => { persistCols(); setColMenuOpen(false); }}
                              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
                            >
                              Save this preference
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginated.map(c => {
                  // The lab's latest due-date change is the date the case is
                  // working to — it wins over the original requested date.
                  const dueDateChange = latestDueDateChange(c.id, dueDateChanges);
                  // No case-level date where dates live lower down: a
                  // single-service denture dates each stage, a multi-service
                  // case dates each service. Their dates show on the child rows.
                  const soloDenture = c.serviceItems.length === 1 && isDentureService(c.serviceItems[0].name) && c.status !== 'draft'
                    ? c.serviceItems[0] : null;
                  const soloStageRows = soloDenture ? stageRowsFor(c.id, c.createdAt, soloDenture) : [];
                  // A draft Rx that matches an existing denture case: the matched
                  // case's stage orders hang under it (opening that case), with
                  // only the new stage(s) as the draft.
                  const draftDenture = c.status === 'draft' && c.serviceItems.length === 1 && isDentureService(c.serviceItems[0].name)
                    ? c.serviceItems[0] : null;
                  const followUpMatch = draftDenture
                    ? findFollowUpMatch(
                        { patientName: c.patientName, practice: c.practice, dentist: c.dentist, serviceName: draftDenture.name },
                        draftDenture.stages ?? [],
                        mockCases,
                      )
                    : null;
                  const followUpRows: StageRow[] = followUpMatch && draftDenture
                    ? [
                        ...followUpMatch.existing,
                        ...followUpMatch.toAdd.map((stage): StageRow => ({
                          stage, date: draftDenture.stageDates?.[stage] ?? null, status: 'draft',
                          orderIndex: 99, doneEarlier: false, followUp: true,
                        })),
                      ]
                    : [];
                  const isExpanded = rowOpen(c.id);
                  const isMulti = c.serviceItems.length > 1;
                  const dateScope: 'stage' | 'service' | null =
                    isMulti ? 'service'
                    : c.serviceItems.length === 1 && isDentureService(c.serviceItems[0].name) ? 'stage'
                    : null;
                  const effectiveDelivery = dueDateChange?.next ?? (dateScope ? null : c.requestedDelivery);
                  const overdue = isOverdue(effectiveDelivery);
                  // The email reply demo shows what the lab saved from the reply.
                  const caseScore = scoreCase(mergeEmailReplyDemo(c, replyDemo));
                  const replyAction = replyActionFor(c.id, replyDemo);
                  // Plan-limit teaser (lab): the paywalled demo case appears in the
                  // list with its data blurred and an "Upgrade plan" CTA where the
                  // status would be. Clicking anywhere raises the upgrade modal.
                  const locked = c.forceUpgrade === true;
                  const lockBlur = locked ? 'blur-[3px] select-none pointer-events-none' : '';
                  // Unread replies from the dentist. Unlike the other row
                  // actions these are always on show — an unanswered reply is
                  // news, and the lab shouldn't have to hover every row to
                  // find it.
                  const waReply = !live && !locked && (c.whatsappReplyReceived || hasWhatsAppReply(c.id, allComms));
                  const emailReply = !live && !locked && (c.emailReplyReceived || hasEmailReply(c.id, allComms) || replyNeedsAction(replyAction));
                  return (
                    <React.Fragment key={c.id}>
                    {/* ── Parent row ── */}
                    <tr onClick={followUpRows.length > 0 ? undefined : () => openCase(c)} className={`group bg-white transition-colors relative ${followUpRows.length > 0 ? '' : 'hover:bg-[#F8F9FC] cursor-pointer'} [&>td:first-child]:rounded-l-[4px] [&>td:last-child]:rounded-r-[4px]`}>
                      {/* Bulk-select checkbox — checking a multi-service case
                          checks every sub-case; partial sub-case selection shows
                          the indeterminate dash. Drafts/locked rows are exempt. */}
                      <td className="pl-4 pr-1 py-3" onClick={(e) => e.stopPropagation()}>
                        {isSelectable(c) && (() => {
                          const sel = selectedSubs.get(c.id);
                          const fullSel = !!sel && sel.size >= unitIdsOf(c).length;
                          const partialSel = !!sel && sel.size > 0 && !fullSel;
                          return (
                            <TriCheckbox
                              checked={fullSel}
                              indeterminate={partialSel}
                              onChange={() => setCaseSelected(c, !fullSel)}
                              title={isMulti ? 'Select case (all services)' : 'Select case'}
                            />
                          );
                        })()}
                      </td>
                      <td className={`pl-3 pr-2 py-3 relative ${lockBlur}`}>
                        {/* Source icon, followed by any unread reply at the same
                            size. Set side by side rather than overlapping: the
                            scanner tiles carry their brand name, and a circle
                            this size laid over one clips the wordmark. */}
                        <span className="relative inline-flex items-center">
                          {(() => {
                            const hasScans = (c.serviceItems[0]?.scanFileCount ?? 0) > 0;
                            // Email cases carrying scanner scans (e.g. iTero) show
                            // the scanner brand logo — no mail icon, no text label.
                            if (c.source === 'email' && hasScans) {
                              return <ScannerIcon scanner={c.scanner} />;
                            }
                            return <SourceIcon source={c.source} scanner={c.scanner} />;
                          })()}
                          {waReply && (
                            <button
                              title={`WhatsApp — ${c.dentist} replied · open the conversation`}
                              onClick={(e) => { e.stopPropagation(); openCase(c, { conversation: 'whatsapp' }); }}
                              className="relative ml-1 w-8 h-8 flex-shrink-0 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] inline-flex items-center justify-center hover:bg-[#DCFCE7] transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#D4183D] ring-2 ring-white animate-pulse" />
                            </button>
                          )}
                          {emailReply && (
                            <button
                              title={`Email — ${c.dentist} replied · open the conversation`}
                              onClick={(e) => { e.stopPropagation(); openCase(c, { conversation: 'email' }); }}
                              className="relative ml-1 w-8 h-8 flex-shrink-0 rounded-full bg-[#EEF4FF] border border-[#C8D8FC] text-[#1565C0] inline-flex items-center justify-center hover:bg-[#DBEAFE] transition-colors"
                            >
                              <Mail className="w-4 h-4" />
                              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#D4183D] ring-2 ring-white animate-pulse" />
                            </button>
                          )}
                        </span>
                      </td>
                      {visibleCols.status && (
                        <td
                          className={`px-4 py-3 whitespace-nowrap ${!locked && (isMulti || soloStageRows.length > 0 || followUpRows.length > 0) ? 'cursor-pointer' : ''}`}
                          onClick={(e) => {
                            if (locked || !(isMulti || soloStageRows.length > 0 || followUpRows.length > 0)) return;
                            e.stopPropagation();
                            toggleRow(c.id);
                          }}
                        >
                          <div className="flex items-start gap-1.5">
                          <div className={uat && followUpRows.length === 0 ? 'hidden' : 'pt-px'}>
                            {!locked && (isMulti || soloStageRows.length > 0 || followUpRows.length > 0)
                              ? expandArrow(
                                  isExpanded,
                                  () => toggleRow(c.id),
                                  isMulti
                                    ? (isExpanded ? 'Hide services' : 'Show services')
                                    : (isExpanded ? 'Hide stages' : 'Show stages'),
                                )
                              : arrowSpacer}
                          </div>
                          <div className="min-w-0">
                          {locked ? (
                            <button
                              onClick={(e) => { e.stopPropagation(); openCase(c); }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity whitespace-nowrap shadow-sm"
                            >
                              <Sparkles className="w-3 h-3" /> Upgrade plan
                            </button>
                          ) : isMulti ? (
                            /* Count pill — replaces the status badge; the arrow expands */
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap border bg-[#EEF4FF] text-[#1565C0] border-[#C8D8FC]">
                              <Package className="w-3 h-3" />
                              {c.serviceItems.length} Services
                              {uat && <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />}
                            </span>
                          ) : null}
                          {!locked && !isMulti && soloStageRows.length > 0 && stageCountPill(soloStageRows.length, isExpanded)}
                          {/* A follow-up draft is always flagged for review, above its stage status. */}
                          {!locked && followUpRows.length > 0 && (
                            <div className="mb-1"><AiReviewTag /></div>
                          )}
                          {!locked && followUpRows.length > 0 && (() => {
                            const last = followUpRows[followUpRows.length - 1];
                            return last.status === 'draft' && !last.doneEarlier ? draftStagePill() : <StageStatusCell row={last} size="xs" />;
                          })()}
                          {!locked && !isMulti && soloStageRows.length === 0 && followUpRows.length === 0 && <StatusBadge status={c.status} compact={c.status === 'draft'} />}
                          {!locked && c.statusOverride && (
                            <div className="mt-1"><OverrideTag override={c.statusOverride} /></div>
                          )}
                          {!live && !locked && followUpRows.length === 0 && needsReview(c) && (
                            <div className="mt-1"><AiReviewTag /></div>
                          )}
                          {/* The dentist replied and the lab has something to do. */}
                          {!live && !locked && replyAction && replyNeedsAction(replyAction) && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openCase(c, { conversation: 'email' }); }}
                              title={`${c.dentist} replied · ${replyActionLabel(replyAction)}`}
                              className="mt-1 flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] hover:bg-[#FEF3C7] transition-colors"
                            >
                              <Mail className="w-3 h-3" />
                              {replyAction.changes > 0 ? 'Reply to review' : `${replyAction.filesToLink} file${replyAction.filesToLink === 1 ? '' : 's'} to link`}
                            </button>
                          )}
                          {!locked && !visibleCols.caseId && (
                            <div className="text-[11px] font-semibold text-[#030213] mt-1">{c.id}</div>
                          )}
                          </div>
                          </div>
                        </td>
                      )}
                      {visibleCols.score && (
                        <td className={`px-4 py-3 whitespace-nowrap ${lockBlur}`}>
                          {/* UAT: several services have no score of their own on the case row. */}
                          {!(live && isMulti) && <ScoreBadge score={caseScore} onFix={onConfigureScoring} withDetails />}
                        </td>
                      )}
                      {csEnabled && visibleCols.carestack && (
                        <td className={`px-4 py-3 whitespace-nowrap ${lockBlur}`}>
                          {c.status === 'draft'
                            ? <span className="text-[#B0B0C0] text-xs" title="Validated once the case is submitted">—</span>
                            : <CareStackAppointmentCell
                                caseId={c.id}
                                onLink={() => setApptAction({ c, kind: 'link' })}
                                onNotRequired={() => setApptAction({ c, kind: 'not-required' })}
                              />}
                        </td>
                      )}
                      {visibleCols.caseId && (
                        <td className={`px-4 py-3 text-xs whitespace-nowrap ${uat ? 'text-[#1B225D]' : 'font-semibold text-[#030213]'} ${lockBlur}`}>
                          <span className="inline-flex items-center gap-1.5">
                            {c.id}
                            {live
                              ? relationshipOf(c.id, rescanLinks) === 'rescan' && <span title={`Remake of ${originalIdOf(c.id, rescanLinks)}`} className="w-5 h-5 rounded-full bg-[#DDE8FF] text-[#3B62D6] inline-flex items-center justify-center"><RefreshCw className="w-3 h-3" /></span>
                              : <RescanRowPill caseId={c.id} links={rescanLinks} />}
                          </span>
                        </td>
                      )}
                      {visibleCols.scannerDate && (
                        // When the scan was taken on the scanner — only scanner
                        // cases have one (live shows "--" otherwise).
                        <td className={`px-4 py-3 text-xs whitespace-nowrap ${lockBlur}`}>
                          {c.source === 'scanner'
                            ? <span className="text-[#030213]">{c.scannerCreatedAt ?? c.createdAt}</span>
                            : <span className="text-[#B0B0C0]">--</span>}
                        </td>
                      )}
                      {visibleCols.scannerCaseId && (
                        <td className={`px-4 py-3 text-xs whitespace-nowrap ${lockBlur}`}>{c.scannerCaseRef ?? <span className="text-[#8A8A9A]">--</span>}</td>
                      )}
                      {visibleCols.createdAt && (
                        <td className={`px-4 py-3 text-xs text-[#030213] whitespace-nowrap ${lockBlur}`}>
                          <span className="inline-flex items-center gap-2">
                            <CreatedByIcon createdBy={caseCreatedBy(c, portal)} />
                            {c.createdAt}
                          </span>
                        </td>
                      )}
                      {visibleCols.updatedAt && (
                        <td className={`px-4 py-3 text-xs whitespace-nowrap ${uat ? `text-[#030213] ${colSort === 'updatedAt' || (!colSort && sortBy === 'updated-newest') ? 'bg-[#FAFAFB]' : ''}` : 'text-[#717182]'} ${lockBlur}`}>{c.updatedAt}</td>
                      )}
                      {visibleCols.deliveryDate && (
                        <td className={`px-4 py-3 whitespace-nowrap text-xs ${lockBlur}`}>
                          {effectiveDelivery ? (
                            overdue
                              ? <span className="font-semibold text-[#D4183D]">{effectiveDelivery}</span>
                              : <span className="text-[#030213]">{effectiveDelivery}</span>
                          ) : dateScope
                            ? null
                            : <span className="text-[#B0B0C0]">—</span>}
                          {dueDateChange && <DueDateChangedTag change={dueDateChange} />}
                        </td>
                      )}
                      {visibleCols.patient && (
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div title={c.patientName} className="text-xs font-medium text-[#030213] truncate max-w-[140px]">{c.patientName}</div>
                        </td>
                      )}
                      {visibleCols.service && (
                        <td className={`px-4 py-3 whitespace-nowrap ${lockBlur}`}>
                          <span className="text-xs text-[#5A5568]">{c.services[0]}</span>
                        </td>
                      )}
                      {practiceMerged && (
                        <td className="px-4 py-3">
                          <div className="min-w-0 max-w-[180px]">
                            <span title={c.practice} className="block text-xs font-medium text-[#030213] truncate">{c.practice}</span>
                            <span className="flex items-center gap-1 text-[11px] text-[#717182]">
                              {c.hasAlert && <AlertTriangle className="w-3 h-3 text-[#E65100] flex-shrink-0" />}
                              <span title={c.dentist} className="truncate">{c.dentist}</span>
                            </span>
                          </div>
                        </td>
                      )}
                      {visibleCols.dentist && (
                        <td className={`px-4 py-3 ${lockBlur}`}>
                          <span className="flex items-center gap-1 text-xs text-[#030213] max-w-[160px]">
                            {uat
                              ? <CheckCircle2 className="w-4 h-4 text-[#22A55B] flex-shrink-0" aria-label="On Smile Genius" />
                              : c.hasAlert && <AlertTriangle className="w-3 h-3 text-[#E65100] flex-shrink-0" />}
                            <span title={c.dentist} className="truncate">{c.dentist}</span>
                          </span>
                        </td>
                      )}
                      {visibleCols.lab && (
                        <td className={`px-4 py-3 ${lockBlur}`}>
                          <span title={c.lab} className="block text-xs text-[#030213] truncate max-w-[140px]">{c.lab}</span>
                        </td>
                      )}
                      {practiceOwn && (
                        <td className={`px-4 py-3 ${lockBlur}`}>
                          <span title={c.practice} className="block text-xs text-[#030213] truncate max-w-[180px]">{c.practice}</span>
                        </td>
                      )}
                      {/* Row actions — sticky to the right edge, so they stay
                          reachable (and hoverable) without horizontal scroll
                          even when many columns are visible. The cell carries
                          its own bg (matching row hover) so scrolled columns
                          slide underneath. */}
                      <td
                        // Transparent until hovered: this cell reserves room for
                        // the hover actions, and a solid fill would blank out
                        // that much of the scrolled columns on every row. The
                        // always-visible reply chips carry their own opaque
                        // pill, so they stay readable over whatever is behind.
                        className={`px-4 py-3 sticky right-0 z-10 bg-transparent transition-colors group-hover:bg-[#F8F9FC] group-hover:shadow-[-8px_0_12px_-10px_rgba(3,2,19,0.25)] ${lockBlur}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Row actions surface on hover (or keyboard focus) only — the
                            list stays quiet until a row is pointed at. Unread replies
                            are NOT here: they badge the source icon on the left, so
                            they are visible without hovering every row. */}
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          {c.status !== 'draft' && !isClinic && (
                            <button
                              title="Change status"
                              onClick={() => setStatusModalCase(c)}
                              className="p-1.5 rounded-lg text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}
                          <button title="Download" className="p-1.5 rounded-lg text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors">
                            <Download className="w-4 h-4" />
                          </button>
                          {c.status !== 'draft' && (
                            <button
                              title="View order form"
                              onClick={() => setOrderFormCase(c)}
                              className="p-1.5 rounded-lg text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            title={c.archived ? 'Unarchive case' : 'Archive case'}
                            onClick={() => toggleArchive(c)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              c.archived
                                ? 'text-[#4D8EF7] hover:bg-[#EEF4FF]'
                                : 'text-[#717182] hover:text-[#030213] hover:bg-[#F3F3F5]'
                            }`}
                          >
                            {c.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* ── Stage rows of a single-service denture ── */}
                    {soloDenture && isExpanded && renderStageRows(c, soloStageRows)}
                    {followUpMatch && isExpanded && renderStageRows(c, followUpRows, false, true, r => (r.status === 'draft' ? c : followUpMatch.case))}

                    {/* ── Child service rows — visible when expanded ── */}
                    {isExpanded && isMulti && c.serviceItems.map((si, idx) => {
                      const dentureRows = isDentureService(si.name) ? stageRowsFor(c.id, c.createdAt, si) : [];
                      const ordersOpen = rowOpen(stageKey(c.id, si.id));
                      // A denture has no service-level date — its stages carry them.
                      const siDelivery = isDentureService(si.name) ? null : si.deliveryDate;
                      return (
                      <React.Fragment key={`${c.id}-${si.id}`}>
                      <tr
                        onClick={() => openCase(c)}
                        className="bg-[#F5F8FF] hover:bg-[#EEF4FF] transition-colors cursor-pointer [&>td:first-child]:rounded-l-[4px] [&>td:last-child]:rounded-r-[4px]"
                      >
                        {/* Sub-case checkbox — selects just this service */}
                        <td className="pl-4 pr-1 py-2" onClick={(e) => e.stopPropagation()}>
                          {isSelectable(c) && (
                            <TriCheckbox
                              checked={selectedSubs.get(c.id)?.has(si.id) ?? false}
                              onChange={() => toggleSubSelected(c, si.id)}
                              title={`Select ${c.id}-${idx + 1}`}
                            />
                          )}
                        </td>
                        {/* Tree guide down from the case's icon */}
                        <td className="pl-3 pr-2 py-2 relative">
                          <TreeGuide
                            depth={1}
                            first={idx === 0}
                            last={idx === c.serviceItems.length - 1}
                          />
                        </td>
                        {/* Status — service-level badge */}
                        {visibleCols.status && (
                          <td
                            className={`px-4 py-2 whitespace-nowrap ${dentureRows.length > 0 ? 'cursor-pointer' : ''}`}
                            onClick={(e) => {
                              if (dentureRows.length === 0) return;
                              e.stopPropagation();
                              toggleRow(stageKey(c.id, si.id));
                            }}
                          >
                            <div className="flex items-center gap-1.5">
                              {dentureRows.length > 0
                                ? expandArrow(ordersOpen, () => toggleRow(stageKey(c.id, si.id)), ordersOpen ? 'Hide stages' : 'Show stages')
                                : arrowSpacer}
                              {/* A staged service shows its status on each stage row instead. */}
                              {dentureRows.length === 0 ? <StatusBadge status={si.status} /> : stageCountPill(dentureRows.length)}
                            </div>
                          </td>
                        )}
                        {visibleCols.score && (
                          <td className="px-4 py-2 whitespace-nowrap">
                            <ScoreBadge score={scoreCase({ ...c, serviceItems: [si] })} size="xs" onFix={onConfigureScoring} />
                          </td>
                        )}
                        {csEnabled && visibleCols.carestack && <td className="px-4 py-2" />}
                        {/* Case ID — sub-case number: CASE-007-1, CASE-007-2 … */}
                        {visibleCols.caseId && (
                          <td className="px-4 py-2 whitespace-nowrap">
                            <span className="text-[11px] font-bold text-[#4D8EF7]">{c.id}-{idx + 1}</span>
                          </td>
                        )}
                        {visibleCols.scannerDate  && <td className="px-4 py-2" />}
                        {visibleCols.scannerCaseId && <td className="px-4 py-2" />}
                        {visibleCols.createdAt    && <td className="px-4 py-2" />}
                        {visibleCols.updatedAt    && <td className="px-4 py-2" />}
                        {/* Delivery date — service-level */}
                        {visibleCols.deliveryDate && (
                          <td className="px-4 py-2 whitespace-nowrap text-xs">
                            {siDelivery
                              ? isOverdue(siDelivery)
                                ? <span className="font-semibold text-[#D4183D]">{siDelivery}</span>
                                : <span className="text-[#030213]">{siDelivery}</span>
                              : dentureRows.length
                                ? null
                                : <span className="text-[#B0B0C0]">—</span>}
                          </td>
                        )}
                        {visibleCols.patient   && <td className="px-4 py-2" />}
                        {/* Service name in the service column */}
                        {visibleCols.service && (
                          <td className="px-4 py-2 whitespace-nowrap">
                            <span className="text-[11px] text-[#5A5568] font-medium">{si.name}</span>
                          </td>
                        )}
                        {practiceMerged        && <td className="px-4 py-2" />}
                        {visibleCols.dentist   && <td className="px-4 py-2" />}
                        {visibleCols.lab       && <td className="px-4 py-2" />}
                        {practiceOwn           && <td className="px-4 py-2" />}
                        <td className="px-4 py-2" />
                      </tr>
                      {dentureRows.length > 0 && ordersOpen && renderStageRows(c, dentureRows, true, idx === c.serviceItems.length - 1)}
                      </React.Fragment>
                      );
                    })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              itemsPerPage={itemsPerPage}
              totalItems={sorted.length}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
            />
          )}
        </div>
      )}

      {/* GRID VIEW */}
      {sorted.length > 0 && viewMode === 'grid' && (
        <>
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            onClick={() => setGridMenuOpen(null)}
          >
            {paginated.map(c => {
              const dueDateChange = latestDueDateChange(c.id, dueDateChanges);
              // Same rule as the table: no case-level date on a multi-service
              // case (dated per service) or a denture (dated per stage).
              const datedLower = c.serviceItems.length > 1
                || (c.serviceItems.length === 1 && isDentureService(c.serviceItems[0].name));
              const effectiveDelivery = dueDateChange?.next ?? (datedLower ? null : c.requestedDelivery);
              const overdue = isOverdue(effectiveDelivery);
              const caseScore = scoreCase(c);
              return (
                <div
                  key={c.id}
                  onClick={() => openCase(c)}
                  className="bg-white rounded-xl border border-[#E0E0E6] overflow-hidden hover:shadow-md hover:border-[#C8C0F0] transition-all cursor-pointer relative"
                >

                  {/* Header */}
                  <div className="flex items-start justify-between px-4 pt-4 pb-2">
                    <span className="inline-flex items-start gap-2.5">
                      {/* Bulk-select — selecting a card selects the whole case
                          (all services); partial table selections show as the
                          indeterminate dash here too. */}
                      {isSelectable(c) && (() => {
                        const sel = selectedSubs.get(c.id);
                        const fullSel = !!sel && sel.size >= unitIdsOf(c).length;
                        const partialSel = !!sel && sel.size > 0 && !fullSel;
                        return (
                          <span className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                            <TriCheckbox
                              checked={fullSel}
                              indeterminate={partialSel}
                              onChange={() => setCaseSelected(c, !fullSel)}
                              title="Select case"
                            />
                          </span>
                        );
                      })()}
                      <span className="inline-flex flex-col items-start gap-1">
                        <StatusBadge status={c.status} />
                        {c.statusOverride && <OverrideTag override={c.statusOverride} />}
                        {needsReview(c) && <AiReviewTag />}
                      </span>
                    </span>
                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setGridMenuOpen(gridMenuOpen === c.id ? null : c.id)}
                        className="p-1 rounded-lg text-[#717182] hover:text-[#030213] hover:bg-[#F3F3F5] transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                      {gridMenuOpen === c.id && (
                        <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl border border-[#E0E0E6] shadow-lg py-1 z-20">
                          <button className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#030213] hover:bg-[#F8F9FC]">
                            <Download className="w-3.5 h-3.5 text-[#717182]" />
                            Download
                          </button>
                          <button
                            onClick={() => { setGridMenuOpen(null); openCase(c); }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#030213] hover:bg-[#F8F9FC]"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#717182]" />
                            View Case
                          </button>
                          {c.status !== 'draft' && !isClinic && (
                            <button
                              onClick={() => { setGridMenuOpen(null); setStatusModalCase(c); }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#030213] hover:bg-[#F8F9FC]"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-[#717182]" />
                              Change status
                            </button>
                          )}
                          <button
                            onClick={() => toggleArchive(c)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[#030213] hover:bg-[#F8F9FC]"
                          >
                            {c.archived
                              ? <><ArchiveRestore className="w-3.5 h-3.5 text-[#4D8EF7]" /> Unarchive</>
                              : <><Archive className="w-3.5 h-3.5 text-[#717182]" /> Archive</>}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Patient name + ID + scanner */}
                  <div className="px-4 pb-3">
                    <div className="flex items-center gap-2 mb-0.5">
                      <ScannerIcon scanner={c.scanner} size={22} />
                      <h3 title={c.patientName} className="font-semibold text-sm text-[#030213] truncate">
                        {c.patientName}
                      </h3>
                    </div>
                    <div className="text-xs text-[#A0A0B0] mt-0.5">{c.id}</div>
                  </div>

                  {/* Services */}
                  <div className="px-4 pb-3">
                    <div className="flex flex-wrap gap-1">
                      {c.services.slice(0, 2).map((svc, i) => (
                        <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F3F3F5] text-[#5A5568]">
                          {svc}
                        </span>
                      ))}
                      {c.services.length > 2 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] text-white">
                          +{c.services.length - 2}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stats / Meta */}
                  <div className="space-y-2 px-4 pb-3 pt-2 border-t border-[#F0EFF6] text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#8B8B9E]">Practice</span>
                      <span title={c.practice} className="font-medium text-[#030213] truncate max-w-[140px]">{c.practice}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#8B8B9E]">Dentist</span>
                      <div className="inline-flex items-center gap-1 max-w-[140px]">
                        {c.hasAlert && <AlertTriangle className="w-3 h-3 text-[#E65100] flex-shrink-0" />}
                        <span title={c.dentist} className="font-medium text-[#030213] truncate">{c.dentist}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#8B8B9E]">Created</span>
                      <span className="inline-flex items-center gap-1.5 text-[#5A5568]">
                        <CreatedByIcon createdBy={caseCreatedBy(c, portal)} size={18} />
                        {c.createdAt}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#8B8B9E]">Score</span>
                      <ScoreBadge score={caseScore} size="xs" onFix={onConfigureScoring} />
                    </div>
                    {effectiveDelivery && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#8B8B9E]">Delivery Date</span>
                        <span className={overdue ? 'font-semibold text-[#D4183D]' : 'text-[#5A5568]'}>
                          {effectiveDelivery}
                          {dueDateChange && <DueDateChangedTag change={dueDateChange} />}
                        </span>
                      </div>
                    )}
                    {csEnabled && c.status !== 'draft' && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#8B8B9E]">Appointment</span>
                        <CareStackAppointmentCell
                          caseId={c.id}
                          onLink={() => setApptAction({ c, kind: 'link' })}
                          onNotRequired={() => setApptAction({ c, kind: 'not-required' })}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 bg-white rounded-lg border border-[#E0E0E6]">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                itemsPerPage={itemsPerPage}
                totalItems={sorted.length}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
              />
            </div>
          )}
        </>
      )}

      {/* Drawer surfaces every meaningful parameter the case listing knows about */}
      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        filters={[
          { label: 'Status',        value: statusFilter,   options: statusOptions,   onChange: (v) => { setStatusFilter(v as CaseStatus | 'all'); setCurrentPage(1); } },
          { label: 'Service',       value: serviceFilter,  options: serviceOptions,  onChange: (v) => { setServiceFilter(v);  setCurrentPage(1); } },
          { label: 'Practice',      value: practiceFilter, options: practiceOptions, onChange: (v) => { setPracticeFilter(v); setCurrentPage(1); } },
          { label: 'Dentist',       value: dentistFilter,  options: dentistOptions,  onChange: (v) => { setDentistFilter(v);  setCurrentPage(1); } },
          { label: 'Scanner',       value: scannerFilter,  options: scannerOptions,  onChange: (v) => { setScannerFilter(v);  setCurrentPage(1); } },
          { label: 'Delivery Date', value: deliveryFilter, options: deliveryOptions, onChange: (v) => { setDeliveryFilter(v as typeof deliveryFilter); setCurrentPage(1); } },
          { label: 'Alerts',        value: alertFilter,    options: alertOptions,    onChange: (v) => { setAlertFilter(v as typeof alertFilter); setCurrentPage(1); } },
          { label: 'Rescan',        value: rescanFilter,   options: rescanOptions,   onChange: (v) => { setRescanFilter(v as typeof rescanFilter); setCurrentPage(1); } },
          ...(csEnabled ? [{ label: 'Appointment', value: appointmentFilter, options: appointmentOptions, onChange: (v: string) => { setAppointmentFilter(v as typeof appointmentFilter); setCurrentPage(1); } }] : []),
        ]}
        onApply={() => setFilterDrawerOpen(false)}
        onReset={() => { clearFilters(); setFilterDrawerOpen(false); }}
      />

      {/* Compact Order Form modal — opens from the Eye icon on a row */}
      {orderFormCase && (
        <OrderFormModal
          caseData={{
            id: orderFormCase.id,
            patientName: orderFormCase.patientName,
            practice: orderFormCase.practice,
            dentist: orderFormCase.dentist,
            services: orderFormCase.services,
            serviceItems: orderFormCase.serviceItems,
            status: orderFormCase.status as Exclude<CaseStatus, 'draft'>,
            createdAt: orderFormCase.createdAt,
            updatedAt: orderFormCase.updatedAt,
            requestedDelivery: orderFormCase.requestedDelivery,
            hasAlert: orderFormCase.hasAlert,
          }}
          onClose={() => setOrderFormCase(null)}
        />
      )}

      {/* CareStack — shipment details captured when a row moves to Shipped. */}
      {shipmentModalCase && (
        <ShipmentDetailsModal caseData={shipmentModalCase} onClose={() => setShipmentModalCase(null)} currentUser={CURRENT_USER} />
      )}
      {/* CareStack — appointment resolved straight from the list column. */}
      {apptAction?.kind === 'link' && csRecords[apptAction.c.id] && (
        <AddAppointmentModal caseData={apptAction.c} record={csRecords[apptAction.c.id]} onClose={() => setApptAction(null)} currentUser={CURRENT_USER} />
      )}
      {apptAction?.kind === 'not-required' && (
        <AppointmentNotRequiredModal caseData={apptAction.c} onClose={() => setApptAction(null)} currentUser={CURRENT_USER} />
      )}

      {/* Change-status modal — opened from a row's "Change status" action. When
          the case is still missing requirements it demands an override reason. */}
      {statusModalCase && (
        <StatusChangeModal
          caseData={statusModalCase}
          missing={statusModalMissing}
          reach={showStatusReachNotice ? reachFor(statusModalCase) : undefined}
          initialStatus={statusModalTarget}
          onClose={closeStatusModal}
          onConfirm={(toStatus, override) => { applyStatusChange(statusModalCase, toStatus, override); closeStatusModal(); }}
        />
      )}

      {/* Bulk status update — opened from the bulk action bar. Picks a target
          status, then asks for explicit confirmation before applying. */}
      {bulkPrintOpen && selectionSummary.caseCount > 0 && (
        <PrintLabelsModal
          caseNumbers={selectionSummary.entries.map(e => e.c.id)}
          labNames={selectionSummary.entries.map(e => e.c.lab)}
          details={selectionSummary.entries.map(e => ({ patient: e.c.patientName, dentist: e.c.dentist, clinic: e.c.practice }))}
          title={`Print labels · ${selectionSummary.caseCount} case${selectionSummary.caseCount === 1 ? '' : 's'}`}
          subtitle="One A4 sheet per case. Put each in its parcel with the impressions."
          onClose={() => setBulkPrintOpen(false)}
          onPrinted={clearSelection}
        />
      )}
      {bulkModalOpen && selectionSummary.caseCount > 0 && (
        <BulkStatusModal
          selections={selectionSummary.entries}
          missingByCase={bulkMissing}
          onClose={() => setBulkModalOpen(false)}
          onConfirm={applyBulkStatusChange}
        />
      )}
    </div>
  );
}
