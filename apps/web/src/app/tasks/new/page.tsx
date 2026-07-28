'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@drone/shared';
import type { DeliverableType, Industry } from '@drone/shared';
import { createTaskSchema } from '@drone/shared';
import { SITE, INDUSTRIES } from '@/config/site';
import { DELIVERABLE_LABELS } from '@/lib/format';
import { TaskLocationPicker } from '@/components/TaskLocationPicker';
import { formatRadius } from '@/lib/geo';
import type { LatLng } from '@/lib/geo';
import type { GeoMeta } from '@/lib/geocode';
import type { NoFlyZone } from '@/lib/noFlyZones';
import { getNoFlyZonesNearPoint, violatesNoFlyZonesAt } from '@/lib/data';

const CITY_REGION: Record<string, string> = {
  北京: '北京',
  上海: '上海',
  广州: '广东',
  深圳: '广东',
  成都: '四川',
  杭州: '浙江',
  武汉: '湖北',
  西安: '陕西',
  重庆: '重庆',
  南京: '江苏',
};

const DELIVERABLES: DeliverableType[] = ['orthomosaic', 'pointcloud', 'mesh', 'thermal', 'video', 'report'];

const DEFAULT_CENTER: LatLng = { lat: 22.69, lng: 114.06 };

export default function NewTaskPage() {
  const router = useRouter();
  const useApi = process.env.NEXT_PUBLIC_USE_API === 'true';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [industry, setIndustry] = useState<Industry>('mapping');
  const [city, setCity] = useState('深圳');
  const [region, setRegion] = useState('广东');
  const [country, setCountry] = useState('中国');
  const [geoMeta, setGeoMeta] = useState<GeoMeta>({});
  const [budget, setBudget] = useState('12000');
  const [budgetType, setBudgetType] = useState<'fixed' | 'hourly'>('fixed');
  const [deadline, setDeadline] = useState('');
  const [deliverables, setDeliverables] = useState<DeliverableType[]>(['orthomosaic']);
  const [center, setCenter] = useState<LatLng>(DEFAULT_CENTER);
  const [radiusMeters, setRadiusMeters] = useState(2000);

  // 实时计算附近禁飞区与任务范围是否侵入（发布时合规校验；USE_API 时走后端 /no-fly-zones 多边形）
  const [nearbyZones, setNearbyZones] = useState<NoFlyZone[]>([]);
  const [zoneViolations, setZoneViolations] = useState<NoFlyZone[]>([]);

  useEffect(() => {
    let active = true;
    getNoFlyZonesNearPoint(center, radiusMeters)
      .then((zones) => {
        if (!active) return;
        setNearbyZones(zones);
        setZoneViolations(violatesNoFlyZonesAt(center, radiusMeters, zones));
      })
      .catch(() => {
        if (!active) return;
        setNearbyZones([]);
        setZoneViolations([]);
      });
    return () => {
      active = false;
    };
  }, [center.lat, center.lng, radiusMeters]);

  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [demoResult, setDemoResult] = useState<object | null>(null);

  function toggleDeliverable(d: DeliverableType) {
    setDeliverables((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    setDemoResult(null);

    const payload = {
      title,
      description,
      industry,
      city,
      region: region || CITY_REGION[city] || city,
      country,
      location: center,
      deadline: deadline ? new Date(deadline).toISOString() : undefined,
      budget: Number(budget),
      budgetType,
      requiredDeliverables: deliverables,
      radiusMeters,
      posterId: 'u-9000', // 演示发布方；真实场景由登录态注入
    };

    const parsed = createTaskSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => `${i.path.join('.') || '字段'}：${i.message}`));
      return;
    }

    setSubmitting(true);
    try {
      if (useApi) {
        const created = await apiClient.createTask(parsed.data);
        router.push(`/tasks/${created.id}`);
        return;
      }
      // 演示模式：不落库，展示将提交的载荷
      setDemoResult(parsed.data);
    } catch (err) {
      setErrors([`提交失败：${(err as Error).message}`]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="section">
      <div className="container-page max-w-3xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">发布无人机任务</h1>
          <p className="mt-1 text-sm text-ink-500">
            填写需求、在地图上点选作业位置并圈定范围，AI 将为你撮合附近合规飞手。
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="card space-y-4 p-5">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-900">任务标题</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="如：深圳湾跨海桥定期巡检"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-ink-900">任务描述</label>
              <textarea
                className="input min-h-[96px]"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="详细说明作业内容、频次、交付标准等"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-900">行业</label>
                <select className="input" value={industry} onChange={(e) => setIndustry(e.target.value as Industry)}>
                  {INDUSTRIES.map((i) => (
                    <option key={i.key} value={i.key}>{i.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-900">城市</label>
                <input
                  className="input"
                  list="city-options"
                  value={city}
                  onChange={(e) => { const v = e.target.value; setCity(v); setRegion(CITY_REGION[v] ?? region); }}
                  placeholder="点击地图后将自动识别"
                />
                <datalist id="city-options">
                  {SITE.cities.map((c) => (<option key={c} value={c} />))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-900">省/区域</label>
                <input
                  className="input"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="自动识别或手动填写"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-900">预算（元）</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-ink-900">计费方式</label>
                <div className="flex gap-2">
                  {(['fixed', 'hourly'] as const).map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setBudgetType(t)}
                      className={`chip ${budgetType === t ? 'bg-brand-500 text-white' : ''}`}
                    >
                      {t === 'fixed' ? '固定总价' : '按小时'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-ink-900">期望截止日期（可选）</label>
              <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-ink-900">交付要求</label>
              <div className="flex flex-wrap gap-2">
                {DELIVERABLES.map((d) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => toggleDeliverable(d)}
                    className={`chip ${deliverables.includes(d) ? 'bg-brand-500 text-white' : ''}`}
                  >
                    {DELIVERABLE_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 地图选址 + 半径圈定 */}
          <div className="card space-y-3 p-5">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-900">🗺️ 作业位置与范围</label>
              <p className="text-xs text-ink-500">点击地图设置中心点；拖动滑块调整任务半径。</p>
            </div>
            <TaskLocationPicker
              center={center}
              radiusMeters={radiusMeters}
              noFlyZones={nearbyZones}
              onChange={(n) => { setCenter(n.center); setRadiusMeters(n.radiusMeters); }}
              onResolved={(meta) => {
                setGeoMeta(meta);
                if (!city && meta.city) setCity(meta.city);
                if (!region && meta.region) setRegion(meta.region);
                if (!country && meta.country) setCountry(meta.country);
              }}
            />
            {zoneViolations.length > 0 ? (
              <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                ⚠️ 当前任务范围侵入禁飞区：{zoneViolations.map((z) => z.name).join('、')}。请重新选址或缩小半径，避免空域违规。
              </div>
            ) : (
              nearbyZones.length > 0 && (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  🟠 附近存在禁飞区（{nearbyZones.map((z) => z.name).join('、')}），当前范围尚未侵入，请留意边界。
                </div>
              )
            )}
            {(geoMeta.city || geoMeta.region) && (
              <p className="mt-2 text-xs text-ink-500">
                📍 已自动识别：{(geoMeta.city ? `城市「${geoMeta.city}」` : '') + (geoMeta.region ? ` · 区域「${geoMeta.region}」` : '')}
                {geoMeta.formatted ? ` · ${geoMeta.formatted}` : ''}
              </p>
            )}
            <div>
              <div className="flex items-center justify-between text-sm text-ink-700">
                <span>任务半径</span>
                <span className="font-semibold text-brand-600">{formatRadius(radiusMeters)}</span>
              </div>
              <input
                className="mt-2 w-full accent-brand-500"
                type="range"
                min={200}
                max={10000}
                step={100}
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
              />
              <div className="mt-1 flex justify-between text-xs text-ink-400">
                <span>200 米</span>
                <span>10 公里</span>
              </div>
            </div>
          </div>

          {errors.length > 0 && (
            <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <ul className="list-inside list-disc space-y-1">
                {errors.map((er, i) => (<li key={i}>{er}</li>))}
              </ul>
            </div>
          )}

          {demoResult && (
            <div className="card border-brand-200 bg-brand-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-brand-700">✅ 演示提交成功（未落库）</span>
                <a href="/tasks" className="text-sm text-brand-600 hover:underline">查看任务市场 →</a>
              </div>
              <p className="text-xs text-ink-500">真实后端（NEXT_PUBLIC_USE_API=true）将直接创建并跳转到任务详情页。以下为将提交的载荷：</p>
              <pre className="mt-2 max-h-64 overflow-auto rounded bg-white p-3 text-xs text-ink-700">{JSON.stringify(demoResult, null, 2)}</pre>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? '提交中…' : useApi ? '发布任务' : '发布任务（演示）'}
            </button>
            <Link href="/tasks" className="btn-ghost">取消</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
