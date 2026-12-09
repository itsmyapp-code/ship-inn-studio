import { Testimonial } from './testimonials-types'

interface TripAdvisorReview {
  id?: number
  lang?: string
  published_date?: string
  rating?: number
  title?: string
  text?: string
  travel_date?: string
  trip_type?: string
  user?: {
    username?: string
    user_location?: {
      name?: string
    }
  }
}

interface TripAdvisorReviewsResponse {
  data?: TripAdvisorReview[]
}

function formatTravelDate(raw?: string): string | undefined {
  if (!raw) return undefined
  const d = new Date(raw)
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  }
  return raw
}

/**
 * Fetches live TripAdvisor Reviews via official TripAdvisor Content API (v1),
 * cached for 24 hours (~30 calls/month vs 5,000/month free Terra Discover tier).
 * Gracefully returns [] if TRIPADVISOR_API_KEY is not configured.
 */
export async function fetchTripAdvisorReviews(): Promise<Testimonial[]> {
  const apiKey = (process.env.TRIPADVISOR_API_KEY || '').trim()
  const locationId = (process.env.TRIPADVISOR_LOCATION_ID || '1956324').trim()

  if (!apiKey || !locationId) {
    return []
  }

  try {
    const url = `https://api.content.tripadvisor.com/api/v1/location/${encodeURIComponent(locationId)}/reviews?key=${encodeURIComponent(apiKey)}&language=en&limit=5`
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Referer: 'https://www.theshipinnporlockweir.co.uk'
      },
      next: { revalidate: 86400 }
    })

    if (!res.ok) {
      console.error('TripAdvisor Content API error:', res.status, await res.text().catch(() => ''))
      return []
    }

    const json = (await res.json()) as TripAdvisorReviewsResponse
    const rawReviews = Array.isArray(json.data) ? json.data : []

    return rawReviews
      .filter((r) => Number(r.rating || 0) >= 4 && (r.text || '').trim().length >= 20)
      .map((r, idx) => {
        const body = (r.text || '').trim()
        const author = (r.user?.username || 'TripAdvisor Guest').trim()
        const location = r.user?.user_location?.name?.trim() || undefined
        const publishedIso = r.published_date || new Date().toISOString()
        const stayDate = formatTravelDate(r.travel_date || r.published_date)

        return {
          id: `ta-api-${r.id || idx}`,
          name: author,
          location,
          rating: Number(r.rating) || 5,
          stayType: 'Dine',
          stayOrVisitDate: stayDate,
          visitDate: stayDate,
          title: (r.title || 'TripAdvisor Guest Review').trim(),
          content: body,
          reviewText: body,
          photos: [],
          source: 'tripadvisor',
          status: 'published',
          createdAt: publishedIso,
          publishedAt: publishedIso,
          verified: true,
          verifiedStay: true,
          featured: Number(r.rating) === 5
        }
      })
  } catch (err) {
    console.error('Failed to fetch TripAdvisor Content API reviews:', err)
    return []
  }
}
