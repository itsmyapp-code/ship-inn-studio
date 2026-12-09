import { NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rateLimit'
import { resolveResendConfig } from '@/lib/resend'
import { buildUnsubscribeUrl } from '@/lib/unsubscribe'
import {
  Testimonial,
  readTestimonials,
  writeTestimonials,
  saveReviewPhoto,
  StayType
} from '@/lib/testimonials'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const limited = checkRateLimit(request, 'reviews-submit', 5, 15 * 60 * 1000)
  if (limited) return limited

  try {
    const body = await request.json()

    // Honeypot anti-spam check
    if (body?.website || body?.company) {
      return NextResponse.json({ success: true, message: 'Thank you for your review!' })
    }
    const {
      title,
      name,
      email,
      marketingOptIn = false,
      location,
      rating,
      stayType,
      reviewText,
      visitDate,
      photos = []
    } = body

    // 1. Validation
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please enter your name.' },
        { status: 400 }
      )
    }

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address (kept strictly private).' },
        { status: 400 }
      )
    }

    const cleanText = (reviewText || '').trim()
    if (!cleanText || cleanText.length < 50) {
      return NextResponse.json(
        {
          success: false,
          error: `Please write a review of at least 50 characters (currently ${cleanText.length} characters).`
        },
        { status: 400 }
      )
    }

    const numRating = Number(rating) || 5
    if (numRating < 1 || numRating > 5) {
      return NextResponse.json(
        { success: false, error: 'Rating must be between 1 and 5 stars.' },
        { status: 400 }
      )
    }

    const validStayTypes: StayType[] = ['Dine', 'Stay', 'Drink & Fire', 'Walking / Dog Break']
    const cleanStayType: StayType = validStayTypes.includes(stayType) ? stayType : 'Stay'

    // 2. Process Photos (max 2)
    const savedPhotoPaths: string[] = []
    if (Array.isArray(photos) && photos.length > 0) {
      const selectedPhotos = photos.slice(0, 2)
      for (let i = 0; i < selectedPhotos.length; i++) {
        const item = selectedPhotos[i]
        const dataUrl = typeof item === 'string' ? item : item.dataUrl
        if (dataUrl && typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
          const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/)
          if (matches) {
            const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1]
            const base64Data = matches[2]
            const buffer = Buffer.from(base64Data, 'base64')
            const fileName =
              typeof item === 'object' && item.fileName
                ? item.fileName.replace(/[^a-zA-Z0-9_.-]/g, '_')
                : `guest-${Date.now()}-${i + 1}.${ext}`

            const saved = await saveReviewPhoto(fileName, buffer)
            if (saved.path) {
              savedPhotoPaths.push(saved.path)
            }
          }
        }
      }
    }

    // 3. Create review record (status: 'pending' so it appears for moderation in Admin)
    const all = await readTestimonials()
    const newId = `test-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`

    const newReview: Testimonial = {
      id: newId,
      name: name.trim(),
      location: location ? location.trim() : undefined,
      rating: numRating,
      stayType: cleanStayType,
      stayOrVisitDate: visitDate ? visitDate.trim() : undefined,
      visitDate: visitDate ? visitDate.trim() : undefined,
      title: title && typeof title === 'string' && title.trim() ? title.trim() : `${cleanStayType} Experience`,
      content: cleanText,
      reviewText: cleanText,
      photos: savedPhotoPaths,
      source: 'direct_submission',
      status: 'pending', // Draft / Pending moderation
      createdAt: new Date().toISOString(),
      verified: false,
      verifiedStay: false,
      featured: false,
      email: cleanEmail,
      marketingOptIn: Boolean(marketingOptIn)
    }

    all.unshift(newReview)

    await writeTestimonials(
      all,
      `feat(testimonials): new guest review with ${savedPhotoPaths.length} photo(s) from ${newReview.name}`
    )

    // 4. Sync opted-in guests to Resend (checking if already subscribed first) + send branded Thank-You email
    let alreadyOnResend = false
    let addedToResend = false
    let thankYouEmailSent = false

    try {
      const { apiKey: resendKey, audienceId: resendAudienceId } = await resolveResendConfig()
      if (resendKey) {
        const nameParts = name.trim().split(/\s+/)
        const firstName = nameParts[0] || 'Guest'
        const lastName = nameParts.slice(1).join(' ') || ''

        // 4a. Check if email already exists in Resend
        try {
          const checkUrl = resendAudienceId
            ? `https://api.resend.com/audiences/${resendAudienceId}/contacts/${encodeURIComponent(cleanEmail)}`
            : `https://api.resend.com/contacts/${encodeURIComponent(cleanEmail)}`
          const checkRes = await fetch(checkUrl, {
            method: 'GET',
            headers: { Authorization: `Bearer ${resendKey}` }
          })
          if (checkRes.ok) {
            const existing = await checkRes.json().catch(() => null)
            if (existing && !existing.unsubscribed) {
              alreadyOnResend = true
            }
          }
        } catch {
          // Non-fatal — fall through to add if opted in
        }

        // 4b. If guest opted in and is not already actively subscribed, add/re-subscribe in Resend
        if (Boolean(marketingOptIn) && !alreadyOnResend) {
          let addedToSegment = false

          if (resendAudienceId) {
            const audRes = await fetch(`https://api.resend.com/audiences/${resendAudienceId}/contacts`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${resendKey}`
              },
              body: JSON.stringify({
                email: cleanEmail,
                first_name: firstName || undefined,
                last_name: lastName || undefined,
                unsubscribed: false
              })
            })
            if (audRes.ok) {
              addedToSegment = true
              addedToResend = true
            }
          }

          if (!addedToSegment) {
            const contactRes = await fetch('https://api.resend.com/contacts', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${resendKey}`
              },
              body: JSON.stringify({
                email: cleanEmail,
                first_name: firstName || undefined,
                last_name: lastName || undefined,
                unsubscribed: false
              })
            })
            if (contactRes.ok) {
              addedToResend = true
              if (resendAudienceId) {
                const contactData = await contactRes.json().catch(() => null)
                const contactId = contactData?.id
                if (contactId) {
                  await fetch(`https://api.resend.com/contacts/${contactId}/segments/${resendAudienceId}`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${resendKey}` }
                  }).catch(() => {})
                }
              }
            }
          }
        }

        // 4c. Send branded Thank-You email from The Ship Inn
        const starsDisplay = '★'.repeat(numRating) + '☆'.repeat(5 - numRating)
        const escapeHtml = (str: string) =>
          str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

        const safeFirstName = escapeHtml(firstName)
        const safeTitle = escapeHtml(newReview.title || `${cleanStayType} Experience`)
        const unsubscribeUrl = buildUnsubscribeUrl(cleanEmail)
        const newsletterNote = Boolean(marketingOptIn)
          ? alreadyOnResend
            ? `<p style="margin:14px 0 0;font-size:13px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;">📬 Good news — you’re already subscribed to <strong>The Ship Inn, Porlock Weir – Newsletter</strong>, so you won’t miss our seasonal menus, Sunday roasts, or live music nights.</p>`
            : `<p style="margin:14px 0 0;font-size:13px;color:#065f46;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:12px 14px;">📬 Welcome aboard <strong>The Ship Inn, Porlock Weir – Newsletter</strong>! We’ve added you to our mailing list for seasonal menus, harbour updates, and special events (you can unsubscribe in 1 click anytime).</p>`
          : ''

        const emailHtml = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cbd5e1;">
        <tr>
          <td align="center" style="background:#0a192f;padding:28px 24px;border-bottom:4px solid #d97706;">
            <img src="https://www.theshipinnporlockweir.co.uk/icons/ship-inn-email-logo.png" alt="The Ship Inn Porlock Weir" width="76" height="76" style="display:block;border-radius:50%;background:#ffffff;padding:6px;margin:0 auto 12px;" />
            <div style="font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#fcd34d;">THE SHIP INN • PORLOCK WEIR</div>
            <h1 style="margin:6px 0 0;font-family:Georgia,serif;font-size:24px;color:#ffffff;font-weight:bold;">Thank You for Your Review!</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 28px 24px;line-height:1.6;font-size:15px;color:#334155;">
            <p style="margin:0 0 14px;">Dear ${safeFirstName},</p>
            <p style="margin:0 0 14px;">Thank you so much for taking the time to share your experience at <strong>The Ship Inn, Porlock Weir</strong>. Every review means the world to our small coastal team and helps fellow travellers, walkers, and locals discover our harbourside inn.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;margin:16px 0;">
              <tr>
                <td style="padding:14px 18px;">
                  <div style="font-size:18px;color:#d97706;letter-spacing:2px;margin-bottom:4px;">${starsDisplay}</div>
                  <div style="font-size:14px;font-weight:bold;color:#0f172a;">&ldquo;${safeTitle}&rdquo;</div>
                  <div style="font-size:12px;color:#64748b;margin-top:4px;">Status: Received — our team will review and publish it on our website shortly.</div>
                </td>
              </tr>
            </table>
            ${newsletterNote}
            <p style="margin:18px 0 22px;">We hope to welcome you back by the fire (or out on the harbour wall!) very soon.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
              <tr>
                <td align="center" style="border-radius:10px;background:#0a192f;">
                  <a href="https://www.theshipinnporlockweir.co.uk/reviews" style="display:inline-block;padding:12px 24px;color:#fcd34d;text-decoration:none;font-weight:bold;font-size:14px;">Read Guest Reviews ↗</a>
                </td>
                <td width="12"></td>
                <td align="center" style="border-radius:10px;background:#d97706;">
                  <a href="https://www.theshipinnporlockweir.co.uk/food-drink" style="display:inline-block;padding:12px 24px;color:#0f172a;text-decoration:none;font-weight:bold;font-size:14px;">View Menus &amp; Ales ↗</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td align="center" style="background:#f8fafc;padding:18px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.6;">
            <strong style="color:#0f172a;">The Ship Inn, Porlock Weir</strong> • Exmoor National Park, Somerset TA24 8PB<br />
            Tel: 01643 863288 • <a href="https://www.theshipinnporlockweir.co.uk" style="color:#1d4ed8;text-decoration:none;">www.theshipinnporlockweir.co.uk</a><br />
            <span style="font-size:11px;color:#94a3b8;">Don&rsquo;t want newsletter updates? <a href="${unsubscribeUrl}" style="color:#64748b;text-decoration:underline;">Unsubscribe in 1 click</a></span>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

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
            to: [cleanEmail],
            reply_to: 'hello@theshipinnporlockweir.co.uk',
            subject: 'Thank you for reviewing The Ship Inn, Porlock Weir! ⚓',
            headers: {
              'List-Unsubscribe': `<${unsubscribeUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
            },
            html: emailHtml
          })
        })

        if (emailRes.ok) {
          thankYouEmailSent = true
        } else {
          console.error('Review thank-you email error:', emailRes.status, await emailRes.text().catch(() => ''))
        }
      }
    } catch (resendErr) {
      console.error('Non-fatal Resend sync/thank-you email error from /api/reviews/submit:', resendErr)
    }

    // Never expose private email back in public API response
    const { email: _privateEmail, ...publicReview } = newReview

    return NextResponse.json({
      success: true,
      review: publicReview,
      thankYouEmailSent,
      alreadyOnResend,
      addedToResend,
      message: 'Thank you! Your review has been submitted for moderation and will appear on the site once approved.'
    })
  } catch (error) {
    console.error('Error in /api/reviews/submit:', error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to submit review' },
      { status: 500 }
    )
  }
}

