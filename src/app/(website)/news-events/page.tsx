import NewsletterForm from '@/components/NewsletterForm'
import Link from 'next/link'
import SmartImage from '@/components/SmartImage'
import TideTimes from '@/components/TideTimes'
import WeatherWidget from '@/components/WeatherWidget'
import { getPageData } from '@/lib/outstatic'
import LivePoshFeedClient from './LivePoshFeedClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'News and Events - The Ship Inn Porlock Weir',
  description: 'Stay up to date with the latest news and upcoming events at The Ship Inn, Porlock Weir.',
}

export default async function Page({
  searchParams
}: {
  searchParams?: Promise<{ post?: string }>
}) {
  const resolvedParams = searchParams ? await searchParams : {}
  const initialPostId = typeof resolvedParams?.post === 'string' ? resolvedParams.post : undefined
  const pageData = getPageData('news-events')
  
  const heroImage = pageData?.coverImage || '/images/Ship_Inn_Exterior_06.webp'
  const heroAlt = pageData?.heroAlt || 'The Ship Inn Porlock Weir Exterior and Beer Garden'

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero Section */}
      <section className="relative h-[40vh] bg-ship-blue-900 flex items-center justify-center mb-16 overflow-hidden">
        {heroImage && (
          <SmartImage
            src={heroImage}
            alt={heroAlt}
            fill
            priority
            className="object-cover"
          />
        )}
        <div className="absolute inset-0 bg-black/40 z-10" />
        <div className="relative z-20 text-center text-white max-w-4xl px-6">
          <h1 className="text-5xl md:text-7xl font-bold mb-6 font-centaur drop-shadow-lg">News & Events</h1>
          <p className="text-xl md:text-2xl font-light tracking-wide max-w-2xl mx-auto opacity-90">
            Discover what's happening at Porlock Weir, from live music to seasonal specials.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 pb-20 grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-8 space-y-20">

          {/* Live POSH Feed (Published from /staff — Auto-Archiving Events, News, Reels & Menu PDFs) */}
          <LivePoshFeedClient initialPostId={initialPostId} />
        </div>

        {/* Sidebar */}
        <aside className="lg:col-span-4 space-y-8">
          <div className="sticky top-24 space-y-8">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-stone-100">
              <h3 className="text-xl font-bold font-centaur mb-4 text-ship-blue-900 border-b border-stone-100 pb-2">Newsletter</h3>
              <p className="mb-6 text-stone-600 text-sm">Join our community for exclusive offers and first announcements of special events.</p>
              <NewsletterForm />
            </div>

            {/* Gift Voucher Card */}
            <div className="bg-ship-blue-900 p-6 rounded-xl shadow-sm border border-stone-100 text-white relative overflow-hidden">
              <div className="absolute inset-0 opacity-10 bg-[url('/pattern.png')]"></div>
              <div className="relative z-10 text-center">
                <h3 className="text-xl font-bold font-centaur mb-4">The Perfect Gift</h3>
                <div className="mb-4 flex justify-center">
                  <SmartImage
                    src="/images/ship-inn-voucher.webp"
                    alt="Gift Voucher"
                    className="w-32 rounded-lg shadow-lg rotate-[-3deg] border-2 border-white/20"
                  />
                </div>
                <p className="mb-6 text-ship-blue-100 text-sm">
                  Our monetary vouchers make a great gift – whether it’s a night away or lunch or dinner with us.
                </p>
                <Link
                  href="/contact"
                  className="inline-block bg-amber-500 hover:bg-amber-400 text-ship-blue-950 font-bold py-2 px-6 rounded-full text-sm transition-transform hover:-translate-y-1 shadow-md"
                >
                  Enquire About Vouchers
                </Link>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-stone-100">
              <WeatherWidget />
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-stone-100">
              <TideTimes />
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
