import type { Metadata } from 'next'
import ClaimPromoClient from './ClaimPromoClient'

export const metadata: Metadata = {
  title: 'Claim Your Personal Ship Inn Voucher (DEMO) | The Ship Inn, Porlock Weir',
  description: 'Claim your strictly 1-use personal promotional QR voucher for The Ship Inn, Porlock Weir.',
  robots: { index: false, follow: false }
}

export default function DemoClaimPromoPage() {
  return <ClaimPromoClient />
}
