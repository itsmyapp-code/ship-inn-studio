import fs from 'fs'
import path from 'path'
import { cookies } from 'next/headers'
import * as jose from 'jose'
import { Outstatic } from 'outstatic'

export * from './testimonials-types'
import { Testimonial, StayType } from './testimonials-types'
import { fetchGooglePlaceReviews, GoogleReviewsSummary } from './googleReviews'
import { fetchTripAdvisorReviews } from './tripadvisorReviews'

const TESTIMONIALS_FILE = path.join(process.cwd(), 'content', 'testimonials.json')

export async function getAuthToken(): Promise<string | undefined> {
  const envToken =
    process.env.OST_GITHUB_TOKEN ||
    process.env.GITHUB_TOKEN ||
    process.env.DST_GITHUB_TOKEN ||
    process.env.OST_TOKEN
  if (envToken && envToken.trim()) return envToken.trim()

  // Check admin-configured token cookie
  try {
    const cookieStore = await cookies()
    const adminToken = cookieStore.get('ship_github_token')?.value
    if (adminToken && adminToken.trim()) {
      return adminToken.trim()
    }
  } catch (err) {
    // Non-request context
  }

  // Try Outstatic official session loader
  try {
    const ostData = await Outstatic()
    if (ostData?.session?.access_token) {
      return ostData.session.access_token
    }
  } catch (err) {
    // Fallback to cookie check if Outstatic() throws
  }

  try {
    const cookieStore = await cookies()
    const tokenName = process.env.NEXT_PUBLIC_OST_TOKEN_NAME || 'ost_token'
    const ostCookie = cookieStore.get(tokenName)?.value
    const secret = process.env.OST_TOKEN_SECRET || 'l1f3154n4dv3ntur3st4yS7r0n9s3cr3t'
    if (ostCookie && secret) {
      const { payload } = await jose.jwtVerify(ostCookie, new TextEncoder().encode(secret))
      if (payload && typeof payload.access_token === 'string') {
        return payload.access_token
      }
    }
  } catch (err) {
    // Cookie not found, not logged in, or signature mismatch
  }

  return undefined
}

// GitHub config helper mirroring gallery and menus
export async function getGitHubConfig() {
  const token = await getAuthToken()
  const owner = process.env.OST_REPO_OWNER || 'itsmyapp-code'
  const repo = process.env.OST_REPO_SLUG || 'ship-inn-studio'
  const branch = process.env.OST_REPO_BRANCH || 'main'
  return { token, owner, repo, branch }
}

export async function readTestimonials(): Promise<Testimonial[]> {
  // First attempt: fetch real-time from GitHub if token is available
  try {
    const { token, owner, repo, branch } = await getGitHubConfig()
    if (token) {
      const filePath = 'content/testimonials.json'
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`
      const res = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'The-Ship-Inn-Admin'
        },
        cache: 'no-store'
      })
      if (res.ok) {
        const data = await res.json()
        if (data && data.content) {
          const raw = Buffer.from(data.content, 'base64').toString('utf8')
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed)) return parsed
        }
      }
    }
  } catch (err) {
    console.error('Error fetching testimonials from GitHub:', err)
  }

  // Fallback: read from local disk
  try {
    if (!fs.existsSync(TESTIMONIALS_FILE)) {
      const dir = path.dirname(TESTIMONIALS_FILE)
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }
      fs.writeFileSync(TESTIMONIALS_FILE, '[]', 'utf8')
      return []
    }
    const raw = fs.readFileSync(TESTIMONIALS_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (err) {
    console.error('Error reading testimonials.json locally:', err)
    return []
  }
}

export function readTestimonialsSync(): Testimonial[] {
  try {
    if (!fs.existsSync(TESTIMONIALS_FILE)) return []
    const raw = fs.readFileSync(TESTIMONIALS_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export async function getTestimonials(filter?: {
  status?: 'published' | 'pending' | 'archived' | 'all'
}): Promise<Testimonial[]> {
  const all = await readTestimonials()
  const statusFilter = filter?.status || 'published'

  let filtered = all
  if (statusFilter !== 'all') {
    filtered = all.filter((t) => t.status === statusFilter)
  }

  // Sort newest first
  return filtered.sort((a, b) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
}

/**
 * Returns published local/direct reviews merged with live Google Places & TripAdvisor Content API reviews
 * (both cached 24h on the server). Deduplicates by author name + first 40 chars of text.
 */
export async function getPublishedTestimonialsWithGoogle(): Promise<{
  testimonials: Testimonial[]
  googleSummary: GoogleReviewsSummary
}> {
  const [localPublished, googleSummary, tripAdvisorReviews] = await Promise.all([
    getTestimonials({ status: 'published' }),
    fetchGooglePlaceReviews(),
    fetchTripAdvisorReviews()
  ])

  const seen = new Set<string>()
  const merged: Testimonial[] = []

  const addUnique = (t: Testimonial) => {
    const key = `${t.name.toLowerCase().trim()}::${(t.reviewText || t.content || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40)}`
    if (!seen.has(key)) {
      seen.add(key)
      merged.push(t)
    }
  }

  localPublished.forEach(addUnique)
  googleSummary.reviews.forEach(addUnique)
  tripAdvisorReviews.forEach(addUnique)

  merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  return { testimonials: merged, googleSummary }
}

export function getTestimonialsSync(filter?: {
  status?: 'published' | 'pending' | 'archived' | 'all'
}): Testimonial[] {
  const all = readTestimonialsSync()
  const statusFilter = filter?.status || 'published'

  let filtered = all
  if (statusFilter !== 'all') {
    filtered = all.filter((t) => t.status === statusFilter)
  }

  return filtered.sort((a, b) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })
}

export async function writeTestimonials(
  testimonials: Testimonial[],
  commitMessage = 'chore(testimonials): update testimonials data'
): Promise<{ savedLocally: boolean; githubCommitted: boolean; error?: string }> {
  let savedLocally = false
  let githubCommitted = false
  let ghError: string | undefined

  const contentJson = JSON.stringify(testimonials, null, 2)

  // 1. Save locally
  try {
    const dir = path.dirname(TESTIMONIALS_FILE)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(TESTIMONIALS_FILE, contentJson, 'utf8')
    savedLocally = true
  } catch (err) {
    console.error('Failed to write testimonials locally:', err)
  }

  // 2. Commit to GitHub (for Vercel serverless production persistence)
  const { token, owner, repo, branch } = await getGitHubConfig()
  if (!token) {
    ghError = 'No GitHub token configured on server or session cookie.'
  } else {
    try {
      const filePath = 'content/testimonials.json'
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`

      // Check if file already exists on GitHub to obtain its sha
      let sha: string | undefined
      const getRes = await fetch(`${apiUrl}?ref=${branch}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'The-Ship-Inn-Admin'
        },
        cache: 'no-store'
      })
      if (getRes.ok) {
        const fileData = await getRes.json()
        sha = fileData.sha
      }

      const contentBase64 = Buffer.from(contentJson, 'utf8').toString('base64')
      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
          'User-Agent': 'The-Ship-Inn-Admin'
        },
        body: JSON.stringify({
          message: commitMessage,
          content: contentBase64,
          branch,
          ...(sha ? { sha } : {})
        })
      })

      githubCommitted = putRes.ok
      if (!putRes.ok) {
        const errJson = await putRes.json().catch(() => ({}))
        console.error('GitHub API error during commit:', putRes.status, errJson)
        ghError = `GitHub error ${putRes.status}: ${errJson.message || putRes.statusText}`
      }
    } catch (ghErr) {
      console.error('Error committing testimonials.json to GitHub:', ghErr)
      ghError = ghErr instanceof Error ? ghErr.message : 'Network error connecting to GitHub'
    }
  }

  return { savedLocally, githubCommitted, error: ghError }
}

/**
 * Saves a compressed WebP review photo both locally and by committing to GitHub
 */
export async function saveReviewPhoto(
  fileName: string,
  buffer: Buffer
): Promise<{ path: string; success: boolean }> {
  const relPath = `/images/testimonials/${fileName}`
  const localDir = path.join(process.cwd(), 'public', 'images', 'testimonials')
  const localFilePath = path.join(localDir, fileName)

  // 1. Try local write
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true })
    }
    fs.writeFileSync(localFilePath, buffer)
  } catch (err) {
    console.warn('Could not write photo to local filesystem (expected on Vercel):', err)
  }

  // 2. Commit to GitHub so the image is deployed and permanently available
  try {
    const { token, owner, repo, branch } = await getGitHubConfig()
    if (token) {
      const gitFilePath = `public/images/testimonials/${fileName}`
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${gitFilePath}`
      const contentBase64 = buffer.toString('base64')

      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
          'User-Agent': 'The-Ship-Inn-Admin'
        },
        body: JSON.stringify({
          message: `chore(testimonials): upload guest review photo ${fileName}`,
          content: contentBase64,
          branch
        })
      })

      if (!putRes.ok) {
        console.error('GitHub API error uploading photo:', putRes.status)
      }
    }
  } catch (err) {
    console.error('Error committing photo to GitHub:', err)
  }

  return { path: relPath, success: true }
}


