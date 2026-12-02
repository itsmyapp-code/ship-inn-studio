import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  ADMIN_COOKIE_NAME,
  createSignedSessionToken,
  isAdminAuthenticated,
  safeCompare
} from '@/lib/adminAuth'
import { checkRateLimit } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || 'theshipinnta248pb!'

// GET: Check if current visitor has a valid signed admin session
export async function GET() {
  const authenticated = await isAdminAuthenticated()
  return NextResponse.json({ authenticated })
}

// POST: Verify passcode and establish 30-day HMAC-signed HTTP-only session
export async function POST(request: Request) {
  const limited = checkRateLimit(request, 'admin-auth', 10, 15 * 60 * 1000)
  if (limited) return limited

  try {
    const body = await request.json()
    const { passcode } = body

    if (!passcode || typeof passcode !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Please enter the admin passcode.' },
        { status: 400 }
      )
    }

    if (!safeCompare(passcode.trim(), ADMIN_PASSCODE)) {
      return NextResponse.json(
        { success: false, error: 'Incorrect passcode. Please try again.' },
        { status: 401 }
      )
    }

    const signedToken = createSignedSessionToken('admin')
    const cookieStore = await cookies()
    cookieStore.set(ADMIN_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30 // 30 days
    })

    return NextResponse.json({ success: true, message: 'Admin authenticated successfully.' })
  } catch {
    return NextResponse.json(
      { success: false, error: 'Authentication error' },
      { status: 500 }
    )
  }
}

// DELETE: Logout
export async function DELETE() {
  try {
    const cookieStore = await cookies()
    cookieStore.set(ADMIN_COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0
    })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ success: false })
  }
}
