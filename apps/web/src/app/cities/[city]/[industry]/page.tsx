import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SITE, INDUSTRIES, industryInfo } from '@/config/site';
import { getPilots, getTasks } from '@/lib/data';
import { PilotCard } from '@/components/PilotCard';
import { TaskCard } from '@/components/TaskCard';
import { serviceJsonLd, faqJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import type { Industry } from '@drone/shared';

export function generateStaticParams() {
  const out: { city: string; industry: string }[] = [];
  for (const city of SITE.cities) {
    for (const ind of INDUSTRIES) {
      out.push({ city, industry: ind.key });
    }
  }
  return out;
}

export async function generateMetadata({ params }: { params: { city: string; industry: string } }): Promise<Metadata> {
  const city = decodeURIComponent(params.city);
  const info = INDUSTRIES.find((i) => i.key === params.industry);
  if (!info) return { title: '未找到' };
  return {
    title: `${city}${info.label} | ${city}无人机接单`,
    description: `${city}${info.label}无人机服务：AI 撮合附近合规飞手，担保交易、在线数据交付。${info.blurb}。`,
    alternates: { canonical: `/cities/${encodeURIComponent(city)}/${params.industry}` },
  };
}

export default async function CityIndustryPage({ params }: { params: { city: string; industry: string } }) {
  const city = decodeURIComponent(params.city);
  const info = INDUSTRIES.find((i) => i.key === params.industry) as IndustryInfo | undefined;
  if (!info) notFound();

  const [pilots, tasks] = await Promise.all([
    getPilots({ city, industry: info.key as Industry, page: 1 }),
    getTasks({ city, industry: info.key as Industry, status: 'open', page: 1 }),
  ]);

  const faqs = [
    { q: `在${city}做${info.label}需要多少钱？`, a: `${city}${info.label}按项目或按时计费，具体取决于作业范围与交付物（如${info.blurb}）。平台担保托管，验收后放款，资金安全。` },
    { q: `${city}${info.label}飞手如何保证合规？`, a: `平台对${city}本地飞手进行执照、身份与设备核验，通过者获数字信任令牌，可公开扫码核验，确保作业合法合规。` },
    { q: `交付成果以什么形式提供？`, a: `支持${info.blurb}等交付物，可在平台内协作审阅、标注与下载，形成可追溯的数据资产。` },
  ];

  const trail = [
    { name: '首页', url: 'https://www.cloudwing.example.com/' },
    { name: `${city}无人机服务`, url: `https://www.cloudwing.example.com/cities/${encodeURIComponent(city)}` },
    { name: `${city}${info.label}`, url: `https://www.cloudwing.example.com/cities/${encodeURIComponent(city)}/${info.key}` },
  ];

  return (
    <div className="section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd({ city, industry: info.key, industryLabel: info.label })) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(trail)) }} />
      <div className="container-page">
        <nav className="text-sm text-ink-500">
          <Link href={`/cities/${encodeURIComponent(city)}`} className="hover:text-brand-600">{city}无人机服务</Link>
          <span className="mx-1">/</span>
          <span className="text-ink-700">{info.label}</span>
        </nav>
        <h1 className="mt-3 text-3xl font-bold text-ink-900 sm:text-4xl">{city}{info.label}</h1>
        <p className="mt-3 max-w-2xl text-ink-700">
          {city}{info.label}无人机接单服务：发布需求后，AI 撮合{city}附近合规飞手，提供{info.blurb}等能力，
          担保托管交易、在线数据交付，专业可信、可追溯。
        </p>

        <h2 className="mt-8 text-xl font-bold text-ink-900">{city}{info.label}飞手</h2>
        {pilots.items.length === 0 ? (
          <p className="mt-3 text-ink-500">该城市暂无该行业飞手，发布任务后我们将为您跨城匹配。</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pilots.items.map((p) => (
              <PilotCard key={p.id} pilot={p} />
            ))}
          </div>
        )}

        <h2 className="mt-8 text-xl font-bold text-ink-900">{city}{info.label}在招任务</h2>
        {tasks.items.length === 0 ? (
          <p className="mt-3 text-ink-500">该城市暂无该行业在招任务，可发布需求快速匹配飞手。</p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tasks.items.map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </div>
        )}

        <section className="mt-10">
          <h2 className="text-xl font-bold text-ink-900">为什么在{city}选择云翼接单做{info.label}</h2>
          <ul className="mt-3 max-w-3xl list-disc space-y-2 pl-5 text-ink-700">
            <li>本地化撮合：优先匹配{city}附近飞手，到场快、成本低。</li>
            <li>合规可信：飞手资质核验 + 数字信任令牌，作业合法可追溯。</li>
            <li>担保交易：资金托管、验收放款、纠纷仲裁。</li>
            <li>数据直达：{info.blurb}等交付物在线协作。</li>
          </ul>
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

interface IndustryInfo {
  key: Industry;
  label: string;
  icon: string;
  blurb: string;
}
