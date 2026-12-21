import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MessageSquareQuote, RotateCcw, Sparkles, X } from 'lucide-react';
import { getV3, resetSandbox, setTour, useV3, type ScenarioN } from './store';
import { SCENARIOS, stepPath } from './scenarios';

// ── The guided walkthrough ───────────────────────────────────────────────────
// One highlighted area on the real screen, a caption and what to say, with
// Next and Back. Clicking the real button moves it on too. Reset puts the
// sandbox back, so a scenario can run twice on the same call.

export default function Walkthrough() {
  const s = useV3();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = pathname + search;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const scrolled = useRef('');
  const card = useRef<HTMLDivElement>(null);
  const t = s.tour;
  const sc = t ? SCENARIOS[t.scenario] : null;
  const step = sc && t && t.step < sc.steps.length ? sc.steps[t.step] : null;

  // Follow the user: a real click that completes this step, or one further on,
  // moves the walkthrough past it. Only changes since the step began count, so
  // Back still works after the state already says "done".
  const base = useRef<{ key: string; vals: boolean[] } | null>(null);
  useEffect(() => {
    if (!t || !sc) { base.current = null; return; }
    const key = `${sc.n}-${t.step}`;
    const vals = sc.steps.map(st => !!st.done?.(s, here));
    if (base.current?.key !== key) { base.current = { key, vals }; return; }
    let to = -1;
    for (let j = t.step; j < sc.steps.length; j++) if (vals[j] && !base.current.vals[j]) to = j;
    base.current.vals = vals;
    if (to >= 0) {
      setTour({ ...t, step: to + 1 });
      // If the next step's screen is elsewhere (e.g. the sent invoice after Send now on a case), go there.
      const nx = sc.steps[to + 1];
      if (nx) window.setTimeout(() => { if (!document.querySelector(`[data-tour="${nx.target}"]`)) { const p = stepPath(nx, getV3()); if (p !== window.location.pathname + window.location.search) navigate(p); } }, 700);
    }
  }, [s, here]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track the highlighted area.
  useEffect(() => {
    if (!step) { setRect(null); return; }
    const find = () => document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    const tick = () => {
      const el = find();
      if (el && scrolled.current !== `${t?.scenario}-${t?.step}`) { scrolled.current = `${t?.scenario}-${t?.step}`; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const r = el?.getBoundingClientRect() ?? null;
      setRect(prev => (prev && r && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height ? prev : r));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [step, t?.scenario, t?.step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!t || !sc) return null;
  const go = (k: number) => {
    const nx = sc.steps[Math.min(k, sc.steps.length - 1)];
    setTour({ ...t, step: k });
    if (k < sc.steps.length) { const p = stepPath(nx, s); if (p !== here) navigate(p); }
  };
  // Every scenario's first step is on a fixed screen.
  const restart = () => { resetSandbox(sc.n); navigate(stepPath(sc.steps[0], s)); };
  const pad = 6;
  // Keep the caption off the highlighted area: try each corner, bottom-left first.
  const corner = (() => {
    if (!rect) return 'bottom-4 left-4';
    const w = Math.min(400, window.innerWidth - 32) + 16, h = (card.current?.offsetHeight ?? 260) + 16;
    const W = window.innerWidth, H = window.innerHeight;
    const hits = (x: number, y: number) => rect.left - pad < x + w && rect.right + pad > x && rect.top - pad < y + h && rect.bottom + pad > y;
    const opts: [string, number, number][] = [['bottom-4 left-4', 0, H - h], ['bottom-4 right-4', W - w, H - h], ['top-20 right-4', W - w, 64], ['top-20 left-4', 0, 64]];
    return (opts.find(([, x, y]) => !hits(x, y)) ?? opts[1])[0];
  })();

  return createPortal(
    <>
      {step && rect && (
        <div className="fixed z-[95] pointer-events-none rounded-xl ring-2 ring-[#4D8EF7] transition-all duration-200" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: '0 0 0 9999px rgba(3,2,19,0.32)' }} />
      )}
      <div ref={card} className={`fixed z-[96] ${corner} w-[min(400px,calc(100vw-2rem))] bg-white rounded-2xl shadow-2xl border border-[#C8D8FC] overflow-hidden`}>
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-gradient-to-r from-[#4D8EF7] to-[#7C6BFF] text-white">
          <p className="text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Scenario {sc.n} of 6 · {sc.title}</p>
          <button title="End the walkthrough" onClick={() => setTour(null)} className="p-0.5 rounded hover:bg-white/20"><X className="w-4 h-4" /></button>
        </div>
        {step ? (
          <div className="px-4 py-3">
            <div className="flex gap-1 mb-2">{sc.steps.map((_, k) => <span key={k} className={`h-1 flex-1 rounded-full ${k < t.step ? 'bg-[#4D8EF7]' : k === t.step ? 'bg-[#7C6BFF]' : 'bg-[#F0EFF6]'}`} />)}</div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0]">Step {t.step + 1} of {sc.steps.length}</p>
            <h3 className="text-sm font-semibold text-[#030213] mt-0.5">{step.title}</h3>
            <p className="text-xs text-[#5A5568] mt-1 leading-relaxed">{step.body}</p>
            {step.say && <p className="mt-2 flex items-start gap-1.5 text-xs italic text-[#1565C0]"><MessageSquareQuote className="w-3.5 h-3.5 mt-px flex-shrink-0" /> "{step.say}"</p>}
            {!rect && <button className="mt-2 text-[11px] font-medium text-[#4D8EF7] hover:underline" onClick={() => navigate(stepPath(step, s))}>Take me to this screen</button>}
            <div className="flex items-center justify-between gap-2 mt-3">
              <button onClick={restart} className="inline-flex items-center gap-1 text-[11px] text-[#717182] hover:text-[#030213]"><RotateCcw className="w-3 h-3" /> Reset</button>
              <div className="flex gap-1.5">
                <button disabled={t.step === 0} onClick={() => go(t.step - 1)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium text-[#030213] disabled:opacity-40"><ArrowLeft className="w-3 h-3" /> Back</button>
                <button onClick={() => go(t.step + 1)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-semibold">{t.step === sc.steps.length - 1 ? 'Finish' : 'Next'} <ArrowRight className="w-3 h-3" /></button>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-4 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0B0]">Takeaway</p>
            <p className="text-base font-semibold text-[#030213] mt-1">"{sc.takeaway}"</p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              <button onClick={restart} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E0E0E6] text-xs font-medium"><RotateCcw className="w-3 h-3" /> Run again</button>
              {sc.n < 6 && <button onClick={() => { const n = (sc.n + 1) as ScenarioN; resetSandbox(n); navigate(stepPath(SCENARIOS[n].steps[0], s)); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#030213] text-white text-xs font-semibold">Scenario {sc.n + 1}: {SCENARIOS[(sc.n + 1) as ScenarioN].title} <ArrowRight className="w-3 h-3" /></button>}
              <button onClick={() => setTour(null)} className="px-2.5 py-1.5 rounded-lg text-xs text-[#717182] hover:text-[#030213]">Done</button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
