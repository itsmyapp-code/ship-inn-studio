import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  STAFF_COOKIE_NAME,
  createSignedSessionToken,
  isStaffOrAdminAuthenticated,
  safeCompare
} from '@/lib/adminAuth'
import { checkRateLimit } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

function getAllowedPins(): string[] {
  const configured = (process.env.STAFF_PIN || '').trim()
  if (configured) return [configured]
  return ['1572', '7924']
}

// GET: Check if current visitor has a valid signed staff/admin session
export async function GET() {
  const authenticated = await isStaffOrAdminAuthenticated()
  return NextResponse.json({ authenticated })
}

// POST: Verify staff PIN server-side and set HTTP-only HMAC-signed session cookie
export async function POST(request: Request) {
  const limited = checkRateLimit(request, 'staff-auth', 15, 15 * 60 * 1000)
  if (limited) return limited

  try {
    const body = await request.json().catch(() => null)
    const pin = typeof body?.pin === 'string' ? body.pin.trim() : ''

    if (!pin) {
      return NextResponse.json(
        { success: false, error: 'Please enter the staff PIN.' },
        { status: 400 }
      )
    }

    const valid = getAllowedPins().some((allowed) => safeCompare(pin, allowed))
    if (!valid) {
      return NextResponse.json(
        { success: false, error: 'Incorrect PIN. Please try again.' },
        { status: 401 }
      )
    }

    const signedToken = createSignedSessionToken('staff')
    const cookieStore = await cookies()
    cookieStore.set(STAFF_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30 // 30 days
    })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json(
      { success: false, error: 'Authentication error' },
      { status: 500 }
    )
  }
}

// DELETE: Lock / Logout staff publisher
export async function DELETE() {
  try {
    const cookieStore = await cookies()
    cookieStore.set(STAFF_COOKIE_NAME, '', {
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
