import { useSyncExternalStore } from 'react';

// ─── Email replies in the Conversation hub — demo state ─────────────────────
// Backs the four email scenarios on the "WhatsApp and email" walkthrough
// (DS-2457 … DS-2460), all on one seeded case, CASE-EM-5001:
//
//   • DS-2457 — the dentist's reply carries attachments. Each can be previewed
//     (eye icon) and linked to the case; a linked file joins the case's
//     Attachment files / Scans.
//   • DS-2458 — the reply proposes changes to the order form. Nothing updates
//     on its own: the lab opens Edit Case with the changes filled in, reviews
//     them and saves.
//   • DS-2459 — the lab replies from the hub, in the same email thread, and
//     the dentist can answer back.
//   • DS-2460 — a reply shows only the dentist's new message; the quoted
//     earlier emails sit behind "View thread".
//
// Stored (localStorage) so closing the drawer or reloading keeps what the lab
// did; the walkthrough's "Reset demo data" clears it.

export const EMAIL_REPLY_DEMO_CASE_ID = 'CASE-EM-5001';

export type AttachmentKind = 'scan' | 'image' | 'pdf';
export interface ReplyAttachment {
  id: string;
  name: string;
  size: string;
  kind: AttachmentKind;
}

/** The fields a dentist's reply can change on the order form. */
export interface ReplyFieldValues {
  teeth?: number[];
  material?: string;
  shade?: string;
  requestedDelivery?: string;
}

/** A message the lab or the dentist added to the demo thread after the seed. */
export interface DemoThreadMsg {
  id: string;
  dir: 'in' | 'out';
  name: string;
  /** Display date / time, as the hub shows them. */
  date: string;
  time: string;
  body: string;
  /** The earlier emails, quoted under the new text (collapsed by default). */
  quoted?: string;
  quotedCount?: number;
  /** Which email this answers. */
  replyToId?: string;
  /** A record line, not an email — e.g. "Order form updated from the reply". */
  system?: boolean;
  /** Written in the open composer: formatted text and attached files. */
  html?: string;
  sentFiles?: { name: string; size: string }[];
}

interface State {
  /** Attachment ids the lab linked to the case. */
  linked: string[];
  /** Changes the lab reviewed and saved from the reply. */
  applied: ReplyFieldValues | null;
  appliedBy?: string;
  /** Messages added after the seeded thread, in order. */
  thread: DemoThreadMsg[];
}

// The dentist's reply — what it carries.
export const DEMO_REPLY_ATTACHMENTS: ReplyAttachment[] = [
  { id: 'em5001-att-1', name: 'upper-arch-rescan.stl', size: '18.4 MB', kind: 'scan' },
  { id: 'em5001-att-2', name: 'shade-tab-A2.jpg', size: '2.1 MB', kind: 'image' },
  { id: 'em5001-att-3', name: 'updated-prescription.pdf', size: '340 KB', kind: 'pdf' },
];

/** What the reply asks for — the lab sees these filled in on Edit Case. */
export const DEMO_REPLY_PROPOSED: Required<ReplyFieldValues> = {
  teeth: [11, 21],
  material: 'E.max',
  shade: 'A2',
  requestedDelivery: '18-Dec-2026',
};

/** The dentist's new text only — everything below it in the email is quoted. */
export const DEMO_REPLY_BODY =
  `Hi,\n\nSorry, I missed those. Shade is A2 and we'll go with E.max. Can you also make a matching crown on 21? The patient wants both done together.\n\nWe'd like them back by 18 December please. I've attached a rescan of the upper arch, a shade photo and the updated prescription.\n\nThanks,\nSophie Clarke`;

const LS_KEY = 'sg.emailReplyDemo.v1';
const EMPTY: State = { linked: [], applied: null, thread: [] };

function load(): State {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch { /* storage blocked or bad JSON — start clean */ }
  return EMPTY;
}

let state: State = load();
const listeners = new Set<() => void>();

function commit(next: State) {
  state = next;
  try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* keep in memory */ }
  listeners.forEach(l => l());
}

export function linkAttachment(id: string) {
  if (state.linked.includes(id)) return;
  commit({ ...state, linked: [...state.linked, id] });
}
export function unlinkAttachment(id: string) {
  commit({ ...state, linked: state.linked.filter(x => x !== id) });
}
export function applyReplyChanges(values: ReplyFieldValues, by: string, note: DemoThreadMsg) {
  commit({ ...state, applied: values, appliedBy: by, thread: [...state.thread, note] });
}
export function addDemoThreadMsg(msg: DemoThreadMsg) {
  commit({ ...state, thread: [...state.thread, msg] });
}
export function resetEmailReplyDemo() {
  commit(EMPTY);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
export function useEmailReplyDemo(): State {
  return useSyncExternalStore(subscribe, () => state);
}

/** Labels for the fields, as Edit Case and the record line name them. */
export const REPLY_FIELD_LABEL: Record<keyof ReplyFieldValues, string> = {
  teeth: 'Teeth',
  material: 'Material',
  shade: 'Shade',
  requestedDelivery: 'Requested delivery date',
};

export function formatReplyValue(key: keyof ReplyFieldValues, v: ReplyFieldValues[keyof ReplyFieldValues]): string {
  if (v == null || v === '' || (Array.isArray(v) && v.length === 0)) return '—';
  if (key === 'teeth') return (v as number[]).join(', ');
  return String(v);
}

export type EmailReplyDemoState = State;

// ─── What's left to do on the reply — shown outside the hub ─────────────────
// The case header pill and the Cases list both read this, so a reply that
// still needs the lab (changes to review, files to link) is visible without
// opening the Conversation hub.
export interface ReplyAction {
  dentistReplied: true;
  /** Changes the reply asks for that the lab hasn't reviewed yet. */
  changes: number;
  /** Attachments not linked to the case yet. */
  filesToLink: number;
  /** The lab reviewed the changes and saved. */
  reviewed: boolean;
}

export function replyActionFor(caseId: string, s: State): ReplyAction | null {
  if (caseId !== EMAIL_REPLY_DEMO_CASE_ID) return null;
  return {
    dentistReplied: true,
    changes: s.applied ? 0 : Object.keys(DEMO_REPLY_PROPOSED).length,
    filesToLink: DEMO_REPLY_ATTACHMENTS.filter(a => !s.linked.includes(a.id)).length,
    reviewed: !!s.applied,
  };
}

/** The reply still needs the lab: changes to review or files to link. */
export function replyNeedsAction(a: ReplyAction | null): boolean {
  return !!a && (a.changes > 0 || a.filesToLink > 0);
}

/** Short label for what's waiting, e.g. "4 changes · 3 files". */
export function replyActionLabel(a: ReplyAction): string {
  const parts: string[] = [];
  if (a.changes) parts.push(`${a.changes} change${a.changes === 1 ? '' : 's'} to review`);
  if (a.filesToLink) parts.push(`${a.filesToLink} file${a.filesToLink === 1 ? '' : 's'} to link`);
  return parts.join(' · ');
}

// The saved changes and linked files, merged into the case so every view
// (Case Details, the Cases list, its score) shows the case as the lab left it.
interface MergeableCase {
  id: string;
  requestedDelivery?: string | null;
  serviceItems?: {
    fdi?: number[]; material?: string; shade?: string; deliveryDate?: string | null;
    scanFileCount?: number; attachmentCount?: number;
  }[];
}
export function mergeEmailReplyDemo<T extends MergeableCase>(c: T, s: State): T {
  if (c.id !== EMAIL_REPLY_DEMO_CASE_ID) return c;
  const a = s.applied;
  const linked = DEMO_REPLY_ATTACHMENTS.filter(x => s.linked.includes(x.id));
  if (!a && linked.length === 0) return c;
  const scans = linked.filter(x => x.kind === 'scan').length;
  const files = linked.length - scans;
  return {
    ...c,
    requestedDelivery: a?.requestedDelivery ?? c.requestedDelivery,
    serviceItems: (c.serviceItems ?? []).map((si, i) => i > 0 ? si : {
      ...si,
      fdi: a?.teeth ?? si.fdi,
      material: a?.material ?? si.material,
      shade: a?.shade ?? si.shade,
      deliveryDate: a?.requestedDelivery ?? si.deliveryDate,
      scanFileCount: (si.scanFileCount ?? 0) + scans,
      attachmentCount: (si.attachmentCount ?? 0) + files,
    }),
  };
}
