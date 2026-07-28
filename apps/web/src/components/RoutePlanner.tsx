'use client';

import { useState } from 'react';
import type { LatLng } from '@/lib/geo';
import { formatRadius } from '@/lib/geo';
import { MapView } from '@/components/MapView';
import type { NoFlyZone } from '@/lib/noFlyZones';
import { routeDistance, routeViolations, pointInNoFlyZone } from '@/lib/route';

interface RoutePlannerProps {
  center: LatLng;
  radiusMeters?: number;
  /** 附近禁飞区（用于航线合规校验） */
  noFlyZones: NoFlyZone[];
}

/**
 * 航线规划器（复刻竞品"自动巡检航线 / 航线规划"特色能力）。
 *  - 点击地图追加航点，实时绘制橙色航线与编号；
 *  - 自动计算总航程，并对每段航线采样检测是否侵入禁飞区；
 *  - 提供"撤销上一点 / 清空"，以及合规性提示。
 */
export function RoutePlanner({ center, radiusMeters, noFlyZones }: RoutePlannerProps) {
  const [path, setPath] = useState<LatLng[]>([]);
  const dist = routeDistance(path);
  const violations = routeViolations(path, noFlyZones);
  const clear = violations.length === 0;

  return (
    <div className="space-y-3">
      <MapView
        center={center}
        radiusMeters={radiusMeters}
        noFlyZones={noFlyZones}
        flightPath={path}
        editableRoute
        onRouteChange={setPath}
        title="航线规划"
        height={380}
      />

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-ink-700">
          🛫 航点 <span className="font-semibold text-brand-600">{path.length}</span>
        </span>
        <span className="text-sm text-ink-700">
          📏 总航程 <span className="font-semibold text-brand-600">{formatRadius(dist)}</span>
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className="btn-ghost px-3 py-1.5 text-xs"
            onClick={() => setPath((p) => p.slice(0, -1))}
            disabled={path.length === 0}
          >
            ↩ 撤销上一点
          </button>
          <button
            type="button"
            className="btn-ghost px-3 py-1.5 text-xs"
            onClick={() => setPath([])}
            disabled={path.length === 0}
          >
            🗑 清空航线
          </button>
        </div>
      </div>

      {path.length >= 2 && !clear && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          ⚠️ 航线侵入禁飞区：{violations.map((z) => z.name).join('、')}。请调整航点避开红色范围。
        </div>
      )}
      {path.length >= 2 && clear && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          ✅ 当前航线未侵入附近禁飞区，符合空域合规要求。
        </div>
      )}
      {path.length < 2 && (
        <div className="text-xs text-ink-500">
          💡 在地图上依次点击至少 2 个点即可生成航线；系统会实时校验是否进入红色禁飞区。
        </div>
      )}

      {path.length > 0 && (
        <ol className="space-y-1 text-xs text-ink-500">
          {path.map((p, i) => {
            const bad = noFlyZones.filter((z) => pointInNoFlyZone(p, z));
            return (
              <li key={i} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-orange-100 font-semibold text-orange-600">{i + 1}</span>
                {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                {bad.length > 0 && (
                  <span className="text-red-500">· 位于「{bad.map((z) => z.name).join('、')}」内</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
