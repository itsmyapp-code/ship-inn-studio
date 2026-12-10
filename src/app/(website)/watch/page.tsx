import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Watch Video | The Ship Inn, Porlock Weir',
  description: 'Watch the latest video from The Ship Inn at Porlock Weir Harbour, Exmoor.'
}

function isAllowedMediaUrl(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (trimmed.startsWith('/videos/') || trimmed.startsWith('/images/')) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    const host = parsed.hostname.toLowerCase()
    if (
      parsed.protocol === 'https:' &&
      (host === 'www.theshipinnporlockweir.co.uk' ||
        host === 'theshipinnporlockweir.co.uk' ||
        host.endsWith('.public.blob.vercel-storage.com'))
    ) {
      return parsed.toString()
    }
  } catch {
    return null
  }
  return null
}

export default async function WatchVideoPage({
  searchParams
}: {
  searchParams: Promise<{ v?: string; title?: string; poster?: string }>
}) {
  const params = await searchParams
  const videoUrl = isAllowedMediaUrl(params.v) || '/videos/merry-christmas-ship-inn.mp4'
  const posterUrl = isAllowedMediaUrl(params.poster) || '/videos/merry-christmas-poster.jpg'
  const title = (params.title || 'A Video from The Ship Inn, Porlock Weir').slice(0, 120)

  return (
    <main className="min-h-[82vh] bg-[#0a192f] text-white py-12 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <img
            src="/icons/ship-inn-email-logo.png"
            alt="The Ship Inn, Porlock Weir"
            className="w-16 h-16 mx-auto mb-4 rounded-full bg-white p-1.5 border-2 border-amber-400 shadow-lg"
          />
          <p className="text-xs font-bold tracking-[0.22em] uppercase text-amber-300 mb-2">
            THE SHIP INN &bull; PORLOCK WEIR HARBOUR
          </p>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-white leading-tight">
            {title}
          </h1>
        </div>

        <div className="rounded-2xl overflow-hidden border-2 border-amber-500/70 bg-black shadow-2xl">
          <video
            src={videoUrl}
            poster={posterUrl}
            controls
            playsInline
            preload="metadata"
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
            href="/news-events"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0a192f] font-bold text-sm transition"
          >
            What&apos;s On &amp; Events &rarr;
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-amber-400/40 font-bold text-sm transition"
          >
            Book a Table or Room
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-transparent hover:bg-white/10 text-slate-200 border border-slate-600 font-semibold text-sm transition"
          >
            Visit Homepage
          </Link>
        </div>
      </div>
    </main>
  )
}
