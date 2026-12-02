import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'
import sharp from 'sharp'
import { requireAdmin } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ success: false, error: 'No image file selected.' }, { status: 400 })
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: 'Image is too large (max 15MB). Please choose a smaller photo.' },
        { status: 400 }
      )
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer())

    // Auto-orient EXIF (fixes rotated iPhone photos), resize to email-optimal 1200px width,
    // and output standard Outlook-compatible JPEG.
    const jpegBuffer = await sharp(rawBuffer)
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer()

    const safeBase = (file.name || 'campaign-photo')
      .replace(/\.[^/.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40) || 'campaign-photo'

    const blobPath = `campaigns/${safeBase}-${Date.now()}.jpg`

    const blob = await put(blobPath, jpegBuffer, {
      access: 'public',
      contentType: 'image/jpeg',
      addRandomSuffix: true
    })

    return NextResponse.json({
      success: true,
      url: blob.url
    })
  } catch (err: any) {
    console.error('Campaign image upload error:', err)
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to upload photo. Please try a JPG or PNG image.'
      },
      { status: 500 }
    )
  }
}
