import type AMapLoaderType from '@amap/amap-jsapi-loader';

let amapPromise: Promise<any> | null = null;

/** 是否已配置高德 Key（决定是否走真实高德，否则上层应降级 OSM） */
export function hasAMapKey(): boolean {
  return !!process.env.NEXT_PUBLIC_AMAP_KEY;
}

/**
 * 单例加载高德 AMap JS API（默认含 AMap.Geocoder 插件，供地图与反向地理编码复用）。
 * 安全密钥在首次加载时注入 window._AMapSecurityConfig，避免重复设置。
 * 仅客户端调用（地图组件 / 地理编码均在 'use client' 中）。
 */
export function loadAMap(plugins: string[] = ['AMap.Geocoder']): Promise<any> {
  const key = process.env.NEXT_PUBLIC_AMAP_KEY;
  const security = process.env.NEXT_PUBLIC_AMAP_SECURITY_CODE;
  if (!key) return Promise.reject(new Error('NEXT_PUBLIC_AMAP_KEY 未配置'));
  if (!amapPromise) {
    amapPromise = (async () => {
      const loader = (await import('@amap/amap-jsapi-loader')).default as typeof AMapLoaderType;
      if (security) {
        (window as unknown as { _AMapSecurityConfig?: unknown })._AMapSecurityConfig = {
          securityJsCode: security,
        };
      }
      return loader.load({ key, version: '2.0', plugins });
    })();
  }
  return amapPromise;
}
