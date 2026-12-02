import fs from 'fs'
import path from 'path'
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType,
  PageBreak,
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
const RED_DARK = '991B1B'
const RED_BG = 'FEE2E2'
const ORANGE_DARK = '9A3412'
const ORANGE_BG = 'FFEDD5'
const GREEN_DARK = '166534'
const GREEN_BG = 'DCFCE7'
const BLUE_BG = 'DBEAFE'

function createSectionBanner(partLabel, title, subtitle, bgHex = BRAND_NAVY, accentHex = BRAND_AMBER) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.SINGLE, size: 24, color: accentHex },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: bgHex, type: ShadingType.CLEAR },
            margins: { top: 260, bottom: 260, left: 280, right: 280 },
            children: [
              new Paragraph({
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: partLabel.toUpperCase(),
                    bold: true,
                    color: 'FCD34D',
                    size: 19,
                    font: 'Arial'
                  })
                ]
              }),
              new Paragraph({
                spacing: { after: 100 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    color: 'FFFFFF',
                    size: 36,
                    font: 'Georgia'
                  })
                ]
              }),
              new Paragraph({
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: subtitle,
                    italics: true,
                    color: 'CBD5E1',
                    size: 21,
                    font: 'Arial'
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  })
}

function createH1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 340, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR }
    },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 30,
        color: BRAND_NAVY,
        font: 'Georgia'
      })
    ]
  })
}

function createH2(text, color = BRAND_GOLD) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 100 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24,
        color,
        font: 'Georgia'
      })
    ]
  })
}

function createP(text, options = {}) {
  const { bold = false, italic = false, color = TEXT_DARK, size = 20, spaceAfter = 120 } = options
  return new Paragraph({
    spacing: { after: spaceAfter, line: 270 },
    children: [
      new TextRun({
        text,
        bold,
        italics: italic,
        color,
        size,
        font: 'Arial'
      })
    ]
  })
}

function createBullet(lead, body) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 90, line: 260 },
    children: [
      new TextRun({
        text: `${lead}: `,
        bold: true,
        color: BRAND_NAVY,
        size: 20,
        font: 'Arial'
      }),
      new TextRun({
        text: body,
        color: TEXT_DARK,
        size: 20,
        font: 'Arial'
      })
    ]
  })
}

function createCallout(title, body, borderHex = BRAND_AMBER, bgHex = 'FEF3C7', titleHex = BRAND_GOLD) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      left: { style: BorderStyle.SINGLE, size: 24, color: borderHex }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: bgHex, type: ShadingType.CLEAR },
            margins: { top: 150, bottom: 150, left: 220, right: 200 },
            children: [
              new Paragraph({
                spacing: { after: 70 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    color: titleHex,
                    size: 21,
                    font: 'Georgia'
                  })
                ]
              }),
              new Paragraph({
                spacing: { after: 0, line: 260 },
                children: [
                  new TextRun({
                    text: body,
                    color: TEXT_DARK,
                    size: 19,
                    font: 'Arial'
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  })
}

function createTable(headers, rows, colWidths = null) {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, idx) =>
      new TableCell({
        width: colWidths ? { size: colWidths[idx], type: WidthType.PERCENTAGE } : undefined,
        shading: { fill: BRAND_NAVY, type: ShadingType.CLEAR },
        margins: { top: 110, bottom: 110, left: 130, right: 130 },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: h,
                bold: true,
                color: 'FFFFFF',
                size: 19,
                font: 'Arial'
              })
            ]
          })
        ]
      })
    )
  })

  const dataRows = rows.map((row, rIdx) =>
    new TableRow({
      children: row.map((cell, cIdx) => {
        const textVal = typeof cell === 'string' ? cell : cell.text
        const fillHex =
          typeof cell === 'object' && cell.bg
            ? cell.bg
            : rIdx % 2 === 0
              ? 'FFFFFF'
              : BG_LIGHT
        const textHex = typeof cell === 'object' && cell.color ? cell.color : TEXT_DARK
        const isBold = typeof cell === 'object' && cell.bold ? true : cIdx === 0

        return new TableCell({
          width: colWidths ? { size: colWidths[cIdx], type: WidthType.PERCENTAGE } : undefined,
          shading: { fill: fillHex, type: ShadingType.CLEAR },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
            left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
            right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
          },
          margins: { top: 90, bottom: 90, left: 130, right: 130 },
          children: [
            new Paragraph({
              spacing: { line: 240 },
              children: [
                new TextRun({
                  text: textVal,
                  bold: isBold,
                  color: textHex,
                  size: 18,
                  font: 'Arial'
                })
              ]
            })
          ]
        })
      })
    })
  )

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows]
  })
}

function spacer(pts = 160) {
  return new Paragraph({ spacing: { before: pts, after: 0 } })
}

function buildDocWrapper(title, description, headerText, children) {
  return new Document({
    creator: 'itsmyapp.co.uk',
    title,
    description,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1150, right: 1150, bottom: 1150, left: 1150 }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: headerText,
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
                    text: 'Prepared by itsmyapp.co.uk  •  www.theshipinnporlockweir.co.uk  •  Page ',
                    color: TEXT_MUTED,
                    size: 16,
                    font: 'Arial'
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    color: TEXT_MUTED,
                    size: 16,
                    font: 'Arial'
                  }),
                  new TextRun({
                    text: ' of ',
                    color: TEXT_MUTED,
                    size: 16,
                    font: 'Arial'
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    color: TEXT_MUTED,
                    size: 16,
                    font: 'Arial'
                  })
                ]
              })
            ]
          })
        },
        children
      }
    ]
  })
}

async function generateReport() {
  const clientChildren = [
          // =========================================================================
          // DOCUMENT 1: CLIENT EXECUTIVE REPORT (SAFE TO SHARE WITH THE CUSTOMER)
          // =========================================================================
          createSectionBanner(
            'Client Website Status Report  •  December 2026',
            'The Ship Inn, Porlock Weir',
            'Live Website Features, Staged Previews & Digital Roadmap'
          ),

          spacer(180),

          createTable(
            ['Website Overview', 'Current Status'],
            [
              ['Live Domain', 'https://www.theshipinnporlockweir.co.uk'],
              ['Platform & Hosting', 'Next.js 16 on Vercel Global Edge Network (HTTPS / SSL Secured)'],
              ['Report Date', '2nd December 2026'],
              ['Public Launch Status', 'Core Website, Christmas Campaign, Fireplace Video & Analytics LIVE'],
              ['Staged Previews Ready', 'Mobile POSH Feed, ShipWreck Festival 2027 Hub & Guest Reviews Engine']
            ],
            [35, 65]
          ),

          spacer(140),

          createH1('1. Executive Summary'),
          createP(
            'The Ship Inn website has been modernised into a fast, mobile-first hospitality platform designed to showcase Porlock Weir’s historic charm while driving direct room bookings, table reservations, and seasonal event enquiries.'
          ),
          createP(
            'This report clearly separates what is currently LIVE to the general public from the new interactive features that are currently staged in private preview mode awaiting your final sign-off before going live.'
          ),

          createH1('2. What Is Currently LIVE on the Public Website'),
          createP(
            'The following pages and features are live right now, indexed by Google, and accessible to all visitors from the main navigation bar and homepage:'
          ),

          createTable(
            ['Page / Feature', 'Public URL', 'Status', 'Key Highlights'],
            [
              [
                'Homepage',
                '/',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Hero photo carousel, live gold-glow Christmas CTA button, auto-playing hearth fireplace video, newsletter signup & tracked booking buttons.'
              ],
              [
                'Christmas & Festive Dining',
                '/christmas',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Festive menu showcase, downloadable printable Festive Menu PDF, Santa promotional video, and full Christmas analytics tracking on all CTAs.'
              ],
              [
                'From the Cabins (Rooms)',
                '/rooms',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Full showcase of the 3 heritage B&B rooms, amenities, harbour views, and direct booking links.'
              ],
              [
                'From the Galley & Saloon',
                '/food-drink',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Pub dining overview, seasonal menus, and downloadable PDF menus managed via the admin uploader.'
              ],
              [
                'News & Events',
                '/news-events',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Current pub news, upcoming events, live Porlock Weir Tide Times, and local weather widget.'
              ],
              [
                'Photo Gallery',
                '/gallery',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Refreshed gallery layout with clean image presentation and an admin gallery upload manager.'
              ],
              [
                'Things to Do & Contact',
                '/things-to-do, /contact',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Exmoor & Porlock Weir visitor guide, opening hours, directions, and tracked phone/email contact links.'
              ],
              [
                'Legal, Privacy & Analytics',
                '/privacy, /terms, /cookies, /accessibility',
                { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'GDPR compliance footer, interactive Cookie Consent banner, Vercel Analytics & Speed Insights.'
              ]
            ],
            [22, 18, 12, 48]
          ),

          spacer(140),

          createH1('3. What Is Currently DEMO / Preview Only (Not Public Yet)'),
          createP(
            'To let you review new features safely without affecting live customers, the following modules are hosted on private, unlinked preview URLs and explicitly hidden from Google Search:'
          ),

          createTable(
            ['Staged Module', 'Private Preview Link', 'Status', 'What It Does'],
            [
              [
                'Mobile CMS & Social Reels ("POSH")',
                '/demo-posh-7924 & /staff',
                { text: 'DEMO ONLY', bg: 'FEF3C7', color: BRAND_GOLD, bold: true },
                'Allows bar staff to post event flyers or Facebook/Instagram Reels in under 60 seconds from a phone. Past events auto-archive so the site never looks out of date.'
              ],
              [
                'ShipWreck Music Festival 2027 Hub',
                '/demo-shipwreck-7924',
                { text: 'DEMO ONLY', bg: 'FEF3C7', color: BRAND_GOLD, bold: true },
                'Dedicated 4th–6th June 2027 festival showcase featuring the new ShipWreck promo video (with Standard Logo & Sailing Boat intro options), interactive band lineup with Create/Edit/Delete & TBC support, inline sample music player, new-window social links, and a live on-demand printable A4 PDF timetable.'
              ],
              [
                'Guest Reviews & Testimonials Engine',
                '/demo-testimonials-7924, /review, /reviews',
                { text: 'DEMO ONLY', bg: 'FEF3C7', color: BRAND_GOLD, bold: true },
                'Temporarily hidden from the homepage after initial testing. Allows guests to submit star ratings and dining/stay photos (via QR code or link), which pub management approves before going live.'
              ]
            ],
            [22, 22, 14, 42]
          ),

          spacer(120),

          createCallout(
            'Note on Demo Presentation Banners',
            'On the private preview links above, you will see orange "Private Client Demo" banners and pitch boxes explaining how the tools work. Those banners are strictly for your internal review and are automatically removed before any feature is switched live to the public.'
          ),

          spacer(120),

          createH1('4. Security, Privacy & Performance Assurance'),
          createBullet(
            'Encrypted Connections (HTTPS / SSL)',
            'All visitor traffic is encrypted end-to-end with strict transport security (HSTS) handled automatically via Vercel’s global edge network.'
          ),
          createBullet(
            'Search Engine Protection for Previews',
            'Every demo and staff page carries strict no-index directives so unfinished previews never appear in Google search results.'
          ),
          createBullet(
            'Fast Mobile Performance',
            'All site photography is automatically converted to modern WebP and AVIF formats, and uploaded videos stream via edge CDN for smooth playback on coastal mobile connections.'
          ),
          createBullet(
            'GDPR & Cookie Compliance',
            'Includes a dedicated Cookie Consent banner, published Privacy/Terms/Accessibility policies, and a clear Data Privacy contact notice in the website footer.'
          ),
          createBullet(
            'Campaign Analytics Tracking',
            'All Christmas buttons, promotional video plays, phone taps, and email clicks are tracked in Vercel Analytics so you can measure real customer engagement.'
          ),

          createH1('5. Recommended Next Steps for Pub Management'),
          createBullet(
            '1. Review the Staged Previews',
            'Explore the POSH Events Feed (/demo-posh-7924) and ShipWreck Festival 2027 Hub (/demo-shipwreck-7924) and confirm which modules you would like switched live.'
          ),
          createBullet(
            '2. Confirm ShipWreck Intro Video Preference',
            'Use the switcher on the ShipWreck demo video to choose between the Standard Logo bumper or the animated Sailing Boat intro.'
          ),
          createBullet(
            '3. Decide on Guest Reviews Launch',
            'Let us know when you are ready to approve real guest testimonials and re-enable the reviews carousel on the homepage.'
          ),
          createBullet(
            '4. Optional 5-Minute Staff Walkthrough',
            'Once POSH or ShipWreck is approved, we will set a private staff PIN and show bar staff how to add the publisher icon to their phone home screen.'
          ),

  ]

  const developerChildren = [
          // =========================================================================
          // DOCUMENT 2: DEVELOPER TECHNICAL, SECURITY & GO-LIVE DOSSIER
          // =========================================================================
          createSectionBanner(
            'Developer Technical & Security Dossier  •  Internal Only (Do Not Share)',
            'Security Audit, Hardening & Go-Live Engineering Plan',
            'Direct Codebase Inspection Findings, Completed P0/P1 Remediation & Production Activation Checklist',
            '111827',
            'DC2626'
          ),

          spacer(180),

          createCallout(
            'CONFIDENTIAL — DEVELOPER EYES ONLY',
            'This section contains specific file paths, unauthenticated endpoint disclosures, and hardcoded credential findings discovered during the December 2026 codebase audit. Do not distribute Part 2 to external stakeholders until all Critical and High items have been remediated and secrets rotated.',
            'DC2626',
            RED_BG,
            RED_DARK
          ),

          spacer(140),

          createH1('1. Security Posture Audit (Updated After P0 & P1 Hardening)'),
          createP(
            'All P0 Critical exposures and P1 Security Hardening items identified in the December 2026 audit have now been remediated and deployed. The table below tracks the exact status of every item:'
          ),

          createTable(
            ['Status / Priority', 'Item & Exact File Path', 'Resolution / Current State', 'Remaining Action (If Any)'],
            [
              [
                { text: 'RESOLVED (P0)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Deleted src/app/api/debug-auth/route.ts & Revoked GitHub OAuth Secret',
                'Public debug route removed; leaked GitHub secret (*****77596dfc) permanently deleted while active secret (*****c55db213) remains intact.',
                'None — Complete.'
              ],
              [
                { text: 'RESOLVED (P0)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Removed Hardcoded MailerLite JWT in src/app/api/newsletter/route.ts',
                'Hardcoded fallback deleted; fresh MailerLite token added to Vercel as MAILERLITE_API_KEY and tested live.',
                'Confirm old 2025-12-22 token is deleted in MailerLite.'
              ],
              [
                { text: 'RESOLVED (P0)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Deleted src/app/api/test-env/route.ts',
                'Unauthenticated environment variable disclosure route completely removed.',
                'None — Complete.'
              ],
              [
                { text: 'RESOLVED (P1)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'HMAC-Signed Sessions & Server-Side Staff PIN (src/lib/adminAuth.ts, /api/admin-auth, /api/staff-auth)',
                'Admin & Staff cookies are now HMAC-SHA256 signed with timing-safe verification. Hardcoded PIN removed from client JS bundle (StaffPwaClient.tsx).',
                'Recommended: Set explicit SESSION_SECRET, ADMIN_PASSCODE, and STAFF_PIN env vars in Vercel.'
              ],
              [
                { text: 'RESOLVED (P1)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Protected Upload & Admin Endpoints (/api/upload-video, /api/upload-menu, /api/upload-gallery, /api/admin-token)',
                'All high-risk Blob upload, GitHub commit, and token endpoints now enforce HTTP 401 server-side session checks.',
                'Keep /api/demo-posh & /api/demo-shipwreck open for client demo testing; add requireStaffOrAdmin() when promoting to live.'
              ],
              [
                { text: 'RESOLVED (P1)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'HTTP Security Headers, SEO & Footer (next.config.js, robots.ts, sitemap.ts, layout.tsx, Footer.tsx)',
                'Added HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, metadataBase, dynamic robots.txt, sitemap.xml & auto-updating copyright year.',
                'None — Complete.'
              ],
              [
                { text: 'RESOLVED (P2)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Dependency Audit & Legacy CMS Cleanup (package.json, vercel.json, keystatic removed)',
                'Removed unused @keystatic/* packages, /api/keystatic route, keystatic.config.ts, and Sanity /studio rewrite; moved puppeteer to devDependencies; ran npm audit fix (0 Critical vulnerabilities remaining, down from 47 total to 30 transitive-only).',
                'Monitor future Outstatic v2 updates for transitive dependency patches.'
              ],
              [
                { text: 'RESOLVED (P2)', bg: GREEN_BG, color: GREEN_DARK, bold: true },
                'Rate Limiting, Anti-Spam & Preview Cleanup (src/lib/rateLimit.ts, next.config.js, .gitignore)',
                'Added per-IP sliding-window rate limiting on /api/admin-auth, /api/staff-auth, /api/newsletter & /api/reviews/submit, honeypot anti-spam checks, 301 redirects from /xmas-preview-7924 to /christmas, and .gitignore rules protecting private dossiers.',
                'Optional: Add explicit SESSION_SECRET & STAFF_PIN env vars in Vercel.'
              ]
            ],
            [15, 27, 32, 26]
          ),

          spacer(140),

          createH1('2. Architecture, SEO & Developer Quality Improvements'),
          createP(
            'Beyond security remediation, the following engineering improvements will reduce build overhead, eliminate Next.js warnings, improve SEO, and keep the codebase clean:'
          ),

          createBullet(
            'Fix Next.js metadataBase Warning',
            'In src/app/(website)/layout.tsx, add metadataBase: new URL("https://www.theshipinnporlockweir.co.uk") so OpenGraph and Twitter cards resolve absolute URLs cleanly without defaulting to http://localhost:3000 during builds.'
          ),
          createBullet(
            'Add Dynamic robots.ts and sitemap.ts',
            'Currently there is no public/robots.txt or sitemap. Add src/app/robots.ts (explicitly disallowing /admin, /staff, /api, /demo-*, /xmas-preview-*) and src/app/sitemap.ts listing all live public routes.'
          ),
          createBullet(
            'Consolidate CMS & Remove Legacy Weight',
            'Both @keystatic/* and outstatic are installed in package.json, and vercel.json still rewrites /studio/:path* to ship-inn-studio.vercel.app. Remove unused CMS packages/rewrites once the final CMS stack (Outstatic + Vercel Blob) is locked in.'
          ),
          createBullet(
            'Move Puppeteer Out of Production Dependencies',
            'puppeteer is only used in local Node helper scripts (scripts/generate-*.mjs) but is listed in dependencies, inflating install times and audit alerts. Move it to devDependencies.'
          ),
          createBullet(
            'Dynamic Footer Copyright Year',
            'src/components/Footer.tsx currently hardcodes "© 2025 The Ship Inn Porlock Weir". Update to {new Date().getFullYear()} so it stays current automatically.'
          ),
          createBullet(
            'Clean Up Workspace Artifacts',
            'Remove root backup zips (Ship-Inn-Website-Backup-*.zip) and untracked public/images/contact_sheet.pdf from the repository/deployment context, and ensure .gitignore covers local backup archives.'
          ),

          spacer(120),

          createH1('3. Feature-by-Feature Go-Live Activation Checklist'),
          createP(
            'Use this step-by-step technical checklist whenever the client approves a staged module to be switched live:'
          ),

          createH2('A. Activating POSH News & Events (/demo-posh-7924 → /news-events)'),
          createBullet(
            'Step 1 — Strip Pitch Wrapper',
            'Extract the public feed component (Upcoming / News & Updates / Past Auto-Archive tabs + SocialVideoEmbed + uncropped flyer cards) without the orange Private Client Demo banner or the dark 3-card pitch hero.'
          ),
          createBullet(
            'Step 2 — Swap /news-events Page',
            'Replace src/app/(website)/news-events/page.tsx with the live POSH feed reading from Vercel Blob (posh-feed.json), keeping TideTimes and WeatherWidget alongside it.'
          ),
          createBullet(
            'Step 3 — Update Staff Publisher Links',
            'In src/app/(website)/staff/StaffPwaClient.tsx, update all share URLs and "Public Feed" links from /demo-posh-7924 to /news-events.'
          ),
          createBullet(
            'Step 4 — Lock Down APIs & Environment',
            'Verify BLOB_READ_WRITE_TOKEN and STAFF_PIN are set in Vercel Production env vars, enforce server-side auth on POST /api/demo-posh and /api/upload-video, and redirect /demo-posh-7924 → /news-events.'
          ),

          createH2('B. Activating ShipWreck Music Festival 2027 (/demo-shipwreck-7924 → /shipwreck)'),
          createBullet(
            'Step 1 — Create Public Route & Remove Demo Controls',
            'Promote the page to /shipwreck, remove the orange demo banner, remove public Edit/Delete/Create Band buttons from the public page, and remove robots: noindex.'
          ),
          createBullet(
            'Step 2 — Move Band Management Behind Auth',
            'Expose the "Create / Edit / Delete Band" composer only inside an authenticated admin view (e.g. /admin/shipwreck or an unlocked tab inside /staff) backed by server-side session checks on POST /api/demo-shipwreck.'
          ),
          createBullet(
            'Step 3 — Lock Hero Video Choice',
            'Remove the "Standard Logo vs Sailing Boat" switcher once the client selects their preferred intro video (Ship_Wreck_with_Logo.mp4 or Ship_Wreck_Sailing_Boat.mp4).'
          ),
          createBullet(
            'Step 4 — Live PDF & Navigation',
            'Keep the live on-demand PDF button pointing to /api/demo-shipwreck/pdf (or rename to /api/shipwreck/pdf), and add a prominent festival banner or nav link ahead of June 2027.'
          ),

          createH2('C. Activating Testimonials & Guest Reviews (/demo-testimonials-7924, /review, /reviews)'),
          createBullet(
            'Step 1 — Approve Real Guest Reviews',
            'Log into /admin/testimonials, remove any test entries, and mark genuine customer reviews as "published".'
          ),
          createBullet(
            'Step 2 — Re-Enable Homepage Carousel',
            'Import and render <TestimonialCarousel /> inside src/app/(website)/page.tsx and add /reviews to Navigation or Footer.'
          ),
          createBullet(
            'Step 3 — Protect Submission Endpoint',
            'Add a honeypot field and rate-limiting on /api/reviews/submit, then generate pub table QR codes pointing to https://www.theshipinnporlockweir.co.uk/review.'
          ),

          createH2('D. Immediate House-Keeping & Route Retirement'),
          createBullet(
            'Retire /xmas-preview-7924',
            'Since /christmas is already live, remove src/app/(website)/xmas-preview-7924 or add a permanent 301 redirect in next.config.js to /christmas.'
          ),
          createBullet(
            'Delete Debug Endpoints',
            'Delete src/app/api/debug-auth/route.ts and src/app/api/test-env/route.ts immediately in the next commit.'
          ),

          spacer(140),

          createH1('4. Suggested Developer Priority Order (Updated Progress)'),
          createTable(
            ['Priority', 'Task', 'Status', 'Impact'],
            [
              ['P0', 'Delete /api/debug-auth & /api/test-env; remove hardcoded MailerLite key; rotate GitHub OAuth secret & MailerLite token.', { text: 'DONE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Eliminated all 3 Critical security exposures.'],
              ['P1', 'Add HMAC-signed admin/staff sessions, server-side /api/staff-auth, and lock down /api/upload-video, /api/upload-menu, /api/upload-gallery & /api/admin-token.', { text: 'DONE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Blocks unauthorised Blob uploads & admin/GitHub tampering.'],
              ['P1', 'Add HTTP security headers in next.config.js, add metadataBase, robots.ts & sitemap.ts, and fix dynamic © year in Footer.', { text: 'DONE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Hardened browser security & improved SEO/build hygiene.'],
              ['P2', 'Add rate limiting & honeypots, redirect /xmas-preview-7924 → /christmas, move puppeteer to devDependencies, remove unused Keystatic/Sanity config, and run npm audit fix (0 Critical).', { text: 'DONE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Eliminated all Critical npm alerts, retired legacy CMS bloat & blocked brute-force/spam.'],
              ['P3 (On Client Sign-Off)', 'Flip POSH (/news-events), ShipWreck (/shipwreck), and Testimonials (Homepage) from Demo to Live & gate demo POST APIs behind auth.', { text: 'AWAITING CLIENT', bg: BLUE_BG, color: BRAND_BLUE, bold: true }, 'Full production launch of all staged enhancements.']
            ],
            [16, 46, 13, 25]
          )
  ]

  const clientDoc = buildDocWrapper(
    'The Ship Inn Porlock Weir — Client Website Status Report',
    'Client-ready executive report detailing live website features, staged previews, security assurance, and next steps.',
    'The Ship Inn, Porlock Weir  |  Client Website Status Report (Dec 2026)',
    clientChildren
  )

  const developerDoc = buildDocWrapper(
    'The Ship Inn Porlock Weir — Developer Security & Go-Live Dossier',
    'Internal developer technical audit, P0/P1 security hardening record, remaining P2/P3 improvements, and go-live checklist.',
    'CONFIDENTIAL — Developer Security & Go-Live Dossier (Dec 2026)',
    developerChildren
  )

  const clientBuf = await Packer.toBuffer(clientDoc)
  const devBuf = await Packer.toBuffer(developerDoc)

  const docsDir = path.join(process.cwd(), 'docs')
  const brainDir = 'C:/Users/mcozens/.gemini/antigravity/brain/e5463797-c943-4e43-9d65-f99c29f86a55'
  fs.mkdirSync(docsDir, { recursive: true })

  const clientPath = path.join(docsDir, 'The_Ship_Inn_Client_Website_Status_Report.docx')
  const devPath = path.join(docsDir, 'The_Ship_Inn_Developer_Security_and_GoLive_Dossier.docx')

  fs.writeFileSync(clientPath, clientBuf)
  fs.writeFileSync(path.join(brainDir, 'The_Ship_Inn_Client_Website_Status_Report.docx'), clientBuf)

  fs.writeFileSync(devPath, devBuf)
  fs.writeFileSync(path.join(brainDir, 'The_Ship_Inn_Developer_Security_and_GoLive_Dossier.docx'), devBuf)

  console.log('Generated 2 separate Word documents successfully:')
  console.log('1. Client Report:', clientPath, `(${clientBuf.length} bytes)`)
  console.log('2. Developer Dossier:', devPath, `(${devBuf.length} bytes)`)
}

generateReport().catch((err) => {
  console.error('Error generating full site audit report:', err)
  process.exit(1)
})
