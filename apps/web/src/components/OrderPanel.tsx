'use client';

import { useState } from 'react';
import type {
  Task,
  DeliverableType,
  DeliverableStatus,
  EscrowStatus,
  TaskStatus,
} from '@drone/shared';
import { TASK_STATUS_LABELS } from '@drone/shared';
import { formatPrice, DELIVERABLE_LABELS } from '@/lib/format';
import {
  acceptOrder,
  startOrder,
  submitOrder,
  completeOrder,
  disputeOrder,
  cancelOrder,
  acceptDeliverable,
  resubmitDeliverable,
} from '@/lib/data';
import { DeliverableGallery } from '@/components/DeliverableGallery';

const ESCROW_LABELS: Record<EscrowStatus, string> = {
  none: '未托管',
  funded: '资金已托管',
  released: '已放款',
  refunded: '已退款',
  disputed: '纠纷处理中',
};

const ESCROW_TONE: Record<EscrowStatus, string> = {
  none: 'bg-ink-100 text-ink-600',
  funded: 'bg-amber-100 text-amber-700',
  released: 'bg-green-100 text-green-700',
  refunded: 'bg-ink-100 text-ink-600',
  disputed: 'bg-red-100 text-red-700',
};

const TIMELINE: TaskStatus[] = ['open', 'matched', 'in_progress', 'delivered', 'completed'];

const ALL_DELIVERABLE_TYPES: DeliverableType[] = [
  'orthomosaic',
  'pointcloud',
  'mesh',
  'thermal',
  'video',
  'report',
];

interface PilotOption {
  id: string;
  name: string;
  city: string;
}

interface DraftRow {
  type: DeliverableType;
  title: string;
  url: string;
  note?: string;
}

export function OrderPanel({ task: initialTask, pilotOptions }: { task: Task; pilotOptions: PilotOption[] }) {
  const [task, setTask] = useState<Task>(initialTask);
  const [role, setRole] = useState<'pilot' | 'poster'>('pilot');
  const [pilotId, setPilotId] = useState<string>(
    task.pilotId ?? pilotOptions[0]?.id ?? 'p-1001',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftRow[]>([]);

  const stepIndex = TIMELINE.indexOf(task.status);
  const isCancelled = task.status === 'cancelled';

  async function run(fn: () => Promise<Task>) {
    setBusy(true);
    setError(null);
    try {
      const updated = await fn();
      setTask(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  function addDraft() {
    const firstType = task.requiredDeliverables[0] ?? ALL_DELIVERABLE_TYPES[0];
    setDrafts((d) => [...d, { type: firstType, title: '', url: '' }]);
  }

  function updateDraft(i: number, patch: Partial<DraftRow>) {
    setDrafts((d) => d.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  }

  const canAccept = role === 'pilot' && task.status === 'open';
  const canStart = role === 'pilot' && task.status === 'matched';
  const canSubmit = role === 'pilot' && task.status === 'in_progress';
  const canPosterAct = role === 'poster' && (task.status === 'open' || task.status === 'matched');
  const canComplete = role === 'poster' && task.status === 'delivered';

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">📦 订单履约</h3>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${ESCROW_TONE[task.escrow]}`}>
          💳 {ESCROW_LABELS[task.escrow]}
        </span>
      </div>

      {/* 演示身份切换 */}
      <div className="mt-3 inline-flex rounded-lg border border-ink-200 p-0.5 text-xs">
        {(['pilot', 'poster'] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRole(r)}
            className={`rounded-md px-3 py-1 font-medium ${
              role === r ? 'bg-brand-500 text-white' : 'text-ink-500'
            }`}
          >
            {r === 'pilot' ? '我是飞手' : '我是发布方'}
          </button>
        ))}
      </div>

      {/* 状态时间线 */}
      <ol className="mt-4 space-y-2">
        {TIMELINE.map((s, i) => {
          const done = i < stepIndex;
          const current = i === stepIndex && !isCancelled;
          return (
            <li key={s} className="flex items-center gap-3">
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
                  done
                    ? 'bg-green-500 text-white'
                    : current
                      ? 'bg-brand-500 text-white'
                      : 'bg-ink-100 text-ink-400'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              <span className={current ? 'font-semibold text-ink-900' : done ? 'text-ink-700' : 'text-ink-400'}>
                {TASK_STATUS_LABELS[s]}
              </span>
            </li>
          );
        })}
      </ol>

      {isCancelled && (
        <div className="mt-3 rounded-md bg-ink-100 px-3 py-2 text-sm text-ink-600">该订单已取消。</div>
      )}

      {error && <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {/* 操作区 */}
      <div className="mt-4 space-y-3">
        {canAccept && (
          <div className="space-y-2">
            <label className="block text-xs text-ink-500">接单飞手</label>
            <select
              className="input"
              value={pilotId}
              onChange={(e) => setPilotId(e.target.value)}
            >
              {pilotOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}（{p.city}）
                </option>
              ))}
            </select>
            <button
              className="btn-primary w-full"
              disabled={busy}
              onClick={() => run(() => acceptOrder(task.id, pilotId))}
            >
              {busy ? '处理中…' : '✅ 接单'}
            </button>
            <p className="text-center text-xs text-ink-400">接单后将自动托管 {formatPrice(task.budget)}（担保交易）</p>
          </div>
        )}

        {canStart && (
          <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => startOrder(task.id))}>
            {busy ? '处理中…' : '🚀 开始作业'}
          </button>
        )}

        {canSubmit && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-700">提交交付物</span>
              <button className="text-xs text-brand-600" onClick={addDraft}>+ 添加</button>
            </div>
            {drafts.length === 0 && (
              <p className="text-xs text-ink-400">添加要交付的成果（正射影像 / 报告 / 视频 等）。</p>
            )}
            {drafts.map((row, i) => (
              <div key={i} className="space-y-1 rounded-md border border-ink-100 p-2">
                <select
                  className="input"
                  value={row.type}
                  onChange={(e) => updateDraft(i, { type: e.target.value as DeliverableType })}
                >
                  {(task.requiredDeliverables.length ? task.requiredDeliverables : ALL_DELIVERABLE_TYPES).map((t) => (
                    <option key={t} value={t}>
                      {DELIVERABLE_LABELS[t]}
                    </option>
                  ))}
                </select>
                <input className="input" placeholder="标题" value={row.title} onChange={(e) => updateDraft(i, { title: e.target.value })} />
                <input className="input" placeholder="资源 URL（OSS/CDN）" value={row.url} onChange={(e) => updateDraft(i, { url: e.target.value })} />
                <input className="input" placeholder="备注（可选）" value={row.note ?? ''} onChange={(e) => updateDraft(i, { note: e.target.value })} />
              </div>
            ))}
            <button
              className="btn-primary w-full"
              disabled={busy || drafts.length === 0 || drafts.some((d) => !d.title || !d.url)}
              onClick={() =>
                run(() =>
                  submitOrder(
                    task.id,
                    drafts.map((d) => ({ type: d.type, title: d.title, url: d.url, note: d.note })),
                  ),
                )
              }
            >
              {busy ? '处理中…' : '📤 提交交付'}
            </button>
          </div>
        )}

        {canPosterAct && (
          <button
            className="btn-outline w-full"
            disabled={busy}
            onClick={() => run(() => cancelOrder(task.id))}
          >
            {busy ? '处理中…' : '✕ 取消订单'}
          </button>
        )}

        {canComplete && (
          <div className="space-y-2">
            <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => completeOrder(task.id))}>
              {busy ? '处理中…' : '✅ 验收通过并放款'}
            </button>
            <button
              className="btn-outline w-full"
              disabled={busy}
              onClick={() => {
                const reason = window.prompt('请填写纠纷原因（如交付不符、超时等）');
                if (reason !== null) run(() => disputeOrder(task.id, reason));
              }}
            >
              ⚠️ 提起纠纷
            </button>
          </div>
        )}

        {task.status === 'completed' && (
          <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
            🎉 订单已完成，托管资金已放款给飞手。
          </div>
        )}
      </div>

      {/* 交付成果画廊 + 逐件验收 + 协作标注 + 版本重提交 */}
      {task.deliverables && task.deliverables.length > 0 && (
        <div className="mt-5">
          <h4 className="mb-2 text-sm font-semibold text-ink-900">交付成果（{task.deliverables.length}）</h4>
          <DeliverableGallery
            deliverables={task.deliverables}
            taskId={task.id}
            taskTitle={task.title}
            currentUser={role === 'poster' ? '发布方' : '飞手'}
            canReview={canComplete}
            canAnnotate={task.status === 'delivered' || task.status === 'completed'}
            canResubmit={role === 'pilot' && task.status === 'delivered'}
            reviewing={busy}
            onAccept={(id) => run(() => acceptDeliverable(task.id, id, 'accepted'))}
            onReject={(id) => run(() => acceptDeliverable(task.id, id, 'rejected'))}
            onResubmit={(id) => {
              const url = window.prompt('重新提交版本的资源 URL（OSS/CDN）');
              if (url) run(() => resubmitDeliverable(task.id, id, { url, author: '飞手' }));
            }}
            onChange={(nd) =>
              setTask((t) => ({ ...t, deliverables: (t.deliverables ?? []).map((x) => (x.id === nd.id ? nd : x)) }))
            }
          />
        </div>
      )}
    </div>
  );
}
