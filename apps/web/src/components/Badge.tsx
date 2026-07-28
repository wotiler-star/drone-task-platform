import type { ReactNode } from 'react';
import { VERIFICATION_LABELS } from '@/lib/format';
import type { VerificationStatus } from '@drone/shared';

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const map: Record<VerificationStatus, string> = {
    unverified: 'bg-ink-100 text-ink-500',
    pending: 'bg-warn/10 text-warn',
    verified: 'bg-brand-50 text-brand-700',
    trusted: 'bg-accent-500/10 text-accent-600',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${map[status]}`}>
      {status === 'trusted' && '🛡️'}
      {VERIFICATION_LABELS[status]}
    </span>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="chip">{children}</span>;
}
