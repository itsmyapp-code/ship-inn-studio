'use client';

export type SlideTransitionType = 'kenburns' | 'fade' | 'slide' | 'zoom' | 'grid';

export interface ExportPhotoReelOptions {
  images: string[];
  transition: Exclude<SlideTransitionType, 'grid'>;
  secondsPerPhoto: number;
  aspect?: 'portrait' | 'square'; // portrait = 720x1280 (9:16 Reels), square = 1080x1080
  overlayText?: string;
  overlayPosition?: 'top' | 'center' | 'bottom';
  musicUrl?: string;
  musicVolume?: number;
  filename?: string;
  onProgress?: (pct: number) => void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${src.slice(0, 60)}`));
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  scale = 1,
  offsetX = 0,
  offsetY = 0
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = canvasW / canvasH;

  let drawW = canvasW;
  let drawH = canvasH;
  if (imgRatio > canvasRatio) {
    drawH = canvasH;
    drawW = canvasH * imgRatio;
  } else {
    drawW = canvasW;
    drawH = canvasW / imgRatio;
  }

  drawW *= scale;
  drawH *= scale;

  const x = (canvasW - drawW) / 2 + offsetX;
  const y = (canvasH - drawH) / 2 + offsetY;
  ctx.drawImage(img, x, y, drawW, drawH);
}

function drawOverlayText(
  ctx: CanvasRenderingContext2D,
  text: string,
  position: 'top' | 'center' | 'bottom',
  canvasW: number,
  canvasH: number
) {
  const clean = text.trim();
  if (!clean) return;

  ctx.save();
  const fontSize = Math.round(canvasW * 0.055);
  ctx.font = `800 ${fontSize}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Word-wrap into max 2-3 lines
  const maxWidth = canvasW * 0.82;
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = fontSize * 1.28;
  const boxHeight = lines.length * lineHeight + 28;
  const boxWidth = Math.min(
    canvasW * 0.9,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + 44
  );

  let centerY = canvasH * 0.82;
  if (position === 'top') centerY = canvasH * 0.14;
  else if (position === 'center') centerY = canvasH * 0.5;

  const rx = (canvasW - boxWidth) / 2;
  const ry = centerY - boxHeight / 2;

  ctx.fillStyle = 'rgba(11, 46, 115, 0.78)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, boxWidth, boxHeight, 16);
  ctx.fill();

  ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, canvasW / 2, startY + idx * lineHeight);
  });
  ctx.restore();
}

export async function exportPhotoReelToVideo(opts: ExportPhotoReelOptions): Promise<{
  blob: Blob;
  filename: string;
  mimeType: string;
}> {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('Video Reel export is not supported in this browser.');
  }
  if (!opts.images || opts.images.length < 2) {
    throw new Error('Please add at least 2 photos to export a Photo Reel.');
  }

  const width = opts.aspect === 'square' ? 1080 : 720;
  const height = opts.aspect === 'square' ? 1080 : 1280;
  const fps = 30;
  const secPerPhoto = Math.max(1.5, Math.min(8, opts.secondsPerPhoto || 3));
  const transitionSec = Math.min(0.65, secPerPhoto * 0.25);

  opts.onProgress?.(5);

  // Load all images first
  const loadedImages = await Promise.all(opts.images.map(loadImage));
  opts.onProgress?.(15);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialise 2D canvas.');

  const videoStream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioEl: HTMLAudioElement | null = null;

  // Optional background music mixed into the recording stream
  let combinedStream: MediaStream = videoStream;
  if (opts.musicUrl) {
    try {
      audioEl = new Audio(opts.musicUrl);
      audioEl.crossOrigin = 'anonymous';
      audioEl.loop = true;
      audioEl.volume = typeof opts.musicVolume === 'number' ? opts.musicVolume : 0.65;

      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioCtx.createMediaElementSource(audioEl);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);

      combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);
      await audioEl.play().catch(() => {
        // Ignore autoplay rejection; video will still export cleanly
      });
    } catch {
      combinedStream = videoStream;
    }
  }

  // Pick best supported container (MP4 if supported by Chrome/Safari, else WebM VP9/VP8)
  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const ext = chosenMime.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: chosenMime,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingDone = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: chosenMime }));
    recorder.onerror = () => reject(new Error('Recording failed during video export.'));
  });

  recorder.start(200);

  const totalDurationMs = loadedImages.length * secPerPhoto * 1000;
  const startTime = performance.now();

  await new Promise<void>((resolve) => {
    const renderFrame = (now: number) => {
      const elapsedMs = now - startTime;
      if (elapsedMs >= totalDurationMs) {
        resolve();
        return;
      }

      const elapsedSec = elapsedMs / 1000;
      const slideIdx = Math.min(
        loadedImages.length - 1,
        Math.floor(elapsedSec / secPerPhoto)
      );
      const localSec = elapsedSec - slideIdx * secPerPhoto;
      const localProgress = Math.min(1, localSec / secPerPhoto);

      const nextIdx = (slideIdx + 1) % loadedImages.length;
      const isTransitioning =
        slideIdx < loadedImages.length - 1 && localSec >= secPerPhoto - transitionSec;
      const tProgress = isTransitioning
        ? Math.min(1, (localSec - (secPerPhoto - transitionSec)) / transitionSec)
        : 0;
      // Smooth cubic ease-in-out
      const ease =
        tProgress < 0.5
          ? 4 * tProgress * tProgress * tProgress
          : 1 - Math.pow(-2 * tProgress + 2, 3) / 2;

      ctx.fillStyle = '#070d18';
      ctx.fillRect(0, 0, width, height);

      const currImg = loadedImages[slideIdx];
      const nextImg = loadedImages[nextIdx];

      if (opts.transition === 'slide') {
        if (isTransitioning) {
          drawCoverImage(ctx, currImg, width, height, 1.02, -ease * width, 0);
          drawCoverImage(ctx, nextImg, width, height, 1.02, (1 - ease) * width, 0);
        } else {
          drawCoverImage(ctx, currImg, width, height, 1.02, 0, 0);
        }
      } else if (opts.transition === 'zoom') {
        const currScale = 1 + localProgress * 0.16;
        ctx.save();
        ctx.globalAlpha = isTransitioning ? 1 - ease : 1;
        drawCoverImage(ctx, currImg, width, height, currScale, 0, 0);
        ctx.restore();
        if (isTransitioning) {
          ctx.save();
          ctx.globalAlpha = ease;
          drawCoverImage(ctx, nextImg, width, height, 1 + (1 - ease) * 0.08, 0, 0);
          ctx.restore();
        }
      } else if (opts.transition === 'fade') {
        ctx.save();
        ctx.globalAlpha = 1;
        drawCoverImage(ctx, currImg, width, height, 1.02, 0, 0);
        if (isTransitioning) {
          ctx.globalAlpha = ease;
          drawCoverImage(ctx, nextImg, width, height, 1.02, 0, 0);
        }
        ctx.restore();
      } else {
        // Default: Ken Burns (gentle alternating zoom + pan with crossfade)
        const dir = slideIdx % 2 === 0 ? 1 : -1;
        const currScale = 1.02 + localProgress * 0.14;
        const panX = dir * (localProgress - 0.5) * width * 0.06;
        const panY = -dir * (localProgress - 0.5) * height * 0.03;

        ctx.save();
        ctx.globalAlpha = 1;
        drawCoverImage(ctx, currImg, width, height, currScale, panX, panY);
        if (isTransitioning) {
          const nextDir = nextIdx % 2 === 0 ? 1 : -1;
          ctx.globalAlpha = ease;
          drawCoverImage(
            ctx,
            nextImg,
            width,
            height,
            1.02,
            -nextDir * width * 0.03,
            nextDir * height * 0.015
          );
        }
        ctx.restore();
      }

      if (opts.overlayText) {
        drawOverlayText(ctx, opts.overlayText, opts.overlayPosition || 'bottom', width, height);
      }

      const pct = Math.min(96, Math.round(15 + (elapsedMs / totalDurationMs) * 80));
      opts.onProgress?.(pct);

      requestAnimationFrame(renderFrame);
    };

    requestAnimationFrame(renderFrame);
  });

  recorder.stop();
  if (audioEl) {
    audioEl.pause();
    audioEl.src = '';
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
  }

  const blob = await recordingDone;
  opts.onProgress?.(100);

  const safeName = (opts.filename || 'photo-reel')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = `${safeName || 'photo-reel'}.${ext}`;

  // Trigger browser download
  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

  return { blob, filename, mimeType: chosenMime };
}
