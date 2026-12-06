import { Metadata } from 'next'
import ProposalHubClient from './ProposalHubClient'

export const metadata: Metadata = {
  title: 'Client Proposal Hub — December 2026 | The Ship Inn, Porlock Weir',
  description:
    'Private digital growth proposals, live interactive demos, and printable PDFs prepared for The Ship Inn, Porlock Weir by Martin Cozens (ItsMyApp).',
  robots: {
    index: false,
    follow: false
  }
}

export default function ProposalDec2026Page() {
  return <ProposalHubClient />
}
