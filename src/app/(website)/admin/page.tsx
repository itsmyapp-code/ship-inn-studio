import type { Metadata } from 'next'
import AdminHubClient from './AdminHubClient'

export const metadata: Metadata = {
  title: 'Admin Hub | The Ship Inn Porlock Weir',
  description: 'Central management hub for The Ship Inn website.',
  manifest: '/manifest-admin.json',
  robots: {
    index: false,
    follow: false
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Ship Admin'
  }
}

export default function AdminHomePage() {
  return <AdminHubClient />
}
