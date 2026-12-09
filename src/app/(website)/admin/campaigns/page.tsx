import type { Metadata } from 'next'
import CampaignStudioClient from './CampaignStudioClient'

export const metadata: Metadata = {
  title: 'Email Campaign Studio | The Ship Inn Admin',
  description: 'Branded email campaign generator powered by Resend.',
  robots: {
    index: false,
    follow: false
  }
}

export default function AdminCampaignsPage() {
  return <CampaignStudioClient />
}
