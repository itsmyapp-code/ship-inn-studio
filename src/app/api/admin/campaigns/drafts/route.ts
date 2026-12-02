import { NextResponse } from 'next/server'
import { list, put } from '@vercel/blob'
import { requireAdmin } from '@/lib/adminAuth'
import type { CampaignDraft } from '@/lib/emailTemplates'

export const dynamic = 'force-dynamic'

const BLOB_KEY = 'campaign-drafts.json'

export interface SavedCampaignDraft {
  id: string
  name: string
  updatedAt: string
  draft: CampaignDraft
}

function getBlobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN
  const keys = Object.keys(process.env).filter(
    (k) => k.toUpperCase().includes('BLOB') || k.toUpperCase().includes('STORAGE')
  )
  const tokenKey = keys.find((k) => k.includes('TOKEN') || k.includes('READ_WRITE'))
  return tokenKey ? process.env[tokenKey] : undefined
}

function formatNowUk(): string {
  const d = new Date()
  return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

async function readDrafts(): Promise<SavedCampaignDraft[]> {
  const token = getBlobToken()
  if (!token) return []
  try {
    const { blobs } = await list({ prefix: BLOB_KEY, token })
    const found = blobs.find((b) => b.pathname === BLOB_KEY)
    if (!found?.url) return []
    const res = await fetch(`${found.url}?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

async function saveDrafts(drafts: SavedCampaignDraft[]): Promise<void> {
  const token = getBlobToken()
  if (!token) throw new Error('BLOB_READ_WRITE_TOKEN is not configured.')
  await put(BLOB_KEY, JSON.stringify(drafts, null, 2), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    token
  })
}

// GET: List all saved campaign drafts
export async function GET() {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const drafts = await readDrafts()
  return NextResponse.json({ success: true, drafts })
}

// POST: Save new draft, update existing draft, or copy/duplicate a draft
export async function POST(request: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  try {
    const body = await request.json()
    const { action, id, name, draft } = body as {
      action?: 'save' | 'copy'
      id?: string
      name?: string
      draft?: CampaignDraft
    }

    const drafts = await readDrafts()

    if (action === 'copy' && id) {
      const source = drafts.find((d) => d.id === id)
      if (!source) {
        return NextResponse.json({ success: false, error: 'Draft not found to copy.' }, { status: 404 })
      }
      const copied: SavedCampaignDraft = {
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `Copy of ${source.name}`.slice(0, 80),
        updatedAt: formatNowUk(),
        draft: JSON.parse(JSON.stringify(source.draft))
      }
      const updated = [copied, ...drafts]
      await saveDrafts(updated)
      return NextResponse.json({ success: true, draft: copied, drafts: updated })
    }

    if (!draft) {
      return NextResponse.json({ success: false, error: 'Draft payload is required.' }, { status: 400 })
    }

    const draftName = (name || draft.subject || 'Untitled Campaign').trim().slice(0, 80)
    const nowUk = formatNowUk()

    if (id) {
      const idx = drafts.findIndex((d) => d.id === id)
      if (idx !== -1) {
        const updatedItem: SavedCampaignDraft = { id, name: draftName, updatedAt: nowUk, draft }
        drafts[idx] = updatedItem
        await saveDrafts(drafts)
        return NextResponse.json({ success: true, draft: updatedItem, drafts })
      }
    }

    const newItem: SavedCampaignDraft = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: draftName,
      updatedAt: nowUk,
      draft
    }
    const updated = [newItem, ...drafts]
    await saveDrafts(updated)
    return NextResponse.json({ success: true, draft: newItem, drafts: updated })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save draft.' }, { status: 500 })
  }
}

// DELETE: Remove a saved campaign draft by ?id=...
export async function DELETE(request: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ success: false, error: 'Draft id is required.' }, { status: 400 })
    }
    const drafts = await readDrafts()
    const filtered = drafts.filter((d) => d.id !== id)
    await saveDrafts(filtered)
    return NextResponse.json({ success: true, drafts: filtered })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete draft.' }, { status: 500 })
  }
}
