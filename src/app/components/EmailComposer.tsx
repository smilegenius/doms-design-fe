import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  Bold, Italic, Underline, List, ListOrdered, Link2, Paperclip, Send, X, Reply, FileText, Mail,
} from 'lucide-react';

// ─── Open email composer for the Conversation hub ──────────────────────────
// After the first (template) email, the lab drives the conversation itself,
// so the hub keeps a real email box open: formatting, attachments and Send,
// in the case's own email thread. The missing-items template stays one click
// away for the times something is still missing.

export interface ComposerFile { name: string; size: string }

export interface EmailComposerHandle {
  /** Put the cursor in the box (e.g. after "Reply" on an email). */
  focus: () => void;
}

// Keep only the formatting the toolbar can make; drop scripts, styles and
// event attributes before the text is stored or shown.
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'A', 'BR', 'DIV', 'P', 'SPAN']);
export function cleanEmailHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      if (!ALLOWED.has(child.tagName)) { child.replaceWith(...Array.from(child.childNodes)); continue; }
      for (const attr of Array.from(child.attributes)) {
        const keep = child.tagName === 'A' && attr.name === 'href' && /^(https?:|mailto:)/i.test(attr.value);
        if (!keep) child.removeAttribute(attr.name);
      }
      if (child.tagName === 'A') { child.setAttribute('target', '_blank'); child.setAttribute('rel', 'noopener noreferrer'); }
      walk(child);
    }
  };
  const root = doc.body.firstElementChild as Element;
  walk(root);
  return root.innerHTML;
}

const fmtSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const TOOLS = [
  { cmd: 'bold', icon: Bold, label: 'Bold (Ctrl+B)' },
  { cmd: 'italic', icon: Italic, label: 'Italic (Ctrl+I)' },
  { cmd: 'underline', icon: Underline, label: 'Underline (Ctrl+U)' },
  { cmd: 'insertUnorderedList', icon: List, label: 'Bulleted list' },
  { cmd: 'insertOrderedList', icon: ListOrdered, label: 'Numbered list' },
] as const;

const EmailComposer = forwardRef<EmailComposerHandle, {
  to: string;
  toAddress?: string;
  from: string;
  subject?: string;
  /** Whose email this answers, when it answers one. */
  replyingToName?: string;
  onClearReplyTo?: () => void;
  onUseTemplate?: () => void;
  /** html is the formatted text; text the same, plain. */
  onSend: (html: string, text: string, files: ComposerFile[]) => void;
}>(function EmailComposer({ to, toAddress, from, subject, replyingToName, onClearReplyTo, onUseTemplate, onSend }, ref) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [empty, setEmpty] = useState(true);
  const [files, setFiles] = useState<ComposerFile[]>([]);
  const [active, setActive] = useState<Record<string, boolean>>({});
  // Where the cursor was, so a toolbar click acts there even if the box lost focus.
  const savedRange = useRef<Range | null>(null);
  const saveRange = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && editorRef.current?.contains(sel.anchorNode)) savedRange.current = sel.getRangeAt(0).cloneRange();
  };

  useImperativeHandle(ref, () => ({ focus: () => editorRef.current?.focus() }));

  const refreshState = () => {
    saveRange();
    const el = editorRef.current;
    setEmpty(!el || !el.innerText.trim());
    const next: Record<string, boolean> = {};
    for (const t of TOOLS) { try { next[t.cmd] = document.queryCommandState(t.cmd); } catch { /* not supported */ } }
    setActive(next);
  };

  const run = (cmd: string, value?: string) => {
    const el = editorRef.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        if (savedRange.current) sel.addRange(savedRange.current);
        else { const end = document.createRange(); end.selectNodeContents(el); end.collapse(false); sel.addRange(end); }
      }
    }
    document.execCommand(cmd, false, value);
    refreshState();
  };

  const addLink = () => {
    saveRange();
    const url = window.prompt('Link address', 'https://');
    if (url && url !== 'https://') run('createLink', url);
  };

  const send = () => {
    const el = editorRef.current;
    if (!el || !el.innerText.trim()) return;
    onSend(cleanEmailHtml(el.innerHTML), el.innerText.trim(), files);
    el.innerHTML = '';
    savedRange.current = null;
    setFiles([]);
    setEmpty(true);
    setActive({});
  };

  return (
    <div className="border border-[#C8D8FC] rounded-xl overflow-hidden bg-white focus-within:border-[#4D8EF7] focus-within:shadow-[0_0_0_3px_rgba(77,142,247,0.12)] transition-shadow">
      {/* To / subject — the reply stays in the case's email thread. */}
      <div className="px-3 py-2 bg-[#F5F8FF] border-b border-[#E0E7FF] space-y-0.5">
        <div className="flex items-center gap-2 min-w-0">
          {replyingToName ? <Reply className="w-3.5 h-3.5 text-[#4D8EF7] flex-shrink-0" /> : <Mail className="w-3.5 h-3.5 text-[#4D8EF7] flex-shrink-0" />}
          <p className="text-[11px] text-[#030213] min-w-0 truncate">
            <span className="text-[#717182]">To</span> <span className="font-semibold">{to}</span>
            {toAddress && <span className="text-[#717182]"> · {toAddress}</span>}
          </p>
          {replyingToName && (
            <span className="ml-auto inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-white border border-[#C8D8FC] text-[10px] font-semibold text-[#1565C0] flex-shrink-0">
              Replying to {replyingToName}
              {onClearReplyTo && (
                <button type="button" onClick={onClearReplyTo} aria-label="Write a new email instead" title="Write a new email instead" className="w-4 h-4 rounded hover:bg-[#EEF4FF] flex items-center justify-center"><X className="w-3 h-3" /></button>
              )}
            </span>
          )}
        </div>
        {subject && <p className="text-[10px] text-[#717182] truncate pl-[22px]">{subject}</p>}
      </div>

      {/* Formatting toolbar */}
      <div className="flex items-center gap-0.5 px-2 py-1 border-b border-[#F0EFF6]">
        {TOOLS.map(t => (
          <button
            key={t.cmd}
            type="button"
            onMouseDown={e => e.preventDefault()}
            onClick={() => run(t.cmd)}
            title={t.label}
            aria-label={t.label}
            aria-pressed={!!active[t.cmd]}
            className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${active[t.cmd] ? 'bg-[#EEF4FF] text-[#1565C0]' : 'text-[#5A5568] hover:bg-[#F3F3F5]'}`}
          >
            <t.icon className="w-3.5 h-3.5" />
          </button>
        ))}
        <button type="button" onMouseDown={e => e.preventDefault()} onClick={addLink} title="Add a link" aria-label="Add a link" className="w-7 h-7 rounded-md flex items-center justify-center text-[#5A5568] hover:bg-[#F3F3F5] transition-colors">
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <span className="w-px h-4 bg-[#E0E0E6] mx-1" />
        <button type="button" onClick={() => fileRef.current?.click()} title="Attach files" aria-label="Attach files" className="w-7 h-7 rounded-md flex items-center justify-center text-[#5A5568] hover:bg-[#F3F3F5] transition-colors">
          <Paperclip className="w-3.5 h-3.5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={e => {
            const picked = Array.from(e.target.files ?? []).map(f => ({ name: f.name, size: fmtSize(f.size) }));
            setFiles(prev => [...prev, ...picked]);
            e.target.value = '';
          }}
        />
        {onUseTemplate && (
          <button type="button" onClick={onUseTemplate} title="Open the missing-items email from your case scoring template" className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-[#5A5568] hover:text-[#1565C0] hover:bg-[#EEF4FF] transition-colors">
            <FileText className="w-3 h-3" /> Use template
          </button>
        )}
      </div>

      {/* The editor */}
      <div className="relative">
        {empty && (
          <p className="absolute left-3 top-2.5 text-sm text-[#A0A0B0] pointer-events-none">Write your email to {to}…</p>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={`Email to ${to}`}
          onInput={refreshState}
          onKeyUp={refreshState}
          onMouseUp={refreshState}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }}
          className="email-composer min-h-[88px] max-h-[200px] overflow-y-auto px-3 py-2.5 text-sm text-[#030213] outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#1565C0] [&_a]:underline"
        />
      </div>

      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-3 pb-2">
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg bg-[#F3F3F5] border border-[#E0E0E6] text-[11px] text-[#030213] max-w-[220px]">
              <Paperclip className="w-3 h-3 text-[#717182] flex-shrink-0" />
              <span className="truncate">{f.name}</span>
              <span className="text-[10px] text-[#A0A0B0] flex-shrink-0">{f.size}</span>
              <button type="button" onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="w-4 h-4 rounded hover:bg-white flex items-center justify-center text-[#717182]"><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-[#F0EFF6]">
        <p className="text-[10px] text-[#A0A0B0] min-w-0 truncate">From {from}{replyingToName ? ' · earlier emails are quoted below your reply' : ''} · Ctrl+Enter to send</p>
        <button type="button" onClick={send} disabled={empty} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity disabled:opacity-40 flex-shrink-0">
          <Send className="w-3.5 h-3.5" /> Send
        </button>
      </div>
    </div>
  );
});

export default EmailComposer;
