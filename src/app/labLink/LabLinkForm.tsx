import { DragEvent, FormEvent, ReactNode, useId, useRef, useState } from 'react';
import { CheckCircle2, Loader2, UploadCloud, X } from 'lucide-react';
import { useOrderFormSettings } from '../newCase/orderFormSettings';
import FileChip from './FileChip';
import { serviceName, servicesOnForm } from './services';
import { accentOf, labNameOf, logoOf, plural, submitRequest, type FileKind, type LinkConfig, type LinkFile, type LinkRequest } from './store';

// ─── Lab Link · the form dentists fill in ─────────────────────────────────────
// One page, no login. Shown on /lab-link/<lab>, embedded on the lab's website, and as the
// preview in Settings (`preview`: nothing is sent). It never says whether a case was found:
// anyone can open this page.

const MAX = 200 * 1024 * 1024;
const ACCEPT = '.stl,.ply,.obj,.dcm,.zip,.pdf,.jpg,.jpeg,.png,.heic,.webp';
const kindOf = (name: string): FileKind => {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return ['stl', 'ply', 'obj'].includes(ext) ? 'scan' : ['jpg', 'jpeg', 'png', 'heic', 'webp'].includes(ext) ? 'image' : ext === 'pdf' ? 'pdf' : 'file';
};

/** An 800px copy, so a photo can be viewed in the portal. */
async function thumbOf(f: File): Promise<string | undefined> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return undefined;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * k));
    cv.height = Math.max(1, Math.round(bmp.height * k));
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.75);
  } catch { return undefined; }
}

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]';
const inputCls = (bad?: boolean) => `w-full px-3 rounded-lg border bg-white text-sm text-[#030213] focus:outline-none focus:ring-2 focus:ring-[#4D8EF7]/30 focus:border-[#4D8EF7] ${bad ? 'border-[#D4183D]' : 'border-[#D5D5DE]'}`;

type FieldProps = { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean };
function Field({ label, optional, hint, error, children }: { label: string; optional?: boolean; hint?: string; error?: string; children: (a: FieldProps) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#030213] mb-1.5">{label}{optional && <span className="font-normal text-[#717182]"> (optional)</span>}</label>
      {children({ id, 'aria-describedby': note ? `${id}-n` : undefined, 'aria-invalid': !!error })}
      {note && <p id={`${id}-n`} className={`mt-1.5 text-xs ${error ? 'text-[#B91C1C]' : 'text-[#717182]'}`}>{note}</p>}
    </div>
  );
}

type Values = { dentist: string; practice: string; email: string; patient: string; caseNumber: string; service: string; note: string };
const EMPTY: Values = { dentist: '', practice: '', email: '', patient: '', caseNumber: '', service: '', note: '' };

export default function LabLinkForm({ config, preview = false, start }: { config: LinkConfig; preview?: boolean; start?: Partial<Values> }) {
  const [v, setV] = useState<Values>({ ...EMPTY, ...start });
  const [files, setFiles] = useState<LinkFile[]>([]);
  const [fileError, setFileError] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [sent, setSent] = useState<LinkRequest | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const name = labNameOf(config);
  const logo = logoOf(config, useOrderFormSettings().logo);
  const services = servicesOnForm(config);
  const accent = accentOf(config);
  const gradient = { background: accent.css };

  const set = (k: keyof Values) => (e: { target: { value: string } }) => setV(x => ({ ...x, [k]: e.target.value }));
  const errors = {
    patient: v.patient.trim() ? '' : 'Enter the patient’s name.',
    files: files.length ? '' : 'Add at least one file.',
    dentist: v.dentist.trim() ? '' : 'Enter your name.',
    practice: v.practice.trim() ? '' : 'Enter your practice.',
    email: /^\S+@\S+\.\S+$/.test(v.email.trim()) ? '' : v.email.trim() ? 'Check the email address.' : 'Enter your email.',
  };
  const err = (k: keyof typeof errors) => (tried && errors[k]) || undefined;

  async function add(list: FileList | null) {
    if (!list?.length) return;
    const picked = [...list];
    const types = ACCEPT.split(',');
    const ok = picked.filter(f => f.size <= MAX && types.some(x => f.name.toLowerCase().endsWith(x)));
    const bad = picked.filter(f => !ok.includes(f));
    setFileError(bad.length ? `${bad.map(f => f.name).join(', ')} ${bad.length === 1 ? 'wasn’t' : 'weren’t'} added. Use a listed file type, up to 200 MB.` : '');
    const next = await Promise.all(ok.map(async f => ({ name: f.name, size: f.size, kind: kindOf(f.name), thumb: await thumbOf(f) })));
    setFiles(cur => [...cur, ...next.filter(n => !cur.some(c => c.name === n.name && c.size === n.size))]);
  }

  function send(e: FormEvent) {
    e.preventDefault();
    if (preview || busy) return;
    setTried(true);
    if (Object.values(errors).some(Boolean)) {
      setTimeout(() => root.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    setBusy(true);
    setTimeout(() => {
      setSent(submitRequest({ dentist: v.dentist.trim(), practice: v.practice.trim(), email: v.email.trim(), patient: v.patient.trim(), caseNumber: v.caseNumber.trim(), service: serviceName(v.service) || undefined, note: v.note.trim(), files }));
      setBusy(false);
    }, 700);
  }

  const shell = (body: ReactNode) => (
    <div ref={root} className="[container-type:inline-size] bg-white border border-[#E0E0E6] rounded-2xl overflow-hidden">
      <div className="h-1.5" style={gradient} aria-hidden />
      <header className="px-5 wide:px-7 pt-6 pb-5 border-b border-[#EDEDF3]">
        {logo ? (
          <div className="flex items-center gap-3 mb-4">
            <img src={logo} alt={config.hideName ? name : ''} className="h-10 max-w-[180px] object-contain object-left flex-shrink-0" />
            {!config.hideName && <p className="min-w-0 text-base font-semibold text-[#030213] break-words">{name}</p>}
          </div>
        ) : <p className="text-sm font-semibold text-[#3A3A4A] mb-2 break-words">{name}</p>}
        <h2 className="text-xl wide:text-2xl font-semibold text-[#030213] text-balance break-words">{config.heading || 'Send files to the lab'}</h2>
        {config.welcome && <p className="mt-1.5 text-sm text-[#5A5568] max-w-[60ch] break-words">{config.welcome}</p>}
      </header>
      {body}
    </div>
  );

  if (!config.enabled && !preview) return shell(
    <p className="px-5 wide:px-7 py-10 text-sm text-[#3A3A4A]">This form is closed at the moment. Please contact {name} to send your files.{config.contact && <span className="block mt-2 font-medium text-[#030213] break-words">{config.contact}</span>}</p>,
  );

  if (sent) return shell(
    <div className="px-5 wide:px-7 py-8" role="status">
      <CheckCircle2 className="w-10 h-10 text-[#15803D]" aria-hidden />
      <h3 className="mt-3 text-lg font-semibold text-[#030213]">Thank you, we’ve got your files</h3>
      <p className="mt-1 text-sm text-[#5A5568]">{plural(sent.files.length, 'file')} for {sent.patient}. If we have a question, we’ll write to {sent.email}.</p>
      <p className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F3F3F5] text-sm text-[#3A3A4A]">Your reference <span className="font-semibold text-[#030213]">{sent.id}</span></p>
      <div className="mt-6">
        <button type="button" onClick={() => { setSent(null); setTried(false); setFiles([]); setV(x => ({ ...x, patient: '', caseNumber: '', service: '', note: '' })); }}
          className={`h-11 px-5 rounded-lg border border-[#D5D5DE] text-sm font-semibold text-[#030213] hover:bg-[#F8F9FC] ${FOCUS}`}>Send files for another case</button>
      </div>
    </div>,
  );

  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); };
  const zone = over ? 'border-[#4D8EF7] bg-[#EEF4FF]' : err('files') ? 'border-[#D4183D] bg-white' : 'border-[#CFCFDA] bg-[#FAFBFC] hover:bg-[#F3F6FC]';
  return shell(
    <form noValidate onSubmit={send} className="px-5 wide:px-7 py-6 space-y-7">
      <fieldset>
        <legend className="text-base font-semibold text-[#030213] mb-3">Which case is it for?</legend>
        <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
          <Field label="Case number" optional hint="For example CASE-053, or the scanner’s order ID. If you don’t have it, leave it blank.">
            {a => <input {...a} value={v.caseNumber} onChange={set('caseNumber')} autoComplete="off" className={`${inputCls()} h-11`} />}
          </Field>
          <Field label="Patient name" error={err('patient')}>
            {a => <input {...a} value={v.patient} onChange={set('patient')} autoComplete="off" className={`${inputCls(!!err('patient'))} h-11`} />}
          </Field>
          {services.length > 0 && (
            <div className="wide:col-span-2">
              <Field label="Service" optional>
                {a => (
                  <select {...a} value={v.service} onChange={set('service')} className={`${inputCls()} h-11`}>
                    <option value="">Choose a service</option>
                    {services.map(c => <optgroup key={c.id} label={c.label}>{c.items.map(i => <option key={i.id} value={i.id}>{i.label}</option>)}</optgroup>)}
                  </select>
                )}
              </Field>
            </div>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold text-[#030213] mb-3">Files</legend>
        <button type="button" aria-invalid={!!err('files')} onClick={() => picker.current?.click()} disabled={preview}
          onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
          className={`w-full rounded-xl border-2 border-dashed px-4 py-7 flex flex-col items-center text-center transition-colors ${zone} ${FOCUS}`}>
          <UploadCloud className="w-7 h-7 text-[#5A5568]" aria-hidden />
          <span className="mt-2 text-sm font-semibold text-[#030213]">Drop files here, or choose them</span>
          <span className="mt-1 text-xs text-[#717182]">Scans (STL, PLY, OBJ, DCM), photos, PDF or ZIP. Up to 200 MB each.</span>
        </button>
        <input ref={picker} type="file" multiple accept={ACCEPT} aria-label="Choose files" className="hidden" onChange={e => { void add(e.target.files); e.target.value = ''; }} />
        {(fileError || err('files')) && <p role="alert" className="mt-2 text-xs text-[#B91C1C]">{fileError || err('files')}</p>}
        {files.length > 0 && (
          <ul className="mt-3 space-y-2">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}`} className="flex items-center gap-2">
                <FileChip file={f} className="flex-1" />
                <button type="button" onClick={() => setFiles(x => x.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className={`w-9 h-9 rounded-lg flex items-center justify-center text-[#5A5568] hover:bg-[#F3F3F5] ${FOCUS}`}><X className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <Field label="Note for the lab" optional>
            {a => <textarea {...a} value={v.note} onChange={set('note')} rows={3} className={`${inputCls()} py-2.5 resize-y`} />}
          </Field>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold text-[#030213] mb-3">Your details</legend>
        <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
          <Field label="Dentist or clinician" error={err('dentist')}>{a => <input {...a} value={v.dentist} onChange={set('dentist')} autoComplete="name" className={`${inputCls(!!err('dentist'))} h-11`} />}</Field>
          <Field label="Practice" error={err('practice')}>{a => <input {...a} value={v.practice} onChange={set('practice')} autoComplete="organization" className={`${inputCls(!!err('practice'))} h-11`} />}</Field>
          <div className="wide:col-span-2">
            <Field label="Email" error={err('email')}>{a => <input {...a} type="email" value={v.email} onChange={set('email')} autoComplete="email" className={`${inputCls(!!err('email'))} h-11`} />}</Field>
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col wide:flex-row wide:items-center gap-3 wide:gap-4">
        <button type="submit" disabled={busy || preview} style={{ ...gradient, color: accent.text }}
          className={`h-12 px-7 flex-shrink-0 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:cursor-not-allowed ${FOCUS} focus-visible:ring-offset-2`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}{busy ? 'Sending…' : 'Send files'}
        </button>
        <p className="text-xs text-[#717182]">By sending, you confirm you can share this patient’s files with {name}.</p>
      </div>
      {config.contact && <p className="pt-4 border-t border-[#EDEDF3] text-sm text-[#5A5568] break-words">Questions? {config.contact}</p>}
    </form>,
  );
}
