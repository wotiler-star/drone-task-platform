import Link from 'next/link';
import type { Metadata } from 'next';
import { getPilots } from '@/lib/data';
import { PilotCard } from '@/components/PilotCard';
import { SITE, INDUSTRIES } from '@/config/site';
import type { Industry } from '@drone/shared';

export const metadata: Metadata = {
  title: '飞手库',
  description: '浏览全国认证无人机飞手：资质合规、评分透明、作品集在线可查，按行业与城市筛选你的最优飞手。',
  alternates: { canonical: '/pilots' },
};

export default async function PilotsPage({
  searchParams,
}: {
  searchParams: { city?: string; industry?: string };
}) {
  const industry = searchParams.industry as Industry | undefined;
  const city = searchParams.city;
  const { items, total } = await getPilots({ city, industry });

  return (
    <div className="section">
      <div className="container-page">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">飞手库</h1>
          <p className="mt-1 text-sm text-ink-500">共 {total} 位飞手 · 全部经过资质合规验证</p>
        </header>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Link href="/pilots" className={`chip ${!industry ? 'bg-brand-500 text-white' : ''}`}>全部行业</Link>
          {INDUSTRIES.map((i) => (
            <Link key={i.key} href={`/pilots?industry=${i.key}`} className={`chip ${industry === i.key ? 'bg-brand-500 text-white' : ''}`}>
              {i.label}
            </Link>
          ))}
        </div>
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <Link href="/pilots" className={`chip ${!city ? 'bg-accent-500 text-white' : ''}`}>全部城市</Link>
          {SITE.cities.map((c) => (
            <Link key={c} href={`/pilots?city=${encodeURIComponent(c)}`} className={`chip ${city === c ? 'bg-accent-500 text-white' : ''}`}>{c}</Link>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="card p-10 text-center text-ink-500">暂无符合条件的飞手。</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <PilotCard key={p.id} pilot={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
