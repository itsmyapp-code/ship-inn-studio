import React from 'react'
import { NextRequest, NextResponse } from 'next/server'
import { ImageResponse } from 'next/og'
import fs from 'fs'
import path from 'path'
import { list } from '@vercel/blob'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const DEFAULT_IMAGE = 'https://www.theshipinnporlockweir.co.uk/images/the_ship_inn2.webp'

function getBlobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN
  const blobKeys = Object.keys(process.env).filter(
    (k) => k.toUpperCase().includes('BLOB') || k.toUpperCase().includes('STORAGE')
  )
  const tokenKey = blobKeys.find((k) => k.includes('TOKEN') || k.includes('READ_WRITE'))
  return tokenKey ? process.env[tokenKey] : undefined
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.redirect(DEFAULT_IMAGE)
    }

    const isLatestAlias = id.toLowerCase() === 'latest'
    const cacheHeader = isLatestAlias
      ? 'public, max-age=300, s-maxage=300'
      : 'public, max-age=86400, s-maxage=86400'

    let item: any = null
    const token = getBlobToken()
    if (token) {
      try {
        const { blobs } = await list({ prefix: 'posh-feed.json', token })
        const feedBlob = blobs.find((b) => b.pathname === 'posh-feed.json')
        if (feedBlob && feedBlob.url) {
          const res = await fetch(`${feedBlob.url}?t=${Date.now()}`, { cache: 'no-store' })
          if (res.ok) {
            const items = await res.json()
            if (Array.isArray(items) && items.length > 0) {
              item = isLatestAlias ? items[0] : items.find((i: any) => i.id === id)
            }
          }
        }
      } catch (err) {
        console.warn('Image endpoint blob error:', err)
      }
    }

    if (!item) {
      try {
        const dataFile = path.join(process.cwd(), 'content', 'demo-posh-items.json')
        if (fs.existsSync(dataFile)) {
          const content = fs.readFileSync(dataFile, 'utf-8')
          const items = JSON.parse(content)
          if (Array.isArray(items) && items.length > 0) {
            item = isLatestAlias ? items[0] : items.find((i: any) => i.id === id)
          }
        }
      } catch (e) {}
    }

    if (!item) {
      return NextResponse.redirect(DEFAULT_IMAGE)
    }

    let raw = item.coverImage || ''
    if (raw.startsWith('/')) {
      raw = `https://www.theshipinnporlockweir.co.uk${encodeURI(raw)}`
    }
    if (raw.match(/\.(mp4|mov|webm)(\?.*)?$/i)) {
      raw = ''
    }

    const isVideoReel = Boolean(item.videoUrl)
    const photoList: string[] = Array.isArray(item.coverImages)
      ? item.coverImages
          .filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
          .map((u: string) => (u.startsWith('/') ? `https://www.theshipinnporlockweir.co.uk${encodeURI(u)}` : u))
      : []
    const isMultiPhoto = !isVideoReel && photoList.length > 1

    const renderJpegCard = async (element: React.ReactElement): Promise<Response> => {
      const imgRes = new ImageResponse(element, {
        width: 1200,
        height: 630,
      })

      try {
        const sharpMod = await import('sharp')
        const sharpFn = sharpMod.default || (sharpMod as any)
        const pngBuffer = Buffer.from(await imgRes.arrayBuffer())
        const jpegBuffer = await sharpFn(pngBuffer)
          .jpeg({ quality: 82, mozjpeg: true })
          .toBuffer()

        return new NextResponse(new Uint8Array(jpegBuffer), {
          status: 200,
          headers: {
            'Content-Type': 'image/jpeg',
            'Content-Length': String(jpegBuffer.length),
            'Cache-Control': cacheHeader,
          },
        })
      } catch (compressErr) {
        console.warn('[demo-posh/image] JPEG compression fallback to PNG:', compressErr)
        return new ImageResponse(element, {
          width: 1200,
          height: 630,
          headers: {
            'Cache-Control': cacheHeader,
          },
        })
      }
    }

    // Render 1200x630 Facebook-ready OG card with Play button + optional baked Text Overlay for video reels
    if (isVideoReel) {
      const thumbSrc = raw || DEFAULT_IMAGE
      const overlayText = (item.overlayText || '').trim()
      const overlayPosition = item.overlayPosition || 'bottom'
      const overlayStyle = item.overlayStyle || 'brand'

      const overlayStyleMap: Record<string, Record<string, string | number>> = {
        brand: {
          backgroundColor: 'rgba(10, 25, 47, 0.9)',
          color: '#FCD34D',
          border: '3px solid rgba(251, 191, 36, 0.55)',
        },
        bold: {
          backgroundColor: 'rgba(0, 0, 0, 0.84)',
          color: '#FFFFFF',
          border: '3px solid rgba(255, 255, 255, 0.3)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        },
        clean: {
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          color: '#0F172A',
          border: '3px solid rgba(226, 232, 240, 0.9)',
        },
        orange: {
          backgroundColor: '#FF6B00',
          color: '#FFFFFF',
          border: '3px solid rgba(255, 255, 255, 0.35)',
        },
      }

      const overlayPositionStyle: Record<string, string | number> =
        overlayPosition === 'top'
          ? { top: '42px' }
          : overlayPosition === 'center'
          ? { top: '96px' }
          : { bottom: '42px' }

      const children: React.ReactNode[] = [
        React.createElement('img', {
          key: 'bg',
          src: thumbSrc,
          alt: '',
          style: {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '1200px',
            height: '630px',
            objectFit: 'cover',
            opacity: 0.35,
          },
        }),
        React.createElement('img', {
          key: 'main',
          src: thumbSrc,
          alt: item.title || 'The Ship Inn Reel',
          style: {
            position: 'relative',
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          },
        }),
        React.createElement('div', {
          key: 'dim',
          style: {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '1200px',
            height: '630px',
            background: 'rgba(10, 25, 47, 0.25)',
            display: 'flex',
          },
        }),
        React.createElement(
          'div',
          {
            key: 'play',
            style: {
              position: 'absolute',
              width: '132px',
              height: '132px',
              borderRadius: '9999px',
              backgroundColor: '#FBBF24',
              border: '8px solid rgba(10, 25, 47, 0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 12px 40px rgba(0, 0, 0, 0.55)',
            },
          },
          React.createElement(
            'svg',
            {
              width: 60,
              height: 60,
              viewBox: '0 0 24 24',
              style: { marginLeft: '8px' },
            },
            React.createElement('path', {
              d: 'M8 5v14l11-7z',
              fill: '#0A192F',
            })
          )
        ),
      ]

      if (overlayText) {
        children.push(
          React.createElement(
            'div',
            {
              key: 'overlay-wrap',
              style: {
                position: 'absolute',
                left: '60px',
                right: '60px',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                ...overlayPositionStyle,
              },
            },
            React.createElement(
              'div',
              {
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '16px 34px',
                  borderRadius: '20px',
                  fontSize: overlayText.length > 48 ? '32px' : '42px',
                  fontWeight: 800,
                  lineHeight: 1.2,
                  textAlign: 'center',
                  maxWidth: '1040px',
                  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.48)',
                  ...(overlayStyleMap[overlayStyle] || overlayStyleMap.brand),
                },
              },
              overlayText
            )
          )
        )
      }

      const element = React.createElement(
        'div',
        {
          style: {
            width: '1200px',
            height: '630px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            backgroundColor: '#0A192F',
            overflow: 'hidden',
          },
        },
        ...children
      )

      return await renderJpegCard(element)
    }

    // For multi-photo posts (2+ images), render a crisp 1200x630 Facebook/WhatsApp collage JPEG card
    if (isMultiPhoto) {
      const count = photoList.length
      const gap = 6
      const halfW = Math.floor((1200 - gap) / 2)
      const halfH = Math.floor((630 - gap) / 2)

      let collageContent: React.ReactNode
      if (count === 2) {
        collageContent = React.createElement(
          'div',
          { style: { width: '1200px', height: '630px', display: 'flex', flexDirection: 'row', backgroundColor: '#0A192F' } },
          React.createElement('img', { src: photoList[0], alt: '', style: { width: `${halfW}px`, height: '630px', objectFit: 'cover', marginRight: `${gap}px` } }),
          React.createElement('img', { src: photoList[1], alt: '', style: { width: `${1200 - halfW - gap}px`, height: '630px', objectFit: 'cover' } })
        )
      } else if (count === 3) {
        collageContent = React.createElement(
          'div',
          { style: { width: '1200px', height: '630px', display: 'flex', flexDirection: 'row', backgroundColor: '#0A192F' } },
          React.createElement('img', { src: photoList[0], alt: '', style: { width: `${halfW}px`, height: '630px', objectFit: 'cover', marginRight: `${gap}px` } }),
          React.createElement(
            'div',
            { style: { width: `${1200 - halfW - gap}px`, height: '630px', display: 'flex', flexDirection: 'column' } },
            React.createElement('img', { src: photoList[1], alt: '', style: { width: '100%', height: `${halfH}px`, objectFit: 'cover', marginBottom: `${gap}px` } }),
            React.createElement('img', { src: photoList[2], alt: '', style: { width: '100%', height: `${630 - halfH - gap}px`, objectFit: 'cover' } })
          )
        )
      } else {
        const extra = count - 4
        collageContent = React.createElement(
          'div',
          { style: { width: '1200px', height: '630px', display: 'flex', flexDirection: 'column', backgroundColor: '#0A192F' } },
          React.createElement(
            'div',
            { style: { width: '1200px', height: `${halfH}px`, display: 'flex', flexDirection: 'row', marginBottom: `${gap}px` } },
            React.createElement('img', { src: photoList[0], alt: '', style: { width: `${halfW}px`, height: `${halfH}px`, objectFit: 'cover', marginRight: `${gap}px` } }),
            React.createElement('img', { src: photoList[1], alt: '', style: { width: `${1200 - halfW - gap}px`, height: `${halfH}px`, objectFit: 'cover' } })
          ),
          React.createElement(
            'div',
            { style: { width: '1200px', height: `${630 - halfH - gap}px`, display: 'flex', flexDirection: 'row' } },
            React.createElement('img', { src: photoList[2], alt: '', style: { width: `${halfW}px`, height: '100%', objectFit: 'cover', marginRight: `${gap}px` } }),
            React.createElement(
              'div',
              { style: { position: 'relative', width: `${1200 - halfW - gap}px`, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } },
              React.createElement('img', { src: photoList[3], alt: '', style: { width: '100%', height: '100%', objectFit: 'cover' } }),
              extra > 0
                ? React.createElement(
                    'div',
                    {
                      style: {
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(10, 25, 47, 0.62)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#FFFFFF',
                        fontSize: '76px',
                        fontWeight: 900,
                      },
                    },
                    `+${extra}`
                  )
                : null
            )
          )
        )
      }

      const collageWrapper = React.createElement(
        'div',
        {
          style: {
            width: '1200px',
            height: '630px',
            display: 'flex',
            position: 'relative',
            backgroundColor: '#0A192F',
            overflow: 'hidden',
          },
        },
        collageContent,
        React.createElement(
          'div',
          {
            style: {
              position: 'absolute',
              bottom: '22px',
              left: '22px',
              padding: '10px 20px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(10, 25, 47, 0.86)',
              border: '2px solid rgba(251, 191, 36, 0.6)',
              color: '#FFFFFF',
              fontSize: '24px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            },
          },
          `${count} Photos • Tap to View Gallery`
        )
      )

      return await renderJpegCard(collageWrapper)
    }

    if (!raw) {
      return NextResponse.redirect(DEFAULT_IMAGE)
    }

    // Framed 1200x630 OG card for single photos/posters so Facebook NEVER crops portrait flyers
    if (searchParams.get('v') === 'card') {
      try {
        let srcBuf: Buffer | null = null
        if (raw.startsWith('data:image')) {
          const match = raw.match(/^data:([^;]+);base64,(.+)$/)
          if (match) srcBuf = Buffer.from(match[2], 'base64')
        } else if (raw.startsWith('http://') || raw.startsWith('https://')) {
          const fetchRes = await fetch(raw, { cache: 'no-store' })
          if (fetchRes.ok) srcBuf = Buffer.from(await fetchRes.arrayBuffer())
        }

        if (srcBuf) {
          const sharpMod = await import('sharp')
          const sharpFn = sharpMod.default || (sharpMod as any)
          const backdrop = await sharpFn(srcBuf)
            .rotate()
            .resize(1200, 630, { fit: 'cover' })
            .blur(26)
            .modulate({ brightness: 0.42 })
            .toBuffer()

          const foreground = await sharpFn(srcBuf)
            .rotate()
            .resize(1200, 630, { fit: 'inside' })
            .toBuffer()

          const framedJpeg = await sharpFn(backdrop)
            .composite([{ input: foreground, gravity: 'centre' }])
            .jpeg({ quality: 84, mozjpeg: true })
            .toBuffer()

          return new NextResponse(new Uint8Array(framedJpeg), {
            status: 200,
            headers: {
              'Content-Type': 'image/jpeg',
              'Content-Length': String(framedJpeg.length),
              'Cache-Control': cacheHeader,
            },
          })
        }
      } catch (cardErr) {
        console.warn('OG v=card composite error, falling back:', cardErr)
      }
    }

    // Base64 extracted video thumbnail or photo data URL
    if (raw.startsWith('data:image')) {
      const match = raw.match(/^data:([^;]+);base64,(.+)$/)
      if (match) {
        const contentType = match[1]
        const buffer = Buffer.from(match[2], 'base64')
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        })
      }
    }

    // Direct HTTP/HTTPS URL
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return NextResponse.redirect(raw)
    }

    return NextResponse.redirect(DEFAULT_IMAGE)
  } catch (err) {
    return NextResponse.redirect(DEFAULT_IMAGE)
  }
}

