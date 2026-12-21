import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle, Info, X } from 'lucide-react';
import type { Why as WhyT } from './model';

// ── V1 shared kit: the few pieces every V1 screen uses ───────────────────────
// Plain words, big targets, one decision at a time. Colours follow the portal.

export const base = '/growth/billing';
export const settingsBase = '/growth/settings?tab=billing';
export const url = {
  home: base,
  // Round 3: billing setup and settings live in the lab's own Settings page (Settings › Billing and invoicing).
  setup: (n?: number) => `${settingsBase}&sub=setup${n != null ? `&step=${n}` : ''}`,
  cases: `${base}/cases`, case: (id: string) => `${base}/cases/${encodeURIComponent(id)}`, myWork: `${base}/my-work`,
  catalog: (tab?: string) => `${base}/catalog${tab ? `?tab=${tab}` : ''}`, product: (id: string) => `${base}/catalog/${encodeURIComponent(id)}`,
  customers: `${base}/customers`, customer: (id: string, tab?: string) => `${base}/customers/${encodeURIComponent(id)}${tab ? `?tab=${tab}` : ''}`,
  dentist: (id: string) => `${base}/customers/dentist/${encodeURIComponent(id)}`,
  invoices: (tab?: string) => `${base}/invoices${tab ? `?tab=${tab}` : ''}`, invoice: (id: string) => `${base}/invoices/${encodeURIComponent(id)}`,
  statements: `${base}/statements`, money: `${base}/money`, allocate: (id: string) => `${base}/money/${encodeURIComponent(id)}`,
  settings: (tab?: string) => `${settingsBase}&sub=${tab === 'team' ? 'setup&step=2' : tab || 'rules'}`, suppliers: `/growth/settings?tab=billing&sub=suppliers`,
  accounts: `${base}/accounts`, newInvoice: (payer?: string) => `${base}/invoices/new${payer ? `?payer=${encodeURIComponent(payer)}` : ''}`,
  insights: (view?: 'practices' | 'dentists') => `${base}/insights${view ? `?view=${view}` : ''}`,
  insightsPractice: (id: string) => `${base}/insights/practice/${encodeURIComponent(id)}`, insightsDentist: (id: string) => `${base}/insights/dentist/${encodeURIComponent(id)}`,
  report: (key?: string) => `${base}/insights?tab=reports${key ? `&report=${key}` : ''}`,
};
/** Download rows as a CSV file (Insights reports, lists). */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => { const t = String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const blob = new Blob([rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

export const gbp = (n: number) => `${n < 0 ? '−' : ''}£${Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** A price, or a dash for people who don't see prices (never a £ sign). */
export function Price({ n, show = true, className = '' }: { n: number; show?: boolean; className?: string }) {
  return show ? <span className={`tabular-nums ${className}`}>{gbp(n)}</span> : <span className="text-[#A0A0B0]">—</span>;
}

export const btn = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#E0E0E6] bg-white text-[#030213] hover:bg-[#F8F9FC] disabled:opacity-40 disabled:cursor-not-allowed';
export const btnPrimary = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed';
export const btnDark = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#030213] hover:opacity-90 disabled:opacity-40';
export const btnDanger = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#F5C2C2] bg-white text-[#C62828] hover:bg-[#FFF5F5] disabled:opacity-40';
export const input = 'w-full px-3 py-2 rounded-lg border border-[#E0E0E6] text-sm text-[#030213] bg-white focus:outline-none focus:border-[#4D8EF7]';
export const inputSm = 'px-2 py-1.5 rounded-md border border-[#E0E0E6] text-xs text-[#030213] bg-white focus:outline-none focus:border-[#4D8EF7]';
export const th = 'text-left text-[10px] font-semibold uppercase tracking-wide text-[#717182] px-3 py-2 bg-[#F8F9FC] border-b border-[#F0EFF6] whitespace-nowrap';
export const td = 'px-3 py-2.5 text-xs text-[#030213] border-b border-[#F0EFF6] align-top';

export function PageTitle({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h2 className="text-xl font-semibold text-[#030213]">{title}</h2>{sub && <p className="text-sm text-[#717182] mt-0.5 max-w-3xl">{sub}</p>}</div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function Panel({ title, sub, right, children, tour, className = '' }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; tour?: string; className?: string }) {
  return (
    <section data-tour={tour} className={`bg-white border border-[#E0E0E6] rounded-xl ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 border-b border-[#F0EFF6]">
          <div className="min-w-0">{title && <h3 className="text-sm font-semibold text-[#030213]">{title}</h3>}{sub && <p className="text-xs text-[#717182] mt-0.5">{sub}</p>}</div>
          {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  gray: 'bg-[#F3F3F5] text-[#5A5568] border-[#E0E0E6]', blue: 'bg-[#EEF4FF] text-[#1565C0] border-[#C8D8FC]', green: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]', red: 'bg-[#FEF2F2] text-[#C62828] border-[#FECACA]', purple: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
};
export type Tone = keyof typeof TONES;
export function Pill({ tone = 'gray', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return <span title={title} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

/** A warning that always carries its fix as a button (no dead ends). */
export function Warn({ tone = 'amber', children, action, tour }: { tone?: 'amber' | 'red' | 'blue'; children: ReactNode; action?: { label: string; onClick: () => void }; tour?: string }) {
  const c = tone === 'red' ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]' : tone === 'blue' ? 'bg-[#F5F9FF] border-[#C8D8FC] text-[#1E3A8A]' : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]';
  return (
    <div data-tour={tour} className={`flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-lg border text-xs ${c}`}>
      {tone === 'blue' ? <Info className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
      <span className="flex-1 min-w-[200px]">{children}</span>
      {action && <button className={tone === 'red' ? btnDanger : btn} onClick={action.onClick}>{action.label}</button>}
    </div>
  );
}

/** "Why?": the rule that set an automatic value, and everything it checked. */
export function Why({ why, label = 'Why?', tour }: { why: WhyT | { text: string; candidates?: WhyT['candidates'] }; label?: string; tour?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <span ref={ref} className="relative inline-block" data-tour={tour}>
      <button type="button" onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#4D8EF7] hover:underline"><HelpCircle className="w-3 h-3" />{label}</button>
      {open && (
        <span className="absolute z-50 left-0 top-5 w-72 p-3 rounded-lg bg-white border border-[#C8D8FC] shadow-xl text-left block">
          <span className="block text-xs text-[#030213] leading-relaxed">{why.text}</span>
          {!!why.candidates?.length && (
            <span className="mt-2 block border-t border-[#F0EFF6] pt-2 space-y-0.5">
              {why.candidates.map((c, k) => <span key={k} className={`flex justify-between gap-2 text-[11px] ${c.skipped ? 'text-[#A0A0B0] line-through' : 'text-[#5A5568]'}`}><span>{c.label}{c.skipped ? ` (${c.skipped})` : ''}</span><span className="tabular-nums">{gbp(c.price)}</span></span>)}
            </span>
          )}
          <span className="block mt-2 text-[10px] text-[#A0A0B0]">Seen by Admin and Accounts only. Never printed.</span>
        </span>
      )}
    </span>
  );
}

export function Tabs<T extends string>({ value, options, onChange, tour }: { value: T; options: { value: T; label: ReactNode; count?: number }[]; onChange: (v: T) => void; tour?: string }) {
  return (
    <div data-tour={tour} className="flex gap-1 overflow-x-auto border-b border-[#E0E0E6]">
      {options.map(o => (
        <button key={o.value} onClick={() => onChange(o.value)} className={`px-3.5 py-2 text-sm font-semibold border-b-2 whitespace-nowrap ${value === o.value ? 'border-[#4D8EF7] text-[#4D8EF7]' : 'border-transparent text-[#717182] hover:text-[#030213]'}`}>
          {o.label}{o.count != null && <span className="ml-1.5 px-1.5 py-px rounded-full bg-[#F3F3F5] text-[10px] text-[#717182]">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-[#F3F3F7] p-0.5 border border-[#E0E0E6] flex-wrap">
      {options.map(o => <button key={o.value} onClick={() => onChange(o.value)} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${value === o.value ? 'bg-white text-[#030213] shadow-sm' : 'text-[#717182] hover:text-[#030213]'}`}>{o.label}</button>)}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="inline-flex items-center gap-2 text-xs text-[#030213]">
      <span className={`w-9 h-5 rounded-full p-0.5 transition-colors ${on ? 'bg-[#4D8EF7]' : 'bg-[#D4D4DC]'}`}><span className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4' : ''}`} /></span>{label}
    </button>
  );
}

/** "More options": advanced settings stay out of the way. */
export function More({ children, label = 'More options' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(o => !o)} className="text-xs font-medium text-[#4D8EF7] hover:underline">{open ? 'Fewer options' : label}</button>
      {open && <div className="mt-2 space-y-3">{children}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-8 text-center text-sm text-[#A0A0B0]">{children}</p>;
}

export function Stat({ label, value, sub, tone, onClick, tour }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'red' | 'green' | 'amber'; onClick?: () => void; tour?: string }) {
  const c = tone === 'red' ? 'text-[#C62828]' : tone === 'green' ? 'text-[#047857]' : tone === 'amber' ? 'text-[#B45309]' : 'text-[#030213]';
  return (
    <button data-tour={tour} disabled={!onClick} onClick={onClick} className="text-left bg-white border border-[#E0E0E6] rounded-xl px-4 py-3 hover:border-[#C8D8FC] disabled:hover:border-[#E0E0E6] disabled:cursor-default">
      <p className="text-[11px] font-medium text-[#717182]">{label}</p><p className={`text-2xl font-semibold mt-0.5 tabular-nums ${c}`}>{value}</p>{sub && <p className="text-[11px] text-[#A0A0B0] mt-0.5">{sub}</p>}
    </button>
  );
}

export function Modal({ title, sub, onClose, children, footer, wide, tour }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; tour?: string }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start sm:items-center justify-center bg-[#030213]/40 p-3 overflow-y-auto" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div data-tour={tour} className={`w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} bg-white rounded-2xl shadow-2xl border border-[#E0E0E6] my-6`}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#F0EFF6]">
          <div className="min-w-0"><h3 className="text-base font-semibold text-[#030213]">{title}</h3>{sub && <p className="text-xs text-[#717182] mt-0.5">{sub}</p>}</div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#F3F3F5]" title="Close"><X className="w-4 h-4 text-[#717182]" /></button>
        </div>
        <div className="px-5 py-4 max-h-[70vh] overflow-y-auto">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-[#F0EFF6] bg-[#FCFCFE] rounded-b-2xl">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Show before you act: a bulk action opens its list with a count and total, then confirms. */
export function Confirm({ title, items, total, action, onConfirm, onClose, note }: { title: string; items: { key: string; label: ReactNode; amount?: number }[]; total?: number; action: string; onConfirm: () => void; onClose: () => void; note?: ReactNode }) {
  return (
    <Modal title={title} sub={`${items.length} ${items.length === 1 ? 'item' : 'items'}${total != null ? ` · ${gbp(total)}` : ''}`} onClose={onClose}
      footer={<><button className={btn} onClick={onClose}>Cancel</button><button data-tour="confirm-action" className={btnPrimary} onClick={() => { onConfirm(); onClose(); }}>{action}</button></>}>
      <ul className="divide-y divide-[#F0EFF6] text-xs">{items.map(i => <li key={i.key} className="flex justify-between gap-3 py-2"><span className="text-[#030213]">{i.label}</span>{i.amount != null && <span className="tabular-nums text-[#5A5568]">{gbp(i.amount)}</span>}</li>)}</ul>
      {note && <p className="mt-3 text-[11px] text-[#717182]">{note}</p>}
    </Modal>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="block"><span className="text-xs font-medium text-[#030213]">{label}</span><span className="block mt-1">{children}</span>{hint && <span className="block mt-1 text-[11px] text-[#A0A0B0]">{hint}</span>}</label>;
}
