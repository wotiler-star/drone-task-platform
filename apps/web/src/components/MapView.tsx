'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '@/lib/geo';
import { formatRadius } from '@/lib/geo';
import { loadAMap } from '@/lib/amap';
import type { NoFlyZone } from '@/lib/noFlyZones';
import { centroidOf } from '@/lib/noFlyZones';

/** 地图上展示的飞手（精简字段，避免传输整条 Pilot） */
export interface MapPilot {
  id: string;
  name: string;
  city: string;
  location: LatLng;
}

interface MapViewProps {
  center: LatLng;
  /** 任务范围半径（米），用于画圈 */
  radiusMeters?: number;
  /** 附近飞手标记 */
  pilots?: MapPilot[];
  /** 中心标注弹窗标题（默认"任务位置"） */
  title?: string;
  height?: number;
  zoom?: number;
  /** 禁飞区图层（红色范围圈 + 标注） */
  noFlyZones?: NoFlyZone[];
  /** 航线（航点序列，按米精确绘制为橙色虚线 + 编号航点） */
  flightPath?: LatLng[];
  /** 是否允许点击地图追加航点（航线规划模式） */
  editableRoute?: boolean;
  /** 航点变化回调（editableRoute 为 true 时每次点击触发） */
  onRouteChange?: (path: LatLng[]) => void;
}

/**
 * 地图化任务范围可视化（复刻竞品"地图化任务"特色功能）。
 *
 * 双引擎策略：
 *  - 若配置了 NEXT_PUBLIC_AMAP_KEY，使用「高德 AMap」（用户指定，支持中文底图/国内合规）；
 *  - 否则自动降级为「Leaflet + OpenStreetMap」，无需任何 Key 即可立即渲染真实可交互地图。
 * 两者都按"米"精确绘制：任务半径圈、附近飞手标记、禁飞区范围圈、航线与编号航点。
 * 组件为纯客户端渲染，地图库在 useEffect 中动态加载，避免 SSR 触碰 window。
 */
export function MapView({
  center,
  radiusMeters,
  pilots = [],
  title = '任务位置',
  height = 340,
  zoom = 12,
  noFlyZones = [],
  flightPath = [],
  editableRoute = false,
  onRouteChange,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [provider, setProvider] = useState<string>('加载中…');

  // 地图实例与各引擎库引用（供图层重绘的回调读取，避免闭包过期）
  const mapRef = useRef<unknown>(null);
  const providerRef = useRef<'amap' | 'leaflet'>('leaflet');
  const amapLibRef = useRef<any>(null);
  const leafletLibRef = useRef<any>(null);
  const zoneLayersRef = useRef<any[]>([]);
  const routeLayersRef = useRef<any[]>([]);
  const propsRef = useRef({ flightPath, onRouteChange, editableRoute });
  propsRef.current = { flightPath, onRouteChange, editableRoute };

  // 在已存在的地图上绘制/重绘禁飞区 + 航线图层（双引擎通用）
  const drawLayers = useCallback(() => {
    const map = mapRef.current as any;
    if (!map) return;
    const provider = providerRef.current;
    const AMap = amapLibRef.current;
    const L = leafletLibRef.current;

    const removeLayer = (l: any) => {
      if (!l) return;
      if (provider === 'leaflet' && typeof l.remove === 'function') l.remove();
      else if (AMap && typeof map.remove === 'function') map.remove(l);
    };
    zoneLayersRef.current.forEach(removeLayer);
    zoneLayersRef.current = [];
    routeLayersRef.current.forEach(removeLayer);
    routeLayersRef.current = [];

    // ===== 禁飞区：红色（restricted）/ 琥珀色（caution）=====
    // 多边形（GeoJSON geometry）优先渲染为多边形；否则回退为圆。
    noFlyZones.forEach((z) => {
      const color = z.level === 'restricted' ? '#dc2626' : '#f59e0b';
      const isPolygon = !!z.geometry?.length;

      if (provider === 'amap' && AMap) {
        if (isPolygon && z.geometry) {
          const path = z.geometry[0].map(([lng, lat]) => [lng, lat]);
          const poly = new AMap.Polygon({
            path,
            strokeColor: color,
            strokeWeight: 1.5,
            strokeStyle: 'dashed',
            fillColor: color,
            fillOpacity: 0.12,
            map,
          });
          zoneLayersRef.current.push(poly);
        } else if (z.center && z.radiusMeters) {
          const circle = new AMap.Circle({
            center: [z.center.lng, z.center.lat],
            radius: z.radiusMeters,
            strokeColor: color,
            strokeWeight: 1.5,
            strokeStyle: 'dashed',
            fillColor: color,
            fillOpacity: 0.1,
            map,
          });
          zoneLayersRef.current.push(circle);
        }
        const c = isPolygon && z.geometry ? centroidOf(z.geometry) : z.center;
        if (c) {
          const marker = new AMap.Marker({
            position: [c.lng, c.lat],
            map,
            title: z.name,
            anchor: 'bottom-center',
            content: `<div class="nfz-label" style="background:${color}">⛔ ${z.name}</div>`,
          });
          zoneLayersRef.current.push(marker);
        }
      } else if (L) {
        if (isPolygon && z.geometry) {
          const rings = z.geometry.map((ring) => ring.map(([lng, lat]) => [lat, lng]));
          const poly = L.polygon(rings, {
            color,
            weight: 1.5,
            dashArray: '6 4',
            fillColor: color,
            fillOpacity: 0.12,
          }).addTo(map);
          zoneLayersRef.current.push(poly);
        } else if (z.center && z.radiusMeters) {
          const circle = L.circle([z.center.lat, z.center.lng], {
            radius: z.radiusMeters,
            color,
            weight: 1.5,
            dashArray: '6 4',
            fillColor: color,
            fillOpacity: 0.1,
          }).addTo(map);
          zoneLayersRef.current.push(circle);
        }
        const c = isPolygon && z.geometry ? centroidOf(z.geometry) : z.center;
        if (c) {
          const icon = L.divIcon({
            className: 'nfz-label-wrap',
            html: `<div class="nfz-label" style="background:${color}">⛔ ${z.name}</div>`,
            iconSize: [12, 12],
          });
          const marker = L.marker([c.lat, c.lng], { icon, interactive: false }).addTo(map);
          zoneLayersRef.current.push(marker);
        }
      }
    });

    // ===== 航线：橙色虚线 + 编号航点 =====
    const path = propsRef.current.flightPath ?? flightPath;
    if (path.length >= 1) {
      if (provider === 'amap' && AMap) {
        if (path.length >= 2) {
          const poly = new AMap.Polyline({
            path: path.map((p) => [p.lng, p.lat]),
            strokeColor: '#f97316',
            strokeWeight: 3,
            strokeStyle: 'dashed',
            strokeOpacity: 0.95,
            map,
          });
          routeLayersRef.current.push(poly);
        }
        path.forEach((p, i) => {
          const marker = new AMap.Marker({
            position: [p.lng, p.lat],
            map,
            anchor: 'center',
            content: `<div class="route-wp">${i + 1}</div>`,
          });
          routeLayersRef.current.push(marker);
        });
      } else if (L) {
        if (path.length >= 2) {
          const poly = L.polyline(
            path.map((p) => [p.lat, p.lng]),
            { color: '#f97316', weight: 3, dashArray: '8 6', opacity: 0.95 },
          ).addTo(map);
          routeLayersRef.current.push(poly);
        }
        path.forEach((p, i) => {
          const icon = L.divIcon({
            className: 'route-wp-wrap',
            html: `<div class="route-wp">${i + 1}</div>`,
            iconSize: [20, 20],
            iconAnchor: [10, 10],
          });
          const marker = L.marker([p.lat, p.lng], { icon, interactive: false }).addTo(map);
          routeLayersRef.current.push(marker);
        });
      }
    }
  }, [noFlyZones, flightPath]);

  useEffect(() => {
    drawLayers();
  }, [drawLayers]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let destroyed = false;
    let cleanup = () => {};

    const amapKey = process.env.NEXT_PUBLIC_AMAP_KEY;

    const attachEditable = (provider: 'amap' | 'leaflet', map: any) => {
      if (!propsRef.current.editableRoute) return;
      const handler = (e: any) => {
        const lat = provider === 'amap' ? e.lnglat.getLat() : e.latlng.lat;
        const lng = provider === 'amap' ? e.lnglat.getLng() : e.latlng.lng;
        const cur = propsRef.current.flightPath ?? [];
        propsRef.current.onRouteChange?.([...cur, { lat, lng }]);
      };
      map.on('click', handler);
    };

    async function init() {
      if (destroyed || !containerRef.current) return;

      // ===== 方案 A：高德 AMap =====
      if (amapKey) {
        try {
          const AMap = await loadAMap(['AMap.Geocoder']);
          if (destroyed || !containerRef.current) return;
          const map = new AMap.Map(containerRef.current, {
            zoom,
            center: [center.lng, center.lat],
          });
          new AMap.Marker({ position: [center.lng, center.lat], map, title });
          if (radiusMeters) {
            new AMap.Circle({
              center: [center.lng, center.lat],
              radius: radiusMeters,
              strokeColor: '#2563eb',
              fillColor: '#3b82f6',
              fillOpacity: 0.12,
              strokeWeight: 2,
              map,
            });
          }
          pilots.forEach((p) => {
            new AMap.Marker({
              position: [p.location.lng, p.location.lat],
              map,
              title: `${p.name} · ${p.city}`,
              content: '<div class="map-pin map-pin-pilot"></div>',
            });
          });
          mapRef.current = map;
          providerRef.current = 'amap';
          amapLibRef.current = AMap;
          setProvider('高德 AMap');
          setLoaded(true);
          drawLayers();
          attachEditable('amap', map);
          cleanup = () => map.destroy();
          return;
        } catch (e) {
          // 高德加载失败则降级到 OSM
          console.warn('[MapView] 高德地图加载失败，降级到 OpenStreetMap', e);
        }
      }

      // ===== 方案 B：Leaflet + OpenStreetMap（无 Key 兜底） =====
      const mod = await import('leaflet');
      const L = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod;
      if (destroyed || !containerRef.current) return;
      const map = L.map(containerRef.current).setView([center.lat, center.lng], zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      }).addTo(map);

      const centerIcon = L.divIcon({
        className: 'map-pin-wrap',
        html: '<div class="map-pin map-pin-center"></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([center.lat, center.lng], { icon: centerIcon }).addTo(map).bindPopup(title);

      if (radiusMeters) {
        L.circle([center.lat, center.lng], {
          radius: radiusMeters,
          color: '#2563eb',
          fillColor: '#3b82f6',
          fillOpacity: 0.12,
          weight: 2,
        }).addTo(map);
      }

      pilots.forEach((p) => {
        const icon = L.divIcon({
          className: 'map-pin-wrap',
          html: `<div class="map-pin map-pin-pilot" title="${p.name}"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });
        L.marker([p.location.lat, p.location.lng], { icon })
          .addTo(map)
          .bindPopup(`${p.name} · ${p.city}`);
      });

      mapRef.current = map;
      providerRef.current = 'leaflet';
      leafletLibRef.current = L;
      setProvider(amapKey ? 'OpenStreetMap（兜底）' : 'OpenStreetMap');
      setLoaded(true);
      drawLayers();
      attachEditable('leaflet', map);
      cleanup = () => {
        map.remove();
      };
    }

    void init();
    return () => {
      destroyed = true;
      cleanup();
    };
  }, [center.lat, center.lng, radiusMeters, zoom, title, pilots, drawLayers]);

  const zoneCount = noFlyZones.length;
  const wpCount = flightPath.length;

  return (
    <div className="mapview" style={{ height }}>
      <div ref={containerRef} className="mapview-canvas" />

      {/* 加载前/离线时的示意图占位：立即给出"任务范围"视觉 */}
      {!loaded && (
        <div className="mapview-schematic" aria-hidden>
          <svg viewBox="0 0 320 160" className="h-full w-full">
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0 L0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="320" height="160" fill="url(#grid)" />
            <circle cx="160" cy="80" r="48" fill="#3b82f6" fillOpacity="0.12" stroke="#2563eb" strokeWidth="2" strokeDasharray="5 4" />
            <circle cx="160" cy="80" r="8" fill="#2563eb" />
            <circle cx="205" cy="62" r="4" fill="#10b981" />
            <circle cx="120" cy="104" r="4" fill="#10b981" />
            <circle cx="188" cy="108" r="4" fill="#10b981" />
          </svg>
          <div className="mapview-schematic-label">
            🗺️ 任务范围示意图 · 半径 {formatRadius(radiusMeters)}
          </div>
        </div>
      )}

      <div className="mapview-badge">
        🗺️ {provider} · 任务半径 {formatRadius(radiusMeters)}
        {zoneCount > 0 && <span className="mapview-badge-hint"> · ⛔ 禁飞区 {zoneCount}</span>}
        {wpCount > 0 && <span className="mapview-badge-hint"> · 🛫 航点 {wpCount}</span>}
        {!process.env.NEXT_PUBLIC_AMAP_KEY && (
          <span className="mapview-badge-hint">（配置 NEXT_PUBLIC_AMAP_KEY 可切换为真实高德地图）</span>
        )}
      </div>
    </div>
  );
}
