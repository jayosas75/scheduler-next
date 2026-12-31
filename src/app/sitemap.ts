import type { MetadataRoute } from 'next';

// Public, indexable pages only. Everything behind auth is blocked in robots.ts.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://laviestellaire.com';
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/terms`, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
