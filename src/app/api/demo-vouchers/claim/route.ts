import { NextResponse } from 'next/server'
import { list, put } from '@vercel/blob'
import { resolveResendConfig } from '@/lib/resend'

export const dynamic = 'force-dynamic'

const BLOB_KEY = 'demo-promo-claims.json'

export interface ClaimedPromoVoucher {
  code: string
  campaignSlug: string
  campaignName: string
  email: string
  amount: number
  maxRedemptions: number
  claimedAt: string
  claimedDateIso: string
  expiresAt: string
  expiresDateIso: string
  redeemed: boolean
  redeemedAt?: string
  redeemedDateIso?: string
  redeemedDepartment?: 'Food & Drink' | 'Drink Only' | 'Accommodation'
  redeemedRef?: string
}

function getBlobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN
  const keys = Object.keys(process.env).filter(
    (k) => k.toUpperCase().includes('BLOB') || k.toUpperCase().includes('STORAGE')
  )
  const tokenKey = keys.find((k) => k.includes('TOKEN') || k.includes('READ_WRITE'))
  return tokenKey ? process.env[tokenKey] : undefined
}

function formatDateUk(iso: string): string {
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

function formatNowUk(): string {
  const d = new Date()
  return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

function generateUniquePromoCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const pick = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return `PROMO-${pick(4)}-${pick(4)}`
}

async function readClaims(): Promise<ClaimedPromoVoucher[]> {
  const token = getBlobToken()
  if (!token) return []
  try {
    const { blobs } = await list({ prefix: BLOB_KEY, token })
    const found = blobs.find((b) => b.pathname === BLOB_KEY)
    if (!found?.url) return []
    const res = await fetch(`${found.url}?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

async function saveClaims(claims: ClaimedPromoVoucher[]): Promise<void> {
  const token = getBlobToken()
  if (!token) return
  await put(BLOB_KEY, JSON.stringify(claims, null, 2), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    token
  })
}

async function isEmailSubscribedInResend(email: string): Promise<{ subscribed: boolean; checked: boolean }> {
  const { apiKey } = await resolveResendConfig()
  if (!apiKey) return { subscribed: true, checked: false }

  const target = email.trim().toLowerCase()
  let after: string | undefined = undefined
  try {
    for (let page = 0; page < 15; page++) {
      const url = new URL('https://api.resend.com/contacts')
      url.searchParams.set('limit', '100')
      if (after) url.searchParams.set('after', after)
      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store'
      })
      if (!res.ok) break
      const json = await res.json()
      const batch = Array.isArray(json?.data) ? json.data : []
      const match = batch.find((c: any) => String(c?.email || '').trim().toLowerCase() === target && !c?.unsubscribed)
      if (match) return { subscribed: true, checked: true }
      if (!json?.has_more || batch.length === 0) break
      after = batch[batch.length - 1]?.id
      if (!after) break
    }
    return { subscribed: false, checked: true }
  } catch {
    return { subscribed: true, checked: false }
  }
}

// GET: List all claimed 1-use promo vouchers (for Bar Admin sync)
export async function GET() {
  const claims = await readClaims()
  return NextResponse.json({ success: true, claims })
}

// POST: Claim a strictly 1-use-per-subscriber promo voucher
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email = String(body?.email || '').trim().toLowerCase()
    const campaignSlug = String(body?.campaignSlug || 'christmas-2026')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
    const campaignName = String(body?.campaignName || 'Christmas Warm-Up 2026').trim()
    const amount = Math.max(1, Math.min(100, Number(body?.amount) || 5))
    const maxRedemptions = Math.max(1, Math.min(1000, Number(body?.maxRedemptions) || 50))
    const expiresDateIso = /^\d{4}-\d{2}-\d{2}$/.test(String(body?.expiresDateIso || ''))
      ? String(body.expiresDateIso)
      : '2027-02-28'

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const today = new Date().toISOString().slice(0, 10)
    if (expiresDateIso < today) {
      return NextResponse.json(
        { success: false, error: `Sorry — this campaign expired on ${formatDateUk(expiresDateIso)}.` },
        { status: 400 }
      )
    }

    // 1. Verify email is an active Ship Inn subscriber in Resend
    const subCheck = await isEmailSubscribedInResend(email)
    if (subCheck.checked && !subCheck.subscribed) {
      return NextResponse.json(
        {
          success: false,
          error:
            'We could not find that email on The Ship Inn mailing list. Please use the exact email address that received this offer (or sign up on the homepage first!).'
        },
        { status: 403 }
      )
    }

    // 2. Check existing claims for this campaign (Strictly 1 per email!)
    const claims = await readClaims()
    const existing = claims.find((c) => c.campaignSlug === campaignSlug && c.email === email)
    if (existing) {
      return NextResponse.json({
        success: true,
        alreadyClaimed: true,
        voucher: existing,
        message: existing.redeemed
          ? `This personal voucher (${existing.code}) was already redeemed on ${existing.redeemedAt}.`
          : `Welcome back! Here is your existing personal QR voucher (${existing.code}).`
      })
    }

    // 3. Enforce Campaign Cap (e.g. First 50 Subscribers Only)
    const campaignClaimsCount = claims.filter((c) => c.campaignSlug === campaignSlug).length
    if (campaignClaimsCount >= maxRedemptions) {
      return NextResponse.json(
        {
          success: false,
          error: `Sorry — all ${maxRedemptions} vouchers for "${campaignName}" have already been claimed!`
        },
        { status: 400 }
      )
    }

    // 4. Issue unique 1-time code tied to this subscriber
    const newVoucher: ClaimedPromoVoucher = {
      code: generateUniquePromoCode(),
      campaignSlug,
      campaignName,
      email,
      amount,
      maxRedemptions,
      claimedAt: formatNowUk(),
      claimedDateIso: today,
      expiresAt: formatDateUk(expiresDateIso),
      expiresDateIso,
      redeemed: false
    }

    await saveClaims([newVoucher, ...claims])

    // 5. Email the personal single-use QR voucher straight back to the subscriber via Resend
    let emailed = false
    try {
      const { apiKey } = await resolveResendConfig()
      if (apiKey) {
        const qrImgUrl = `https://www.theshipinnporlockweir.co.uk/api/demo-vouchers/qr?code=${encodeURIComponent(newVoucher.code)}`
        const voucherEmailHtml = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:Georgia, 'Times New Roman', serif; color:#1e293b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f9; padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px; width:100%; background-color:#ffffff; border-radius:16px; overflow:hidden; border:2px solid #d97706;">
          <tr>
            <td align="center" style="background-color:#0a192f; padding:26px 24px; border-bottom:4px solid #d97706;">
              <img src="https://www.theshipinnporlockweir.co.uk/icons/ship-inn-email-logo.png" alt="The Ship Inn" width="66" height="66" style="display:block; margin:0 auto 10px auto; background:#ffffff; border-radius:50%; padding:5px;" />
              <p style="margin:0 0 6px 0; font-family:Arial, Helvetica, sans-serif; font-size:10px; font-weight:bold; letter-spacing:2px; text-transform:uppercase; color:#fcd34d;">
                ${campaignName.replace(/</g, '&lt;')}
              </p>
              <h1 style="margin:0; font-family:Georgia, serif; font-size:26px; color:#ffffff;">
                Your Personal &pound;${amount.toFixed(2)} Voucher
              </h1>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:26px 24px; background-color:#FAF6E9;">
              <p style="margin:0 0 14px 0; font-family:Arial, Helvetica, sans-serif; font-size:13px; color:#334155; line-height:1.5;">
                Keep this email handy and show the QR code below at the bar at <strong>The Ship Inn, Porlock Weir</strong> to redeem your <strong>&pound;${amount.toFixed(2)}</strong> offer!
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff; border:2px solid #cbd5e1; border-radius:12px; margin:0 auto 14px auto;">
                <tr>
                  <td align="center" style="padding:14px;">
                    <img src="${qrImgUrl}" alt="Personal QR Code ${newVoucher.code}" width="180" height="180" style="display:block; width:180px; height:180px;" />
                    <p style="margin:8px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:10px; font-weight:bold; color:#0a192f; letter-spacing:1px;">
                      SHOW AT BAR TO SCAN
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 6px 0; font-family:monospace; font-size:18px; font-weight:bold; color:#0a192f;">
                ${newVoucher.code}
              </p>
              <p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:11px; color:#64748b;">
                Strictly 1-use personal voucher for ${email} &bull; Valid until <strong>${newVoucher.expiresAt}</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td align="center" style="background-color:#0a192f; padding:16px 20px; font-family:Arial, Helvetica, sans-serif; font-size:11px; color:#94a3b8;">
              The Ship Inn, Porlock Weir, TA24 8PB &nbsp;|&nbsp; Tel: 01643 863288 &nbsp;|&nbsp;
              <a href="https://www.theshipinnporlockweir.co.uk" style="color:#fcd34d; text-decoration:none;">www.theshipinnporlockweir.co.uk</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

        const sendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'The Ship Inn Porlock Weir <hello@theshipinnporlockweir.co.uk>',
            to: [email],
            subject: `Your Personal £${amount.toFixed(2)} Voucher for The Ship Inn (${newVoucher.code})`,
            html: voucherEmailHtml
          })
        })
        if (sendRes.ok) emailed = true
      }
    } catch (mailErr) {
      console.error('Failed to email claimed promo voucher:', mailErr)
    }

    return NextResponse.json({
      success: true,
      alreadyClaimed: false,
      emailed,
      voucher: newVoucher,
      claimsUsed: campaignClaimsCount + 1,
      message: emailed
        ? `Your personal £${amount.toFixed(2)} voucher (${newVoucher.code}) is ready — and we've emailed a copy straight to ${email}!`
        : `Your personal £${amount.toFixed(2)} voucher (${newVoucher.code}) is ready! Show this QR code at the bar.`
    })
  } catch (err: any) {
    console.error('Promo claim error:', err)
    return NextResponse.json({ success: false, error: err?.message || 'Failed to claim voucher.' }, { status: 500 })
  }
}

// PATCH: Mark a claimed 1-use promo voucher as permanently REDEEMED at the bar
export async function PATCH(request: Request) {
  try {
    const body = await request.json()
    const code = String(body?.code || '').trim().toUpperCase()
    const department = (body?.department || 'Food & Drink') as 'Food & Drink' | 'Drink Only' | 'Accommodation'
    const ref = String(body?.ref || '').trim()

    const claims = await readClaims()
    const idx = claims.findIndex((c) => c.code.toUpperCase() === code)
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'Claimed promo voucher not found.' }, { status: 404 })
    }
    if (claims[idx].redeemed) {
      return NextResponse.json(
        {
          success: false,
          error: `⛔ ALREADY REDEEMED on ${claims[idx].redeemedAt} (${claims[idx].redeemedDepartment}).`
        },
        { status: 409 }
      )
    }

    const updated: ClaimedPromoVoucher = {
      ...claims[idx],
      redeemed: true,
      redeemedAt: formatNowUk(),
      redeemedDateIso: new Date().toISOString().slice(0, 10),
      redeemedDepartment: department,
      redeemedRef: ref || undefined
    }
    claims[idx] = updated
    await saveClaims(claims)

    return NextResponse.json({ success: true, voucher: updated })
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to redeem promo.' }, { status: 500 })
  }
}
