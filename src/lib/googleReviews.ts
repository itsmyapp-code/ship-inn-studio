import { Testimonial } from './testimonials-types'

export interface GoogleReviewsSummary {
  rating?: number
  userRatingCount?: number
  reviews: Testimonial[]
}

interface GooglePlaceReview {
  name?: string
  relativePublishTimeDescription?: string
  rating?: number
  text?: { text?: string; languageCode?: string }
  originalText?: { text?: string; languageCode?: string }
  authorAttribution?: {
    displayName?: string
    uri?: string
    photoUri?: string
  }
  publishTime?: string
}

interface GooglePlaceResponse {
  rating?: number
  userRatingCount?: number
  reviews?: GooglePlaceReview[]
}

function formatMonthYear(iso?: string, fallback?: string): string | undefined {
  if (iso) {
    const d = new Date(iso)
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    }
  }
  return fallback || undefined
}

function extractShortTitle(text: string): string {
  const firstSentence = text
    .split(/(?<=[.!?])\s+/)[0]
    ?.replace(/[.!?]+$/, '')
    .trim()
  if (firstSentence && firstSentence.length >= 6 && firstSentence.length <= 64) {
    return firstSentence
  }
  return 'Google Guest Review'
}

/**
 * Fetches live Google Reviews via Google Places API (New), cached for 24 hours
 * (~30 requests/month = £0/month within Google's free tier).
 * Gracefully returns an empty list if env vars are missing or unavailable.
 */
export async function fetchGooglePlaceReviews(): Promise<GoogleReviewsSummary> {
  const apiKey = (process.env.GOOGLE_PLACES_API_KEY || '').trim()
  const placeId = (process.env.GOOGLE_PLACE_ID || '').trim()

  if (!apiKey || !placeId) {
    return { reviews: [] }
  }

  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'rating,userRatingCount,reviews'
      },
      next: { revalidate: 86400 }
    })

    if (!res.ok) {
      console.error('Google Places API error:', res.status, await res.text().catch(() => ''))
      return { reviews: [] }
    }

    const data = (await res.json()) as GooglePlaceResponse
    const rawReviews = Array.isArray(data.reviews) ? data.reviews : []

    const mapped: Testimonial[] = rawReviews
      .filter((r) => {
        const score = Number(r.rating || 0)
        const body = (r.text?.text || r.originalText?.text || '').trim()
        return score >= 4 && body.length >= 20
      })
      .map((r, idx) => {
        const body = (r.text?.text || r.originalText?.text || '').trim()
        const author = (r.authorAttribution?.displayName || 'Google Guest').trim()
        const publishIso = r.publishTime || new Date().toISOString()
        const stayDate = formatMonthYear(r.publishTime, r.relativePublishTimeDescription)
        const idHash = (r.name || `${author}-${idx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(-24)

        return {
          id: `google-${idHash}`,
          name: author,
          rating: Number(r.rating) || 5,
          stayType: 'Dine',
          stayOrVisitDate: stayDate,
          visitDate: stayDate,
          title: extractShortTitle(body),
          content: body,
          reviewText: body,
          photos: [],
          source: 'google',
          status: 'published',
          createdAt: publishIso,
          publishedAt: publishIso,
          verified: true,
          verifiedStay: true,
          featured: Number(r.rating) === 5
        }
      })

    return {
      rating: typeof data.rating === 'number' ? data.rating : undefined,
      userRatingCount: typeof data.userRatingCount === 'number' ? data.userRatingCount : undefined,
      reviews: mapped
    }
  } catch (err) {
    console.error('Failed to fetch Google Places reviews:', err)
    return { reviews: [] }
  }
}
