import { NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rateLimit'
import {
  resolveResendConfig,
  resolveLocalsSegmentId,
  addContactToResendSegment,
  removeContactFromResendSegment,
  unsubscribeContactInResend
} from '@/lib/resend'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const limited = checkRateLimit(request, 'newsletter-preferences', 10, 15 * 60 * 1000)
  if (limited) return limited

  const body = await request.json().catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  // Honeypot anti-spam
  if (body.website || body.company) {
    return NextResponse.json({ success: true })
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const firstName = typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 60) : ''
  const action = body.action === 'unsubscribe' ? 'unsubscribe' : 'update'
  const isLocal = Boolean(body.isLocal)

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }

  const { apiKey, audienceId } = await resolveResendConfig()
  if (!apiKey) {
    return NextResponse.json({ error: 'Newsletter service is currently unavailable.' }, { status: 500 })
  }

  try {
    if (action === 'unsubscribe') {
      await unsubscribeContactInResend(apiKey, audienceId, email)
      return NextResponse.json({
        success: true,
        action: 'unsubscribe',
        message: 'You have been unsubscribed from future emails from The Ship Inn, Porlock Weir.'
      })
    }

    // Update contact in primary Resend Audience (adds or updates first_name & sets unsubscribed: false)
    const updatedPrimary = await addContactToResendSegment(apiKey, audienceId, {
      email,
      firstName: firstName || undefined
    })

    // Sync Locals segment membership
    if (isLocal) {
      const localsSegmentId = await resolveLocalsSegmentId(apiKey, true)
      if (localsSegmentId) {
        await addContactToResendSegment(apiKey, localsSegmentId, {
          email,
          firstName: firstName || undefined
        })
      }
    } else {
      const localsSegmentId = await resolveLocalsSegmentId(apiKey, false)
      if (localsSegmentId) {
        await removeContactFromResendSegment(apiKey, localsSegmentId, email)
      }
    }

    if (!updatedPrimary) {
      return NextResponse.json(
        { error: 'We could not update your preferences right now. Please try again in a moment.' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      action: 'update',
      isLocal,
      firstName,
      message: isLocal
        ? 'Your details have been saved and you are now on our Locals List for short-notice Food and Drink offers.'
        : 'Your details and newsletter preferences have been saved.'
    })
  } catch (err) {
    console.error('Preferences update error:', err)
    return NextResponse.json(
      { error: 'Something went wrong saving your preferences. Please try again.' },
      { status: 500 }
    )
  }
}
