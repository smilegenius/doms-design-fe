import { Box, Eye, FileArchive, FileText, Image as ImageIcon } from 'lucide-react';
import { fileSize, type LinkFile } from './store';

const KIND = {
  scan: { Icon: Box, bg: '#EEF4FF', fg: '#1565C0', label: '3D scan' },
  image: { Icon: ImageIcon, bg: '#F0FDF4', fg: '#15803D', label: 'Photo' },
  pdf: { Icon: FileText, bg: '#FEF2F2', fg: '#B91C1C', label: 'PDF' },
  file: { Icon: FileArchive, bg: '#F3F3F5', fg: '#5A5568', label: 'File' },
};

/** One file a dentist sent: photo preview or type icon, name and size. With `onOpen` it's a button that views it. */
export default function FileChip({ file, className = '', onOpen, current }: { file: LinkFile; className?: string; onOpen?: () => void; current?: boolean }) {
  const k = KIND[file.kind];
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag {...(onOpen ? { type: 'button' as const, onClick: onOpen, 'aria-label': `View ${file.name}`, 'aria-current': current || undefined } : {})}
      className={`min-w-0 flex items-center gap-3 border rounded-lg p-2.5 text-left ${current ? 'border-[#4D8EF7] bg-[#F5F8FF]' : 'border-[#E0E0E6] bg-white'} ${onOpen ? 'hover:border-[#4D8EF7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D8EF7]' : ''} ${className}`}>
      {file.thumb
        ? <img src={file.thumb} alt="" className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
        : <span className="w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: k.bg, color: k.fg }}><k.Icon className="w-5 h-5" aria-hidden /></span>}
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#030213] truncate" title={file.name}>{file.name}</p>
        <p className="text-xs text-[#717182]">{k.label} · {fileSize(file.size)}</p>
      </div>
      {onOpen && current === undefined && <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#1565C0] flex-shrink-0"><Eye className="w-4 h-4" aria-hidden />View</span>}
    </Tag>
  );
}
