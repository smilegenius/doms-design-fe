import { Seg, Toggle, inputSm } from '../ui';
import { LateRules } from './Late';
import { compensationFor, updateLab, updateLate, updateLimits, updateSetup, updateShip, useV3, type LabDetails, type V3State } from './store';
import { Section, gbp } from './bits';

// ── Settings › Invoicing › When a case ships ─────────────────────────────────
// Replaces v2's approval modes and bulk approve: the prompt is the approval.

export default function SettingsV3() {
  const s = useV3();
  const sh = s.ship;
  const row = 'flex flex-wrap items-center justify-between gap-3 px-4 py-3.5';
  return (
    <div className="space-y-5 max-w-3xl">
      <Section tour="ship-settings" title="When a case ships" sub="One question at shipping replaces reviewing every invoice.">
        <div className="divide-y divide-[#F0EFF6]">
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">What happens</p><p className="text-xs text-[#717182]">Month-end accounts always just add the case to their monthly invoice.</p></div>
            <Seg value={sh.onShip} onChange={v => updateShip({ onShip: v })} options={[{ value: 'ask', label: 'Ask me' }, { value: 'auto', label: 'Send when nothing needs a decision' }, { value: 'later', label: 'Always send later' }]} /></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Show in the prompt</p></div>
            <div className="flex flex-wrap gap-4"><Toggle on={sh.showDiscount} onChange={v => updateShip({ showDiscount: v })} label="Discount" /><Toggle on={sh.showExtras} onChange={v => updateShip({ showExtras: v })} label="Extra charges" /><Toggle on={sh.showNote} onChange={v => updateShip({ showNote: v })} label="Note to practice" /></div></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Invoice on</p></div>
            <Seg value={sh.invoiceOn} onChange={v => updateShip({ invoiceOn: v })} options={[{ value: 'shipped', label: 'Shipped' }, { value: 'delivered', label: 'Delivered' }, { value: 'completed', label: 'Completed' }]} /></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Staged cases</p><p className="text-xs text-[#717182]">Dentures and other cases that come back for try-ins.</p></div>
            <Seg value={sh.staged} onChange={v => updateShip({ staged: v })} options={[{ value: 'end', label: 'Bill at the end' }, { value: 'each', label: 'Bill each stage' }]} /></div>
        </div>
      </Section>
      <Business s={s} />
      <LatePayment s={s} />
      <Limits s={s} />
      <Section title="Activity log" sub="What was posted to Xero from this sandbox (demo: nothing leaves the browser).">
        <ul className="px-4 py-3 space-y-1 text-xs text-[#5A5568] max-h-60 overflow-y-auto">{s.xero.length ? s.xero.map((x, k) => <li key={k}>{x.at} · {x.text}</li>) : <li className="text-[#A0A0B0]">Nothing posted yet.</li>}</ul>
      </Section>
    </div>
  );
}

const FIELDS: [keyof LabDetails, string, string?][] = [
  ['name', 'Legal name'], ['companyNo', 'Company number'], ['phone', 'Phone'], ['email', 'Accounts email'], ['contact', 'Person to contact', 'Name and role, printed on every invoice'], ['website', 'Website'],
  ['damas', 'DAMAS registration', 'Dental Appliance Manufacturers Audit Scheme'], ['mhra', 'MHRA registration', 'Manufacturer of custom-made devices'],
];
const BANK: [keyof LabDetails, string][] = [['bankName', 'Bank'], ['accountName', 'Account name'], ['sortCode', 'Sort code'], ['accountNo', 'Account number'], ['iban', 'IBAN'], ['bic', 'BIC / SWIFT']];

function Field({ label, help, value, onSave, wide }: { label: string; help?: string; value: string; onSave: (v: string) => void; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="text-[11px] font-medium text-[#717182]">{label}</span>
      <input key={value} defaultValue={value} onBlur={e => e.target.value !== value && onSave(e.target.value)} className={`${inputSm} w-full mt-0.5`} />
      {help && <span className="text-[10px] text-[#A0A0B0]">{help}</span>}
    </label>
  );
}

function Business({ s }: { s: V3State }) {
  const l = s.setup.lab;
  return (
    <Section tour="lab-details" title="Your business" sub="Printed on every invoice, credit note and statement, so they read like they came from a registered business.">
      <div className="grid sm:grid-cols-2 gap-3 p-4">
        {FIELDS.map(([k, label, help]) => <Field key={k} label={label} help={help} value={String(l[k])} onSave={v => updateLab({ [k]: v })} />)}
        <Field label="Address (one line per row, separated by commas)" value={l.address.join(', ')} onSave={v => updateLab({ address: v.split(',').map(x => x.trim()).filter(Boolean) })} wide />
        <Field label="VAT registration number" help="Leave empty if not VAT registered" value={s.setup.vatNumber} onSave={v => updateSetup({ vatNumber: v })} />
        <label className="block"><span className="text-[11px] font-medium text-[#717182]">Payment terms (days)</span><input type="number" min={0} defaultValue={s.setup.terms} onBlur={e => updateSetup({ terms: Number(e.target.value) || 30 })} className={`${inputSm} w-full mt-0.5`} /><span className="text-[10px] text-[#A0A0B0]">Numbering continues from {s.setup.prefix}{s.next}</span></label>
      </div>
      <div className="px-4 pb-4">
        <p className="text-xs font-semibold text-[#030213] mb-2">Bank details for BACS <span className="font-normal text-[#717182]">· shown on every invoice and statement so practices can pay by bank transfer</span></p>
        <div className="grid sm:grid-cols-3 gap-3">{BANK.map(([k, label]) => <Field key={k} label={label} value={String(l[k])} onSave={v => updateLab({ [k]: v })} />)}</div>
      </div>
    </Section>
  );
}

function LatePayment({ s }: { s: V3State }) {
  const L = s.setup.late;
  const row = 'flex flex-wrap items-center justify-between gap-3 px-4 py-3.5';
  return (
    <Section tour="late-settings" title="Late payment" sub="UK law (Late Payment of Commercial Debts (Interest) Act 1998) lets a business charge interest and a fixed sum on invoices paid late by another business.">
      <div className="divide-y divide-[#F0EFF6]">
        <div className={row}><div><p className="text-sm font-medium text-[#030213]">Charge late payment fees</p><p className="text-xs text-[#717182]">On invoices still unpaid after the days below. Disputed invoices are left out.</p></div><Toggle on={L.on} onChange={v => updateLate({ on: v })} label={L.on ? 'On' : 'Off'} /></div>
        {L.on && <>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">How</p><p className="text-xs text-[#717182]">Automatic: added as lines to the next invoice sent to that account. Or charge from the account page when you choose.</p></div>
            <Seg value={L.auto ? 'auto' : 'manual'} onChange={v => updateLate({ auto: v === 'auto' })} options={[{ value: 'auto', label: 'Add automatically' }, { value: 'manual', label: 'Only when I charge it' }]} /></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Late after</p><p className="text-xs text-[#717182]">30 days is the statutory default when no other terms are agreed.</p></div>
            <span className="inline-flex items-center gap-1.5 text-xs"><input type="number" min={1} defaultValue={L.afterDays} onBlur={e => updateLate({ afterDays: Number(e.target.value) || 30 })} className={`${inputSm} w-16`} /> days from the invoice date</span></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Interest</p><p className="text-xs text-[#717182]">Statutory rate: Bank of England base rate + 8% a year, simple interest, per day late. Update the base rate when it changes.</p></div>
            <span className="inline-flex items-center gap-1.5 text-xs">Base rate <input type="number" step="0.25" defaultValue={L.baseRate} onBlur={e => updateLate({ baseRate: Number(e.target.value) })} className={`${inputSm} w-16`} />% + <input type="number" step="0.5" defaultValue={L.margin} onBlur={e => updateLate({ margin: Number(e.target.value) })} className={`${inputSm} w-14`} />% = <b>{L.baseRate + L.margin}% a year</b></span></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Fixed sum per late invoice</p><p className="text-xs text-[#717182]">£40 under £1,000 · £70 up to £9,999.99 · £100 from £10,000. Charged once per invoice.</p></div><Toggle on={L.compensation} onChange={v => updateLate({ compensation: v })} label={L.compensation ? 'On' : 'Off'} /></div>
          <p className="px-4 py-3 text-xs text-[#5A5568] bg-[#F8F9FC]">Example: a {gbp(400)} invoice paid 20 days late is {gbp(400 * (L.baseRate + L.margin) / 100 * 20 / 365)} interest{L.compensation ? ` + ${gbp(compensationFor(400))} fixed sum` : ''}. The terms are printed on every invoice.</p>
          <div className="p-4 pt-3"><LateRules s={s} open /></div>
        </>}
      </div>
    </Section>
  );
}

function Limits({ s }: { s: V3State }) {
  const m = s.setup.limits;
  const row = 'flex flex-wrap items-center justify-between gap-3 px-4 py-3.5';
  return (
    <Section tour="limit-settings" title="Overdue limits" sub="Flag a scan the moment it arrives if the practice or dentist owes too much that's overdue. You still decide whether to start the case.">
      <div className="divide-y divide-[#F0EFF6]">
        <div className={row}><div><p className="text-sm font-medium text-[#030213]">Flag scans from accounts over their limit</p></div><Toggle on={m.on} onChange={v => updateLimits({ on: v })} label={m.on ? 'On' : 'Off'} /></div>
        {m.on && <>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Practice limit (default)</p><p className="text-xs text-[#717182]">Overdue balance for the whole practice. Change it per account on the account page.</p></div><span className="inline-flex items-center gap-1 text-xs">£<input type="number" min={0} defaultValue={m.practice} onBlur={e => updateLimits({ practice: Number(e.target.value) })} className={`${inputSm} w-24`} /></span></div>
          <div className={row}><div><p className="text-sm font-medium text-[#030213]">Dentist limit (default)</p><p className="text-xs text-[#717182]">Overdue on one dentist's cases, for practices with several dentists. Change it per dentist on the account page. 0 = no dentist limit.</p></div><span className="inline-flex items-center gap-1 text-xs">£<input type="number" min={0} defaultValue={m.dentist} onBlur={e => updateLimits({ dentist: Number(e.target.value) })} className={`${inputSm} w-24`} /></span></div>
        </>}
      </div>
    </Section>
  );
}
