import Link from 'next/link';
import type { Metadata } from 'next';
import { getTasks } from '@/lib/data';
import { TaskCard } from '@/components/TaskCard';
import { SITE, INDUSTRIES } from '@/config/site';
import type { Industry } from '@drone/shared';

export const metadata: Metadata = {
  title: '任务市场',
  description: '浏览全国在招的无人机任务：测绘、巡检、农业、影视、安防等，AI 撮合附近合规飞手，担保交易。',
  alternates: { canonical: '/tasks' },
};

export default async function TasksPage({
  searchParams,
}: {
  searchParams: { city?: string; industry?: string };
}) {
  const industry = searchParams.industry as Industry | undefined;
  const city = searchParams.city;
  const { items, total } = await getTasks({ city, industry, status: 'open' });

  return (
    <div className="section">
      <div className="container-page">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">任务市场</h1>
            <p className="mt-1 text-sm text-ink-500">共 {total} 个在招任务 · 选择行业与城市快速筛选</p>
          </div>
          <Link href="/tasks/new" className="btn-primary">+ 发布任务</Link>
        </header>

        {/* 筛选 */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Link href="/tasks" className={`chip ${!industry ? 'bg-brand-500 text-white' : ''}`}>全部行业</Link>
          {INDUSTRIES.map((i) => (
            <Link
              key={i.key}
              href={`/tasks?industry=${i.key}${city ? `&city=${encodeURIComponent(city)}` : ''}`}
              className={`chip ${industry === i.key ? 'bg-brand-500 text-white' : ''}`}
            >
              {i.label}
            </Link>
          ))}
        </div>
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <Link href="/tasks" className={`chip ${!city ? 'bg-accent-500 text-white' : ''}`}>全部城市</Link>
          {SITE.cities.map((c) => (
            <Link
              key={c}
              href={`/tasks?city=${encodeURIComponent(c)}${industry ? `&industry=${industry}` : ''}`}
              className={`chip ${city === c ? 'bg-accent-500 text-white' : ''}`}
            >
              {c}
            </Link>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="card p-10 text-center text-ink-500">暂无符合条件的任务，换个筛选试试。</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
