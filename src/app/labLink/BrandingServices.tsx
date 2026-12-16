import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ImagePlus, Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useOrderFormSettings } from '../newCase/orderFormSettings';
import { ALL_SERVICE_IDS, SERVICE_CATEGORIES } from './services';
import { LAB_NAME, logoOf, updateConfig, type LinkConfig } from './store';

// ─── Lab Link settings · Branding and Services tabs ───────────────────────────

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]';
const inputCls = 'w-full px-3 rounded-lg border border-[#E0E0E6] bg-white text-sm text-[#030213] placeholder:text-[#8A8A9A] focus:outline-none focus:ring-2 focus:ring-[#4D8EF7]/20 focus:border-[#4D8EF7]';
const boxCls = 'w-4 h-4 flex-shrink-0 rounded accent-[#4D8EF7] cursor-pointer';

/** Shows in the preview as you type; tidied when you leave the field. */
function TextField({ label, value, onChange, max, long, optional, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; max: number; long?: boolean; optional?: boolean; placeholder?: string;
}) {
  const common = {
    value, maxLength: max, placeholder,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    onBlur: () => { if (value.trim() !== value) onChange(value.trim()); },
  };
  return (
    <label className="block min-w-0">
      <span className="block text-sm font-medium text-[#030213] mb-1.5">{label}{optional && <span className="font-normal text-[#717182]"> (optional)</span>}</span>
      {long ? <textarea {...common} rows={2} className={`${inputCls} block py-2.5 resize-none`} /> : <input {...common} className={`${inputCls} h-11`} />}
    </label>
  );
}

/** The logo as a data URL. Photos are scaled down, so a large file still fits in the browser's storage. */
async function readLogo(f: File): Promise<string> {
  if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(f.type)) throw new Error('Upload a PNG, SVG or JPG.');
  if (f.size > 2 * 1024 * 1024) throw new Error('That file is over 2 MB.');
  const url = await new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(new Error('That file couldn’t be read.'));
    r.readAsDataURL(f);
  });
  const img = await new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('That file couldn’t be read.'));
    i.src = url;
  });
  if (f.type === 'image/svg+xml') return url;
  const k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
  if (k === 1) return url;
  const cv = document.createElement('canvas');
  cv.width = Math.round(img.naturalWidth * k);
  cv.height = Math.round(img.naturalHeight * k);
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/png');
}

export function BrandingTab({ config }: { config: LinkConfig }) {
  const { toast } = useToast();
  const logo = logoOf(config, useOrderFormSettings().logo);
  async function upload(f?: File) {
    if (!f) return;
    try { updateConfig({ logo: await readLogo(f) }); toast.success('Logo updated'); } catch (e) { toast.error((e as Error).message); }
  }
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div className="flex-shrink-0">
          <span className="block text-sm font-medium text-[#030213] mb-1.5">Logo</span>
          <label title={logo ? 'Replace logo' : 'Upload logo'} className="w-24 h-11 rounded-lg border border-dashed border-[#C9C9D4] bg-[#F8F9FC] flex items-center justify-center gap-1.5 overflow-hidden text-sm font-medium text-[#1565C0] cursor-pointer hover:border-[#4D8EF7] hover:bg-[#F4F8FF] focus-within:ring-2 focus-within:ring-[#4D8EF7]">
            {logo ? <img src={logo} alt="Your logo" className="max-w-20 max-h-9 object-contain" /> : <><ImagePlus className="w-4 h-4" aria-hidden />Upload</>}
            <input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" aria-label={logo ? 'Replace logo' : 'Upload logo'} className="sr-only" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        <div className="flex-1 min-w-0"><TextField label="Lab name" max={50} value={config.labName ?? LAB_NAME} placeholder={LAB_NAME} onChange={labName => updateConfig({ labName })} /></div>
      </div>
      {logo && (
        <div className="!mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <label className="inline-flex items-center gap-2 text-sm text-[#3A3A4A] cursor-pointer"><input type="checkbox" checked={!config.hideName} onChange={e => updateConfig({ hideName: !e.target.checked })} className={boxCls} />Show name beside logo</label>
          <button onClick={() => updateConfig({ logo: null })} className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#B91C1C] hover:underline rounded ${FOCUS}`}><Trash2 className="w-3.5 h-3.5" aria-hidden />Remove logo</button>
        </div>
      )}
      <TextField label="Heading" max={60} value={config.heading} placeholder="Send files to the lab" onChange={heading => updateConfig({ heading })} />
      <TextField label="Welcome line" long max={160} value={config.welcome} onChange={welcome => updateConfig({ welcome })} />
      <TextField label="Contact line" optional max={90} value={config.contact ?? ''} placeholder="Phone or email for questions" onChange={contact => updateConfig({ contact })} />
    </div>
  );
}

/** A tick box that can also be part-ticked. */
function Box({ on, total, label, onChange }: { on: number; total: number; label: string; onChange: (on: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = on > 0 && on < total; }, [on, total]);
  return <input ref={ref} type="checkbox" checked={on === total} aria-label={label} onChange={() => onChange(on < total)} className={boxCls} />;
}

export function ServicesTab({ config }: { config: LinkConfig }) {
  const off = new Set(config.hiddenServices ?? []);
  const [open, setOpen] = useState<string | null>(null);
  const set = (ids: string[], on: boolean) => {
    const next = new Set(off);
    ids.forEach(i => (on ? next.delete(i) : next.add(i)));
    updateConfig({ hiddenServices: [...next] });
  };
  const total = ALL_SERVICE_IDS.length;
  const shown = ALL_SERVICE_IDS.filter(i => !off.has(i)).length;
  return (
    <div>
      <p className="text-sm text-[#5A5568] mb-3">{shown ? 'Dentists can pick one of these on the form.' : 'The form won’t ask for a service.'}</p>
      <div className="rounded-lg border border-[#E0E0E6] divide-y divide-[#EDEDF3] overflow-hidden">
        <label className="flex items-center gap-3 px-3 h-11 bg-[#F8F9FC] cursor-pointer">
          <Box on={shown} total={total} label="All services" onChange={on => set(ALL_SERVICE_IDS, on)} />
          <span className="text-sm font-semibold text-[#030213]">All services</span>
          <span className="ml-auto text-xs text-[#717182] tabular-nums">{shown} of {total}</span>
        </label>
        {SERVICE_CATEGORIES.map(c => {
          const ids = c.items.map(i => i.id);
          const on = ids.filter(i => !off.has(i)).length;
          const isOpen = open === c.id;
          return (
            <div key={c.id}>
              <div className="flex items-center gap-3 pl-3 h-11">
                <Box on={on} total={ids.length} label={c.label} onChange={v => set(ids, v)} />
                <button aria-expanded={isOpen} aria-label={`${c.label}, ${on} of ${ids.length}`} onClick={() => setOpen(isOpen ? null : c.id)} className={`flex-1 h-full pr-3 flex items-center text-left ${FOCUS} focus-visible:ring-inset`}>
                  <span className="text-sm text-[#030213]">{c.label}</span>
                  <span className="ml-auto text-xs text-[#717182] tabular-nums">{on} of {ids.length}</span>
                  <ChevronDown className={`ml-2 w-4 h-4 text-[#717182] transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                </button>
              </div>
              {isOpen && (
                <div className="pl-10 pr-3 pb-2">
                  {c.items.map(i => (
                    <label key={i.id} className="flex items-center gap-2.5 min-h-9 text-sm text-[#3A3A4A] cursor-pointer">
                      <input type="checkbox" checked={!off.has(i.id)} onChange={e => set([i.id], e.target.checked)} className={boxCls} />{i.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
