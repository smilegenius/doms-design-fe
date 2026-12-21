// ─── Portal v2 · Help ────────────────────────────────────────────────────────
// 7-Dec: Help in the live portals opens the support chat (the HubSpot widget): a dark
// greeting, "Ask me anything…" with an attachment clip and send, and Home / Messages tabs.
// Rebuilt here in our own pieces for the v2 prototype: a message starts a conversation in
// Messages with the team's auto-reply. Nothing is sent anywhere.

import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowUp, BookOpen, ChevronDown, ExternalLink, Home, Maximize2, MessageSquareText, Minimize2, Paperclip, X } from 'lucide-react';
import type { V2Portal } from './V2Layout';

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F6FE8] focus-visible:ring-offset-2';
type Msg = { from: 'you' | 'team'; text: string; at: string };

const ARTICLES: Record<V2Portal, { label: string; href: string }[]> = {
  clinic: [
    { label: 'Help centre', href: 'https://help.smilegeniusapp.com' },
  ],
  lab: [
    { label: 'Lab help centre', href: 'https://help.smilegeniusapp.com/en/collections/8759304-labs' },
  ],
};

const time = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function V2Help({ portal, onClose }: { portal: V2Portal; onClose: () => void }) {
  const [tab, setTab] = useState<'home' | 'messages'>('home');
  const [wide, setWide] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const name = portal === 'lab' ? 'Mia' : 'Sarah';

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs, tab]);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t && !file) return;
    const mine: Msg = { from: 'you', text: [t, file ? `📎 ${file}` : ''].filter(Boolean).join('\n'), at: time() };
    const first = msgs.length === 0;
    setMsgs(m => [...m, mine, ...(first ? [{ from: 'team' as const, text: 'Thanks for your message. Someone from the Smile Genius team will reply here, usually within a few minutes during UK working hours.', at: time() }] : [])]);
    setText(''); setFile(null); setTab('messages');
  };

  const composer = (
    <form onSubmit={send} className="rounded-2xl bg-white border border-[#E9E8F0] shadow-[0_6px_20px_rgba(3,2,19,0.08)] p-3">
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
        rows={2}
        placeholder="Ask me anything…"
        aria-label="Ask me anything"
        className="w-full resize-none text-sm text-[#030213] placeholder:text-[#8A8A9A] bg-transparent focus:outline-none"
      />
      {file && <p className="mb-1 inline-flex items-center gap-1 text-xs text-[#3A3A4A] bg-[#F6F7FA] rounded-md px-2 py-0.5"><Paperclip className="w-3 h-3" aria-hidden />{file}<button type="button" onClick={() => setFile(null)} aria-label="Remove attachment" className="ml-1 text-[#6A6A7A] hover:text-[#030213]"><X className="w-3 h-3" /></button></p>}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="Attach a file" className={`p-1.5 -ml-1 rounded-lg text-[#6A6A7A] hover:text-[#030213] hover:bg-[#F6F7FA] ${FOCUS}`}>
          <Paperclip className="w-4 h-4" />
        </button>
        <input ref={fileRef} type="file" className="hidden" onChange={e => { setFile(e.target.files?.[0]?.name ?? null); e.target.value = ''; }} />
        <button type="submit" disabled={!text.trim() && !file} aria-label="Send" className={`w-9 h-9 rounded-full bg-[#030213] text-white flex items-center justify-center disabled:opacity-30 ${FOCUS}`}>
          <ArrowUp className="w-4 h-4" />
        </button>
      </div>
    </form>
  );

  return (
    <>
      <section
        role="dialog"
        aria-label="Help"
        className={`fixed z-50 right-4 bottom-[84px] flex flex-col bg-white rounded-2xl border border-[#E0E0E6] shadow-[0_18px_50px_rgba(3,2,19,0.22)] overflow-hidden transition-[width,height] duration-200
          ${wide ? 'w-[min(720px,calc(100vw-32px))] h-[calc(100vh-152px)]' : 'w-[min(380px,calc(100vw-32px))] h-[min(600px,calc(100vh-152px))]'}`}
      >
        {/* Header + body scroll together, so the composer can overlap the header's fade */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          {/* Header */}
          <div className={`relative bg-[#030213] text-white px-5 pt-5 ${tab === 'home' ? 'pb-16' : 'pb-4'}`}>
            <div className="flex items-center justify-between">
              <span className="w-9 h-9 rounded-lg bg-white flex items-center justify-center" aria-hidden>
                <img src="/favicon.svg" alt="" className="w-6 h-auto" />
              </span>
              <span className="flex items-center gap-1">
                <button type="button" onClick={() => setWide(w => !w)} aria-label={wide ? 'Make smaller' : 'Make bigger'} className={`p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 ${FOCUS}`}>
                  {wide ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button type="button" onClick={onClose} aria-label="Close help" className={`p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 ${FOCUS}`}>
                  <X className="w-4 h-4" />
                </button>
              </span>
            </div>
            {tab === 'home'
              ? <><p className="mt-8 text-2xl text-white/75">Hi {name}</p><p className="text-2xl font-semibold leading-tight">How can we help you today?</p></>
              : <p className="mt-3 text-base font-semibold">Messages</p>}
            {tab === 'home' && <span aria-hidden className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b from-[#030213] to-white" />}
          </div>


          {tab === 'home' ? (
            <div className="px-4 -mt-12 relative space-y-3 pb-4">
              {composer}
              <div className="rounded-2xl border border-[#E9E8F0] divide-y divide-[#F0EFF6]">
                {ARTICLES[portal].map(a => (
                  <a key={a.href} href={a.href} target="_blank" rel="noreferrer" className={`flex items-center gap-3 px-4 py-3 text-sm text-[#1F1F2E] hover:bg-[#F8F9FC] rounded-2xl ${FOCUS}`}>
                    <BookOpen className="w-4 h-4 text-[#4D8EF7]" aria-hidden />
                    <span className="flex-1">{a.label}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8A8A9A]" aria-hidden />
                  </a>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col flex-1">
              <div className="flex-1 px-4 py-4 space-y-3">
                {msgs.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center text-sm text-[#5A5568] py-10">
                    <MessageSquareText className="w-8 h-8 text-[#C9C5D9] mb-2" aria-hidden />
                    No messages yet.
                    <button type="button" onClick={() => setTab('home')} className={`mt-2 text-[#1565C0] font-medium hover:underline rounded ${FOCUS}`}>Ask us something</button>
                  </div>
                )}
                {msgs.map((m, i) => (
                  <div key={i} className={`flex ${m.from === 'you' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line ${m.from === 'you' ? 'bg-[#030213] text-white rounded-br-md' : 'bg-[#F3F3F7] text-[#1F1F2E] rounded-bl-md'}`}>
                      {m.text}
                      <span className={`block mt-0.5 text-[10px] ${m.from === 'you' ? 'text-white/60' : 'text-[#8A8A9A]'}`}>{m.from === 'team' ? 'Smile Genius · ' : ''}{m.at}</span>
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              {msgs.length > 0 && <div className="px-4 pb-3">{composer}</div>}
            </div>
          )}
        </div>

        {/* Tabs */}
        <nav aria-label="Help sections" className="p-3 pt-0">
          <div className="grid grid-cols-2 rounded-2xl border border-[#E9E8F0] py-1.5">
            {([['home', 'Home', Home], ['messages', 'Messages', MessageSquareText]] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 py-1 text-xs rounded-xl ${tab === id ? 'font-semibold text-[#030213]' : 'text-[#5A5568] hover:text-[#030213]'} ${FOCUS}`}>
                <Icon className="w-5 h-5" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </nav>
      </section>

      {/* The launcher under the panel closes it, as the live widget's does. */}
      <button type="button" onClick={onClose} aria-label="Close help" className={`fixed z-50 right-4 bottom-4 w-14 h-14 rounded-full bg-[#030213] text-white flex items-center justify-center shadow-lg ${FOCUS}`}>
        <ChevronDown className="w-6 h-6" />
      </button>
    </>
  );
}
