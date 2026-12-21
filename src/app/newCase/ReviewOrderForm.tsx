// ─── New Case Flow · the order form at Review and Send ───────────────────────
// 7-Dec (the user): the live product lets a clinic open the order form while it
// creates a case or opens a draft. Which one depends on where the case came from:
//   • a scanner case (its scan is the case's records) → the scanner's own order
//     form only ("Medit Order Form"), as the scanner sent it;
//   • a case made by hand → the Smile Genius order form only ("View Order Form"),
//     the new Dental Order Form built from the draft as it stands.
// Shown in Review's Case details, on the wide and the compact Review alike.

import { useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { useCase } from './CaseContext';
import { recordsState, itemTitle } from './rules';
import { demoNow } from './dates';
import type { CaseRow } from './store';
import { OrderFormFullView, type OrderFormModel } from './OrderForm';
import { orderFormModel, toCaseForDetail } from './FlowCaseDetail';
import { itemDetails } from './ServiceSteps';
import { CLINIC, practiceById } from './data';
import ModalPortal from '../components/ModalPortal';
import { useToast } from '../context/ToastContext';
import { FOCUS, PrimaryButton } from './ui';

type Api = ReturnType<typeof useCase>;

/** The scanner whose order form this case carries, or null for a case made by hand. */
export function scannerFormOf(api: Api): string | null {
  const { draft, ctx } = api;
  return draft.scan && recordsState(draft, ctx) === 'scan' ? draft.scan.scanner : null;
}

/** "Medit Order Form" or "Smile Genius order form": what Review's row reads. */
export function orderFormLabel(api: Api): { title: string; button: string } {
  const scanner = scannerFormOf(api);
  return scanner
    ? { title: `${scanner} order form`, button: `${scanner} Order Form` }
    : { title: 'Smile Genius order form', button: 'View Order Form' };
}

/** The one order form button for this case. */
export function OrderFormButton({ compact }: { compact?: boolean }) {
  const api = useCase();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState<OrderFormModel | null>(null);
  const scanner = scannerFormOf(api);
  const label = orderFormLabel(api);

  // The Smile Genius form, from the draft as it is now (a stand-in row; nothing is saved).
  const sgModel = () => {
    const { draft, user } = api;
    const row: CaseRow = {
      id: draft.id ?? 'New case',
      patientId: draft.patientId,
      status: 'Submitted',
      source: draft.side === 'lab' ? 'lab' : 'clinic',
      draft,
      createdBy: user.id,
      service: '',
      labId: draft.lab,
      updatedAt: Date.now(),
      sentDemoAt: demoNow().toISOString(),
    };
    return orderFormModel(row, user, toCaseForDetail(row, user));
  };

  const openForm = () => {
    if (scanner) { setOpen(true); return; }
    try { setModel(sgModel()); } catch { toast.info('Add a service first to see the order form.'); }
  };

  return (
    <>
      <button
        type="button"
        onClick={openForm}
        className={`inline-flex items-center gap-1.5 rounded-lg font-semibold text-[#1565C0] border border-[#BFDBFE] bg-[#EEF4FF] hover:bg-[#DBEAFE] hover:border-[#60A5FA] motion-safe:transition-colors ${compact ? 'mt-1.5 px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'} ${FOCUS}`}
      >
        <FileText className="w-3.5 h-3.5" aria-hidden />{label.button}
      </button>
      {open && scanner && <ScannerOrderForm api={api} scanner={scanner} onClose={() => setOpen(false)} />}
      {model && <OrderFormFullView model={model} onClose={() => setModel(null)} />}
    </>
  );
}

// ─── The scanner's order form ────────────────────────────────────────────────
// Read-only, as the scanner sent it with the scan: its own header and fields.
// The lab gets this form with the scan (no Smile Genius form on a scanner case).

const LOGO: Record<string, string> = {
  iTero: '/scanner-itero.svg',
  '3Shape': '/scanner-3shape.png.png',
  Medit: '/scanner-medit.png.png',
  Carestream: '/scanner-3shape.png.png',
};

function ScannerOrderForm({ api, scanner, onClose }: { api: Api; scanner: string; onClose: () => void }) {
  const { draft, ctx, patient, prescriber, lab, user } = api;
  const { toast } = useToast();
  const scan = draft.scan!;
  const arches = [scan.arches.upper && 'Upper', scan.arches.lower && 'Lower', scan.arches.bite && 'Bite'].filter(Boolean).join(', ');
  const today = demoNow().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div role="dialog" aria-modal="true" aria-label={`${scanner} order form`} className="relative w-full max-w-[640px] max-h-full flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-[#F0EFF6] flex-shrink-0">
            {LOGO[scanner] && <img src={LOGO[scanner]} alt="" className="w-8 h-8 rounded-full object-cover" />}
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-[#030213]">{scanner} order form</h2>
              <p className="text-xs text-[#4A4A5A]">As {scanner} sent it with the scan. {lab.name} gets this form.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className={`w-8 h-8 rounded-lg flex items-center justify-center text-[#4A4A5A] hover:bg-[#F8F9FC] ${FOCUS}`}><X className="w-4 h-4" /></button>
          </div>

          <div className="flex-1 overflow-y-auto bg-[#F3F4F7] p-3 sm:p-5">
            {/* The scanner's sheet: its own plain layout, not the Smile Genius form. */}
            <div className="bg-white border border-[#DCDDE3] rounded-lg shadow-sm">
              <div className="flex items-center justify-between gap-3 px-5 py-3 bg-[#1F2433] text-white rounded-t-lg">
                <p className="text-sm font-bold tracking-wide">{scanner.toUpperCase()} · LAB ORDER</p>
                <p className="text-[11px] opacity-80">Order {draft.id ?? '—'} · {today}</p>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E6E7EC]">
                <Field label="Patient" value={`${patient.first} ${patient.last}`} />
                <Field label="Scanned" value={`${today} · ${scan.time}`} />
                <Field label="Practice" value={draft.side === 'lab' ? (draft.practice ? practiceById(draft.practice).name : '—') : CLINIC.name} />
                <Field label="Doctor" value={prescriber?.name ?? '—'} />
                <Field label="Lab" value={lab.name} />
                <Field label="Scans" value={arches || '—'} />
              </dl>
              <div className="px-5 py-4 border-t border-[#E6E7EC]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#6B6B75] mb-2">Items</p>
                {draft.items.length === 0 ? (
                  <p className="text-sm text-[#6B6B75]">No items on the scanner order.</p>
                ) : (
                  <ul className="divide-y divide-[#EEEFF3] border border-[#EEEFF3] rounded-md">
                    {draft.items.map(it => (
                      <li key={it.id} className="px-3 py-2">
                        <p className="text-sm font-semibold text-[#1A1A1F]">{itemTitle(it, user.notation)}</p>
                        <p className="text-xs text-[#6B6B75]">
                          {itemDetails(it, ctx, draft).filter(d => ['material', 'shade', 'teeth'].includes(d.id)).map(d => `${d.label}: ${d.value}`).join(' · ') || '—'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {draft.note?.trim() && (
                <div className="px-5 pb-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#6B6B75] mb-1">Notes</p>
                  <p className="text-sm text-[#1A1A1F] whitespace-pre-line">{draft.note}</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end px-5 py-3 border-t border-[#F0EFF6] flex-shrink-0">
            <PrimaryButton onClick={() => toast.success(`Printing the ${scanner} order form…`)}><Printer className="w-4 h-4" aria-hidden />Print</PrimaryButton>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-5 py-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-widest text-[#6B6B75]">{label}</dt>
      <dd className="text-sm text-[#1A1A1F] mt-0.5">{value}</dd>
    </div>
  );
}
