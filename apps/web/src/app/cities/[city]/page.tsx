import Link from 'next/link';
import type { Metadata } from 'next';
import { SITE, INDUSTRIES } from '@/config/site';
import { getPilots, getTasks } from '@/lib/data';
import { PilotCard } from '@/components/PilotCard';
import { TaskCard } from '@/components/TaskCard';
import { localBusinessJsonLd, faqJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import type { Industry } from '@drone/shared';

export function generateStaticParams() {
  return SITE.cities.map((city) => ({ city }));
}

export async function generateMetadata({ params }: { params: { city: string } }): Promise<Metadata> {
  const city = decodeURIComponent(params.city);
  return {
    title: `${city}无人机接单 | ${city}飞手与航拍测绘巡检服务`,
    description: `${city}无人机接单平台：AI 撮合附近合规飞手，覆盖测绘、巡检、农业、影视等行业，担保交易、在线数据交付。`,
    alternates: { canonical: `/cities/${encodeURIComponent(city)}` },
  };
}

export default async function CityLandingPage({ params }: { params: { city: string } }) {
  const city = decodeURIComponent(params.city);
  const [pilots, tasks] = await Promise.all([
    getPilots({ city, page: 1 }),
    getTasks({ city, status: 'open', page: 1 }),
  ]);

  const faqs = [
    { q: `在${city}如何找到靠谱的无人机飞手？`, a: `在${city}发布任务后，平台基于位置与行业 AI 撮合附近合规飞手，所有飞手均通过资质与身份核验，可凭数字信任令牌公开核验。` },
    { q: `${city}无人机服务的价格大概多少？`, a: `${city}无人机服务按项目或按时计费，测绘巡检类项目通常数千至数万元，具体视作业范围与交付要求而定，平台采用担保托管保障资金安全。` },
    { q: `${city}支持哪些无人机作业类型？`, a: `覆盖测绘航测、设施巡检、农业植保、房地产建筑、影视航拍、安防应急、物流配送与环保监测等全行业。` },
  ];

  const trail = [
    { name: '首页', url: 'https://www.cloudwing.example.com/' },
    { name: `${city}无人机服务`, url: `https://www.cloudwing.example.com/cities/${encodeURIComponent(city)}` },
  ];

  return (
    <div className="section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd(city)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(trail)) }} />
      <div className="container-page">
        <h1 className="text-3xl font-bold text-ink-900 sm:text-4xl">{city}无人机接单平台</h1>
        <p className="mt-3 max-w-2xl text-ink-700">
          {city}本地无人机服务一站式撮合：发布任务后，AI 智能匹配{city}附近的合规飞手，支持测绘、巡检、农业、影视等全行业作业，
          担保托管交易、在线数据交付，让每一次飞行专业、可信、可追溯。
        </p>

        <h2 className="mt-8 text-xl font-bold text-ink-900">{city}无人机服务行业</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {INDUSTRIES.map((i) => (
            <Link key={i.key} href={`/cities/${encodeURIComponent(city)}/${i.key}`} className="card p-5 transition hover:-translate-y-0.5">
              <div className="text-2xl">{i.icon}</div>
              <h3 className="mt-2 font-semibold text-ink-900">{city}{i.label}</h3>
              <p className="mt-1 text-sm text-ink-500">{i.blurb}</p>
            </Link>
          ))}
        </div>

        {pilots.items.length > 0 && (
          <>
            <h2 className="mt-8 text-xl font-bold text-ink-900">{city}认证飞手</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pilots.items.map((p) => (
                <PilotCard key={p.id} pilot={p} />
              ))}
            </div>
          </>
        )}

        {tasks.items.length > 0 && (
          <>
            <h2 className="mt-8 text-xl font-bold text-ink-900">{city}在招任务</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tasks.items.map((t) => (
                <TaskCard key={t.id} task={t} />
              ))}
            </div>
          </>
        )}

        <section className="mt-10">
          <h2 className="text-xl font-bold text-ink-900">关于{city}无人机服务</h2>
          <p className="mt-3 max-w-3xl text-ink-700">
            {city}作为重点服务城市，平台已接入多名本地认证飞手与多类型无人机机队。无论是城市测绘、基础设施巡检、
            农业植保还是商业航拍，您都可以在{city}快速发起任务，由 AI 匹配最合适的飞手，并通过担保托管与在线交付完成闭环。
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold text-ink-900">常见问题</h2>
          <div className="mt-4 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="card p-4" open>
                <summary className="cursor-pointer font-medium text-ink-900">{f.q}</summary>
                <p className="mt-2 text-sm text-ink-500">{f.a}</p>
              </details>
            ))}
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faqs)) }} />
        </section>
      </div>
    </div>
  );
}
