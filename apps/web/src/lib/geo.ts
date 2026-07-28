/** 地理工具：用于"附近飞手"空间查询与半径展示（与 PostGIS 的 ST_Distance 算法一致） */

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6371000; // 地球平均半径（米）

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** 两点间球面距离（米），Haversine 公式 */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** 将米格式化为友好的中文距离（"3.0 公里" / "800 米"） */
export function formatRadius(meters?: number): string {
  if (!meters || meters <= 0) return '—';
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${km % 1 === 0 ? km.toFixed(0) : km.toFixed(1)} 公里`;
  }
  return `${meters} 米`;
}
