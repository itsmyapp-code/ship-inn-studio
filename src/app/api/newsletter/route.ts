import { NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rateLimit'
import {
  resolveResendConfig,
  resolveLocalsSegmentId,
  addContactToResendSegment,
  buildWelcomeNewsletterEmailHtml
} from '@/lib/resend'
import { buildUnsubscribeUrl } from '@/lib/unsubscribe'

export async function POST(request: Request) {
  const limited = checkRateLimit(request, 'newsletter', 5, 15 * 60 * 1000)
  if (limited) return limited

  const body = await request.json().catch(() => null)

  // Honeypot anti-spam check
  if (body?.website || body?.company) {
    return NextResponse.json({ success: true })
  }

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const firstName = typeof body?.firstName === 'string' ? body.firstName.trim().slice(0, 60) : ''
  const isLocal = Boolean(body?.isLocal)

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Valid email address required' }, { status: 400 })
  }

  const mailerLiteKey = (process.env.MAILERLITE_API_KEY || '').trim()
  const { apiKey: resendKey, audienceId: resendAudienceId } = await resolveResendConfig()

  if (!mailerLiteKey && !resendKey) {
    console.error('Neither MAILERLITE_API_KEY nor RESEND_API_KEY is configured.')
    return NextResponse.json({ error: 'Newsletter service is not configured' }, { status: 500 })
  }

  let mailerLiteOk = false
  let resendOk = false
  let addedToLocals = false
  let welcomeEmailSent = false

  // 1. Sync to MailerLite (if still configured)
  if (mailerLiteKey) {
    try {
      const res = await fetch('https://connect.mailerlite.com/api/subscribers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mailerLiteKey}`
        },
        body: JSON.stringify({ email })
      })
      if (res.ok) mailerLiteOk = true
    } catch (err) {
      console.error('Failed to contact MailerLite:', err)
    }
  }

  // 2. Sync to Resend Primary Audience + Optional Locals Segment + Send Branded Welcome Email
  if (resendKey) {
    try {
      resendOk = await addContactToResendSegment(resendKey, resendAudienceId, {
        email,
        firstName: firstName || undefined
      })

      if (isLocal) {
        const localsSegmentId = await resolveLocalsSegmentId(resendKey, true)
        if (localsSegmentId) {
          addedToLocals = await addContactToResendSegment(resendKey, localsSegmentId, {
            email,
            firstName: firstName || undefined
          })
        }
      }

      // Send automatic branded "Thanks for Signing Up" email
      const unsubscribeUrl = buildUnsubscribeUrl(email)
      const html = buildWelcomeNewsletterEmailHtml({ isLocal, unsubscribeUrl, firstName })
      const fromAddress =
        process.env.RESEND_FROM_EMAIL || 'The Ship Inn Porlock Weir <hello@theshipinnporlockweir.co.uk>'

      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [email],
          reply_to: 'hello@theshipinnporlockweir.co.uk',
          subject: isLocal
            ? 'Welcome aboard The Ship Inn Locals’ List'
            : 'Welcome to The Ship Inn, Porlock Weir – Newsletter',
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
          },
          html
        })
      })
      if (emailRes.ok) {
        welcomeEmailSent = true
      } else {
        console.error('Welcome email send error:', emailRes.status, await emailRes.text().catch(() => ''))
      }
    } catch (err) {
      console.error('Failed to contact Resend:', err)
    }
  }

  if (!mailerLiteOk && !resendOk) {
    return NextResponse.json({ error: 'Failed to register newsletter subscription' }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    isLocal,
    addedToLocals,
    welcomeEmailSent
  })
}
