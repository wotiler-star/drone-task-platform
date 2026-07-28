import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.nameEn,
    description: SITE.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f8fc',
    theme_color: '#2f7bff',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
