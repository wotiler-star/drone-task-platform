import type { MetadataRoute } from 'next';
import { SITE, INDUSTRIES } from '@/config/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url;
  const staticRoutes = ['', '/tasks', '/pilots', '/how-it-works'].map((p) => ({
    url: `${base}${p}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: p === '' ? 1 : 0.8,
  }));

  const cityRoutes = SITE.cities.map((c) => ({
    url: `${base}/cities/${encodeURIComponent(c)}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const cityIndustryRoutes = SITE.cities.flatMap((c) =>
    INDUSTRIES.map((i) => ({
      url: `${base}/cities/${encodeURIComponent(c)}/${i.key}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  );

  return [...staticRoutes, ...cityRoutes, ...cityIndustryRoutes];
}
