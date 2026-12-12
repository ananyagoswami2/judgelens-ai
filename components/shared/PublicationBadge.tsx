import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import type { PublicationStatus } from '@/types/audit';
import { publicationLabels } from '@/lib/publication';

const styles = {
  passed: [CheckCircle2, 'text-emerald-300 bg-emerald-500/10'],
  needs_improvement: [AlertTriangle, 'text-amber-300 bg-amber-500/10'],
  partially_verified: [Info, 'text-sky-300 bg-sky-500/10'],
  blocked: [XCircle, 'text-red-300 bg-red-500/10'],
} as const;

export function PublicationBadge({status}: {status: PublicationStatus}) {
  const [Icon,colors] = styles[status];
  return <span className={'inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium ' + colors}>
    <Icon aria-hidden size={14}/>{publicationLabels[status]}
  </span>;
}
