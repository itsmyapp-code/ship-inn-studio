import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import sharp from 'sharp'
import { getAuthToken } from '@/lib/testimonials'
import { requireStaffOrAdmin } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

// Helper to get GitHub config
async function getGitHubConfig() {
  const token = await getAuthToken()
  const owner = process.env.OST_REPO_OWNER || 'itsmyapp-code'
  const repo = process.env.OST_REPO_SLUG || 'ship-inn-studio'
  const branch = process.env.OST_REPO_BRANCH || 'main'
  return { token, owner, repo, branch }
}

// GET: Retrieve list of all gallery items for admin manager
export async function GET() {
  try {
    const galleryDir = path.join(process.cwd(), 'outstatic', 'content', 'gallery')
    if (!fs.existsSync(galleryDir)) {
      return NextResponse.json({ success: true, items: [] })
    }

    const files = fs.readdirSync(galleryDir)
    const items = files
      .filter(file => (file.endsWith('.md') || file.endsWith('.mdx')) && !file.startsWith('.'))
      .map(file => {
        const filePath = path.join(galleryDir, file)
        const fileContent = fs.readFileSync(filePath, 'utf8')
        const { data } = matter(fileContent)
        const slug = file.replace(/\.mdx?$/, '')
        return {
          slug: data.slug || slug,
          title: data.title || slug,
          category: data.category || 'Other',
          description: data.description || '',
          coverImage: data.coverImage || '',
          status: data.status || 'published',
          publishedAt: data.publishedAt || ''
        }
      })
      .sort((a, b) => {
        if (a.publishedAt && b.publishedAt) {
          return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        }
        return a.title.localeCompare(b.title)
      })

    return NextResponse.json({ success: true, items })
  } catch (error) {
    console.error('Error listing gallery items:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to retrieve gallery items'
    }, { status: 500 })
  }
}

// POST: Upload single gallery image and create Outstatic document
export async function POST(request: Request) {
  const unauthorized = await requireStaffOrAdmin()
  if (unauthorized) return unauthorized

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const title = ((formData.get('title') as string) || 'Ship Inn Gallery Photo').trim()
    const category = ((formData.get('category') as string) || 'Interior').trim()
    const description = ((formData.get('description') as string) || '').trim()
    const status = ((formData.get('status') as string) || 'published').trim()

    if (!file) {
      return NextResponse.json({ success: false, error: 'No image file uploaded' }, { status: 400 })
    }

    const validExtensions = ['.webp', '.jpg', '.jpeg', '.png', '.avif', '.gif', '.jfif']
    const originalExt = path.extname(file.name).toLowerCase()
    if (!validExtensions.includes(originalExt)) {
      return NextResponse.json({
        success: false,
        error: `Invalid file type. Supported types: ${validExtensions.join(', ')}`
      }, { status: 400 })
    }

    // Generate unique slug
    let baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')

    if (!baseSlug) {
      baseSlug = `gallery-${Date.now()}`
    }

    // Sanitize file name and always output both .webp and .avif
    const rawFileName = path.basename(file.name, originalExt).replace(/[^a-zA-Z0-9.\-_]/g, '-')
    const baseFileName = `${rawFileName}-${Date.now()}`
    const webpFileName = `${baseFileName}.webp`
    const avifFileName = `${baseFileName}.avif`
    const imagePath = `/images/gallery/${webpFileName}`
    const avifImagePath = `/images/gallery/${avifFileName}`
    const rawBuffer = Buffer.from(await file.arrayBuffer())

    // Automatically convert uploaded image to optimized .webp and .avif
    const [webpBuffer, avifBuffer] = await Promise.all([
      sharp(rawBuffer)
        .resize({ width: 2000, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
      sharp(rawBuffer)
        .resize({ width: 2000, withoutEnlargement: true })
        .avif({ quality: 65 })
        .toBuffer(),
    ])

    const publishedAt = new Date().toISOString()
    const markdownContent = `---
title: '${title.replace(/'/g, "\\'")}'
status: '${status}'
author:
  name: 'Admin'
  picture: ''
slug: '${baseSlug}'
description: '${description.replace(/'/g, "\\'")}'
coverImage: '${imagePath}'
publishedAt: '${publishedAt}'
category: '${category.replace(/'/g, "\\'")}'
---

Photo added via Gallery Manager.
`

    let savedLocally = false
    try {
      const publicGalleryDir = path.join(process.cwd(), 'public', 'images', 'gallery')
      if (!fs.existsSync(publicGalleryDir)) {
        fs.mkdirSync(publicGalleryDir, { recursive: true })
      }
      fs.writeFileSync(path.join(publicGalleryDir, webpFileName), webpBuffer)
      fs.writeFileSync(path.join(publicGalleryDir, avifFileName), avifBuffer)

      const outstaticGalleryDir = path.join(process.cwd(), 'outstatic', 'content', 'gallery')
      if (!fs.existsSync(outstaticGalleryDir)) {
        fs.mkdirSync(outstaticGalleryDir, { recursive: true })
      }
      fs.writeFileSync(path.join(outstaticGalleryDir, `${baseSlug}.md`), markdownContent, 'utf8')
      savedLocally = true
    } catch (fsErr) {
      console.log('Local filesystem write failed or in read-only environment:', fsErr)
    }

    // GitHub Commit Sync
    const { token: githubToken, owner: repoOwner, repo: repoSlug, branch } = await getGitHubConfig()
    let githubCommitted = false

    if (githubToken) {
      try {
        const headers = {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
          'User-Agent': 'Ship-Inn-Gallery-Uploader'
        }

        const commitGitHubFile = async (filePath: string, contentBase64: string, message: string) => {
          let sha: string | undefined
          try {
            const getRes = await fetch(`https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/${filePath}?ref=${branch}`, { headers })
            if (getRes.ok) {
              const data = await getRes.json()
              sha = data.sha
            }
          } catch {
            // New file, no existing sha
          }

          const putRes = await fetch(`https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/${filePath}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              message,
              content: contentBase64,
              branch,
              ...(sha ? { sha } : {})
            })
          })

          return putRes.ok
        }

        const webpBase64 = webpBuffer.toString('base64')
        const avifBase64 = avifBuffer.toString('base64')
        const mdBase64 = Buffer.from(markdownContent, 'utf8').toString('base64')

        const webpOk = await commitGitHubFile(`public/images/gallery/${webpFileName}`, webpBase64, `chore(gallery): upload ${webpFileName}`)
        const avifOk = await commitGitHubFile(`public/images/gallery/${avifFileName}`, avifBase64, `chore(gallery): upload ${avifFileName}`)
        const mdOk = await commitGitHubFile(`outstatic/content/gallery/${baseSlug}.md`, mdBase64, `feat(gallery): add ${title}`)

        githubCommitted = webpOk && avifOk && mdOk
      } catch (ghErr) {
        console.error('Error committing gallery photo to GitHub:', ghErr)
      }
    }

    return NextResponse.json({
      success: true,
      fileName: webpFileName,
      avifFileName,
      imagePath,
      avifImagePath,
      slug: baseSlug,
      title,
      category,
      savedLocally,
      githubCommitted,
      message: `"${title}" has been automatically converted to .avif & .webp and added to the Gallery!`
    })
  } catch (error) {
    console.error('Error processing gallery upload:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error during gallery upload'
    }, { status: 500 })
  }
}

// DELETE: Delete a gallery item from Outstatic and GitHub
export async function DELETE(request: Request) {
  const unauthorized = await requireStaffOrAdmin()
  if (unauthorized) return unauthorized

  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')

    if (!slug) {
      return NextResponse.json({ success: false, error: 'Slug parameter is required' }, { status: 400 })
    }

    let deletedLocally = false
    try {
      const mdPath = path.join(process.cwd(), 'outstatic', 'content', 'gallery', `${slug}.md`)
      const mdxPath = path.join(process.cwd(), 'outstatic', 'content', 'gallery', `${slug}.mdx`)
      if (fs.existsSync(mdPath)) {
        fs.unlinkSync(mdPath)
        deletedLocally = true
      } else if (fs.existsSync(mdxPath)) {
        fs.unlinkSync(mdxPath)
        deletedLocally = true
      }
    } catch (fsErr) {
      console.log('Local delete failed:', fsErr)
    }

    // GitHub Delete Sync
    const { token: githubToken, owner: repoOwner, repo: repoSlug, branch } = await getGitHubConfig()
    let githubDeleted = false

    if (githubToken) {
      try {
        const headers = {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
          'User-Agent': 'Ship-Inn-Gallery-Uploader'
        }

        const deleteGitHubFile = async (filePath: string, message: string) => {
          try {
            const getRes = await fetch(`https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/${filePath}?ref=${branch}`, { headers })
            if (getRes.ok) {
              const data = await getRes.json()
              const sha = data.sha
              const delRes = await fetch(`https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/${filePath}`, {
                method: 'DELETE',
                headers,
                body: JSON.stringify({
                  message,
                  sha,
                  branch
                })
              })
              return delRes.ok
            }
          } catch {
            return false
          }
          return false
        }

        const mdDel = await deleteGitHubFile(`outstatic/content/gallery/${slug}.md`, `chore(gallery): delete ${slug}`)
        githubDeleted = mdDel
      } catch (ghErr) {
        console.error('Error deleting from GitHub:', ghErr)
      }
    }

    return NextResponse.json({
      success: true,
      deletedLocally,
      githubDeleted,
      message: `Gallery item "${slug}" removed successfully.`
    })
  } catch (error) {
    console.error('Error removing gallery item:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete gallery item'
    }, { status: 500 })
  }
}

// PATCH: Rotate an existing gallery image by 90 degrees clockwise (local + GitHub sync)
export async function PATCH(request: Request) {
  const unauthorized = await requireStaffOrAdmin()
  if (unauthorized) return unauthorized

  try {
    const body = await request.json().catch(() => null)
    const rawPath = typeof body?.imagePath === 'string' ? body.imagePath.trim() : ''
    const degrees = Number(body?.degrees) === 270 ? 270 : 90

    const normalized = rawPath.replace(/^\/+/, '')
    if (!normalized.startsWith('images/') || normalized.includes('..')) {
      return NextResponse.json({ success: false, error: 'Invalid gallery image path.' }, { status: 400 })
    }

    const { token: githubToken, owner: repoOwner, repo: repoSlug, branch } = await getGitHubConfig()

    // Fetch image via GitHub API (or public URL) instead of fs.readFileSync(public/...)
    // so Next.js does not bundle the entire public/ folder into this serverless function.
    let sourceBuffer: Buffer | null = null
    if (githubToken) {
      const ghRes = await fetch(
        `https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/public/${encodeURI(normalized)}?ref=${branch}`,
        {
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'Ship-Inn-Gallery-Uploader'
          },
          cache: 'no-store'
        }
      )
      if (ghRes.ok) {
        const ghData = await ghRes.json()
        if (ghData?.content) {
          sourceBuffer = Buffer.from(String(ghData.content).replace(/\n/g, ''), 'base64')
        }
      }
    }

    if (!sourceBuffer) {
      const origin = new URL(request.url).origin
      const imgRes = await fetch(`${origin}/${encodeURI(normalized)}`, { cache: 'no-store' })
      if (imgRes.ok) {
        sourceBuffer = Buffer.from(await imgRes.arrayBuffer())
      }
    }

    if (!sourceBuffer) {
      return NextResponse.json({ success: false, error: 'Image file could not be found.' }, { status: 404 })
    }

    const ext = path.extname(normalized).toLowerCase()
    const pipeline = sharp(sourceBuffer).rotate(degrees)
    const rotatedBuffer =
      ext === '.jpg' || ext === '.jpeg'
        ? await pipeline.jpeg({ quality: 86, mozjpeg: true }).toBuffer()
        : ext === '.png'
          ? await pipeline.png().toBuffer()
          : await pipeline.webp({ quality: 84 }).toBuffer()

    let savedLocally = false
    if (process.env.NODE_ENV !== 'production') {
      try {
        const localFile = [process.cwd(), 'public', ...normalized.split('/')].join(path.sep)
        if (fs.existsSync(path.dirname(localFile))) {
          fs.writeFileSync(localFile, rotatedBuffer)
          savedLocally = true
        }
      } catch (fsErr) {
        console.log('Local rotate write skipped:', fsErr)
      }
    }

    let githubCommitted = false
    if (githubToken) {
      try {
        const ghPath = `public/${normalized}`
        const headers = {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
          'User-Agent': 'Ship-Inn-Gallery-Uploader'
        }
        const getRes = await fetch(
          `https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/${encodeURI(ghPath)}?ref=${branch}`,
          { headers }
        )
        let sha: string | undefined
        if (getRes.ok) {
          const existing = await getRes.json()
          sha = existing?.sha
        }
        const putRes = await fetch(
          `https://api.github.com/repos/${repoOwner}/${repoSlug}/contents/${encodeURI(ghPath)}`,
          {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              message: `chore(gallery): rotate ${path.basename(normalized)} ${degrees}deg`,
              content: rotatedBuffer.toString('base64'),
              branch,
              ...(sha ? { sha } : {})
            })
          }
        )
        githubCommitted = putRes.ok
      } catch (ghErr) {
        console.error('GitHub rotate commit error:', ghErr)
      }
    }

    return NextResponse.json({
      success: true,
      savedLocally,
      githubCommitted,
      updatedAt: Date.now(),
      message: `Rotated ${path.basename(normalized)} by ${degrees} degrees.`
    })
  } catch (error) {
    console.error('Error rotating gallery image:', error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to rotate image' },
      { status: 500 }
    )
  }
}
