'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  exportPhotoReelToVideo,
  type SlideTransitionType,
} from '@/lib/photoReelExporter';

interface AnimatedPhotoReelProps {
  images: string[];
  alt: string;
  transition?: SlideTransitionType;
  secondsPerPhoto?: number;
  heightClass?: string;
  overlayText?: string;
  overlayPosition?: 'top' | 'center' | 'bottom';
  musicUrl?: string;
  musicTitle?: string;
  musicVolume?: number;
  showExportButton?: boolean;
  exportFilename?: string;
}

export default function AnimatedPhotoReel({
  images,
  alt,
  transition = 'kenburns',
  secondsPerPhoto = 3,
  heightClass = 'h-72 sm:h-84',
  overlayText,
  overlayPosition = 'bottom',
  musicUrl,
  musicTitle,
  musicVolume = 0.55,
  showExportButton = false,
  exportFilename = 'ship-inn-photo-reel',
}: AnimatedPhotoReelProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [audioOn, setAudioOn] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const safeImages = (images || []).filter(Boolean);
  const count = safeImages.length;
  const durationMs = Math.max(1500, Math.min(8000, secondsPerPhoto * 1000));

  useEffect(() => {
    if (currentIndex >= count && count > 0) {
      setCurrentIndex(0);
    }
  }, [count, currentIndex]);

  useEffect(() => {
    if (!isPlaying || count <= 1 || transition === 'grid') return;

    const tickMs = 50;
    const step = (tickMs / durationMs) * 100;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          setCurrentIndex((idx) => (idx + 1) % count);
          return 0;
        }
        return prev + step;
      });
    }, tickMs);

    return () => clearInterval(timer);
  }, [isPlaying, count, durationMs, transition]);

  useEffect(() => {
    if (!musicUrl) return;
    if (audioOn && isPlaying) {
      if (!audioRef.current) {
        audioRef.current = new Audio(musicUrl);
        audioRef.current.loop = true;
      } else if (audioRef.current.src !== musicUrl) {
        audioRef.current.src = musicUrl;
      }
      audioRef.current.volume = musicVolume;
      audioRef.current.play().catch(() => {});
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [audioOn, isPlaying, musicUrl, musicVolume]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setProgress(0);
    setCurrentIndex((idx) => (idx - 1 + count) % count);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setProgress(0);
    setCurrentIndex((idx) => (idx + 1) % count);
  };

  const handleExportVideo = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (exporting || count < 2) return;
    setExporting(true);
    setExportProgress(5);
    setExportError('');
    try {
      await exportPhotoReelToVideo({
        images: safeImages,
        transition: transition === 'grid' ? 'kenburns' : transition,
        secondsPerPhoto,
        aspect: 'portrait',
        overlayText,
        overlayPosition,
        musicUrl,
        musicVolume,
        filename: exportFilename,
        onProgress: setExportProgress,
      });
    } catch (err: any) {
      setExportError(err?.message || 'Could not export video reel.');
    } finally {
      setExporting(false);
    }
  };

  if (count === 0) return null;

  if (count === 1) {
    return (
      <div className={`relative w-full ${heightClass} bg-slate-950 overflow-hidden`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={safeImages[0]} alt={alt} className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        onClick={() => setIsPlaying((p) => !p)}
        className={`relative w-full ${heightClass} bg-slate-950 overflow-hidden select-none cursor-pointer group`}
      >
        {/* Top Instagram-style Progress Bars */}
        <div className="absolute top-2.5 inset-x-3 z-20 flex gap-1 pointer-events-none">
          {safeImages.map((_, i) => {
            const fillPct = i < currentIndex ? 100 : i === currentIndex ? progress : 0;
            return (
              <div
                key={i}
                className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden backdrop-blur-xs"
              >
                <div
                  className="h-full bg-white rounded-full transition-[width] duration-75 ease-linear"
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            );
          })}
        </div>

        {/* Animated Slides */}
        {safeImages.map((src, i) => {
          const isActive = i === currentIndex;
          const isPrev = i === (currentIndex - 1 + count) % count;

          let slideStyle: React.CSSProperties = {};
          if (transition === 'slide') {
            slideStyle = {
              transform: isActive
                ? 'translateX(0%)'
                : isPrev
                ? 'translateX(-100%)'
                : 'translateX(100%)',
              opacity: isActive || isPrev ? 1 : 0,
              transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease',
            };
          } else if (transition === 'zoom') {
            slideStyle = {
              opacity: isActive ? 1 : 0,
              transform: isActive ? 'scale(1.12)' : 'scale(1)',
              transition: `opacity 650ms ease, transform ${durationMs}ms ease-out`,
            };
          } else if (transition === 'fade') {
            slideStyle = {
              opacity: isActive ? 1 : 0,
              transition: 'opacity 700ms ease-in-out',
            };
          } else {
            const dir = i % 2 === 0 ? 1 : -1;
            slideStyle = {
              opacity: isActive ? 1 : 0,
              transform: isActive
                ? `scale(1.14) translate(${dir * 2.5}%, ${-dir * 1.5}%)`
                : `scale(1.02) translate(${-dir * 2}%, ${dir * 1}%)`,
              transition: `opacity 750ms ease-in-out, transform ${durationMs}ms ease-out`,
            };
          }

          return (
            <div
              key={`${src}-${i}`}
              className="absolute inset-0 w-full h-full"
              style={{ ...slideStyle, zIndex: isActive ? 10 : isPrev ? 5 : 1 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`${alt} (${i + 1}/${count})`}
                className="w-full h-full object-cover"
              />
            </div>
          );
        })}

        {/* Optional Overlay Text */}
        {overlayText?.trim() && (
          <div
            className={`pointer-events-none absolute inset-x-4 z-20 flex justify-center ${
              overlayPosition === 'top'
                ? 'top-7'
                : overlayPosition === 'center'
                ? 'top-1/2 -translate-y-1/2'
                : 'bottom-12'
            }`}
          >
            <span className="px-3.5 py-1.5 rounded-xl bg-slate-950/80 border border-amber-400/80 text-white text-xs sm:text-sm font-extrabold text-center shadow-lg">
              {overlayText}
            </span>
          </div>
        )}

        {/* Prev / Next Arrows */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous photo"
          className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white text-base font-bold flex items-center justify-center opacity-80 sm:opacity-0 group-hover:opacity-100 transition cursor-pointer"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next photo"
          className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white text-base font-bold flex items-center justify-center opacity-80 sm:opacity-0 group-hover:opacity-100 transition cursor-pointer"
        >
          ›
        </button>

        {/* Bottom Controls */}
        <div className="absolute bottom-2.5 inset-x-3 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsPlaying((p) => !p);
              }}
              className="px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>{isPlaying ? '❚❚' : '▶'}</span>
              <span>
                {currentIndex + 1}/{count}
              </span>
            </button>
            <span className="px-2 py-0.5 rounded-full bg-black/50 text-white/90 text-[10px] font-semibold capitalize">
              ✨ {transition === 'kenburns' ? 'Ken Burns' : transition}
            </span>
          </div>

          {musicUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAudioOn((a) => !a);
              }}
              className="px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/85 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer max-w-[180px]"
            >
              <span>{audioOn ? '🔊' : '🔇'}</span>
              <span className="truncate">{musicTitle || (audioOn ? 'Sound On' : 'Tap for Music')}</span>
            </button>
          )}
        </div>
      </div>

      {showExportButton && (
        <div className="space-y-1">
          <button
            type="button"
            onClick={handleExportVideo}
            disabled={exporting}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-slate-900 hover:from-amber-700 hover:to-slate-950 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            {exporting ? (
              <span>⏳ Rendering Video Reel... {exportProgress}%</span>
            ) : (
              <span>🎬 Save as Video Reel (9:16 for Facebook / Instagram)</span>
            )}
          </button>
          {exportError && (
            <p className="text-[11px] text-red-600 font-semibold">{exportError}</p>
          )}
        </div>
      )}
    </div>
  );
}
