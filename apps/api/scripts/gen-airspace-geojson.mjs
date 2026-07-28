/**
 * 生成示例空域数据源 airspace.geojson（GeoJSON FeatureCollection）。
 * 该文件模拟"无人机云 / 公安发布的禁飞区数据"外部源格式，
 * 可通过 POST /no-fly-zones/ingest 的 url 字段或一个 GeoJSON 文件接入后端 PostGIS。
 *
 * 运行：node scripts/gen-airspace-geojson.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ZONE_SEEDS = [
  { id: 'nfz-szx', name: '深圳宝安国际机场净空区', type: 'airport', level: 'restricted', city: '深圳', lat: 22.6226, lng: 113.8118, radiusMeters: 8000 },
  { id: 'nfz-pek', name: '北京首都国际机场净空区', type: 'airport', level: 'restricted', city: '北京', lat: 40.0801, lng: 116.5846, radiusMeters: 12000 },
  { id: 'nfz-pkx', name: '北京大兴国际机场净空区', type: 'airport', level: 'restricted', city: '北京', lat: 39.5098, lng: 116.4108, radiusMeters: 12000 },
  { id: 'nfz-ctu', name: '成都双流国际机场净空区', type: 'airport', level: 'restricted', city: '成都', lat: 30.5785, lng: 103.9471, radiusMeters: 9000 },
  { id: 'nfz-tfu', name: '成都天府国际机场净空区', type: 'airport', level: 'restricted', city: '成都', lat: 30.3088, lng: 104.4419, radiusMeters: 10000 },
  { id: 'nfz-sha', name: '上海虹桥国际机场净空区', type: 'airport', level: 'restricted', city: '上海', lat: 31.1979, lng: 121.3360, radiusMeters: 8000 },
  { id: 'nfz-pvg', name: '上海浦东国际机场净空区', type: 'airport', level: 'restricted', city: '上海', lat: 31.1434, lng: 121.8053, radiusMeters: 12000 },
  { id: 'nfz-can', name: '广州白云国际机场净空区', type: 'airport', level: 'restricted', city: '广州', lat: 23.3924, lng: 113.2988, radiusMeters: 10000 },
  { id: 'nfz-hgh', name: '杭州萧山国际机场净空区', type: 'airport', level: 'restricted', city: '杭州', lat: 30.2295, lng: 120.4343, radiusMeters: 9000 },
  { id: 'nfz-wuh', name: '武汉天河国际机场净空区', type: 'airport', level: 'restricted', city: '武汉', lat: 30.7840, lng: 114.2082, radiusMeters: 9000 },
  { id: 'nfz-xiy', name: '西安咸阳国际机场净空区', type: 'airport', level: 'restricted', city: '西安', lat: 34.2708, lng: 108.9401, radiusMeters: 10000 },
  { id: 'nfz-ckg', name: '重庆江北国际机场净空区', type: 'airport', level: 'restricted', city: '重庆', lat: 29.7192, lng: 106.6416, radiusMeters: 9000 },
  { id: 'nfz-nkg', name: '南京禄口国际机场净空区', type: 'airport', level: 'restricted', city: '南京', lat: 31.7420, lng: 118.8620, radiusMeters: 9000 },
  { id: 'nfz-bjtam', name: '北京天安门广场核心区', type: 'city_center', level: 'restricted', city: '北京', lat: 39.9055, lng: 116.3976, radiusMeters: 3000 },
  { id: 'nfz-szfutian', name: '深圳福田 CBD 核心区', type: 'city_center', level: 'caution', city: '深圳', lat: 22.5461, lng: 114.0254, radiusMeters: 2000 },
  { id: 'nfz-cttianfu', name: '成都天府广场核心区', type: 'city_center', level: 'restricted', city: '成都', lat: 30.6571, lng: 104.0658, radiusMeters: 2500 },
  { id: 'nfz-shalujiazui', name: '上海陆家嘴核心区', type: 'city_center', level: 'caution', city: '上海', lat: 31.2397, lng: 121.4998, radiusMeters: 1500 },
];

function circleToPolygon(lat, lng, radiusMeters, segments = 32) {
  const coords = [];
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * 2 * Math.PI;
    coords.push([+(lng + dLng * Math.cos(t)).toFixed(6), +(lat + dLat * Math.sin(t)).toFixed(6)]);
  }
  coords.push(coords[0]);
  return [coords];
}

const fc = {
  type: 'FeatureCollection',
  metadata: { source: 'demo-airspace-feed', generatedAt: new Date().toISOString() },
  features: ZONE_SEEDS.map((z) => ({
    type: 'Feature',
    properties: { id: z.id, name: z.name, type: z.type, level: z.level, city: z.city, source: 'demo-airspace-feed', radiusMeters: z.radiusMeters },
    geometry: { type: 'Polygon', coordinates: circleToPolygon(z.lat, z.lng, z.radiusMeters) },
  })),
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const out = resolve(__dirname, '../src/db/seed/airspace.geojson');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(fc, null, 2) + '\n', 'utf8');
console.log(`✅ 已生成 ${fc.features.length} 个禁飞区 GeoJSON → ${out}`);
