import crypto from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export const ADMIN_COOKIE_NAME = 'ship_admin_auth'
export const STAFF_COOKIE_NAME = 'ship_staff_auth'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30 // 30 days

function getSigningSecret(): string {
  // Prefer dedicated SESSION_SECRET env var; derive deterministically from existing server secrets if not yet set
  const raw =
    process.env.SESSION_SECRET ||
    process.env.OST_TOKEN_SECRET ||
    process.env.OST_GITHUB_SECRET ||
    process.env.ADMIN_PASSCODE ||
    'ship-inn-porlock-weir-hmac-fallback'
  return crypto.createHash('sha256').update(raw).digest('hex')
}

export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function createSignedSessionToken(role: 'admin' | 'staff'): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  const payload = `${role}.${exp}`
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex')
  return `${payload}.${sig}`
}

export function verifySignedSessionToken(
  token: string | undefined,
  allowedRoles: Array<'admin' | 'staff'> = ['admin', 'staff']
): boolean {
  if (!token || typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 3) return false

  const [role, expStr, providedSig] = parts
  if (!allowedRoles.includes(role as 'admin' | 'staff')) return false

  const exp = Number(expStr)
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${role}.${expStr}`)
    .digest('hex')

  return safeCompare(providedSig, expectedSig)
}

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies()
    const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value
    return verifySignedSessionToken(adminToken, ['admin'])
  } catch {
    return false
  }
}

export async function isStaffOrAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies()
    const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value
    if (verifySignedSessionToken(adminToken, ['admin'])) return true
    const staffToken = cookieStore.get(STAFF_COOKIE_NAME)?.value
    return verifySignedSessionToken(staffToken, ['staff', 'admin'])
  } catch {
    return false
  }
}

export async function requireAdmin(): Promise<NextResponse | null> {
  const ok = await isAdminAuthenticated()
  if (!ok) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized. Please sign in to the Admin area.' },
      { status: 401 }
    )
  }
  return null
}

export async function requireStaffOrAdmin(): Promise<NextResponse | null> {
  const ok = await isStaffOrAdminAuthenticated()
  if (!ok) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized. Please sign in via Staff Publisher or Admin.' },
      { status: 401 }
    )
  }
  return null
}
