import { loadAMap } from './amap';

/** 反向地理编码结果 */
export interface GeoMeta {
  city?: string;
  region?: string; // 省 / 州
  country?: string;
  formatted?: string;
}

const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';

/**
 * 反向地理编码：由经纬度解析出城市 / 区域 / 国家。
 *  - 配置高德 Key：优先用 AMap.Geocoder（中文地址，国内精准）；
 *  - 否则降级 Nominatim(OpenStreetMap)，无需 Key。
 * 任一路径失败均安全降级返回空对象，绝不影响发布流程。
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeoMeta> {
  // 1) 高德优先
  try {
    const AMap = await loadAMap(['AMap.Geocoder']);
    const geocoder = new AMap.Geocoder({ radius: 1000, extensions: 'all' });
    const regeocode: any = await new Promise((resolve, reject) => {
      geocoder.getAddress([lng, lat], (status: string, result: any) => {
        if (status === 'complete' && result?.regeocode) resolve(result.regeocode);
        else reject(new Error(status || 'regeo failed'));
      });
    });
    const c = regeocode.addressComponent || {};
    return {
      city: typeof c.city === 'string' ? c.city.replace(/市$/, '') : undefined,
      region: c.province || undefined,
      country: '中国',
      formatted: regeocode.formattedAddress,
    };
  } catch {
    // 忽略，走兜底
  }

  // 2) Nominatim 兜底（无需 Key，支持 CORS）
  try {
    const url = `${NOMINATIM}?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=zh-CN&zoom=10`;
    const r = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (r.ok) {
      const d = await r.json();
      const a = d.address || {};
      const city = a.city || a.town || a.county || a.village || undefined;
      return {
        city: city || undefined,
        region: a.state || a.province || undefined,
        country: a.country || undefined,
        formatted: d.display_name,
      };
    }
  } catch {
    // 忽略
  }
  return {};
}
