// ─── Case label · 12-Nov-2026 ────────────────────────────────────────────────
// An optional label for the outgoing box (Settings › Order Form › Case label),
// printed from beside the order form's Print. Laid out like a delivery label:
// who it goes to (dentist, practice, full address, postcode in bold) is the
// biggest thing on it, then patient and product, the lab as sender (with its
// logo), the case ID as a small reference, "Custom-made device" (UK packaging)
// and "Powered by Smile Genius". Black on white, for thermal label printers.
// The idea came from the Growth team's samples; it is drawn here with the order
// form's own type and pieces.
//
// 30-Nov (review: "make this configurable… my sticker size needs to be really
// small… everything just gets shrunk into that size"): any listed stock or the
// lab's own size. The label takes one of three layouts from its shape and
// scales its type to the size: tall (the full label), wide (address and case on
// one band) and small (case ID, dentist, practice, patient and due date).

import { useEffect, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import ModalPortal from '../components/ModalPortal';
import SmileGeniusWordmark from '../components/SmileGeniusWordmark';
import { FakeQr } from '../components/DispatchLabel';
import type { OrderFormModel } from './OrderForm';
import { labelDims, useOrderFormSettings, type OrderFormSettings } from './orderFormSettings';

const LABEL_FONT = '"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif';
const UK_POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})$/i;
/** CSS px in a mm. */
const MMPX = 96 / 25.4;
/** Nothing prints under ~6.5 px (about 5 pt). */
const MIN_TYPE = 6.5;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const oneLine: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

/** "22 Elmfield Road, Headingley, Leeds LS6 2AB" → its lines, the postcode on its own last line. */
function addressLines(address: string): { lines: string[]; postcode: string | null } {
  const parts = address.split(',').map(p => p.trim()).filter(Boolean);
  const last = parts[parts.length - 1] ?? '';
  const m = last.match(UK_POSTCODE);
  if (!m) return { lines: parts, postcode: null };
  const town = last.slice(0, m.index).trim();
  return { lines: [...parts.slice(0, -1), ...(town ? [town] : [])], postcode: m[1].toUpperCase() };
}

/** What every layout prints, from the case. */
function labelData(model: OrderFormModel) {
  const { lines, postcode } = addressLines(model.practice.address);
  const due = [...model.services.map(x => x.delivery), ...(model.cases ?? []).map(c => c.service.delivery)].find(d => d && d !== '—')
    ?? (model.stages ?? []).find(s => s.due && s.status !== 'Done')?.due;
  return { lines, postcode, due, product: model.caseType.join(', ') || '—' };
}

export function CaseLabel({ model, s }: { model: OrderFormModel; s: OrderFormSettings }) {
  const d = labelDims(s);
  const frame: CSSProperties = {
    width: `${d.w}mm`, height: `${d.h}mm`, boxSizing: 'border-box', border: '1px solid #000', background: '#fff', color: '#000',
    fontFamily: LABEL_FONT, display: 'flex', flexDirection: 'column', textAlign: 'left', overflow: 'hidden',
    WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact',
  };
  if (d.shape === 'wide') return <WideLabel model={model} d={d} frame={frame} />;
  if (d.shape === 'small') return <SmallLabel model={model} d={d} frame={frame} />;
  return <TallLabel model={model} s={s} d={d} frame={frame} />;
}

type Dims = ReturnType<typeof labelDims>;

/**
 * Tall (12-Nov, round 2: no dead space and nothing too small to read off a box). Top to bottom: a header strip
 * (custom-made device · the case ID), Deliver to (the address block, postcode boxed), then a band with the case's QR
 * code beside Patient / Product / Due, and the sender at the foot. Type is set for the 4 × 6 label and scaled down.
 */
function TallLabel({ model, s, d, frame }: { model: OrderFormModel; s: OrderFormSettings; d: Dims; frame: CSSProperties }) {
  const k = clamp(d.w / 96, 0.5, 1);
  const px = (n: number) => Math.round(n * k * 10) / 10;
  const t = (n: number) => Math.max(MIN_TYPE, px(n));
  const logo = s.showLogo && s.logo ? s.logo : null;
  const { lines, postcode, due, product } = labelData(model);
  const cap = (text: string) => (
    <p style={{ fontSize: t(9), letterSpacing: '0.08em', textTransform: 'uppercase', color: '#555', margin: 0, fontWeight: 700, lineHeight: 1.2 }}>{text}</p>
  );
  return (
    <div style={{ ...frame, padding: d.w >= 80 ? '5mm' : '3mm', borderRadius: d.w >= 80 ? '3mm' : '2mm' }}>
      <HeaderStrip model={model} size={t(10)} pad={px(5)} padX={px(8)} radius={px(4)} />

      <div style={{ marginTop: px(10) }}>
        {cap('Deliver to')}
        <p style={{ fontSize: px(22), fontWeight: 800, margin: `${px(2)}px 0 0`, lineHeight: 1.12 }}>{model.dentist.name}</p>
        <p style={{ fontSize: px(16), fontWeight: 700, margin: `${px(2)}px 0 0`, lineHeight: 1.2 }}>{model.practice.name}</p>
        <div style={{ fontSize: px(16), lineHeight: 1.3, marginTop: px(2) }}>
          {lines.map((l, i) => <p key={i} style={{ margin: 0 }}>{l}</p>)}
        </div>
        {postcode && <Postcode code={postcode} size={px(20)} pad={px(6)} />}
      </div>

      <div style={{ borderTop: '1.5px solid #000', margin: `${px(9)}px 0` }} />

      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: px(10), alignItems: 'center' }}>
        <div style={{ flexShrink: 0, textAlign: 'center' }}>
          <FakeQr seed={model.url} size={px(100)} />
          <p style={{ fontSize: t(8), margin: `${px(2)}px 0 0`, color: '#333' }}>Scan to open</p>
        </div>
        <div style={{ minWidth: 0, display: 'grid', rowGap: px(6) }}>
          <div>{cap('Patient')}<p style={{ fontSize: px(14), fontWeight: 700, margin: 0, lineHeight: 1.2 }}>{model.patient.name}</p></div>
          <div>{cap('Product')}<p style={{ fontSize: px(13), fontWeight: 600, margin: 0, lineHeight: 1.25 }}>{product}</p></div>
          {due && <div>{cap('Due')}<p style={{ fontSize: px(13), fontWeight: 700, margin: 0, lineHeight: 1.2 }}>{due}</p></div>}
        </div>
      </div>

      <div style={{ marginTop: px(9), borderTop: '1px solid #000', paddingTop: px(7) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: px(8) }}>
          {logo && <img src={logo} alt="" style={{ height: px(28), width: 'auto', maxWidth: '35%', objectFit: 'contain', objectPosition: 'left', filter: 'grayscale(1)' }} />}
          <div style={{ minWidth: 0 }}>
            {cap('From')}
            <p style={{ fontSize: Math.max(7.5, px(12)), fontWeight: 700, margin: 0, lineHeight: 1.2 }}>{model.lab.name}</p>
            <p style={{ fontSize: t(10), margin: 0, lineHeight: 1.25, color: '#222' }}>{model.lab.address}</p>
          </div>
        </div>
        <PoweredBy id={model.id} size={t(9)} width={Math.max(44, px(72))} gap={px(4)} />
      </div>
    </div>
  );
}

/** Wide (e.g. 100 × 50 mm): the header strip, then the code, Deliver to and the case side by side, the sender on one line. */
function WideLabel({ model, d, frame }: { model: OrderFormModel; d: Dims; frame: CSSProperties }) {
  const k = clamp(Math.min(d.h / 44, d.w / 94), 0.6, 1.5);
  const px = (n: number) => Math.round(n * k * 10) / 10;
  const t = (n: number) => Math.max(MIN_TYPE, px(n));
  const { lines, postcode, due, product } = labelData(model);
  const cap = (text: string) => <p style={{ fontSize: t(7.5), letterSpacing: '0.08em', textTransform: 'uppercase', color: '#555', margin: 0, fontWeight: 700, lineHeight: 1.2 }}>{text}</p>;
  const qr = Math.min(px(78), d.h * MMPX * 0.55);
  return (
    <div style={{ ...frame, padding: '2.5mm', borderRadius: '2mm' }}>
      <HeaderStrip model={model} size={t(8.5)} pad={px(3)} padX={px(6)} radius={px(3)} />
      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: px(8), alignItems: 'center', marginTop: px(5) }}>
        <div style={{ flexShrink: 0, textAlign: 'center' }}>
          <FakeQr seed={model.url} size={qr} />
          <p style={{ fontSize: t(6.5), margin: `${px(1)}px 0 0`, color: '#333' }}>Scan to open</p>
        </div>
        <div style={{ flex: 1.3, minWidth: 0 }}>
          {cap('Deliver to')}
          <p style={{ ...oneLine, fontSize: px(15), fontWeight: 800, margin: 0, lineHeight: 1.15 }}>{model.dentist.name}</p>
          <p style={{ ...oneLine, fontSize: t(11), fontWeight: 700, margin: 0, lineHeight: 1.2 }}>{model.practice.name}</p>
          <p style={{ ...oneLine, fontSize: t(9.5), margin: 0, lineHeight: 1.25 }}>{lines.join(', ')}</p>
          {postcode && <Postcode code={postcode} size={px(13)} pad={px(4)} />}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'grid', rowGap: px(3), borderLeft: '1px solid #000', paddingLeft: px(7) }}>
          <div>{cap('Patient')}<p style={{ ...oneLine, fontSize: t(10.5), fontWeight: 700, margin: 0 }}>{model.patient.name}</p></div>
          <div>{cap('Product')}<p style={{ ...oneLine, fontSize: t(9.5), fontWeight: 600, margin: 0 }}>{product}</p></div>
          {due && <div>{cap('Due')}<p style={{ ...oneLine, fontSize: t(10.5), fontWeight: 700, margin: 0 }}>{due}</p></div>}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: px(6), borderTop: '1px solid #000', marginTop: px(4), paddingTop: px(3) }}>
        <p style={{ ...oneLine, fontSize: t(7.5), margin: 0, minWidth: 0 }}><b>From</b> {model.lab.name}</p>
        <PoweredBy id={model.id} size={t(6.5)} width={Math.max(36, px(52))} gap={px(3)} inline />
      </div>
    </div>
  );
}

/**
 * Small (address labels and short roll stock, down to 50 × 25 mm): the case ID, the dentist, the practice and its
 * postcode, then the patient and due date; the code to open the case at the right when there's room for it.
 */
function SmallLabel({ model, d, frame }: { model: OrderFormModel; d: Dims; frame: CSSProperties }) {
  const { postcode, due } = labelData(model);
  const withQr = d.w >= 52 && d.h >= 22;
  // The code is about three quarters of the height, but never more than 40% of the width.
  const qrMm = withQr ? Math.min(d.h * 0.72, d.w * 0.4) : 0;
  const qr = qrMm * MMPX;
  // Type scales to the room beside the code (about 45 mm wide and 33 mm tall at full size).
  const textW = d.w - (withQr ? qrMm + 1.5 : 0);
  const k = clamp(Math.min(d.h / 33, textW / 45), 0.6, 1.3);
  const t = (n: number) => Math.max(MIN_TYPE, Math.round(n * k * 10) / 10);
  return (
    <div style={{ ...frame, padding: '1.5mm', borderRadius: '1.5mm', flexDirection: 'row', gap: '1.5mm', alignItems: 'stretch' }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, borderBottom: '1px solid #000', paddingBottom: 1 }}>
          <span style={{ fontSize: t(10.5), fontWeight: 800, fontVariantNumeric: 'tabular-nums', ...oneLine }}>{model.id}</span>
          <span style={{ fontSize: t(6.5), fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Custom-made</span>
        </div>
        <p style={{ ...oneLine, fontSize: t(12), fontWeight: 800, margin: 0, lineHeight: 1.15 }}>{model.dentist.name}</p>
        <p style={{ ...oneLine, fontSize: t(9), fontWeight: 600, margin: 0, lineHeight: 1.2 }}>{model.practice.name}{postcode ? ` · ${postcode}` : ''}</p>
        <p style={{ ...oneLine, fontSize: t(9), margin: 0, lineHeight: 1.2 }}>
          {model.patient.name}{due && <> · <b>Due {due}</b></>}
        </p>
      </div>
      {withQr && (
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
          <FakeQr seed={model.url} size={qr} />
        </div>
      )}
    </div>
  );
}

function HeaderStrip({ model, size, pad, padX, radius }: { model: OrderFormModel; size: number; pad: number; padX: number; radius: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: padX, background: '#000', color: '#fff', borderRadius: radius, padding: `${pad}px ${padX}px` }}>
      <span style={{ fontSize: size, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Custom-made device</span>
      <span style={{ fontSize: size, fontWeight: 700, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{model.id}</span>
    </div>
  );
}

function Postcode({ code, size, pad }: { code: string; size: number; pad: number }) {
  return (
    <p style={{ display: 'inline-block', margin: `${Math.round(pad * 0.8)}px 0 0`, padding: `1px ${pad}px`, border: '1.5px solid #000', borderRadius: 3, fontSize: size, fontWeight: 800, letterSpacing: '0.04em', lineHeight: 1.2 }}>
      {code}
    </p>
  );
}

function PoweredBy({ id, size, width, gap, inline }: { id: string; size: number; width: number; gap: number; inline?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap, marginTop: inline ? 0 : gap, fontSize: size, color: '#333', flexShrink: 0, whiteSpace: 'nowrap' }}>
      Powered by
      <span style={{ width, display: 'inline-flex' }}><SmileGeniusWordmark gradientId={`label_${id}`} smileFill="#000" className="w-full h-auto" /></span>
    </div>
  );
}

/**
 * Print the label on its own stock. The page is set at print time (a style added last, so its @page wins over
 * an open Full View's A4 one) and only the label's body-level copy is shown; both are removed afterwards.
 */
function printLabel(s: OrderFormSettings) {
  const { page } = labelDims(s);
  const style = document.createElement('style');
  const margin = Math.min(page.w, page.h) >= 60 ? 3 : 1.5;
  style.textContent = `
    @media print {
      @page { size: ${page.w}mm ${page.h}mm; margin: ${margin}mm; }
      body.of-label-printing > *:not(.of-label-root) { display: none !important; }
      body.of-label-printing > .of-label-root { display: block !important; position: static !important; visibility: visible !important; }
    }`;
  document.head.appendChild(style);
  document.body.classList.add('of-label-printing');
  const done = () => { style.remove(); document.body.classList.remove('of-label-printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1000);
}

/** The label at its real size with Print: opened from Print label beside the order form's Print. */
export function CaseLabelView({ model, settings, onClose, autoPrint }: { model: OrderFormModel; settings?: OrderFormSettings; onClose: () => void; autoPrint?: boolean }) {
  const saved = useOrderFormSettings();
  const s = settings ?? saved;
  const stock = labelDims(s);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  useEffect(() => {
    if (!autoPrint) return;
    const t = setTimeout(() => printLabel(s), 150);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Case label ${model.id}`}>
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-[560px] max-h-[94vh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#F0EFF6]">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#030213]">Case label · {model.id}</p>
              <p className="text-[11px] text-[#717182] mt-0.5 truncate">For the outgoing box · {stock.label}</p>
            </div>
            <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-lg hover:bg-[#F8F9FC] flex items-center justify-center text-[#717182] transition-colors flex-shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto bg-[#E9E9EE] p-6 flex justify-center">
            <div className="shadow-[0_2px_12px_rgba(0,0,0,0.15)] h-fit">
              <CaseLabel model={model} s={s} />
            </div>
          </div>
          {/* The header's × closes it, so the footer holds only the real action. */}
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#F0EFF6]">
            <p className="text-[11px] text-[#717182]">Actual size. Set your label printer to {stock.page.w} × {stock.page.h} mm.</p>
            <button
              onClick={() => printLabel(s)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#4D8EF7] to-[#A59DFF] hover:opacity-90 transition-opacity flex-shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print label
            </button>
          </div>
        </div>
      </div>
      {/* What the printer gets: hidden until printing, then the only thing on the page. */}
      {createPortal(
        <div className="of-label-root" aria-hidden style={{ display: 'none' }}>
          <CaseLabel model={model} s={s} />
        </div>,
        document.body,
      )}
    </ModalPortal>
  );
}
