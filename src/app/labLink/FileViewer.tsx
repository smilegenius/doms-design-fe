import { ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileArchive, Minus, Plus, RotateCw, X } from 'lucide-react';
import ModalPortal from '../components/ModalPortal';
import { useToast } from '../context/ToastContext';
import FileChip from './FileChip';
import { fileSize, type LinkFile, type LinkRequest } from './store';

// ─── Received files: the tiles, and the viewer they open ─────────────────────
// Used in File Requests and on Case Details. 3D scans, photos and PDFs open here; a ZIP can
// only be downloaded. Files aren't stored in the prototype, so anything without a photo
// preview shows a sample, and says so.

export default function ReceivedFiles({ r, className = 'sm:grid-cols-2' }: { r: LinkRequest; className?: string }) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      <div className={`grid grid-cols-1 gap-2 ${className}`}>{r.files.map((f, i) => <FileChip key={f.name} file={f} onOpen={() => setAt(i)} />)}</div>
      {at !== null && <FileViewer r={r} at={at} onGo={setAt} onClose={() => setAt(null)} />}
    </>
  );
}

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]';

function FileViewer({ r, at, onGo, onClose }: { r: LinkRequest; at: number; onGo: (i: number) => void; onClose: () => void }) {
  const { toast } = useToast();
  const box = useRef<HTMLDivElement>(null);
  const file = r.files[at];
  const many = r.files.length > 1;

  // Focus moves in, and back to the tile on close.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'ArrowRight' && at < r.files.length - 1) onGo(at + 1);
      if (e.key === 'ArrowLeft' && at > 0) onGo(at - 1);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [at, r.files.length, onGo, onClose]);

  const step = (dir: -1 | 1, label: string, icon: ReactNode) => (
    <button onClick={() => onGo(at + dir)} disabled={!r.files[at + dir]} aria-label={label}
      className={`absolute top-1/2 -translate-y-1/2 ${dir < 0 ? 'left-3' : 'right-3'} w-10 h-10 rounded-full bg-white border border-[#E0E0E6] shadow-sm flex items-center justify-center text-[#030213] hover:bg-[#F8F9FC] disabled:opacity-40 disabled:pointer-events-none ${FOCUS}`}>{icon}</button>
  );

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6">
        <div className="absolute inset-0 bg-black/50" onClick={onClose} />
        <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={file.name}
          className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden focus:outline-none">
          <div className="flex items-center gap-3 px-4 sm:px-6 py-3.5 border-b border-[#F0EFF6]">
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-[#030213] truncate">{file.name}</h2>
              <p className="text-xs text-[#717182] truncate">{fileSize(file.size)} · {r.patient} · from {r.dentist}{many && ` · ${at + 1} of ${r.files.length}`}</p>
            </div>
            <button onClick={() => toast.success(`Downloading ${file.name}`)} aria-label={`Download ${file.name}`}
              className={`inline-flex items-center gap-1.5 h-10 px-3 sm:px-3.5 rounded-lg border border-[#E0E0E6] text-sm font-medium text-[#030213] hover:bg-[#F8F9FC] flex-shrink-0 ${FOCUS}`}>
              <Download className="w-4 h-4" /><span className="hidden sm:inline">Download</span>
            </button>
            <button onClick={onClose} aria-label="Close" className={`w-10 h-10 rounded-lg flex items-center justify-center text-[#717182] hover:bg-[#F8F9FC] flex-shrink-0 ${FOCUS}`}><X className="w-5 h-5" /></button>
          </div>

          <div className="relative flex-1 min-h-0 bg-[#F0F2F7]">
            <Stage key={file.name} file={file} r={r} />
            {many && <>{step(-1, 'Previous file', <ChevronLeft className="w-5 h-5" />)}{step(1, 'Next file', <ChevronRight className="w-5 h-5" />)}</>}
          </div>

          {many && (
            <div className="flex gap-2 overflow-x-auto px-4 sm:px-6 py-3 border-t border-[#F0EFF6]">
              {r.files.map((f, i) => <FileChip key={f.name} file={f} current={i === at} onOpen={() => onGo(i)} className="w-[220px] flex-shrink-0" />)}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}

const clamp = (z: number) => Math.min(4, Math.max(0.5, Math.round(z * 10) / 10));

/** The file itself. Scans, photos and pages zoom with the buttons or the wheel, and drag to move. */
function Stage({ file, r }: { file: LinkFile; r: LinkRequest }) {
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); setZoom(z => clamp(z + (e.deltaY < 0 ? 0.2 : -0.2))); };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  if (file.kind === 'file') return (
    <div className="h-full flex flex-col items-center justify-center text-center px-6">
      <FileArchive className="w-12 h-12 text-[#A0A0B0] mb-3" aria-hidden />
      <p className="text-sm font-medium text-[#030213]">This type of file can’t be viewed here</p>
      <p className="text-sm text-[#5A5568] mt-1">Download it to open it on your computer.</p>
    </div>
  );

  const sample = !file.thumb;
  const tool = (label: string, icon: ReactNode, onClick: () => void) => (
    <button onClick={onClick} aria-label={label} title={label} className={`w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/15 ${FOCUS}`}>{icon}</button>
  );
  return (
    <>
      <div ref={area} className={`absolute inset-0 overflow-hidden touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); }}
        onPointerMove={e => { if (dragging) setPos(p => ({ x: p.x + e.movementX, y: p.y + e.movementY })); }}
        onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)}>
        <div className={`w-full h-full flex items-center justify-center p-6 pb-20 ${dragging ? '' : 'transition-transform duration-150'}`} style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom})` }}>
          {file.kind === 'pdf'
            ? <SamplePage r={r} />
            : <img src={file.thumb ?? '/teeth-3d.png'} alt={file.kind === 'scan' ? `3D scan, ${file.name}` : file.name} draggable={false} className={`object-contain pointer-events-none ${file.thumb ? 'w-full h-full' : 'max-w-[85%] max-h-full'}`} />}
        </div>
      </div>
      {sample && <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white border border-[#E0E0E6] text-xs text-[#5A5568]">Sample preview</span>}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 p-1 rounded-full bg-[#1B1B2D]">
        {tool('Zoom out', <Minus className="w-4 h-4" />, () => setZoom(z => clamp(z - 0.2)))}
        <span className="w-12 text-center text-xs font-semibold text-white tabular-nums">{Math.round(zoom * 100)}%</span>
        {tool('Zoom in', <Plus className="w-4 h-4" />, () => setZoom(z => clamp(z + 0.2)))}
        {tool('Reset view', <RotateCw className="w-4 h-4" />, () => { setZoom(1); setPos({ x: 0, y: 0 }); })}
      </div>
    </>
  );
}

/** Stand-in for a PDF: one page with the sender's details on it. */
function SamplePage({ r }: { r: LinkRequest }) {
  return (
    <div className="h-full max-w-full aspect-[1/1.414] bg-white shadow-md border border-[#E0E0E6] p-[6%] flex flex-col text-[#030213] pointer-events-none">
      <p className="text-sm sm:text-base font-semibold pb-2 border-b border-[#030213]">{r.practice}</p>
      <dl className="mt-4 grid grid-cols-[80px_1fr] gap-y-1.5 text-xs">
        {[['Patient', r.patient], ['Dentist', r.dentist], ['Case', r.caseNumber || 'Not given']].map(([k, v]) => <div key={k} className="contents"><dt className="text-[#717182]">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <div className="mt-5 space-y-2.5" aria-hidden>{[100, 92, 96, 70, 0, 98, 88, 45].map((w, i) => <div key={i} className="h-1.5 rounded-full bg-[#E8E8EE]" style={{ width: `${w}%` }} />)}</div>
      <p className="mt-auto pt-2 w-1/2 border-t border-[#A0A0B0] text-xs text-[#717182]">Signed</p>
    </div>
  );
}
