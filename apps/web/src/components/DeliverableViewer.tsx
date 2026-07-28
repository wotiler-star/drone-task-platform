'use client';

import { useEffect, useRef, useState } from 'react';
import type { Deliverable, DeliverableType, Annotation } from '@drone/shared';
import { DELIVERABLE_LABELS } from '@/lib/format';
import { DELIVERABLE_STATUS_LABELS } from '@drone/shared';
import {
  drawOrthomosaic,
  drawThermal,
  drawTerrain,
  drawPointCloud,
  drawVideoThumb,
} from '@/lib/deliverablePreview';
import { addAnnotation } from '@/lib/data';

interface ViewerProps {
  deliverable: Deliverable;
  taskId?: string;
  taskTitle?: string;
  /** 当前操作人（标注作者），如 发布方 / 飞手 */
  currentUser?: string;
  /** 是否允许标注（通常任务已交付/已完成） */
  canAnnotate?: boolean;
  /** 标注/版本变更后回传，便于父级同步列表 */
  onChange?: (d: Deliverable) => void;
  onClose: () => void;
}

const ANNOTATABLE = new Set<DeliverableType>(['orthomosaic', 'thermal', 'report', 'mesh', 'pointcloud']);

/** 可拖拽旋转的 3D 模型/点云画布，支持在模型表面落标注（标注记录落点时的相机视角 view） */
function RotatableModel({
  type,
  seed,
  annotations = [],
  active,
  readOnly,
  rot,
  onRot,
  onFocus,
  focusedId,
  onAdd,
  onToggle,
}: {
  type: 'mesh' | 'pointcloud';
  seed: string;
  annotations?: Annotation[];
  active?: boolean;
  readOnly?: boolean;
  rot: { x: number; y: number };
  onRot: (r: { x: number; y: number }) => void;
  onFocus?: (id: string | null) => void;
  focusedId?: string | null;
  onAdd: (x: number, y: number, view: { rx: number; ry: number }) => void;
  onToggle: (id: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const w = 600;
    const h = 380;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, w, h);
    if (type === 'mesh') drawTerrain(ctx, w, h, seed, rot.x, rot.y, { wire: false });
    else drawPointCloud(ctx, w, h, seed, rot.x, rot.y);
  }, [type, seed, rot]);

  function onDown(e: React.PointerEvent) {
    if (active) return; // 标注模式下不旋转，点击用于落点
    onFocus?.(null); // 手动旋转时清除聚焦高亮（不再对齐任一标注）
    drag.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    if (active || !drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = { x: e.clientX, y: e.clientY };
    onRot({ x: Math.max(-1.3, Math.min(1.3, rot.x + dy * 0.01)), y: rot.y + dx * 0.01 });
  }
  function onUp(e: React.PointerEvent) {
    drag.current = null;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
  }
  function onCanvasClick(e: React.MouseEvent) {
    if (!active) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Number(((e.clientX - r.left) / r.width).toFixed(3));
    const y = Number(((e.clientY - r.top) / r.height).toFixed(3));
    onAdd(x, y, { rx: Number(rot.x.toFixed(3)), ry: Number(rot.y.toFixed(3)) });
  }

  return (
    <div className="relative">
      <canvas
        ref={ref}
        style={{ width: '100%', maxWidth: 600, height: 380, touchAction: 'none', cursor: active ? 'crosshair' : 'grab' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
        onClick={onCanvasClick}
      />
      {/* 3D 标注标记层：视角匹配时高亮，偏离时淡化；点击淡化标记或 🎯 按钮可旋转回该标注记录的视角 */}
      {annotations.map((a, i) => {
        const aligned = !a.view || (Math.abs(a.view.rx - rot.x) < 0.12 && Math.abs(a.view.ry - rot.y) < 0.12);
        return (
          <div key={a.id} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%` }}>
            <div className="flex flex-col items-center gap-1">
              <button
                title={aligned ? `${a.author}：${a.text}` : `${a.author}：${a.text}（点击旋转到对应视角查看）`}
                onClick={(e) => {
                  e.stopPropagation();
                  onFocus?.(a.id);
                  if (!aligned) {
                    if (a.view) onRot({ x: a.view.rx, y: a.view.ry });
                    return;
                  }
                  if (readOnly) return;
                  onToggle(a.id);
                }}
                className={`pointer-events-auto grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold text-white shadow ${a.resolved ? 'bg-green-500' : 'bg-brand-600'} ${aligned ? '' : 'opacity-40'} ${focusedId === a.id ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-[#0b1220]' : ''}`}
              >
                {a.resolved ? '✓' : i + 1}
              </button>
              {a.view && !aligned && (
                <button
                  title="旋转到该标注记录的拍摄视角"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFocus?.(a.id);
                    if (a.view) onRot({ x: a.view.rx, y: a.view.ry });
                  }}
                  className="pointer-events-auto rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow hover:bg-amber-600"
                >
                  🎯 聚焦
                </button>
              )}
            </div>
          </div>
        );
      })}
      <span className="absolute bottom-2 right-3 rounded bg-black/40 px-2 py-1 text-xs text-white">🖱️ 拖拽旋转 · 🎯 点击淡化标记聚焦视角</span>
      {active && (
        <span className="absolute left-2 top-2 rounded bg-brand-600 px-2 py-1 text-xs text-white shadow">🏷️ 标注中（点击模型落点）</span>
      )}
    </div>
  );
}

function isImageUrl(u: string): boolean {
  return /\.(png|jpe?g|webp|gif|bmp|tif|tiff)(\?|$)/i.test(u);
}

/** 在线报告（程序化 HTML，演示无真实 PDF 也能阅读） */
function ReportDoc({ deliverable }: { deliverable: Deliverable }) {
  const typeLabel = DELIVERABLE_LABELS[deliverable.type];
  const bars = [0.62, 0.84, 0.47, 0.91, 0.73, 0.55];
  return (
    <article className="prose-sm max-w-none space-y-4 rounded-lg bg-white p-6 text-ink-800 shadow-inner">
      <header className="border-b border-ink-100 pb-3">
        <h3 className="text-lg font-bold text-ink-900">{deliverable.title}</h3>
        <p className="mt-1 text-xs text-ink-500">类型：{typeLabel} · 生成于 {deliverable.createdAt.slice(0, 10)}</p>
      </header>
      <section>
        <h4 className="text-sm font-semibold text-ink-900">摘要</h4>
        <p className="mt-1 text-sm leading-relaxed text-ink-700">
          本报告由飞手端自动汇总无人机航测数据生成，覆盖任务范围内的影像解译、缺陷/异常识别与量化指标，供发布方在线审阅与协作标注。
        </p>
      </section>
      <section>
        <h4 className="text-sm font-semibold text-ink-900">关键指标</h4>
        <div className="mt-2 flex items-end gap-3">
          {bars.map((v, i) => (
            <div key={i} className="flex flex-col items-center">
              <div className="w-8 rounded-t bg-brand-500" style={{ height: 12 + v * 80 }} />
              <span className="mt-1 text-[10px] text-ink-400">D{i + 1}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h4 className="text-sm font-semibold text-ink-900">发现与建议</h4>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-700">
          <li>区域 A 检测到疑似表面缺陷，建议复飞确认。</li>
          <li>热异常点集中于西北侧，与设备运行负荷相关。</li>
          <li>整体覆盖率满足交付要求，可分区域导出矢量成果。</li>
        </ul>
      </section>
      {deliverable.note && (
        <section className="rounded-md bg-ink-50 p-3 text-sm text-ink-600">备注：{deliverable.note}</section>
      )}
    </article>
  );
}

/** 标注图层：覆盖在影像/报告上，支持点击新增与标记展示；readOnly 时仅展示标记、不可切换 */
function AnnoLayer({
  annotations,
  active,
  readOnly,
  onAdd,
  onToggle,
}: {
  annotations: Annotation[];
  active?: boolean;
  readOnly?: boolean;
  onAdd: (x: number, y: number) => void;
  onToggle: (id: string) => void;
}) {
  return (
    <div
      className={`absolute inset-0 ${active ? 'cursor-crosshair' : 'pointer-events-none'}`}
      onClick={(e) => {
        if (!active) return;
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        onAdd(Number(x.toFixed(3)), Number(y.toFixed(3)));
      }}
    >
      {annotations.map((a, i) => (
        <div key={a.id} className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%` }}>
          <button
            title={`${a.author}：${a.text}`}
            onClick={(e) => {
              e.stopPropagation();
              if (readOnly) return;
              onToggle(a.id);
            }}
            className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold text-white shadow ${a.resolved ? 'bg-green-500' : 'bg-brand-600'}`}
          >
            {a.resolved ? '✓' : i + 1}
          </button>
        </div>
      ))}
    </div>
  );
}

export function DeliverableViewer({ deliverable, taskId, taskTitle, currentUser, canAnnotate, onChange, onClose }: ViewerProps) {
  const [d, setD] = useState<Deliverable>(deliverable);
  const [bigRef, setBigRef] = useState<HTMLCanvasElement | null>(null);
  const [annMode, setAnnMode] = useState(false);
  const [viewVersion, setViewVersion] = useState<number | null>(null);
  const type: DeliverableType = d.type;
  const annotatable = ANNOTATABLE.has(type);
  const seed = viewVersion != null && d.versions?.[viewVersion] ? d.versions[viewVersion].id : d.id;
  // 3D 模型/点云相机姿态（受控）：由 RotatableModel 与标注列表共享，便于"聚焦旋转到该视角"
  const defaultRot = { x: type === 'mesh' ? -0.5 : type === 'pointcloud' ? -0.4 : 0, y: 0.5 };
  const [rot, setRot] = useState<{ x: number; y: number }>(defaultRot);
  // 当前聚焦的标注（聚焦时列表项与 3D 标记高亮联动）
  const [focusedAnnoId, setFocusedAnnoId] = useState<string | null>(null);
  // 带 view 姿态的 3D 标注，用于"逐个对齐"
  const viewAnnos = (d.annotations ?? []).filter((a) => a.view);
  const focusAnno = (a: Annotation) => {
    if (a.view) setRot({ x: a.view.rx, y: a.view.ry });
    setFocusedAnnoId(a.id);
  };
  const resetView = () => {
    setRot(defaultRot);
    setFocusedAnnoId(null);
  };
  const focusNext = () => {
    if (viewAnnos.length === 0) return;
    const idx = viewAnnos.findIndex((a) => a.id === focusedAnnoId);
    focusAnno(viewAnnos[(idx + 1) % viewAnnos.length]);
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const canvas = bigRef;
    if (!canvas) return;
    if (type !== 'orthomosaic' && type !== 'thermal' && type !== 'video') return;
    const w = 600;
    const h = type === 'video' ? 340 : 380;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (type === 'orthomosaic') drawOrthomosaic(ctx, w, h, seed);
    else if (type === 'thermal') drawThermal(ctx, w, h, seed);
    else if (type === 'video') drawVideoThumb(ctx, w, h);
  }, [bigRef, type, seed]);

  async function handleAddAnnotation(x: number, y: number, view?: { rx: number; ry: number }) {
    const text = window.prompt('标注内容（如：此处热斑异常，请复核）');
    if (!text || !taskId) return;
    try {
      const t = await addAnnotation(taskId, d.id, { text, x, y, author: currentUser ?? '我', view });
      const nd = t.deliverables?.find((z) => z.id === d.id) ?? d;
      setD(nd);
      onChange?.(nd);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : '标注失败');
    }
  }

  function toggleResolve(id: string) {
    const nd: Deliverable = {
      ...d,
      annotations: (d.annotations ?? []).map((a) => (a.id === id ? { ...a, resolved: !a.resolved } : a)),
    };
    setD(nd);
    onChange?.(nd);
  }
  function deleteAnno(id: string) {
    const nd: Deliverable = { ...d, annotations: (d.annotations ?? []).filter((a) => a.id !== id) };
    setD(nd);
    onChange?.(nd);
  }

  const annotations = d.annotations ?? [];
  // 版本间差异：被对比版本的创建时间之后的标注，即"该版本之后新增"的标注
  const comparedVersion = viewVersion != null ? d.versions?.[viewVersion] : undefined;
  const newSinceCompared = comparedVersion ? annotations.filter((a) => a.createdAt > comparedVersion.createdAt) : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-ink-50 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="chip">{DELIVERABLE_LABELS[type]}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  d.status === 'accepted'
                    ? 'bg-green-100 text-green-700'
                    : d.status === 'rejected'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-700'
                }`}
              >
                {DELIVERABLE_STATUS_LABELS[d.status]}
              </span>
              {annotations.length > 0 && (
                <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs text-ink-500">🏷️ {annotations.length} 标注</span>
              )}
              {d.versions && d.versions.length > 0 && (
                <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs text-ink-500">🗂️ v{d.versions.length}</span>
              )}
            </div>
            <h3 className="mt-1 text-lg font-bold text-ink-900">{d.title}</h3>
            {taskTitle && <p className="text-xs text-ink-500">所属任务：{taskTitle}</p>}
          </div>
          <button className="rounded-md px-2 py-1 text-ink-400 hover:bg-ink-100" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        {/* 版本时间线 */}
        {d.versions && d.versions.length > 0 && (
          <div className="mt-3 rounded-lg bg-white p-3">
            <div className="text-xs font-semibold text-ink-700">版本历史（{d.versions.length}）</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                onClick={() => setViewVersion(null)}
                className={`rounded-full px-2.5 py-1 text-xs ${viewVersion == null ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-600'}`}
              >
                当前
              </button>
              {d.versions.map((v, i) => (
                <button
                  key={v.id}
                  onClick={() => setViewVersion(i)}
                  className={`rounded-full px-2.5 py-1 text-xs ${viewVersion === i ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-600'}`}
                >
                  v{i + 1}
                  {v.status === 'rejected' ? ' · 退回' : ''}
                </button>
              ))}
            </div>
            {viewVersion != null && d.versions[viewVersion] && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <span className="font-semibold">对比模式</span>
                <span>
                  当前版本 vs v{viewVersion + 1}（{d.versions[viewVersion].status === 'rejected' ? '退回' : d.versions[viewVersion].note ?? '历史版本'}）· 当前较该版本
                  <b className="mx-0.5">{newSinceCompared.length}</b>条标注为新增（下方高亮）
                </span>
                <button className="ml-auto rounded bg-amber-200 px-2 py-0.5 text-amber-900 hover:bg-amber-300" onClick={() => setViewVersion(null)}>
                  退出对比
                </button>
              </div>
            )}
          </div>
        )}

        {/* 标注工具条 */}
        {annotatable && canAnnotate && (
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={() => setAnnMode((v) => !v)}
              className={`btn-outline px-3 py-1 text-xs ${annMode ? 'ring-2 ring-brand-400' : ''}`}
            >
              {annMode ? '✓ 标注中（点击画面）' : '🏷️ 添加标注'}
            </button>
            <span className="text-xs text-ink-400">在画面上点击即可标注；编号标记可点击切换"已解决"。</span>
          </div>
        )}

        <div className="mt-3">
          {type === 'orthomosaic' && (
            <div className="relative inline-block w-full" style={{ maxWidth: 600 }}>
              <canvas ref={setBigRef} style={{ width: '100%', maxWidth: 600, height: 380, display: 'block' }} />
              {annotatable && (
                <AnnoLayer annotations={annotations} active={canAnnotate && annMode} readOnly={!canAnnotate} onAdd={handleAddAnnotation} onToggle={toggleResolve} />
              )}
            </div>
          )}
          {type === 'thermal' && (
            <div className="relative inline-block w-full" style={{ maxWidth: 600 }}>
              <canvas ref={setBigRef} style={{ width: '100%', maxWidth: 600, height: 380, display: 'block' }} />
              {annotatable && (
                <AnnoLayer annotations={annotations} active={canAnnotate && annMode} readOnly={!canAnnotate} onAdd={handleAddAnnotation} onToggle={toggleResolve} />
              )}
            </div>
          )}
          {type === 'video' && (
            <div>
              {isImageUrl(d.url) ? (
                <img src={d.url} alt={d.title} className="w-full rounded-lg" />
              ) : (
                <video controls src={d.url} className="w-full rounded-lg" style={{ display: d.url ? 'block' : 'none' }}>
                  <canvas ref={setBigRef} style={{ width: '100%', maxWidth: 600, height: 340 }} />
                </video>
              )}
              {!d.url && <p className="mt-2 text-center text-xs text-ink-400">（演示视频占位，接入真实资源后将在此播放）</p>}
            </div>
          )}
          {(type === 'mesh' || type === 'pointcloud') && (
            <div>
              {/* 视角工具条：重置视角 / 逐个对齐到 3D 标注记录的拍摄视角 */}
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-xs text-ink-400">视角</span>
                <button className="btn-outline px-2.5 py-1 text-xs" onClick={resetView} title="回到默认视角">
                  ↺ 重置视角
                </button>
                {viewAnnos.length > 0 && (
                  <button className="btn-outline px-2.5 py-1 text-xs" onClick={focusNext} title="依次旋转到下一个 3D 标注的视角">
                    🎯 下一个标注（{viewAnnos.length}）
                  </button>
                )}
                <span className="text-xs text-ink-400">点击淡化标记或列表 🎯 可旋转到对应视角</span>
              </div>
              <RotatableModel
                type={type}
                seed={d.id}
                annotations={annotations}
                active={canAnnotate && annMode}
                readOnly={!canAnnotate}
                rot={rot}
                onRot={setRot}
                onFocus={setFocusedAnnoId}
                focusedId={focusedAnnoId}
                onAdd={handleAddAnnotation}
                onToggle={toggleResolve}
              />
            </div>
          )}
          {type === 'report' && (
            <div className="relative">
              <ReportDoc deliverable={d} />
              {annotatable && (
                <AnnoLayer annotations={annotations} active={canAnnotate && annMode} readOnly={!canAnnotate} onAdd={handleAddAnnotation} onToggle={toggleResolve} />
              )}
            </div>
          )}
        </div>

        {/* 标注列表：有标注即展示；可编辑仅当 canAnnotate；对比模式下高亮"新增"标注 */}
        {annotatable && annotations.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-lg bg-white p-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-ink-700">
                协作标注（{annotations.length}）· 已解决 {annotations.filter((x) => x.resolved).length}
                {comparedVersion && <span className="ml-1 text-amber-700">· 高亮=较 v{(viewVersion ?? 0) + 1} 新增</span>}
              </div>
              {!canAnnotate && <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] text-ink-400">只读</span>}
            </div>
            {annotations.map((a) => {
              const isNew = newSinceCompared.includes(a);
              const isFocused = focusedAnnoId === a.id;
              return (
                <div
                  key={a.id}
                  className={`flex items-start justify-between gap-2 rounded-md border border-ink-100 p-2 ${isNew ? 'border-l-2 border-l-amber-400 bg-amber-50/50' : ''} ${isFocused ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm text-ink-800">
                      <span
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${a.author.includes('飞手') ? 'bg-sky-500' : 'bg-amber-500'}`}
                        aria-hidden
                      />
                      <span className={a.resolved ? 'text-ink-500 line-through' : ''}>{a.text}</span>
                      {isNew && <span className="rounded bg-amber-400 px-1 text-[9px] font-semibold text-white">新</span>}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-400">
                      {a.author} · {a.createdAt.slice(0, 10)} · ({Math.round(a.x * 100)},{Math.round(a.y * 100)})
                      {a.view && ' · 3D'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {a.view && (
                      <button
                        className="text-xs text-amber-600"
                        onClick={() => focusAnno(a)}
                        title="旋转到该标注记录的拍摄视角"
                      >
                        🎯 聚焦视角
                      </button>
                    )}
                    {canAnnotate && (
                      <>
                        <button className="text-xs text-brand-600" onClick={() => toggleResolve(a.id)}>
                          {a.resolved ? '撤销' : '解决'}
                        </button>
                        <button className="text-xs text-red-600" onClick={() => deleteAnno(a.id)}>
                          删除
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {d.note && type !== 'report' && (
          <p className="mt-3 rounded-md bg-white px-3 py-2 text-sm text-ink-600">备注：{d.note}</p>
        )}

        <div className="mt-4 flex items-center justify-between">
          <a href={d.url} target="_blank" rel="noreferrer" className="text-sm text-brand-600 hover:underline">
            查看 / 下载原始资源 ↗
          </a>
          <button className="btn-outline px-4 py-1.5 text-sm" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
