import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/staff',
          '/api',
          '/outstatic',
          '/demo-posh-7924',
          '/demo-shipwreck-7924',
          '/demo-testimonials-7924',
          '/xmas-preview-7924',
          '/review',
          '/reviews',
        ],
      },
    ],
    sitemap: 'https://www.theshipinnporlockweir.co.uk/sitemap.xml',
  }
}
