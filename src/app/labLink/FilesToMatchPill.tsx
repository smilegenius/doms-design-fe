import { useNavigate } from 'react-router-dom';
import { FolderInput } from 'lucide-react';
import { reviewCount, useLabLink } from './store';

/** Beside "Replies to review" above the lab's case list: opens File Requests. */
export default function FilesToMatchPill() {
  const navigate = useNavigate();
  const n = reviewCount(useLabLink().requests);
  return (
    <button type="button" onClick={() => navigate('/lab/requests?view=review')} title="Files dentists sent through LabLink that aren’t linked to a case yet"
      className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full text-xs font-semibold border bg-white border-[#E0E0E6] text-[#5A5568] hover:border-[#C8D8FC] hover:bg-[#F4F8FF] transition-colors">
      <FolderInput className="w-3.5 h-3.5" aria-hidden />Files to match
      <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${n > 0 ? 'bg-[#D4183D] text-white' : 'bg-[#F3F3F5] text-[#717182]'}`}>{n}</span>
    </button>
  );
}
