'use client'

import React, { useState, useEffect } from 'react'

interface PhotoGalleryGridProps {
  images: string[]
  alt?: string
  heightClass?: string
}

export default function PhotoGalleryGrid({
  images,
  alt = 'Post photo',
  heightClass = 'h-72 sm:h-84',
}: PhotoGalleryGridProps) {
  const cleanImages = (images || []).filter(Boolean)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  useEffect(() => {
    if (lightboxIdx === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null)
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % cleanImages.length))
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + cleanImages.length) % cleanImages.length
        )
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxIdx, cleanImages.length])

  if (cleanImages.length === 0) return null

  const count = cleanImages.length

  return (
    <>
      {count === 1 ? (
        <button
          type="button"
          onClick={() => setLightboxIdx(0)}
          className={`relative w-full ${heightClass} bg-slate-950 flex items-center justify-center overflow-hidden cursor-pointer group`}
          aria-label={`View ${alt}`}
        >
          {/* Soft blurred ambient backdrop so portrait posters & flyers frame cleanly without black bars */}
          <img
            src={cleanImages[0]}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45 pointer-events-none"
          />
          <img
            src={cleanImages[0]}
            alt={alt}
            loading="lazy"
            className="relative z-10 max-w-full max-h-full w-auto h-full object-contain group-hover:scale-[1.02] transition-transform duration-500 drop-shadow-lg"
          />
        </button>
      ) : count === 2 ? (
        <div className={`grid grid-cols-2 gap-1 w-full ${heightClass} bg-slate-950 overflow-hidden`}>
          {cleanImages.slice(0, 2).map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setLightboxIdx(i)}
              className="relative w-full h-full overflow-hidden cursor-pointer group"
              aria-label={`View photo ${i + 1} of ${count}`}
            >
              <img
                src={src}
                alt={`${alt} ${i + 1}`}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </button>
          ))}
        </div>
      ) : count === 3 ? (
        <div className={`grid grid-cols-2 grid-rows-2 gap-1 w-full ${heightClass} bg-slate-950 overflow-hidden`}>
          <button
            type="button"
            onClick={() => setLightboxIdx(0)}
            className="relative row-span-2 w-full h-full overflow-hidden cursor-pointer group"
            aria-label={`View photo 1 of ${count}`}
          >
            <img
              src={cleanImages[0]}
              alt={`${alt} 1`}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </button>
          {cleanImages.slice(1, 3).map((src, idx) => (
            <button
              key={idx + 1}
              type="button"
              onClick={() => setLightboxIdx(idx + 1)}
              className="relative w-full h-full overflow-hidden cursor-pointer group"
              aria-label={`View photo ${idx + 2} of ${count}`}
            >
              <img
                src={src}
                alt={`${alt} ${idx + 2}`}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </button>
          ))}
        </div>
      ) : (
        <div className={`grid grid-cols-2 grid-rows-2 gap-1 w-full ${heightClass} bg-slate-950 overflow-hidden`}>
          {cleanImages.slice(0, 4).map((src, i) => {
            const extra = count - 4
            return (
              <button
                key={i}
                type="button"
                onClick={() => setLightboxIdx(i)}
                className="relative w-full h-full overflow-hidden cursor-pointer group"
                aria-label={`View photo ${i + 1} of ${count}`}
              >
                <img
                  src={src}
                  alt={`${alt} ${i + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {i === 3 && extra > 0 && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
                    <span className="text-white text-2xl font-black tracking-tight">+{extra}</span>
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}

      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close photo viewer"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl font-bold flex items-center justify-center cursor-pointer transition z-10"
          >
            ×
          </button>

          {count > 1 && (
            <>
              <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/70 text-white text-xs font-bold border border-white/15">
                {lightboxIdx + 1} / {count}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setLightboxIdx((lightboxIdx - 1 + count) % count)
                }}
                aria-label="Previous photo"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl font-bold flex items-center justify-center cursor-pointer transition z-10"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setLightboxIdx((lightboxIdx + 1) % count)
                }}
                aria-label="Next photo"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl font-bold flex items-center justify-center cursor-pointer transition z-10"
              >
                ›
              </button>
            </>
          )}

          <img
            src={cleanImages[lightboxIdx]}
            alt={`${alt} ${lightboxIdx + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86vh] max-w-[92vw] object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </>
  )
}
