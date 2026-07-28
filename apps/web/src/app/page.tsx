import Link from 'next/link';
import { SITE, INDUSTRIES } from '@/config/site';
import { getPilots, getTasks } from '@/lib/data';
import { PilotCard } from '@/components/PilotCard';
import { TaskCard } from '@/components/TaskCard';
import { faqJsonLd } from '@/lib/seo';

export default async function HomePage() {
  const [pilots, tasks] = await Promise.all([getPilots({ page: 1 }), getTasks({ status: 'open', page: 1 })]);

  const faqs = [
    {
      q: '云翼接单平台如何保证飞手合规可信？',
      a: '平台对飞手资质（CAAC/AOPA/FAA 等执照）、身份与设备进行验证，通过者获得"数字信任令牌"，发布方可扫码或凭链接公开核验，确保每一次飞行合法合规。',
    },
    {
      q: '无人机接单的款项安全吗？',
      a: '采用担保托管支付：发布方付款进入托管，飞手交付并经验收后系统放款，纠纷由平台仲裁，资金全程受保护。',
    },
    {
      q: '平台如何为我匹配最近的飞手？',
      a: '基于位置与行业的 AI 智能撮合：综合距离、行业匹配度、评分、响应速度与合规等级，给出可解释的最优飞手推荐。',
    },
    {
      q: '交付的航测数据以什么形式提供？',
      a: '支持 2D 正射影像、3D 网格模型、点云、热成像/热力图与在线报告，可在平台内协作审阅、标注与下载。',
    },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-bg">
        <div className="container-page grid gap-8 py-16 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="chip">🌍 覆盖 {SITE.cities.length}+ 城市 · 8 大行业</span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-ink-900 sm:text-5xl">
              一键发布任务，<span className="text-brand-600">附近合规飞手</span>即刻接单
            </h1>
            <p className="mt-4 max-w-xl text-lg text-ink-700">{SITE.tagline}。AI 智能撮合、担保托管交易、在线数据交付，让每一次飞行都专业、可信、可追溯。</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/tasks" className="btn-primary">发布任务</Link>
              <Link href="/pilots" className="btn-ghost">浏览飞手库</Link>
            </div>
            <dl className="mt-8 grid grid-cols-3 gap-4 max-w-md">
              <div><dt className="text-2xl font-bold text-brand-600">12k+</dt><dd className="text-xs text-ink-500">认证飞手</dd></div>
              <div><dt className="text-2xl font-bold text-brand-600">8</dt><dd className="text-xs text-ink-500">服务行业</dd></div>
              <div><dt className="text-2xl font-bold text-brand-600">98%</dt><dd className="text-xs text-ink-500">完成满意度</dd></div>
            </dl>
          </div>
          <div className="relative hidden lg:block">
            <div className="card p-5 shadow-pop">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">附近的飞手</span>
                <span className="chip">AI 撮合</span>
              </div>
              <ul className="space-y-2">
                {pilots.items.slice(0, 4).map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg bg-bg px-3 py-2 text-sm">
                    <span className="font-medium">{p.name} · {p.city}</span>
                    <span className="text-accent-600">匹配度 {Math.min(99, Math.round(p.rating * 18))}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 如何运作 */}
      <section className="section">
        <div className="container-page">
          <h2 className="text-center text-2xl font-bold text-ink-900 sm:text-3xl">三步完成无人机接单</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { n: '1', t: '发布任务', d: '填写行业、地点、预算与交付要求，地图圈选作业范围。', icon: '📝' },
              { n: '2', t: 'AI 撮合飞手', d: '系统推荐附近最优合规飞手，担保托管付款更安心。', icon: '🤝' },
              { n: '3', t: '交付与验收', d: '飞手在线交付影像/模型/报告，验收后自动放款。', icon: '🚁' },
            ].map((s) => (
              <div key={s.n} className="card p-6">
                <div className="text-3xl">{s.icon}</div>
                <h3 className="mt-3 text-lg font-semibold text-ink-900">{s.t}</h3>
                <p className="mt-2 text-sm text-ink-500">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 行业 */}
      <section className="section bg-white">
        <div className="container-page">
          <h2 className="text-center text-2xl font-bold text-ink-900 sm:text-3xl">覆盖全行业的无人机能力</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INDUSTRIES.map((i) => (
              <Link key={i.key} href={`/cities/${encodeURIComponent(SITE.cities[0])}/${i.key}`} className="card p-5 transition hover:-translate-y-0.5">
                <div className="text-2xl">{i.icon}</div>
                <h3 className="mt-2 font-semibold text-ink-900">{i.label}</h3>
                <p className="mt-1 text-sm text-ink-500">{i.blurb}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 精选飞手 */}
      <section className="section">
        <div className="container-page">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-bold text-ink-900 sm:text-3xl">精选飞手</h2>
            <Link href="/pilots" className="text-sm font-medium text-brand-600">查看全部 →</Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pilots.items.slice(0, 6).map((p) => (
              <PilotCard key={p.id} pilot={p} />
            ))}
          </div>
        </div>
      </section>

      {/* 任务市场 */}
      <section className="section bg-white">
        <div className="container-page">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-bold text-ink-900 sm:text-3xl">最新任务</h2>
            <Link href="/tasks" className="text-sm font-medium text-brand-600">进入任务市场 →</Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tasks.items.slice(0, 6).map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </div>
        </div>
      </section>

      {/* 为什么选择（复刻竞品特色） */}
      <section className="section">
        <div className="container-page">
          <h2 className="text-center text-2xl font-bold text-ink-900 sm:text-3xl">为什么选择云翼接单</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              { t: '合规验证引擎', d: '执照/身份/设备三重核验 + 数字信任令牌，扫码即验。', icon: '🛡️' },
              { t: '担保托管支付', d: '资金托管、验收放款、纠纷仲裁，交易零风险。', icon: '💳' },
              { t: 'AI 智能撮合', d: '距离/行业/评分/响应多因子可解释推荐。', icon: '🤖' },
              { t: '地图化任务', d: '地图圈选作业范围，附近飞手一目了然。', icon: '🗺️' },
              { t: '在线数据交付', d: '正射/3D/点云/热图/报告，平台内协作。', icon: '📊' },
              { t: '开放 API', d: '企业可对接调度与机队系统，自动化作业。', icon: '🔌' },
            ].map((f) => (
              <div key={f.t} className="card p-5">
                <div className="text-2xl">{f.icon}</div>
                <h3 className="mt-2 font-semibold text-ink-900">{f.t}</h3>
                <p className="mt-1 text-sm text-ink-500">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ（GEO 友好） */}
      <section className="section bg-white">
        <div className="container-page max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-ink-900 sm:text-3xl">常见问题</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="card p-4" open>
                <summary className="cursor-pointer font-medium text-ink-900">{f.q}</summary>
                <p className="mt-2 text-sm text-ink-500">{f.a}</p>
              </details>
            ))}
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faqs)) }} />
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container-page">
          <div className="card overflow-hidden bg-brand-600 p-10 text-center text-white shadow-pop">
            <h2 className="text-2xl font-bold sm:text-3xl">准备好发布你的第一个无人机任务？</h2>
            <p className="mt-2 text-brand-100">免费发布，AI 为你匹配附近最优飞手。</p>
            <Link href="/tasks" className="btn mt-5 bg-white text-brand-700 hover:bg-brand-50">立即发布任务</Link>
          </div>
        </div>
      </section>
    </>
  );
}
