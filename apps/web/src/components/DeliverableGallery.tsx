'use client';

import { useState } from 'react';
import type { Deliverable, DeliverableStatus } from '@drone/shared';
import { DELIVERABLE_LABELS } from '@/lib/format';
import { DELIVERABLE_STATUS_LABELS } from '@drone/shared';
import { DeliverableThumb } from '@/components/DeliverableThumb';
import { DeliverableViewer } from '@/components/DeliverableViewer';

interface Props {
  deliverables: Deliverable[];
  taskId?: string;
  taskTitle?: string;
  /** 当前操作人（标注作者），如 发布方 / 飞手 */
  currentUser?: string;
  /** 发布方在"待验收"时可逐件验收 */
  canReview?: boolean;
  /** 任务已交付/已完成，允许标注 */
  canAnnotate?: boolean;
  /** 飞手在"已退回"时可重新提交版本 */
  canResubmit?: boolean;
  reviewing?: boolean;
  onAccept?: (deliverableId: string) => void;
  onReject?: (deliverableId: string) => void;
  onResubmit?: (deliverableId: string) => void;
  /** 标注/版本变更后回传，便于父级同步列表 */
  onChange?: (d: Deliverable) => void;
}

const STATUS_TONE: Record<DeliverableStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  accepted: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

export function DeliverableGallery({
  deliverables,
  taskId,
  taskTitle,
  currentUser,
  canReview,
  canAnnotate,
  canResubmit,
  reviewing,
  onAccept,
  onReject,
  onResubmit,
  onChange,
}: Props) {
  const [selected, setSelected] = useState<Deliverable | null>(null);
  if (!deliverables || deliverables.length === 0) return null;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {deliverables.map((d) => (
          <div key={d.id} className="overflow-hidden rounded-lg border border-ink-100 bg-white">
            <button type="button" className="block w-full text-left" onClick={() => setSelected(d)}>
              <div className="flex h-24 items-center justify-center bg-ink-50">
                <DeliverableThumb type={d.type} seed={d.id} size={96} />
              </div>
              <div className="p-2">
                <div className="truncate text-sm font-medium text-ink-900">{d.title}</div>
                <div className="mt-0.5 flex items-center justify-between gap-1">
                  <span className="truncate text-xs text-ink-500">{DELIVERABLE_LABELS[d.type]}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {d.annotations && d.annotations.length > 0 && (
                      <span className="rounded-full bg-ink-100 px-1 text-[9px] text-ink-500">🏷️{d.annotations.length}</span>
                    )}
                    {d.versions && d.versions.length > 0 && (
                      <span className="rounded-full bg-ink-100 px-1 text-[9px] text-ink-500">🗂️v{d.versions.length}</span>
                    )}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${STATUS_TONE[d.status]}`}>
                    {DELIVERABLE_STATUS_LABELS[d.status]}
                  </span>
                </div>
              </div>
            </button>
            {canReview && d.status === 'pending' && (
              <div className="flex gap-1 border-t border-ink-100 p-1.5">
                <button className="btn-primary flex-1 py-1 text-xs" disabled={reviewing} onClick={() => onAccept?.(d.id)}>
                  验收
                </button>
                <button className="btn-outline flex-1 py-1 text-xs" disabled={reviewing} onClick={() => onReject?.(d.id)}>
                  退回
                </button>
              </div>
            )}
            {canResubmit && d.status === 'rejected' && (
              <div className="border-t border-ink-100 p-1.5">
                <button className="btn-outline w-full py-1 text-xs" onClick={() => onResubmit?.(d.id)}>
                  ↻ 重新提交版本
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {selected && (
        <DeliverableViewer
          deliverable={selected}
          taskId={taskId}
          taskTitle={taskTitle}
          currentUser={currentUser}
          canAnnotate={canAnnotate}
          onChange={(nd) => {
            setSelected(nd);
            onChange?.(nd);
          }}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
