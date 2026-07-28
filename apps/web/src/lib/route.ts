import type { LatLng } from './geo';
import { haversine } from './geo';
import type { NoFlyZone } from './noFlyZones';
import { pointInPolygon } from './noFlyZones';

/**
 * 航线（飞行路径）计算工具（复刻竞品"航线规划 / 自动巡检航线"特色能力）。
 * 航点序列按米精确计算，与地图半径圈、禁飞区用同一 Haversine 算法口径。
 */

/** 航线总航程（米）：航点间球面距离之和 */
export function routeDistance(path: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += haversine(path[i - 1], path[i]);
  }
  return total;
}

/** 单点是否落入某禁飞区（圆或多边形） */
export function pointInNoFlyZone(pt: LatLng, zone: NoFlyZone): boolean {
  if (zone.center && zone.radiusMeters != null) {
    return haversine(pt, zone.center) <= zone.radiusMeters;
  }
  if (zone.geometry?.[0]?.length) {
    return pointInPolygon(pt.lng, pt.lat, zone.geometry[0]);
  }
  return false;
}

/**
 * 航线是否侵入禁飞区：对航点与每段航线做线性采样（约 50m 一步），
 * 任一采样点落入禁飞区即记为违规。返回被侵入的禁飞区列表（去重）。
 */
export function routeViolations(path: LatLng[], zones: NoFlyZone[]): NoFlyZone[] {
  if (path.length === 0 || zones.length === 0) return [];
  const hit = new Set<string>();
  const SAMPLES = 64;

  const check = (pt: LatLng) => {
    for (const z of zones) {
      if (pointInNoFlyZone(pt, z)) hit.add(z.id);
    }
  };

  // 航点
  path.forEach(check);

  // 航段采样
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    for (let s = 1; s < SAMPLES; s++) {
      const t = s / SAMPLES;
      check({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
    }
  }

  return zones.filter((z) => hit.has(z.id));
}
