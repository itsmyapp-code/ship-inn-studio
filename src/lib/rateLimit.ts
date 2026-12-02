import { NextResponse } from 'next/server'

interface RateEntry {
  timestamps: number[]
}

const buckets = new Map<string, RateEntry>()

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  const realIp = request.headers.get('x-real-ip')
  if (realIp) return realIp.trim()
  return 'unknown'
}

/**
 * Sliding-window per-IP rate limiter for API routes.
 * Returns a 429 NextResponse if limit exceeded, or null if allowed.
 */
export function checkRateLimit(
  request: Request,
  bucketName: string,
  maxRequests: number,
  windowMs: number
): NextResponse | null {
  const ip = getClientIp(request)
  const key = `${bucketName}:${ip}`
  const now = Date.now()
  const cutoff = now - windowMs

  const entry = buckets.get(key) || { timestamps: [] }
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff)

  if (entry.timestamps.length >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.timestamps[0] + windowMs - now) / 1000))
    return NextResponse.json(
      {
        success: false,
        error: 'Too many requests. Please wait a few minutes and try again.'
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfterSec)
        }
      }
    )
  }

  entry.timestamps.push(now)
  buckets.set(key, entry)

  // Periodic lightweight cleanup to prevent unbounded memory growth
  if (buckets.size > 2000) {
    for (const [k, v] of buckets.entries()) {
      const fresh = v.timestamps.filter((t) => t > cutoff)
      if (fresh.length === 0) buckets.delete(k)
      else v.timestamps = fresh
    }
  }

  return null
}
