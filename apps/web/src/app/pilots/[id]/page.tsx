import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPilot, getReviewsForPilot } from '@/lib/data';
import { VerificationBadge } from '@/components/Badge';
import { stars, formatPrice } from '@/lib/format';
import { industryInfo } from '@/config/site';
import { pilotJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { MapView } from '@/components/MapView';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const p = await getPilot(params.id);
  if (!p) return { title: '飞手未找到' };
  return {
    title: `${p.name} · ${p.city}无人机飞手`,
    description: `${p.name}，${p.city}认证无人机飞手，擅长${p.industries.map((i) => industryInfo(i).label).join('、')}。评分 ${p.rating}，已完成 ${p.completedTasks} 单。`,
    alternates: { canonical: `/pilots/${p.id}` },
  };
}

export default async function PilotProfilePage({ params }: { params: { id: string } }) {
  const pilot = await getPilot(params.id);
  if (!pilot) notFound();
  const reviews = await getReviewsForPilot(pilot.id);

  const trail = [
    { name: '首页', url: 'https://www.cloudwing.example.com/' },
    { name: '飞手库', url: 'https://www.cloudwing.example.com/pilots' },
    { name: pilot.name, url: `https://www.cloudwing.example.com/pilots/${pilot.id}` },
  ];

  return (
    <div className="section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pilotJsonLd(pilot)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(trail)) }} />
      <div className="container-page grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Link href="/pilots" className="text-sm text-brand-600">← 返回飞手库</Link>
          <div className="mt-3 flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-brand-100 text-2xl font-bold text-brand-700">
              {pilot.name.slice(0, 1)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-ink-900">{pilot.name}</h1>
                <VerificationBadge status={pilot.verification} />
              </div>
              <div className="mt-1 text-sm text-ink-500">
                {pilot.city} · {stars(pilot.rating)} {pilot.rating.toFixed(1)}（{pilot.reviewCount} 条评价）
              </div>
              {pilot.trustToken && (
                <div className="mt-1 inline-flex items-center gap-1 text-xs text-accent-600">
                  🛡️ 数字信任令牌：{pilot.trustToken}（扫码可核验）
                </div>
              )}
            </div>
          </div>

          <p className="mt-4 text-ink-700">{pilot.bio}</p>

          <h2 className="mt-6 text-lg font-semibold text-ink-900">📍 常驻作业位置</h2>
          <div className="mt-3 card overflow-hidden p-0">
            <MapView
              center={pilot.location}
              title={`${pilot.name} · ${pilot.city}`}
              height={260}
              zoom={11}
            />
          </div>

          <h2 className="mt-6 text-lg font-semibold text-ink-900">擅长行业</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {pilot.industries.map((i) => (
              <span key={i} className="chip">{industryInfo(i).label}</span>
            ))}
          </div>

          <h2 className="mt-6 text-lg font-semibold text-ink-900">机队设备</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {pilot.fleet.map((f) => (
              <span key={f} className="rounded-md bg-ink-100 px-3 py-1 text-sm text-ink-700">{f}</span>
            ))}
          </div>

          <h2 className="mt-6 text-lg font-semibold text-ink-900">作品集</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {pilot.portfolio.map((pf) => (
              <div key={pf.id} className="card overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pf.coverUrl} alt={pf.title} className="aspect-[16/9] w-full object-cover" loading="lazy" />
                <div className="p-4">
                  <span className="chip">{industryInfo(pf.industry).label}</span>
                  <h3 className="mt-2 font-semibold text-ink-900">{pf.title}</h3>
                  <p className="mt-1 text-sm text-ink-500">{pf.description}</p>
                </div>
              </div>
            ))}
          </div>

          <h2 className="mt-6 text-lg font-semibold text-ink-900">评价</h2>
          <div className="mt-3 space-y-3">
            {reviews.length === 0 && <p className="text-sm text-ink-500">暂无评价。</p>}
            {reviews.map((r) => (
              <div key={r.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-ink-900">{r.authorName}</span>
                  <span className="text-sm text-warn">{stars(r.rating)}</span>
                </div>
                <p className="mt-2 text-sm text-ink-500">{r.comment}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <div className="text-2xl font-bold text-brand-600">{formatPrice(pilot.hourlyRate)}<span className="text-sm font-normal text-ink-500">/时</span></div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink-500">已完成</dt><dd className="font-medium">{pilot.completedTasks} 单</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">平均响应</dt><dd className="font-medium">{pilot.responseMins} 分钟</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">入驻</dt><dd className="font-medium">{new Date(pilot.joinedAt).getFullYear()} 年</dd></div>
            </dl>
            <Link href="#" className="btn-primary mt-4 w-full">邀请接单</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
