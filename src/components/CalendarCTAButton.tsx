'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { trackCalendarAction } from '@/lib/analytics'

export interface CalendarPageItem {
  label: string
  src: string
}

const DEFAULT_CALENDAR_PAGES: CalendarPageItem[] = [
  { label: '2027 Cover', src: '/images/calendar-2027/cover.webp' },
  { label: 'January 2027', src: '/images/calendar-2027/january.webp' },
  { label: 'February 2027', src: '/images/calendar-2027/february.webp' },
  { label: 'March 2027', src: '/images/calendar-2027/march.webp' }
]

interface CalendarCTAButtonProps {
  href?: string
  pages?: CalendarPageItem[]
  intervalMs?: number
  pillLabel?: string
}

/**
 * 2027 Flip-Page Calendar CTA
 * Compact top-bound spiral calendar pinned in the top-right of the Hero at a 5-degree angle,
 * folding pages upward and back in 3D (Cover -> January -> February -> March).
 */
export default function CalendarCTAButton({
  href = '/news-events',
  pages = DEFAULT_CALENDAR_PAGES,
  intervalMs = 2600,
  pillLabel = '2027 Events →'
}: CalendarCTAButtonProps) {
  const [idx, setIdx] = useState(0)
  const [isFlipping, setIsFlipping] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const flipOnce = useCallback(() => {
    if (isFlipping || pages.length < 2) return
    setIsFlipping(true)
    window.setTimeout(() => {
      setIdx((prev) => (prev + 1) % pages.length)
      setIsFlipping(false)
    }, 860)
  }, [isFlipping, pages.length])

  useEffect(() => {
    if (pages.length < 2) return
    const timer = window.setInterval(() => {
      if (!isHovered) {
        flipOnce()
      }
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [flipOnce, intervalMs, isHovered, pages.length])

  const current = pages[idx] || pages[0]
  const next = pages[(idx + 1) % pages.length] || pages[0]

  return (
    <div
      className="cal-cta-anchor absolute z-30 top-[30px] right-[20px] sm:top-[50px] sm:right-[68px]"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link
        href={href}
        onClick={() =>
          trackCalendarAction('Hero 3D Calendar CTA Click', {
            target_url: href,
            visible_page: current.label,
          })
        }
        aria-label="Explore The Ship Inn 2027 Calendar and Events"
        className="cal-cta-link group block focus:outline-none"
      >
        <div className={`cal-cta-widget ${isFlipping ? 'is-flipping' : ''}`}>
          {/* Brass Spiral Wire Rings */}
          <div className="cal-cta-rings" aria-hidden="true">
            <span className="cal-cta-ring" />
            <span className="cal-cta-ring" />
            <span className="cal-cta-ring" />
            <span className="cal-cta-ring" />
            <span className="cal-cta-ring" />
          </div>

          {/* Stacked Paper Edge Thickness & Drop Shadow */}
          <div className="cal-cta-stack" aria-hidden="true" />

          {/* Next Page Waiting Underneath */}
          <div className="cal-cta-next">
            <img src={next.src} alt={next.label} className="w-full h-full object-contain block" />
            <div className="cal-cta-under-shadow" />
          </div>

          {/* Current Top Page That Folds Up & Back */}
          <div className={`cal-cta-leaf ${isFlipping ? 'flipping' : ''}`}>
            <div className="cal-cta-face">
              <img src={current.src} alt={current.label} className="w-full h-full object-contain block" />
            </div>
            <div className="cal-cta-back" aria-hidden="true" />
          </div>

          {/* Bottom Pill Label */}
          <span className="cal-cta-pill">{pillLabel}</span>
        </div>
      </Link>

      <style jsx>{`
        .cal-cta-anchor {
          transform: rotate(5deg);
          transition: transform 0.28s ease;
        }
        .cal-cta-anchor:hover {
          transform: rotate(0deg) scale(1.06) translateY(-3px);
        }
        .cal-cta-widget {
          position: relative;
          width: 88px;
          height: 117px;
          perspective: 950px;
        }
        @media (min-width: 640px) {
          .cal-cta-widget {
            width: 112px;
            height: 149px;
          }
        }
        .cal-cta-widget::before {
          content: '';
          position: absolute;
          inset: -4px;
          border-radius: 14px;
          background: radial-gradient(
            circle,
            rgba(253, 224, 71, 0.5),
            rgba(245, 158, 11, 0.16) 65%,
            transparent 82%
          );
          filter: blur(10px);
          z-index: -1;
          animation: calGlowPulse 2.6s ease-in-out infinite;
        }
        @keyframes calGlowPulse {
          0%, 100% {
            opacity: 0.65;
            transform: scale(0.98);
          }
          50% {
            opacity: 1;
            transform: scale(1.05);
          }
        }
        .cal-cta-rings {
          position: absolute;
          top: -8px;
          left: 10px;
          right: 10px;
          height: 16px;
          z-index: 40;
          display: flex;
          justify-content: space-between;
          pointer-events: none;
        }
        .cal-cta-ring {
          width: 8px;
          height: 16px;
          border-radius: 5px;
          border: 2px solid #fcd34d;
          border-bottom-color: #b45309;
          background: linear-gradient(180deg, #fef08a 0%, #d97706 60%, #78350f 100%);
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45);
          position: relative;
        }
        .cal-cta-ring::after {
          content: '';
          position: absolute;
          bottom: -3px;
          left: 50%;
          transform: translateX(-50%);
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: rgba(15, 23, 42, 0.72);
        }
        .cal-cta-stack {
          position: absolute;
          inset: 0;
          border-radius: 9px;
          box-shadow:
            0 3px 0 #e2e8f0,
            0 5px 0 #cbd5e1,
            0 14px 28px rgba(0, 0, 0, 0.52);
          pointer-events: none;
        }
        .cal-cta-next {
          position: absolute;
          inset: 0;
          border-radius: 9px;
          overflow: hidden;
          z-index: 10;
        }
        .cal-cta-under-shadow {
          position: absolute;
          inset: 0;
          border-radius: 9px;
          background: linear-gradient(180deg, rgba(0, 0, 0, 0.45) 0%, rgba(0, 0, 0, 0.12) 45%, transparent 100%);
          opacity: 0;
          transition: opacity 0.4s ease;
          pointer-events: none;
        }
        .cal-cta-widget.is-flipping .cal-cta-under-shadow {
          opacity: 1;
        }
        .cal-cta-leaf {
          position: absolute;
          inset: 0;
          z-index: 20;
          transform-origin: top center;
          transform-style: preserve-3d;
          border-radius: 9px;
          will-change: transform, opacity;
        }
        .cal-cta-leaf.flipping {
          transition: transform 0.85s cubic-bezier(0.42, 0, 0.25, 1), opacity 0.85s ease;
          transform: rotateX(158deg);
          opacity: 0;
        }
        .cal-cta-face {
          position: absolute;
          inset: 0;
          backface-visibility: hidden;
          border-radius: 9px;
          overflow: hidden;
        }
        .cal-cta-face::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(255, 255, 255, 0) 40%, rgba(0, 0, 0, 0.22) 100%);
          opacity: 0;
          transition: opacity 0.45s ease;
          pointer-events: none;
        }
        .cal-cta-leaf.flipping .cal-cta-face::after {
          opacity: 1;
        }
        .cal-cta-back {
          position: absolute;
          inset: 0;
          backface-visibility: hidden;
          transform: rotateX(180deg);
          border-radius: 9px;
          background: linear-gradient(180deg, #f1f5f9 0%, #cbd5e1 100%);
          border: 1px solid #94a3b8;
        }
        .cal-cta-pill {
          position: absolute;
          bottom: -22px;
          left: 50%;
          transform: translateX(-50%);
          white-space: nowrap;
          background: rgba(10, 25, 47, 0.92);
          border: 1px solid rgba(252, 211, 77, 0.7);
          color: #fde68a;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 3px 9px;
          border-radius: 999px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
        }
      `}</style>
    </div>
  )
}
