import { useState } from 'react';
import { Mail, Paperclip, Box, Image as ImageIcon, FileText, Link2, Unlink, Eye, ChevronDown, ClipboardCheck, Bot } from 'lucide-react';
import type { ReplyAttachment } from '../data/emailReplyDemo';

// ─── The dentist's email reply, as a left-pane tab on Edit Case ─────────────
// Edit Case (the Quick edit form) opened from a reply keeps the reply beside
// the form, in the left pane where the 3D model / order form normally sit, so
// the lab can check every change against what the dentist actually wrote.

export const ATTACHMENT_ICON = { scan: Box, image: ImageIcon, pdf: FileText } as const;

/** One email of the case's thread, for the history around the reply. */
export interface ThreadEmail {
  id: string;
  dir: 'in' | 'out';
  name: string;
  date: string;
  time: string;
  body: string;
  subject?: string;
  auto?: boolean;
  system?: boolean;
}

// An email of the thread other than the reply under review: a one-line
// preview that opens to the full text, so the whole history fits the pane.
function HistoryEmail({ m }: { m: ThreadEmail }) {
  const [open, setOpen] = useState(false);
  if (m.system) {
    return (
      <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#030213]"><ClipboardCheck className="w-3.5 h-3.5 text-[#15803D]" /> {m.subject ?? 'Case updated'}</p>
        <div className="flex flex-wrap gap-1 mt-1.5">
          {m.body.split('\n').filter(Boolean).map(line => (
            <span key={line} className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-white border border-[#BBF7D0] text-[#2F4F3A]">{line}</span>
          ))}
        </div>
        <p className="text-[10px] text-[#A0A0B0] mt-1.5">{m.name} · {m.date}, {m.time}</p>
      </div>
    );
  }
  const out = m.dir === 'out';
  return (
    <div className={`rounded-xl border ${out ? 'border-[#E0E0E6] bg-white' : 'border-[#DBEAFE] bg-[#F7FAFF]'}`}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="w-full flex items-start gap-2 p-2.5 text-left">
        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-white flex-shrink-0 ${out ? 'bg-gradient-to-br from-[#4D8EF7] to-[#A59DFF]' : 'bg-[#4D8EF7]'}`}>
          <Mail className="w-3 h-3" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#030213] truncate">{m.name}</span>
            {m.auto && <span className="inline-flex items-center gap-0.5 px-1 rounded text-[9px] font-semibold text-[#5A5568] bg-[#F3F3F5]"><Bot className="w-2.5 h-2.5" /> Automatic</span>}
            <span className="ml-auto text-[10px] text-[#A0A0B0] flex-shrink-0">{m.date}, {m.time}</span>
          </span>
          {!open && <span className="block text-[11px] text-[#5A5568] truncate">{m.body.replace(/\s+/g, ' ')}</span>}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#A0A0B0] flex-shrink-0 mt-1 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <pre className="px-3 pb-3 -mt-1 text-[11px] text-[#030213] whitespace-pre-wrap font-sans leading-relaxed">{m.body}</pre>
      )}
    </div>
  );
}

export default function DentistReplyPane({ dentist, time, body, attachments, linkedIds, onPreview, onLink, onUnlink, earlier = [], later = [] }: {
  dentist: string;
  time: string;
  body: string;
  attachments: ReplyAttachment[];
  linkedIds: string[];
  onPreview?: (a: ReplyAttachment) => void;
  onLink?: (a: ReplyAttachment) => void;
  onUnlink?: (a: ReplyAttachment) => void;
  /** The thread before the reply, oldest first. */
  earlier?: ThreadEmail[];
  /** What came after it (the lab's replies, case-updated records). */
  later?: ThreadEmail[];
}) {
  const total = earlier.length + 1 + later.filter(m => !m.system).length;
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-[#EEF4FF] flex items-center justify-center flex-shrink-0"><Mail className="w-3.5 h-3.5 text-[#1565C0]" /></span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider leading-tight">Dentist’s reply</p>
          <p className="text-[10px] text-[#717182] leading-tight">The changes on the right come from this email{total > 1 ? ` · ${total} emails in the thread` : ''}</p>
        </div>
      </div>
      {earlier.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-[#717182] uppercase tracking-wider">Earlier in this thread</p>
          {earlier.map(m => <HistoryEmail key={m.id} m={m} />)}
          <p className="text-[10px] font-semibold text-[#B45309] uppercase tracking-wider pt-1">The reply to review</p>
        </div>
      )}
      <div className="rounded-xl border border-[#DBEAFE] bg-[#EEF4FF] p-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-7 h-7 rounded-full bg-[#4D8EF7] flex items-center justify-center text-white flex-shrink-0"><Mail className="w-3.5 h-3.5" /></span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#030213] truncate">{dentist}</p>
            <p className="text-[10px] text-[#717182]">{time}</p>
          </div>
        </div>
        <pre className="text-xs text-[#030213] whitespace-pre-wrap font-sans leading-relaxed">{body}</pre>
      </div>
      {attachments.length > 0 && (
        <div className="rounded-xl border border-[#E0E0E6] bg-white p-3">
          <p className="flex items-center gap-1 text-[10px] font-semibold text-[#717182] mb-2"><Paperclip className="w-3 h-3" /> {attachments.length} attachments</p>
          <ul className="space-y-1.5">
            {attachments.map(a => {
              const Icon = ATTACHMENT_ICON[a.kind];
              const linked = linkedIds.includes(a.id);
              return (
                <li key={a.id} className="flex items-center gap-2 rounded-lg border border-[#F0EFF6] pl-2 pr-1 py-1">
                  <span className="w-7 h-7 rounded-md bg-[#F3F3F5] flex items-center justify-center flex-shrink-0"><Icon className="w-3.5 h-3.5 text-[#5A5568]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-medium text-[#030213] truncate">{a.name}</span>
                    <span className={`block text-[10px] ${linked ? 'text-[#15803D] font-semibold' : 'text-[#A0A0B0]'}`}>{linked ? 'Linked to case' : a.size}</span>
                  </span>
                  {onPreview && (
                    <button type="button" onClick={() => onPreview(a)} title={`Preview ${a.name}`} aria-label={`Preview ${a.name}`} className="w-7 h-7 rounded-md text-[#717182] hover:text-[#4D8EF7] hover:bg-[#EEF4FF] flex items-center justify-center transition-colors">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {linked ? (
                    onUnlink && (
                      <button type="button" onClick={() => onUnlink(a)} title="Remove it from the case’s files" className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#5A5568] border border-[#E0E0E6] bg-white hover:text-[#D4183D] hover:border-[#FECACA] transition-colors">
                        <Unlink className="w-3 h-3" /> Unlink
                      </button>
                    )
                  ) : (
                    onLink && (
                      <button type="button" onClick={() => onLink(a)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#1565C0] border border-[#C8D8FC] bg-white hover:bg-[#EEF4FF] transition-colors">
                        <Link2 className="w-3 h-3" /> Link to case
                      </button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {later.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-[#717182] uppercase tracking-wider">Since the reply</p>
          {later.map(m => <HistoryEmail key={m.id} m={m} />)}
        </div>
      )}
    </div>
  );
}
