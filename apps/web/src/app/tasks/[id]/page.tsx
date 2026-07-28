import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getTask, getMatchesForTask, getPilot, getPilotsNear } from '@/lib/data';
import { formatPrice, DELIVERABLE_LABELS } from '@/lib/format';
import { formatRadius } from '@/lib/geo';
import { industryInfo } from '@/config/site';
import { taskJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { VerificationBadge } from '@/components/Badge';
import { MapView } from '@/components/MapView';
import type { MapPilot } from '@/components/MapView';
import { OrderPanel } from '@/components/OrderPanel';
import { RoutePlanner } from '@/components/RoutePlanner';
import { DeliverableGallery } from '@/components/DeliverableGallery';
import { getNoFlyZonesForTask } from '@/lib/data';
import type { NoFlyZone } from '@/lib/noFlyZones';
import { NO_FLY_ZONE_TYPE_LABEL, centroidOf } from '@/lib/noFlyZones';
import { haversine } from '@/lib/geo';
import type { LatLng } from '@/lib/geo';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const task = await getTask(params.id);
  if (!task) return { title: '任务未找到' };
  return {
    title: task.title,
    description: task.description.slice(0, 120),
    alternates: { canonical: `/tasks/${task.id}` },
  };
}

export default async function TaskDetailPage({ params }: { params: { id: string } }) {
  const { task, matches } = await getMatchesForTask(params.id);
  if (!task) notFound();

  const pilot = task.pilotId ? await getPilot(task.pilotId) : null;
  const matchedPilots = await Promise.all(matches.map((m) => getPilot(m.pilotId)));
  const near = await getPilotsNear(task);
  const nearMarkers: MapPilot[] = near.map((p) => ({
    id: p.id,
    name: p.name,
    city: p.city,
    location: p.location,
  }));

  // 附近禁飞区（与任务范围相交/邻近），用于地图图层与合规提示
  // USE_API 时走后端 PostGIS 多边形（/no-fly-zones?near=&radius=），否则本地共享种子
  const zones = await getNoFlyZonesForTask(task);

  // 禁飞区中心（圆用 center，多边形用几何质心），用于"距中心"显示
  const zoneCenter = (z: NoFlyZone): LatLng | undefined =>
    z.center ?? (z.geometry ? centroidOf(z.geometry) : undefined);

  // 接单飞手可选项（附近飞手 + AI 推荐飞手去重），供履约面板"接单"下拉
  const pilotOptions = Array.from(
    new Map(
      [...near, ...matchedPilots.filter(Boolean).map((p) => p!)].map((p) => [
        p.id,
        { id: p.id, name: p.name, city: p.city },
      ]),
    ).values(),
  );

  const trail = [
    { name: '首页', url: 'https://www.cloudwing.example.com/' },
    { name: '任务市场', url: 'https://www.cloudwing.example.com/tasks' },
    { name: task.title, url: `https://www.cloudwing.example.com/tasks/${task.id}` },
  ];

  return (
    <div className="section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(taskJsonLd(task)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(trail)) }} />
      <div className="container-page grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Link href="/tasks" className="text-sm text-brand-600">← 返回任务市场</Link>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-2xl">{industryInfo(task.industry).icon}</span>
            <span className="chip">{industryInfo(task.industry).label}</span>
            <span className="text-sm text-ink-500">📍 {task.city}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-ink-900 sm:text-3xl">{task.title}</h1>
          <p className="mt-3 whitespace-pre-line text-ink-700">{task.description}</p>

          <h2 className="mt-6 text-lg font-semibold text-ink-900">交付要求</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {task.requiredDeliverables.map((d) => (
              <span key={d} className="rounded-md bg-ink-100 px-3 py-1 text-sm text-ink-700">
                {DELIVERABLE_LABELS[d as keyof typeof DELIVERABLE_LABELS] ?? d}
              </span>
            ))}
          </div>

          {/* 地图化任务范围：真实可交互地图，按米绘制半径圈 + 附近飞手 + 禁飞区 */}
          <h2 className="mt-6 text-lg font-semibold text-ink-900">🗺️ 任务范围、附近飞手与禁飞区</h2>
          <div className="mt-3 card overflow-hidden p-0">
            <MapView
              center={task.location}
              radiusMeters={task.radiusMeters}
              pilots={nearMarkers}
              noFlyZones={zones}
              title={task.title}
              height={360}
            />
          </div>

          {zones.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-ink-900">⛔ 附近禁飞区（{zones.length}）</h3>
              <ul className="mt-2 divide-y divide-ink-100 rounded-lg border border-ink-100">
                {zones.map((z) => (
                  <li key={z.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <span className={`inline-block h-2.5 w-2.5 rounded-full ${z.level === 'restricted' ? 'bg-red-500' : 'bg-amber-500'}`} />
                      {z.name}
                      <span className="text-xs text-ink-400">{NO_FLY_ZONE_TYPE_LABEL[z.type]}</span>
                    </span>
                    <span className="text-xs text-ink-500">{zoneCenter(z) ? `距中心 ${formatRadius(haversine(task.location, zoneCenter(z)!))}` : '—'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 航线规划：点击地图生成航点，实时校验禁飞区合规 */}
          <h2 className="mt-6 text-lg font-semibold text-ink-900">🛫 航线规划</h2>
          <div className="mt-3 card p-4">
            <RoutePlanner center={task.location} radiusMeters={task.radiusMeters} noFlyZones={zones} />
          </div>

          {near.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-ink-900">📍 附近飞手（按距离排序 · PostGIS 空间查询）</h3>
              <ul className="mt-2 divide-y divide-ink-100 rounded-lg border border-ink-100">
                {near.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <Link href={`/pilots/${p.id}`} className="text-ink-700 hover:text-brand-600">
                      {p.name} · {p.city}
                    </Link>
                    <span className="text-xs text-ink-500">距任务中心 {formatRadius(p.distanceMeters)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 交付成果：已交付/已完成时展示数据资产画廊（只读） */}
          {task.deliverables && task.deliverables.length > 0 && (
            <div className="mt-6">
              <h2 className="text-lg font-semibold text-ink-900">🗂️ 交付成果</h2>
              <p className="mt-1 text-sm text-ink-500">飞手已交付的数据资产，点击可在线预览（影像/热成像/3D 模型/点云/报告）。</p>
              <div className="mt-3">
                <DeliverableGallery
                  deliverables={task.deliverables}
                  taskId={task.id}
                  taskTitle={task.title}
                  currentUser="发布方"
                  canAnnotate={task.status === 'delivered' || task.status === 'completed'}
                />
              </div>
            </div>
          )}
        </div>

        {/* 侧栏：撮合 + 担保 */}
        <aside className="space-y-4">
          <div className="card p-5">
            <div className="text-2xl font-bold text-brand-600">{formatPrice(task.budget)}</div>
            <div className="text-xs text-ink-500">{task.budgetType === 'fixed' ? '固定总价' : '按小时'}</div>
            <p className="mt-3 text-center text-xs text-ink-500">💳 担保托管 · 验收后放款 · 详见下方履约面板</p>
          </div>

          <div className="card p-5">
            <h3 className="text-sm font-semibold text-ink-900">🤖 AI 推荐飞手</h3>
            <ul className="mt-3 space-y-3">
              {matchedPilots.filter(Boolean).map((p, idx) => (
                <li key={p!.id} className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 font-bold text-brand-700">
                    {p!.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/pilots/${p!.id}`} className="block truncate text-sm font-medium text-ink-900 hover:text-brand-600">
                      {idx + 1}. {p!.name}
                    </Link>
                    <div className="text-xs text-ink-500">{matches[idx].reasons[0]}</div>
                  </div>
                  <span className="text-sm font-semibold text-accent-600">{matches[idx].score}%</span>
                </li>
              ))}
            </ul>
          </div>

          {pilot && (
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-ink-900">当前接单方</h3>
              <div className="mt-3 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-100 font-bold text-brand-700">
                  {pilot.name.slice(0, 1)}
                </span>
                <div>
                  <Link href={`/pilots/${pilot.id}`} className="font-medium text-ink-900">{pilot.name}</Link>
                  <div className="mt-0.5"><VerificationBadge status={pilot.verification} /></div>
                </div>
              </div>
            </div>
          )}

          <OrderPanel task={task} pilotOptions={pilotOptions} />
        </aside>
      </div>
    </div>
  );
}
