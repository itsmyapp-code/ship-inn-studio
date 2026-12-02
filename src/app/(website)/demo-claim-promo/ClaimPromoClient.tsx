'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'

interface ClaimedVoucher {
  code: string
  campaignSlug: string
  campaignName: string
  email: string
  amount: number
  maxRedemptions: number
  claimedAt: string
  expiresAt: string
  redeemed: boolean
  redeemedAt?: string
  redeemedDepartment?: string
}

function formatDateUk(iso: string): string {
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

export default function ClaimPromoClient() {
  const [campaignSlug, setCampaignSlug] = useState('christmas-warm-up-2026')
  const [campaignName, setCampaignName] = useState('Christmas Warm-Up 2026')
  const [amount, setAmount] = useState(5)
  const [maxRedemptions, setMaxRedemptions] = useState(50)
  const [expiresDateIso, setExpiresDateIso] = useState('2027-02-28')

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [voucher, setVoucher] = useState<ClaimedVoucher | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const p = new URLSearchParams(window.location.search)
    if (p.get('campaign')) setCampaignSlug(p.get('campaign')!)
    if (p.get('name')) setCampaignName(p.get('name')!)
    if (p.get('amount')) setAmount(Number(p.get('amount')) || 5)
    if (p.get('cap')) setMaxRedemptions(Number(p.get('cap')) || 50)
    if (p.get('expires')) setExpiresDateIso(p.get('expires')!)
  }, [])

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setError(null)
    setStatusMsg(null)

    try {
      const res = await fetch('/api/demo-vouchers/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          campaignSlug,
          campaignName,
          amount,
          maxRedemptions,
          expiresDateIso
        })
      })
      const data = await res.json()
      if (res.ok && data.success && data.voucher) {
        setVoucher(data.voucher)
        setStatusMsg(data.message)
      } else {
        setError(data.error || 'Unable to claim voucher.')
      }
    } catch {
      setError('Network error — please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 pb-16">
      {/* DEMO ONLY Banner */}
      <div className="bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-slate-950 px-4 py-2 text-center text-xs font-extrabold border-b border-amber-600">
        DEMO ONLY — Strictly 1-Use Per Subscriber Email Voucher Claim Portal (Verifies Live Resend Mailing List!)
      </div>

      <div className="max-w-lg mx-auto px-4 pt-8 sm:pt-12 space-y-5">
        <div className="bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-md">
          {/* Header */}
          <div className="bg-[#0a192f] text-white p-6 text-center border-b-4 border-amber-500">
            <div className="w-16 h-16 rounded-full bg-white p-1.5 mx-auto mb-3 flex items-center justify-center shadow">
              <img src="/images/the_ship_inn2.webp" alt="The Ship Inn" className="w-full h-full object-contain" />
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300 block">
              {campaignName}
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold mt-1">
              Claim Your £{amount.toFixed(2)} Voucher
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Strictly 1 personal QR voucher per subscriber • Limited to first {maxRedemptions} guests • Valid until{' '}
              {formatDateUk(expiresDateIso)}
            </p>
          </div>

          <div className="p-6 space-y-5">
            {!voucher ? (
              <form onSubmit={handleClaim} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Enter the email address that received this offer:
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.co.uk"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-300 text-red-900 rounded-xl p-3.5 text-xs font-semibold">
                    ⚠️ {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Verifying Mailing List & Generating Personal QR...' : `🎟️ Claim My Personal £${amount.toFixed(2)} QR Code`}
                </button>

                <p className="text-[11px] text-center text-slate-400">
                  Verified directly against The Ship Inn’s Resend subscriber list. Each email can claim once.
                </p>
              </form>
            ) : (
              <div className="space-y-4 text-center">
                {statusMsg && (
                  <div
                    className={`rounded-xl p-3 text-xs font-bold border ${
                      voucher.redeemed
                        ? 'bg-red-50 border-red-300 text-red-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    }`}
                  >
                    {voucher.redeemed ? '⛔ ' : '✅ '}
                    {statusMsg}
                  </div>
                )}

                <div className="bg-[#FAF6E9] border-2 border-dashed border-amber-600 rounded-2xl p-5 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                    Personal Single-Use Voucher
                  </div>
                  <div className="text-3xl font-serif font-extrabold text-slate-900">
                    £{voucher.amount.toFixed(2)} OFF
                  </div>

                  {voucher.redeemed ? (
                    <div className="bg-red-100 border border-red-300 text-red-900 rounded-xl p-4 text-xs font-extrabold">
                      ⛔ ALREADY REDEEMED on {voucher.redeemedAt} ({voucher.redeemedDepartment})
                    </div>
                  ) : (
                    <div className="bg-white inline-block p-3 rounded-2xl border border-slate-300 shadow-xs">
                      <img
                        src={`/api/demo-vouchers/qr?code=${encodeURIComponent(voucher.code)}`}
                        alt={`Personal QR Code ${voucher.code}`}
                        className="w-44 h-44 mx-auto"
                      />
                      <span className="block text-[10px] font-extrabold text-slate-900 mt-1.5 tracking-wider">
                        SHOW AT BAR TO SCAN
                      </span>
                    </div>
                  )}

                  <div className="font-mono text-lg font-extrabold text-slate-900">{voucher.code}</div>
                  <div className="text-[11px] text-slate-500">
                    Issued to <strong>{voucher.email}</strong> • Valid until <strong>{voucher.expiresAt}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <Link
                    href={`/demo-vouchers-7924?code=${encodeURIComponent(voucher.code)}`}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-amber-300 text-xs font-extrabold transition"
                  >
                    🍺 Test Scanning at Bar Admin →
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
