import type { Metadata } from 'next'
import Link from 'next/link'
import HeroCarousel from '@/components/HeroCarousel'
import NewsletterSignup from '@/components/NewsletterSignup'
import SmartImage from '@/components/SmartImage'
import CalendarCTAButton from '@/components/CalendarCTAButton'
import TestimonialCarousel from '@/components/testimonials/TestimonialCarousel'
import { getPageData } from '@/lib/outstatic'
import { getPublishedTestimonialsWithGoogle } from '@/lib/testimonials'
import { TrackedFeatureCard, TrackedHeroButton } from '@/components/TrackedContactLinks'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Homepage Preview (2027 Calendar CTA) | The Ship Inn, Porlock Weir',
  robots: { index: false, follow: false }
}

export default async function DemoHomePage() {
  const pageData = getPageData('home')
  const { testimonials } = await getPublishedTestimonialsWithGoogle()

  const fixPath = (p: string) => (p ? p.replace(/^\/\//, '/') : '')
  const heroImage1 = fixPath(pageData?.heroImageOne || '/images/Ship -new-thatch.webp')
  const heroImage2 = fixPath(pageData?.heroImageTwo || '')
  const heroImage3 = fixPath(pageData?.heroImageThree || '')
  const heroImages = [heroImage1, heroImage2, heroImage3].filter(Boolean)

  const heroAlt = pageData?.heroAlt || 'The Ship Inn Exterior'
  const strapline = pageData?.strapline || 'Historic charm meets modern comfort'

  const introParagraphs = [
    pageData?.introParagraphOne,
    pageData?.introParagraphTwo,
    pageData?.introParagraphThree,
    pageData?.introParagraphFour,
    pageData?.introParagraphFive
  ]
    .map((p, idx) => {
      if (p !== undefined && p !== null) return p
      const fallbacks = [
        "Nestled in the heart of the stunning Exmoor coast, The Ship Inn at Porlock Weir is more than just a pub—it's a destination, a retreat, and a warm welcome at the edge of the sea. With roots tracing back over 200 years, our historic inn has long been a haven for weary travellers, sailors, walkers, and locals alike.",
        "Set against the dramatic backdrop of Porlock Bay and the ancient woodland of Exmoor National Park, The Ship Inn blends timeless charm with modern comfort. Whether you’re dropping in for a pint of local ale, a hearty meal or staying the night in one of our cosy rooms, you'll feel the character and history.",
        "In the summertime, our outdoor tables offer some of the best views on the coast—perfect for enjoying a cold drink, a leisurely lunch, or simply watching the boats drift by as the sun sets over the harbour.",
        "At our core, we’re all about relaxed hospitality. Log fires, sea views, good conversation, and great food, these are the ingredients we believe make a perfect visit. We’re proud to champion West Country suppliers and seasonal menus.",
        "Whether you're exploring the South West Coast Path or simply soaking in the peaceful harbour setting, The Ship Inn is your home by the sea."
      ]
      return fallbacks[idx]
    })
    .filter(Boolean)

  const feature1Title = pageData?.featureOneTitle || 'Comfortable Accommodation'
  const feature1Desc =
    pageData?.featureOneDesc ||
    'Three beautifully appointed rooms, each with modern amenities and traditional charm.'
  const feature2Title = pageData?.featureTwoTitle || 'Traditional Pub & Restaurant'
  const feature2Desc =
    pageData?.featureTwoDesc ||
    'Enjoy locally sourced food and fine ales in our historic pub with harbour views.'
  const feature3Title = pageData?.featureThreeTitle || 'Perfect Location'
  const feature3Desc =
    pageData?.featureThreeDesc ||
    'Situated in the heart of Porlock Weir with easy access to Exmoor National Park.'

  return (
    <div className="min-h-screen">
      {/* Hero Section with 2027 Flip-Page Calendar CTA */}
      <section className="relative min-h-[calc(100svh-5rem)] w-full flex items-center justify-center pt-32 pb-10 sm:py-10 lg:py-12 overflow-hidden">
        <HeroCarousel images={heroImages} alt={heroAlt} />
        <div className="absolute inset-0 bg-black/40"></div>

        {/* 2027 Folding Calendar CTA */}
        <CalendarCTAButton href="/calendar" />

        <div className="relative z-10 w-full flex items-center justify-center">
          <div className="text-center max-w-6xl mx-auto px-6">
            <div className="bg-white rounded-full w-28 h-28 sm:w-36 sm:h-36 lg:w-44 lg:h-44 xl:w-52 xl:h-52 mx-auto mb-3 sm:mb-4 lg:mb-5 flex items-center justify-center shadow-2xl overflow-hidden p-3 sm:p-4 lg:p-5 relative">
              <SmartImage
                src="/images/the_ship_inn2.webp"
                alt="The Ship Inn Logo"
                priority
                className="max-w-full max-h-full object-contain"
              />
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-semibold mb-3 sm:mb-4 text-white text-shadow-lg leading-tight">
              <span className="block">Welcome to</span>
              <span className="block text-yellow-300">The Ship Inn Porlock Weir</span>
            </h1>
            <p className="text-base sm:text-xl lg:text-2xl mb-6 sm:mb-8 text-white opacity-90 text-shadow-md">
              {strapline}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 justify-center items-center">
              <TrackedHeroButton
                buttonName="Hero: From the Cabins"
                href="/rooms"
                className="w-full sm:w-auto bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-sans font-bold px-8 py-3.5 rounded-full text-base sm:text-lg shadow-2xl shadow-yellow-500/30 hover:shadow-yellow-500/50 hover:scale-105 transition-all duration-300 inline-flex items-center justify-center gap-2.5"
              >
                <svg className="w-5 h-5 text-slate-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                <span>From the Cabins</span>
              </TrackedHeroButton>
              <TrackedHeroButton
                buttonName="Hero: Contact us"
                href="/contact"
                className="w-full sm:w-auto bg-white/15 hover:bg-white/25 text-white border-2 border-white/60 hover:border-white backdrop-blur-md font-sans font-semibold px-8 py-3.5 rounded-full text-base sm:text-lg shadow-xl hover:shadow-white/20 hover:scale-105 transition-all duration-300 inline-flex items-center justify-center gap-2.5"
              >
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <span>Contact us</span>
              </TrackedHeroButton>
            </div>
          </div>
        </div>
      </section>

      {/* Introduction Section */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-8">Your Coastal Retreat in Porlock Weir</h2>
            <div className="text-xl text-gray-600 max-w-4xl mx-auto space-y-6 text-left md:text-center">
              {introParagraphs.map((para, index) => (
                <p key={index}>{para}</p>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 mt-12">
            <TrackedFeatureCard
              href="/rooms"
              featureKey="Rooms Feature"
              title={feature1Title}
              description={feature1Desc}
              buttonText="Explore Our Rooms"
              iconGradient="bg-gradient-to-br from-blue-500 to-blue-700 text-white"
              icon={
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              }
            />
            <TrackedFeatureCard
              href="/food-drink"
              featureKey="Pub & Restaurant Feature"
              title={feature2Title}
              description={feature2Desc}
              buttonText="View Food & Menus"
              iconGradient="bg-gradient-to-br from-teal-500 to-teal-700 text-white"
              icon={
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
            <TrackedFeatureCard
              href="/things-to-do"
              featureKey="Location Feature"
              title={feature3Title}
              description={feature3Desc}
              buttonText="Discover Porlock Weir"
              iconGradient="bg-gradient-to-br from-amber-500 to-orange-600 text-white"
              icon={
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
            />
          </div>
        </div>
      </section>

      {/* Guest Testimonials Carousel */}
      {testimonials.length > 0 && (
        <section className="py-16 bg-slate-50 border-y border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
              <div>
                <p className="text-xs font-sans font-bold uppercase tracking-widest text-amber-600 mb-1">
                  Guest Experiences
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">What Our Guests Say</h2>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/review"
                  className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-sans font-bold text-sm px-5 py-2.5 rounded-full transition"
                >
                  + Share Your Experience →
                </Link>
                <Link
                  href="/reviews"
                  className="inline-flex items-center gap-1 text-sm font-sans font-semibold text-ship-blue-700 hover:text-ship-blue-900"
                >
                  Read All Reviews →
                </Link>
              </div>
            </div>
            <TestimonialCarousel testimonials={testimonials} />
          </div>
        </section>
      )}

      <NewsletterSignup />
    </div>
  )
}
