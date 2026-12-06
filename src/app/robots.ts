import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: ['facebookexternalhit', 'Facebot', 'Twitterbot', 'WhatsApp'],
        allow: ['/', '/demo-posh-7924', '/api/demo-posh/image'],
        disallow: ['/admin', '/staff', '/outstatic'],
      },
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
          '/demo-vouchers-7924',
          '/xmas-preview-7924',
          '/proposal-dec-2026',
          '/review',
          '/reviews',
        ],
      },
    ],
    sitemap: 'https://www.theshipinnporlockweir.co.uk/sitemap.xml',
  }
}
