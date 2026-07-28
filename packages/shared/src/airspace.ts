/**
 * 空域 / 禁飞区领域数据（Web 与后端共享的单一事实来源）。
 *
 * 生产环境：真实禁飞区应由民航无人机云（UOM）/ 各省市公安发布的 GeoJSON 空域数据，
 * 经后端 /no-fly-zones/ingest 接口写入 PostGIS 多边形表（见 api 的 NoFlyZonesModule）。
 * 此处为演示种子：每个禁飞区同时提供
 *  - 圆表达（center + radiusMeters）：降级与前端回退地理计算使用；
 *  - 多边形表达（geometry，GeoJSON Polygon coordinates）：PostGIS 多边形存储与地图渲染使用，
 *    由 circleToPolygon 近似生成（标注 source: 'demo-polygon'，表示需以官方数据替换）。
 */
import type { LatLng, NoFlyZone, NoFlyZoneType } from './types';

export const NO_FLY_ZONE_TYPE_LABEL: Record<NoFlyZoneType, string> = {
  airport: '机场净空保护区',
  city_center: '城市核心禁飞区',
  military: '军事管理区',
  nature_reserve: '自然保护核心区',
};

/** 由圆心 + 半径生成近似多边形（正 N 边形），用于 PostGIS 多边形存储与地图渲染 */
export function circleToPolygon(center: LatLng, radiusMeters: number, segments = 32): number[][][] {
  const coords: number[][] = [];
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * Math.cos((center.lat * Math.PI) / 180));
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * 2 * Math.PI;
    coords.push([center.lng + dLng * Math.cos(t), center.lat + dLat * Math.sin(t)]);
  }
  coords.push(coords[0]); // 闭合
  return [coords];
}

interface ZoneSeed {
  id: string;
  name: string;
  type: NoFlyZoneType;
  level: 'restricted' | 'caution';
  city: string;
  center: LatLng;
  radiusMeters: number;
  note?: string;
}

const ZONE_SEEDS: ZoneSeed[] = [
  // ===== 机场净空保护区（restricted） =====
  { id: 'nfz-szx', name: '深圳宝安国际机场净空区', type: 'airport', center: { lat: 22.6226, lng: 113.8118 }, radiusMeters: 8000, level: 'restricted', city: '深圳' },
  { id: 'nfz-pek', name: '北京首都国际机场净空区', type: 'airport', center: { lat: 40.0801, lng: 116.5846 }, radiusMeters: 12000, level: 'restricted', city: '北京' },
  { id: 'nfz-pkx', name: '北京大兴国际机场净空区', type: 'airport', center: { lat: 39.5098, lng: 116.4108 }, radiusMeters: 12000, level: 'restricted', city: '北京' },
  { id: 'nfz-ctu', name: '成都双流国际机场净空区', type: 'airport', center: { lat: 30.5785, lng: 103.9471 }, radiusMeters: 9000, level: 'restricted', city: '成都' },
  { id: 'nfz-tfu', name: '成都天府国际机场净空区', type: 'airport', center: { lat: 30.3088, lng: 104.4419 }, radiusMeters: 10000, level: 'restricted', city: '成都' },
  { id: 'nfz-sha', name: '上海虹桥国际机场净空区', type: 'airport', center: { lat: 31.1979, lng: 121.3360 }, radiusMeters: 8000, level: 'restricted', city: '上海' },
  { id: 'nfz-pvg', name: '上海浦东国际机场净空区', type: 'airport', center: { lat: 31.1434, lng: 121.8053 }, radiusMeters: 12000, level: 'restricted', city: '上海' },
  { id: 'nfz-can', name: '广州白云国际机场净空区', type: 'airport', center: { lat: 23.3924, lng: 113.2988 }, radiusMeters: 10000, level: 'restricted', city: '广州' },
  { id: 'nfz-hgh', name: '杭州萧山国际机场净空区', type: 'airport', center: { lat: 30.2295, lng: 120.4343 }, radiusMeters: 9000, level: 'restricted', city: '杭州' },
  { id: 'nfz-wuh', name: '武汉天河国际机场净空区', type: 'airport', center: { lat: 30.7840, lng: 114.2082 }, radiusMeters: 9000, level: 'restricted', city: '武汉' },
  { id: 'nfz-xiy', name: '西安咸阳国际机场净空区', type: 'airport', center: { lat: 34.2708, lng: 108.9401 }, radiusMeters: 10000, level: 'restricted', city: '西安' },
  { id: 'nfz-ckg', name: '重庆江北国际机场净空区', type: 'airport', center: { lat: 29.7192, lng: 106.6416 }, radiusMeters: 9000, level: 'restricted', city: '重庆' },
  { id: 'nfz-nkg', name: '南京禄口国际机场净空区', type: 'airport', center: { lat: 31.7420, lng: 118.8620 }, radiusMeters: 9000, level: 'restricted', city: '南京' },
  // ===== 城市核心 / 重点区域禁飞区 =====
  { id: 'nfz-bjtam', name: '北京天安门广场核心区', type: 'city_center', center: { lat: 39.9055, lng: 116.3976 }, radiusMeters: 3000, level: 'restricted', city: '北京' },
  { id: 'nfz-szfutian', name: '深圳福田 CBD 核心区', type: 'city_center', center: { lat: 22.5461, lng: 114.0254 }, radiusMeters: 2000, level: 'caution', city: '深圳' },
  { id: 'nfz-cttianfu', name: '成都天府广场核心区', type: 'city_center', center: { lat: 30.6571, lng: 104.0658 }, radiusMeters: 2500, level: 'restricted', city: '成都' },
  { id: 'nfz-shalujiazui', name: '上海陆家嘴核心区', type: 'city_center', center: { lat: 31.2397, lng: 121.4998 }, radiusMeters: 1500, level: 'caution', city: '上海' },
];

/** 演示禁飞区种子（含圆 + 多边形几何，source 标记 demo-polygon） */
export const seedNoFlyZones: NoFlyZone[] = ZONE_SEEDS.map((z) => ({
  id: z.id,
  name: z.name,
  type: z.type,
  level: z.level,
  city: z.city,
  note: z.note,
  source: 'demo-polygon',
  center: z.center,
  radiusMeters: z.radiusMeters,
  geometry: circleToPolygon(z.center, z.radiusMeters),
  updatedAt: new Date().toISOString(),
}));
