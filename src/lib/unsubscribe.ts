import crypto from 'crypto'

function getSigningSecret(): string {
  return (
    process.env.UNSUBSCRIBE_SECRET ||
    process.env.RESEND_API_KEY ||
    process.env.ADMIN_PASSCODE ||
    'ship-inn-porlock-weir-unsub'
  )
}

export function createUnsubscribeToken(email: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(email.trim().toLowerCase())
    .digest('hex')
    .slice(0, 32)
}

export function buildUnsubscribeUrl(email: string): string {
  const clean = email.trim().toLowerCase()
  const sig = createUnsubscribeToken(clean)
  return `https://www.theshipinnporlockweir.co.uk/api/newsletter/unsubscribe?email=${encodeURIComponent(clean)}&sig=${sig}`
}
