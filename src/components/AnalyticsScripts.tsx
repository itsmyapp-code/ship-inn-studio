'use client'

import { useEffect, useRef, Suspense } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import Script from 'next/script'
import { useCookieConsent } from '@/lib/hooks/useCookieConsent'

declare global {
  interface Window {
    dataLayer: any[]
    gtag: (...args: any[]) => void
  }
}

function GaRouteChangeTracker({ gaId }: { gaId: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isFirstRender = useRef(true)

  useEffect(() => {
    const query = searchParams?.toString()
    const fullPath = query ? `${pathname}?${query}` : pathname

    // Skip the very first render because the initial gtag('config', gaId) fires the first pageview
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('config', gaId, {
        page_path: fullPath,
        page_location: window.location.href,
        page_title: document.title,
      })
    }
  }, [pathname, searchParams, gaId])

  return null
}

export default function AnalyticsScripts() {
  const { consent } = useCookieConsent()
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-60V93GPD0C'

  if (consent !== 'granted' || !gaId) return null

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${gaId}', {
            page_path: window.location.pathname + window.location.search,
          });
        `}
      </Script>
      <Suspense fallback={null}>
        <GaRouteChangeTracker gaId={gaId} />
      </Suspense>
    </>
  )
}
