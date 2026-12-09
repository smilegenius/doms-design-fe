import { Mail, Paperclip, Box, Image as ImageIcon, FileText, Link2, Unlink, Eye } from 'lucide-react';
import type { ReplyAttachment } from '../data/emailReplyDemo';

// ─── The dentist's email reply, as a left-pane tab on Edit Case ─────────────
// Edit Case (the Quick edit form) opened from a reply keeps the reply beside
// the form, in the left pane where the 3D model / order form normally sit, so
// the lab can check every change against what the dentist actually wrote.

export const ATTACHMENT_ICON = { scan: Box, image: ImageIcon, pdf: FileText } as const;

export default function DentistReplyPane({ dentist, time, body, attachments, linkedIds, onPreview, onLink, onUnlink }: {
  dentist: string;
  time: string;
  body: string;
  attachments: ReplyAttachment[];
  linkedIds: string[];
  onPreview?: (a: ReplyAttachment) => void;
  onLink?: (a: ReplyAttachment) => void;
  onUnlink?: (a: ReplyAttachment) => void;
}) {
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-[#EEF4FF] flex items-center justify-center flex-shrink-0"><Mail className="w-3.5 h-3.5 text-[#1565C0]" /></span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#030213] uppercase tracking-wider leading-tight">Dentist’s reply</p>
          <p className="text-[10px] text-[#717182] leading-tight">The changes on the right come from this email</p>
        </div>
      </div>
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
    </div>
  );
}
