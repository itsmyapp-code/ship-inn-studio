'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import Link from 'next/link'
import AdminHelpButton from '@/components/AdminHelpButton'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

type VoucherTheme = 'banknote' | 'christmas' | 'birthday'
type VoucherSource = 'stripe' | 'bar_cash' | 'bar_card' | 'complimentary' | 'promo'
type VoucherDepartment = 'Food & Drink' | 'Drink Only' | 'Accommodation'

const isPaidVoucher = (v: { source: VoucherSource }) =>
  v.source === 'stripe' || v.source === 'bar_cash' || v.source === 'bar_card'

interface RedemptionEntry {
  date: string
  dateIso: string // YYYY-MM-DD for date-range reporting
  amount: number
  department: VoucherDepartment
  ref?: string
}

interface ExtensionEntry {
  date: string
  authorizedBy: string
  reason: string
  previousExpiry: string
  newExpiry: string
}

interface DemoVoucher {
  code: string
  amount: number
  remaining: number
  recipient: string
  sender: string
  purchaserName: string
  purchaserEmail: string
  source: VoucherSource
  stripePaymentId?: string
  compReason?: string
  campaignName?: string
  maxRedemptions?: number
  redemptionsCount?: number
  message: string
  theme: VoucherTheme
  issuedAt: string
  issuedDateIso: string // YYYY-MM-DD
  expiresAt: string
  expiresDateIso: string // YYYY-MM-DD for automatic expiry detection
  deliveryMode: 'buyer' | 'recipient'
  scheduledDate?: string
  history: RedemptionEntry[]
  extensions?: ExtensionEntry[]
}

const DEPARTMENTS: { value: VoucherDepartment; icon: string; badgeCls: string }[] = [
  { value: 'Food & Drink', icon: '🍽️', badgeCls: 'bg-blue-100 text-blue-900 border-blue-200' },
  { value: 'Drink Only', icon: '🍺', badgeCls: 'bg-amber-100 text-amber-900 border-amber-200' },
  { value: 'Accommodation', icon: '🛏️', badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200' }
]

const PRESET_AMOUNTS = [
  { value: 25, label: '£25', desc: 'Fireside Drinks & Nibbles' },
  { value: 50, label: '£50', desc: 'Dinner for Two by the Sea' },
  { value: 100, label: '£100', desc: 'Luxury Dining & Fine Wine' },
  { value: 150, label: '£150', desc: 'Overnight Coastal Break' }
]

const COMP_REASONS = [
  'Charity Raffle Prize',
  'Guest Goodwill / Service Apology',
  'Local Community / VIP Gift',
  'Staff Recognition'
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

function generateDemoCode(prefix = 'SHIP'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const pick = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return `${prefix}-${pick(4)}-${pick(4)}`
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function oneYearAheadIso(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

function formatDateUk(iso: string): string {
  const parts = iso.split('-')
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  const d = new Date(`${iso}T12:00:00`)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB')
}

function formatNowUk(): string {
  const d = new Date()
  const datePart = d.toLocaleDateString('en-GB') // DD/MM/YYYY
  const timePart = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${datePart} ${timePart}`
}

function extractVoucherCode(raw: string): string {
  const match = raw.match(/(SHIP|COMP|PROMO)-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}/i)
  return match ? match[0].toUpperCase() : raw.trim().toUpperCase()
}

function isVoucherExpired(v: DemoVoucher): boolean {
  return v.expiresDateIso < todayIso()
}

function isPromoCapReached(v: DemoVoucher): boolean {
  return v.source === 'promo' && Boolean(v.maxRedemptions) && (v.redemptionsCount || 0) >= (v.maxRedemptions || 0)
}

function getVoucherStatus(v: DemoVoucher): 'EXPIRED' | 'CAP REACHED' | 'REDEEMED' | 'PARTIAL' | 'ACTIVE' {
  if (v.source === 'promo') {
    if (isVoucherExpired(v)) return 'EXPIRED'
    if (isPromoCapReached(v)) return 'CAP REACHED'
    return 'ACTIVE'
  }
  if (v.remaining <= 0) return 'REDEEMED'
  if (isVoucherExpired(v)) return 'EXPIRED'
  if (v.remaining < v.amount) return 'PARTIAL'
  return 'ACTIVE'
}

const INITIAL_VOUCHERS: DemoVoucher[] = [
  {
    code: 'PROMO-XMAS-5GBP',
    amount: 5,
    remaining: 5,
    recipient: 'Email Campaign Subscribers (First 50 Guests)',
    sender: 'The Ship Inn Email Campaigns',
    purchaserName: 'Email Campaign Promo (Capped)',
    purchaserEmail: 'hello@theshipinnporlockweir.co.uk',
    source: 'promo',
    campaignName: 'Christmas Warm-Up 2026',
    maxRedemptions: 50,
    redemptionsCount: 12,
    message: 'Show this QR code at the bar for £5.00 off your next Food, Drink or Accommodation spend.',
    theme: 'christmas',
    issuedAt: '02/12/2026 10:00',
    issuedDateIso: '2026-12-02',
    expiresAt: '28/02/2027',
    expiresDateIso: '2027-02-28',
    deliveryMode: 'recipient',
    history: [
      { date: '02/12/2026 13:10', dateIso: '2026-12-02', amount: 5, department: 'Food & Drink', ref: 'Scan #12 (Table 3)' },
      { date: '02/12/2026 12:40', dateIso: '2026-12-02', amount: 5, department: 'Drink Only', ref: 'Scan #11 (Saloon Bar)' }
    ]
  },
  {
    code: 'SHIP-DEMO-7924',
    amount: 50,
    remaining: 50,
    recipient: 'Sarah & Tom (Live QR Sample)',
    sender: 'Martin',
    purchaserName: 'Martin Cozens',
    purchaserEmail: 'martin@example.co.uk',
    source: 'stripe',
    stripePaymentId: 'pi_3ShipDemo7924A1bC',
    message: 'Wishing you a cosy evening of roaring log fires, Exmoor ales & harbourside dining at The Ship Inn!',
    theme: 'banknote',
    issuedAt: '02/12/2026 15:00',
    issuedDateIso: '2026-12-02',
    expiresAt: '02/12/2027',
    expiresDateIso: '2027-12-02',
    deliveryMode: 'buyer',
    history: []
  },
  {
    code: 'SHIP-7X4K-9M2P',
    amount: 50,
    remaining: 50,
    recipient: 'Sarah & Tom Henderson',
    sender: 'Mum & Dad',
    purchaserName: 'Margaret Henderson',
    purchaserEmail: 'margaret.henderson@example.co.uk',
    source: 'stripe',
    stripePaymentId: 'pi_3Ship7X4K9M2PdE',
    message: 'Happy Anniversary! Enjoy a lovely seafood supper by the harbour.',
    theme: 'banknote',
    issuedAt: '01/12/2026 11:24',
    issuedDateIso: '2026-12-01',
    expiresAt: '01/12/2027',
    expiresDateIso: '2027-12-01',
    deliveryMode: 'buyer',
    history: []
  },
  {
    code: 'SHIP-XMAS-2026',
    amount: 100,
    remaining: 42,
    recipient: 'David Collins',
    sender: 'Claire',
    purchaserName: 'Claire Collins',
    purchaserEmail: 'claire.c@example.co.uk',
    source: 'stripe',
    stripePaymentId: 'pi_3ShipXmas2026Fg',
    message: 'Merry Christmas! Treat yourself to Sunday roasts & Exmoor Gold.',
    theme: 'christmas',
    issuedAt: '28/11/2026 16:10',
    issuedDateIso: '2026-11-28',
    expiresAt: '28/11/2027',
    expiresDateIso: '2027-11-28',
    deliveryMode: 'recipient',
    history: [
      { date: '01/12/2026 19:45', dateIso: '2026-12-01', amount: 42, department: 'Food & Drink', ref: 'Table 4' },
      { date: '02/12/2026 13:15', dateIso: '2026-12-02', amount: 16, department: 'Drink Only', ref: 'Saloon Bar' }
    ]
  },
  {
    code: 'COMP-RAFF-2026',
    amount: 40,
    remaining: 40,
    recipient: 'Porlock Village Hall Raffle Winner',
    sender: 'The Ship Inn Team',
    purchaserName: 'Issued by Management (Free)',
    purchaserEmail: 'hello@theshipinnporlockweir.co.uk',
    source: 'complimentary',
    compReason: 'Charity Raffle Prize',
    message: 'Congratulations on winning our Porlock Village Charity Raffle prize — enjoy lunch on us!',
    theme: 'banknote',
    issuedAt: '25/11/2026 14:00',
    issuedDateIso: '2026-11-25',
    expiresAt: '25/11/2027',
    expiresDateIso: '2027-11-25',
    deliveryMode: 'buyer',
    history: []
  },
  {
    code: 'SHIP-WEIR-150B',
    amount: 150,
    remaining: 0,
    recipient: 'Emma & Jack',
    sender: 'The Office Team',
    purchaserName: 'James Patel',
    purchaserEmail: 'j.patel@example.co.uk',
    source: 'stripe',
    stripePaymentId: 'pi_3ShipWeir150BhJ',
    message: 'Congratulations on the new home — enjoy a relaxing weekend break!',
    theme: 'birthday',
    issuedAt: '15/11/2026 09:32',
    issuedDateIso: '2026-11-15',
    expiresAt: '15/11/2027',
    expiresDateIso: '2027-11-15',
    deliveryMode: 'buyer',
    history: [
      { date: '22/11/2026 10:15', dateIso: '2026-11-22', amount: 150, department: 'Accommodation', ref: 'Room 2 Stay' }
    ]
  },
  {
    code: 'SHIP-EXP1-2025',
    amount: 50,
    remaining: 32,
    recipient: 'Robert & Linda Grant',
    sender: 'Sophie Grant',
    purchaserName: 'Sophie Grant',
    purchaserEmail: 'sophie.g@example.co.uk',
    source: 'stripe',
    stripePaymentId: 'pi_3ShipExp12025Km',
    message: 'Enjoy a cosy afternoon pint & lunch at Porlock Weir!',
    theme: 'banknote',
    issuedAt: '10/11/2025 15:05',
    issuedDateIso: '2025-11-10',
    expiresAt: '10/11/2026',
    expiresDateIso: '2026-11-10',
    deliveryMode: 'buyer',
    history: [
      { date: '14/03/2026 14:20', dateIso: '2026-03-14', amount: 18, department: 'Drink Only', ref: 'Harbour Lawn' }
    ]
  }
]

export default function VoucherDemoClient() {
  const [activeTab, setActiveTab] = useState<'storefront' | 'admin' | 'reports' | 'balance'>('storefront')

  // Storefront state
  const [theme, setTheme] = useState<VoucherTheme>('banknote')
  const [amount, setAmount] = useState<number>(50)
  const [customAmount, setCustomAmount] = useState<string>('')
  const [recipient, setRecipient] = useState<string>('Sarah & Tom')
  const [sender, setSender] = useState<string>('Martin')
  const [buyerEmail, setBuyerEmail] = useState<string>('martin@example.co.uk')
  const [message, setMessage] = useState<string>(
    'Wishing you a cosy evening of roaring log fires, Exmoor ales & harbourside dining at The Ship Inn!'
  )
  const [deliveryMode, setDeliveryMode] = useState<'buyer' | 'recipient'>('buyer')
  const [scheduledDate, setScheduledDate] = useState<string>('')
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(true)
  const [simulatingPay, setSimulatingPay] = useState(false)
  const [justIssued, setJustIssued] = useState<DemoVoucher | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')

  // Staff Redemption Ledger state
  const [vouchers, setVouchers] = useState<DemoVoucher[]>(INITIAL_VOUCHERS)
  const [searchCode, setSearchCode] = useState<string>('')
  const [selectedCode, setSelectedCode] = useState<string>('')
  const [deductInput, setDeductInput] = useState<string>('0.00')
  const [deductDept, setDeductDept] = useState<VoucherDepartment>('Food & Drink')
  const [deductRef, setDeductRef] = useState<string>('')
  const [adminToast, setAdminToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Live Bar Camera & Handheld 2D USB/Bluetooth Scanner state
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scannerMsg, setScannerMsg] = useState<string>('')
  const [handheldInput, setHandheldInput] = useState<string>('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanIntervalRef = useRef<number | null>(null)
  const handheldInputRef = useRef<HTMLInputElement | null>(null)
  const selectedCardRef = useRef<HTMLDivElement | null>(null)
  const wedgeBufferRef = useRef<string>('')
  const wedgeTimerRef = useRef<number | null>(null)

  // Manager Override: Reactivate / Extend Expired Voucher state
  const [showExtendForm, setShowExtendForm] = useState(false)
  const [extendNewDate, setExtendNewDate] = useState<string>(() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 3)
    return d.toISOString().slice(0, 10)
  })
  const [extendBy, setExtendBy] = useState<string>('')
  const [extendReason, setExtendReason] = useState<string>('')

  // Walk-in Bar Sale & Complimentary / Free Voucher creator state
  const [showCompForm, setShowCompForm] = useState(false)
  const [barIssueMode, setBarIssueMode] = useState<'bar_card' | 'bar_cash' | 'complimentary'>('bar_card')
  const [compAmount, setCompAmount] = useState<string>('50')
  const [compRecipient, setCompRecipient] = useState<string>('')
  const [barPurchaserName, setBarPurchaserName] = useState<string>('')
  const [barPurchaserEmail, setBarPurchaserEmail] = useState<string>('')
  const [barCardStockCode, setBarCardStockCode] = useState<string>('')
  const [compReason, setCompReason] = useState<string>(COMP_REASONS[0])
  const [compTheme, setCompTheme] = useState<VoucherTheme>('banknote')
  const [compMessage, setCompMessage] = useState<string>(
    'Enjoy a cosy evening of roaring log fires, Exmoor ales & harbourside dining at The Ship Inn!'
  )

  // Lost Voucher Recovery (Resend PDF email) state
  const [showResendBox, setShowResendBox] = useState(false)
  const [resendEmail, setResendEmail] = useState<string>('')

  // Reports Tab filters
  const [reportFrom, setReportFrom] = useState<string>('2025-01-01')
  const [reportTo, setReportTo] = useState<string>('2027-12-31')
  const [reportDept, setReportDept] = useState<'ALL' | VoucherDepartment>('ALL')
  const [reportSource, setReportSource] = useState<'ALL' | 'stripe' | 'bar' | 'complimentary' | 'promo' | 'expired'>('ALL')

  // Customer Balance Checker state
  const [balanceQuery, setBalanceQuery] = useState<string>('SHIP-XMAS-2026')
  const [checkedCode, setCheckedCode] = useState<string>('SHIP-XMAS-2026')

  const effectiveAmount = customAmount ? Math.max(15, Math.min(500, Number(customAmount) || 50)) : amount
  const activeTheme = THEMES[theme]
  const expiryIso = useMemo(() => {
    if (scheduledDate) {
      const base = new Date(`${scheduledDate}T12:00:00`)
      if (!Number.isNaN(base.getTime())) {
        base.setFullYear(base.getFullYear() + 1)
        return base.toISOString().slice(0, 10)
      }
    }
    return oneYearAheadIso()
  }, [scheduledDate])
  const expiryPreview = useMemo(() => formatDateUk(expiryIso), [expiryIso])
  const previewCode = justIssued?.code || 'SHIP-DEMO-7924'

  const handleScannedCode = (rawInput: string, viaLabel = '2D Handheld Scanner') => {
    const code = extractVoucherCode(rawInput)
    if (!code) return
    setSearchCode('')
    setSelectedCode(code)
    setShowExtendForm(false)
    // Keep the clean extracted code visible & highlighted so staff see what scanned (and the next scan overwrites it)
    setHandheldInput(code)
    setTimeout(() => {
      handheldInputRef.current?.select()
      selectedCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }, 60)

    const found = vouchers.find((v) => v.code.toUpperCase() === code)
    if (!found) {
      setAdminToast({ type: 'error', text: `⚠️ ${viaLabel}: No voucher found matching "${code}".` })
    } else if (isVoucherExpired(found)) {
      setAdminToast({
        type: 'error',
        text: `⛔ ${viaLabel}: ${code} EXPIRED on ${found.expiresAt} — Redemption blocked (Manager Override available below).`
      })
    } else {
      setAdminToast({
        type: 'success',
        text: `✅ ${viaLabel}: Loaded ${code} (£${found.remaining.toFixed(2)} remaining — ${found.recipient}).`
      })
    }
  }

  const handleReactivateVoucher = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeVoucher) return
    const mgr = extendBy.trim()
    const reason = extendReason.trim()
    if (!mgr || !reason || !extendNewDate || extendNewDate <= todayIso()) {
      setAdminToast({
        type: 'error',
        text: 'Please enter a future expiry date, the name of the person authorising it, and a genuine reason.'
      })
      return
    }

    const newExpiryUk = formatDateUk(extendNewDate)
    const entry: ExtensionEntry = {
      date: formatNowUk(),
      authorizedBy: mgr,
      reason,
      previousExpiry: activeVoucher.expiresAt,
      newExpiry: newExpiryUk
    }

    setVouchers((prev) =>
      prev.map((v) =>
        v.code === activeVoucher.code
          ? {
            ...v,
            expiresDateIso: extendNewDate,
            expiresAt: newExpiryUk,
            extensions: [entry, ...(v.extensions || [])]
          }
          : v
      )
    )
    setShowExtendForm(false)
    setExtendBy('')
    setExtendReason('')
    setAdminToast({
      type: 'success',
      text: `🔓 Voucher ${activeVoucher.code} reactivated until ${newExpiryUk} by ${mgr} (logged in audit trail).`
    })
  }

  // Global USB / Bluetooth 2D Handheld Scanner (HID keyboard wedge) listener when on Bar Admin tab
  useEffect(() => {
    if (activeTab !== 'admin') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      // If user is typing in a normal input/textarea/select (other than handheld box), ignore
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return

      if (e.key === 'Enter' && wedgeBufferRef.current.length >= 6) {
        e.preventDefault()
        const scanned = wedgeBufferRef.current
        wedgeBufferRef.current = ''
        handleScannedCode(scanned, '2D Handheld Scanner')
        return
      }

      if (e.key.length === 1) {
        wedgeBufferRef.current += e.key
        if (wedgeTimerRef.current) window.clearTimeout(wedgeTimerRef.current)
        wedgeTimerRef.current = window.setTimeout(() => {
          wedgeBufferRef.current = ''
        }, 300)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeTab, vouchers])

  // Stop camera cleanly on unmount or close
  const stopCamera = () => {
    if (scanIntervalRef.current) {
      window.clearInterval(scanIntervalRef.current)
      scanIntervalRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setScannerOpen(false)
    setScannerMsg('')
  }

  useEffect(() => {
    return () => {
      if (scanIntervalRef.current) {
        window.clearInterval(scanIntervalRef.current)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])

  const startBarScanner = async () => {
    setScannerOpen(true)
    setScannerMsg('Starting camera...')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      setScannerMsg('Point camera at the voucher QR code (hold ~30cm back on desktop webcams)...')

      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      scanIntervalRef.current = window.setInterval(() => {
        const video = videoRef.current
        if (!streamRef.current || !video || !ctx) return
        if (video.readyState !== video.HAVE_ENOUGH_DATA || video.videoWidth === 0) return

        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'dontInvert'
        })

        if (decoded?.data) {
          const foundCode = extractVoucherCode(decoded.data)
          stopCamera()
          if (activeTab === 'balance') {
            setBalanceQuery(foundCode)
            setCheckedCode(foundCode)
          } else {
            handleScannedCode(foundCode, 'Camera QR Scanner')
          }
        }
      }, 180)
    } catch {
      setScannerMsg(
        'Camera permission denied or no camera found. Please allow camera access in your browser bar (or use a 2D handheld scanner / type the code).'
      )
    }
  }

  // Fetch live claimed 1-use promo vouchers from /api/demo-vouchers/claim & sync into Bar Admin
  useEffect(() => {
    fetch('/api/demo-vouchers/claim', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!data?.success || !Array.isArray(data.claims) || data.claims.length === 0) return
        const mapped: DemoVoucher[] = data.claims.map((c: any) => ({
          code: c.code,
          amount: Number(c.amount) || 5,
          remaining: c.redeemed ? 0 : Number(c.amount) || 5,
          recipient: c.email,
          sender: 'The Ship Inn Email Campaigns',
          purchaserName: `1-Use Claim (${c.email})`,
          purchaserEmail: c.email,
          source: 'promo',
          campaignName: `${c.campaignName} (1-Use)`,
          maxRedemptions: 1,
          redemptionsCount: c.redeemed ? 1 : 0,
          message: `Personal 1-use £${Number(c.amount || 5).toFixed(2)} voucher claimed by ${c.email}.`,
          theme: 'christmas',
          issuedAt: c.claimedAt,
          issuedDateIso: c.claimedDateIso,
          expiresAt: c.expiresAt,
          expiresDateIso: c.expiresDateIso,
          deliveryMode: 'recipient',
          history: c.redeemed
            ? [
              {
                date: c.redeemedAt || c.claimedAt,
                dateIso: c.redeemedDateIso || c.claimedDateIso,
                amount: Number(c.amount) || 5,
                department: c.redeemedDepartment || 'Food & Drink',
                ref: c.redeemedRef || '1-Use Redeemed'
              }
            ]
            : []
        }))

        setVouchers((prev) => {
          const existingCodes = new Set(mapped.map((m) => m.code))
          return [...mapped, ...prev.filter((p) => !existingCodes.has(p.code))]
        })
      })
      .catch(() => { })
  }, [])

  // If opened by scanning a QR code (?code=SHIP-...), jump straight to Bar Redemption tab!
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const scannedCode = params.get('code')?.trim().toUpperCase()
    if (scannedCode) {
      setActiveTab('admin')
      setSearchCode(scannedCode)
      setSelectedCode(scannedCode)
      setAdminToast({ type: 'success', text: `QR Code scanned: ${scannedCode}` })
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
      .catch(() => { })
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
    if (!acceptedTerms) return
    setSimulatingPay(true)
    setTimeout(() => {
      const nowIso = todayIso()
      const nowLabel = formatNowUk()
      const newVoucher: DemoVoucher = {
        code: generateDemoCode('SHIP'),
        amount: effectiveAmount,
        remaining: effectiveAmount,
        recipient: recipient.trim() || 'A Special Guest',
        sender: sender.trim() || 'A Friend',
        purchaserName: sender.trim() || 'Online Guest',
        purchaserEmail: buyerEmail.trim() || 'guest@example.co.uk',
        source: 'stripe',
        stripePaymentId: `pi_3Ship${Math.random().toString(36).slice(2, 12).toUpperCase()}`,
        message: message.trim() || 'Enjoy a wonderful visit to The Ship Inn, Porlock Weir!',
        theme,
        issuedAt: nowLabel,
        issuedDateIso: nowIso,
        expiresAt: expiryPreview,
        expiresDateIso: expiryIso,
        deliveryMode,
        scheduledDate: scheduledDate || undefined,
        history: []
      }
      setVouchers((prev) => [newVoucher, ...prev])
      setJustIssued(newVoucher)
      setSelectedCode(newVoucher.code)
      setBalanceQuery(newVoucher.code)
      setCheckedCode(newVoucher.code)
      setSimulatingPay(false)
    }, 650)
  }

  const handleCreateCompVoucher = (e: React.FormEvent) => {
    e.preventDefault()
    const val = Math.max(5, Math.min(500, Number(compAmount) || 25))
    const nowIso = todayIso()
    const nowLabel = formatNowUk()
    const isFree = barIssueMode === 'complimentary'
    const customStockCode = barCardStockCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
    const code = customStockCode || generateDemoCode(isFree ? 'COMP' : 'BAR')
    const oneYrIso = oneYearAheadIso()

    const newVoucher: DemoVoucher = {
      code,
      amount: val,
      remaining: val,
      recipient: compRecipient.trim() || (isFree ? `${compReason} Recipient` : 'Walk-in Guest'),
      sender: isFree ? 'The Ship Inn Management' : barPurchaserName.trim() || 'Walk-in Bar Purchase',
      purchaserName: isFree
        ? 'Issued by Management (Free)'
        : barPurchaserName.trim() || (barIssueMode === 'bar_cash' ? 'Walk-in Guest (Cash)' : 'Walk-in Guest (Bar Card)'),
      purchaserEmail: barPurchaserEmail.trim() || 'hello@theshipinnporlockweir.co.uk',
      source: barIssueMode,
      compReason: isFree
        ? compReason
        : barIssueMode === 'bar_cash'
          ? 'Paid at Bar (Cash Till)'
          : 'Paid at Bar (PDQ Card)',
      message: compMessage.trim() || 'Enjoy a wonderful visit to The Ship Inn, Porlock Weir!',
      theme: compTheme,
      issuedAt: nowLabel,
      issuedDateIso: nowIso,
      expiresAt: formatDateUk(oneYrIso),
      expiresDateIso: oneYrIso,
      deliveryMode: 'buyer',
      history: []
    }
    setVouchers((prev) => [newVoucher, ...prev])
    setSelectedCode(newVoucher.code)
    setShowCompForm(false)
    setCompRecipient('')
    setBarPurchaserName('')
    setBarPurchaserEmail('')
    setBarCardStockCode('')
    setAdminToast({
      type: 'success',
      text: isFree
        ? `Free complimentary voucher ${newVoucher.code} (£${val.toFixed(2)} — ${compReason}) created! Ready to print or email.`
        : `Walk-in bar voucher ${newVoucher.code} (£${val.toFixed(2)} — ${barIssueMode === 'bar_cash' ? 'Paid Cash' : 'Paid PDQ Card'}) logged in the master ledger! Ready to print or hand over.`
    })
  }

  const totals = useMemo(() => {
    const paidSold = vouchers.filter((v) => v.source === 'stripe').reduce((s, v) => s + v.amount, 0)
    const compIssued = vouchers.filter((v) => v.source === 'complimentary').reduce((s, v) => s + v.amount, 0)
    const redeemed = vouchers.reduce((s, v) => {
      if (v.source === 'promo') return s + (v.redemptionsCount || 0) * v.amount
      return s + (v.amount - v.remaining)
    }, 0)
    const activeOutstanding = vouchers
      .filter((v) => v.source !== 'promo' && !isVoucherExpired(v))
      .reduce((s, v) => s + v.remaining, 0)
    const expiredUnused = vouchers
      .filter((v) => v.source !== 'promo' && isVoucherExpired(v) && v.remaining > 0)
      .reduce((s, v) => s + v.remaining, 0)
    return { paidSold, compIssued, redeemed, activeOutstanding, expiredUnused }
  }, [vouchers])

  const filteredVouchers = useMemo(() => {
    const q = searchCode.trim().toLowerCase()
    if (!q) return vouchers
    return vouchers.filter(
      (v) =>
        v.code.toLowerCase().includes(q) ||
        v.recipient.toLowerCase().includes(q) ||
        v.purchaserName.toLowerCase().includes(q) ||
        v.purchaserEmail.toLowerCase().includes(q) ||
        (v.stripePaymentId || '').toLowerCase().includes(q)
    )
  }, [vouchers, searchCode])

  const activeVoucher = selectedCode ? vouchers.find((v) => v.code === selectedCode) || null : null
  const activeStatus = activeVoucher ? getVoucherStatus(activeVoucher) : null

  const checkedVoucher = useMemo(() => {
    const q = checkedCode.trim().toUpperCase()
    if (!q) return null
    return vouchers.find((v) => v.code.toUpperCase() === q) || null
  }, [vouchers, checkedCode])

  const handleRedeem = (full: boolean) => {
    if (!activeVoucher) return
    if (isVoucherExpired(activeVoucher)) {
      setAdminToast({
        type: 'error',
        text: `⛔ BLOCKED: Voucher ${activeVoucher.code} expired on ${activeVoucher.expiresAt} and cannot be redeemed.`
      })
      return
    }

    // Capped Email Campaign Promo Voucher (1 scan = 1× £amount toward cap)
    if (activeVoucher.source === 'promo') {
      const cap = activeVoucher.maxRedemptions || 50
      const used = activeVoucher.redemptionsCount || 0
      if (used >= cap) {
        setAdminToast({
          type: 'error',
          text: `⛔ CAMPAIGN CAP REACHED: ${activeVoucher.code} has reached its ${cap}/${cap} redemption limit.`
        })
        return
      }
      const nextCount = used + 1
      const entry: RedemptionEntry = {
        date: formatNowUk(),
        dateIso: todayIso(),
        amount: activeVoucher.amount,
        department: deductDept,
        ref: deductRef.trim() ? `Scan #${nextCount} (${deductRef.trim()})` : `Scan #${nextCount}`
      }
      // Persist 1-use personal promo redemptions to Vercel Blob so a 2nd scan is permanently blocked across reloads!
      if (cap === 1) {
        fetch('/api/demo-vouchers/claim', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: activeVoucher.code,
            department: deductDept,
            ref: deductRef.trim() || undefined
          })
        }).catch(() => { })
      }
      setVouchers((prev) =>
        prev.map((v) =>
          v.code === activeVoucher.code
            ? {
              ...v,
              redemptionsCount: nextCount,
              remaining: cap === 1 ? 0 : v.remaining,
              history: [entry, ...v.history]
            }
            : v
        )
      )
      setDeductRef('')
      setAdminToast({
        type: 'success',
        text: `📣 Logged Campaign Scan #${nextCount}/${cap} (£${activeVoucher.amount.toFixed(2)} under [${deductDept}]) for "${activeVoucher.campaignName}".`
      })
      return
    }

    if (activeVoucher.remaining <= 0) return

    const rawDeduct = full ? activeVoucher.remaining : Number(deductInput)
    if (!Number.isFinite(rawDeduct) || rawDeduct <= 0) return
    const actualDeduct = Math.min(activeVoucher.remaining, Math.round(rawDeduct * 100) / 100)
    const newRemaining = Math.max(0, Math.round((activeVoucher.remaining - actualDeduct) * 100) / 100)

    const entry: RedemptionEntry = {
      date: formatNowUk(),
      dateIso: todayIso(),
      amount: actualDeduct,
      department: deductDept,
      ref: deductRef.trim() || undefined
    }

    setVouchers((prev) =>
      prev.map((v) =>
        v.code === activeVoucher.code ? { ...v, remaining: newRemaining, history: [entry, ...v.history] } : v
      )
    )
    setDeductRef('')
    setDeductInput('0.00')
    setAdminToast({
      type: 'success',
      text: `Redeemed £${actualDeduct.toFixed(2)} under [${deductDept}] from ${activeVoucher.code}. Remaining balance: £${newRemaining.toFixed(2)}.`
    })
  }

  // Reporting calculations (filtered by Date Range, Department & Source)
  const reportData = useMemo(() => {
    const inDateRange = (iso: string) => {
      if (reportFrom && iso < reportFrom) return false
      if (reportTo && iso > reportTo) return false
      return true
    }

    const matchingVouchers = vouchers.filter((v) => {
      if (reportSource === 'stripe' && v.source !== 'stripe') return false
      if (reportSource === 'bar' && v.source !== 'bar_cash' && v.source !== 'bar_card') return false
      if (reportSource === 'complimentary' && v.source !== 'complimentary') return false
      if (reportSource === 'promo' && v.source !== 'promo') return false
      if (reportSource === 'expired' && !(isVoucherExpired(v) && v.remaining > 0)) return false

      const issuedInRange = inDateRange(v.issuedDateIso)
      const anyRedemptionInRange = v.history.some(
        (h) => inDateRange(h.dateIso) && (reportDept === 'ALL' || h.department === reportDept)
      )

      if (reportDept !== 'ALL') {
        return anyRedemptionInRange
      }
      return issuedInRange || anyRedemptionInRange
    })

    const deptTotals: Record<VoucherDepartment, number> = {
      'Food & Drink': 0,
      'Drink Only': 0,
      Accommodation: 0
    }

    for (const v of matchingVouchers) {
      for (const h of v.history) {
        if (inDateRange(h.dateIso) && (reportDept === 'ALL' || h.department === reportDept)) {
          deptTotals[h.department] += h.amount
        }
      }
    }

    const totalSoldInReport = matchingVouchers
      .filter((v) => isPaidVoucher(v))
      .reduce((s, v) => s + v.amount, 0)
    const totalFreeInReport = matchingVouchers
      .filter((v) => v.source === 'complimentary')
      .reduce((s, v) => s + v.amount, 0)
    const totalSpentInReport =
      deptTotals['Food & Drink'] + deptTotals['Drink Only'] + deptTotals['Accommodation']
    const totalOutstandingInReport = matchingVouchers
      .filter((v) => v.source !== 'promo' && !isVoucherExpired(v))
      .reduce((s, v) => s + v.remaining, 0)
    const totalExpiredInReport = matchingVouchers
      .filter((v) => v.source !== 'promo' && isVoucherExpired(v) && v.remaining > 0)
      .reduce((s, v) => s + v.remaining, 0)

    const totalPromoSpentInReport = matchingVouchers
      .filter((v) => v.source === 'promo')
      .reduce((s, v) => s + (v.redemptionsCount || 0) * v.amount, 0)
    const totalPromoScansLeft = matchingVouchers
      .filter((v) => v.source === 'promo' && !isVoucherExpired(v))
      .reduce((s, v) => s + Math.max(0, (v.maxRedemptions || 1) - (v.redemptionsCount || 0)), 0)
    const totalPromoCapValueLeft = matchingVouchers
      .filter((v) => v.source === 'promo' && !isVoucherExpired(v))
      .reduce((s, v) => s + Math.max(0, (v.maxRedemptions || 1) - (v.redemptionsCount || 0)) * v.amount, 0)

    // Period reconciliation helper: Today, This Week (Mon–Today), This Month (1st–Today), Selected Period
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const dayOfWeek = now.getDay() // 0=Sun..6=Sat
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1
    const mondayDate = new Date(now)
    mondayDate.setDate(now.getDate() - mondayOffset)
    const weekStartStr = mondayDate.toISOString().slice(0, 10)
    const monthStartStr = `${todayStr.slice(0, 7)}-01`

    const computeWindowStats = (fromIso: string, toIso: string) => {
      let stripeSold = 0
      let stripeCount = 0
      let barSold = 0
      let barCount = 0
      let freeIssued = 0
      let freeCount = 0
      let paidFood = 0
      let paidDrink = 0
      let paidAcc = 0
      let freeFood = 0
      let freeDrink = 0
      let freeAcc = 0
      let promoFood = 0
      let promoDrink = 0
      let promoAcc = 0

      for (const v of vouchers) {
        if (reportSource === 'stripe' && v.source !== 'stripe') continue
        if (reportSource === 'bar' && v.source !== 'bar_cash' && v.source !== 'bar_card') continue
        if (reportSource === 'complimentary' && v.source !== 'complimentary') continue
        if (reportSource === 'promo' && v.source !== 'promo') continue
        if (reportSource === 'expired' && !(isVoucherExpired(v) && v.remaining > 0)) continue

        const issuedMatch = (!fromIso || v.issuedDateIso >= fromIso) && (!toIso || v.issuedDateIso <= toIso)
        if (issuedMatch) {
          if (v.source === 'stripe') {
            stripeSold += v.amount
            stripeCount += 1
          } else if (v.source === 'bar_cash' || v.source === 'bar_card') {
            barSold += v.amount
            barCount += 1
          } else if (v.source === 'complimentary') {
            freeIssued += v.amount
            freeCount += 1
          }
        }

        for (const h of v.history) {
          if (reportDept !== 'ALL' && h.department !== reportDept) continue
          const histMatch = (!fromIso || h.dateIso >= fromIso) && (!toIso || h.dateIso <= toIso)
          if (!histMatch) continue

          if (v.source === 'promo') {
            if (h.department === 'Food & Drink') promoFood += h.amount
            else if (h.department === 'Drink Only') promoDrink += h.amount
            else if (h.department === 'Accommodation') promoAcc += h.amount
          } else if (v.source === 'complimentary') {
            if (h.department === 'Food & Drink') freeFood += h.amount
            else if (h.department === 'Drink Only') freeDrink += h.amount
            else if (h.department === 'Accommodation') freeAcc += h.amount
          } else {
            if (h.department === 'Food & Drink') paidFood += h.amount
            else if (h.department === 'Drink Only') paidDrink += h.amount
            else if (h.department === 'Accommodation') paidAcc += h.amount
          }
        }
      }

      const paidSold = stripeSold + barSold
      const paidCount = stripeCount + barCount
      const stripeFees = stripeSold * 0.015 + stripeCount * 0.2
      const stripeNetPayout = Math.max(0, stripeSold - stripeFees)
      const paidRedeemedTotal = paidFood + paidDrink + paidAcc
      const freeRedeemedTotal = freeFood + freeDrink + freeAcc
      const promoRedeemedTotal = promoFood + promoDrink + promoAcc
      const totalRedeemed = paidRedeemedTotal + freeRedeemedTotal + promoRedeemedTotal
      return {
        stripeSold,
        stripeCount,
        stripeFees,
        stripeNetPayout,
        barSold,
        barCount,
        paidSold,
        paidCount,
        freeIssued,
        freeCount,
        paidFood,
        paidDrink,
        paidAcc,
        paidRedeemedTotal,
        freeFood,
        freeDrink,
        freeAcc,
        freeRedeemedTotal,
        promoFood,
        promoDrink,
        promoAcc,
        promoRedeemedTotal,
        totalRedeemed,
        vatOnPaidSalesSpv: paidSold / 6
      }
    }

    const periodSummary = {
      today: computeWindowStats(todayStr, todayStr),
      week: computeWindowStats(weekStartStr, todayStr),
      month: computeWindowStats(monthStartStr, todayStr),
      period: computeWindowStats(reportFrom, reportTo)
    }

    // Live Balance Sheet (All-time running liability: what The Ship Inn currently owes customers)
    const paidOutstandingAll = vouchers
      .filter((v) => isPaidVoucher(v) && !isVoucherExpired(v))
      .reduce((s, v) => s + v.remaining, 0)
    const freeOutstandingAll = vouchers
      .filter((v) => v.source === 'complimentary' && !isVoucherExpired(v))
      .reduce((s, v) => s + v.remaining, 0)
    const totalOutstandingAll = paidOutstandingAll + freeOutstandingAll
    const expiredUnusedAll = vouchers
      .filter((v) => v.source !== 'promo' && isVoucherExpired(v) && v.remaining > 0)
      .reduce((s, v) => s + v.remaining, 0)
    const promoScansLeftAll = vouchers
      .filter((v) => v.source === 'promo' && !isVoucherExpired(v))
      .reduce((s, v) => s + Math.max(0, (v.maxRedemptions || 1) - (v.redemptionsCount || 0)), 0)
    const promoCapValueLeftAll = vouchers
      .filter((v) => v.source === 'promo' && !isVoucherExpired(v))
      .reduce((s, v) => s + Math.max(0, (v.maxRedemptions || 1) - (v.redemptionsCount || 0)) * v.amount, 0)

    return {
      matchingVouchers,
      deptTotals,
      totalSoldInReport,
      totalFreeInReport,
      totalSpentInReport,
      totalOutstandingInReport,
      totalExpiredInReport,
      totalPromoSpentInReport,
      totalPromoScansLeft,
      totalPromoCapValueLeft,
      todayStr,
      weekStartStr,
      monthStartStr,
      periodSummary,
      paidOutstandingAll,
      freeOutstandingAll,
      totalOutstandingAll,
      expiredUnusedAll,
      promoScansLeftAll,
      promoCapValueLeftAll
    }
  }, [vouchers, reportFrom, reportTo, reportDept, reportSource])

  const exportReportCsv = () => {
    const csvCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`

    const headers = [
      'Voucher Code',
      'Type (Paid/Free/Promo)',
      'Email Campaign / Comp Reason',
      'Purchaser',
      'Recipient',
      'Date Purchased',
      'Expiry Date',
      'Status',
      'Original Value (GBP)',
      'Spent Food & Drink (GBP)',
      'Spent Drink Only (GBP)',
      'Spent Accommodation (GBP)',
      'Total Spent (GBP)',
      'Active Outstanding (GBP)',
      'Expired Unused (GBP)',
      'Promo Scans Used',
      'Promo Cap Limit',
      'Promo Scans Left',
      'Promo Cap Value Left (GBP)'
    ]

    const rows = reportData.matchingVouchers.map((v) => {
      const st = getVoucherStatus(v)
      const isPromo = v.source === 'promo'
      const foodSpend = v.history.filter((h) => h.department === 'Food & Drink').reduce((s, h) => s + h.amount, 0)
      const drinkSpend = v.history.filter((h) => h.department === 'Drink Only').reduce((s, h) => s + h.amount, 0)
      const accSpend = v.history.filter((h) => h.department === 'Accommodation').reduce((s, h) => s + h.amount, 0)
      const totalSpent = isPromo ? (v.redemptionsCount || 0) * v.amount : v.amount - v.remaining
      const expiredUnused = !isPromo && st === 'EXPIRED' ? v.remaining : 0
      const activeRem = isPromo || st === 'EXPIRED' ? 0 : v.remaining
      const capLimit = isPromo ? v.maxRedemptions || 1 : ''
      const scansUsed = isPromo ? v.redemptionsCount || 0 : ''
      const scansLeft = isPromo ? Math.max(0, (v.maxRedemptions || 1) - (v.redemptionsCount || 0)) : ''
      const capValLeft = isPromo && typeof scansLeft === 'number' ? (scansLeft * v.amount).toFixed(2) : ''

      return [
        v.code,
        v.source === 'stripe'
          ? 'Paid Online (Stripe)'
          : v.source === 'bar_card'
            ? 'Paid at Bar (PDQ Card)'
            : v.source === 'bar_cash'
              ? 'Paid at Bar (Cash)'
              : isPromo
                ? 'Email Campaign Promo'
                : 'Free / Comp',
        isPromo ? v.campaignName || 'Email Campaign' : v.compReason || '',
        v.purchaserName,
        v.recipient,
        formatDateUk(v.issuedDateIso),
        formatDateUk(v.expiresDateIso),
        isPromo ? `${st} (${v.redemptionsCount || 0}/${v.maxRedemptions || 1} scans)` : st,
        v.amount.toFixed(2),
        foodSpend.toFixed(2),
        drinkSpend.toFixed(2),
        accSpend.toFixed(2),
        totalSpent.toFixed(2),
        activeRem.toFixed(2),
        expiredUnused.toFixed(2),
        scansUsed,
        capLimit,
        scansLeft,
        capValLeft
      ]
        .map(csvCell)
        .join(',')
    })

    const totalOriginal = reportData.matchingVouchers
      .filter((v) => v.source !== 'promo')
      .reduce((s, v) => s + v.amount, 0)
    const totalsRow = [
      'TOTALS',
      `Paid: GBP ${reportData.totalSoldInReport.toFixed(2)} | Free: GBP ${reportData.totalFreeInReport.toFixed(2)} | Promos Spent: GBP ${reportData.totalPromoSpentInReport.toFixed(2)}`,
      '',
      '',
      '',
      formatDateUk(reportFrom),
      formatDateUk(reportTo),
      `${reportData.matchingVouchers.length} Vouchers`,
      totalOriginal.toFixed(2),
      reportData.deptTotals['Food & Drink'].toFixed(2),
      reportData.deptTotals['Drink Only'].toFixed(2),
      reportData.deptTotals['Accommodation'].toFixed(2),
      reportData.totalSpentInReport.toFixed(2),
      reportData.totalOutstandingInReport.toFixed(2),
      reportData.totalExpiredInReport.toFixed(2),
      '',
      '',
      reportData.totalPromoScansLeft,
      reportData.totalPromoCapValueLeft.toFixed(2)
    ]
      .map(csvCell)
      .join(',')

    // Dedicated Email Campaign Breakdown section grouped by Campaign Name
    const promoVouchers = reportData.matchingVouchers.filter((v) => v.source === 'promo')
    const campaignMap = new Map<
      string,
      {
        scansUsed: number
        capLimit: number
        scansLeft: number
        promoSpent: number
        capValueLeft: number
        food: number
        drink: number
        acc: number
      }
    >()

    for (const v of promoVouchers) {
      const name = (v.campaignName || 'General Email Campaign').replace(/\s*\(1-Use\)$/i, '')
      const cur = campaignMap.get(name) || {
        scansUsed: 0,
        capLimit: 0,
        scansLeft: 0,
        promoSpent: 0,
        capValueLeft: 0,
        food: 0,
        drink: 0,
        acc: 0
      }
      const cap = v.maxRedemptions || 1
      const used = v.redemptionsCount || 0
      const left = isVoucherExpired(v) ? 0 : Math.max(0, cap - used)
      cur.scansUsed += used
      cur.capLimit += cap
      cur.scansLeft += left
      cur.promoSpent += used * v.amount
      cur.capValueLeft += left * v.amount
      cur.food += v.history.filter((h) => h.department === 'Food & Drink').reduce((s, h) => s + h.amount, 0)
      cur.drink += v.history.filter((h) => h.department === 'Drink Only').reduce((s, h) => s + h.amount, 0)
      cur.acc += v.history.filter((h) => h.department === 'Accommodation').reduce((s, h) => s + h.amount, 0)
      campaignMap.set(name, cur)
    }

    const campaignLines: string[] = []
    if (campaignMap.size > 0) {
      campaignLines.push('')
      campaignLines.push(csvCell('EMAIL CAMPAIGN PROMO BREAKDOWN'))
      campaignLines.push(
        [
          'Email Campaign Name',
          'Scans Used',
          'Cap Limit',
          'Scans Left',
          'Promo Value Redeemed (GBP)',
          'Remaining Cap Value (GBP)',
          'Food & Drink (GBP)',
          'Drink Only (GBP)',
          'Accommodation (GBP)'
        ]
          .map(csvCell)
          .join(',')
      )
      campaignMap.forEach((stats, name) => {
        campaignLines.push(
          [
            name,
            stats.scansUsed,
            stats.capLimit,
            stats.scansLeft,
            stats.promoSpent.toFixed(2),
            stats.capValueLeft.toFixed(2),
            stats.food.toFixed(2),
            stats.drink.toFixed(2),
            stats.acc.toFixed(2)
          ]
            .map(csvCell)
            .join(',')
        )
      })
    }

    const activeRangeLabel =
      reportFrom === reportData.todayStr && reportTo === reportData.todayStr
        ? 'Today'
        : reportFrom === reportData.weekStartStr && reportTo === reportData.todayStr
          ? 'This Week'
          : reportFrom === reportData.monthStartStr && reportTo === reportData.todayStr
            ? 'This Month'
            : reportFrom === '2025-01-01' && reportTo === '2027-12-31'
              ? 'All Time'
              : 'Custom Range'

    const ps = reportData.periodSummary
    const activeRangeLabelCsv =
      reportFrom === reportData.todayStr && reportTo === reportData.todayStr
        ? 'Today'
        : reportFrom === reportData.weekStartStr && reportTo === reportData.todayStr
          ? 'This Week'
          : reportFrom === reportData.monthStartStr && reportTo === reportData.todayStr
            ? 'This Month'
            : reportFrom === '2025-01-01' && reportTo === '2027-12-31'
              ? 'All Time'
              : 'Custom Range'
    const p = ps.period
    const summaryLines: string[] = [
      '',
      csvCell(`FINANCIAL & VAT SUMMARY — ${activeRangeLabelCsv.toUpperCase()} (${formatDateUk(reportFrom)} - ${formatDateUk(reportTo)})`),
      ['Metric', `${activeRangeLabelCsv} (${formatDateUk(reportFrom)} - ${formatDateUk(reportTo)}) (GBP)`]
        .map(csvCell)
        .join(','),
      ['Paid Online (Stripe - Gross)', p.stripeSold.toFixed(2)].map(csvCell).join(','),
      ['Est. Stripe Fees (1.5% + 20p/sale)', p.stripeFees.toFixed(2)].map(csvCell).join(','),
      ['Est. Net Paid to Stripe Bank Account', p.stripeNetPayout.toFixed(2)].map(csvCell).join(','),
      ['Paid at Bar (Walk-in Cash / Card)', p.barSold.toFixed(2)].map(csvCell).join(','),
      ['Total Paid Vouchers Purchased', p.paidSold.toFixed(2)].map(csvCell).join(','),
      ['Free / Comp Vouchers Issued', p.freeIssued.toFixed(2)].map(csvCell).join(','),
      ['Paid Vouchers Redeemed - Food & Drink', p.paidFood.toFixed(2)].map(csvCell).join(','),
      ['Paid Vouchers Redeemed - Drink Only', p.paidDrink.toFixed(2)].map(csvCell).join(','),
      ['Paid Vouchers Redeemed - Accommodation', p.paidAcc.toFixed(2)].map(csvCell).join(','),
      ['Total Paid Vouchers Redeemed', p.paidRedeemedTotal.toFixed(2)].map(csvCell).join(','),
      ['Free / Comp Redeemed (Total)', p.freeRedeemedTotal.toFixed(2)].map(csvCell).join(','),
      ['Free / Comp Redeemed - Food & Drink / Drink / Rooms', `Food: GBP ${p.freeFood.toFixed(2)} | Drink: GBP ${p.freeDrink.toFixed(2)} | Rooms: GBP ${p.freeAcc.toFixed(2)}`].map(csvCell).join(','),
      ['Email Campaign Promos Redeemed (Total)', p.promoRedeemedTotal.toFixed(2)].map(csvCell).join(','),
      ['Email Campaign Promos - Food & Drink / Drink / Rooms', `Food: GBP ${p.promoFood.toFixed(2)} | Drink: GBP ${p.promoDrink.toFixed(2)} | Rooms: GBP ${p.promoAcc.toFixed(2)}`].map(csvCell).join(','),
      ['UK VAT @ 20% on Paid Sales (1/6th of Gross — SPV)', p.vatOnPaidSalesSpv.toFixed(2)].map(csvCell).join(','),
      '',
      csvCell('LIVE BALANCE SHEET - OUTSTANDING LIABILITY (WE OWE CUSTOMERS)'),
      ['Paid Customer Debt (Unspent Valid Paid Vouchers)', reportData.paidOutstandingAll.toFixed(2)].map(csvCell).join(','),
      ['Free / Comp Unspent Valid Vouchers', reportData.freeOutstandingAll.toFixed(2)].map(csvCell).join(','),
      ['Total Active Voucher Liability', reportData.totalOutstandingAll.toFixed(2)].map(csvCell).join(','),
      ['Expired Unused (Breakage)', reportData.expiredUnusedAll.toFixed(2)].map(csvCell).join(',')
    ]

    const csv = [headers.map(csvCell).join(','), ...rows, '', totalsRow, ...summaryLines, ...campaignLines].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `The-Ship-Inn-Voucher-Report-${reportFrom}-to-${reportTo}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const printReportPdf = () => {
    const esc = (s: unknown) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

    const activeRangeLabel =
      reportFrom === reportData.todayStr && reportTo === reportData.todayStr
        ? 'Today'
        : reportFrom === reportData.weekStartStr && reportTo === reportData.todayStr
          ? 'This Week'
          : reportFrom === reportData.monthStartStr && reportTo === reportData.todayStr
            ? 'This Month'
            : reportFrom === '2025-01-01' && reportTo === '2027-12-31'
              ? 'All Time'
              : 'Custom Range'

    const ps = reportData.periodSummary
    const sourceLabelMap: Record<string, string> = {
      ALL: 'All Vouchers',
      stripe: 'Paid Online (Stripe) Only',
      bar: 'Paid at Bar (Cash / Card) Only',
      complimentary: 'Free / Comp Only',
      promo: 'Email Campaign Promos Only',
      expired: 'Expired Unused Only'
    }

    const ledgerRowsHtml = reportData.matchingVouchers
      .map((v) => {
        const st = getVoucherStatus(v)
        const isPromo = v.source === 'promo'
        const spent = isPromo ? (v.redemptionsCount || 0) * v.amount : v.amount - v.remaining
        const activeRem = isPromo || st === 'EXPIRED' ? 0 : v.remaining
        const typeTxt =
          v.source === 'stripe'
            ? 'Paid (Stripe)'
            : v.source === 'bar_card'
              ? 'Paid Bar (Card)'
              : v.source === 'bar_cash'
                ? 'Paid Bar (Cash)'
                : isPromo
                  ? `Promo (${v.campaignName || 'Email'})`
                  : `Free (${v.compReason || 'Comp'})`
        const depts = Array.from(new Set(v.history.map((h) => h.department))).join(', ') || '—'
        return `
          <tr>
            <td><strong style="font-family:monospace;font-size:9px;">${esc(v.code)}</strong><br/><span style="color:#64748b;font-size:8px;">${esc(typeTxt)}</span>${v.stripePaymentId ? `<br/><span style="font-family:monospace;color:#0369a1;font-size:7.5px;">${esc(v.stripePaymentId)}</span>` : ''}</td>
            <td><strong>${esc(v.purchaserName)}</strong><br/><span style="color:#64748b;font-size:8px;">For: ${esc(v.recipient)}</span></td>
            <td style="white-space:nowrap;font-size:8.5px;">Iss: ${esc(formatDateUk(v.issuedDateIso))}<br/><span style="color:#64748b;">Exp: ${esc(formatDateUk(v.expiresDateIso))}</span></td>
            <td style="font-size:8.5px;"><strong>${esc(isPromo ? `${st} (${v.redemptionsCount || 0}/${v.maxRedemptions || 1})` : st)}</strong></td>
            <td class="num">£${v.amount.toFixed(2)}</td>
            <td class="num">£${spent.toFixed(2)}</td>
            <td class="num" style="font-weight:700;">£${activeRem.toFixed(2)}</td>
            <td style="font-size:8.5px;">${esc(depts)}</td>
          </tr>`
      })
      .join('')

    const html = `<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8" />
  <title>The Ship Inn — Gift Voucher Financial &amp; Ledger Report (${formatDateUk(reportFrom)} to ${formatDateUk(reportTo)})</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 14px; font-size: 9.5px; line-height: 1.35; max-width: 190mm; margin-left: auto; margin-right: auto; }
    .no-print { display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: #fff; padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; font-size: 11px; }
    .no-print button { background: #f59e0b; color: #0f172a; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 800; cursor: pointer; font-size: 11px; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
    .header h1 { margin: 0; font-size: 15px; letter-spacing: -0.01em; }
    .header p { margin: 2px 0 0; color: #475569; font-size: 9.5px; }
    .meta { text-align: right; font-size: 9px; color: #334155; white-space: nowrap; }
    h2 { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; margin: 12px 0 5px; border-left: 3.5px solid #f59e0b; padding-left: 7px; }
    .balance-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-bottom: 10px; }
    .b-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 7px; background: #f8fafc; }
    .b-box.highlight { background: #1e1b4b; color: #fff; border-color: #1e1b4b; }
    .b-lbl { font-size: 7.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; }
    .b-box.highlight .b-lbl { color: #fcd34d; }
    .b-val { font-size: 12.5px; font-weight: 800; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; table-layout: fixed; }
    thead { display: table-header-group; }
    th { background: #0f172a; color: #fff; text-align: left; padding: 5px 5px; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.03em; }
    td { padding: 4px 5px; border-bottom: 1px solid #e2e8f0; vertical-align: top; word-wrap: break-word; overflow-wrap: break-word; }
    tr.sec td { background: #f1f5f9; font-weight: 800; font-size: 8.5px; text-transform: uppercase; color: #475569; letter-spacing: 0.04em; }
    tr.tot td { background: #ecfdf5; font-weight: 800; border-top: 1.5px solid #10b981; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    .vat-note { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 7px 9px; font-size: 8.5px; color: #1e3a8a; margin-bottom: 10px; }
    .page-break { page-break-before: always; }
    @media print {
      body { padding: 0; max-width: none; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <div><strong>🖨️ Printable A4 Portrait PDF Report Ready</strong> — Choose <em>"Save as PDF"</em> or your printer.</div>
    <button onclick="window.print()">🖨️ Print / Save as PDF</button>
  </div>

  <div class="header">
    <div>
      <h1>The Ship Inn, Porlock Weir — Gift Voucher Financial Report</h1>
      <p>Live Balance Sheet, ${esc(activeRangeLabel)} Sales &amp; Redemptions, UK VAT (20%) &amp; Filtered Master Ledger</p>
    </div>
    <div class="meta">
      <div><strong>Generated:</strong> ${esc(formatNowUk())}</div>
      <div><strong>Period:</strong> ${esc(formatDateUk(reportFrom))} – ${esc(formatDateUk(reportTo))}</div>
      <div><strong>Filters:</strong> ${esc(reportDept)} • ${esc(sourceLabelMap[reportSource] || reportSource)}</div>
    </div>
  </div>

  <h2>1. Live Balance Sheet — Outstanding Debt (&ldquo;We Owe Customers&rdquo; • All Dates)</h2>
  <div class="balance-grid">
    <div class="b-box highlight">
      <div class="b-lbl">Paid Debt Owed</div>
      <div class="b-val">£${reportData.paidOutstandingAll.toFixed(2)}</div>
    </div>
    <div class="b-box">
      <div class="b-lbl">Free / Comp Unspent</div>
      <div class="b-val">£${reportData.freeOutstandingAll.toFixed(2)}</div>
    </div>
    <div class="b-box">
      <div class="b-lbl">Total Active Liability</div>
      <div class="b-val">£${reportData.totalOutstandingAll.toFixed(2)}</div>
    </div>
    <div class="b-box">
      <div class="b-lbl">Expired (Breakage)</div>
      <div class="b-val" style="color:#b91c1c;">£${reportData.expiredUnusedAll.toFixed(2)}</div>
    </div>
    <div class="b-box">
      <div class="b-lbl">Open Promo Cap</div>
      <div class="b-val" style="color:#c2410c;">£${reportData.promoCapValueLeftAll.toFixed(0)} <span style="font-size:8px;font-weight:600;">(${reportData.promoScansLeftAll})</span></div>
    </div>
  </div>

  <h2>2. Financial, Department &amp; UK VAT Summary — ${esc(activeRangeLabel)} (${esc(formatDateUk(reportFrom))} – ${esc(formatDateUk(reportTo))})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:72%;">Financial Metric</th>
        <th class="num" style="width:28%;background:#1e293b;color:#fcd34d;">${esc(activeRangeLabel)}<br/><span style="font-weight:400;font-size:7.5px;color:#e2e8f0;">${esc(formatDateUk(reportFrom))} – ${esc(formatDateUk(reportTo))}</span></th>
      </tr>
    </thead>
    <tbody>
      <tr class="sec"><td colspan="2">Purchased &amp; Issued</td></tr>
      <tr><td>Paid Online (Stripe — Gross)</td><td class="num"><strong>£${ps.period.stripeSold.toFixed(2)} (${ps.period.stripeCount})</strong></td></tr>
      <tr><td style="color:#0369a1;padding-left:14px;">↳ Est. Net to Stripe Bank (after £${ps.period.stripeFees.toFixed(2)} fees @ 1.5% + 20p)</td><td class="num" style="color:#0369a1;font-weight:800;">£${ps.period.stripeNetPayout.toFixed(2)}</td></tr>
      <tr><td>Paid at Bar (Walk-in Cash / Card)</td><td class="num"><strong>£${ps.period.barSold.toFixed(2)} (${ps.period.barCount})</strong></td></tr>
      <tr class="tot"><td>Total Paid Vouchers Purchased</td><td class="num">£${ps.period.paidSold.toFixed(2)}</td></tr>
      <tr><td>Free / Complimentary Vouchers Issued</td><td class="num">£${ps.period.freeIssued.toFixed(2)}</td></tr>

      <tr class="sec"><td colspan="2">Paid Vouchers Redeemed by Department (Stripe &amp; Bar Sales)</td></tr>
      <tr><td style="padding-left:14px;">Food &amp; Drink</td><td class="num">£${ps.period.paidFood.toFixed(2)}</td></tr>
      <tr><td style="padding-left:14px;">Drink Only</td><td class="num">£${ps.period.paidDrink.toFixed(2)}</td></tr>
      <tr><td style="padding-left:14px;">Accommodation</td><td class="num">£${ps.period.paidAcc.toFixed(2)}</td></tr>
      <tr class="tot"><td>Total Paid Vouchers Redeemed</td><td class="num">£${ps.period.paidRedeemedTotal.toFixed(2)}</td></tr>

      <tr class="sec"><td colspan="2">Free / Comp &amp; Email Campaign Promos Redeemed (Separate from Paid)</td></tr>
      <tr>
        <td style="color:#6b21a8;"><strong>Free / Comp Vouchers Redeemed</strong><br/><span style="font-size:8px;color:#7e22ce;">Food &amp; Drink: £${ps.period.freeFood.toFixed(2)} • Drink Only: £${ps.period.freeDrink.toFixed(2)} • Accommodation: £${ps.period.freeAcc.toFixed(2)}</span></td>
        <td class="num" style="color:#6b21a8;font-weight:700;">£${ps.period.freeRedeemedTotal.toFixed(2)}</td>
      </tr>
      <tr>
        <td style="color:#9a3412;"><strong>Email Campaign Promos Redeemed</strong><br/><span style="font-size:8px;color:#c2410c;">Food &amp; Drink: £${ps.period.promoFood.toFixed(2)} • Drink Only: £${ps.period.promoDrink.toFixed(2)} • Accommodation: £${ps.period.promoAcc.toFixed(2)}</span></td>
        <td class="num" style="color:#9a3412;font-weight:700;">£${ps.period.promoRedeemedTotal.toFixed(2)}</td>
      </tr>

      <tr class="sec"><td colspan="2">UK HMRC VAT @ 20% (1/6th of Gross Paid Sales)</td></tr>
      <tr><td><strong>UK VAT @ 20% on Paid Sales (Point of Sale)</strong></td><td class="num"><strong>£${ps.period.vatOnPaidSalesSpv.toFixed(2)}</strong></td></tr>
    </tbody>
  </table>

  <div class="vat-note">
    <strong>UK HMRC VAT Note:</strong> All Ship Inn dine-in food, drinks &amp; rooms are 20% standard-rated VAT (Single-Purpose Vouchers). VAT (1/6th of gross) is accounted for at point of sale on Stripe/Bar Till; bar redemption is rung up as voucher tender with no second VAT charge. Free/Comp &amp; Email Promo vouchers carry £0 VAT at issue.
  </div>

  <div class="page-break"></div>
  <h2>3. Filtered Master Voucher Ledger (${reportData.matchingVouchers.length} Vouchers • ${esc(formatDateUk(reportFrom))} – ${esc(formatDateUk(reportTo))})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:17%;">Code / Type</th>
        <th style="width:21%;">Purchaser / Recipient</th>
        <th style="width:15%;">Dates</th>
        <th style="width:11%;">Status</th>
        <th class="num" style="width:8%;">Value</th>
        <th class="num" style="width:8%;">Spent</th>
        <th class="num" style="width:9%;">Owed</th>
        <th style="width:11%;">Depts</th>
      </tr>
    </thead>
    <tbody>
      ${ledgerRowsHtml || '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:12px;">No vouchers match the selected filters.</td></tr>'}
      <tr class="tot">
        <td colspan="4">TOTALS (${reportData.matchingVouchers.length} Vouchers • Paid: £${reportData.totalSoldInReport.toFixed(2)} • Free: £${reportData.totalFreeInReport.toFixed(2)})</td>
        <td class="num">£${reportData.matchingVouchers.filter((v) => v.source !== 'promo').reduce((s, v) => s + v.amount, 0).toFixed(2)}</td>
        <td class="num">£${reportData.totalSpentInReport.toFixed(2)}</td>
        <td class="num">£${reportData.totalOutstandingInReport.toFixed(2)}</td>
        <td style="font-size:8px;">Exp: £${reportData.totalExpiredInReport.toFixed(2)}</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`

    const win = window.open('', '_blank', 'width=840,height=1050')
    if (!win) {
      alert('Please allow pop-ups for this site to print or save the PDF report.')
      return
    }
    win.document.open()
    win.document.write(html)
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
    }, 350)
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
              Online Gift Vouchers Preview — Bar QR Scanner, Department Reporting, Auto-Expiry &amp; Banknote PDFs!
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
                Storefront • Bar QR Scanner &amp; Departments • Financial Reports • Customer Balance Check
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('storefront')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'storefront' ? 'bg-slate-900 text-amber-300 shadow-xs' : 'text-slate-600'
                  }`}
              >
                🎁 1. Storefront
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'admin' ? 'bg-slate-900 text-amber-300 shadow-xs' : 'text-slate-600'
                  }`}
              >
                🍺 2. Bar Scan &amp; Redeem ({vouchers.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'reports' ? 'bg-slate-900 text-amber-300 shadow-xs' : 'text-slate-600'
                  }`}
              >
                📊 3. Reports &amp; CSV
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('balance')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${activeTab === 'balance' ? 'bg-slate-900 text-amber-300 shadow-xs' : 'text-slate-600'
                  }`}
              >
                🔍 4. Guest Balance
              </button>
            </div>

            <AdminHelpButton topic="vouchers" compact />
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
        {activeTab === 'storefront' && (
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
                  Redeemable on Food &amp; Drink, Drinks, or Accommodation. Valid 12 months with partial balances honoured.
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
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border-2 transition cursor-pointer ${theme === t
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
                        className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${selected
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Your Name (Purchaser)</label>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Your Email (for Receipt &amp; PDF)</label>
                <input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="you@example.co.uk"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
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
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${deliveryMode === 'buyer'
                      ? 'bg-white border-blue-600 text-blue-950 shadow-2xs'
                      : 'bg-transparent border-slate-200 text-slate-600'
                      }`}
                  >
                    🖨️ Email to Me (to print / give in card)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('recipient')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${deliveryMode === 'recipient'
                      ? 'bg-white border-blue-600 text-blue-950 shadow-2xs'
                      : 'bg-transparent border-slate-200 text-slate-600'
                      }`}
                  >
                    📧 Email Directly to Recipient
                  </button>
                </div>
                <div className="pt-1 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      📅 Send on a Specific Date? <span className="font-normal text-slate-500">(Optional — Birthdays / Christmas)</span>
                    </label>
                    {scheduledDate && (
                      <button
                        type="button"
                        onClick={() => setScheduledDate('')}
                        className="text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                      >
                        Reset to Send Immediately
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    min={todayIso()}
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    {scheduledDate
                      ? `Scheduled for ${formatDateUk(scheduledDate)} — 12-month validity automatically runs until ${expiryPreview}.`
                      : `Leave blank to send immediately — 12-month validity runs until ${expiryPreview}.`}
                  </p>
                </div>
              </div>

              {/* Terms & Conditions Acceptance */}
              <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-3.5 space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-amber-600 shrink-0"
                  />
                  <span>
                    I agree to <strong>The Ship Inn Gift Voucher Terms &amp; Conditions</strong> (valid 12 months, partial balances honoured, non-refundable / no cash alternative — full terms below).
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={simulatingPay || !acceptedTerms}
                className="w-full py-3.5 px-5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-2xl text-sm sm:text-base shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {simulatingPay
                  ? 'Simulating Stripe Payment...'
                  : `💳 Simulate Stripe Checkout — £${effectiveAmount.toFixed(2)} (DEMO)`}
              </button>
              <p className="text-[11px] text-center text-slate-400">
                In live production, this opens Stripe Checkout (Apple Pay, Google Pay &amp; Card) directly into The Ship Inn’s bank account.
              </p>
            </form>

            {/* RIGHT: Real-Time Luxury Voucher Card Preview + Issued Success + T&Cs */}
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

                {/* VINTAGE BANKNOTE EDITION FOR ALL 3 THEMES */}
                {(() => {
                  const themeArt =
                    theme === 'christmas'
                      ? {
                        img: '/icons/ship-inn-voucher-christmas.jpg',
                        borderCls: 'border-[#5b0f1b]',
                        inkCls: 'text-[#5b0f1b]',
                        boxPosCls: 'left-[26.5%] right-[26.5%] top-[60%] bottom-[20.5%]'
                      }
                      : theme === 'birthday'
                        ? {
                          img: '/icons/ship-inn-voucher-birthday.jpg',
                          borderCls: 'border-[#0f3d4c]',
                          inkCls: 'text-[#0f3d4c]',
                          boxPosCls: 'left-[27.5%] right-[27.5%] top-[50%] bottom-[20%]'
                        }
                        : {
                          img: '/icons/ship-inn-voucher-bg.jpg',
                          borderCls: 'border-[#1b2b44]',
                          inkCls: 'text-[#1b2b44]',
                          boxPosCls: 'left-[26.5%] right-[26.5%] top-[60%] bottom-[20.5%]'
                        }

                  return (
                    <div className={`rounded-2xl overflow-hidden border-2 ${themeArt.borderCls} bg-[#FAF6E9] shadow-lg`}>
                      <div className="relative bg-[#FAF6E9]">
                        <img
                          src={themeArt.img}
                          alt={`The Ship Inn ${activeTheme.label}`}
                          className="w-full h-auto block"
                        />
                        <div
                          className={`absolute ${themeArt.boxPosCls} flex items-center justify-between px-2 sm:px-3 gap-2 overflow-hidden`}
                        >
                          <div
                            className={`font-serif font-extrabold text-base sm:text-2xl md:text-3xl ${themeArt.inkCls} tracking-tight shrink-0`}
                          >
                            £{effectiveAmount.toFixed(2)}
                          </div>
                          <div className="h-3/4 w-px bg-slate-400/70 shrink-0 hidden sm:block" />
                          <div className="min-w-0 flex-1 text-left leading-tight">
                            <span className="text-[7px] sm:text-[8px] font-bold uppercase tracking-wider text-slate-500 block">
                              Presented To
                            </span>
                            <span
                              className={`font-serif font-bold text-[11px] sm:text-sm ${themeArt.inkCls} block truncate`}
                            >
                              {recipient || 'A Special Guest'}
                            </span>
                            <span className="font-mono font-bold text-[8px] sm:text-[10px] text-amber-800 block truncate">
                              {previewCode}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 sm:p-5 border-t-2 border-dashed border-slate-900/20 flex flex-col sm:flex-row items-stretch justify-between gap-4">
                        <div className="flex-1 min-w-0 space-y-2">
                          <p className="text-xs sm:text-sm italic text-slate-700 leading-relaxed bg-white/85 border border-amber-900/15 rounded-xl p-3">
                            “{message || 'Enjoy roaring log fires, Exmoor ales & harbourside dining!'}”
                          </p>

                          <div className="text-xs text-slate-600">
                            From: <strong className="text-slate-900">{sender || 'A Friend'}</strong> &nbsp;•&nbsp; Valid
                            until <strong>{expiryPreview}</strong>
                          </div>

                          <p className="text-[10px] text-slate-500 leading-snug">
                            Redeemable on food, drinks &amp; stays at The Ship Inn, Porlock Weir. Partial balances honoured; non-refundable &amp; no cash alternative.
                          </p>
                        </div>

                        <div className="sm:w-28 shrink-0 bg-white rounded-xl border border-slate-300 p-2 flex flex-col items-center justify-center text-center shadow-2xs">
                          {qrDataUrl ? (
                            <img
                              src={qrDataUrl}
                              alt={`QR Code for ${previewCode}`}
                              className="w-20 h-20 object-contain"
                            />
                          ) : (
                            <div className="w-20 h-20 bg-slate-100 rounded animate-pulse" />
                          )}
                          <span className={`text-[8.5px] font-extrabold ${themeArt.inkCls} mt-1 tracking-wide`}>
                            SCAN AT BAR
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })()}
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
                    Purchased by <strong>{justIssued.purchaserName}</strong> ({justIssued.purchaserEmail}) on{' '}
                    <strong>{justIssued.issuedAt}</strong>.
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

              {/* Full Gift Voucher Terms & Conditions Box */}
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <span>📜</span>
                  <span>Gift Voucher Terms &amp; Conditions</span>
                </h3>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4 leading-relaxed">
                  <li>
                    <strong>Validity:</strong> Valid for <strong>12 months</strong> from date of issue (or scheduled delivery date). Expired vouchers are automatically locked and cannot be extended or refunded.
                  </li>
                  <li>
                    <strong>Where to Spend:</strong> Redeemable towards Food &amp; Drink, Bar Drinks, or Overnight Accommodation directly at The Ship Inn, Porlock Weir, TA24 8PB.
                  </li>
                  <li>
                    <strong>Partial Balances:</strong> Any remaining credit stays active on your unique code until the expiry date. No cash change is given.
                  </li>
                  <li>
                    <strong>Booking &amp; Presentation:</strong> Advance booking advised (<strong>01643 863288</strong>). Quote your code when booking and present the printed PDF or digital QR code on arrival.
                  </li>
                  <li>
                    <strong>Refunds &amp; Lost Vouchers:</strong> Non-refundable and non-exchangeable for cash (statutory 14-day online cancellation rights apply to unused vouchers only).
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'admin' && (
          /* TAB 2: BAR QR SCANNER, DEPARTMENT REDEMPTION & AUTO-EXPIRY (Financial totals kept strictly in Tab 3 Reports) */
          <div className="space-y-5">
            {/* Action Bar: 2D Handheld USB/Bluetooth Scanner + Phone Camera + Free Comp Voucher */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Bar Staff QR Scanner (2D Handheld USB/Bluetooth + Phone Camera)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pull the trigger on any USB/Bluetooth 2D handheld scanner (same as Packit Track it) or use the bar phone camera.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={scannerOpen ? stopCamera : startBarScanner}
                    className="px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold transition cursor-pointer"
                  >
                    {scannerOpen ? '✕ Close Camera' : '📷 Phone Camera Scan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompForm((prev) => !prev)}
                    className="px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold transition cursor-pointer"
                  >
                    {showCompForm ? '✕ Close Bar Issue' : '➕ Issue / Sell Bar Voucher'}
                  </button>
                </div>
              </div>

              {/* Dedicated 2D Handheld Scanner Input (HID Keyboard Wedge) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!handheldInput.trim()) return
                  handleScannedCode(handheldInput, '2D Handheld Scanner')
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-slate-950 text-white rounded-xl p-2.5"
              >
                <div className="flex items-center gap-2 px-2 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    2D Handheld Scanner Ready
                  </span>
                </div>
                <input
                  ref={handheldInputRef}
                  type="text"
                  value={handheldInput}
                  onChange={(e) => setHandheldInput(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  placeholder="Scan QR with 2D handheld scanner (or type SHIP-XXXX-XXXX & press Enter)..."
                  className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer shrink-0"
                >
                  Lookup ↵
                </button>
              </form>
            </div>

            {/* Live Bar Camera Scanner Drawer */}
            {scannerOpen && (
              <div className="bg-slate-950 text-white rounded-3xl p-5 border-2 border-blue-500 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    📷 Live Bar QR Camera Scanner
                  </span>
                  <button type="button" onClick={stopCamera} className="text-xs underline text-slate-300 cursor-pointer">
                    Close Camera
                  </button>
                </div>
                <div className="max-w-md mx-auto rounded-2xl overflow-hidden bg-black border border-slate-700 relative">
                  <video ref={videoRef} playsInline muted className="w-full h-56 object-cover" />
                </div>
                <p className="text-xs text-center text-slate-300">{scannerMsg}</p>
              </div>
            )}

            {/* Collapsible Walk-in Bar Sale & Free / Complimentary Voucher Creator */}
            {showCompForm && (
              <form
                onSubmit={handleCreateCompVoucher}
                className="bg-slate-50 border-2 border-purple-300 rounded-3xl p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700 block">
                      Single Unified Ledger • Walk-in Bar Sales &amp; Complimentary Vouchers
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Issue Walk-in Bar Voucher (Card / Cash) or Free Comp Voucher
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'bar_card' as const, label: '💳 Paid at Bar (PDQ Card)', activeCls: 'bg-emerald-700 text-white' },
                      { id: 'bar_cash' as const, label: '💷 Paid at Bar (Cash)', activeCls: 'bg-emerald-700 text-white' },
                      { id: 'complimentary' as const, label: '🎟️ Free / Comp (£0)', activeCls: 'bg-purple-700 text-white' }
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setBarIssueMode(m.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${barIssueMode === m.id
                          ? m.activeCls
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Voucher Value (£) *</label>
                    <input
                      type="number"
                      min={5}
                      max={500}
                      step={5}
                      value={compAmount}
                      onChange={(e) => setCompAmount(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Recipient Name</label>
                    <input
                      type="text"
                      value={compRecipient}
                      onChange={(e) => setCompRecipient(e.target.value)}
                      placeholder={barIssueMode === 'complimentary' ? 'e.g. Porlock School Raffle' : 'e.g. John & Mary'}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                  {barIssueMode === 'complimentary' ? (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Reason / Category</label>
                      <select
                        value={compReason}
                        onChange={(e) => setCompReason(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-purple-300 rounded-xl text-xs font-bold text-slate-900"
                      >
                        {COMP_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Purchaser Name (Walk-in)</label>
                      <input
                        type="text"
                        value={barPurchaserName}
                        onChange={(e) => setBarPurchaserName(e.target.value)}
                        placeholder="e.g. Local Guest / Mr Smith"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Design Style</label>
                    <select
                      value={compTheme}
                      onChange={(e) => setCompTheme(e.target.value as VoucherTheme)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                    >
                      <option value="banknote">💷 Classic Banknote</option>
                      <option value="christmas">🎄 Christmas Gift</option>
                      <option value="birthday">🎂 Birthday</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Guest Email <span className="font-normal text-slate-400">(optional — for lost PDF backup)</span>
                    </label>
                    <input
                      type="email"
                      value={barPurchaserEmail}
                      onChange={(e) => setBarPurchaserEmail(e.target.value)}
                      placeholder="guest@example.co.uk"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Pre-Printed Card Stock Serial # <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={barCardStockCode}
                      onChange={(e) => setBarCardStockCode(e.target.value)}
                      placeholder="Leave blank to auto-generate (or e.g. CARD-0142)"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Message Printed on Voucher</label>
                    <input
                      type="text"
                      value={compMessage}
                      onChange={(e) => setCompMessage(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className={`px-5 py-2.5 rounded-xl text-white text-xs font-extrabold transition cursor-pointer ${barIssueMode === 'complimentary'
                    ? 'bg-purple-700 hover:bg-purple-800'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                    }`}
                >
                  {barIssueMode === 'complimentary'
                    ? '✨ Generate Free Voucher & Printable PDF'
                    : barIssueMode === 'bar_cash'
                      ? '💷 Record Bar Cash Sale & Generate Voucher PDF'
                      : '💳 Record Bar Card Sale & Generate Voucher PDF'}
                </button>
              </form>
            )}

            {adminToast && (
              <div
                className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 border ${adminToast.type === 'error'
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  }`}
              >
                <span>{adminToast.text}</span>
                <button type="button" onClick={() => setAdminToast(null)} className="text-xs underline cursor-pointer">
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Voucher Lookup List */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3 min-w-0">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">All Vouchers ({filteredVouchers.length})</h2>
                  <span className="text-[11px] text-slate-400">Tap any row (incl. Expired sample)</span>
                </div>
                <input
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  placeholder="Search code, Stripe ID, recipient, or purchaser..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />

                <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
                  {filteredVouchers.map((v) => {
                    const st = getVoucherStatus(v)
                    const badgeMap: Record<string, string> = {
                      ACTIVE: 'bg-emerald-100 text-emerald-900',
                      PARTIAL: 'bg-amber-100 text-amber-900',
                      REDEEMED: 'bg-slate-200 text-slate-600',
                      EXPIRED: 'bg-red-100 text-red-800 border border-red-300',
                      'CAP REACHED': 'bg-red-100 text-red-800 border border-red-300'
                    }
                    return (
                      <button
                        key={v.code}
                        type="button"
                        onClick={() => setSelectedCode(v.code)}
                        className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${activeVoucher?.code === v.code
                          ? 'bg-blue-50/70 border-blue-500 shadow-2xs'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-extrabold text-xs text-slate-900">{v.code}</span>
                            {v.source === 'complimentary' && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                                FREE
                              </span>
                            )}
                            {v.source === 'promo' && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                PROMO
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${badgeMap[st]}`}>
                            {st === 'EXPIRED' ? '⛔ EXPIRED' : st === 'CAP REACHED' ? '⛔ CAP FULL' : st}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-1 text-xs">
                          <span className="text-slate-700 font-semibold truncate">
                            {v.source === 'promo' ? v.campaignName : v.recipient}
                          </span>
                          <span className="font-bold text-slate-900 shrink-0 ml-2">
                            {v.source === 'promo' ? (
                              <>
                                £{v.amount.toFixed(0)} Off{' '}
                                <span className="text-[10px] text-amber-700 font-bold">
                                  ({v.redemptionsCount || 0}/{v.maxRedemptions || 50})
                                </span>
                              </>
                            ) : (
                              <>
                                £{v.remaining.toFixed(2)}{' '}
                                <span className="text-[10px] text-slate-400 font-normal">/ £{v.amount.toFixed(0)}</span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                          Purchased: {formatDateUk(v.issuedDateIso)} • Expires: {formatDateUk(v.expiresDateIso)}
                          {v.stripePaymentId && (
                            <span className="ml-1.5 font-mono text-sky-700">• {v.stripePaymentId}</span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Right: Selected Voucher Redemption Panel */}
              <div
                ref={selectedCardRef}
                className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs min-w-0"
              >
                {activeVoucher ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Selected Voucher
                          </span>
                          {activeVoucher.source === 'promo' ? (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-400">
                              📣 EMAIL CAMPAIGN PROMO — {activeVoucher.campaignName}
                            </span>
                          ) : activeVoucher.source === 'complimentary' ? (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300">
                              🎟️ FREE / COMP — {activeVoucher.compReason}
                            </span>
                          ) : activeVoucher.source === 'bar_card' ? (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300">
                              💳 PAID AT BAR (PDQ CARD)
                            </span>
                          ) : activeVoucher.source === 'bar_cash' ? (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300">
                              💷 PAID AT BAR (CASH)
                            </span>
                          ) : (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                              💳 PAID VIA STRIPE{activeVoucher.stripePaymentId ? ` • ${activeVoucher.stripePaymentId}` : ''}
                            </span>
                          )}
                        </div>
                        <h3 className="font-mono text-2xl font-extrabold text-slate-900 mt-0.5">{activeVoucher.code}</h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          For <strong>{activeVoucher.recipient}</strong> • Expires{' '}
                          <strong className={activeStatus === 'EXPIRED' ? 'text-red-700' : ''}>
                            {activeVoucher.expiresAt}
                          </strong>
                        </p>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`text-right rounded-2xl px-4 py-2.5 text-white ${activeStatus === 'EXPIRED' || activeStatus === 'CAP REACHED' ? 'bg-red-800' : 'bg-slate-900'
                            }`}
                        >
                          <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                            {activeVoucher.source === 'promo'
                              ? 'Campaign Scans Cap'
                              : activeStatus === 'EXPIRED'
                                ? 'Expired Unused'
                                : 'Remaining Balance'}
                          </div>
                          <div className="text-2xl font-extrabold">
                            {activeVoucher.source === 'promo'
                              ? `${activeVoucher.redemptionsCount || 0} / ${activeVoucher.maxRedemptions || 50}`
                              : `£${activeVoucher.remaining.toFixed(2)}`}
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {activeVoucher.source === 'promo'
                              ? `£${activeVoucher.amount.toFixed(2)} off per scan`
                              : `Original £${activeVoucher.amount.toFixed(2)}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCode('')
                            setHandheldInput('')
                            setShowExtendForm(false)
                            setAdminToast(null)
                          }}
                          title="Close selected voucher"
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-extrabold transition cursor-pointer shrink-0"
                        >
                          ✕ Close
                        </button>
                      </div>
                    </div>

                    {/* Purchaser & Dates Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Purchased / Issued By
                        </span>
                        <span className="font-bold text-slate-900 block">{activeVoucher.purchaserName}</span>
                        <span className="text-[10px] text-slate-500 block truncate">{activeVoucher.purchaserEmail}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Date Purchased
                        </span>
                        <span className="font-bold text-slate-900 block">{activeVoucher.issuedAt}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Expiry Date
                        </span>
                        <span
                          className={`font-bold block ${activeStatus === 'EXPIRED' ? 'text-red-700' : 'text-slate-900'}`}
                        >
                          {activeVoucher.expiresAt} {activeStatus === 'EXPIRED' ? '(EXPIRED)' : ''}
                        </span>
                      </div>
                    </div>

                    {/* Automatic Expiry Block + Audited Manager Override to Reactivate */}
                    {activeStatus === 'EXPIRED' ? (
                      <div className="bg-red-50 border-2 border-red-400 rounded-2xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-extrabold text-red-900 flex items-center gap-2">
                            <span>⛔</span>
                            <span>AUTOMATICALLY LOCKED — EXPIRED ON {activeVoucher.expiresAt}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowExtendForm((prev) => !prev)}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-amber-300 text-xs font-extrabold transition cursor-pointer"
                          >
                            {showExtendForm ? '✕ Cancel Override' : '🔓 Manager Override: Reactivate'}
                          </button>
                        </div>
                        <p className="text-xs text-red-800 leading-relaxed">
                          This voucher has passed its 12-month expiry date. Normal bar redemption is blocked, and the remaining <strong>£{activeVoucher.remaining.toFixed(2)}</strong> is logged under <strong>Expired Unused (Breakage)</strong>. If there is a genuine reason, management can reactivate it below with a mandatory audit log.
                        </p>

                        {showExtendForm && (
                          <form
                            onSubmit={handleReactivateVoucher}
                            className="bg-white border border-red-300 rounded-xl p-4 space-y-3"
                          >
                            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                              🔓 Reactivate Expired Voucher (Audit Logged)
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <label className="block text-[11px] font-bold text-slate-700">
                                    New Expiry Date *
                                  </label>
                                  <div className="flex items-center gap-1">
                                    {[
                                      { label: '+30 Days', days: 30 },
                                      { label: '+3 Mos', days: 90 }
                                    ].map((p) => (
                                      <button
                                        key={p.label}
                                        type="button"
                                        onClick={() => {
                                          const d = new Date()
                                          d.setDate(d.getDate() + p.days)
                                          setExtendNewDate(d.toISOString().slice(0, 10))
                                        }}
                                        className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-950 text-[10px] font-extrabold transition cursor-pointer"
                                      >
                                        {p.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <input
                                  type="date"
                                  required
                                  min={todayIso()}
                                  value={extendNewDate}
                                  onChange={(e) => setExtendNewDate(e.target.value)}
                                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                  Authorised By (Your Name) *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={extendBy}
                                  onChange={(e) => setExtendBy(e.target.value)}
                                  placeholder="e.g. Martin (Manager)"
                                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Genuine Reason for Reactivation / Extension *
                              </label>
                              <input
                                type="text"
                                required
                                value={extendReason}
                                onChange={(e) => setExtendReason(e.target.value)}
                                placeholder="e.g. Guest was in hospital / illness — agreed 3-month extension"
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={!extendBy.trim() || !extendReason.trim() || !extendNewDate}
                              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              ✅ Confirm Reactivation &amp; Log Audit Entry
                            </button>
                          </form>
                        )}
                      </div>
                    ) : activeVoucher.remaining > 0 ? (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                          1. Select Department &amp; Amount to Redeem
                        </h4>

                        {/* Department Selector Pills */}
                        <div className="grid grid-cols-3 gap-2">
                          {DEPARTMENTS.map((d) => (
                            <button
                              key={d.value}
                              type="button"
                              onClick={() => setDeductDept(d.value)}
                              className={`py-2.5 px-2 rounded-xl border-2 text-xs font-extrabold transition cursor-pointer ${deductDept === d.value
                                ? 'bg-slate-900 text-amber-300 border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                }`}
                            >
                              {d.icon} {d.value}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeVoucher.source !== 'promo' && (
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Amount to Deduct (£)
                              </label>
                              <input
                                type="number"
                                step="0.50"
                                min="0"
                                max={activeVoucher.remaining}
                                value={deductInput}
                                onChange={(e) => setDeductInput(e.target.value)}
                                onFocus={(e) => e.currentTarget.select()}
                                placeholder="0.00"
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900"
                              />
                            </div>
                          )}
                          <div className={activeVoucher.source === 'promo' ? 'sm:col-span-2' : ''}>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Optional Table / Room Ref
                            </label>
                            <input
                              type="text"
                              value={deductRef}
                              onChange={(e) => setDeductRef(e.target.value)}
                              placeholder="e.g. Table 4 or Room 2"
                              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2.5 pt-1">
                          {activeVoucher.source === 'promo' ? (
                            <button
                              type="button"
                              disabled={isPromoCapReached(activeVoucher)}
                              onClick={() => handleRedeem(true)}
                              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              {isPromoCapReached(activeVoucher)
                                ? '⛔ Campaign Cap Reached'
                                : `✅ Log 1× £${activeVoucher.amount.toFixed(2)} Campaign Scan (${deductDept})`}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRedeem(false)}
                                className="px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition cursor-pointer"
                              >
                                ✂️ Deduct Partial ({deductDept})
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRedeem(true)}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                              >
                                ✅ Redeem Full £{activeVoucher.remaining.toFixed(2)} ({deductDept})
                              </button>
                              <a
                                href={buildPdfUrl(activeVoucher)}
                                target="_blank"
                                rel="noreferrer"
                                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition"
                              >
                                📄 Print / View PDF ↗
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  setResendEmail(activeVoucher.purchaserEmail || '')
                                  setShowResendBox((prev) => !prev)
                                }}
                                className="px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50 text-blue-800 border border-blue-300 text-xs font-bold transition cursor-pointer"
                              >
                                📧 Resend Lost Voucher
                              </button>
                            </>
                          )}
                        </div>
                        {showResendBox && activeVoucher.source !== 'promo' && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                            <input
                              type="email"
                              value={resendEmail}
                              onChange={(e) => setResendEmail(e.target.value)}
                              placeholder="Confirm guest email address..."
                              className="flex-1 min-w-[200px] px-3 py-2 bg-white border border-blue-300 rounded-xl text-xs font-semibold text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const targetEmail = resendEmail.trim() || activeVoucher.purchaserEmail
                                setShowResendBox(false)
                                setAdminToast({
                                  type: 'success',
                                  text: `📧 Lost voucher PDF & QR (${activeVoucher.code}) queued to resend to ${targetEmail} via Resend (Demo).`
                                })
                              }}
                              className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold transition cursor-pointer"
                            >
                              Send PDF Copy Now
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 text-xs font-semibold text-slate-600">
                        This voucher has been fully redeemed (£0.00 remaining).
                      </div>
                    )}

                    {/* Audit History with Department Badges */}
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                        Department Redemption History
                      </h4>
                      {activeVoucher.history.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No redemptions recorded yet.</p>
                      ) : (
                        <ul className="space-y-2">
                          {activeVoucher.history.map((h, i) => {
                            const deptMeta = DEPARTMENTS.find((d) => d.value === h.department)
                            return (
                              <li
                                key={i}
                                className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 gap-2"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${deptMeta?.badgeCls || 'bg-slate-100 text-slate-700'
                                      }`}
                                  >
                                    {deptMeta?.icon} {h.department}
                                  </span>
                                  {h.ref && <span className="font-bold text-slate-700">{h.ref}</span>}
                                  <span className="text-[10px] text-slate-400">{h.date}</span>
                                </div>
                                <span className="font-extrabold text-rose-700 shrink-0">-£{h.amount.toFixed(2)}</span>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                    {/* Manager Reactivation / Extension Audit Log */}
                    {activeVoucher.extensions && activeVoucher.extensions.length > 0 && (
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 mb-2">
                          🔓 Manager Reactivation &amp; Expiry Override Log
                        </h4>
                        <ul className="space-y-2">
                          {activeVoucher.extensions.map((ext, i) => (
                            <li
                              key={i}
                              className="text-xs bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5 space-y-0.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-extrabold text-amber-950">
                                  Reactivated by {ext.authorizedBy}
                                </span>
                                <span className="text-[10px] font-bold text-amber-800">{ext.date}</span>
                              </div>
                              <div className="text-slate-700">
                                Reason: <strong>{ext.reason}</strong>
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Expiry changed: {ext.previousExpiry} → <strong>{ext.newExpiry}</strong>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-10 text-slate-400">
                    <div className="text-4xl mb-3">📷</div>
                    <h3 className="text-sm font-extrabold text-slate-700">No Voucher Selected</h3>
                    <p className="text-xs text-slate-500 max-w-sm mt-1">
                      Scan a guest&apos;s QR code with the 2D handheld scanner or phone camera, or search and click a voucher on the left to load its balance and redeem.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          /* TAB 3: FULL FINANCIAL & DEPARTMENT REPORTING + DATE PICKER + CSV EXPORT */
          <div className="space-y-5">
            {/* Filter Bar */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    📊 Voucher Financial &amp; Department Reports
                  </h2>
                  <p className="text-xs text-slate-500">
                    Filter every Paid, Free, Redeemed, Outstanding &amp; Expired voucher by Date Range and Department.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={printReportPdf}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-amber-300 text-xs font-extrabold transition cursor-pointer"
                  >
                    🖨️ Print / Save PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={exportReportCsv}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition cursor-pointer"
                  >
                    ⬇️ Export CSV (Excel)
                  </button>
                </div>
              </div>

              {/* Quick Date Preset Pills + Filter Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                  Quick Range:
                </span>
                {[
                  { label: 'Today', from: reportData.todayStr, to: reportData.todayStr },
                  { label: 'This Week', from: reportData.weekStartStr, to: reportData.todayStr },
                  { label: 'This Month', from: reportData.monthStartStr, to: reportData.todayStr },
                  { label: 'All Time', from: '2025-01-01', to: '2027-12-31' }
                ].map((preset) => {
                  const isActive = reportFrom === preset.from && reportTo === preset.to
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setReportFrom(preset.from)
                        setReportTo(preset.to)
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${isActive
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
                <span className="text-[11px] text-slate-400 ml-auto">
                  Selected: <strong className="text-slate-700">{formatDateUk(reportFrom)} – {formatDateUk(reportTo)}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
                  <input
                    type="date"
                    value={reportFrom}
                    onChange={(e) => setReportFrom(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
                  <input
                    type="date"
                    value={reportTo}
                    onChange={(e) => setReportTo(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Department Filter (Ledger)</label>
                  <select
                    value={reportDept}
                    onChange={(e) => setReportDept(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                  >
                    <option value="ALL">All Departments</option>
                    <option value="Food & Drink">🍽️ Food &amp; Drink</option>
                    <option value="Drink Only">🍺 Drink Only</option>
                    <option value="Accommodation">🛏️ Accommodation</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Voucher Type / Status (Ledger)</label>
                  <select
                    value={reportSource}
                    onChange={(e) => setReportSource(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                  >
                    <option value="ALL">All Vouchers (Paid, Free &amp; Promos)</option>
                    <option value="stripe">💳 Paid Online (Stripe) Only</option>
                    <option value="bar">💷 Paid at Bar (Cash / Card) Only</option>
                    <option value="complimentary">🎟️ Free / Comp Only</option>
                    <option value="promo">📣 Email Campaign Promos Only</option>
                    <option value="expired">⛔ Expired Unused Only</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Clean 2-Panel Summary: Left = Selected Period ONLY | Right = Always-Open Live Balance Sheet */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* LEFT: Selected Period Summary (follows Quick Range / From–To dates) */}
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold">
                      📋 Period Summary —{' '}
                      <span className="text-amber-300">
                        {reportFrom === reportData.todayStr && reportTo === reportData.todayStr
                          ? 'Today'
                          : reportFrom === reportData.weekStartStr && reportTo === reportData.todayStr
                            ? 'This Week'
                            : reportFrom === reportData.monthStartStr && reportTo === reportData.todayStr
                              ? 'This Month'
                              : reportFrom === '2025-01-01' && reportTo === '2027-12-31'
                                ? 'All Time'
                                : 'Custom Range'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      {formatDateUk(reportFrom)} – {formatDateUk(reportTo)}
                    </p>
                  </div>
                </div>

                <table className="w-full text-left text-xs border-collapse">
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-slate-50">
                      <td colSpan={2} className="px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Purchased &amp; Issued
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-bold text-slate-900">
                        💳 Paid Online (Stripe — Gross)
                      </td>
                      <td className="px-5 py-2.5 text-right font-extrabold text-slate-950">
                        £{reportData.periodSummary.period.stripeSold.toFixed(2)}{' '}
                        <span className="text-[10px] font-semibold text-slate-400">
                          ({reportData.periodSummary.period.stripeCount})
                        </span>
                      </td>
                    </tr>
                    <tr className="bg-sky-50/60">
                      <td className="px-5 py-2 text-[11px] font-bold text-sky-900 pl-7">
                        🏦 Est. Net to Stripe Account{' '}
                        <span className="font-normal text-sky-700">
                          (after £{reportData.periodSummary.period.stripeFees.toFixed(2)} fees @ 1.5% + 20p)
                        </span>
                      </td>
                      <td className="px-5 py-2 text-right font-extrabold text-sky-950">
                        £{reportData.periodSummary.period.stripeNetPayout.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 font-bold text-teal-900">
                        💷 Paid at Bar (Walk-in Cash / Card)
                      </td>
                      <td className="px-5 py-2 text-right font-extrabold text-teal-900">
                        £{reportData.periodSummary.period.barSold.toFixed(2)}{' '}
                        <span className="text-[10px] font-semibold text-teal-600">
                          ({reportData.periodSummary.period.barCount})
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 font-semibold text-purple-900">🎟️ Free / Comp Issued</td>
                      <td className="px-5 py-2 text-right font-bold text-purple-900">
                        £{reportData.periodSummary.period.freeIssued.toFixed(2)}
                      </td>
                    </tr>

                    <tr className="bg-slate-50">
                      <td colSpan={2} className="px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Paid Vouchers Redeemed by Department (Stripe &amp; Bar)
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 text-slate-700 pl-7">🍽️ Food &amp; Drink</td>
                      <td className="px-5 py-2 text-right font-bold text-slate-900">
                        £{reportData.periodSummary.period.paidFood.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 text-slate-700 pl-7">🍺 Drink Only</td>
                      <td className="px-5 py-2 text-right font-bold text-slate-900">
                        £{reportData.periodSummary.period.paidDrink.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 text-slate-700 pl-7">🛏️ Accommodation</td>
                      <td className="px-5 py-2 text-right font-bold text-slate-900">
                        £{reportData.periodSummary.period.paidAcc.toFixed(2)}
                      </td>
                    </tr>
                    <tr className="bg-emerald-50/70 border-t border-emerald-200">
                      <td className="px-5 py-2.5 font-extrabold text-emerald-950">✅ Total Paid Vouchers Redeemed</td>
                      <td className="px-5 py-2.5 text-right font-extrabold text-emerald-950 text-sm">
                        £{reportData.periodSummary.period.paidRedeemedTotal.toFixed(2)}
                      </td>
                    </tr>

                    <tr className="bg-slate-50">
                      <td colSpan={2} className="px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Free / Comp &amp; Email Campaigns Redeemed (Separate from Paid)
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 text-purple-900">
                        <div className="font-bold">🎟️ Free / Comp Vouchers Redeemed</div>
                        <div className="text-[10px] text-purple-700">
                          Food &amp; Drink: £{reportData.periodSummary.period.freeFood.toFixed(2)} • Drink Only: £{reportData.periodSummary.period.freeDrink.toFixed(2)} • Accommodation: £{reportData.periodSummary.period.freeAcc.toFixed(2)}
                        </div>
                      </td>
                      <td className="px-5 py-2 text-right font-extrabold text-purple-900 align-top">
                        £{reportData.periodSummary.period.freeRedeemedTotal.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2 text-orange-900">
                        <div className="font-bold">📣 Email Campaign Promos Redeemed</div>
                        <div className="text-[10px] text-orange-700">
                          Food &amp; Drink: £{reportData.periodSummary.period.promoFood.toFixed(2)} • Drink Only: £{reportData.periodSummary.period.promoDrink.toFixed(2)} • Accommodation: £{reportData.periodSummary.period.promoAcc.toFixed(2)}
                        </div>
                      </td>
                      <td className="px-5 py-2 text-right font-extrabold text-orange-900 align-top">
                        £{reportData.periodSummary.period.promoRedeemedTotal.toFixed(2)}
                      </td>
                    </tr>

                    <tr className="bg-slate-50">
                      <td colSpan={2} className="px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        UK HMRC VAT @ 20% (1/6th of Gross Paid Sales)
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-semibold text-slate-800">
                        🧾 UK VAT @ 20% on Paid Sales <span className="text-blue-700">(Point of Sale)</span>
                      </td>
                      <td className="px-5 py-2.5 text-right font-extrabold text-blue-900">
                        £{reportData.periodSummary.period.vatOnPaidSalesSpv.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* RIGHT: Always-Open Live Balance Sheet ("We Owe Customers") */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
                <div className="px-5 py-3.5 bg-indigo-950 text-white">
                  <h3 className="text-sm font-extrabold">
                    💰 Live Balance Sheet <span className="text-amber-300">(We Owe Customers)</span>
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Always live across all dates — unaffected by date filter above.
                  </p>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="bg-indigo-50 border-2 border-indigo-200 rounded-2xl p-4 text-center">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800">
                      Paid Customer Debt (&ldquo;We Owe Customers&rdquo;)
                    </div>
                    <div className="text-3xl font-extrabold text-indigo-950 mt-1">
                      £{reportData.paidOutstandingAll.toFixed(2)}
                    </div>
                    <div className="text-[11px] text-indigo-700 mt-0.5">
                      Valid unspent Stripe-purchased gift vouchers
                    </div>
                  </div>

                  <table className="w-full text-left text-xs border-collapse">
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-2 text-purple-900 font-semibold">🎟️ Free / Comp Unspent</td>
                        <td className="py-2 text-right font-bold text-purple-900">
                          £{reportData.freeOutstandingAll.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-900 font-extrabold">Total Active Liability (Paid + Free)</td>
                        <td className="py-2 text-right font-extrabold text-slate-950">
                          £{reportData.totalOutstandingAll.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 text-red-800 font-semibold">⛔ Expired Unused (Breakage)</td>
                        <td className="py-2 text-right font-bold text-red-700">
                          £{reportData.expiredUnusedAll.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 text-orange-800 font-semibold">📣 Open Email Promo Cap</td>
                        <td className="py-2 text-right font-bold text-orange-900">
                          £{reportData.promoCapValueLeftAll.toFixed(0)}{' '}
                          <span className="text-[10px] font-normal text-orange-700">
                            ({reportData.promoScansLeftAll} left)
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-[11px] text-slate-700 leading-relaxed">
                    <strong>UK VAT Note:</strong> All dine-in food, drinks &amp; rooms are 20% VAT — VAT (1/6th) is due at point of sale on Stripe/Bar Till, with no second VAT charge on redemption. Tap <strong>❓ Help</strong> for details.
                  </div>
                </div>
              </div>
            </div>

            {/* Complete Master Ledger Table */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-slate-900">
                  Master Voucher Ledger ({reportData.matchingVouchers.length} vouchers)
                </span>
                <span className="text-slate-600">
                  Paid: <strong>£{reportData.totalSoldInReport.toFixed(2)}</strong> • Free:{' '}
                  <strong>£{reportData.totalFreeInReport.toFixed(2)}</strong> • Spent:{' '}
                  <strong>£{reportData.totalSpentInReport.toFixed(2)}</strong> • Active Outstanding:{' '}
                  <strong>£{reportData.totalOutstandingInReport.toFixed(2)}</strong>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-900 text-white text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-3 py-3">Type</th>
                      <th className="px-3 py-3">Purchaser / Recipient</th>
                      <th className="px-3 py-3">Purchased</th>
                      <th className="px-3 py-3">Expires</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Value</th>
                      <th className="px-3 py-3 text-right">Spent</th>
                      <th className="px-3 py-3 text-right">Outstanding</th>
                      <th className="px-4 py-3">Departments Used</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportData.matchingVouchers.map((v) => {
                      const st = getVoucherStatus(v)
                      const isPromo = v.source === 'promo'
                      const spent = isPromo ? (v.redemptionsCount || 0) * v.amount : v.amount - v.remaining
                      const scansLeft = isPromo ? Math.max(0, (v.maxRedemptions || 50) - (v.redemptionsCount || 0)) : 0
                      const usedDepts = Array.from(new Set(v.history.map((h) => h.department)))
                      return (
                        <tr key={v.code} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-extrabold text-slate-900 whitespace-nowrap">
                            {v.code}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {v.source === 'stripe' ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
                                Paid
                              </span>
                            ) : isPromo ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-bold text-[10px]">
                                📣 Promo ({v.campaignName})
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 font-bold text-[10px]">
                                Free ({v.compReason})
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-bold text-slate-900">{v.purchaserName}</div>
                            <div className="text-[10px] text-slate-500">For: {v.recipient}</div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                            {formatDateUk(v.issuedDateIso)}
                          </td>
                          <td
                            className={`px-3 py-3 whitespace-nowrap font-semibold ${st === 'EXPIRED' ? 'text-red-700' : 'text-slate-600'
                              }`}
                          >
                            {formatDateUk(v.expiresDateIso)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${st === 'EXPIRED'
                                ? 'bg-red-100 text-red-800'
                                : st === 'REDEEMED'
                                  ? 'bg-slate-200 text-slate-700'
                                  : st === 'PARTIAL'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-900'
                                }`}
                            >
                              {st}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                            {isPromo ? (
                              <div>
                                £{v.amount.toFixed(2)}
                                <span className="block text-[9px] text-slate-400 font-normal">
                                  per scan (cap {v.maxRedemptions || 50})
                                </span>
                              </div>
                            ) : (
                              `£${v.amount.toFixed(2)}`
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                            <div>£{spent.toFixed(2)}</div>
                            {isPromo && (
                              <span className="block text-[9px] text-slate-500 font-normal">
                                {v.redemptionsCount || 0}/{v.maxRedemptions || 50} scans
                              </span>
                            )}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-extrabold whitespace-nowrap ${st === 'EXPIRED' ? 'text-red-700 line-through' : 'text-amber-700'
                              }`}
                          >
                            {isPromo ? (
                              <span className="text-xs font-bold text-amber-800">{scansLeft} scans left</span>
                            ) : (
                              `£${v.remaining.toFixed(2)}`
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {usedDepts.length === 0 ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {usedDepts.map((d) => (
                                  <span
                                    key={d}
                                    className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]"
                                  >
                                    {d}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'balance' && (
          /* TAB 4: PUBLIC CUSTOMER BALANCE CHECKER (READ-ONLY & GDPR SAFE) */
          <div className="max-w-xl mx-auto space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="text-center">
                <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-extrabold uppercase tracking-wider mb-2">
                  Guest Self-Service
                </span>
                <h2 className="text-2xl font-serif font-bold text-slate-900">Check Your Gift Voucher Balance</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter the unique code printed on your Ship Inn voucher to check your remaining credit &amp; expiry date.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const clean = extractVoucherCode(balanceQuery)
                  setBalanceQuery(clean)
                  setCheckedCode(clean)
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={balanceQuery}
                  onChange={(e) => setBalanceQuery(e.target.value)}
                  placeholder="Scan QR or enter code (e.g. SHIP-XMAS-2026)"
                  className="flex-1 px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={scannerOpen ? stopCamera : startBarScanner}
                  className="px-4 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-extrabold transition cursor-pointer shrink-0"
                >
                  {scannerOpen ? '✕ Close' : '📷 Scan QR'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-blue-900 text-white text-xs sm:text-sm font-extrabold transition cursor-pointer shrink-0"
                >
                  🔍 Check
                </button>
              </form>

              {scannerOpen && (
                <div className="bg-slate-950 text-white rounded-2xl p-4 border-2 border-blue-500 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold uppercase tracking-wider text-amber-300">
                      📷 Point Phone Camera at Voucher QR Code
                    </span>
                    <button type="button" onClick={stopCamera} className="underline text-slate-300 cursor-pointer">
                      Close
                    </button>
                  </div>
                  <div className="rounded-xl overflow-hidden bg-black border border-slate-700">
                    <video ref={videoRef} playsInline muted className="w-full h-52 object-cover" />
                  </div>
                  <p className="text-[11px] text-center text-slate-300">{scannerMsg}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                <span>Try a sample code:</span>
                {vouchers.slice(0, 5).map((v) => (
                  <button
                    key={v.code}
                    type="button"
                    onClick={() => {
                      setBalanceQuery(v.code)
                      setCheckedCode(v.code)
                    }}
                    className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-amber-100 font-mono font-bold text-slate-700 transition cursor-pointer"
                  >
                    {v.code}
                  </button>
                ))}
              </div>
            </div>

            {checkedVoucher ? (
              (() => {
                const st = getVoucherStatus(checkedVoucher)
                return (
                  <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Voucher Code
                        </span>
                        <span className="font-mono text-xl font-extrabold text-slate-900">{checkedVoucher.code}</span>
                        <span className="block text-xs text-slate-500 mt-0.5">
                          {st === 'EXPIRED' ? 'Expired on ' : 'Valid until '}
                          <strong className={st === 'EXPIRED' ? 'text-red-700' : ''}>{checkedVoucher.expiresAt}</strong>
                        </span>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block text-[10px] font-extrabold px-2.5 py-1 rounded-full mb-1 ${st === 'EXPIRED'
                            ? 'bg-red-100 text-red-800'
                            : st === 'REDEEMED'
                              ? 'bg-slate-200 text-slate-700'
                              : st === 'PARTIAL'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                        >
                          {st === 'EXPIRED'
                            ? '⛔ EXPIRED'
                            : st === 'REDEEMED'
                              ? 'FULLY REDEEMED'
                              : st === 'PARTIAL'
                                ? 'PARTIALLY USED'
                                : 'ACTIVE & READY TO SPEND'}
                        </span>
                        <div
                          className={`text-3xl font-extrabold ${st === 'EXPIRED' ? 'text-red-700 line-through' : 'text-slate-900'}`}
                        >
                          £{checkedVoucher.remaining.toFixed(2)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          of £{checkedVoucher.amount.toFixed(2)} original value
                        </div>
                      </div>
                    </div>

                    {st === 'EXPIRED' && (
                      <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 font-semibold">
                        This voucher expired on {checkedVoucher.expiresAt} and can no longer be redeemed.
                      </div>
                    )}

                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                        Usage History
                      </h4>
                      {checkedVoucher.history.length === 0 ? (
                        <p className="text-xs text-slate-500 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                          Your full <strong>£{checkedVoucher.remaining.toFixed(2)}</strong> balance is ready to enjoy at The Ship Inn! Call <strong>01643 863288</strong> to reserve a table or room.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {checkedVoucher.history.map((h, i) => (
                            <li
                              key={i}
                              className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
                            >
                              <span className="text-slate-600">
                                {h.date} • <strong>{h.department}</strong>
                              </span>
                              <span className="font-bold text-slate-900">-£{h.amount.toFixed(2)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <p className="text-[10px] text-slate-400 text-center">
                      For privacy, purchaser email and contact details are hidden on the public balance checker.
                    </p>
                  </div>
                )
              })()
            ) : (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center text-xs font-semibold text-red-800">
                No voucher found matching “{checkedCode}”. Please double-check the code printed on your voucher.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
