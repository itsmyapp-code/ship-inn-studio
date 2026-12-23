import { NextResponse } from 'next/server'
import path from 'path'
import sharp from 'sharp'
import { getAuthToken } from '@/lib/testimonials'
import { requireStaffOrAdmin } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

async function getGitHubConfig() {
  const token = await getAuthToken()
  const owner = process.env.OST_REPO_OWNER || 'itsmyapp-code'
  const repo = process.env.OST_REPO_SLUG || 'ship-inn-studio'
  const branch = process.env.OST_REPO_BRANCH || 'main'
  return { token, owner, repo, branch }
}

/**
 * POST /api/admin/gallery-stage-blob
 * Optimises one image to WebP and uploads ONLY the Git blob to GitHub (POST /git/blobs).
 * Creates ZERO commits and triggers ZERO Vercel builds until /api/admin/publish-queue runs.
 */
export async function POST(request: Request) {
  const unauthorized = await requireStaffOrAdmin()
  if (unauthorized) return unauthorized

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const title = ((formData.get('title') as string) || 'Ship Inn Gallery Photo').trim()

    if (!file) {
      return NextResponse.json({ success: false, error: 'No image file provided.' }, { status: 400 })
    }

    const validExtensions = ['.webp', '.jpg', '.jpeg', '.png', '.avif', '.gif', '.jfif']
    const originalExt = path.extname(file.name).toLowerCase()
    if (!validExtensions.includes(originalExt)) {
      return NextResponse.json(
        { success: false, error: `Unsupported file type. Allowed: ${validExtensions.join(', ')}` },
        { status: 400 }
      )
    }

    let baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    if (!baseSlug) {
      baseSlug = `gallery-${Date.now()}`
    }

    const rawFileName = path.basename(file.name, originalExt).replace(/[^a-zA-Z0-9.\-_]/g, '-')
    const stamp = Date.now()
    const webpFileName = `${rawFileName}-${stamp}.webp`
    const imagePath = `/images/gallery/${webpFileName}`
    const webpRepoPath = `public/images/gallery/${webpFileName}`

    const rawBuffer = Buffer.from(await file.arrayBuffer())
    const webpBuffer = await sharp(rawBuffer)
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer()

    const { token: githubToken, owner, repo } = await getGitHubConfig()
    if (!githubToken) {
      if (process.env.NODE_ENV !== 'production') {
        return NextResponse.json({
          success: true,
          webpBlobSha: `local-dev-blob-${stamp}`,
          webpRepoPath,
          imagePath,
          fileName: webpFileName,
          slug: `${baseSlug}-${String(stamp).slice(-4)}`,
          sizeKb: Math.round(webpBuffer.length / 1024),
          localPreviewOnly: true
        })
      }
      return NextResponse.json(
        { success: false, error: 'GitHub token is not configured in environment variables.' },
        { status: 500 }
      )
    }

    const blobRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/blobs`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
        'User-Agent': 'Ship-Inn-Gallery-Batch-Stager'
      },
      body: JSON.stringify({
        content: webpBuffer.toString('base64'),
        encoding: 'base64'
      })
    })

    if (!blobRes.ok) {
      const errText = await blobRes.text().catch(() => '')
      console.error('GitHub blob stage error:', blobRes.status, errText)
      return NextResponse.json(
        { success: false, error: `Failed to stage image blob on GitHub (HTTP ${blobRes.status}).` },
        { status: 502 }
      )
    }

    const blobData = await blobRes.json()
    return NextResponse.json({
      success: true,
      webpBlobSha: blobData.sha,
      webpRepoPath,
      imagePath,
      fileName: webpFileName,
      slug: `${baseSlug}-${String(stamp).slice(-4)}`,
      sizeKb: Math.round(webpBuffer.length / 1024)
    })
  } catch (error) {
    console.error('Error staging gallery blob:', error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to stage image.' },
      { status: 500 }
    )
  }
}
