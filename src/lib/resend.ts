const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

export const LOCALS_SEGMENT_NAME = 'The Ship Inn - Locals'

export function extractUuid(value: string): string {
  const match = value.match(UUID_REGEX)
  return match ? match[0] : ''
}

/**
 * Resolves the Resend API key and valid primary Audience/Segment UUID.
 * If RESEND_AUDIENCE_ID in Vercel is missing, a display name, or not a valid UUID,
 * automatically queries Resend's /segments and /audiences APIs to discover the UUID.
 */
export async function resolveResendConfig(): Promise<{
  apiKey: string
  audienceId: string
  audienceName?: string
}> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim()
  if (!apiKey) {
    return { apiKey: '', audienceId: '' }
  }

  const rawAudience = (process.env.RESEND_AUDIENCE_ID || '').trim()
  const envUuid = extractUuid(rawAudience)
  if (envUuid) {
    return { apiKey, audienceId: envUuid }
  }

  // Auto-discover valid segment/audience UUID from Resend API (excluding the Locals sub-segment)
  for (const endpoint of ['https://api.resend.com/segments', 'https://api.resend.com/audiences']) {
    try {
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store'
      })
      if (!res.ok) continue
      const json = await res.json().catch(() => null)
      const list = Array.isArray(json?.data) ? json.data : []
      if (list.length === 0) continue

      const nonLocalList = list.filter(
        (item: any) => !String(item?.name || '').toLowerCase().includes('local')
      )
      const pool = nonLocalList.length > 0 ? nonLocalList : list

      const preferred =
        (rawAudience &&
          pool.find((item: any) => String(item?.name || '').toLowerCase() === rawAudience.toLowerCase())) ||
        pool.find((item: any) => String(item?.name || '').toLowerCase().includes('ship inn')) ||
        pool[0]

      const discoveredId = extractUuid(String(preferred?.id || ''))
      if (discoveredId) {
        return {
          apiKey,
          audienceId: discoveredId,
          audienceName: preferred?.name
        }
      }
    } catch {
      // try next endpoint
    }
  }

  return { apiKey, audienceId: '' }
}

/**
 * Resolves (and optionally auto-creates) the dedicated "The Ship Inn - Locals" Resend Segment/Audience
 * so staff can filter and send short-notice Food & Drink offers strictly to Local residents.
 */
export async function resolveLocalsSegmentId(
  apiKey: string,
  createIfMissing = false
): Promise<string> {
  if (!apiKey) return ''

  const envUuid = extractUuid((process.env.RESEND_LOCALS_SEGMENT_ID || '').trim())
  if (envUuid) return envUuid

  for (const endpoint of ['https://api.resend.com/segments', 'https://api.resend.com/audiences']) {
    try {
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store'
      })
      if (!res.ok) continue
      const json = await res.json().catch(() => null)
      const list = Array.isArray(json?.data) ? json.data : []
      const match = list.find((item: any) => String(item?.name || '').toLowerCase().includes('local'))
      const foundId = extractUuid(String(match?.id || ''))
      if (foundId) return foundId
    } catch {
      // try next endpoint
    }
  }

  if (!createIfMissing) return ''

  // Auto-create the Locals segment/audience in Resend
  for (const endpoint of ['https://api.resend.com/segments', 'https://api.resend.com/audiences']) {
    try {
      const createRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({ name: LOCALS_SEGMENT_NAME })
      })
      if (createRes.ok) {
        const created = await createRes.json().catch(() => null)
        const createdId = extractUuid(String(created?.id || ''))
        if (createdId) return createdId
      }
    } catch {
      // try next endpoint
    }
  }

  return ''
}

/**
 * Adds or updates a contact inside a Resend Segment/Audience.
 */
export async function addContactToResendSegment(
  apiKey: string,
  segmentId: string,
  contact: { email: string; firstName?: string; lastName?: string }
): Promise<boolean> {
  if (!apiKey || !contact.email) return false

  const payload = {
    email: contact.email.trim().toLowerCase(),
    first_name: contact.firstName?.trim() || undefined,
    last_name: contact.lastName?.trim() || undefined,
    unsubscribed: false
  }

  if (segmentId) {
    try {
      const audRes = await fetch(`https://api.resend.com/audiences/${segmentId}/contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(payload)
      })
      if (audRes.ok) return true
    } catch {
      // fallback below
    }
  }

  try {
    const contactRes = await fetch('https://api.resend.com/contacts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    })
    if (contactRes.ok) {
      if (segmentId) {
        const contactData = await contactRes.json().catch(() => null)
        const contactId = contactData?.id
        if (contactId) {
          await fetch(`https://api.resend.com/contacts/${contactId}/segments/${segmentId}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}` }
          }).catch(() => {})
        }
      }
      return true
    }
  } catch {
    // ignore
  }

  return false
}

/**
 * Removes a contact from a specific Resend Segment/Audience (e.g. toggling off Locals).
 */
export async function removeContactFromResendSegment(
  apiKey: string,
  segmentId: string,
  email: string
): Promise<boolean> {
  if (!apiKey || !segmentId || !email) return false
  const normalized = encodeURIComponent(email.trim().toLowerCase())
  try {
    const res = await fetch(`https://api.resend.com/audiences/${segmentId}/contacts/${normalized}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${apiKey}` }
    })
    if (res.ok || res.status === 404) return true
  } catch {
    // ignore
  }
  return false
}

/**
 * Marks a contact as unsubscribed across the primary Resend Audience and Locals segment.
 */
export async function unsubscribeContactInResend(
  apiKey: string,
  primaryAudienceId: string,
  email: string
): Promise<boolean> {
  if (!apiKey || !email) return false
  const cleanEmail = email.trim().toLowerCase()
  const encodedEmail = encodeURIComponent(cleanEmail)
  let ok = false

  const localsSegmentId = await resolveLocalsSegmentId(apiKey, false)
  const audienceIds = [primaryAudienceId, localsSegmentId].filter(Boolean)

  for (const audId of audienceIds) {
    try {
      const patchRes = await fetch(`https://api.resend.com/audiences/${audId}/contacts/${encodedEmail}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({ unsubscribed: true })
      })
      if (patchRes.ok) ok = true
    } catch {
      // ignore
    }
  }

  try {
    const globalRes = await fetch(`https://api.resend.com/contacts/${encodedEmail}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ unsubscribed: true })
    })
    if (globalRes.ok) ok = true
  } catch {
    // ignore
  }

  return ok
}

/**
 * Builds the branded automatic "Thanks for Signing Up" welcome email HTML.
 */
export function buildWelcomeNewsletterEmailHtml(opts: {
  isLocal: boolean
  unsubscribeUrl: string
  firstName?: string
}): string {
  const { isLocal, unsubscribeUrl, firstName } = opts
  const safeName = (firstName || '').trim().replace(/[<>&"']/g, '')
  const greeting = safeName ? `Hello ${safeName},` : 'Hello from Porlock Weir,'

  const localCallout = isLocal
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;margin:18px 0;">
        <tr>
          <td style="padding:14px 18px;font-size:13px;color:#065f46;line-height:1.55;">
            <strong style="font-size:14px;display:block;margin-bottom:4px;">🏡 You’re on our Locals’ List</strong>
            As a local neighbour in Exmoor &amp; West Somerset, you’ll also be first to hear about short-notice midweek food &amp; drink specials, quiet-night offers, and last-minute harbour events.
          </td>
        </tr>
      </table>`
    : ''

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cbd5e1;">
        <tr>
          <td align="center" style="background:#0a192f;padding:30px 24px;border-bottom:4px solid #d97706;">
            <img src="https://www.theshipinnporlockweir.co.uk/icons/ship-inn-email-logo.png" alt="The Ship Inn Porlock Weir" width="78" height="78" style="display:block;border-radius:50%;background:#ffffff;padding:6px;margin:0 auto 12px;" />
            <div style="font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#fcd34d;">THE SHIP INN • PORLOCK WEIR</div>
            <h1 style="margin:6px 0 0;font-family:Georgia,serif;font-size:25px;color:#ffffff;font-weight:bold;">Welcome Aboard</h1>
            <p style="margin:6px 0 0;font-size:13px;color:#cbd5e1;">Thanks for signing up to The Ship Inn, Porlock Weir – Newsletter</p>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 28px 24px;line-height:1.65;font-size:15px;color:#334155;">
            <p style="margin:0 0 14px;">${greeting}</p>
            <p style="margin:0 0 14px;">Thank you for joining <strong>The Ship Inn, Porlock Weir – Newsletter</strong>. You’re all set to receive news straight from our 15th-century thatched harbourside inn — including seasonal Galley menus, Traditional Sunday Roasts, live music nights, and harbour events.</p>
            ${localCallout}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;margin:18px 0;">
              <tr>
                <td style="padding:14px 18px;font-size:13px;color:#78350f;line-height:1.6;">
                  <strong style="color:#0f172a;font-size:14px;display:block;margin-bottom:4px;">What to Expect From Us:</strong>
                  • Fresh seasonal menus &amp; Sunday Roast updates<br />
                  • Live music, Sea Shanties &amp; ShipWreck Festival announcements<br />
                  • Occasional special offers — never spam, and 1-click unsubscribe anytime
                </td>
              </tr>
            </table>
            <p style="margin:16px 0 22px;">We look forward to welcoming you by the roaring fire — or out on the harbour wall with a cold pint of Exmoor ale.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
              <tr>
                <td align="center" style="border-radius:10px;background:#0a192f;">
                  <a href="https://www.theshipinnporlockweir.co.uk/food-drink" style="display:inline-block;padding:12px 22px;color:#fcd34d;text-decoration:none;font-weight:bold;font-size:14px;">View Menus &amp; Ales ↗</a>
                </td>
                <td width="12"></td>
                <td align="center" style="border-radius:10px;background:#d97706;">
                  <a href="https://www.theshipinnporlockweir.co.uk/news-events" style="display:inline-block;padding:12px 22px;color:#0f172a;text-decoration:none;font-weight:bold;font-size:14px;">See What&rsquo;s On ↗</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td align="center" style="background:#f8fafc;padding:18px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.6;">
            <strong style="color:#0f172a;">The Ship Inn, Porlock Weir</strong> • Exmoor National Park, Somerset TA24 8PB<br />
            Tel: 01643 863288 • <a href="https://www.theshipinnporlockweir.co.uk" style="color:#1d4ed8;text-decoration:none;">www.theshipinnporlockweir.co.uk</a><br />
            <span style="font-size:11px;color:#94a3b8;"><a href="https://www.theshipinnporlockweir.co.uk/preferences" style="color:#64748b;text-decoration:underline;">Update your details</a> &bull; <a href="${unsubscribeUrl}" style="color:#64748b;text-decoration:underline;">Unsubscribe in 1 click</a></span>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}
