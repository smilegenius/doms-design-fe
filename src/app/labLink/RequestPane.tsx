import ReceivedFiles from './FileViewer';
import { plural, when, type LinkRequest } from './store';

/** On the create screen: what the dentist sent, to check the filled-in form against. */
export default function RequestPane({ r }: { r: LinkRequest }) {
  const rows = [['Patient', r.patient], ['Service', r.service || 'Not given'], ['Dentist', r.dentist], ['Practice', r.practice], ['Case number', r.caseNumber || 'Not given'], ['Email', r.email]];
  return (
    <div className="flex-1 overflow-y-auto p-4">
      <p className="text-sm font-semibold text-[#030213]">What was sent</p>
      <p className="mt-0.5 mb-3 text-xs text-[#717182]">{r.id} · {when(r.at)}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        {rows.map(([k, v]) => <div key={k} className={`min-w-0 ${k === 'Email' ? 'col-span-2' : ''}`}><dt className="text-xs text-[#717182]">{k}</dt><dd className="mt-0.5 text-[#030213] break-words">{v}</dd></div>)}
      </dl>
      {r.note && <><p className="mt-4 mb-2 text-sm font-semibold text-[#030213]">Note from the dentist</p><p className="rounded-lg bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#030213] whitespace-pre-wrap break-words">{r.note}</p></>}
      <p className="mt-4 mb-2 text-sm font-semibold text-[#030213]">{plural(r.files.length, 'file')}</p>
      <ReceivedFiles r={r} className="" />
    </div>
  );
}
