'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import QRCode from 'qrcode'

type VoucherTheme = 'banknote' | 'christmas' | 'birthday'

interface RedemptionEntry {
  date: string
  amount: number
  note: string
}

interface DemoVoucher {
  code: string
  amount: number
  remaining: number
  recipient: string
  sender: string
  message: string
  theme: VoucherTheme
  issuedAt: string
  expiresAt: string
  deliveryMode: 'buyer' | 'recipient'
  scheduledDate?: string
  history: RedemptionEntry[]
}

const PRESET_AMOUNTS = [
  { value: 25, label: '£25', desc: 'Fireside Drinks & Nibbles' },
  { value: 50, label: '£50', desc: 'Dinner for Two by the Sea' },
  { value: 100, label: '£100', desc: 'Luxury Dining & Fine Wine' },
  { value: 150, label: '£150', desc: 'Overnight Coastal Break' }
]

const THEMES: Record<
  VoucherTheme,
  { label: string; badge: string; cardBg: string; border: string; accent: string; subtitle: string }
> = {
  banknote: {
    label: '💷 Classic Banknote',
    badge: 'MONETARY VOUCHER',
    cardBg: 'from-[#FAF6E9] via-[#FAF6E9] to-[#F3ECD6]',
    border: 'border-[#1b2b44]',
    accent: 'text-[#1b2b44]',
    subtitle: 'Traditional Ship Inn Banknote Design'
  },
  christmas: {
    label: '🎄 Christmas Gift',
    badge: 'FESTIVE GIFT VOUCHER',
    cardBg: 'from-rose-950 via-[#5b0f1b] to-red-950',
    border: 'border-amber-400',
    accent: 'text-amber-200',
    subtitle: 'Roaring Log Fires & Christmas Cheer'
  },
  birthday: {
    label: '🎂 Birthday / Celebration',
    badge: 'CELEBRATION VOUCHER',
    cardBg: 'from-teal-950 via-cyan-950 to-slate-900',
    border: 'border-amber-400/90',
    accent: 'text-amber-300',
    subtitle: 'Celebrate by Porlock Weir Harbour'
  }
}

function generateDemoCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const pick = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return `SHIP-${pick(4)}-${pick(4)}`
}

function getExpiryDateLabel(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const INITIAL_VOUCHERS: DemoVoucher[] = [
  {
    code: 'SHIP-7X4K-9M2P',
    amount: 50,
    remaining: 50,
    recipient: 'Sarah & Tom Henderson',
    sender: 'Mum & Dad',
    message: 'Happy Anniversary! Enjoy a lovely seafood supper by the harbour.',
    theme: 'banknote',
    issuedAt: '01 Dec 2026',
    expiresAt: '01 Dec 2027',
    deliveryMode: 'buyer',
    history: []
  },
  {
    code: 'SHIP-XMAS-2026',
    amount: 100,
    remaining: 64,
    recipient: 'David Collins',
    sender: 'Claire',
    message: 'Merry Christmas! Treat yourself to Sunday roasts & Exmoor Gold.',
    theme: 'christmas',
    issuedAt: '28 Nov 2026',
    expiresAt: '28 Nov 2027',
    deliveryMode: 'recipient',
    history: [{ date: '01 Dec 2026, 7:45 PM', amount: 36, note: 'Bar & Dinner (Table 4)' }]
  },
  {
    code: 'SHIP-WEIR-150B',
    amount: 150,
    remaining: 0,
    recipient: 'Emma & Jack',
    sender: 'The Office Team',
    message: 'Congratulations on the new home — enjoy a relaxing weekend break!',
    theme: 'birthday',
    issuedAt: '15 Nov 2026',
    expiresAt: '15 Nov 2027',
    deliveryMode: 'buyer',
    history: [{ date: '22 Nov 2026, 10:15 AM', amount: 150, note: 'Overnight Stay & Breakfast' }]
  }
]

export default function VoucherDemoClient() {
  const [activeTab, setActiveTab] = useState<'storefront' | 'admin'>('storefront')

  // Storefront state
  const [theme, setTheme] = useState<VoucherTheme>('banknote')
  const [amount, setAmount] = useState<number>(50)
  const [customAmount, setCustomAmount] = useState<string>('')
  const [recipient, setRecipient] = useState<string>('Sarah & Tom')
  const [sender, setSender] = useState<string>('Martin')
  const [message, setMessage] = useState<string>(
    'Wishing you a cosy evening of roaring log fires, Exmoor ales & harbourside dining at The Ship Inn!'
  )
  const [deliveryMode, setDeliveryMode] = useState<'buyer' | 'recipient'>('buyer')
  const [scheduledDate, setScheduledDate] = useState<string>('')
  const [simulatingPay, setSimulatingPay] = useState(false)
  const [justIssued, setJustIssued] = useState<DemoVoucher | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')

  // Staff Redemption Ledger state
  const [vouchers, setVouchers] = useState<DemoVoucher[]>(INITIAL_VOUCHERS)
  const [searchCode, setSearchCode] = useState<string>('')
  const [selectedCode, setSelectedCode] = useState<string>('SHIP-7X4K-9M2P')
  const [deductInput, setDeductInput] = useState<string>('36.00')
  const [deductNote, setDeductNote] = useState<string>('Dinner / Bar Tab')
  const [adminToast, setAdminToast] = useState<string | null>(null)

  const effectiveAmount = customAmount ? Math.max(15, Math.min(500, Number(customAmount) || 50)) : amount
  const activeTheme = THEMES[theme]
  const expiryPreview = useMemo(() => getExpiryDateLabel(), [])
  const previewCode = justIssued?.code || 'SHIP-DEMO-7924'

  // If opened by scanning a QR code (?code=SHIP-...), jump straight to Bar Redemption tab!
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const scannedCode = params.get('code')?.trim().toUpperCase()
    if (scannedCode) {
      setActiveTab('admin')
      setSearchCode(scannedCode)
      setSelectedCode(scannedCode)
      setAdminToast(`QR Code scanned: ${scannedCode}`)
    }
  }, [])

  // Generate real scannable QR code data URL whenever voucher code updates
  useEffect(() => {
    const redeemUrl = `https://www.theshipinnporlockweir.co.uk/demo-vouchers-7924?code=${encodeURIComponent(previewCode)}`
    QRCode.toDataURL(redeemUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {})
  }, [previewCode])

  const buildPdfUrl = (v: {
    amount: number
    recipient: string
    sender: string
    message: string
    code: string
    theme: VoucherTheme
    expiresAt: string
  }) => {
    const params = new URLSearchParams({
      amount: String(v.amount),
      to: v.recipient || 'A Special Guest',
      from: v.sender || 'A Friend',
      message: v.message || 'Enjoy a wonderful visit to The Ship Inn, Porlock Weir!',
      code: v.code,
      theme: v.theme,
      expires: `Valid until ${v.expiresAt}`
    })
    return `/api/demo-vouchers/pdf?${params.toString()}`
  }

  const handleSimulatePurchase = (e: React.FormEvent) => {
    e.preventDefault()
    setSimulatingPay(true)
    setTimeout(() => {
      const newVoucher: DemoVoucher = {
        code: generateDemoCode(),
        amount: effectiveAmount,
        remaining: effectiveAmount,
        recipient: recipient.trim() || 'A Special Guest',
        sender: sender.trim() || 'A Friend',
        message: message.trim() || 'Enjoy a wonderful visit to The Ship Inn, Porlock Weir!',
        theme,
        issuedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        expiresAt: expiryPreview,
        deliveryMode,
        scheduledDate: deliveryMode === 'recipient' && scheduledDate ? scheduledDate : undefined,
        history: []
      }
      setVouchers((prev) => [newVoucher, ...prev])
      setJustIssued(newVoucher)
      setSelectedCode(newVoucher.code)
      setSimulatingPay(false)
    }, 650)
  }

  const totals = useMemo(() => {
    const sold = vouchers.reduce((s, v) => s + v.amount, 0)
    const remaining = vouchers.reduce((s, v) => s + v.remaining, 0)
    return { sold, remaining, redeemed: sold - remaining }
  }, [vouchers])

  const filteredVouchers = useMemo(() => {
    const q = searchCode.trim().toLowerCase()
    if (!q) return vouchers
    return vouchers.filter(
      (v) =>
        v.code.toLowerCase().includes(q) ||
        v.recipient.toLowerCase().includes(q) ||
        v.sender.toLowerCase().includes(q)
    )
  }, [vouchers, searchCode])

  const activeVoucher = vouchers.find((v) => v.code === selectedCode) || filteredVouchers[0] || null

  const handleRedeem = (full: boolean) => {
    if (!activeVoucher || activeVoucher.remaining <= 0) return
    const rawDeduct = full ? activeVoucher.remaining : Number(deductInput)
    if (!Number.isFinite(rawDeduct) || rawDeduct <= 0) return
    const actualDeduct = Math.min(activeVoucher.remaining, Math.round(rawDeduct * 100) / 100)
    const newRemaining = Math.max(0, Math.round((activeVoucher.remaining - actualDeduct) * 100) / 100)

    const entry: RedemptionEntry = {
      date: new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      amount: actualDeduct,
      note: deductNote.trim() || 'Bar Redemption'
    }

    setVouchers((prev) =>
      prev.map((v) =>
        v.code === activeVoucher.code ? { ...v, remaining: newRemaining, history: [entry, ...v.history] } : v
      )
    )
    setAdminToast(
      `Deducted £${actualDeduct.toFixed(2)} from ${activeVoucher.code}. Remaining balance: £${newRemaining.toFixed(2)}.`
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 pb-16 overflow-x-hidden">
      {/* DEMO ONLY Banner */}
      <div className="bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-slate-950 px-4 py-2.5 border-b border-amber-600">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="bg-slate-950 text-amber-300 font-extrabold px-2.5 py-0.5 rounded text-[11px] uppercase tracking-wider">
              DEMO ONLY
            </span>
            <span className="font-bold">
              Online Gift Vouchers Preview — Banknote Design, Real Scannable QR Code &amp; Printable PDF!
            </span>
          </div>
          <span className="bg-slate-950/90 text-white text-xs font-semibold px-3 py-1 rounded-lg">
            Proposal 06 • £0/mo Fixed Fees (Stripe + Resend)
          </span>
        </div>
      </div>

      {/* Header & Mode Switcher */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/images/the_ship_inn2.webp" alt="The Ship Inn" className="h-9 w-auto" />
            <div>
              <h1 className="font-extrabold text-base text-slate-900 leading-tight">
                Gift Vouchers &amp; QR Redemption Studio
              </h1>
              <p className="text-[11px] text-slate-500">
                Test both the Guest Checkout experience &amp; the Bar Staff Redemption Ledger
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('storefront')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  activeTab === 'storefront' ? 'bg-slate-900 text-amber-300 shadow-xs' : 'text-slate-600'
                }`}
              >
                🎁 1. Guest Storefront
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  activeTab === 'admin' ? 'bg-slate-900 text-amber-300 shadow-xs' : 'text-slate-600'
                }`}
              >
                🍺 2. Bar Redemption ({vouchers.length})
              </button>
            </div>

            <Link
              href="/admin"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-white text-xs font-bold transition flex items-center gap-1"
            >
              <span>←</span>
              <span>Admin Home</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {activeTab === 'storefront' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Customer Personalisation Form */}
            <form
              onSubmit={handleSimulatePurchase}
              className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 min-w-0"
            >
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 block mb-1">
                  Give the Gift of Porlock Weir
                </span>
                <h2 className="text-2xl font-serif font-bold text-slate-900">
                  Buy a Ship Inn Gift Voucher
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Redeemable on dining, Exmoor ales &amp; overnight coastal stays. Valid for 12 months with partial balances honoured.
                </p>
              </div>

              {/* Occasion Theme */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">1. Choose Voucher Design</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(THEMES) as VoucherTheme[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border-2 transition cursor-pointer ${
                        theme === t
                          ? 'bg-slate-900 text-amber-300 border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {THEMES[t].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">2. Select Voucher Value</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
                  {PRESET_AMOUNTS.map((p) => {
                    const selected = !customAmount && amount === p.value
                    return (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => {
                          setAmount(p.value)
                          setCustomAmount('')
                        }}
                        className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                          selected
                            ? 'bg-amber-50 border-amber-500 text-slate-950'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <div className="text-lg font-extrabold">{p.label}</div>
                        <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{p.desc}</div>
                      </button>
                    )
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Or custom (£15–£500):</span>
                  <input
                    type="number"
                    min={15}
                    max={500}
                    step={5}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder="e.g. 75"
                    className="w-28 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Personalisation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="e.g. Mum & Dad"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">From</label>
                  <input
                    type="text"
                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Personal Gift Message</label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={220}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              {/* Delivery Choice */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">3. Delivery Option</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('buyer')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                      deliveryMode === 'buyer'
                        ? 'bg-white border-blue-600 text-blue-950 shadow-2xs'
                        : 'bg-transparent border-slate-200 text-slate-600'
                    }`}
                  >
                    🖨️ Email to Me (to print / give in card)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('recipient')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                      deliveryMode === 'recipient'
                        ? 'bg-white border-blue-600 text-blue-950 shadow-2xs'
                        : 'bg-transparent border-slate-200 text-slate-600'
                    }`}
                  >
                    📧 Email Directly to Recipient
                  </button>
                </div>
                {deliveryMode === 'recipient' && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Optional Scheduled Delivery Date (e.g. Christmas Morning or Birthday)
                    </label>
                    <input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={simulatingPay}
                className="w-full py-3.5 px-5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-2xl text-sm sm:text-base shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {simulatingPay
                  ? 'Simulating Stripe Payment...'
                  : `💳 Simulate Stripe Checkout — £${effectiveAmount.toFixed(2)} (DEMO)`}
              </button>
              <p className="text-[11px] text-center text-slate-400">
                In live production, this opens Stripe Checkout (Apple Pay, Google Pay &amp; Card) directly into The Ship Inn’s bank account.
              </p>
            </form>

            {/* RIGHT: Real-Time Luxury Voucher Card Preview + Issued Success */}
            <div className="lg:col-span-7 space-y-5 min-w-0">
              <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Live Personalised Voucher Preview (Scannable QR)
                  </span>
                  <a
                    href={buildPdfUrl({
                      amount: effectiveAmount,
                      recipient,
                      sender,
                      message,
                      code: previewCode,
                      theme,
                      expiresAt: expiryPreview
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-blue-700 hover:text-blue-900 underline"
                  >
                    📄 Open Printable PDF ↗
                  </a>
                </div>

                {theme === 'banknote' ? (
                  /* VINTAGE BANKNOTE EDITION */
                  <div className="rounded-2xl overflow-hidden border-2 border-[#1b2b44] bg-[#FAF6E9] shadow-lg">
                    {/* Top Banknote Artwork with £ Value stamped cleanly */}
                    <div className="relative bg-[#FAF6E9]">
                      <img
                        src="/images/ship-inn-voucher.avif"
                        alt="The Ship Inn Monetary Voucher"
                        className="w-full h-auto block"
                      />
                      <div className="absolute bottom-[10%] left-1/2 -translate-x-1/2 bg-[#FAF6E9]/95 border-2 border-[#1b2b44] rounded-lg px-4 sm:px-6 py-1 sm:py-1.5 shadow-sm">
                        <span className="font-serif font-extrabold text-xl sm:text-3xl text-[#1b2b44] tracking-tight">
                          £{effectiveAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Matching Parchment Personalisation & REAL QR Stub */}
                    <div className="p-4 sm:p-5 border-t-2 border-dashed border-[#1b2b44]/30 flex flex-col sm:flex-row items-stretch justify-between gap-4">
                      <div className="flex-1 min-w-0 space-y-2">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                            Presented To
                          </span>
                          <span className="font-serif font-bold text-lg sm:text-xl text-[#1b2b44] break-words">
                            {recipient || 'A Special Guest'}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm italic text-slate-700 leading-relaxed bg-white/75 border border-amber-900/15 rounded-xl p-3">
                          “{message || 'Enjoy roaring log fires, Exmoor ales & harbourside dining!'}”
                        </p>

                        <div className="text-xs text-slate-600">
                          From: <strong className="text-slate-900">{sender || 'A Friend'}</strong> &nbsp;•&nbsp; Valid
                          until <strong>{expiryPreview}</strong>
                        </div>

                        <div className="bg-[#1b2b44] text-white rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-amber-300 font-bold block">
                              Unique Voucher Code
                            </span>
                            <span className="font-mono font-extrabold text-sm">{previewCode}</span>
                          </div>
                          <span className="text-[10px] text-slate-300">Tel: 01643 863288</span>
                        </div>
                      </div>

                      {/* Real Scannable QR Code */}
                      <div className="sm:w-32 shrink-0 bg-white rounded-xl border border-slate-300 p-2.5 flex flex-col items-center justify-center text-center shadow-2xs">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`QR Code for ${previewCode}`}
                            className="w-24 h-24 object-contain"
                          />
                        ) : (
                          <div className="w-24 h-24 bg-slate-100 rounded animate-pulse" />
                        )}
                        <span className="text-[9px] font-extrabold text-[#1b2b44] mt-1 tracking-wide">
                          SCAN AT BAR
                        </span>
                        <span className="text-[8px] text-slate-400">TO REDEEM</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* CHRISTMAS / BIRTHDAY LUXURY CARD + REAL QR */
                  <div
                    className={`rounded-2xl bg-gradient-to-br ${activeTheme.cardBg} border-2 ${activeTheme.border} p-5 sm:p-6 text-white shadow-lg relative overflow-hidden`}
                  >
                    <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/15">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-white p-1.5 shrink-0 flex items-center justify-center">
                          <img
                            src="/images/the_ship_inn2.webp"
                            alt="The Ship Inn"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div>
                          <div className={`text-[10px] font-extrabold tracking-widest uppercase ${activeTheme.accent}`}>
                            {activeTheme.badge}
                          </div>
                          <div className="text-xl font-serif font-bold leading-tight">The Ship Inn</div>
                          <div className="text-[11px] text-slate-300">Porlock Weir Harbour • Exmoor</div>
                        </div>
                      </div>

                      <div className="bg-white text-slate-950 rounded-xl px-3.5 py-2 text-center shrink-0 shadow">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Value</div>
                        <div className="text-2xl font-serif font-extrabold leading-none">
                          £{effectiveAmount.toFixed(0)}
                        </div>
                      </div>
                    </div>

                    <div className="py-4 space-y-2.5">
                      <div className="text-xs text-slate-300">
                        Presented to:{' '}
                        <span className="text-white font-bold text-base ml-1">{recipient || 'A Special Guest'}</span>
                      </div>
                      <div className="bg-white/10 border border-white/15 rounded-xl p-3.5 text-xs sm:text-sm italic text-slate-100 leading-relaxed">
                        “{message || 'Enjoy roaring log fires, Exmoor ales & harbourside dining!'}”
                      </div>
                      <div className="text-xs text-slate-300">
                        With love from: <span className="text-white font-bold ml-1">{sender || 'A Friend'}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-3">
                      <div className="text-[11px] text-slate-300 space-y-0.5">
                        <span className={`font-mono font-bold text-sm block ${activeTheme.accent}`}>{previewCode}</span>
                        <span className="block text-[10px] text-slate-300">Valid until {expiryPreview}</span>
                        <span className="block text-[10px] text-slate-400">
                          Tel: 01643 863288 • www.theshipinnporlockweir.co.uk
                        </span>
                      </div>

                      <div className="bg-white rounded-xl p-1.5 shrink-0 text-center shadow">
                        {qrDataUrl && (
                          <img src={qrDataUrl} alt={`QR for ${previewCode}`} className="w-16 h-16 object-contain" />
                        )}
                        <span className="block text-[7.5px] font-extrabold text-slate-900 mt-0.5">SCAN AT BAR</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Issued Success Card */}
              {justIssued && (
                <div className="bg-emerald-50 border-2 border-emerald-400 rounded-3xl p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-emerald-950">
                      ✅ Demo Voucher Issued: <span className="font-mono">{justIssued.code}</span>
                    </span>
                    <span className="text-xs font-bold bg-emerald-200 text-emerald-950 px-2.5 py-0.5 rounded-full">
                      £{justIssued.amount.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    Try scanning the QR code above with your phone camera, or click below to download the printable PDF voucher or test redeeming it at the bar!
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <a
                      href={buildPdfUrl(justIssued)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-white text-xs font-bold transition"
                    >
                      📄 Download Printable PDF Voucher ↗
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCode(justIssued.code)
                        setActiveTab('admin')
                      }}
                      className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer"
                    >
                      🍺 Test Redeeming at Bar →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* TAB 2: BAR STAFF REDEMPTION & ACCOUNTING LEDGER */
          <div className="space-y-5">
            {/* Accounting Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Vouchers Sold</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">£{totals.sold.toFixed(2)}</div>
                <div className="text-[11px] text-slate-400">{vouchers.length} vouchers issued</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Redeemed at Bar</div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-1">£{totals.redeemed.toFixed(2)}</div>
                <div className="text-[11px] text-slate-400">Logged with date &amp; table notes</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Outstanding Liability
                </div>
                <div className="text-2xl font-extrabold text-amber-700 mt-1">£{totals.remaining.toFixed(2)}</div>
                <div className="text-[11px] text-slate-400">Unspent balance for bookkeeping</div>
              </div>
            </div>

            {adminToast && (
              <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-2">
                <span>✅ {adminToast}</span>
                <button type="button" onClick={() => setAdminToast(null)} className="text-xs underline cursor-pointer">
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Voucher Lookup List */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3 min-w-0">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">Scan QR or Search Voucher Code</h2>
                  <span className="text-[11px] text-slate-400">Tap any row</span>
                </div>
                <input
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  placeholder="Search SHIP-XXXX or guest name..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />

                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {filteredVouchers.map((v) => {
                    const statusBadge =
                      v.remaining === 0
                        ? { text: 'REDEEMED', cls: 'bg-slate-200 text-slate-600' }
                        : v.remaining < v.amount
                          ? { text: 'PARTIAL', cls: 'bg-amber-100 text-amber-900' }
                          : { text: 'ACTIVE', cls: 'bg-emerald-100 text-emerald-900' }
                    return (
                      <button
                        key={v.code}
                        type="button"
                        onClick={() => setSelectedCode(v.code)}
                        className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                          activeVoucher?.code === v.code
                            ? 'bg-blue-50/70 border-blue-500 shadow-2xs'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-extrabold text-xs text-slate-900">{v.code}</span>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${statusBadge.cls}`}>
                            {statusBadge.text}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-1 text-xs">
                          <span className="text-slate-600 truncate">{v.recipient}</span>
                          <span className="font-bold text-slate-900">
                            £{v.remaining.toFixed(2)}{' '}
                            <span className="text-[10px] text-slate-400 font-normal">/ £{v.amount.toFixed(0)}</span>
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Right: Selected Voucher Redemption Panel */}
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs min-w-0">
                {activeVoucher ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Selected Voucher
                        </span>
                        <h3 className="font-mono text-2xl font-extrabold text-slate-900">{activeVoucher.code}</h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          For <strong>{activeVoucher.recipient}</strong> (from {activeVoucher.sender}) • Expires{' '}
                          {activeVoucher.expiresAt}
                        </p>
                      </div>
                      <div className="text-right bg-slate-900 text-white rounded-2xl px-4 py-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                          Remaining Balance
                        </div>
                        <div className="text-2xl font-extrabold">£{activeVoucher.remaining.toFixed(2)}</div>
                        <div className="text-[10px] text-slate-400">Original value £{activeVoucher.amount.toFixed(2)}</div>
                      </div>
                    </div>

                    {activeVoucher.remaining > 0 ? (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                          Redeem Full or Partial Spend at Bar
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Amount to Deduct (£)
                            </label>
                            <input
                              type="number"
                              step="0.50"
                              min="0.50"
                              max={activeVoucher.remaining}
                              value={deductInput}
                              onChange={(e) => setDeductInput(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Staff Note / Table No.
                            </label>
                            <input
                              type="text"
                              value={deductNote}
                              onChange={(e) => setDeductNote(e.target.value)}
                              placeholder="e.g. Table 6 Dinner"
                              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleRedeem(false)}
                            className="px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition cursor-pointer"
                          >
                            ✂️ Deduct Partial Amount
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRedeem(true)}
                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                          >
                            ✅ Redeem Full Remaining (£{activeVoucher.remaining.toFixed(2)})
                          </button>
                          <a
                            href={buildPdfUrl(activeVoucher)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition"
                          >
                            📄 View PDF ↗
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 text-xs font-semibold text-slate-600">
                        This voucher has been fully redeemed (£0.00 remaining).
                      </div>
                    )}

                    {/* Audit History */}
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                        Redemption Audit Log
                      </h4>
                      {activeVoucher.history.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No redemptions recorded yet.</p>
                      ) : (
                        <ul className="space-y-2">
                          {activeVoucher.history.map((h, i) => (
                            <li
                              key={i}
                              className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
                            >
                              <div>
                                <span className="font-bold text-slate-800">{h.note}</span>
                                <span className="block text-[10px] text-slate-400">{h.date}</span>
                              </div>
                              <span className="font-extrabold text-rose-700">-£{h.amount.toFixed(2)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Select a voucher on the left to inspect or redeem.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
