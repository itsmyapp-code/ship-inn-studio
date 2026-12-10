'use client'

import React, { useState, useEffect } from 'react'

export type AdminHelpTopic =
  | 'hub'
  | 'menus'
  | 'gallery'
  | 'staff'
  | 'testimonials'
  | 'shipwreck'
  | 'campaigns'
  | 'vouchers'

interface HelpGuide {
  title: string
  badge: string
  isDemo: boolean
  summary: string
  steps: Array<{ heading: string; detail: string }>
  tips: string[]
}

const HELP_GUIDES: Record<AdminHelpTopic, HelpGuide> = {
  hub: {
    title: 'Admin Hub — Quick Start Guide',
    badge: 'LIVE HUB',
    isDemo: false,
    summary:
      'The Admin Hub (/admin) is your single starting point for every Ship Inn website tool. Signing in here once automatically unlocks Menus, Gallery, Guest Testimonials, Create Post (POSH), Email Campaigns & ShipWreck 2027 for 30 days.',
    steps: [
      {
        heading: 'Live Website Management Tools',
        detail:
          'Menus Manager, Gallery Manager, and Guest Testimonials publish directly to your live public website (www.theshipinnporlockweir.co.uk). Create Post (POSH), Email Campaigns, and ShipWreck 2027 are also accessible directly from this hub.'
      },
      {
        heading: 'Install "Ship Admin" on Your Phone',
        detail:
          'Android Chrome: tap ⋮ → Add to Home screen → Install. iPhone Safari: tap Share (square with arrow) → Add to Home Screen → Add.'
      },
      {
        heading: 'Lock on Shared Devices',
        detail:
          'If using a shared pub tablet or bar PC, tap the green "🔓 Lock" button in the top right corner when finished.'
      }
    ],
    tips: [
      'Every tool has a dark navy "← Admin Home" button in the top bar to bring you straight back here.',
      'Need to reset the Admin Passcode or switch a DEMO ONLY feature live? Contact Martin at itsmyapp.co.uk.'
    ]
  },
  menus: {
    title: 'Menus Manager — Staff Help Guide',
    badge: 'LIVE SITE',
    isDemo: false,
    summary:
      'Use the Menus Manager (/admin/menus) to upload or replace your live Food, Sunday Lunch, Children’s, and Drinks PDF menus on the public Galley & Saloon page.',
    steps: [
      {
        heading: '1. Choose Your Menu Slot',
        detail:
          'Pick which menu you are updating (e.g. Main Menu, Sunday Lunch, Drinks) and check the Menu Title.'
      },
      {
        heading: '2. Use an Evergreen Subtitle (No Dates!)',
        detail:
          'Enter a timeless subtitle such as "Seasonal Classics", "Served 12–2:30pm", or "Winter Menu". Avoid putting specific months/years like "Sept 2026" so your menu never looks outdated.'
      },
      {
        heading: '3. Select Your PDF File & Upload',
        detail:
          'Tap Choose File, select the new .pdf menu from your computer or phone, and tap Upload.'
      },
      {
        heading: '4. Allow ~60 Seconds to Publish',
        detail:
          'The updated PDF commits automatically and refreshes on www.theshipinnporlockweir.co.uk/food-drink within about one minute.'
      }
    ],
    tips: [
      'Export menus from Word or Canva as standard PDF (under 10MB) so they open instantaneously on guests’ phones.',
      'Refresh the live /food-drink page after ~60 seconds to confirm your new menu is showing.'
    ]
  },
  gallery: {
    title: 'Gallery Manager — Staff Help Guide',
    badge: 'LIVE SITE',
    isDemo: false,
    summary:
      'Upload fresh pub, food, harbour, or room photographs straight to the live /gallery page — or remove outdated photos in one tap.',
    steps: [
      {
        heading: '1. Pick a Photo from Phone or PC',
        detail:
          'Choose any JPG, PNG, or WebP photo. The system automatically resizes and converts every upload into ultra-fast AVIF & WebP formats for mobile visitors.'
      },
      {
        heading: '2. Give It a Clear Title & Category',
        detail:
          'Enter a descriptive title (e.g. "Sunset over Porlock Weir Harbour") and select the matching category (The Pub, Food & Drink, Harbour, Rooms, etc.).'
      },
      {
        heading: '3. Upload & Publish',
        detail:
          'Tap Upload. Your new photograph will appear on the live /gallery page within ~60 seconds.'
      },
      {
        heading: '4. Delete Outdated Photos',
        detail:
          'Scroll to the existing gallery grid below and tap Delete on any photo you wish to remove.'
      }
    ],
    tips: [
      'Landscape (horizontal) photos look best in the gallery grid.',
      'Wait ~60 seconds after uploading or deleting for Vercel to rebuild the live gallery.'
    ]
  },
  staff: {
    title: 'Create Post (POSH Mobile Publisher) — Full Help Guide',
    badge: 'LIVE SITE',
    isDemo: false,
    summary:
      'POSH ("Publish Own Site, Syndicate Here") lets busy bar staff publish news, events, photos, videos, reels, and optional menu PDFs straight to your live News & Events page (/news-events) in under 60 seconds — then share directly to Facebook.',
    steps: [
      {
        heading: '1. Pick Your Post Type: 📰 Pub News vs 📅 Calendar Event',
        detail:
          'Choose "📰 Pub News" for general updates, daily specials, or harbour photos. Choose "📅 Calendar Event" for dated nights (live music, quiz nights, festive dinners) — this reveals Event Date, Event Time, Location & a "Booking Required" tickbox, and automatically archives the event once the date has passed.'
      },
      {
        heading: '2. Optional Post Headline, Main Update & Extra Details',
        detail:
          'Enter an optional crisp Post Headline (used for website cards and Facebook link previews — or leave blank to auto-use the first sentence), write your main update, and tap "Extra Details" for optional secondary notes or an Action / CTA button (e.g. Book a Table, View Menu, or Call).'
      },
      {
        heading: '3. Photos / Flyer + Photo Reel Motion (Ken Burns) & Video Export',
        detail:
          'Tap "Photos / Flyer" (or drag-and-drop) to attach up to 10 photos (auto-compressed to fast WebP, Photo 1 = Cover). When you add 2+ photos, "✨ Photo Reel Motion & Video Export" unlocks: choose Ken Burns (Zoom & Pan), Smooth Crossfade, or Slide Left, set seconds per photo, add a Text Overlay & Music, and export as a ready-to-share Video Reel.'
      },
      {
        heading: '4. Upload a Video / Reel + Text Overlays & Music Studio',
        detail:
          'Tap "Video / Reel" to upload an MP4, MOV, or WebM clip from your phone. Use "Silent Video Mode" to mute background pub chatter, open the Music Studio to attach a royalty-free soundtrack (or upload your own MP3) with volume control, and add a styled Text Overlay (Top, Center, or Bottom in Brand, Bold, Clean, or Orange styles).'
      },
      {
        heading: '5. Embed a Social Link (Facebook / Instagram / YouTube)',
        detail:
          'Already posted a Reel on Facebook, Instagram, or YouTube Shorts? Tap "Social Link", press "Paste", and the video embeds straight into your website post.'
      },
      {
        heading: '6. Optional: Attach a Menu or Wine List PDF',
        detail:
          'Tap "Menu PDF" in the toolbar to open the PDF uploader directly underneath the button and attach a downloadable PDF (e.g. Sunday Lunch Menu, Festive Menu, or Wine List) to EITHER a Pub News post OR a Calendar Event.'
      },
      {
        heading: '7. Publish, Auto-Archive & Share to Facebook',
        detail:
          'Tap "Publish" to send your post live to the feed (Calendar Events automatically move to Past Events once their date passes). Tap "Copy Share Link" to paste a rich branded preview card onto The Ship Inn Facebook page. Scroll down to Edit or Delete any post anytime.'
      }
    ],
    tips: [
      'LIVE SITE: Posts published here appear immediately on www.theshipinnporlockweir.co.uk/news-events.',
      'Install /staff onto bar phones ("Add to Home Screen") as the "Ship Staff" app for 1-tap access behind the bar.',
      'POSH means your website is always the master source of truth — update once here, then share to Facebook in 1 tap.'
    ]
  },
  testimonials: {
    title: 'Guest Testimonials Manager — Help Guide',
    badge: 'LIVE SITE',
    isDemo: false,
    summary:
      'Moderate guest reviews submitted via your table-side QR code (/review) and add standout quotes from Google or TripAdvisor. Approved reviews publish straight to your Homepage carousel and /reviews page (alongside automatic live Google Reviews).',
    steps: [
      {
        heading: '1. Check Pending Submissions & Auto Thank-You Email',
        detail:
          'When guests scan your A5 Table QR Card (/review) and submit a 1–5 star rating with photos and their private email address, it lands here as "Pending Review" (hidden until approved) and automatically sends the guest a branded Ship Inn Thank-You email. Guests who tick the Newsletter opt-in (and optional "I’m a Local" toggle) are added automatically to Resend without duplicates.'
      },
      {
        heading: '2. Approve, Edit, or Delete',
        detail:
          'Read each submission, fix any minor typos with Edit if needed, and click Approve to publish it directly to the Homepage carousel and /reviews.'
      },
      {
        heading: '3. Auto-Sync & 1-Click Sync Google & TripAdvisor',
        detail:
          'This page automatically checks Google & TripAdvisor for new 4★–5★ reviews when opened (or tap "🔄 Sync Google & TripAdvisor" anytime). Brand-new reviews land in Pending Approval — nothing goes live until you click Approve, and archived reviews never re-import.'
      },
      {
        heading: '4. View Live Reviews',
        detail:
          'Tap "View Live Reviews ↗" in the top green bar to see the public /reviews page.'
      }
    ],
    tips: [
      'Reviewer email addresses are kept strictly private and never displayed publicly.',
      'Guest photos uploaded via /review are automatically compressed to fast WebP on the guest’s phone.'
    ]
  },
  shipwreck: {
    title: 'ShipWreck Music Festival 2027 Hub — Help Guide',
    badge: 'DEMO ONLY',
    isDemo: true,
    summary:
      'Manage the dedicated ShipWreck Music Festival 2027 (4th–6th June 2027) lineup, band posters, audio previews, and live printable A4 pocket timetable PDF.',
    steps: [
      {
        heading: '1. Compare Branded Intro Videos',
        detail:
          'Use the "Standard Logo" vs "⛵ Sailing Boat" switcher on the hero video to preview both Ship Inn intro animations.'
      },
      {
        heading: '2. Add a Confirmed or TBC Band',
        detail:
          'Click "+ Create Band Post", enter the Band Name, Genre, Stage, and Photo. If set times aren’t finalised yet, tick "⏳ Date & Time TBC" — you can easily update it later.'
      },
      {
        heading: '3. Optional Audio Clips & Social Links',
        detail:
          'Attach an optional MP3 preview clip (leave blank if none — the audio player hides automatically) and paste Spotify, Facebook, Instagram, or YouTube links.'
      },
      {
        heading: '4. Download Live Printable A4 Timetable PDF',
        detail:
          'Click "Download PDF Guide" anytime to generate a crisp, white-background printer-friendly A4 timetable directly from your live band lineup.'
      }
    ],
    tips: [
      'DEMO ONLY: Editing or deleting bands here only affects /demo-shipwreck-7924 and its PDF.',
      'Every band card has "✏️ Edit" and "🗑️ Delete" buttons in the top-right corner.'
    ]
  },
  campaigns: {
    title: 'Email Campaign Studio (Resend) — Help Guide',
    badge: 'LIVE SITE',
    isDemo: false,
    summary:
      'Create, save, test, and schedule branded Ship Inn emails from hello@theshipinnporlockweir.co.uk in 60 seconds — with up to 1,000 subscribers & unlimited broadcasts free on Resend (£0/month).',
    steps: [
      {
        heading: '1. Pick a Branded Template (Including Ship’s Log & Merry Christmas Video)',
        detail:
          'Start with "📄 Blank Clean" (crisp white), "📜 Ship’s Log" (nautical blog/journal style on vintage aged parchment paper), "📅 What’s On", "⚓ Pub News", or choose from 9 Seasonal & Special Event templates in the dropdown (including the ready-to-send "🎬 Merry Christmas & Update Your Details (Video)" template).'
      },
      {
        heading: '2. Banner Photo or Video (MP4/MOV) + Extra Gallery Photos',
        detail:
          'Tap "📷 Choose Photo" for a banner image or "🎬 Choose Video (MP4/MOV)" to upload a video — videos automatically generate an Outlook/Gmail-safe "WATCH VIDEO" thumbnail linked to our branded /watch video player page. Adjust banner size (Small, Medium, Large, or Full), add up to 6 Extra Gallery Photos, and style text with Bold/Italic/Underline, Font Size and Font Style controls.'
      },
      {
        heading: '3. Target All Subscribers or Locals Only',
        detail:
          'Choose between "🌍 All Subscribers" or "🏡 Locals Only" (guests who ticked "I’m a Local" on the website, /review, or /preferences) — ideal for short-notice midweek Food & Drink offers.'
      },
      {
        heading: '4. Save, Copy & Reuse Drafts',
        detail:
          'Use "💾 Save Draft" and "📁 Saved Drafts" in the top bar to save work-in-progress emails across PC & phone, or duplicate a past campaign in 1 click.'
      },
      {
        heading: '5. Optional Capped Promo Voucher QR (Optional Add-On)',
        detail:
          'Greyed out until the Online Gift Vouchers & Bar QR Scanner module is enabled — unlocks automatically if commissioned in the future.'
      },
      {
        heading: '6. Mandatory Test Email → Tick Approval → Final Confirm',
        detail:
          'For safety, live broadcasting stays locked until you: (1) send a Test Email to yourself for the current version, (2) tick the box confirming it looks right in your inbox, and (3) press Send/Schedule and confirm the final popup. Any edit resets the check so typos can never slip out.'
      }
    ],
    tips: [
      'LIVE SITE: Broadcasts send directly to your verified Ship Inn subscriber list in Resend — always send a quick Test Email first.',
      'Every email footer automatically includes "Update your details & preferences" (/preferences) and 1-click GDPR Unsubscribe.',
      'All Ship Inn website links automatically include UTM tags for Google Analytics tracking.'
    ]
  },
  vouchers: {
    title: 'Gift Vouchers & Bar QR Redemption — Help Guide',
    badge: 'DEMO ONLY',
    isDemo: true,
    summary:
      'Interactive preview of The Ship Inn’s Online Gift Voucher system: 3 vintage banknote designs, real scannable QR PDFs, 2D handheld bar scanner, Department accounting, auto-expiry, and Guest Balance Check.',
    steps: [
      {
        heading: 'Tab 1 — Guest Storefront & Scheduled Delivery',
        detail:
          'Test Classic Banknote, Christmas, and Birthday designs, pick £25–£150 or a custom amount, optionally choose a Scheduled Delivery Date for birthdays or Christmas (12-month validity shifts automatically to start from that date), accept Terms & Conditions, and click Simulate Stripe Checkout to download a printable A5 PDF with scannable QR.'
      },
      {
        heading: 'Tab 2 — Bar Scan, Walk-in Bar Sales & Lost Voucher Recovery',
        detail:
          'Starts completely blank until a QR code is scanned (USB/Bluetooth 2D handheld scanner or 📷 Phone Camera Scan) or searched by code, Stripe Payment ID (pi_...), recipient, or purchaser and clicked. Tap "✕ Close" to clear the screen between guests. Use "➕ Issue / Sell Bar Voucher" to record walk-in Bar Card/Cash sales (including optional Pre-Printed Card Stock Serial #) or Free/Comp vouchers in one unified ledger, and tap "📧 Resend Lost Voucher" to email a replacement PDF/QR copy without opening Stripe.'
      },
      {
        heading: 'Automatic Expiry & Audited Manager Override (+30 Days)',
        detail:
          'Vouchers past 12 months auto-lock as ⛔ EXPIRED (try sample SHIP-EXP1-2025). Managers can reactivate an expired voucher using the 1-click "+30 Days" or "+3 Mos" buttons (or any custom date) with their Name and Reason — permanently logged in the audit trail.'
      },
      {
        heading: 'Tab 3 — Financial Reports, Stripe Net Payout, A4 Portrait PDF & CSV',
        detail:
          'Pick Today, This Week, This Month, All Time, or a Custom Date Range to see Paid Online (Stripe Gross & Est. Net Payout after 1.5% + 20p fee), Paid at Bar (Cash/Card), Paid Vouchers Redeemed by Department, and Free/Comp & Email Campaign Promos shown separately with full department detail — alongside the always-open Live Balance Sheet ("We Owe Customers"). Tap "🖨️ Print / Save PDF Report" for an A4 Portrait printout of your chosen period, Live Balance Sheet & Filtered Master Ledger, or "⬇️ Export CSV" for Excel.'
      },
      {
        heading: 'UK HMRC VAT Rules for Ship Inn Gift Vouchers (20% Standard Rate)',
        detail:
          'Because all dine-in food, drinks & rooms at The Ship Inn are 20% standard-rated VAT, gift vouchers are Single-Purpose Vouchers (SPV). VAT (20% = Gross ÷ 6) is accounted for at Point of Sale (when purchased online via Stripe or at the bar till). When the guest later redeems the voucher, ring it up as a voucher tender/payment — there is NO second VAT charge. Expired unused vouchers already had VAT paid at purchase, and Free/Comp or Email Promo vouchers carry £0 VAT at issue.'
      },
      {
        heading: 'Tab 4 — Guest Balance Checker',
        detail:
          'Guests scan their QR code or type their code to check remaining credit & expiry date without seeing private purchaser details.'
      }
    ],
    tips: [
      'DEMO ONLY: Simulated checkout charges £0. In live production, Stripe deposits funds directly into The Ship Inn’s bank account (1.5% + 20p per UK card sale, £0/month fixed).',
      'Works with any £35–£45 plug-and-play USB/Bluetooth 2D scanner, phone camera, or PC webcam.'
    ]
  }
}

export default function AdminHelpButton({
  topic,
  compact = false
}: {
  topic: AdminHelpTopic
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const guide = HELP_GUIDES[topic]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${
          compact ? 'min-h-[36px] px-3 py-1.5 text-xs' : 'min-h-[40px] px-3.5 py-1.5 text-xs'
        } rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-300 font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0`}
        title={`Open ${guide.title}`}
      >
        <span>❓</span>
        <span>Help</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border-2 border-slate-200 max-w-2xl w-full max-h-[88vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-[#0a192f] text-white px-5 sm:px-6 py-4 border-b-4 border-amber-500 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                      guide.isDemo
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-400 text-slate-950'
                    }`}
                  >
                    {guide.badge}
                  </span>
                  <span className="text-[11px] text-amber-300 font-bold uppercase tracking-wider">
                    Staff User Manual • 2026 Edition
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-serif font-bold leading-snug">{guide.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-sm flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close Help"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-slate-700 font-sans">
              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                {guide.summary}
              </p>

              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Step-by-Step Instructions
                </h3>
                {guide.steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs space-y-1"
                  >
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900">{s.heading}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{s.detail}</p>
                  </div>
                ))}
              </div>

              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-1.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                  💡 Quick Tips &amp; Support
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-amber-950 leading-relaxed">
                  {guide.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">
                Support: <strong>itsmyapp.co.uk</strong>
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-900 text-white font-bold cursor-pointer"
              >
                Got It — Close Help
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
