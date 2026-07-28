'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { formatRadius } from '@/lib/geo';
import type { LatLng } from '@/lib/geo';
import { loadAMap } from '@/lib/amap';
import { reverseGeocode } from '@/lib/geocode';
import type { GeoMeta } from '@/lib/geocode';
import type { NoFlyZone } from '@/lib/noFlyZones';
import { centroidOf } from '@/lib/noFlyZones';

interface TaskLocationPickerProps {
  center: LatLng;
  radiusMeters: number;
  onChange: (next: { center: LatLng; radiusMeters: number }) => void;
  /** 点图后反向地理编码，回调解析出的城市/区域，供发布页自动填表 */
  onResolved?: (meta: GeoMeta) => void;
  /** 附近禁飞区图层（红色范围圈 + 标注） */
  noFlyZones?: NoFlyZone[];
  height?: number;
}

/**
 * 任务发布选址组件（地图化任务的"反向"操作）：
 *  - 发布方点击地图任意位置即设定任务中心；
 *  - 半径由外部滑块（radiusMeters）驱动，实时重绘范围圈；
 *  - 点图后自动反向地理编码，识别城市/区域（高德优先，Nominatim 兜底）；
 *  - 叠加附近禁飞区图层，辅助发布方规避空域违规。
 * 同样支持高德 AMap（配置 Key）与 Leaflet+OpenStreetMap（兜底）双引擎。
 */
export function TaskLocationPicker({
  center,
  radiusMeters,
  onChange,
  onResolved,
  noFlyZones = [],
  height = 380,
}: TaskLocationPickerProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);
  const circleRef = useRef<unknown>(null);
  const providerRef = useRef<'amap' | 'leaflet'>('leaflet');
  const amapLibRef = useRef<any>(null);
  const leafletLibRef = useRef<any>(null);
  const zoneLayersRef = useRef<any[]>([]);
  const [resolving, setResolving] = useState(false);
  // 缓存最新状态，供地图事件回调读取（避免闭包过期）
  const stateRef = useRef({ center, radiusMeters, onChange, onResolved });
  stateRef.current = { center, radiusMeters, onChange, onResolved };

  // 在已存在地图上绘制/重绘禁飞区图层
  const drawZones = useCallback(() => {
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

    noFlyZones.forEach((z) => {
      const color = z.level === 'restricted' ? '#dc2626' : '#f59e0b';
      const isPolygon = !!z.geometry?.length;

      if (provider === 'amap' && AMap) {
        // 多边形（GeoJSON geometry）优先渲染为多边形；否则回退圆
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
  }, [noFlyZones]);

  useEffect(() => {
    drawZones();
  }, [drawZones]);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let destroyed = false;
    let cleanup = () => {};

    const moveTo = (lat: number, lng: number) => {
      const map = mapRef.current as any;
      const marker = markerRef.current as any;
      const circle = circleRef.current as any;
      if (!map) return;
      if (typeof map.setView === 'function' && marker?.setLatLng) {
        // Leaflet
        map.setView([lat, lng]);
        marker.setLatLng([lat, lng]);
        circle?.setLatLng([lat, lng]);
      } else {
        // AMap
        map.setCenter([lng, lat]);
        marker?.setPosition?.([lng, lat]);
        circle?.setCenter?.([lng, lat]);
      }
    };

    const handleClick = (lat: number, lng: number) => {
      moveTo(lat, lng);
      stateRef.current.onChange({ center: { lat, lng }, radiusMeters: stateRef.current.radiusMeters });
      const cb = stateRef.current.onResolved;
      if (cb) {
        setResolving(true);
        reverseGeocode(lat, lng)
          .then((meta) => { if (!destroyed) cb(meta); })
          .catch(() => {})
          .finally(() => { if (!destroyed) setResolving(false); });
      }
    };

    const amapKey = process.env.NEXT_PUBLIC_AMAP_KEY;

    async function init() {
      if (destroyed || !elRef.current) return;

      if (amapKey) {
        try {
          const AMap = await loadAMap(['AMap.Geocoder']);
          if (destroyed || !elRef.current) return;
          const c = stateRef.current.center;
          const map = new AMap.Map(elRef.current, { zoom: 12, center: [c.lng, c.lat] });
          const marker = new AMap.Marker({ position: [c.lng, c.lat], map });
          const circle = new AMap.Circle({
            center: [c.lng, c.lat],
            radius: stateRef.current.radiusMeters,
            strokeColor: '#2563eb',
            fillColor: '#3b82f6',
            fillOpacity: 0.12,
            strokeWeight: 2,
            map,
          });
          map.on('click', (e: any) => handleClick(e.lnglat.getLat(), e.lnglat.getLng()));
          mapRef.current = map;
          providerRef.current = 'amap';
          amapLibRef.current = AMap;
          cleanup = () => map.destroy();
          drawZones();
          return;
        } catch (e) {
          console.warn('[TaskLocationPicker] 高德加载失败，降级 OSM', e);
        }
      }

      const mod = await import('leaflet');
      const L = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod;
      if (destroyed || !elRef.current) return;
      const c = stateRef.current.center;
      const map = L.map(elRef.current).setView([c.lat, c.lng], 12);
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
      const marker = L.marker([c.lat, c.lng], { icon: centerIcon }).addTo(map);
      const circle = L.circle([c.lat, c.lng], {
        radius: stateRef.current.radiusMeters,
        color: '#2563eb',
        fillColor: '#3b82f6',
        fillOpacity: 0.12,
        weight: 2,
      }).addTo(map);
      map.on('click', (e: any) => handleClick(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
      providerRef.current = 'leaflet';
      leafletLibRef.current = L;
      cleanup = () => map.remove();
      drawZones();
    }

    void init();
    return () => {
      destroyed = true;
      cleanup();
    };
  }, []);

  // 半径变化 → 重绘范围圈
  useEffect(() => {
    const circle = circleRef.current as any;
    if (circle?.setRadius) circle.setRadius(radiusMeters);
  }, [radiusMeters]);

  // 中心点外部变化（如重置）→ 移动视图与标注
  useEffect(() => {
    const map = mapRef.current as any;
    if (!map) return;
    const marker = markerRef.current as any;
    const circle = circleRef.current as any;
    if (typeof map.setView === 'function' && marker?.setLatLng) {
      map.setView([center.lat, center.lng]);
      marker.setLatLng([center.lat, center.lng]);
      circle?.setLatLng([center.lat, center.lng]);
    } else {
      map.setCenter([center.lng, center.lat]);
      marker?.setPosition?.([center.lng, center.lat]);
      circle?.setCenter?.([center.lng, center.lat]);
    }
  }, [center.lat, center.lng]);

  return (
    <div className="mapview" style={{ height }}>
      <div ref={elRef} className="mapview-canvas" />
      <div className="mapview-badge">
        {resolving ? (
          '🔄 正在识别城市…'
        ) : (
          <>
            🖱️ 点击地图设置任务位置 · 当前半径 {formatRadius(radiusMeters)}
            {noFlyZones.length > 0 && <span className="mapview-badge-hint"> · ⛔ 禁飞区 {noFlyZones.length}</span>}
            {!process.env.NEXT_PUBLIC_AMAP_KEY && (
              <span className="mapview-badge-hint">（配置高德 Key 切换真实底图）</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
