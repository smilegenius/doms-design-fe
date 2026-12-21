import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Code2, MessageSquareQuote, RotateCcw, Sparkles, Wand2, X } from 'lucide-react';
import { getLab, resetLab, setViewer, useLab } from './store';
import { SIMS, simByKey } from './scenarios';
import type { LabState } from './model';
import type { SimStep, Variant } from './simTypes';
import { setWalk, useWalk } from './walk';
import { getBillingVersion } from './version';

// ── V1 guided simulation ─────────────────────────────────────────────────────
// One highlighted area on the real screen, a caption, what to say, and "Do it
// for me" for anyone new to it. Variations sit at the top: pick one and the
// sandbox resets to it. A real click that completes a step moves it on.

const stepPath = (st: SimStep, s: LabState) => (typeof st.path === 'function' ? st.path(s) : st.path);
const DEFAULT_VIEWER = { role: 'admin' as const, seesPrices: false, deptOnly: false };

/** Reset the sandbox to a variation's starting point and open its first screen. */
export function startSim(simKey: string, variantKey: string, navigate: (to: string) => void) {
  const sim = simByKey(simKey); if (!sim) return;
  const v = sim.variants.find(x => x.key === variantKey) ?? sim.variants[0];
  resetLab(v.lab, v.preset);
  setViewer({ ...DEFAULT_VIEWER, ...(v.viewer ?? {}) });
  setWalk({ sim: sim.key, variant: v.key, step: 0 });
  navigate(stepPath(v.steps[0], getLab()));
}

export default function WalkthroughV1() {
  const s = useLab();
  const w = useWalk();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = pathname + search;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [showLogic, setShowLogic] = useState(true);
  const scrolled = useRef('');
  const card = useRef<HTMLDivElement>(null);
  const sim = w ? simByKey(w.sim) : undefined;
  const v: Variant | undefined = sim?.variants.find(x => x.key === w?.variant);
  const step = v && w && w.step < v.steps.length ? v.steps[w.step] : null;
  const active = !!(w && sim && v) && getBillingVersion() === 'v1';

  // A real click that completes this step (or one further on) moves the walkthrough past it.
  const baseVals = useRef<{ key: string; vals: boolean[] } | null>(null);
  useEffect(() => {
    if (!active || !v || !w) { baseVals.current = null; return; }
    const key = `${w.sim}-${w.variant}-${w.step}`;
    const vals = v.steps.map(st => { try { return !!st.done?.(s, here); } catch { return false; } });
    if (baseVals.current?.key !== key) { baseVals.current = { key, vals }; return; }
    let to = -1;
    for (let j = w.step; j < v.steps.length; j++) if (vals[j] && !baseVals.current.vals[j]) to = j;
    baseVals.current.vals = vals;
    if (to >= 0) {
      setWalk({ ...w, step: to + 1 });
      const nx = v.steps[to + 1];
      if (nx) window.setTimeout(() => { if (!document.querySelector(`[data-tour="${nx.target}"]`)) { const p = stepPath(nx, getLab()); if (p !== window.location.pathname + window.location.search) navigate(p); } }, 600);
    }
  }, [s, here]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!active || !step) { setRect(null); return; }
    const tick = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      const k = `${w?.sim}-${w?.variant}-${w?.step}`;
      if (el && scrolled.current !== k) { scrolled.current = k; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const r = el?.getBoundingClientRect() ?? null;
      setRect(prev => (prev && r && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height ? prev : r));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [active, step, w?.sim, w?.variant, w?.step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!active || !sim || !v || !w) return null;
  const go = (k: number) => {
    setWalk({ ...w, step: k });
    if (k < v.steps.length) { const p = stepPath(v.steps[k], getLab()); if (p !== here) navigate(p); }
  };
  const restart = (variant = v.key) => startSim(sim.key, variant, navigate);
  const group = SIMS.filter(x => x.audience === sim.audience);
  const next = group[group.indexOf(sim) + 1];
  const pos = group.indexOf(sim) + 1;
  const section = sim.audience === 'team' ? 'Team training' : 'Client demo';
  const pad = 6;
  const corner = (() => {
    if (!rect) return 'bottom-4 right-4';
    const cw = Math.min(420, window.innerWidth - 32) + 16, ch = (card.current?.offsetHeight ?? 300) + 16;
    const W = window.innerWidth, H = window.innerHeight;
    const hits = (x: number, y: number) => rect.left - pad < x + cw && rect.right + pad > x && rect.top - pad < y + ch && rect.bottom + pad > y;
    const opts: [string, number, number][] = [['bottom-4 right-4', W - cw, H - ch], ['bottom-4 left-4', 0, H - ch], ['top-20 right-4', W - cw, 64], ['top-20 left-4', 0, 64]];
    return (opts.find(([, x, y]) => !hits(x, y)) ?? opts[0])[0];
  })();

  return createPortal(
    <>
      {step && rect && <div className="fixed z-[95] pointer-events-none rounded-xl ring-2 ring-[#7C6BFF] transition-all duration-200" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: '0 0 0 9999px rgba(3,2,19,0.30)' }} />}
      <div ref={card} data-walk="v1" className={`fixed z-[96] ${corner} w-[min(420px,calc(100vw-2rem))] max-h-[calc(100vh-6rem)] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-[#D9D3FF]`}>
        <div className="px-4 py-2.5 bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF] text-white">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> V1 · {section} {pos} of {group.length} · {sim.title}</p>
            <button title="End the simulation" onClick={() => setWalk(null)} className="p-0.5 rounded hover:bg-white/20"><X className="w-4 h-4" /></button>
          </div>
          {sim.variants.length > 1 && (
            <div className="flex flex-wrap gap-1 mt-2 pb-0.5" data-tour="sim-variants">
              {sim.variants.map((x, k) => (
                <button key={x.key} onClick={() => restart(x.key)} title={x.differs}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap border ${x.key === v.key ? 'bg-white text-[#5B4FE0] border-white' : 'border-white/50 text-white/90 hover:bg-white/15'}`}>{String.fromCharCode(65 + k)}. {x.label}</button>
              ))}
            </div>
          )}
        </div>
        {step ? (
          <div className="px-4 py-3">
            <p className="text-[11px] text-[#7C6BFF] font-medium">{v.differs}</p>
            <div className="flex gap-1 my-2">{v.steps.map((_, k) => <span key={k} className={`h-1 flex-1 rounded-full ${k < w.step ? 'bg-[#4D8EF7]' : k === w.step ? 'bg-[#7C6BFF]' : 'bg-[#F0EFF6]'}`} />)}</div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0]">Step {w.step + 1} of {v.steps.length}</p>
            <h3 className="text-sm font-semibold text-[#030213] mt-0.5">{step.title}</h3>
            <p className="text-xs text-[#5A5568] mt-1 leading-relaxed">{step.body}</p>
            {step.say && <p className="mt-2 flex items-start gap-1.5 text-xs italic text-[#1565C0]"><MessageSquareQuote className="w-3.5 h-3.5 mt-px flex-shrink-0" /> "{step.say}"</p>}
            {step.logic && (
              <div data-walk-logic className="mt-2 rounded-lg border border-[#E3DEFF] bg-[#FAF9FF]">
                <button onClick={() => setShowLogic(o => !o)} className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-semibold text-[#5B4FE0]">
                  <span className="inline-flex items-center gap-1.5"><Code2 className="w-3.5 h-3.5" /> How it works</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showLogic ? 'rotate-180' : ''}`} />
                </button>
                {showLogic && (
                  <div className="px-2.5 pb-2 space-y-1 text-[11px] leading-relaxed text-[#3F3A55] max-h-48 overflow-y-auto">
                    <p>{step.logic.rule}</p>
                    {step.logic.inputs && <p><span className="font-semibold">Reads:</span> {step.logic.inputs}</p>}
                    {step.logic.output && <p><span className="font-semibold">Gives:</span> {step.logic.output}</p>}
                    {step.logic.code && <p className="font-mono text-[10px] text-[#7C6BFF] break-words">{step.logic.code}</p>}
                  </div>
                )}
              </div>
            )}
            {!rect && <button className="mt-2 text-[11px] font-medium text-[#4D8EF7] hover:underline" onClick={() => navigate(stepPath(step, getLab()))}>Take me to this screen</button>}
            {step.act && <button data-walk-act onClick={() => { step.act!.run(); }} className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D9D3FF] bg-[#F7F5FF] text-[11px] font-semibold text-[#5B4FE0] hover:bg-[#EFEBFF]"><Wand2 className="w-3.5 h-3.5" /> Do it for me: {step.act.label}</button>}
            <div className="flex items-center justify-between gap-2 mt-3">
              <button onClick={() => restart()} className="inline-flex items-center gap-1 text-[11px] text-[#717182] hover:text-[#030213]"><RotateCcw className="w-3 h-3" /> Start again</button>
              <div className="flex gap-1.5">
                <button disabled={w.step === 0} onClick={() => go(w.step - 1)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#030213] disabled:opacity-40"><ArrowLeft className="w-3 h-3" /> Back</button>
                <button data-walk-next onClick={() => go(w.step + 1)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-semibold">{w.step === v.steps.length - 1 ? 'Finish' : 'Next'} <ArrowRight className="w-3 h-3" /></button>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-4 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0]">Result</p>
            <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-[#030213]"><CheckCircle2 className="w-4 h-4 mt-0.5 text-[#047857] flex-shrink-0" /> {v.result}</p>
            <p className="text-xs italic text-[#1565C0] mt-2">"{sim.takeaway}"</p>
            {sim.variants.length > 1 && <>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0] mt-3">Try a variation</p>
              <div className="flex flex-wrap gap-1.5 mt-1">{sim.variants.filter(x => x.key !== v.key).map(x => <button key={x.key} onClick={() => restart(x.key)} title={x.differs} className="px-2 py-1 rounded-lg border border-[#E0E0E6] text-[11px] font-medium hover:border-[#C8D8FC]">{x.label}</button>)}</div>
            </>}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <button onClick={() => restart()} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium"><RotateCcw className="w-3 h-3" /> Run again</button>
              {next && <button onClick={() => startSim(next.key, next.variants[0].key, navigate)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-semibold">{section} {pos + 1}: {next.title} <ArrowRight className="w-3 h-3" /></button>}
              <button onClick={() => setWalk(null)} className="px-2.5 py-1.5 rounded-lg text-xs text-[#717182] hover:text-[#030213]">Done</button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
