// Shared pieces of the UAT page layouts: the create button, the total card, the search box.
import { ReactNode } from 'react';
import { Box, CirclePlus, Search } from 'lucide-react';

export const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7] focus-visible:ring-offset-2';

/** "Create Lab Work ⊕": purple → blue, 49px high, icon after the label. */
export function UatButton({ children, onClick, icon = <CirclePlus className="w-5 h-5" />, type = 'button', disabled }: {
  children: ReactNode; onClick?: () => void; icon?: ReactNode; type?: 'button' | 'submit'; disabled?: boolean;
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 h-[49px] px-5 rounded-[10px] text-base font-semibold text-white whitespace-nowrap bg-gradient-to-r from-[#A59DFF] to-[#4D8EF7] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity ${FOCUS}`}>
      {children}{icon}
    </button>
  );
}

/** The "Total …" card above each list. */
export function TotalCard({ label, value, icon, outlined }: { label: string; value: number; icon?: ReactNode; /** Lab Work's card is blue-outlined; the others are plain. */ outlined?: boolean }) {
  return (
    <div className={`w-full bg-white rounded-xl px-5 py-4 flex items-center justify-between gap-4 ${outlined ? 'sm:w-[380px] border-2 border-[#4D8EF7]' : 'sm:w-[300px] border border-[#E0E6F2]'}`}>
      <div>
        <p className="text-sm text-[#5A5568]">{label}</p>
        <p className="text-2xl font-semibold text-[#030213] tabular-nums mt-0.5">{value.toLocaleString('en-GB')}</p>
      </div>
      <span className="w-11 h-11 rounded-full bg-[#EEF4FF] text-[#4D8EF7] flex items-center justify-center">{icon ?? <Box className="w-5 h-5" />}</span>
    </div>
  );
}

export function UatSearch({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative flex-1 min-w-[220px] block">
      <Search className="w-4 h-4 text-[#8A8A9A] absolute left-4 top-1/2 -translate-y-1/2" aria-hidden />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        className={`w-full h-12 pl-11 pr-4 rounded-lg border border-[#E0E0E6] bg-white text-sm text-[#030213] placeholder:text-[#8A8A9A] ${FOCUS}`} />
    </label>
  );
}

/** Time-of-day greeting used by both overviews. */
export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good Morning' : h < 18 ? 'Good Afternoon' : 'Good Evening';
}
