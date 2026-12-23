'use client'

import React, { useRef } from 'react'
import Link from 'next/link'
import { trackVideoWatch } from '@/lib/analytics'

interface WatchVideoClientProps {
  videoUrl: string
  posterUrl: string
  title: string
}

export default function WatchVideoClient({ videoUrl, posterUrl, title }: WatchVideoClientProps) {
  const hasPlayedRef = useRef(false)

  return (
    <>
      <div className="rounded-2xl overflow-hidden border-2 border-amber-500/70 bg-black shadow-2xl">
        <video
          src={videoUrl}
          poster={posterUrl}
          controls
          playsInline
          preload="metadata"
          onPlay={() => {
            if (!hasPlayedRef.current) {
              hasPlayedRef.current = true
              trackVideoWatch('play', { title, video_url: videoUrl })
            }
          }}
          onEnded={() => trackVideoWatch('ended', { title, video_url: videoUrl })}
          className="w-full max-h-[72vh] bg-black block"
        >
          Your browser does not support embedded video playback.
        </video>
      </div>

      <p className="text-center text-xs text-slate-300 mt-4">
        Tap the play button above to watch with sound.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/food-drink"
          onClick={() => trackVideoWatch('cta_click', { label: 'View Food & Menus', target_url: '/food-drink', title })}
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0a192f] font-bold text-sm transition"
        >
          View Food &amp; Menus &rarr;
        </Link>
        <Link
          href={`/contact?type=restaurant-reservation&source=watch_video#contact-form`}
          onClick={() => trackVideoWatch('cta_click', { label: 'Book a Table or Room', target_url: '/contact', title })}
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-amber-400/40 font-bold text-sm transition"
        >
          Book a Table or Room
        </Link>
        <Link
          href="/news-events"
          onClick={() => trackVideoWatch('cta_click', { label: 'Whats On & Events', target_url: '/news-events', title })}
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-slate-500 font-semibold text-sm transition"
        >
          What&apos;s On &amp; Events
        </Link>
        <Link
          href="/"
          onClick={() => trackVideoWatch('cta_click', { label: 'Visit Homepage', target_url: '/', title })}
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-transparent hover:bg-white/10 text-slate-200 border border-slate-600 font-semibold text-sm transition"
        >
          Visit Homepage
        </Link>
      </div>
    </>
  )
}
