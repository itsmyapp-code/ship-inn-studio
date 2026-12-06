'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'

interface ProposalCard {
  id: string
  num: string
  badge: string
  title: string
  tagline: string
  price: number
  saving: number
  deposit: number
  ongoing: string
  highlights: string[]
  pdfUrl: string
  demoLinks: Array<{ label: string; href: string; external?: boolean }>
  optionalAddOn?: {
    id: string
    label: string
    price: number
  }
}

const PROPOSALS: ProposalCard[] = [
  {
    id: '01-rooms-qbook',
    num: '01',
    badge: 'Direct Bookings',
    title: '5-Room Expansion & Q-Book Direct Booking',
    tagline: 'Expand From the Cabins to all 5 letting rooms with commission-free online booking.',
    price: 850,
    saving: 95,
    deposit: 425,
    ongoing: '0% OTA Commission',
    highlights: [
      'Dedicated cards, galleries & Outstatic CMS sync for all 5 letting rooms',
      'Branded Availability Search Bar & seamless in-app Q-Book checkout modal',
      'Pays for itself in ~7–8 direct bookings saved from Booking.com / Expedia'
    ],
    pdfUrl: '/proposals-dec-2026/01_Proposal_5_Rooms_and_QBook_Integration.pdf',
    demoLinks: [{ label: 'View Current Rooms Page ↗', href: '/accommodation' }]
  },
  {
    id: '02-testimonials',
    num: '02',
    badge: 'Social Proof & SEO',
    title: 'Guest Testimonials & Photo Review Engine',
    tagline: 'Turn every happy table into permanent 5-star reviews, guest photos & Google star snippets.',
    price: 150,
    saving: 30,
    deposit: 75,
    ongoing: '£0 / month',
    highlights: [
      'Table-side QR Review Portal (/review) with automatic phone photo compression',
      '1-click Approve / Edit / Delete moderation inside Admin Hub (nothing publishes unapproved)',
      'Includes printable A5 Table QR Card & Google Star Rating rich snippets'
    ],
    pdfUrl: '/proposals-dec-2026/02_Proposal_Guest_Testimonials_and_Review_Engine.pdf',
    demoLinks: [
      { label: '🚀 Try Guest /review Portal ↗', href: '/review' },
      { label: '👀 Preview Reviews Page ↗', href: '/demo-testimonials-7924' }
    ]
  },
  {
    id: '03-posh',
    num: '03',
    badge: '60-Second Mobile Updates',
    title: 'Mobile Staff Publisher & Social Reels ("POSH")',
    tagline: 'Publish on your own site in 60 seconds from any phone, then share to Facebook in 1 tap.',
    price: 175,
    saving: 27.5,
    deposit: 87.5,
    ongoing: '£0 / month',
    highlights: [
      'Installable "Ship Staff" phone app for Pub News, Calendar Events & optional Menu PDFs',
      'Auto-archiving events feed + up to 10 compressed photos, Video/Reel & Music Studio',
      'Embeds Facebook/Instagram Reels & YouTube Shorts with zero site slowdown'
    ],
    pdfUrl: '/proposals-dec-2026/03_Proposal_Mobile_CMS_and_Social_Reels_POSH.pdf',
    demoLinks: [
      { label: '🚀 Try Staff Publisher (/staff) ↗', href: '/staff' },
      { label: '👀 Preview Live Feed ↗', href: '/demo-posh-7924' }
    ]
  },
  {
    id: '04-shipwreck',
    num: '04',
    badge: 'Festival Microsite',
    title: 'ShipWreck Music Festival 2027 Hub & Live PDF',
    tagline: 'Dedicated 4th–6th June 2027 festival hub with band previews & live printable A4 timetable.',
    price: 195,
    saving: 30,
    deposit: 97.5,
    ongoing: '£0 / month',
    highlights: [
      'Custom branded Ship Inn intro videos (Standard Logo & Sailing Boat editions)',
      'Add/Edit confirmed or TBC bands with posters, genres, stages & MP3 audio clips',
      '1-click live printable A4 pocket timetable PDF generated straight from your lineup'
    ],
    pdfUrl: '/proposals-dec-2026/04_Proposal_ShipWreck_Music_Festival_2027_Hub.pdf',
    demoLinks: [{ label: '🚀 Try ShipWreck 2027 Demo ↗', href: '/demo-shipwreck-7924' }]
  },
  {
    id: '05-email-studio',
    num: '05',
    badge: '£0/Month Email Marketing',
    title: 'In-House Branded Email Campaign Studio (Resend)',
    tagline: 'Send branded Ship Inn newsletters & Ship’s Log dispatches to up to 1,000 subscribers for £0/month.',
    price: 150,
    saving: 30,
    deposit: 75,
    ongoing: '£0 / month (up to 1,000)',
    highlights: [
      '12 branded templates incl. Ship’s Log (aged parchment), Blank Clean & 8 seasonal themes',
      'Multi-photo gallery (text next to or under photos), rich text toolbar & Saved Drafts',
      'Replaces MailerLite — sends from hello@theshipinnporlockweir.co.uk with open/click tracking'
    ],
    pdfUrl: '/proposals-dec-2026/05_Proposal_Branded_Email_Campaign_Studio.pdf',
    demoLinks: [{ label: '🚀 Try Email Studio Demo ↗', href: '/admin/campaigns' }]
  },
  {
    id: '06-gift-vouchers',
    num: '06',
    badge: 'Immediate Cashflow',
    title: 'Online Gift Vouchers & Bar QR Redemption',
    tagline: 'Commission-free digital & printable banknote vouchers with Stripe checkout, bar scanner & full VAT/CSV/PDF accounting.',
    price: 495,
    saving: 90,
    deposit: 247.5,
    ongoing: '£0/mo (Stripe 1.5%+20p)',
    highlights: [
      '3 vintage banknote designs (Classic, Christmas, Birthday) + scheduled delivery dates',
      'Bar QR Scanner (phone camera or £35 2D handheld), Walk-in Bar Sales & Lost Voucher Resend',
      'Live Balance Sheet ("We Owe Customers"), UK 20% VAT, A4 Portrait PDF & Excel CSV'
    ],
    pdfUrl: '/proposals-dec-2026/06_Proposal_Online_Gift_Vouchers.pdf',
    demoLinks: [{ label: '🚀 Try Gift Vouchers Demo ↗', href: '/demo-vouchers-7924' }],
    optionalAddOn: {
      id: '06-promo-qr-addon',
      label: '🎟️ Add-On: Capped Email Campaign Promo QR Vouchers (1-Use Per Subscriber)',
      price: 90
    }
  }
]

const BONUS_DOCS = [
  {
    icon: '🔄',
    badge: 'Phase 2 Roadmap',
    title: '07 — Connected Growth Loop (Future Option)',
    desc: 'How Reviews, Email Campaigns, Promo Vouchers & Direct Room Bookings can work together automatically once live.',
    pdfUrl: '/proposals-dec-2026/07_Future_Option_Connected_Growth_Loop.pdf',
    btnLabel: 'View Growth Loop PDF ↗'
  },
  {
    icon: '🍺',
    badge: 'EPOS & Stocktake',
    title: '08 — ICRTouch & Wet/Dry Stocktaking Plan',
    desc: 'Step-by-step guide for ringing Gift Vouchers through ICRTouch with £0 extra till fees and 100% accurate Wet (Drink) stocktaking.',
    pdfUrl: '/proposals-dec-2026/08_ICRTouch_Integration_and_Stocktaking_Plan.pdf',
    btnLabel: 'View ICRTouch Plan PDF ↗'
  },
  {
    icon: '📱',
    badge: 'Ready to Print',
    title: 'A5 Table Review QR Card (Print-Ready)',
    desc: 'Branded A5 table-tent / menu insert QR card ready to print and place on tables in the Saloon & Galley.',
    pdfUrl: '/proposals-dec-2026/The_Ship_Inn_Table_Review_QR_Card_A5.pdf',
    btnLabel: 'Open A5 QR Card PDF ↗'
  },
  {
    icon: '📘',
    badge: 'Staff Training',
    title: '2026 Staff Website User Manual',
    desc: 'Plain-English illustrated guide with live screenshots covering Menus, Gallery, Outstatic, Email Studio & Admin Hub.',
    pdfUrl: '/proposals-dec-2026/The_Ship_Inn_Staff_User_Manual_2026.pdf',
    btnLabel: 'Open Staff Manual PDF ↗'
  },
  {
    icon: '💷',
    badge: 'Sample Output',
    title: 'Sample Printable A5 Banknote Voucher',
    desc: 'Real example of the vintage banknote PDF voucher with scannable QR code that guests receive after Stripe checkout.',
    pdfUrl: '/proposals-dec-2026/The-Ship-Inn-Gift-Voucher-SHIP-DEMO-7924.pdf',
    btnLabel: 'View Sample Voucher PDF ↗'
  }
]

const ANALYTICS_DOCS = [
  {
    icon: '📊',
    badge: 'Full Period Report',
    title: 'In-Depth Website Analytics Report (19/08/2026 – 05/12/2026)',
    desc: 'Complete traffic, visitor engagement, top pages, device breakdown & conversion performance across the full reporting period.',
    pdfUrl: '/proposals-dec-2026/reports/Ship_Inn_InDepth_Analytics_Report_Period_20260819-20261205.pdf',
    btnLabel: 'Open Full Period Report PDF ↗'
  },
  {
    icon: '📖',
    badge: 'Plain-English Guide',
    title: 'Website Analytics Glossary Appendix',
    desc: 'Clear, jargon-free explanation of every metric in the reports (Pageviews, Bounce Rate, Sessions, Organic Search, UTM & more).',
    pdfUrl: '/proposals-dec-2026/reports/Website_Analytics_Glossary_Appendix.pdf',
    btnLabel: 'Open Analytics Glossary PDF ↗'
  },
  {
    icon: '📸',
    badge: 'Best Practice',
    title: 'Pub & B&B Website Photography Guide',
    desc: 'Practical tips for capturing bright, welcoming photos of rooms, food, roaring fires & Porlock Weir Harbour on any phone.',
    pdfUrl: '/proposals-dec-2026/reports/Pub-and-BnB-Website-Photography-Good-Practice-Guide.pdf',
    btnLabel: 'Open Photography Guide PDF ↗'
  }
]

const ARCHIVE_ANALYTICS = [
  { label: 'Analytics Report 01', pdfUrl: '/proposals-dec-2026/reports/Ship_Inn_InDepth_Analytics_Report_01.pdf' },
  { label: 'Analytics Report 02', pdfUrl: '/proposals-dec-2026/reports/Ship_Inn_InDepth_Analytics_Report_02.pdf' },
  { label: 'Analytics Report 03', pdfUrl: '/proposals-dec-2026/reports/Ship_Inn_InDepth_Analytics_Report_03.pdf' },
  { label: 'Analytics Report 04', pdfUrl: '/proposals-dec-2026/reports/Ship_Inn_InDepth_Analytics_Report_04.pdf' },
  { label: 'Analytics Report 05', pdfUrl: '/proposals-dec-2026/reports/Ship_Inn_InDepth_Analytics_Report_05.pdf' }
]

export default function ProposalHubClient() {
  const [selectedIds, setSelectedIds] = useState<string[]>(['02-testimonials', '05-email-studio', '06-gift-vouchers'])
  const [includePromoAddOn, setIncludePromoAddOn] = useState<boolean>(false)

  const toggleProposal = (id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      if (id === '06-gift-vouchers' && !next.includes('06-gift-vouchers')) {
        setIncludePromoAddOn(false)
      }
      return next
    })
  }

  const selectAll = () => {
    setSelectedIds(PROPOSALS.map((p) => p.id))
  }

  const clearAll = () => {
    setSelectedIds([])
    setIncludePromoAddOn(false)
  }

  const summary = useMemo(() => {
    const chosen = PROPOSALS.filter((p) => selectedIds.includes(p.id))
    const baseTotal = chosen.reduce((s, p) => s + p.price, 0)
    const addOnTotal = includePromoAddOn && selectedIds.includes('06-gift-vouchers') ? 90 : 0
    const total = baseTotal + addOnTotal
    const totalSaved = chosen.reduce((s, p) => s + p.saving, 0)
    const deposit = total / 2
    return { chosen, total, totalSaved, deposit, addOnTotal }
  }, [selectedIds, includePromoAddOn])

  const mailtoHref = useMemo(() => {
    const lines = summary.chosen.map((p) => `- Proposal ${p.num}: ${p.title} (£${p.price.toFixed(2)})`)
    if (includePromoAddOn && selectedIds.includes('06-gift-vouchers')) {
      lines.push('- Optional Add-On: Capped Email Campaign Promo QR Vouchers (£90.00)')
    }
    const body =
      lines.length > 0
        ? `Hi Martin,\n\nWe have reviewed The Ship Inn Digital Growth Proposals Hub and would like to go ahead with:\n\n${lines.join('\n')}\n\nEstimated Package Total: £${summary.total.toFixed(2)} (50% deposit: £${summary.deposit.toFixed(2)})\n\nPlease let us know next steps to get started!\n\nBest regards,\nThe Ship Inn, Porlock Weir`
        : `Hi Martin,\n\nWe have reviewed The Ship Inn Digital Growth Proposals Hub and would like to discuss the options.\n\nBest regards,\nThe Ship Inn, Porlock Weir`
    return `mailto:martin@itsmyapp.co.uk?subject=${encodeURIComponent('The Ship Inn — Proposal Selection (December 2026)')}&body=${encodeURIComponent(body)}`
  }, [summary, includePromoAddOn, selectedIds])

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans pb-20">
      {/* Top Private Proposal Ribbon */}
      <div className="bg-amber-400 text-slate-950 px-4 py-2 border-b border-amber-500">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="bg-slate-950 text-amber-300 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider">
              PRIVATE CLIENT HUB
            </span>
            <span>Prepared exclusively for The Ship Inn, Porlock Weir • December 2026</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin" className="underline hover:text-blue-900">
              Admin Hub ↗
            </Link>
            <Link href="/" className="underline hover:text-blue-900">
              Live Website ↗
            </Link>
          </div>
        </div>
      </div>

      {/* Maritime Luxury Hero Header */}
      <header className="bg-gradient-to-br from-[#0a192f] via-[#0f2547] to-[#0a192f] text-white border-b-4 border-amber-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/ship-inn-email-logo.png"
                  alt="The Ship Inn Crest"
                  className="w-14 h-14 rounded-full bg-white p-1.5 border-2 border-amber-400 shadow-md shrink-0"
                />
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-300 block">
                    The Ship Inn, Porlock Weir  •  Website Growth Suite
                  </span>
                  <h1 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                    Digital Growth Proposals &amp; Live Demos
                  </h1>
                </div>
              </div>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Everything in one place — explore each working live demo straight on your phone or PC, open any
                printable PDF proposal in 1 tap, and tick the modules you&apos;d like to switch live. Built with{' '}
                <strong className="text-amber-300">no increase to your existing website hosting</strong> and{' '}
                <strong className="text-amber-300">0% third-party commission</strong>.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-2xl p-4 sm:p-5 text-xs space-y-1.5 shrink-0 min-w-[230px]">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">Prepared By</div>
              <div className="text-sm font-extrabold text-white">Martin Cozens</div>
              <div className="text-slate-300">ItsMyApp • Web &amp; Digital Systems</div>
              <div className="pt-2 border-t border-white/15 text-[11px] text-slate-200 space-y-0.5">
                <div>Standard Rate: <strong>£45.00 / hr</strong></div>
                <div>All packages: <strong>Fixed Price Cap</strong></div>
                <div>Payment: <strong>50% Deposit / 50% Go-Live</strong></div>
              </div>
            </div>
          </div>

          {/* Key Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8">
            {[
              { val: '6 Modules', lbl: 'Pick & Mix Any Combination' },
              { val: 'No Extra Fee', lbl: 'Hosting As Billed (£0 Increase)' },
              { val: '5 Live Demos', lbl: 'Built & Ready to Test Today' },
              { val: '1-Tap PDFs', lbl: 'Opens on Any Phone or PC' }
            ].map((stat) => (
              <div key={stat.lbl} className="bg-white/8 border border-white/15 rounded-2xl px-4 py-3">
                <div className="text-lg sm:text-xl font-extrabold text-amber-300">{stat.val}</div>
                <div className="text-[11px] text-slate-300">{stat.lbl}</div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-10">
        {/* Interactive Package Builder Summary Bar */}
        <section className="bg-white rounded-3xl border-2 border-slate-900 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sticky top-3 z-30">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-slate-900 text-amber-300 px-2.5 py-0.5 rounded-full">
                Interactive Package Builder
              </span>
              <span className="text-xs font-bold text-slate-600">
                {summary.chosen.length} of {PROPOSALS.length} modules selected
                {includePromoAddOn && selectedIds.includes('06-gift-vouchers') ? ' + Promo QR Add-On' : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div className="text-2xl font-extrabold text-slate-950">
                £{summary.total.toFixed(2)}{' '}
                <span className="text-xs font-semibold text-slate-500">one-off fixed total</span>
              </div>
              {summary.total > 0 && (
                <>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    Saving £{summary.totalSaved.toFixed(2)} vs hourly
                  </span>
                  <span className="text-xs text-slate-500">
                    50% Deposit: <strong className="text-slate-900">£{summary.deposit.toFixed(2)}</strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition"
            >
              Select All 6
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold cursor-pointer transition"
            >
              Clear
            </button>
            <a
              href={mailtoHref}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-xs transition"
            >
              ✉️ Email Martin My Selection →
            </a>
          </div>
        </section>

        {/* SECTION 1: THE 6 CORE PROPOSALS */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-950">
                1. Core Digital Growth Proposals (01 – 06)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Each module can be commissioned independently or combined. Tick any card to calculate your package total.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PROPOSALS.map((item) => {
              const isSelected = selectedIds.includes(item.id)
              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-3xl border-2 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-5 transition ${
                    isSelected ? 'border-blue-600 ring-2 ring-blue-600/15' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Top Header Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 font-extrabold text-sm flex items-center justify-center shrink-0">
                          {item.num}
                        </span>
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 block">
                            {item.badge} • {item.ongoing}
                          </span>
                          <h3 className="text-base font-extrabold text-slate-950 leading-snug">{item.title}</h3>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xl font-extrabold text-slate-950">£{item.price.toFixed(0)}</div>
                        <span className="inline-block text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                          Save £{item.saving}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.tagline}</p>

                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {item.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <span className="text-emerald-600 font-extrabold mt-0.5">✓</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Optional Add-on (e.g. Proposal 06 Promo QR) */}
                    {item.optionalAddOn && (
                      <label className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-2xl px-3.5 py-2.5 text-xs cursor-pointer">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={includePromoAddOn}
                            onChange={(e) => {
                              const checked = e.target.checked
                              setIncludePromoAddOn(checked)
                              if (checked && !selectedIds.includes(item.id)) {
                                setSelectedIds((prev) => [...prev, item.id])
                              }
                            }}
                            className="w-4 h-4 accent-amber-600"
                          />
                          <span className="font-bold text-amber-950">{item.optionalAddOn.label}</span>
                        </div>
                        <span className="font-extrabold text-amber-900 shrink-0">+£{item.optionalAddOn.price}</span>
                      </label>
                    )}
                  </div>

                  {/* Card Footer: Select Toggle + Demo & PDF Buttons */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {item.demoLinks.map((dl) => (
                        <Link
                          key={dl.href}
                          href={dl.href}
                          target="_blank"
                          className="flex-1 min-w-[140px] text-center px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-amber-300 text-xs font-extrabold transition"
                        >
                          {dl.label}
                        </Link>
                      ))}
                      <a
                        href={item.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-extrabold transition text-center"
                      >
                        📄 Proposal PDF ↗
                      </a>
                    </div>

                    <label className="flex items-center justify-between gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 cursor-pointer transition">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleProposal(item.id)}
                          className="w-4 h-4 accent-blue-700"
                        />
                        <span>{isSelected ? 'Included in My Package' : 'Include in My Package'}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        50% Deposit: <strong>£{item.deposit.toFixed(2)}</strong>
                      </span>
                    </label>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* SECTION 2: BONUS PLANS, EPOS GUIDE & PRINT-READY KITS */}
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-slate-950">
              2. Strategic Plans, ICRTouch Guide &amp; Print-Ready Kits
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Supporting technical guides, future Phase 2 ideas, and ready-to-print PDF assets — all open in 1 tap.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {BONUS_DOCS.map((doc) => (
              <div
                key={doc.title}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xl">{doc.icon}</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {doc.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-950">{doc.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{doc.desc}</p>
                </div>
                <a
                  href={doc.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full text-center px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-white text-xs font-extrabold transition"
                >
                  {doc.btnLabel}
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: WEBSITE ANALYTICS REPORTS & GLOSSARY */}
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-slate-950">
              3. Website Analytics Reports &amp; Glossary
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Live website performance reports, plain-English analytics glossary, and photography good-practice guide.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ANALYTICS_DOCS.map((doc) => (
              <div
                key={doc.title}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xl">{doc.icon}</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                      {doc.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-950">{doc.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{doc.desc}</p>
                </div>
                <a
                  href={doc.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full text-center px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-amber-300 text-xs font-extrabold transition"
                >
                  {doc.btnLabel}
                </a>
              </div>
            ))}
          </div>

          {/* Previous Individual Period Reports Archive */}
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-extrabold text-slate-700">
              📁 Individual Analytics Reports Archive:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ARCHIVE_ANALYTICS.map((rep) => (
                <a
                  key={rep.label}
                  href={rep.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-900 border border-slate-200 hover:border-blue-300 text-xs font-bold text-slate-700 transition"
                >
                  📄 {rep.label} ↗
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: NEXT STEPS & TERMS */}
        <section className="bg-[#0a192f] text-white rounded-3xl p-6 sm:p-8 border-2 border-amber-500/60 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
              Ready to Switch Any Module Live?
            </span>
            <h2 className="font-serif text-2xl font-bold text-white">Simple, Transparent Terms</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every demo on this page is already built and running on The Ship Inn&apos;s infrastructure. Once you pick
              the modules you want, a <strong>50% deposit</strong> starts live activation &amp; QA, with the remaining{' '}
              <strong>50% due only upon handover &amp; sign-off</strong>. Ongoing website hosting remains{' '}
              <strong>as currently billed — with £0 increase</strong> for adding any of these modules.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <a
              href={mailtoHref}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold text-center transition"
            >
              ✉️ Email Martin to Go Live
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-bold text-center cursor-pointer transition"
            >
              🖨️ Print This Overview
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}
