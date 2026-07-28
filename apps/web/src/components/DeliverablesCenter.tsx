'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { DeliverableType } from '@drone/shared';
import { DELIVERABLE_LABELS } from '@/lib/format';
import { DELIVERABLE_STATUS_LABELS } from '@drone/shared';
import { getDeliverables, DEMO_POSTER_ID, DEMO_PILOT_ID, type DeliverableAsset } from '@/lib/data';
import { DeliverableThumb } from '@/components/DeliverableThumb';
import { DeliverableViewer } from '@/components/DeliverableViewer';

const ALL_TYPES: DeliverableType[] = ['orthomosaic', 'pointcloud', 'mesh', 'thermal', 'video', 'report'];

const STATUS_TONE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  accepted: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

export function DeliverablesCenter() {
  const [role, setRole] = useState<'poster' | 'pilot'>('poster');
  const [typeFilter, setTypeFilter] = useState<DeliverableType | 'all'>('all');
  const [assets, setAssets] = useState<DeliverableAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<DeliverableAsset | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const params = role === 'poster' ? { posterId: DEMO_POSTER_ID } : { pilotId: DEMO_PILOT_ID };
    getDeliverables(params).then((res) => {
      if (alive) {
        setAssets(res);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [role]);

  const filtered = useMemo(
    () => (typeFilter === 'all' ? assets : assets.filter((a) => a.deliverable.type === typeFilter)),
    [assets, typeFilter],
  );

  // 标注/版本变更后，同步刷新列表与当前选中项（演示模式直接改写 mockTasks，重开即持久）
  function handleAssetChange(nd: (typeof assets)[number]['deliverable']) {
    setAssets((prev) =>
      prev.map((a) => (a.deliverable.id === nd.id ? { ...a, deliverable: nd } : a)),
    );
    setSelected((s) => (s && s.deliverable.id === nd.id ? { ...s, deliverable: nd } : s));
  }

  return (
    <div className="section">
      <div className="container-page">
        <h1 className="text-2xl font-bold text-ink-900">🗂️ 成果中心</h1>
        <p className="mt-1 text-sm text-ink-500">我的数据资产：跨订单汇总所有已交付成果，点击在线预览（影像 / 热成像 / 3D 模型 / 点云 / 报告）。</p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-ink-200 p-0.5 text-xs">
            {(['poster', 'pilot'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`rounded-md px-3 py-1 font-medium ${role === r ? 'bg-brand-500 text-white' : 'text-ink-500'}`}
              >
                {r === 'poster' ? '我是发布方' : '我是飞手'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setTypeFilter('all')}
              className={`rounded-full px-3 py-1 text-xs ${typeFilter === 'all' ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-600'}`}
            >
              全部
            </button>
            {ALL_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`rounded-full px-3 py-1 text-xs ${typeFilter === t ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-600'}`}
              >
                {DELIVERABLE_LABELS[t]}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-ink-400">{loading ? '加载中…' : `共 ${filtered.length} 项`}</span>
        </div>

        {loading ? (
          <div className="mt-10 text-center text-sm text-ink-400">加载中…</div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 rounded-lg border border-dashed border-ink-200 p-10 text-center text-sm text-ink-400">
            暂无交付成果。完成一单履约后，成果将自动汇聚到这里。
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((a) => (
              <button
                key={a.deliverable.id}
                onClick={() => setSelected(a)}
                className="overflow-hidden rounded-lg border border-ink-100 bg-white text-left transition hover:shadow-md"
              >
                <div className="flex h-28 items-center justify-center bg-ink-50">
                  <DeliverableThumb type={a.deliverable.type} seed={a.deliverable.id} size={112} />
                </div>
                <div className="p-3">
                  <div className="truncate text-sm font-medium text-ink-900">{a.deliverable.title}</div>
                  <div className="mt-0.5 truncate text-xs text-ink-500">
                    {DELIVERABLE_LABELS[a.deliverable.type]} · <Link href={`/tasks/${a.taskId}`} className="hover:text-brand-600" onClick={(e) => e.stopPropagation()}>{a.taskTitle}</Link>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${STATUS_TONE[a.deliverable.status]}`}>
                      {DELIVERABLE_STATUS_LABELS[a.deliverable.status]}
                    </span>
                    <span className="text-[10px] text-ink-400">{a.deliverable.note ? '含备注' : ''}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <DeliverableViewer
          deliverable={selected.deliverable}
          taskId={selected.taskId}
          taskTitle={selected.taskTitle}
          currentUser={role === 'poster' ? '发布方' : '飞手'}
          canAnnotate={['accepted', 'pending', 'rejected'].includes(selected.deliverable.status)}
          onChange={handleAssetChange}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
