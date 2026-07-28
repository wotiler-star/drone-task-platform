import Link from 'next/link';
import type { Pilot } from '@drone/shared';
import { VerificationBadge } from './Badge';
import { stars, formatPrice } from '@/lib/format';
import { industryInfo } from '@/config/site';

export function PilotCard({ pilot }: { pilot: Pilot }) {
  return (
    <Link href={`/pilots/${pilot.id}`} className="card group block overflow-hidden transition hover:-translate-y-0.5">
      <div className="flex items-center gap-3 p-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-100 text-lg font-bold text-brand-700">
          {pilot.name.slice(0, 1)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold text-ink-900">{pilot.name}</span>
            <VerificationBadge status={pilot.verification} />
          </div>
          <div className="mt-0.5 text-xs text-ink-500">
            {pilot.city} · {stars(pilot.rating)} {pilot.rating.toFixed(1)}（{pilot.reviewCount}）
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-3">
        {pilot.industries.map((i) => (
          <span key={i} className="chip">
            {industryInfo(i).label}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-ink-100 px-4 py-3 text-sm">
        <span className="text-ink-500">已完成 {pilot.completedTasks} 单</span>
        <span className="font-semibold text-brand-600">{formatPrice(pilot.hourlyRate)}/时</span>
      </div>
    </Link>
  );
}
