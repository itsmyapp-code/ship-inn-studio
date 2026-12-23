import { NextResponse } from 'next/server'
import path from 'path'
import sharp from 'sharp'
import { getAuthToken } from '@/lib/testimonials'
import { requireStaffOrAdmin } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

export interface QueuedUploadItem {
  id: string
  slug: string
  title: string
  category: string
  description: string
  imagePath: string
  webpRepoPath: string
  webpBlobSha: string
}

export interface QueuedRotationItem {
  slug: string
  title: string
  imagePath: string
  degrees: 90 | 180 | 270
}

export interface QueuedDeletionItem {
  slug: string
  title: string
}

interface GitTreeEntry {
  path: string
  mode: '100644'
  type: 'blob'
  sha: string | null
}

async function getGitHubConfig() {
  const token = await getAuthToken()
  const owner = process.env.OST_REPO_OWNER || 'itsmyapp-code'
  const repo = process.env.OST_REPO_SLUG || 'ship-inn-studio'
  const branch = process.env.OST_REPO_BRANCH || 'main'
  return { token, owner, repo, branch }
}

async function createGitBlob(
  owner: string,
  repo: string,
  headers: Record<string, string>,
  content: string,
  encoding: 'utf-8' | 'base64'
): Promise<string> {
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/blobs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ content, encoding })
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`GitHub blob creation failed (${res.status}): ${errText.slice(0, 160)}`)
  }
  const data = await res.json()
  return data.sha as string
}

/**
 * POST /api/admin/publish-queue
 * Commits all queued gallery uploads, rotations, and deletions in ONE single atomic GitHub commit
 * using the GitHub Git Data API (ref -> commit -> tree -> commit -> update ref).
 */
export async function POST(request: Request) {
  const unauthorized = await requireStaffOrAdmin()
  if (unauthorized) return unauthorized

  try {
    const body = await request.json().catch(() => null)
    const uploads: QueuedUploadItem[] = Array.isArray(body?.uploads) ? body.uploads : []
    const rotations: QueuedRotationItem[] = Array.isArray(body?.rotations) ? body.rotations : []
    const deletions: QueuedDeletionItem[] = Array.isArray(body?.deletions) ? body.deletions : []

    if (uploads.length === 0 && rotations.length === 0 && deletions.length === 0) {
      return NextResponse.json({ success: false, error: 'Nothing queued to publish.' }, { status: 400 })
    }

    const { token: githubToken, owner, repo, branch } = await getGitHubConfig()
    if (!githubToken) {
      return NextResponse.json(
        { success: false, error: 'GitHub token is not configured in environment variables.' },
        { status: 500 }
      )
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${githubToken}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Ship-Inn-Gallery-Atomic-Publisher'
    }

    const treeEntries: GitTreeEntry[] = []
    const nowIso = new Date().toISOString()

    // 1. Prepare Upload Tree Entries (Image blob SHA already staged + create Markdown blob in parallel)
    const uploadPromises = uploads.map(async (u) => {
      const safeSlug = u.slug.replace(/[^a-z0-9-]/gi, '').toLowerCase() || `gallery-${Date.now()}`
      const mdContent = `---
title: '${(u.title || 'Gallery Photo').replace(/'/g, "\\'")}'
status: 'published'
author:
  name: 'Admin'
  picture: ''
slug: '${safeSlug}'
description: '${(u.description || '').replace(/'/g, "\\'")}'
coverImage: '${u.imagePath}'
publishedAt: '${nowIso}'
category: '${(u.category || 'Interior').replace(/'/g, "\\'")}'
---

Photo added via Gallery Manager.
`
      const mdBlobSha = await createGitBlob(owner, repo, headers, mdContent, 'utf-8')
      return [
        {
          path: u.webpRepoPath,
          mode: '100644' as const,
          type: 'blob' as const,
          sha: u.webpBlobSha
        },
        {
          path: `outstatic/content/gallery/${safeSlug}.md`,
          mode: '100644' as const,
          type: 'blob' as const,
          sha: mdBlobSha
        }
      ]
    })

    // 2. Prepare Rotation Tree Entries (fetch original image, rotate once with sharp, upload rotated blob)
    const origin = new URL(request.url).origin
    const rotationPromises = rotations.map(async (rot) => {
      const normalized = (rot.imagePath || '').replace(/^\/+/, '')
      if (!normalized.startsWith('images/') || normalized.includes('..')) {
        throw new Error(`Invalid image path for rotation: ${rot.imagePath}`)
      }

      const degrees = rot.degrees === 180 ? 180 : rot.degrees === 270 ? 270 : 90
      let sourceBuffer: Buffer | null = null

      const ghRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/public/${encodeURI(normalized)}?ref=${branch}`,
        { headers, cache: 'no-store' }
      )
      if (ghRes.ok) {
        const ghData = await ghRes.json()
        if (ghData?.content) {
          sourceBuffer = Buffer.from(String(ghData.content).replace(/\n/g, ''), 'base64')
        }
      }

      if (!sourceBuffer) {
        const publicRes = await fetch(`${origin}/${encodeURI(normalized)}`, { cache: 'no-store' })
        if (publicRes.ok) {
          sourceBuffer = Buffer.from(await publicRes.arrayBuffer())
        }
      }

      if (!sourceBuffer) {
        throw new Error(`Could not load ${path.basename(normalized)} for rotation.`)
      }

      const ext = path.extname(normalized).toLowerCase()
      const pipeline = sharp(sourceBuffer).rotate(degrees)
      const rotatedBuffer =
        ext === '.jpg' || ext === '.jpeg'
          ? await pipeline.jpeg({ quality: 86, mozjpeg: true }).toBuffer()
          : ext === '.png'
            ? await pipeline.png().toBuffer()
            : await pipeline.webp({ quality: 84 }).toBuffer()

      const rotatedBlobSha = await createGitBlob(owner, repo, headers, rotatedBuffer.toString('base64'), 'base64')
      return {
        path: `public/${normalized}`,
        mode: '100644' as const,
        type: 'blob' as const,
        sha: rotatedBlobSha
      }
    })

    const [uploadEntryGroups, rotationEntries] = await Promise.all([
      Promise.all(uploadPromises),
      Promise.all(rotationPromises)
    ])

    for (const grp of uploadEntryGroups) {
      treeEntries.push(...grp)
    }
    treeEntries.push(...rotationEntries)

    // 3. Prepare Deletion Tree Entries (sha: null removes file from Git tree)
    for (const del of deletions) {
      const safeSlug = del.slug.replace(/[^a-z0-9-_]/gi, '')
      if (safeSlug) {
        treeEntries.push({
          path: `outstatic/content/gallery/${safeSlug}.md`,
          mode: '100644',
          type: 'blob',
          sha: null
        })
      }
    }

    // Build concise commit message
    const summaryParts: string[] = []
    if (uploads.length > 0) summaryParts.push(`${uploads.length} image upload${uploads.length === 1 ? '' : 's'}`)
    if (rotations.length > 0) summaryParts.push(`${rotations.length} rotation${rotations.length === 1 ? '' : 's'}`)
    if (deletions.length > 0) summaryParts.push(`${deletions.length} deletion${deletions.length === 1 ? '' : 's'}`)
    const commitMessage = `chore(gallery): publish ${summaryParts.join(', ')}`

    // 4. Atomic Commit Sequence (with 1 automatic retry on 409/422 non-fast-forward conflict)
    const attemptAtomicCommit = async (): Promise<{ ok: boolean; status: number; commitSha?: string; error?: string }> => {
      // 4a. Get latest branch ref
      const refRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${branch}`, {
        headers,
        cache: 'no-store'
      })
      if (!refRes.ok) {
        return { ok: false, status: refRes.status, error: 'Could not read current branch reference from GitHub.' }
      }
      const refData = await refRes.json()
      const headCommitSha = refData?.object?.sha
      if (!headCommitSha) {
        return { ok: false, status: 500, error: 'Missing branch HEAD SHA from GitHub.' }
      }

      // 4b. Get base tree SHA
      const commitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits/${headCommitSha}`, {
        headers,
        cache: 'no-store'
      })
      if (!commitRes.ok) {
        return { ok: false, status: commitRes.status, error: 'Could not read base commit tree from GitHub.' }
      }
      const commitData = await commitRes.json()
      const baseTreeSha = commitData?.tree?.sha

      // 4c. Create new Git tree
      const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeEntries
        })
      })
      if (!treeRes.ok) {
        const errText = await treeRes.text().catch(() => '')
        return { ok: false, status: treeRes.status, error: `Failed to create Git tree: ${errText.slice(0, 160)}` }
      }
      const treeData = await treeRes.json()

      // 4d. Create single atomic commit
      const newCommitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: commitMessage,
          tree: treeData.sha,
          parents: [headCommitSha]
        })
      })
      if (!newCommitRes.ok) {
        const errText = await newCommitRes.text().catch(() => '')
        return { ok: false, status: newCommitRes.status, error: `Failed to create Git commit: ${errText.slice(0, 160)}` }
      }
      const newCommitData = await newCommitRes.json()

      // 4e. Fast-forward update branch ref
      const updateRefRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          sha: newCommitData.sha,
          force: false
        })
      })
      if (!updateRefRes.ok) {
        const errText = await updateRefRes.text().catch(() => '')
        return {
          ok: false,
          status: updateRefRes.status,
          error:
            updateRefRes.status === 409 || updateRefRes.status === 422
              ? 'Another update was published at the same moment. Your queue is safe — please click Publish Now again.'
              : `Could not update branch reference: ${errText.slice(0, 160)}`
        }
      }

      return { ok: true, status: 200, commitSha: newCommitData.sha }
    }

    let result = await attemptAtomicCommit()
    if (!result.ok && (result.status === 409 || result.status === 422)) {
      result = await attemptAtomicCommit()
    }

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to publish queued changes.' },
        { status: result.status === 409 || result.status === 422 ? 409 : 502 }
      )
    }

    return NextResponse.json({
      success: true,
      commitSha: result.commitSha,
      commitMessage,
      counts: {
        uploads: uploads.length,
        rotations: rotations.length,
        deletions: deletions.length
      },
      message: `Published ${summaryParts.join(', ')} in 1 single commit (${String(result.commitSha).slice(0, 7)}). Vercel will now run one build.`
    })
  } catch (error) {
    console.error('Error publishing gallery queue:', error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to publish queued changes.' },
      { status: 500 }
    )
  }
}
