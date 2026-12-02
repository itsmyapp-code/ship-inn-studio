import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/adminAuth'
import { renderBrandedEmailHtml, type CampaignDraft } from '@/lib/emailTemplates'

export const dynamic = 'force-dynamic'

function getResendConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim()
  const audienceId = (process.env.RESEND_AUDIENCE_ID || '').trim()
  return { apiKey, audienceId }
}

async function getSenderInfo(apiKey: string): Promise<{ from: string; domainVerified: boolean; domainName?: string }> {
  try {
    const res = await fetch('https://api.resend.com/domains', {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store'
    })
    if (res.ok) {
      const json = await res.json()
      const domains = Array.isArray(json?.data) ? json.data : []
      const verified = domains.find((d: any) => d.status === 'verified')
      if (verified?.name) {
        return {
          from: `The Ship Inn Porlock Weir <hello@${verified.name}>`,
          domainVerified: true,
          domainName: verified.name
        }
      }
    }
  } catch {
    // Fallback to onboarding sender
  }
  return {
    from: 'The Ship Inn Porlock Weir <onboarding@resend.dev>',
    domainVerified: false
  }
}

// GET: Fetch Resend connection status, verified domain info & live subscriber count
export async function GET() {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const { apiKey, audienceId } = getResendConfig()
  if (!apiKey) {
    return NextResponse.json({
      configured: false,
      domainVerified: false,
      subscriberCount: 0,
      fromAddress: 'Not configured'
    })
  }

  const sender = await getSenderInfo(apiKey)
  let subscriberCount = 0
  let globalContactCount = 0

  if (audienceId) {
    try {
      const cRes = await fetch(`https://api.resend.com/audiences/${audienceId}/contacts`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store'
      })
      if (cRes.ok) {
        const cJson = await cRes.json()
        const list = Array.isArray(cJson?.data) ? cJson.data : []
        subscriberCount = list.filter((c: any) => !c.unsubscribed).length
      }
    } catch {
      // ignore
    }
  }

  // Also check top-level Contacts in case CSV was imported into general Contacts instead of the segment
  if (subscriberCount === 0) {
    try {
      const gRes = await fetch('https://api.resend.com/contacts', {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store'
      })
      if (gRes.ok) {
        const gJson = await gRes.json()
        const list = Array.isArray(gJson?.data) ? gJson.data : []
        globalContactCount = list.filter((c: any) => !c.unsubscribed).length
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json({
    configured: true,
    hasAudience: Boolean(audienceId),
    domainVerified: sender.domainVerified,
    domainName: sender.domainName || null,
    fromAddress: sender.from,
    subscriberCount,
    globalContactCount
  })
}

// POST: Send Test Email OR Live Broadcast via Resend
export async function POST(request: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const { apiKey, audienceId } = getResendConfig()
  if (!apiKey) {
    return NextResponse.json(
      { success: false, error: 'RESEND_API_KEY is not configured in Vercel Environment Variables.' },
      { status: 500 }
    )
  }

  try {
    const body = await request.json()
    const { action, testEmail, draft, customHtml } = body as {
      action: 'test' | 'broadcast' | 'sync_contacts'
      testEmail?: string
      draft?: CampaignDraft
      customHtml?: string
    }

    // 0. Sync top-level Resend Contacts into The Ship Inn Segment
    if (action === 'sync_contacts') {
      if (!audienceId) {
        return NextResponse.json({ success: false, error: 'RESEND_AUDIENCE_ID is not set in Vercel.' }, { status: 400 })
      }
      const gRes = await fetch('https://api.resend.com/contacts', {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store'
      })
      if (!gRes.ok) {
        return NextResponse.json({ success: false, error: 'Could not read Resend Contacts.' }, { status: gRes.status })
      }
      const gJson = await gRes.json()
      const contacts = Array.isArray(gJson?.data) ? gJson.data.filter((c: any) => !c.unsubscribed) : []

      let synced = 0
      for (const contact of contacts) {
        if (!contact?.email) continue
        const addRes = await fetch(`https://api.resend.com/audiences/${audienceId}/contacts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: contact.email,
            first_name: contact.first_name || undefined,
            last_name: contact.last_name || undefined,
            unsubscribed: false
          })
        })
        if (addRes.ok) synced++
        // Gentle throttle to stay comfortably within Resend API rate limits
        await new Promise((r) => setTimeout(r, 120))
      }

      return NextResponse.json({
        success: true,
        synced,
        message: `Synced ${synced} of ${contacts.length} contacts into The Ship Inn segment!`
      })
    }

    if (!draft?.subject?.trim()) {
      return NextResponse.json({ success: false, error: 'Email subject line is required.' }, { status: 400 })
    }

    const sender = await getSenderInfo(apiKey)

    // 1. Send Test Email to a single recipient
    if (action === 'test') {
      const recipient = (testEmail || '').trim()
      if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
        return NextResponse.json({ success: false, error: 'Please enter a valid test email address.' }, { status: 400 })
      }

      const html = customHtml?.trim() ? customHtml : renderBrandedEmailHtml(draft, false)

      const sendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: sender.from,
          to: [recipient],
          subject: `[TEST] ${draft.subject.trim()}`,
          html
        })
      })

      const sendData = await sendRes.json()
      if (!sendRes.ok) {
        return NextResponse.json(
          {
            success: false,
            error:
              sendData?.message ||
              'Resend rejected the test email. Note: before verifying your domain in Resend, test emails can only be sent to your Resend account email address.'
          },
          { status: sendRes.status }
        )
      }

      return NextResponse.json({
        success: true,
        id: sendData.id,
        message: `Test email sent to ${recipient} from ${sender.from}!`
      })
    }

    // 2. Send Live Broadcast to Audience (requires verified domain + audienceId)
    if (action === 'broadcast') {
      if (!sender.domainVerified) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Please verify theshipinnporlockweir.co.uk under Resend → Domains before broadcasting to all subscribers.'
          },
          { status: 400 }
        )
      }
      if (!audienceId) {
        return NextResponse.json(
          { success: false, error: 'RESEND_AUDIENCE_ID is not configured in Vercel.' },
          { status: 400 }
        )
      }

      const html = customHtml?.trim() ? customHtml : renderBrandedEmailHtml(draft, true)

      const createRes = await fetch('https://api.resend.com/broadcasts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          audience_id: audienceId,
          from: sender.from,
          subject: draft.subject.trim(),
          name: `Ship Inn Campaign — ${new Date().toISOString().slice(0, 10)}`,
          html
        })
      })

      const created = await createRes.json()
      if (!createRes.ok || !created?.id) {
        return NextResponse.json(
          { success: false, error: created?.message || 'Failed to create Resend broadcast.' },
          { status: createRes.status }
        )
      }

      const triggerRes = await fetch(`https://api.resend.com/broadcasts/${created.id}/send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({})
      })

      const triggered = await triggerRes.json()
      if (!triggerRes.ok) {
        return NextResponse.json(
          { success: false, error: triggered?.message || 'Broadcast created but failed to send.' },
          { status: triggerRes.status }
        )
      }

      return NextResponse.json({
        success: true,
        id: created.id,
        message: 'Live campaign broadcast queued in Resend!'
      })
    }

    return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to send email' }, { status: 500 })
  }
}
