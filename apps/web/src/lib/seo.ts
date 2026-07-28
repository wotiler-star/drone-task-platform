import { SITE } from '@/config/site';
import type { Pilot, Task } from '@drone/shared';

/**
 * 结构化数据（JSON-LD）助手 —— SEO/GEO 核心。
 * 复用 schema.org 的 Organization / LocalBusiness / Service / FAQ / BreadcrumbList，
 * 让 Google / Bing / 百度 以及 AI 搜索引擎（GEO）都能准确理解页面语义。
 */

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.name,
    alternateName: SITE.nameEn,
    url: SITE.url,
    description: SITE.description,
    slogan: SITE.tagline,
    sameAs: [],
  };
}

export function localBusinessJsonLd(city: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: `${SITE.name}（${city}）`,
    image: `${SITE.url}/og.png`,
    url: `${SITE.url}/cities/${encodeURIComponent(city)}`,
    areaServed: city,
    description: `${SITE.name}在${city}提供无人机接单与航拍测绘巡检服务，AI 撮合附近合规飞手，担保交易、数据直达。`,
    address: { '@type': 'PostalAddress', addressLocality: city, addressCountry: 'CN' },
    priceRange: '¥¥',
  };
}

export function serviceJsonLd(opts: { city: string; industry: string; industryLabel: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: `${opts.city}${opts.industryLabel}无人机服务`,
    serviceType: opts.industryLabel,
    areaServed: opts.city,
    provider: { '@type': 'Organization', name: SITE.name, url: SITE.url },
    description: `在${opts.city}提供${opts.industryLabel}无人机接单服务：合规飞手、担保支付、在线数据交付。`,
    url: `${SITE.url}/cities/${encodeURIComponent(opts.city)}/${opts.industry}`,
  };
}

export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  };
}

export function breadcrumbJsonLd(trail: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      item: t.url,
    })),
  };
}

export function pilotJsonLd(p: Pilot) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.name,
    jobTitle: '无人机飞手',
    address: { '@type': 'PostalAddress', addressLocality: p.city, addressCountry: p.country },
    knowsAbout: p.industries,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: p.rating,
      reviewCount: p.reviewCount,
    },
  };
}

export function taskJsonLd(t: Task) {
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: t.title,
    description: t.description,
    datePosted: t.createdAt,
    hiringOrganization: { '@type': 'Organization', name: SITE.name },
    jobLocation: {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: t.city, addressCountry: t.country },
    },
    baseSalary: {
      '@type': 'MonetaryAmount',
      currency: 'CNY',
      value: { '@type': 'QuantitativeValue', value: t.budget, unitText: 'DAY' },
    },
  };
}
