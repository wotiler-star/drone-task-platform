import Link from 'next/link';
import { SITE, INDUSTRIES } from '@/config/site';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-ink-100 bg-white">
      <div className="container-page grid gap-8 py-12 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-white">翼</span>
            {SITE.name}
          </div>
          <p className="mt-3 text-sm text-ink-500">{SITE.description}</p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink-900">服务行业</h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-500">
            {INDUSTRIES.slice(0, 6).map((i) => (
              <li key={i.key}>
                <Link href={`/cities/${encodeURIComponent(SITE.cities[0])}/${i.key}`} className="hover:text-brand-600">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink-900">开放城市</h4>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm text-ink-500">
            {SITE.cities.map((c) => (
              <li key={c}>
                <Link href={`/cities/${encodeURIComponent(c)}`} className="hover:text-brand-600">
                  {c}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink-900">平台</h4>
          <ul className="mt-3 space-y-2 text-sm text-ink-500">
            <li><Link href="/how-it-works" className="hover:text-brand-600">如何运作</Link></li>
            <li><Link href="/tasks" className="hover:text-brand-600">任务市场</Link></li>
            <li><Link href="/pilots" className="hover:text-brand-600">飞手库</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-100 py-4 text-center text-xs text-ink-500">
        © {new Date().getFullYear()} {SITE.name} · 飞手合规验证 · 担保交易 · 数据直达
      </div>
    </footer>
  );
}
