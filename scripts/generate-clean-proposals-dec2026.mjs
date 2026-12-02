import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType,
  Header,
  Footer,
  PageNumber
} from 'docx'

const BRAND_NAVY = '0A192F'
const BRAND_BLUE = '1E3A8A'
const BRAND_AMBER = 'D97706'
const BRAND_GOLD = 'B45309'
const TEXT_DARK = '1E293B'
const TEXT_MUTED = '64748B'
const BG_LIGHT = 'F8FAFC'
const BORDER_COLOR = 'CBD5E1'
const GREEN_DARK = '166534'
const GREEN_BG = 'DCFCE7'

const OUT_DIR =
  'C:/Users/mcozens/Documents/Websites_Apps/02 Websites/The Ship Inn Porlock Weir/Proposals/December 2026 Proposals'
const BRAIN_DIR =
  'C:/Users/mcozens/.gemini/antigravity/brain/e5463797-c943-4e43-9d65-f99c29f86a55/proposals_dec2026'

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 110 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR } },
    children: [new TextRun({ text, bold: true, color: BRAND_NAVY, size: 26, font: 'Georgia' })]
  })
}

function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: opts.after ?? 110, line: 260 },
    children: [
      new TextRun({
        text,
        bold: opts.bold || false,
        italics: opts.italic || false,
        color: opts.color || TEXT_DARK,
        size: opts.size || 20,
        font: 'Arial'
      })
    ]
  })
}

function bullet(lead, body) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80, line: 250 },
    children: [
      new TextRun({ text: `${lead}: `, bold: true, color: BRAND_NAVY, size: 19, font: 'Arial' }),
      new TextRun({ text: body, color: TEXT_DARK, size: 19, font: 'Arial' })
    ]
  })
}

function makeTable(headers, rows, widths) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h, i) =>
          new TableCell({
            width: { size: widths[i], type: WidthType.PERCENTAGE },
            shading: { fill: BRAND_NAVY, type: ShadingType.CLEAR },
            margins: { top: 95, bottom: 95, left: 115, right: 115 },
            children: [
              new Paragraph({
                children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18, font: 'Arial' })]
              })
            ]
          })
        )
      }),
      ...rows.map((row, rIdx) =>
        new TableRow({
          children: row.map((cell, cIdx) => {
            const val = typeof cell === 'string' ? cell : cell.text
            const bg = typeof cell === 'object' && cell.bg ? cell.bg : rIdx % 2 === 0 ? 'FFFFFF' : BG_LIGHT
            const color = typeof cell === 'object' && cell.color ? cell.color : TEXT_DARK
            const bold = typeof cell === 'object' && cell.bold ? true : cIdx === 0
            return new TableCell({
              width: { size: widths[cIdx], type: WidthType.PERCENTAGE },
              shading: { fill: bg, type: ShadingType.CLEAR },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
                left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
                right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
              },
              margins: { top: 85, bottom: 85, left: 115, right: 115 },
              children: [
                new Paragraph({
                  spacing: { line: 235 },
                  children: [new TextRun({ text: val, bold, color, size: 18, font: 'Arial' })]
                })
              ]
            })
          })
        })
      )
    ]
  })
}

function callout(title, body) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      left: { style: BorderStyle.SINGLE, size: 22, color: BRAND_AMBER }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: 'FEF3C7', type: ShadingType.CLEAR },
            margins: { top: 120, bottom: 120, left: 190, right: 170 },
            children: [
              new Paragraph({
                spacing: { after: 50 },
                children: [new TextRun({ text: title, bold: true, color: BRAND_GOLD, size: 20, font: 'Georgia' })]
              }),
              new Paragraph({
                spacing: { after: 0, line: 250 },
                children: [new TextRun({ text: body, color: TEXT_DARK, size: 18, font: 'Arial' })]
              })
            ]
          })
        ]
      })
    ]
  })
}

async function buildProposal(logoBuf, spec) {
  const doc = new Document({
    creator: 'Martin Cozens | itsmyapp.co.uk',
    title: `The Ship Inn Porlock Weir — ${spec.title}`,
    sections: [
      {
        properties: {
          page: { margin: { top: 1050, right: 1050, bottom: 1050, left: 1050 } }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `The Ship Inn, Porlock Weir  |  ${spec.shortTitle} (Dec 2026)`,
                    color: TEXT_MUTED,
                    size: 16,
                    font: 'Arial'
                  })
                ]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'Prepared by Martin Cozens | itsmyapp.co.uk  •  www.theshipinnporlockweir.co.uk  •  Page ',
                    color: TEXT_MUTED,
                    size: 16,
                    font: 'Arial'
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], color: TEXT_MUTED, size: 16, font: 'Arial' }),
                  new TextRun({ text: ' of ', color: TEXT_MUTED, size: 16, font: 'Arial' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], color: TEXT_MUTED, size: 16, font: 'Arial' })
                ]
              })
            ]
          })
        },
        children: [
          // Branded Header Banner
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.SINGLE, size: 20, color: BRAND_AMBER },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 18, type: WidthType.PERCENTAGE },
                    verticalAlign: 'center',
                    shading: { fill: BRAND_NAVY, type: ShadingType.CLEAR },
                    margins: { top: 180, bottom: 180, left: 180, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new ImageRun({ data: logoBuf, transformation: { width: 68, height: 68 } })]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 82, type: WidthType.PERCENTAGE },
                    verticalAlign: 'center',
                    shading: { fill: BRAND_NAVY, type: ShadingType.CLEAR },
                    margins: { top: 180, bottom: 180, left: 100, right: 200 },
                    children: [
                      new Paragraph({
                        spacing: { after: 50 },
                        children: [
                          new TextRun({
                            text: 'THE SHIP INN, PORLOCK WEIR  •  COMMERCIAL PROPOSAL (DEC 2026)',
                            bold: true,
                            color: 'FCD34D',
                            size: 16,
                            font: 'Arial'
                          })
                        ]
                      }),
                      new Paragraph({
                        spacing: { after: 60 },
                        children: [
                          new TextRun({
                            text: spec.title,
                            bold: true,
                            color: 'FFFFFF',
                            size: 30,
                            font: 'Georgia'
                          })
                        ]
                      }),
                      new Paragraph({
                        spacing: { after: 0 },
                        children: [
                          new TextRun({
                            text: spec.subtitle,
                            italics: true,
                            color: 'CBD5E1',
                            size: 18,
                            font: 'Arial'
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          new Paragraph({ spacing: { before: 120 } }),

          p(
            'Prepared by: Martin Cozens | itsmyapp.co.uk  •  Target Website: www.theshipinnporlockweir.co.uk  •  Standard Rate: £45.00/hr',
            { bold: true, color: BRAND_BLUE, size: 18, after: 140 }
          ),

          h1('1. Scope & Commercial Overview'),
          p(spec.overview),
          ...(spec.demoNote ? [callout('Live Preview Ready to Review', spec.demoNote), new Paragraph({ spacing: { before: 120 } })] : []),

          h1('2. Itemised Implementation Schedule (Standard £45.00/hr Rate)'),
          makeTable(
            ['Deliverable', 'Technical Scope & Implementation', 'Est. Hours', 'Cost (@ £45/hr)'],
            spec.items,
            [24, 48, 12, 16]
          ),

          new Paragraph({ spacing: { before: 160 } }),

          h1('3. Turnkey Package & Investment Summary'),
          makeTable(
            ['Package Option', 'Included Deliverables', 'Total Hours', 'Package Price'],
            spec.packages,
            [24, 46, 12, 18]
          ),

          ...(spec.roiTitle
            ? [
                new Paragraph({ spacing: { before: 140 } }),
                callout(spec.roiTitle, spec.roiBody)
              ]
            : []),

          new Paragraph({ spacing: { before: 140 } }),

          h1('4. Payment Terms & Acceptance'),
          bullet('Hourly Rate', 'Standard contracted rate of £45.00 per hour, charged as a 1-hour minimum (15-minute increments thereafter).'),
          bullet('Deposit & Staging', `A 50% deposit (${spec.deposit} for the Turnkey Package) is payable upon commissioning; the remaining 50% balance is due upon live deployment and client sign-off.`),
          bullet('BACS Settlement', 'Martin Cozens  |  Sort Code: 08-93-00  |  Account No: 79002929  |  Payment strictly due by return upon invoice.'),
          bullet('Existing Support Plan', 'Ongoing hosting, SSL security, and platform maintenance continue under our existing agreement.')
        ]
      }
    ]
  })

  const buf = await Packer.toBuffer(doc)
  fs.writeFileSync(path.join(OUT_DIR, spec.filename), buf)
  fs.writeFileSync(path.join(BRAIN_DIR, spec.filename), buf)
  console.log(`Created: ${spec.filename} (${(buf.length / 1024).toFixed(1)} KB)`)
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.mkdirSync(BRAIN_DIR, { recursive: true })

  const logoWebp = path.join(process.cwd(), 'public', 'images', 'the_ship_inn2.webp')
  const logoBuf = await sharp(logoWebp).resize(180, 180).png().toBuffer()

  const proposals = [
    {
      filename: '01_Proposal_5_Rooms_and_QBook_Integration.docx',
      shortTitle: '5-Room Expansion & Q-Book Proposal',
      title: '5-Room Expansion & Q-Book Direct Booking Integration',
      subtitle: 'Expanding From the Cabins to All 5 Letting Rooms with Commission-Free Online Booking',
      overview:
        'This proposal covers expanding The Ship Inn Porlock Weir website to showcase all 5 letting rooms, adding bespoke Stay & Dine break cards, and embedding the Q-Book (Queensborough Group) direct online booking engine so guests can check live availability and book commission-free directly on your website.',
      items: [
        ['1. 5-Room Architecture & Schemas', 'Build dedicated UI cards & layouts for Rooms 1–5; configure occupancy, bed sizes, ensuite specs, and amenity badges.', '3.0 hrs', '£135.00'],
        ['2. Room Galleries & Photography', 'Process, compress, and configure swipeable WebP/AVIF image carousels and lightboxes for all 5 rooms.', '2.5 hrs', '£112.50'],
        ['3. Outstatic CMS Room Sync', 'Integrate room collections into Outstatic CMS so staff can easily update room descriptions, rates, and notices.', '2.0 hrs', '£90.00'],
        ['4. Q-Book Inventory & Rate Mapping', 'Configure Q-Book portal, property parameters, 5-room inventory mapping, rate plans (B&B / Room Only), and policies.', '3.5 hrs', '£157.50'],
        ['5. Availability Search Bar & Packages', 'Build responsive brand-styled availability search bar (Dates, Guests, Check Availability) plus Stay & Dine break cards on Homepage and /rooms.', '3.5 hrs', '£157.50'],
        ['6. In-App Q-Book Modal Embed', 'Embed seamless Q-Book reservation engine with auto-resizing modal for zero-dropoff mobile & desktop checkout.', '3.0 hrs', '£135.00'],
        ['7. Booking Conversion Analytics', 'Install custom Vercel Analytics tracking to measure availability searches, room clicks, and completed reservations.', '1.5 hrs', '£67.50'],
        ['8. Cross-Device Checkout QA', 'End-to-end checkout testing across iOS, Android, and desktop validating date pickers and payment flows.', '2.0 hrs', '£90.00']
      ],
      packages: [
        [
          'Complete 5-Room & Q-Book Turnkey Package',
          'All 8 deliverables above (Rooms 1–5, Stay & Dine packages, Q-Book live booking engine, conversion analytics & full QA).',
          '21.0 hrs',
          { text: '£850.00\n(Save £95.00)', bg: GREEN_BG, color: GREEN_DARK, bold: true }
        ],
        [
          'Itemised / Phased Delivery',
          'Approve Phase 1 (5 Rooms & Galleries) or Phase 2 (Q-Book Integration) individually as needed.',
          'Variable',
          'Billed @ £45/hr'
        ]
      ],
      deposit: '£425.00',
      roiTitle: '0% Direct Booking Commission & Fast Payback',
      roiBody:
        'Unlike OTAs (Booking.com / Expedia) which charge 15%–20% commission per stay, direct bookings via Q-Book incur zero commission. At an average room rate of £110–£140/night, just 7 to 8 direct bookings recoups the entire £850.00 investment. Third-party Q-Book software fees are billed directly by Queensborough Group.'
    },
    {
      filename: '02_Proposal_Guest_Testimonials_and_Review_Engine.docx',
      shortTitle: 'Guest Testimonials & Review Engine Proposal',
      title: 'Guest Testimonials & Photo Review Engine',
      subtitle: 'Activating Verified Guest Reviews, Photo Uploads & Google Star Rating Rich Snippets',
      overview:
        'This proposal activates the dedicated Guest Testimonials & Photo Review Engine natively inside The Ship Inn website. Because it shares our unified Admin Hub platform, setup and activation is fast and cost-effective. Guests can submit star ratings and dining/stay photos (auto-compressed to fast WebP), while every submission stays hidden in pending moderation until you approve it.',
      demoNote:
        'A working private preview is already staged for your inspection at www.theshipinnporlockweir.co.uk/demo-testimonials-7924 and manageable via your Admin Hub (/admin/testimonials — currently marked DEMO ONLY).',
      items: [
        ['1. Dedicated /reviews Page & Homepage Strip', 'Activate the /reviews directory with photo lightbox plus the lightweight testimonial carousel on the homepage.', '1.0 hr', '£45.00'],
        ['2. Guest /review QR Submission Portal', 'Activate /review portal (ready for pub table QR codes) with automatic WebP photo compression & anti-spam protection.', '1.0 hr', '£45.00'],
        ['3. Live Admin Hub Moderation', 'Promote /admin/testimonials from DEMO ONLY to live, enabling 1-click Approve, Edit, Archive & Google/TripAdvisor quote entry.', '1.0 hr', '£45.00'],
        ['4. Google Review Schema & QA', 'Enable JSON-LD AggregateRating & Review structured data for organic Google star ratings and complete mobile testing.', '1.0 hr', '£45.00']
      ],
      packages: [
        [
          'Complete Turnkey Review & Photo Suite',
          'All 4 deliverables above (/reviews directory, Homepage carousel, /review QR portal, live Admin moderation & Google Review Schema).',
          '4.0 hrs',
          { text: '£150.00\n(Save £30.00)', bg: GREEN_BG, color: GREEN_DARK, bold: true }
        ],
        [
          'Itemised As Needed',
          'Select individual workstreams as required.',
          'Variable',
          'Billed @ £45/hr'
        ]
      ],
      deposit: '£75.00',
      roiTitle: 'Turn Every Happy Table into Permanent Social Proof',
      roiBody:
        'Placing a simple QR code on dining tables and room welcome folders lets happy guests leave a photo review in 30 seconds — building trust for future diners and boosting local Exmoor search rankings.'
    },
    {
      filename: '03_Proposal_Mobile_CMS_and_Social_Reels_POSH.docx',
      shortTitle: 'Mobile CMS & Social Reels (POSH) Proposal',
      title: 'Mobile Staff Publisher & Social Reels Engine ("POSH")',
      subtitle: 'Publish on Site, Share to Social — 60-Second Mobile Updates & Auto-Archiving Events Feed',
      overview:
        'This proposal upgrades your News & Events page to our interactive Mobile CMS & Social Reels Engine ("POSH"). Built on our shared Admin Hub & Staff PWA engine, bar staff can open the "Ship Staff" icon on their phone, snap a photo or paste a Facebook/Instagram Reel link, and publish in under 60 seconds — with past events auto-archiving automatically.',
      demoNote:
        'A full working preview is staged at www.theshipinnporlockweir.co.uk/demo-posh-7924 and connected to your Staff Mobile Publisher (/staff — currently DEMO ONLY).',
      items: [
        ['1. Live /news-events Feed Upgrade', 'Replace the static list on /news-events with interactive Upcoming Events, News & Updates, and Past Events (Auto-Archive) tabs alongside Tide Times & Weather.', '1.5 hrs', '£67.50'],
        ['2. Universal Social Reels Player', 'Activate zero-penalty video player embedding Facebook Reels, Instagram Reels, YouTube Shorts, and camera-roll clips.', '1.0 hr', '£45.00'],
        ['3. Staff Mobile PWA Live Connection', 'Connect /staff ("Ship Staff" home-screen app) to live production feed with Silent Video Mode, audio overlay & auto image compression.', '1.0 hr', '£45.00'],
        ['4. Rich Facebook Share Cards & Handover', 'Enable dynamic OpenGraph social previews, 1-tap "Copy Facebook Link" with analytics tracking & 5-min staff walkthrough.', '1.0 hr', '£45.00']
      ],
      packages: [
        [
          'Complete POSH Mobile CMS & Reels Suite',
          'All 4 deliverables above (live /news-events upgrade, Reels player, Staff PWA connection, rich Facebook share cards & staff walkthrough).',
          '4.5 hrs',
          { text: '£175.00\n(Save £27.50)', bg: GREEN_BG, color: GREEN_DARK, bold: true }
        ],
        [
          'Itemised As Needed',
          'Select individual workstreams as required.',
          'Variable',
          'Billed @ £45/hr'
        ]
      ],
      deposit: '£87.50',
      roiTitle: 'Save 10+ Hours Every Month & Keep the Website Alive',
      roiBody:
        'Staff no longer need desktop PC logins to promote live music, daily blackboard specials, or harbour events. Publish once from the bar phone and share straight to Facebook with rich preview cards driving traffic back to your own website.'
    },
    {
      filename: '04_Proposal_ShipWreck_Music_Festival_2027_Hub.docx',
      shortTitle: 'ShipWreck Music Festival 2027 Proposal',
      title: 'ShipWreck Music Festival 2027 — Digital Hub & Live PDF',
      subtitle: 'Dedicated Festival Microsite (4th–6th June 2027), Band Lineup Engine & Printable A4 Timetable',
      overview:
        'This proposal launches a dedicated digital hub for the ShipWreck Music Festival (Friday 4th – Sunday 6th June 2027) at www.theshipinnporlockweir.co.uk/shipwreck. Built on our shared Admin Hub architecture to keep festival updates completely separate from day-to-day pub news, it includes your custom-branded festival intro videos, Band Lineup manager, inline sample music previews, and a live printable A4 PDF pocket timetable.',
      demoNote:
        'Your complete interactive preview is already live for review at www.theshipinnporlockweir.co.uk/demo-shipwreck-7924 (including the live clear-background A4 PDF at /api/demo-shipwreck/pdf — currently marked DEMO ONLY).',
      items: [
        ['1. Branded Festival Intro Videos', 'Custom-edited Ship Inn crest bumper (Standard Logo & Sailing Boat variants) seamlessly crossfading into the festival video with web poster assets.', '1.0 hr', '£45.00'],
        ['2. Live /shipwreck Microsite Activation', 'Promote /demo-shipwreck-7924 to live /shipwreck with day/stage filters (Fri 4th, Sat 5th, Sun 6th June & TBC), uncropped posters & table booking CTAs.', '1.5 hrs', '£67.50'],
        ['3. Authenticated Band CMS & Audio', 'Lock Create/Edit/Delete Band controls behind Admin Hub auth so staff can add acts, mark Date/Time TBC, attach optional MP3 clips & new-window social links.', '1.0 hr', '£45.00'],
        ['4. Live On-Demand Printable A4 PDF', 'Production serverless PDF generator creating a clean, white-background printer-friendly A4 pocket timetable directly from live band data.', '1.0 hr', '£45.00'],
        ['5. Homepage Promo Link & Analytics', 'Add festival promo link/banner on the main site & verify Vercel Analytics campaign tracking.', '0.5 hr', '£22.50']
      ],
      packages: [
        [
          'Complete ShipWreck 2027 Festival Package',
          'All 5 deliverables above (Branded Videos, Live /shipwreck Hub, Authenticated Band CMS, Live Printable A4 PDF & Homepage Promo).',
          '5.0 hrs',
          { text: '£195.00\n(Save £30.00)', bg: GREEN_BG, color: GREEN_DARK, bold: true }
        ],
        [
          'Itemised As Needed',
          'Select individual workstreams as required.',
          'Variable',
          'Billed @ £45/hr'
        ]
      ],
      deposit: '£97.50',
      roiTitle: 'Build Early Momentum for June 2027',
      roiBody:
        'Announcing confirmed acts gradually (with the TBC option for unconfirmed slots) lets you run multiple updates throughout Winter & Spring — filling rooms and quayside dining tables months in advance.'
    },
    {
      filename: '05_Proposal_Branded_Email_Campaign_Studio.docx',
      shortTitle: 'Branded Email Campaign Studio Proposal',
      title: 'In-House Branded Email Campaign Studio (Resend)',
      subtitle: '60-Second Branded Email Generator Inside Your Admin Hub — Zero Monthly Email Fees',
      overview:
        'This proposal replaces MailerLite with a super-simple Email Campaign Generator built directly into The Ship Inn Admin Hub (/admin/campaigns) powered by Resend. Staff can generate, schedule, and send professionally branded emails (ShipWreck Festival updates, What’s On, or Pub News) in under 60 seconds — with automatic GDPR 1-click unsubscribe and £0/month ongoing software fees on Resend’s free tier (up to 3,000 emails/month).',
      demoNote:
        'Your Email Campaign Studio is already staged inside /admin/campaigns (DEMO ONLY — live broadcasts locked until commissioned, with instant Test Email sending enabled for your review).',
      items: [
        ['1. Resend Domain Auth & Subscriber Migration', 'Verify theshipinnporlockweir.co.uk SPF/DKIM DNS records for inbox deliverability and migrate all 83 existing subscribers into The Ship Inn segment.', '1.0 hr', '£45.00'],
        ['2. Live Website Sign-Up & Auto Unsubscribe', 'Rewire the homepage newsletter signup (/api/newsletter) directly to Resend with automatic GDPR 1-click List-Unsubscribe handling.', '1.0 hr', '£45.00'],
        ['3. Branded Templates & Scheduled Sends', 'Activate 3 Outlook/Gmail-tested Ship Inn templates (ShipWreck 2027, What’s On, Pub News) plus delayed/scheduled broadcast support.', '1.0 hr', '£45.00'],
        ['4. Unlock Live Broadcasts & Handover', 'Unlock live audience broadcasting inside /admin/campaigns, complete Outlook/Gmail/iPhone QA, and update the Staff User Manual.', '1.0 hr', '£45.00']
      ],
      packages: [
        [
          'Complete Branded Email Studio Package',
          'All 4 deliverables above (Resend domain setup, 83-subscriber migration, live signup/unsubscribe, 3 branded templates, scheduled sends & live unlock).',
          '4.0 hrs',
          { text: '£150.00\n(Save £30.00)', bg: GREEN_BG, color: GREEN_DARK, bold: true }
        ],
        [
          'Itemised As Needed',
          'Select individual workstreams as required.',
          'Variable',
          'Billed @ £45/hr'
        ]
      ],
      deposit: '£75.00',
      roiTitle: '£0/Month Ongoing Email Costs & 60-Second Sends',
      roiBody:
        'With 83 subscribers (and room to grow up to 3,000 emails/month free on Resend), The Ship Inn pays £0/month in ongoing email marketing subscriptions — and staff can send or schedule a polished ShipWreck or Sunday Roast email in 60 seconds right from the Admin Hub.'
    }
  ]

  for (const spec of proposals) {
    if (process.argv[2] && !spec.filename.includes(process.argv[2])) continue
    await buildProposal(logoBuf, spec)
  }

  console.log('\nAll 4 clean £45/hr proposals saved to:', OUT_DIR)
}

run().catch((err) => {
  console.error('Error generating proposals:', err)
  process.exit(1)
})
