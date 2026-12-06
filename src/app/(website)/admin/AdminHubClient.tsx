'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import SmartImage from '@/components/SmartImage'
import AdminHelpButton from '@/components/AdminHelpButton'

interface ToolCard {
  title: string
  subtitle: string
  href: string
  icon: string
  badge?: string
  badgeColor?: string
  accent: string
  external?: boolean
}

export default function AdminHubClient() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pendingReviews, setPendingReviews] = useState<number | null>(null)
  const [syncConfigured, setSyncConfigured] = useState<boolean | null>(null)

  useEffect(() => {
    fetch('/api/admin-auth')
      .then((res) => res.json())
      .then((data) => {
        if (data?.authenticated) {
          setIsAuthenticated(true)
        }
      })
      .catch(() => {})
      .finally(() => setCheckingAuth(false))
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    fetch('/api/testimonials?status=all')
      .then((res) => res.json())
      .then((data) => {
        if (data?.stats && typeof data.stats.pending === 'number') {
          setPendingReviews(data.stats.pending)
        }
      })
      .catch(() => {})

    fetch('/api/admin-token')
      .then((res) => res.json())
      .then((data) => {
        setSyncConfigured(Boolean(data?.configured))
      })
      .catch(() => {})
  }, [isAuthenticated])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setIsAuthenticated(true)
        setPasscode('')
      } else {
        setError(data.error || 'Incorrect passcode.')
        setPasscode('')
      }
    } catch {
      setError('Connection error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLogout = async () => {
    await Promise.all([
      fetch('/api/admin-auth', { method: 'DELETE' }).catch(() => {}),
      fetch('/api/staff-auth', { method: 'DELETE' }).catch(() => {})
    ])
    setIsAuthenticated(false)
  }

  if (checkingAuth) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center p-6">
        <div className="text-slate-500 text-sm font-sans animate-pulse">Checking admin session...</div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] bg-slate-100 font-sans text-slate-800 flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="max-w-sm w-full bg-white border border-slate-200 rounded-3xl p-7 shadow-lg text-center">
          <div className="mb-4 flex justify-center">
            <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-200 p-2.5 flex items-center justify-center shadow-xs">
              <SmartImage
                src="/images/the_ship_inn2.webp"
                alt="The Ship Inn Logo"
                width={64}
                height={64}
                className="object-contain"
              />
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold mb-3">
            <span>🔒</span>
            <span>Admin Hub Locked</span>
          </span>

          <h1 className="text-2xl font-serif font-bold text-slate-900">The Ship Inn Admin</h1>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            Sign in once to access Create Post, Menus, Gallery, Guest Testimonials &amp; Site Tools.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <input
              type="password"
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter admin passcode"
              className="w-full text-center text-base py-3 px-4 bg-slate-50 border-2 border-slate-200 rounded-2xl text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 transition"
            />

            {error && (
              <p className="text-xs text-red-600 font-semibold bg-red-50 border border-red-200 rounded-xl py-2 px-3">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !passcode.trim()}
              className="w-full bg-slate-900 hover:bg-blue-900 text-white font-bold py-3.5 rounded-2xl transition shadow-md cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Unlocking...' : 'Unlock Admin Hub'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const liveTools: ToolCard[] = [
    {
      title: 'Menus Manager',
      subtitle: 'Upload and replace live Food & Drink PDF menus on the Galley & Saloon page.',
      href: '/admin/menus',
      icon: '📋',
      badge: 'Live Site',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      accent: 'hover:border-emerald-400'
    },
    {
      title: 'Gallery Manager',
      subtitle: 'Upload new pub & harbour photographs, organise categories, or remove old images.',
      href: '/admin/gallery',
      icon: '🖼️',
      badge: 'Live Site',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      accent: 'hover:border-emerald-400'
    },
    {
      title: 'Outstatic CMS',
      subtitle: 'Edit live website pages, write News articles with Cover Images, and manage Events.',
      href: '/outstatic',
      icon: '📰',
      badge: 'Live Site',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      accent: 'hover:border-emerald-400'
    }
  ]

  const demoTools: ToolCard[] = [
    {
      title: 'Create Post (DEMO ONLY)',
      subtitle: 'DEMO ONLY — Mobile Staff Publisher & Social Reels Engine. Updates only the private POSH preview feed (/demo-posh-7924).',
      href: '/staff',
      icon: '✍️',
      badge: 'DEMO ONLY',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-400',
      accent: 'hover:border-amber-400'
    },
    {
      title: 'Guest Testimonials (DEMO ONLY)',
      subtitle: 'DEMO ONLY — Updates only the private testimonials demo page (/demo-testimonials-7924). Does not appear on the live public website.',
      href: '/admin/testimonials',
      icon: '⭐',
      badge:
        pendingReviews !== null && pendingReviews > 0
          ? `DEMO ONLY • ${pendingReviews} Pending`
          : 'DEMO ONLY',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-400',
      accent: 'hover:border-amber-400'
    },
    {
      title: 'ShipWreck Festival 2027 (DEMO ONLY)',
      subtitle: 'DEMO ONLY — Updates only the private ShipWreck demo page (/demo-shipwreck-7924) & live PDF. Does not alter the live public website.',
      href: '/demo-shipwreck-7924',
      icon: '🎸',
      badge: 'DEMO ONLY',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-400',
      accent: 'hover:border-amber-400'
    },
    {
      title: 'Email Campaigns (DEMO ONLY)',
      subtitle: 'DEMO ONLY — 60-second branded email generator powered by Resend. Send instant test emails to your inbox!',
      href: '/admin/campaigns',
      icon: '📧',
      badge: 'DEMO ONLY',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-400',
      accent: 'hover:border-amber-400'
    },
    {
      title: 'Gift Vouchers (DEMO ONLY)',
      subtitle: 'DEMO ONLY — Interactive preview of the Online Gift Voucher banknote storefront, real QR code PDF & bar redemption ledger.',
      href: '/demo-vouchers-7924',
      icon: '🎁',
      badge: 'DEMO ONLY',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-400',
      accent: 'hover:border-amber-400'
    },
    {
      title: 'Client Proposal Hub (Dec 2026)',
      subtitle: 'PRIVATE PRESENTATION — One branded page with all 6 Proposals (PDFs), Live Demos, ICRTouch Plan, A5 QR Card & Package Calculator.',
      href: '/proposal-dec-2026',
      icon: '📋',
      badge: 'PROPOSAL HUB',
      badgeColor: 'bg-blue-100 text-blue-900 border-blue-400',
      accent: 'hover:border-blue-500'
    }
  ]

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-16">
      {/* Top Admin Header Bar */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 p-1.5 flex items-center justify-center shrink-0">
              <SmartImage
                src="/images/the_ship_inn2.webp"
                alt="The Ship Inn"
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                Admin Hub
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                The Ship Inn, Porlock Weir
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {syncConfigured !== null && (
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  syncConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${syncConfigured ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {syncConfigured ? 'Sync Active' : 'Sync Not Connected'}
              </span>
            )}

            <AdminHelpButton topic="hub" />
            <Link
              href="/"
              target="_blank"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition flex items-center gap-1"
            >
              <span>Live Site</span>
              <span>↗</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-red-50 text-emerald-700 hover:text-red-700 border-2 border-emerald-200 hover:border-red-200 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              title="Click to lock Admin Hub"
            >
              <span>🔓</span>
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Hub Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-700 block mb-1">
            All Management Tools in One Place
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
            Welcome to The Ship Inn Admin Hub
          </h2>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
            Choose a tool below to update your website. Every tool includes an <strong>Admin Home</strong> button in the top bar to bring you right back here — and signing in here unlocks everything automatically.
          </p>
        </div>

        {/* Section 1: Live Website Tools */}
        <div className="mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Live Site
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Live Website Management Tools
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {liveTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className={`bg-white rounded-3xl border-2 border-slate-200 ${tool.accent} p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-2xl group-hover:scale-105 transition-transform">
                      {tool.icon}
                    </div>
                    {tool.badge && (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${tool.badgeColor}`}
                      >
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-blue-900 transition-colors mb-1.5">
                    {tool.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {tool.subtitle}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-700 group-hover:text-blue-900">
                  <span>Open {tool.title}</span>
                  <span className="group-hover:translate-x-1 transition-transform">➔</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Section 2: Staged Demos & Upgrades */}
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-400 text-[11px] font-extrabold uppercase tracking-wider">
              DEMO ONLY
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Staged Previews &amp; Optional Upgrades
            </h3>
            <span className="text-xs text-slate-500">
              (Safe sandboxes — does not change the live public website)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {demoTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className={`bg-white rounded-3xl border-2 border-amber-200/80 ${tool.accent} p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-2xl group-hover:scale-105 transition-transform">
                      {tool.icon}
                    </div>
                    {tool.badge && (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${tool.badgeColor}`}
                      >
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-blue-900 transition-colors mb-1.5">
                    {tool.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {tool.subtitle}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-800 group-hover:text-amber-950">
                  <span>Preview {tool.title.replace(' (DEMO ONLY)', '')}</span>
                  <span className="group-hover:translate-x-1 transition-transform">➔</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Quick Tip for Phone Home Screen */}
        <div className="mt-8 bg-blue-50/70 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-blue-950">
          <div>
            <p className="font-bold">📱 Tip: Add Admin Hub to Your Phone Home Screen</p>
            <p className="text-blue-900/80 text-xs mt-0.5">
              On Android Chrome tap <strong>⋮ → Add to Home screen → Install</strong>, or on iPhone Safari tap <strong>Share → Add to Home Screen</strong>. It installs directly as <strong>Ship Admin</strong>!
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
