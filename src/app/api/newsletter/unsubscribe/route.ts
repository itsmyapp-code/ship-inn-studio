import { NextResponse } from 'next/server'
import { resolveResendConfig } from '@/lib/resend'
import { createUnsubscribeToken } from '@/lib/unsubscribe'

export const dynamic = 'force-dynamic'

async function processUnsubscribe(email: string): Promise<boolean> {
  const { apiKey: resendKey, audienceId: resendAudienceId } = await resolveResendConfig()
  if (!resendKey) return false

  let ok = false

  if (resendAudienceId) {
    try {
      const res = await fetch(
        `https://api.resend.com/audiences/${resendAudienceId}/contacts/${encodeURIComponent(email)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`
          },
          body: JSON.stringify({ unsubscribed: true })
        }
      )
      if (res.ok) ok = true
    } catch (err) {
      console.error('Resend audience unsubscribe error:', err)
    }
  }

  if (!ok) {
    try {
      const res = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(email)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`
        },
        body: JSON.stringify({ unsubscribed: true })
      })
      if (res.ok) ok = true
    } catch (err) {
      console.error('Resend contact unsubscribe error:', err)
    }
  }

  return ok
}

function renderHtml(title: string, message: string, isSuccess: boolean): NextResponse {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} | The Ship Inn, Porlock Weir</title>
</head>
<body style="margin:0;padding:32px 16px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:520px;margin:40px auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #cbd5e1;box-shadow:0 10px 25px rgba(15,23,42,0.08);">
    <div style="background:#0a192f;padding:24px;text-align:center;border-bottom:4px solid #d97706;">
      <div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#fcd34d;text-transform:uppercase;">THE SHIP INN • PORLOCK WEIR</div>
      <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:22px;color:#ffffff;">${title}</h1>
    </div>
    <div style="padding:28px 24px;text-align:center;line-height:1.6;font-size:15px;">
      <div style="font-size:36px;margin-bottom:10px;">${isSuccess ? '✅' : '⚠️'}</div>
      <p style="margin:0 0 20px;color:#334155;">${message}</p>
      <a href="https://www.theshipinnporlockweir.co.uk" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#0a192f;color:#fcd34d;text-decoration:none;font-weight:bold;font-size:14px;">Return to The Ship Inn Website</a>
    </div>
  </div>
</body>
</html>`
  return new NextResponse(html, {
    status: isSuccess ? 200 : 400,
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  })
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const email = (searchParams.get('email') || '').trim().toLowerCase()
  const sig = (searchParams.get('sig') || '').trim()

  if (!email || !sig || sig !== createUnsubscribeToken(email)) {
    return renderHtml(
      'Invalid Unsubscribe Link',
      'This unsubscribe link is invalid or has expired. Please reply to hello@theshipinnporlockweir.co.uk and we will remove your address right away.',
      false
    )
  }

  await processUnsubscribe(email)

  return renderHtml(
    'You’ve Been Unsubscribed',
    `We have removed <strong>${email}</strong> from <strong>The Ship Inn, Porlock Weir – Newsletter</strong>. You will not receive further marketing emails from us.`,
    true
  )
}

// RFC 8058 One-Click Unsubscribe (Gmail / Apple Mail / Yahoo header support)
export async function POST(request: Request) {
  const { searchParams } = new URL(request.url)
  const email = (searchParams.get('email') || '').trim().toLowerCase()
  const sig = (searchParams.get('sig') || '').trim()

  if (!email || !sig || sig !== createUnsubscribeToken(email)) {
    return NextResponse.json({ success: false, error: 'Invalid signature' }, { status: 400 })
  }

  await processUnsubscribe(email)
  return NextResponse.json({ success: true })
}
