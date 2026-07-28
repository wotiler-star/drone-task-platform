import Link from 'next/link';
import type { Task } from '@drone/shared';
import { formatPrice, DELIVERABLE_LABELS } from '@/lib/format';
import { industryInfo } from '@/config/site';

const STATUS_LABEL: Record<Task['status'], { text: string; cls: string }> = {
  open: { text: '招募中', cls: 'bg-accent-500/10 text-accent-600' },
  matched: { text: '已撮合', cls: 'bg-brand-50 text-brand-700' },
  in_progress: { text: '执行中', cls: 'bg-warn/10 text-warn' },
  delivered: { text: '待验收', cls: 'bg-brand-50 text-brand-700' },
  completed: { text: '已完成', cls: 'bg-ink-100 text-ink-500' },
  cancelled: { text: '已取消', cls: 'bg-ink-100 text-ink-500' },
};

export function TaskCard({ task }: { task: Task }) {
  const s = STATUS_LABEL[task.status];
  return (
    <Link href={`/tasks/${task.id}`} className="card group block overflow-hidden transition hover:-translate-y-0.5">
      <div className="flex items-start justify-between p-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">{industryInfo(task.industry).icon}</span>
          <span className="text-xs font-medium text-ink-500">{industryInfo(task.industry).label}</span>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.text}</span>
      </div>
      <h3 className="px-4 text-base font-semibold text-ink-900 group-hover:text-brand-600">{task.title}</h3>
      <p className="mt-1 line-clamp-2 px-4 text-sm text-ink-500">{task.description}</p>
      <div className="flex flex-wrap gap-1.5 px-4 py-3">
        {task.requiredDeliverables.map((d) => (
          <span key={d} className="rounded-md bg-ink-100 px-2 py-0.5 text-xs text-ink-700">
            {DELIVERABLE_LABELS[d as keyof typeof DELIVERABLE_LABELS] ?? d}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-ink-100 px-4 py-3 text-sm">
        <span className="text-ink-500">📍 {task.city}</span>
        <span className="font-semibold text-brand-600">{formatPrice(task.budget)}</span>
      </div>
    </Link>
  );
}
