import Link from 'next/link';
import { SITE } from '@/config/site';

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-ink-900">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-white">翼</span>
          <span className="text-lg">{SITE.name}</span>
          <span className="hidden text-xs font-normal text-ink-500 sm:inline">{SITE.nameEn}</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {SITE.nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-600"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/tasks/new" className="btn-ghost hidden sm:inline-flex">
            发布任务
          </Link>
          <Link href="/pilots" className="btn-primary">
            找飞手
          </Link>
        </div>
      </div>
    </header>
  );
}
