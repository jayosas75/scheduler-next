import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        // Allow the public landing + about pages so search engines can index them.
        // Block everything behind auth — calendar data is private.
        allow: ['/', '/about'],
        disallow: [
          '/calendar',
          '/api/',
          '/login',
          '/register',
          '/forgot-password',
          '/reset-password',
        ],
      },
    ],
    sitemap: 'https://laviestellaire.com/sitemap.xml',
  };
}
