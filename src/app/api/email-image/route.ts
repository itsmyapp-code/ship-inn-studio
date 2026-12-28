import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'

export const runtime = 'nodejs'

const ALLOWED_HOSTS = new Set([
  'www.theshipinnporlockweir.co.uk',
  'theshipinnporlockweir.co.uk',
])

function isAllowedImageUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:') return null
    const host = parsed.hostname.toLowerCase()
    if (ALLOWED_HOSTS.has(host) || host.endsWith('.public.blob.vercel-storage.com')) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

/**
 * Converts WebP/AVIF images on our domain or Vercel Blob to Outlook-compatible JPEG on the fly.
 * Microsoft Outlook Desktop does not support WebP in HTML emails.
 */
export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams.get('src') || ''
  const allowedUrl = isAllowedImageUrl(src)

  if (!allowedUrl) {
    return NextResponse.json({ error: 'Invalid or disallowed image URL' }, { status: 400 })
  }

  try {
    const upstream = await fetch(allowedUrl.toString(), {
      next: { revalidate: 86400 },
    })

    if (!upstream.ok) {
      return NextResponse.json({ error: 'Source image unavailable' }, { status: 404 })
    }

    const inputBuffer = Buffer.from(await upstream.arrayBuffer())
    const jpegBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: 1000, withoutEnlargement: true })
      .jpeg({ quality: 82, progressive: true })
      .toBuffer()

    return new NextResponse(new Uint8Array(jpegBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to convert image for email' }, { status: 500 })
  }
}
