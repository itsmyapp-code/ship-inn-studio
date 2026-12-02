import type { Metadata } from 'next'
import VoucherDemoClient from './VoucherDemoClient'

export const metadata: Metadata = {
  title: 'Online Gift Vouchers (DEMO ONLY) | The Ship Inn, Porlock Weir',
  description: 'Interactive DEMO preview of The Ship Inn Online Gift Voucher Storefront, Printable PDF Generator & Bar Redemption Ledger.',
  robots: { index: false, follow: false }
}

export default function DemoVouchersPage() {
  return <VoucherDemoClient />
}
