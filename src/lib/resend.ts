const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

export function extractUuid(value: string): string {
  const match = value.match(UUID_REGEX)
  return match ? match[0] : ''
}

/**
 * Resolves the Resend API key and valid Audience/Segment UUID.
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

  // Auto-discover valid segment/audience UUID from Resend API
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

      // Prefer a match for rawAudience (if user typed the name e.g. "The Ship Inn") or "Ship Inn", else first item
      const preferred =
        (rawAudience &&
          list.find((item: any) => String(item?.name || '').toLowerCase() === rawAudience.toLowerCase())) ||
        list.find((item: any) => String(item?.name || '').toLowerCase().includes('ship inn')) ||
        list[0]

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
