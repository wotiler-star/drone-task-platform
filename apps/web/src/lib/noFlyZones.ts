import type { LatLng, NoFlyZone } from '@drone/shared';
import { NO_FLY_ZONE_TYPE_LABEL, seedNoFlyZones } from '@drone/shared';
import { haversine } from './geo';

/**
 * 禁飞区（空域限制区）库（复刻竞品"合规与空域管理"特色能力）。
 *
 * 数据来源：packages/shared 的 seedNoFlyZones（与后端 PostGIS 种子一致），
 * 同时兼容"圆"与"多边形"两种表达：
 *  - 圆（center + radiusMeters）：降级 / 回退地理计算；
 *  - 多边形（geometry，GeoJSON Polygon coordinates）：后端 PostGIS 存储与地图渲染。
 * 后端接入真实无人机云（UOM）/ 公安空域数据后，前端经 /no-fly-zones 接口拿到多边形并渲染。
 */

// 向后兼容：原本地导出的 NoFlyZone 类型与标签现由 shared 提供
export type { NoFlyZone } from '@drone/shared';
export { NO_FLY_ZONE_TYPE_LABEL } from '@drone/shared';
export type { NoFlyZoneType, NoFlyZoneLevel } from '@drone/shared';

/** 演示禁飞区种子（与后端共享同一份；后端会写入 PostGIS 多边形） */
export const noFlyZones: NoFlyZone[] = seedNoFlyZones;

/** 射线法点是否在多边形内（ring 为 GeoJSON 外环 [lng,lat][]） */
export function pointInPolygon(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** 多边形几何质心（用于地图标注定位） */
export function centroidOf(geometry: number[][][]): LatLng {
  const ring = geometry[0] ?? [];
  if (!ring.length) return { lat: 0, lng: 0 };
  let sLat = 0;
  let sLng = 0;
  for (const [lng, lat] of ring) {
    sLat += lat;
    sLng += lng;
  }
  return { lat: sLat / ring.length, lng: sLng / ring.length };
}

/** 禁飞区近似外接圆心（圆用自身中心，多边形用环顶点均值） */
function zoneCentroid(z: NoFlyZone): LatLng {
  if (z.center) return z.center;
  return centroidOf(z.geometry ?? [[]]);
}

/** 禁飞区近似外接圆半径（圆用 radiusMeters，多边形用质心到最远顶点距离） */
function zoneMaxDist(z: NoFlyZone): number {
  if (z.radiusMeters != null) return z.radiusMeters;
  if (z.geometry?.[0]?.length) {
    const c = zoneCentroid(z);
    let m = 0;
    for (const [lng, lat] of z.geometry[0]) m = Math.max(m, haversine(c, { lat, lng }));
    return m;
  }
  return 0;
}

/** 返回与给定任务范围相交（或邻近）的禁飞区，按距中心距离升序 */
export function getNoFlyZonesNear(center: LatLng, radiusMeters = 0, zones: NoFlyZone[] = noFlyZones): NoFlyZone[] {
  return zones
    .map((z) => ({ z, d: haversine(center, zoneCentroid(z)) }))
    .filter(({ z, d }) => d <= zoneMaxDist(z) + radiusMeters)
    .sort((a, b) => a.d - b.d)
    .map((x) => x.z);
}

/** 任务范围是否侵入某禁飞区（圆：范围叠加；多边形：中心在内 / 顶点在内 / 任务圆边界与多边形相交） */
export function zoneIntersectsTask(center: LatLng, radiusMeters: number, zone: NoFlyZone): boolean {
  if (zone.center && zone.radiusMeters != null) {
    return haversine(center, zone.center) <= zone.radiusMeters + radiusMeters;
  }
  if (zone.geometry?.[0]?.length) {
    const ring = zone.geometry[0];
    if (pointInPolygon(center.lng, center.lat, ring)) return true;
    for (const [lng, lat] of ring) {
      if (haversine(center, { lat, lng }) <= radiusMeters) return true;
    }
    const N = 48;
    const dLat = radiusMeters / 111320;
    const dLng = radiusMeters / (111320 * Math.cos((center.lat * Math.PI) / 180));
    for (let i = 0; i < N; i++) {
      const t = (i / N) * 2 * Math.PI;
      const p = { lat: center.lat + dLat * Math.sin(t), lng: center.lng + dLng * Math.cos(t) };
      if (pointInPolygon(p.lng, p.lat, ring)) return true;
    }
    return false;
  }
  return false;
}

/** 任务范围是否侵入任意禁飞区 */
export function taskViolatesAnyZone(center: LatLng, radiusMeters: number, zones: NoFlyZone[] = noFlyZones): NoFlyZone[] {
  return zones.filter((z) => zoneIntersectsTask(center, radiusMeters, z));
}
