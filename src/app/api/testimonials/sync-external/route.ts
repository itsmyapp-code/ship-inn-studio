import { NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/adminAuth'
import { readTestimonials, writeTestimonials, Testimonial } from '@/lib/testimonials'
import { fetchGooglePlaceReviews } from '@/lib/googleReviews'
import { fetchTripAdvisorReviews } from '@/lib/tripadvisorReviews'

export const dynamic = 'force-dynamic'

function makeDedupKey(t: { name?: string; reviewText?: string; content?: string }): string {
  const author = (t.name || '').toLowerCase().trim()
  const snippet = (t.reviewText || t.content || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)
  return `${author}::${snippet}`
}

// POST /api/testimonials/sync-external
// Pulls latest Google & TripAdvisor reviews and adds any unseen ones into `pending` moderation queue
export async function POST() {
  const authed = await isAdminAuthenticated()
  if (!authed) {
    return NextResponse.json({ success: false, error: 'Admin authentication required.' }, { status: 401 })
  }

  try {
    const [existing, googleSummary, tripAdvisorReviews] = await Promise.all([
      readTestimonials(),
      fetchGooglePlaceReviews(),
      fetchTripAdvisorReviews()
    ])

    const seenIds = new Set(existing.map((t) => t.id))
    const seenKeys = new Set(existing.map((t) => makeDedupKey(t)))

    const incoming: Testimonial[] = []
    let googleAdded = 0
    let tripAdvisorAdded = 0
    let skipped = 0

    const consider = (rev: Testimonial) => {
      const key = makeDedupKey(rev)
      if (seenIds.has(rev.id) || seenKeys.has(key)) {
        skipped++
        return
      }
      seenIds.add(rev.id)
      seenKeys.add(key)
      incoming.push({
        ...rev,
        status: 'pending' // Always enters Pending Approval — never auto-publishes!
      })
      if (rev.source === 'google') googleAdded++
      if (rev.source === 'tripadvisor') tripAdvisorAdded++
    }

    googleSummary.reviews.forEach(consider)
    tripAdvisorReviews.forEach(consider)

    if (incoming.length > 0) {
      const updated = [...incoming, ...existing]
      const syncRes = await writeTestimonials(
        updated,
        `feat(testimonials): import ${incoming.length} pending Google/TripAdvisor review(s) for moderation`
      )
      if (!syncRes.savedLocally && !syncRes.githubCommitted) {
        return NextResponse.json(
          {
            success: false,
            error:
              syncRes.error ||
              'Found new reviews, but could not save them to GitHub. Check Setup Sync in the top bar.'
          },
          { status: 500 }
        )
      }
    }

    return NextResponse.json({
      success: true,
      added: incoming.length,
      googleAdded,
      tripAdvisorAdded,
      skipped,
      googleFound: googleSummary.reviews.length,
      tripAdvisorFound: tripAdvisorReviews.length
    })
  } catch (err) {
    console.error('Error in POST /api/testimonials/sync-external:', err)
    return NextResponse.json(
      { success: false, error: 'Failed to sync Google & TripAdvisor reviews.' },
      { status: 500 }
    )
  }
}
