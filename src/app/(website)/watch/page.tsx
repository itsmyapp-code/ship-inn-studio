import type { Metadata } from 'next'
import WatchVideoClient from './WatchVideoClient'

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

        <WatchVideoClient videoUrl={videoUrl} posterUrl={posterUrl} title={title} />
      </div>
    </main>
  )
}
