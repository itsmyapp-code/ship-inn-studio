import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/adminAuth'
import { renderBrandedEmailHtml, type CampaignDraft } from '@/lib/emailTemplates'
import { resolveResendConfig, resolveLocalsSegmentId } from '@/lib/resend'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function fetchAllResendContacts(baseUrl: string, apiKey: string): Promise<any[]> {
  const all: any[] = []
  let after: string | undefined = undefined
  for (let page = 0; page < 15; page++) {
    const url = new URL(baseUrl)
    url.searchParams.set('limit', '100')
    if (after) url.searchParams.set('after', after)
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store'
    })
    if (!res.ok) break
    const json = await res.json()
    const batch = Array.isArray(json?.data) ? json.data : []
    all.push(...batch)
    if (!json?.has_more || batch.length === 0) break
    after = batch[batch.length - 1]?.id
    if (!after) break
  }
  return all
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

  const { apiKey, audienceId } = await resolveResendConfig()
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
  let localsCount = 0

  if (audienceId) {
    try {
      let list = await fetchAllResendContacts(`https://api.resend.com/segments/${audienceId}/contacts`, apiKey)
      if (list.length === 0) {
        list = await fetchAllResendContacts(`https://api.resend.com/audiences/${audienceId}/contacts`, apiKey)
      }
      subscriberCount = list.filter((c: any) => !c.unsubscribed).length
    } catch {
      // ignore
    }
  }

  const localsSegmentId = await resolveLocalsSegmentId(apiKey, false)
  if (localsSegmentId) {
    try {
      let localsList = await fetchAllResendContacts(`https://api.resend.com/segments/${localsSegmentId}/contacts`, apiKey)
      if (localsList.length === 0) {
        localsList = await fetchAllResendContacts(`https://api.resend.com/audiences/${localsSegmentId}/contacts`, apiKey)
      }
      localsCount = localsList.filter((c: any) => !c.unsubscribed).length
    } catch {
      // ignore
    }
  }

  // Also check top-level Contacts in case CSV was imported into general Contacts instead of the segment
  if (subscriberCount === 0) {
    try {
      const list = await fetchAllResendContacts('https://api.resend.com/contacts', apiKey)
      globalContactCount = list.filter((c: any) => !c.unsubscribed).length
    } catch {
      // ignore
    }
  }

  const broadcastsEnabled = process.env.ENABLE_LIVE_BROADCASTS !== 'false'

  return NextResponse.json({
    configured: true,
    hasAudience: Boolean(audienceId),
    hasLocalsSegment: Boolean(localsSegmentId),
    domainVerified: sender.domainVerified,
    domainName: sender.domainName || null,
    fromAddress: sender.from,
    subscriberCount,
    localsCount,
    globalContactCount,
    broadcastsEnabled
  })
}

// POST: Send Test Email OR Live Broadcast via Resend
export async function POST(request: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const { apiKey, audienceId } = await resolveResendConfig()
  if (!apiKey) {
    return NextResponse.json(
      { success: false, error: 'RESEND_API_KEY is not configured in Vercel Environment Variables.' },
      { status: 500 }
    )
  }

  try {
    const body = await request.json()
    const { action, testEmail, draft, customHtml, scheduledAt, audienceTarget = 'all' } = body as {
      action: 'test' | 'broadcast' | 'sync_contacts'
      testEmail?: string
      draft?: CampaignDraft
      customHtml?: string
      scheduledAt?: string
      audienceTarget?: 'all' | 'locals'
    }

    // 0. Sync top-level Resend Contacts into The Ship Inn Segment
    if (action === 'sync_contacts') {
      if (!audienceId) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Could not find a valid Resend Segment/Audience UUID. Please set RESEND_AUDIENCE_ID in Vercel to your Segment UUID (e.g. 417d3ff2-7311-45cc-9a06-17bbb9c69064) and redeploy.'
          },
          { status: 400 }
        )
      }
      const allContacts = await fetchAllResendContacts('https://api.resend.com/contacts', apiKey)
      const contacts = allContacts.filter((c: any) => !c.unsubscribed)

      let synced = 0
      let lastError = ''
      for (const contact of contacts) {
        if (!contact?.id && !contact?.email) continue
        // Resend Segments API: POST /contacts/{id}/segments/{segment_id} (no JSON body)
        let addRes = await fetch(
          `https://api.resend.com/contacts/${encodeURIComponent(contact.id || contact.email)}/segments/${encodeURIComponent(audienceId)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`
            }
          }
        )
        if (!addRes.ok) {
          const segErr = await addRes.text().catch(() => String(addRes.status))
          lastError = `POST /segments (${addRes.status}): ${segErr}`
          // Fallback to legacy audiences endpoint
          addRes = await fetch(`https://api.resend.com/audiences/${encodeURIComponent(audienceId)}/contacts`, {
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
          if (!addRes.ok) {
            const audErr = await addRes.text().catch(() => String(addRes.status))
            lastError += ` | Fallback (${addRes.status}): ${audErr}`
            // Stop immediately on 401/403/422 config error so we don't spam 83 identical errors
            if (addRes.status === 401 || addRes.status === 403 || addRes.status === 422) {
              break
            }
          }
        }
        if (addRes.ok) {
          synced++
        }
        // Stay comfortably within Resend rate limits while finishing in ~30s
        await new Promise((r) => setTimeout(r, 350))
      }

      if (synced === 0) {
        return NextResponse.json(
          {
            success: false,
            synced: 0,
            error: `Synced 0 of ${contacts.length} contacts. Resend API returned: ${lastError || 'Unknown error'}`
          },
          { status: 400 }
        )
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

    // 2. Send Live Broadcast to Audience (live unless explicitly disabled via ENABLE_LIVE_BROADCASTS=false)
    if (action === 'broadcast') {
      if (process.env.ENABLE_LIVE_BROADCASTS === 'false') {
        return NextResponse.json(
          {
            success: false,
            error:
              'Live audience broadcasts are currently paused via environment configuration. You can still send test emails freely.'
          },
          { status: 403 }
        )
      }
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
      let targetAudienceId = audienceId
      let targetLabel = 'All Subscribers'

      if (audienceTarget === 'locals') {
        const localsId = await resolveLocalsSegmentId(apiKey, false)
        if (!localsId) {
          return NextResponse.json(
            { success: false, error: 'No Locals subscribers have signed up yet.' },
            { status: 400 }
          )
        }
        targetAudienceId = localsId
        targetLabel = 'Locals Only'
      }

      if (!targetAudienceId) {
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
          audience_id: targetAudienceId,
          from: sender.from,
          subject: draft.subject.trim(),
          name: `Ship Inn (${targetLabel}) — ${new Date().toISOString().slice(0, 10)}`,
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

      const sendPayload: Record<string, string> = {}
      if (scheduledAt && scheduledAt.trim()) {
        const parsed = new Date(scheduledAt)
        if (isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
          return NextResponse.json(
            { success: false, error: 'Scheduled date & time must be in the future.' },
            { status: 400 }
          )
        }
        sendPayload.scheduled_at = parsed.toISOString()
      }

      const triggerRes = await fetch(`https://api.resend.com/broadcasts/${created.id}/send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(sendPayload)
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
        message: sendPayload.scheduled_at
          ? `Broadcast scheduled in Resend for ${new Date(sendPayload.scheduled_at).toLocaleString('en-GB')}!`
          : 'Live campaign broadcast queued in Resend!'
      })
    }

    return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to send email' }, { status: 500 })
  }
}
