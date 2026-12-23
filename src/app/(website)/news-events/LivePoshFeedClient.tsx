'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import SocialVideoEmbed from '@/components/SocialVideoEmbed'
import PhotoGalleryGrid from '@/components/PhotoGalleryGrid'
import { trackEvent, trackMenuClick, trackPoshAction } from '@/lib/analytics'

export interface LivePoshItem {
  id: string
  type: 'event' | 'news'
  title: string
  eventDate?: string
  eventTime?: string
  location?: string
  excerpt: string
  coverImage: string
  coverImages?: string[]
  videoUrl?: string
  musicUrl?: string
  musicTitle?: string
  musicArtist?: string
  musicVolume?: number
  muteOriginalVideo?: boolean
  overlayText?: string
  overlayPosition?: 'top' | 'center' | 'bottom'
  overlayStyle?: 'brand' | 'bold' | 'clean' | 'orange'
  pdfUrl?: string
  pdfFileName?: string
  ctaText?: string
  ctaLink?: string
  bookingRequired?: boolean
  isPast?: boolean
  publishedAt?: string
}

function isEventPast(item: LivePoshItem): boolean {
  if (item.type !== 'event') return false
  if (item.isPast) return true
  if (item.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(item.eventDate)) {
    const now = new Date()
    const todayYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    return item.eventDate < todayYMD
  }
  return false
}

function formatUkDate(ymd?: string): string {
  if (!ymd) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const [y, m, d] = ymd.split('-')
    const dateObj = new Date(Number(y), Number(m) - 1, Number(d))
    if (!Number.isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    }
  }
  return ymd
}

export default function LivePoshFeedClient({ initialPostId }: { initialPostId?: string }) {
  const [activeTab, setActiveTab] = useState<'all' | 'upcoming' | 'news' | 'past'>('all')
  const [items, setItems] = useState<LivePoshItem[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/demo-posh', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.items)) {
          setItems(data.items)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!initialPostId || items.length === 0) return
    const match = items.find((i) => i.id === initialPostId)
    if (match) {
      if (isEventPast(match)) {
        setActiveTab('past')
      } else {
        setActiveTab('all')
      }
      trackEvent('Social Reel Visit', {
        post_id: match.id,
        post_title: match.title,
        post_type: match.type,
        media_type: match.videoUrl ? 'video' : 'photo',
        referrer: typeof document !== 'undefined' ? document.referrer || 'direct' : 'unknown'
      })
      setTimeout(() => {
        const el = document.getElementById(initialPostId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 350)
    }
  }, [initialPostId, items])

  const handleCopyShareLink = async (item: LivePoshItem) => {
    const shareUrl = `https://www.theshipinnporlockweir.co.uk/post/${item.id}`
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl)
      } else {
        const ta = document.createElement('textarea')
        ta.value = shareUrl
        ta.style.position = 'fixed'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        ta.remove()
      }
      setCopiedId(item.id)
      setTimeout(() => setCopiedId(null), 2500)
      trackPoshAction('Share Link Copied', {
        post_id: item.id,
        post_title: item.title,
        post_type: item.type,
      })
    } catch {
      // Ignore clipboard failure
    }
  }

  const allActive = items.filter((e) => !isEventPast(e))
  const upcomingEvents = items.filter((e) => e.type === 'event' && !isEventPast(e))
  const newsPosts = items.filter((e) => e.type === 'news')
  const pastEvents = items.filter((e) => isEventPast(e))

  const visibleItems =
    activeTab === 'all'
      ? allActive
      : activeTab === 'upcoming'
      ? upcomingEvents
      : activeTab === 'news'
      ? newsPosts
      : pastEvents

  return (
    <section className="space-y-6">
      {/* Header + Filter Pills */}
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-700 block mb-1">
              Live From Porlock Weir
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold font-centaur text-ship-blue-900">
              What&apos;s On &amp; Pub Updates
            </h2>
          </div>
          <Link
            href="/contact?type=restaurant-reservation&source=news_events_header#contact-form"
            className="text-xs font-bold px-4 py-2 rounded-full bg-ship-blue-900 hover:bg-amber-600 text-white transition shadow-xs"
          >
            📞 Book a Table: 01643 863288
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all' as const, label: 'All Updates', count: allActive.length },
            { key: 'upcoming' as const, label: '📅 Upcoming Events', count: upcomingEvents.length },
            { key: 'news' as const, label: '📰 Pub News', count: newsPosts.length },
            { key: 'past' as const, label: '🕰️ Past Events', count: pastEvents.length }
          ].map((tab) => {
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key)
                  trackPoshAction('Filter Tab Click', { tab: tab.key })
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 border ${
                  active
                    ? 'bg-ship-blue-900 text-amber-300 border-ship-blue-900 shadow-xs'
                    : 'bg-white text-slate-700 border-stone-200 hover:border-amber-400 hover:text-ship-blue-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    active ? 'bg-amber-400/20 text-amber-200' : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Feed Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-slate-500 animate-pulse">
          Loading latest updates from The Ship Inn...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
          <div className="text-3xl">⚓</div>
          <p className="text-stone-600 font-medium">
            {activeTab === 'upcoming'
              ? 'New events are being scheduled — check back soon or call us on 01643 863288!'
              : activeTab === 'past'
              ? 'No archived past events yet.'
              : 'No updates posted here yet. Check back soon!'}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleItems.map((item) => {
            const photos =
              Array.isArray(item.coverImages) && item.coverImages.length > 0
                ? item.coverImages
                : item.coverImage
                ? [item.coverImage]
                : []
            const isHighlighted = Boolean(initialPostId && initialPostId === item.id)
            const past = isEventPast(item)

            return (
              <article
                id={item.id}
                key={item.id}
                className={`bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition border ${
                  isHighlighted
                    ? 'border-amber-500 ring-2 ring-amber-400/40 shadow-lg'
                    : 'border-stone-200/90'
                }`}
              >
                {/* Media: Video/Reel OR Photo Gallery */}
                {item.videoUrl ? (
                  <div className="bg-slate-950">
                    <SocialVideoEmbed
                      url={item.videoUrl}
                      title={item.title}
                      posterUrl={item.coverImage || undefined}
                      musicUrl={item.musicUrl}
                      musicTitle={item.musicTitle}
                      musicArtist={item.musicArtist}
                      musicVolume={item.musicVolume}
                      muteOriginalVideo={item.muteOriginalVideo}
                      overlayText={item.overlayText}
                      overlayPosition={item.overlayPosition}
                      overlayStyle={item.overlayStyle}
                    />
                  </div>
                ) : photos.length > 0 ? (
                  <PhotoGalleryGrid
                    images={photos}
                    alt={item.title}
                    heightClass={photos.length === 1 ? 'h-[400px] sm:h-[500px]' : 'h-72 sm:h-96'}
                  />
                ) : null}

                {/* Body */}
                <div className="p-6 sm:p-7 space-y-4">
                  {/* Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      {item.type === 'event' ? (
                        <span
                          className={`px-3 py-1 rounded-full border ${
                            past
                              ? 'bg-stone-100 text-stone-600 border-stone-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}
                        >
                          📅 {formatUkDate(item.eventDate) || 'Upcoming Event'}
                          {item.eventTime ? ` • ${item.eventTime}` : ''}
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-900 border border-blue-200">
                          📰 Pub News{item.publishedAt ? ` • ${item.publishedAt}` : ''}
                        </span>
                      )}

                      {past && (
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                          Past Event
                        </span>
                      )}
                    </div>

                    {item.bookingRequired && !past && (
                      <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        ✓ Booking Advised
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-2xl sm:text-3xl font-bold font-centaur text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    {item.location && (
                      <p className="text-xs font-semibold text-stone-500 mt-1">📍 {item.location}</p>
                    )}
                  </div>

                  {item.excerpt && (
                    <p className="text-stone-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                      {item.excerpt}
                    </p>
                  )}

                  {/* Actions Row */}
                  <div className="pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.pdfUrl && (
                        <a
                          href={item.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackMenuClick(item.pdfFileName || item.title, item.pdfUrl || '')
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
                        >
                          <span>📄</span>
                          <span>{item.pdfFileName || 'View Menu PDF'} ↗</span>
                        </a>
                      )}

                      {item.ctaText && item.ctaLink ? (
                        item.ctaLink.startsWith('http') ? (
                          <a
                            href={item.ctaLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackPoshAction('Post CTA Click', {
                                post_id: item.id,
                                post_title: item.title,
                                label: item.ctaText,
                                target_url: item.ctaLink,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-xs"
                          >
                            {item.ctaText} ↗
                          </a>
                        ) : (
                          <Link
                            href={item.ctaLink}
                            onClick={() =>
                              trackPoshAction('Post CTA Click', {
                                post_id: item.id,
                                post_title: item.title,
                                label: item.ctaText,
                                target_url: item.ctaLink,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-xs"
                          >
                            {item.ctaText} →
                          </Link>
                        )
                      ) : !past ? (
                        <Link
                          href={`/contact?type=restaurant-reservation&event=${encodeURIComponent(item.title)}&source=news_events_post#contact-form`}
                          onClick={() =>
                            trackPoshAction('Reserve Table Click', {
                              post_id: item.id,
                              post_title: item.title,
                              target_url: '/contact',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ship-blue-900 hover:bg-blue-900 text-amber-300 text-xs font-bold transition shadow-xs"
                        >
                          Reserve a Table →
                        </Link>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                    >
                      <span>{copiedId === item.id ? '✅' : '🔗'}</span>
                      <span>{copiedId === item.id ? 'Share Link Copied!' : 'Share Post'}</span>
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
