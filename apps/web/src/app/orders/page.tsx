'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Task, Pilot, TaskStatus, EscrowStatus } from '@drone/shared';
import { TASK_STATUS_LABELS } from '@drone/shared';
import { getTasks, getPilots } from '@/lib/data';
import { formatPrice } from '@/lib/format';

const ESCROW_LABELS: Record<EscrowStatus, string> = {
  none: '未托管',
  funded: '已托管',
  released: '已放款',
  refunded: '已退款',
  disputed: '纠纷中',
};

const STATUS_FILTERS: (TaskStatus | 'all')[] = ['all', 'open', 'matched', 'in_progress', 'delivered', 'completed'];

export default function OrdersPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [pilots, setPilots] = useState<Pilot[]>([]);
  const [role, setRole] = useState<'pilot' | 'poster'>('pilot');
  const [participant, setParticipant] = useState<string>('');
  const [status, setStatus] = useState<TaskStatus | 'all'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [all, ps] = await Promise.all([getTasks({}), getPilots({})]);
      setTasks(all.items);
      setPilots(ps.items);
      setLoading(false);
    })();
  }, []);

  const posterOptions = useMemo(
    () => Array.from(new Map(tasks.map((t) => [t.posterId, t.posterId])).values()),
    [tasks],
  );

  const selectedParticipant = participant || (role === 'pilot' ? pilots[0]?.id : posterOptions[0]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (role === 'pilot' && t.pilotId !== selectedParticipant) return false;
      if (role === 'poster' && t.posterId !== selectedParticipant) return false;
      if (status !== 'all' && t.status !== status) return false;
      return true;
    });
  }, [tasks, role, selectedParticipant, status]);

  return (
    <div className="section">
      <div className="container-page">
        <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">订单中心</h1>
        <p className="mt-1 text-sm text-ink-500">跟踪任务履约全流程：接单 → 作业 → 交付 → 验收放款。</p>

        {/* 身份与参与者切换 */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-ink-200 p-0.5 text-sm">
            {(['pilot', 'poster'] as const).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRole(r);
                  setParticipant('');
                }}
                className={`rounded-md px-4 py-1.5 font-medium ${
                  role === r ? 'bg-brand-500 text-white' : 'text-ink-500'
                }`}
              >
                {r === 'pilot' ? '我是飞手' : '我是发布方'}
              </button>
            ))}
          </div>
          <select
            className="input max-w-xs"
            value={selectedParticipant}
            onChange={(e) => setParticipant(e.target.value)}
          >
            {role === 'pilot'
              ? pilots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}（{p.city}）
                  </option>
                ))
              : posterOptions.map((pid) => (
                  <option key={pid} value={pid}>
                    发布方 {pid}
                  </option>
                ))}
          </select>
        </div>

        {/* 状态筛选 */}
        <div className="mt-4 flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`chip ${status === s ? 'bg-brand-500 text-white' : ''}`}
            >
              {s === 'all' ? '全部' : TASK_STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card mt-6 p-10 text-center text-ink-500">加载中…</div>
        ) : filtered.length === 0 ? (
          <div className="card mt-6 p-10 text-center text-ink-500">暂无相关订单。</div>
        ) : (
          <ul className="mt-6 divide-y divide-ink-100 rounded-lg border border-ink-100">
            {filtered.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <Link href={`/tasks/${t.id}`} className="font-medium text-ink-900 hover:text-brand-600">
                    {t.title}
                  </Link>
                  <div className="mt-0.5 text-xs text-ink-500">
                    📍 {t.city} · {formatPrice(t.budget)} · 托管：{ESCROW_LABELS[t.escrow]}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                    {TASK_STATUS_LABELS[t.status]}
                  </span>
                  <Link href={`/tasks/${t.id}`} className="text-xs text-brand-600">
                    查看 →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
