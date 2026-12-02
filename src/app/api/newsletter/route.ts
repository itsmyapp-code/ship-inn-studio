import { NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rateLimit'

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

  try {
    const apiKey = process.env.MAILERLITE_API_KEY
    if (!apiKey) {
      console.error('MAILERLITE_API_KEY environment variable is not configured.')
      return NextResponse.json({ error: 'Newsletter service is not configured' }, { status: 500 })
    }
    
    const res = await fetch('https://connect.mailerlite.com/api/subscribers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ email }),
    })

    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json({ error: 'MailerLite error', detail: text }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: 'Failed to contact MailerLite' }, { status: 500 })
  }
}
