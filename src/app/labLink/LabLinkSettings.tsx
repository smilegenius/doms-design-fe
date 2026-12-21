import { ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowDown, ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Check, Code2, Copy, ExternalLink, Inbox, Link2, Monitor, MousePointerClick, Pipette, Smartphone } from 'lucide-react';
import Toggle from '../components/Toggle';
import { useToast } from '../context/ToastContext';
import { BrandingTab, ServicesTab } from './BrandingServices';
import LabLinkForm from './LabLinkForm';
import { ACCENTS, accentOf, embedCode, linkUrl, plural, reviewCount, updateConfig, useLabLink, type CustomColour, type LinkConfig } from './store';

// ─── Lab settings · Lab Link ──────────────────────────────────────────────────
// Setup only: share it, choose whether it matches by itself, and how it looks. The files
// that come in are in Lab Link, not here.

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]';

/** One switch: name, a line on what it does, and the toggle. */
function SwitchRow({ title, note, off, children }: { title: string; note: string; off?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <h2 className={`text-base font-semibold ${off ? 'text-[#717182]' : 'text-[#030213]'}`}>{title}</h2>
        <p className="text-sm text-[#5A5568] mt-0.5">{note}</p>
      </div>
      {children}
    </div>
  );
}

const SIDE_BY_SIDE = 1160;
const WEB_W = 720;
/** The whole form, scaled down to fit the space it's given. */
function WebPreview({ config }: { config: LinkConfig }) {
  const box = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ k: 0.4, h: 0 });
  useEffect(() => {
    const measure = () => {
      if (!box.current || !form.current) return;
      const h = form.current.offsetHeight;
      const byWidth = box.current.clientWidth / WEB_W;
      // Side by side the height is fixed too; stacked, only the width counts.
      const byHeight = window.innerWidth >= SIDE_BY_SIDE ? box.current.clientHeight / h : 1;
      setFit({ k: Math.min(1, byWidth, byHeight), h });
    };
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    if (form.current) { ro.observe(form.current); form.current.inert = true; }
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full min-[1160px]:h-full min-[1160px]:!min-h-0 overflow-hidden" style={{ minHeight: fit.h * fit.k }} aria-hidden>
      <div ref={form} className="absolute top-0 left-1/2 origin-top pointer-events-none select-none" style={{ width: WEB_W, transform: `translateX(-50%) scale(${fit.k})` }}>
        <LabLinkForm config={config} preview />
      </div>
    </div>
  );
}

// A 375 × 720 screen and its 10px edge.
const PHONE = { w: 395, h: 740 };
/** The form on a phone. It scrolls, as it would for the dentist. */
function MobilePreview({ config }: { config: LinkConfig }) {
  const box = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.7);
  useEffect(() => {
    if (form.current) form.current.inert = true;
    const ro = new ResizeObserver(([e]) => setK(Math.min(1, e.contentRect.width / PHONE.w, e.contentRect.height / PHONE.h)));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full h-[560px] min-[1160px]:h-full overflow-hidden">
      <div className="absolute top-0 left-1/2 origin-top rounded-[44px] border-[10px] border-[#1E1E2E] bg-[#F4F6FB] overflow-hidden" style={{ width: PHONE.w, height: PHONE.h, transform: `translateX(-50%) scale(${k})` }}>
        <div tabIndex={0} role="region" aria-label="Mobile preview, scrolls" className="h-full overflow-y-auto overscroll-contain px-4 py-6 [scrollbar-width:none] focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#4D8EF7]">
          <div ref={form} className="pointer-events-none select-none" aria-hidden><LabLinkForm config={config} preview /></div>
        </div>
      </div>
    </div>
  );
}

function FormPreview({ config }: { config: LinkConfig }) {
  const [device, setDevice] = useState<'web' | 'mobile'>('web');
  return (
    <div className="flex flex-col gap-3 min-[1160px]:h-full">
      <div role="group" aria-label="Preview size" className="self-center flex gap-1 p-1 rounded-lg bg-[#E6E9F2] flex-shrink-0">
        {([['web', 'Web', <Monitor className="w-4 h-4" aria-hidden />], ['mobile', 'Mobile', <Smartphone className="w-4 h-4" aria-hidden />]] as const).map(([id, label, icon]) => (
          <button key={id} aria-pressed={device === id} onClick={() => setDevice(id)}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm transition-colors ${device === id ? 'bg-white text-[#030213] font-semibold shadow-sm' : 'text-[#5A5568] hover:text-[#030213]'} ${FOCUS}`}>{icon}{label}</button>
        ))}
      </div>
      <div className="flex-1 min-h-0">{device === 'web' ? <WebPreview config={config} /> : <MobilePreview config={config} />}</div>
    </div>
  );
}

const buttonCode = (c: LinkConfig) => {
  const a = accentOf(c);
  return `<a href="${linkUrl()}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 20px;border-radius:8px;background:${a.css};color:${a.text};font:600 15px system-ui,sans-serif;text-decoration:none">Send us files</a>`;
};

type Way = 'embed' | 'button' | 'link';
const WAYS: { id: Way; label: string; icon: ReactNode; help: string }[] = [
  { id: 'embed', label: 'Form', icon: <Code2 className="w-4 h-4" />, help: 'Paste this into an HTML or Embed block on your page.' },
  { id: 'button', label: 'Button', icon: <MousePointerClick className="w-4 h-4" />, help: 'Adds a “Send us files” button that opens the form.' },
  { id: 'link', label: 'Link', icon: <Link2 className="w-4 h-4" />, help: 'For emails and messages.' },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** A colour square that opens the picker, and its code for pasting a brand colour. */
function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const type = (raw: string) => {
    const t = raw.trim().replace(/^#?/, '#');
    setV(raw);
    if (HEX.test(t)) onChange(t.toUpperCase());
  };
  return (
    <div className="flex-1 min-w-0 max-w-[200px]">
      <span className="block text-sm font-medium text-[#030213] mb-1.5">{label}</span>
      <div className="flex items-center h-11 rounded-lg border border-[#E0E0E6] bg-white focus-within:ring-2 focus-within:ring-[#4D8EF7]/20 focus-within:border-[#4D8EF7]">
        <label className="relative w-7 h-7 ml-2 rounded-md border border-black/10 cursor-pointer flex-shrink-0" style={{ background: value }} title="Pick a colour">
          <input type="color" value={value.toLowerCase()} onChange={e => onChange(e.target.value.toUpperCase())} aria-label={`${label}: pick a colour`} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        </label>
        <input value={v} maxLength={7} spellCheck={false} aria-label={`${label}: colour code`} onChange={e => type(e.target.value)} onFocus={e => e.target.select()}
          onBlur={() => { const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v.trim()); if (short) onChange(`#${short.slice(1).map(x => x + x).join('')}`.toUpperCase()); else setV(value); }}
          className="min-w-0 flex-1 h-full pl-2 pr-1 bg-transparent text-[13px] uppercase tabular-nums text-[#030213] focus:outline-none" />
      </div>
    </div>
  );
}

const DIRECTIONS = [
  { angle: 90, label: 'Left to right', icon: <ArrowRight className="w-4 h-4" /> },
  { angle: 135, label: 'Diagonal down', icon: <ArrowDownRight className="w-4 h-4" /> },
  { angle: 180, label: 'Top to bottom', icon: <ArrowDown className="w-4 h-4" /> },
  { angle: 45, label: 'Diagonal up', icon: <ArrowUpRight className="w-4 h-4" /> },
];

/** The lab's own colour: one colour, or a gradient of two. Shows in the preview as it changes. */
function CustomColourPanel({ config }: { config: LinkConfig }) {
  const c = config.custom!;
  const set = (patch: Partial<CustomColour>) => updateConfig({ custom: { ...c, ...patch } });
  const a = accentOf(config);
  const kind = c.gradient ? c.kind ?? 'linear' : 'solid';
  return (
    <div className="rounded-xl bg-[#F8F9FC] border border-[#E0E0E6] p-3 space-y-3">
      <div role="group" aria-label="Colour style" className="flex gap-1 p-1 rounded-lg bg-[#ECECF1]">
        {([['solid', 'Solid'], ['linear', 'Linear'], ['radial', 'Radial'], ['conic', 'Conic']] as const).map(([k, label]) => (
          <button key={k} aria-pressed={kind === k} onClick={() => set(k === 'solid' ? { gradient: false } : { gradient: true, kind: k })}
            className={`flex-1 h-9 px-1 rounded-md text-sm transition-colors ${kind === k ? 'bg-white text-[#030213] font-semibold shadow-sm' : 'text-[#5A5568] hover:text-[#030213]'} ${FOCUS}`}>{label}</button>
        ))}
      </div>
      <div className="flex items-end gap-0.5">
        <ColourField label={kind === 'solid' ? 'Colour' : kind === 'radial' ? 'Centre' : 'From'} value={c.from} onChange={from => set({ from })} />
        {c.gradient && (
          <>
            <button onClick={() => set({ from: c.to, to: c.from })} aria-label="Swap the two colours" title="Swap" className={`w-7 h-11 flex-shrink-0 rounded-lg flex items-center justify-center text-[#5A5568] hover:bg-[#ECECF1] hover:text-[#030213] ${FOCUS}`}><ArrowLeftRight className="w-4 h-4" /></button>
            <ColourField label={kind === 'radial' ? 'Edge' : 'To'} value={c.to} onChange={to => set({ to })} />
          </>
        )}
      </div>
      {kind === 'linear' && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-[#030213]">Direction</span>
          <div role="group" aria-label="Gradient direction" className="flex gap-1">
            {DIRECTIONS.map(d => (
              <button key={d.angle} aria-label={d.label} title={d.label} aria-pressed={(c.angle ?? 90) === d.angle} onClick={() => set({ angle: d.angle })}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${(c.angle ?? 90) === d.angle ? 'border-[#4D8EF7] bg-[#EEF4FF] text-[#1565C0]' : 'border-[#E0E0E6] bg-white text-[#5A5568] hover:text-[#030213]'} ${FOCUS}`}>{d.icon}</button>
            ))}
          </div>
        </div>
      )}
      {a.hard && <p role="status" className="flex items-start gap-2 text-sm text-[#92400E]"><AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />The button text is hard to read on these colours. Try two that are closer in brightness.</p>}
    </div>
  );
}

export default function LabLinkSettings() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { config, requests } = useLabLink();
  const [tab, setTab] = useState<'share' | 'branding' | 'colour' | 'services'>('share');
  const [way, setWay] = useState<Way>('embed');
  const [copied, setCopied] = useState(false);
  const w = WAYS.find(x => x.id === way)!;
  const value = way === 'embed' ? embedCode() : way === 'button' ? buttonCode(config) : linkUrl();
  const waiting = reviewCount(requests);

  async function copy() {
    try { await navigator.clipboard.writeText(value); } catch { toast.error('Couldn’t copy. Select the text and copy it instead.'); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(way === 'link' ? 'Link copied' : 'Code copied');
  }
  const save = (patch: Partial<LinkConfig>) => { updateConfig(patch); toast.success('Form updated'); };

  const tabBtn = (id: typeof tab, label: string) => (
    <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}
      className={`h-12 px-1 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${tab === id ? 'border-[#4D8EF7] text-[#030213] font-semibold' : 'border-transparent text-[#5A5568] hover:text-[#030213]'} ${FOCUS}`}>{label}</button>
  );

  // On a wide screen the page is exactly as tall as the window: nothing sits below the fold.
  return (
    <div className="flex flex-col gap-4 min-[1160px]:h-[calc(100vh-212px)] min-[1160px]:min-h-[460px]">
      <section className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden flex-shrink-0">
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#EDEDF3]">
          <SwitchRow title="Lab Link" note={config.enabled ? 'Dentists can send files, no login needed.' : 'The form says it’s closed.'}>
            <Toggle on={config.enabled} title="Turn Lab Link on or off" onChange={() => { updateConfig({ enabled: !config.enabled }); toast.success(config.enabled ? 'Lab Link is off' : 'Lab Link is on'); }} />
          </SwitchRow>
          <SwitchRow title="Auto-match" off={!config.enabled} note={!config.enabled ? 'Turn on Lab Link to use this.' : config.autoMatch ? 'Files go to the case when number and patient match.' : 'You link every request yourself.'}>
            <Toggle on={config.autoMatch} disabled={!config.enabled} title={config.enabled ? 'Match files to cases automatically' : 'Auto-match: turn on Lab Link first'} onChange={() => { updateConfig({ autoMatch: !config.autoMatch }); toast.success(config.autoMatch ? 'Auto-match is off. New requests will wait for you.' : 'Auto-match is on for new requests'); }} />
          </SwitchRow>
        </div>
        <button onClick={() => navigate('/lab/requests')} className={`w-full flex items-center gap-2.5 px-5 py-2.5 bg-[#F4F8FF] text-left text-sm text-[#030213] hover:bg-[#EAF2FF] transition-colors ${FOCUS} focus-visible:ring-inset`}>
          <Inbox className="w-4 h-4 text-[#1565C0] flex-shrink-0" aria-hidden />
          <span><span className="font-semibold">{waiting ? `${plural(waiting, 'request')} to review` : 'Nothing to review'}</span></span>
          <ArrowRight className="w-4 h-4 text-[#1565C0] ml-auto flex-shrink-0" aria-hidden />
        </button>
      </section>

      <section className="bg-white border border-[#E0E0E6] rounded-xl overflow-hidden flex-1 min-h-0 flex flex-col">
        <div className="flex items-center gap-3 sm:gap-5 px-5 border-b border-[#E0E0E6] flex-shrink-0">
          {tabBtn('share', 'Website')}
          {tabBtn('branding', 'Branding')}
          {tabBtn('colour', 'Colour')}
          {tabBtn('services', 'Services')}
          <button onClick={() => window.open(linkUrl(), '_blank', 'noopener')} aria-label="Open form" className={`ml-auto inline-flex items-center gap-1.5 h-9 px-2 -mr-2 rounded-lg text-sm font-medium text-[#1565C0] hover:bg-[#F4F8FF] whitespace-nowrap ${FOCUS}`}><ExternalLink className="w-4 h-4" /><span className="hidden sm:inline">Open form</span></button>
        </div>
        <div className="flex-1 min-h-0 grid grid-cols-1 min-[1160px]:grid-cols-2 min-[1160px]:grid-rows-1">
          <div className="p-5 min-h-0 overflow-y-auto">
            {tab === 'share' ? (
              <div className="flex flex-col min-[1160px]:max-h-full">
                <div role="group" aria-label="How to share the form" className="flex gap-1 p-1 rounded-lg bg-[#F3F3F5]">
                  {WAYS.map(x => (
                    <button key={x.id} aria-pressed={way === x.id} onClick={() => { setWay(x.id); setCopied(false); }}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-md text-sm transition-colors ${way === x.id ? 'bg-white text-[#030213] font-semibold shadow-sm' : 'text-[#5A5568] hover:text-[#030213]'} ${FOCUS}`}>{x.icon}{x.label}</button>
                  ))}
                </div>
                <p className="mt-4 text-sm text-[#5A5568]">{w.help}</p>
                <textarea readOnly value={value} aria-label={w.label} rows={way === 'link' ? 2 : way === 'button' ? 9 : 5} onFocus={e => e.target.select()}
                  className="mt-2 block w-full min-h-[60px] px-3 py-2.5 rounded-lg border border-[#E0E0E6] bg-[#F8F9FC] font-mono text-xs leading-relaxed text-[#030213] resize-none focus:outline-none focus:border-[#4D8EF7] break-all" />
                <button onClick={copy} className={`mt-3 w-full flex-shrink-0 inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 ${FOCUS}`}>
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? 'Copied' : way === 'link' ? 'Copy link' : 'Copy code'}
                </button>
              </div>
            ) : tab === 'branding' ? <BrandingTab config={config} /> : tab === 'services' ? <ServicesTab config={config} /> : (
              <div className="space-y-4">
                <fieldset>
                  <legend className="sr-only">Colour</legend>
                  <div className="flex flex-wrap items-center gap-2 min-h-11">
                    {ACCENTS.map(a => (
                      <button key={a.id} aria-label={a.label} title={a.label} aria-pressed={config.accent === a.id} onClick={() => config.accent !== a.id && save({ accent: a.id })}
                        style={{ background: `linear-gradient(135deg, ${a.from}, ${a.to})` }}
                        className={`w-9 h-9 rounded-full flex items-center justify-center ${config.accent === a.id ? 'ring-2 ring-offset-2 ring-[#030213]' : ''} focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4D8EF7]`}>
                        {config.accent === a.id && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
                      </button>
                    ))}
                    <button aria-label="Custom colour" title="Custom colour" aria-pressed={config.accent === 'custom'}
                      onClick={() => {
                        if (config.accent === 'custom') return;
                        // First time, start from the colour in use now.
                        const now = accentOf(config);
                        save({ accent: 'custom', custom: config.custom ?? { gradient: true, from: now.from, to: now.to } });
                      }}
                      style={config.accent === 'custom' && config.custom ? { background: accentOf(config).css, color: accentOf(config).text } : undefined}
                      className={`h-9 rounded-full inline-flex items-center justify-center gap-1.5 ${config.accent === 'custom' ? 'w-9 ring-2 ring-offset-2 ring-[#030213]' : 'px-3 border border-[#D5D5DE] bg-white text-sm font-medium text-[#030213] hover:bg-[#F8F9FC]'} focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4D8EF7]`}>
                      {config.accent === 'custom' ? <Check className="w-4 h-4" strokeWidth={3} /> : <><Pipette className="w-4 h-4" aria-hidden />Custom</>}
                    </button>
                  </div>
                </fieldset>
                {config.accent === 'custom' && config.custom && <CustomColourPanel config={config} />}
              </div>
            )}
          </div>
          <div className="min-h-0 bg-[#F4F6FB] p-4 border-t min-[1160px]:border-t-0 min-[1160px]:border-l border-[#E0E0E6]"><FormPreview config={config} /></div>
        </div>
      </section>
    </div>
  );
}
