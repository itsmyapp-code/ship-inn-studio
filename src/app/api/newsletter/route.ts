import { NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rateLimit'
import { resolveResendConfig } from '@/lib/resend'

export async function POST(request: Request) {
  const limited = checkRateLimit(request, 'newsletter', 5, 15 * 60 * 1000)
  if (limited) return limited

  const body = await request.json().catch(() => null)

  // Honeypot anti-spam check
  if (body?.website || body?.company) {
    return NextResponse.json({ success: true })
  }

  const email = typeof body?.email === 'string' ? body.email.trim() : ''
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

  // 1. Sync to MailerLite (if configured)
  if (mailerLiteKey) {
    try {
      const res = await fetch('https://connect.mailerlite.com/api/subscribers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mailerLiteKey}`,
        },
        body: JSON.stringify({ email }),
      })
      if (res.ok) {
        mailerLiteOk = true
      } else {
        console.error('MailerLite subscribe error:', res.status, await res.text())
      }
    } catch (err) {
      console.error('Failed to contact MailerLite:', err)
    }
  }

  // 2. Sync to Resend Audience / Segment (if configured)
  if (resendKey) {
    try {
      let addedToSegment = false

      if (resendAudienceId) {
        const audRes = await fetch(`https://api.resend.com/audiences/${resendAudienceId}/contacts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({ email, unsubscribed: false }),
        })
        if (audRes.ok) {
          resendOk = true
          addedToSegment = true
        } else {
          console.error('Resend audience subscribe fallback:', audRes.status, await audRes.text())
        }
      }

      if (!addedToSegment) {
        const contactRes = await fetch('https://api.resend.com/contacts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({ email, unsubscribed: false }),
        })

        if (contactRes.ok) {
          resendOk = true
          const contactData = await contactRes.json().catch(() => null)
          const contactId = contactData?.id
          if (contactId && resendAudienceId) {
            await fetch(`https://api.resend.com/contacts/${contactId}/segments/${resendAudienceId}`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${resendKey}` },
            }).catch((e) => console.error('Resend segment link error:', e))
          }
        } else {
          console.error('Resend contact subscribe error:', contactRes.status, await contactRes.text())
        }
      }
    } catch (err) {
      console.error('Failed to contact Resend:', err)
    }
  }

  if (!mailerLiteOk && !resendOk) {
    return NextResponse.json({ error: 'Failed to register newsletter subscription' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
