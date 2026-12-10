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
const GREEN_DARK = '166534'
const GREEN_BG = 'DCFCE7'
const AMBER_BG = 'FEF3C7'

const SHOTS_DIR = 'C:/Users/mcozens/.gemini/antigravity/brain/e5463797-c943-4e43-9d65-f99c29f86a55/manual_shots'

async function loadImageRun(filePath, targetWidth = 560) {
  const meta = await sharp(filePath).metadata()
  const w = meta.width || 1280
  const h = meta.height || 800
  const scaledHeight = Math.round((h / w) * targetWidth)
  const pngBuf = await sharp(filePath).resize({ width: 1400, withoutEnlargement: true }).png({ compressionLevel: 8 }).toBuffer()
  return new ImageRun({
    data: pngBuf,
    transformation: {
      width: targetWidth,
      height: scaledHeight
    }
  })
}

async function createScreenshotBlock(filename, caption) {
  const fullPath = path.join(SHOTS_DIR, filename)
  if (!fs.existsSync(fullPath)) return []
  const imgRun = await loadImageRun(fullPath, 550)

  const frameTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
      left: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
      right: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: 'FFFFFF', type: ShadingType.CLEAR },
            margins: { top: 80, bottom: 80, left: 80, right: 80 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0 },
                children: [imgRun]
              })
            ]
          })
        ]
      })
    ]
  })

  return [
    frameTable,
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 70, after: 180 },
      children: [
        new TextRun({
          text: caption,
          italics: true,
          color: TEXT_MUTED,
          size: 17,
          font: 'Arial'
        })
      ]
    })
  ]
}

function createChapterHeader(number, title, statusText, isDemo = false) {
  const badgeBg = isDemo ? AMBER_BG : GREEN_BG
  const badgeColor = isDemo ? BRAND_GOLD : GREEN_DARK

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.SINGLE, size: 18, color: isDemo ? BRAND_AMBER : BRAND_NAVY },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 76, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 100, left: 0, right: 120 },
            children: [
              new Paragraph({
                spacing: { after: 30 },
                children: [
                  new TextRun({
                    text: `SECTION ${number}`,
                    bold: true,
                    color: BRAND_GOLD,
                    size: 17,
                    font: 'Arial'
                  })
                ]
              }),
              new Paragraph({
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    color: BRAND_NAVY,
                    size: 30,
                    font: 'Georgia'
                  })
                ]
              })
            ]
          }),
          new TableCell({
            width: { size: 24, type: WidthType.PERCENTAGE },
            verticalAlign: 'center',
            shading: { fill: badgeBg, type: ShadingType.CLEAR },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: statusText,
                    bold: true,
                    color: badgeColor,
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
  })
}

function createH2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 80 },
    children: [
      new TextRun({
        text,
        bold: true,
        color: BRAND_BLUE,
        size: 22,
        font: 'Georgia'
      })
    ]
  })
}

function createP(text, opts = {}) {
  return new Paragraph({
    spacing: { after: opts.spaceAfter ?? 110, line: 265 },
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

function createStep(num, lead, body) {
  return new Paragraph({
    spacing: { after: 90, line: 260 },
    indent: { left: 260, hanging: 260 },
    children: [
      new TextRun({
        text: `${num}. `,
        bold: true,
        color: BRAND_GOLD,
        size: 20,
        font: 'Arial'
      }),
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

function createCallout(title, body, isDemo = false) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      left: { style: BorderStyle.SINGLE, size: 24, color: isDemo ? BRAND_AMBER : BRAND_BLUE }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: isDemo ? AMBER_BG : 'EFF6FF', type: ShadingType.CLEAR },
            margins: { top: 130, bottom: 130, left: 200, right: 180 },
            children: [
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    color: isDemo ? BRAND_GOLD : BRAND_BLUE,
                    size: 20,
                    font: 'Georgia'
                  })
                ]
              }),
              new Paragraph({
                spacing: { after: 0, line: 255 },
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

function createStatusTable(headers, rows, widths) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h, i) =>
          new TableCell({
            width: { size: widths[i], type: WidthType.PERCENTAGE },
            shading: { fill: BRAND_NAVY, type: ShadingType.CLEAR },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18, font: 'Arial' })
                ]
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
              margins: { top: 85, bottom: 85, left: 120, right: 120 },
              children: [
                new Paragraph({
                  spacing: { line: 235 },
                  children: [
                    new TextRun({ text: val, bold, color, size: 18, font: 'Arial' })
                  ]
                })
              ]
            })
          })
        })
      )
    ]
  })
}

function sp(before = 140) {
  return new Paragraph({ spacing: { before, after: 0 } })
}

async function generateStaffManual() {
  // Prepare official Ship Inn crest logo as PNG for cover
  const logoWebp = path.join(process.cwd(), 'public', 'images', 'the_ship_inn2.webp')
  const logoPngBuf = await sharp(logoWebp).resize(240, 240).png().toBuffer()

  const shot01 = await createScreenshotBlock('01_admin_login.png', 'Figure 1: The Ship Inn Admin Hub sign-in screen (/admin)')
  const shot02 = await createScreenshotBlock('02_admin_hub.png', 'Figure 2: The unified Admin Hub showing all Live Site and DEMO ONLY tools in one place')
  const shot03 = await createScreenshotBlock('03_menus.png', 'Figure 3: Menus Manager (/admin/menus) with ← Admin Home button')
  const shot04 = await createScreenshotBlock('04_gallery.png', 'Figure 4: Gallery Manager (/admin/gallery) for uploading and organising pub photos')
  const shot05 = await createScreenshotBlock('05_staff.png', 'Figure 5: Create Post / Staff Mobile Publisher (/staff) for quick mobile updates & social reels')
  const shot06 = await createScreenshotBlock('06_testimonials.png', 'Figure 6: Guest Testimonials Manager (/admin/testimonials) — clearly marked DEMO ONLY')
  const shot07 = await createScreenshotBlock('07_shipwreck.png', 'Figure 7: ShipWreck Music Festival 2027 Hub (/demo-shipwreck-7924) — clearly marked DEMO ONLY')
  const shot08 = await createScreenshotBlock('08_campaigns_studio.png', 'Figure 8: Email Campaign Studio (/admin/campaigns) showing Branded Templates, Phone/PC Photo Uploader & Live Preview')
  const shot09 = await createScreenshotBlock('09_campaigns_schedule.png', 'Figure 9: Instant Test Email, Delayed Date/Time Broadcast Scheduler & Live Audience Controls')

  const doc = new Document({
    creator: 'itsmyapp.co.uk',
    title: 'The Ship Inn Porlock Weir — Official Staff Website Management Manual (2026)',
    description: 'Branded visual staff guide covering the Admin Hub, Menus, Gallery, Outstatic CMS, Create Post (POSH), Testimonials, ShipWreck Festival, Email Campaign Studio, and Gift Vouchers.',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1100, right: 1100, bottom: 1100, left: 1100 }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'The Ship Inn, Porlock Weir  |  Staff Website Management Manual (2026 Edition)',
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
                    text: 'The Ship Inn Porlock Weir  •  www.theshipinnporlockweir.co.uk  •  Page ',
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
          // =====================================================================
          // COVER PAGE
          // =====================================================================
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 24, color: BRAND_AMBER },
              bottom: { style: BorderStyle.SINGLE, size: 24, color: BRAND_AMBER },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: BRAND_NAVY, type: ShadingType.CLEAR },
                    margins: { top: 520, bottom: 520, left: 320, right: 320 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 220 },
                        children: [
                          new ImageRun({
                            data: logoPngBuf,
                            transformation: { width: 110, height: 110 }
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 100 },
                        children: [
                          new TextRun({
                            text: 'THE SHIP INN  •  PORLOCK WEIR',
                            bold: true,
                            color: 'FCD34D',
                            size: 22,
                            font: 'Arial'
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 140 },
                        children: [
                          new TextRun({
                            text: 'Staff Website Management Manual',
                            bold: true,
                            color: 'FFFFFF',
                            size: 46,
                            font: 'Georgia'
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 0 },
                        children: [
                          new TextRun({
                            text: 'Step-by-Step Illustrated Guide to the Unified Admin Hub, Live Tools & Staged Demo Previews',
                            italics: true,
                            color: 'CBD5E1',
                            size: 22,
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

          sp(260),

          createStatusTable(
            ['Tool / Feature', 'Address', 'Status', 'What It Updates'],
            [
              ['Admin Hub (Start Here)', '/admin', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Single sign-in dashboard linking to every management tool.'],
              ['Menus Manager', '/admin/menus', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Updates the live Food & Drink PDF menus on /food-drink.'],
              ['Gallery Manager', '/admin/gallery', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Uploads & organises photos on the live /gallery page.'],
              ['Outstatic CMS', '/outstatic', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Edits live website pages, News articles & Events.'],
              ['Create Post (Staff App)', '/staff', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Publishes live News, Events, Photo Reels & Menu PDFs straight to /news-events.'],
              ['Guest Testimonials', '/admin/testimonials', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, 'Moderates /review, Google & TripAdvisor reviews for Homepage & /reviews.'],
              ['Email Campaign Studio', '/admin/campaigns', { text: 'LIVE', bg: GREEN_BG, color: GREEN_DARK, bold: true }, '12 branded templates (incl. Ship’s Log), Photo Gallery, Test & Live Broadcasts.'],
              ['ShipWreck Festival 2027', '/demo-shipwreck-7924', { text: 'SCHEDULED', bg: AMBER_BG, color: BRAND_GOLD, bold: true }, 'Dedicated June 2027 festival hub & live printable A4 timetable PDF.'],
              ['Gift Vouchers & Bar QR', '/demo-vouchers-7924', { text: 'DEMO ONLY', bg: AMBER_BG, color: BRAND_GOLD, bold: true }, 'Optional future module: online banknote vouchers, Bar QR Scanner & VAT reports.']
            ],
            [24, 22, 15, 39]
          ),

          sp(200),

          createCallout(
            'Understanding LIVE vs. DEMO ONLY',
            'Tools marked LIVE publish directly to the public website (www.theshipinnporlockweir.co.uk). Tools marked DEMO ONLY are private sandboxes for pub management to test and review safely — nothing you add or edit inside a DEMO ONLY tool will appear on the public website until you ask us to switch it live.',
            true
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 1: GETTING STARTED & ADMIN HUB
          // =====================================================================
          createChapterHeader(1, 'Getting Started & The Admin Hub', 'LIVE', false),
          sp(140),
          createP(
            'All website management tools now live under one single starting address: https://www.theshipinnporlockweir.co.uk/admin. Signing in here once automatically unlocks Create Post, Menus, Gallery, and Guest Testimonials without asking for a second password.'
          ),

          createH2('How to Sign In'),
          createStep(1, 'Open the Admin Hub', 'Visit www.theshipinnporlockweir.co.uk/admin on your phone, tablet, or computer.'),
          createStep(2, 'Enter the Admin Passcode', 'Type your private pub Admin Passcode and tap "Unlock Admin Hub". Your device will stay signed in for 30 days.'),
          createStep(3, 'Navigate Back Anytime', 'Every tool has a dark navy "← Admin Home" button in the top bar that brings you straight back to the Admin Hub.'),
          createStep(4, 'Lock When Finished', 'If using a shared pub tablet or PC, tap the green "Lock" button in the top right corner to sign out.'),

          sp(100),
          ...shot01,
          ...shot02,

          createH2('Adding "Ship Admin" to Your Phone Home Screen'),
          createP(
            'Both /admin (Ship Admin) and /staff (Ship Staff) have dedicated app manifests so they install directly onto your phone home screen as standalone icons — not the main public website:'
          ),
          createStep(1, 'On Android (Chrome)', 'Open /admin in Chrome → tap the ⋮ menu (top right) → tap "Add to Home screen" → tap "Install". It installs as "Ship Admin".'),
          createStep(2, 'On iPhone (Safari)', 'Open /admin in Safari (must be Safari) → tap the Share icon (square with upward arrow) → tap "Add to Home Screen" → tap "Add".'),

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 2: MENUS MANAGER (LIVE)
          // =====================================================================
          createChapterHeader(2, 'Menus Manager (/admin/menus)', 'LIVE SITE', false),
          sp(140),
          createP(
            'Use the Menus Manager whenever your seasonal Lunch, Evening, Sunday Roast, or Drinks PDF menus change. Uploading a new PDF updates the live "From the Galley & Saloon" page automatically.'
          ),
          createStep(1, 'Open Menus Manager', 'From the Admin Hub, tap the "Menus Manager" card.'),
          createStep(2, 'Choose the Menu Slot', 'Select which menu you are updating (e.g. Main Menu, Sunday Lunch, Drinks) and enter or confirm the Title and Subtitle.'),
          createStep(3, 'Select Your PDF File', 'Tap "Choose File" and pick the new .pdf menu from your computer or phone.'),
          createStep(4, 'Upload & Publish', 'Tap Upload. The new PDF is saved and published live (allow ~60 seconds for the live site to refresh).'),
          createStep(5, 'Return to Hub', 'Tap "← Admin Home" in the top bar when done.'),
          sp(100),
          ...shot03,

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 3: GALLERY MANAGER (LIVE)
          // =====================================================================
          createChapterHeader(3, 'Gallery Manager (/admin/gallery)', 'LIVE SITE', false),
          sp(140),
          createP(
            'The Gallery Manager lets you add fresh pub, food, harbour, or room photographs to the live /gallery page and remove outdated photos without touching any code.'
          ),
          createStep(1, 'Open Gallery Manager', 'From the Admin Hub, tap "Gallery Manager".'),
          createStep(2, 'Upload a New Photo', 'Choose an image from your device, give it a clear Title, and choose a Category (e.g. The Pub, Food & Drink, Harbour, Rooms). The system automatically optimises photos into fast WebP format.'),
          createStep(3, 'Remove an Old Photo', 'Scroll to the existing gallery grid below and tap Delete on any photo you wish to remove.'),
          createStep(4, 'Return to Hub', 'Tap "← Admin Home" in the top bar when finished.'),
          sp(100),
          ...shot04,

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 4: OUTSTATIC CMS (LIVE)
          // =====================================================================
          createChapterHeader(4, 'Outstatic CMS — Pages, News & Events', 'LIVE SITE', false),
          sp(140),
          createP(
            'Outstatic (/outstatic) is your full website editor for updating page text, publishing News articles, and adding standard Events on the live /news-events page.'
          ),
          createH2('How to Add a News Article or Event'),
          createStep(1, 'Sign In via GitHub', 'From the Admin Hub, tap "Outstatic CMS" and sign in with your pub GitHub account if prompted.'),
          createStep(2, 'Choose Collection', 'Click "News" or "Events" in the left-hand sidebar, then click the black "New" button at the top right.'),
          createStep(3, 'Write Your Content', 'Enter your headline in the Title box and write your story or event details in the main editor. (You can also type /image on a new line to insert extra photos inside the text.)'),
          createStep(4, 'Add Cover Image & Summary (Right Sidebar)', 'In the right sidebar, upload your photo under "Cover Image" (or "Upload image" for Events) and enter a short "Description". For Events, also fill in eventDate (YYYY-MM-DD), eventTime, and location — past events automatically hide once their date passes!'),
          createStep(5, 'Publish', 'Change Status from "Draft" to "Published" and click the black "Save" button. Changes go live in ~60 seconds.'),

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 5: CREATE POST / STAFF PUBLISHER (LIVE SITE)
          // =====================================================================
          createChapterHeader(5, 'Create Post — Staff Mobile Publisher (/staff)', 'LIVE SITE', false),
          sp(140),
          createCallout(
            'LIVE SITE — Publishes Directly to /news-events',
            'Posts created in /staff publish immediately to the live public News & Events page (www.theshipinnporlockweir.co.uk/news-events) with automatic uncropped poster framing on both the website and Facebook.',
            false
          ),
          sp(100),
          createP(
            'Designed for busy bar staff on a mobile phone, Create Post lets you publish an event flyer, daily blackboard special, or Facebook/Instagram Reel in under 60 seconds.'
          ),
          createStep(1, 'Open Create Post', 'Tap "Create Post" from the Admin Hub (already unlocked!) or open /staff directly and enter the bar Staff PIN.'),
          createStep(2, 'Choose Post Type & Write Headline', 'Pick Pub News or Calendar Event, optionally enter a crisp Post Headline (or let POSH extract the first sentence automatically), write your main update, and use "Extra Details" for secondary notes or an Action / CTA button (e.g. Book a Table or View Menu).'),
          createStep(3, 'Photos / Flyer + Ken Burns Photo Reel & Video Export', 'Attach up to 10 compressed Photos/Flyers. With 2+ photos, "✨ Photo Reel Motion & Video Export" unlocks: choose Ken Burns (Zoom & Pan), Smooth Crossfade, or Slide Left, set seconds per photo, add a styled Text Overlay (Top / Center / Bottom) & Music, and export as a ready-to-share Video Reel.'),
          createStep(4, 'Video / Reel, Music Studio, Social Link & Menu PDF', 'Upload an MP4/MOV clip (with Silent Video Mode, Royalty-Free Music Studio or custom MP3 & Text Overlays), paste a Facebook/Instagram/YouTube Social Link, or tap "Menu PDF" to attach a downloadable PDF menu directly underneath the button.'),
          createStep(5, 'Publish, Auto-Archive & Share to Facebook', 'Tap Publish (Calendar Events automatically move to Past Events once their date passes), then tap "Copy Share Link" to paste a rich branded preview card onto The Ship Inn Facebook page that brings diners straight back to your website.'),
          sp(100),
          ...shot05,

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 6: GUEST TESTIMONIALS (LIVE SITE)
          // =====================================================================
          createChapterHeader(6, 'Guest Testimonials Manager', 'LIVE SITE', false),
          sp(140),
          createCallout(
            'LIVE SITE — Homepage Carousel, /reviews & Automatic Google/TripAdvisor Sync',
            'Approved reviews publish straight to your Homepage carousel and /reviews page with verified Google, TripAdvisor & Direct Guest source badges. Nothing goes live until staff click Approve.',
            false
          ),
          sp(100),
          createStep(1, 'Open Guest Testimonials', 'From the Admin Hub, tap "Guest Testimonials". The page automatically checks Google & TripAdvisor for any new 4★–5★ reviews (or tap "🔄 Sync Google & TripAdvisor" anytime).'),
          createStep(2, 'Review Pending Submissions & Auto Thank-You Email', 'Direct guest reviews from /review (complete with required private email, Resend Newsletter opt-in, optional "I’m a Local" toggle, and automatic branded Thank-You email) plus newly synced Google & TripAdvisor reviews land in "Pending Approval".'),
          createStep(3, 'Approve, Edit, or Archive', 'Click Approve to publish live to the Homepage & /reviews, Edit to fix typos or set the Visit Category, or Archive to hide permanently (archived Google/TripAdvisor reviews never re-import).'),
          createStep(4, 'Add a Review Manually', 'Click "+ Add Review" anytime to add in-person or email compliments.'),
          createStep(5, 'View Live Page', 'Click "View Live Reviews ↗" in the top green banner to check /reviews.'),
          sp(100),
          ...shot06,

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 7: SHIPWRECK MUSIC FESTIVAL 2027 (DEMO ONLY)
          // =====================================================================
          createChapterHeader(7, 'ShipWreck Music Festival 2027 Hub', 'DEMO ONLY', true),
          sp(140),
          createCallout(
            'DEMO ONLY — Dedicated Festival Preview (4th–6th June 2027)',
            'The ShipWreck Music Festival page (/demo-shipwreck-7924) is currently in DEMO ONLY mode. Adding, editing, or deleting bands here updates ONLY the ShipWreck preview page and its live downloadable PDF — it does not touch your main pub website.',
            true
          ),
          sp(100),
          createStep(1, 'Open ShipWreck Hub', 'From the Admin Hub, tap "ShipWreck Festival 2027 (DEMO ONLY)".'),
          createStep(2, 'Compare Hero Video Intros', 'Use the "Standard Logo" vs "⛵ Sailing Boat" buttons on the hero video to preview both intro animations with sound.'),
          createStep(3, 'Add a New Band', 'Click "+ Create Band Post". Enter the Band Name, Genre, Stage, and Photo. If set times aren’t confirmed yet, tick "⏳ Date & Time to be confirmed (TBC)" — you can easily edit it later.'),
          createStep(4, 'Optional Sample Music & Social Links', 'Leave the Sample Music box blank if you have no MP3 clip (the audio box hides automatically). Paste Spotify, Instagram, Facebook, or YouTube links — all external links strictly open in a new window.'),
          createStep(5, 'Edit or Delete Anytime', 'Every band card has "✏️ Edit" and "🗑️ Delete" buttons in the top-right corner for instant updates.'),
          createStep(6, 'Download Live Printable A4 PDF', 'Click "Download PDF Guide" at any time to generate a clean, white-background printer-friendly A4 pocket timetable pulled directly from your live band schedule.'),
          sp(100),
          ...shot07,

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 8: EMAIL CAMPAIGN STUDIO (LIVE SITE)
          // =====================================================================
          createChapterHeader(8, 'Email Campaign Studio (/admin/campaigns)', 'LIVE SITE', false),
          sp(140),
          createCallout(
            'LIVE SITE — Live Resend Broadcasts Enabled (Always Send a Test Email First)',
            'The Email Campaign Studio (/admin/campaigns) is live and connected to your verified hello@theshipinnporlockweir.co.uk domain and live subscriber list in Resend. Always send an instant Test Email to yourself first before sending or scheduling a live broadcast.',
            false
          ),
          sp(100),
          createP(
            'Send professionally branded newsletters, Christmas menus, Sunday Roast reminders, and ShipWreck Festival announcements in under 60 seconds — with automatic website subscriber sync, 1-click GDPR unsubscribe, and up to 1,000 subscribers / unlimited broadcasts free on Resend (£0/month).'
          ),
          createStep(1, 'Open Email Campaign Studio', 'From the Admin Hub, tap "Email Campaign Studio".'),
          createStep(2, 'Choose from 13 Branded Templates', 'Pick from 13 pre-styled templates including 📜 Ship’s Log (vintage aged parchment logbook), Blank Clean, 🎬 Merry Christmas & Update Your Details (Video), 🎄 Christmas, 🎸 ShipWreck, 📅 What’s On, ⚓ Pub News, and seasonal themes. Your Ship Inn crest, colours, /preferences link, and 1-click GDPR unsubscribe footer are applied automatically.'),
          createStep(3, 'Banner Photo or Video (MP4/MOV) + Extra Photo Gallery', 'Tap "📷 Choose Photo" for a banner image or "🎬 Choose Video (MP4/MOV)" to upload a video — videos automatically generate a clickable "WATCH VIDEO" thumbnail for Outlook, Gmail and Apple Mail linked to our branded /watch video player. Pick the Banner Size (Small, Medium, Large, or Full) and optionally add up to 6 Extra Gallery Photos.'),
          createStep(4, 'Choose Audience: All Subscribers or Locals Only', 'Select "🌍 All Subscribers" for general announcements or "🏡 Locals Only" (guests who ticked "I’m a Local" on the website, /review, or /preferences) for short-notice midweek Food & Drink offers. New signups also receive an automatic branded Welcome email.'),
          createStep(5, 'Format Text, Eyebrow & Buttons', 'Use the Rich Text Formatting Toolbar (Bold, Italic, Underline, H2 Heading, Bullet List, Font Size, Font Style & Alignment), customise the Top Eyebrow Line, edit the primary button & optional Second Button, and click "Save Draft" anytime to resume later.'),
          createStep(6, 'Mandatory 3-Step Safety Check Before Live Sending', 'For safety, live broadcasting stays locked until you: (1) send an instant Test Email to yourself for the exact current version, (2) tick the green box confirming it looks right in your inbox, and (3) tap Send Broadcast / Schedule and confirm the final popup. Any edit resets the check so typos can never slip out.'),
          createStep(7, 'Send Now or Schedule for Later', 'Once approved, tap "Send Broadcast" to email your chosen audience immediately, or tick "Schedule for a specific date & time" to queue the mailshot automatically (e.g. Friday 9am for Sunday Roasts).'),
          sp(100),
          ...shot08,
          ...shot09,

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 9: ONLINE GIFT VOUCHERS & BAR QR REDEMPTION (DEMO ONLY)
          // =====================================================================
          createChapterHeader(9, 'Gift Vouchers & Bar QR Redemption', 'DEMO ONLY', true),
          sp(140),
          createCallout(
            'DEMO ONLY — Safe End-to-End Voucher & Bar Scanner Sandbox (/demo-vouchers-7924)',
            'The Gift Vouchers system (/demo-vouchers-7924) lets you test the full customer banknote checkout, bar QR scanning, walk-in bar sales, and management VAT/Balance Sheet reporting without charging real cards until Stripe Live keys are enabled.',
            true
          ),
          sp(100),
          createP(
            'Sell commission-free digital and printable A5 vintage banknote gift vouchers directly on your website, issue walk-in vouchers at the bar, scan QR codes in seconds on any phone or 2D USB/Bluetooth scanner, and export accountant-ready VAT & Balance Sheet reports.'
          ),
          createStep(1, 'Tab 1 — Customer Storefront & Scheduled Delivery', 'Guests choose from 3 vintage banknote designs (Classic, Christmas, or Birthday), enter an amount, and optionally pick a Scheduled Delivery Date (the 12-month validity window automatically starts from the scheduled gift date).'),
          createStep(2, 'Tab 2 — Bar Staff QR Scanner & Part-Redemption', 'Scan the guest’s QR code using a phone camera or 2D handheld scanner (or type the code). The screen displays the live balance and Stripe Payment ID (pi_...), lets staff deduct a full or partial spend by department (Wet / Drink, Dry / Food, or Rooms), and tap "✕ Close" to clear the screen for the next guest.'),
          createStep(3, 'Walk-in Bar Sales, +30 Days Override & Lost Resend', 'Issue walk-in vouchers paid by Cash or PDQ Card (with an optional Pre-Printed Card Stock Serial #), use the "+30 Days" quick override button to extend an expired voucher with goodwill, or tap "Resend" if a customer loses their email/PDF.'),
          createStep(4, 'Tab 3 — Management Reports & Live Balance Sheet', 'View Selected Period performance alongside the always-open Live Balance Sheet ("We Owe Customers" unredeemed liability), UK 20% VAT (Single-Purpose Voucher), Est. Net Stripe Payout (after 1.5% + 20p fee), and Paid Redemptions separated from Free/Comp & Email Promo QRs — with 1-click A4 Portrait PDF and Excel CSV exports.'),

          new Paragraph({ children: [new PageBreak()] }),

          // =====================================================================
          // SECTION 10: QUICK TROUBLESHOOTING & SUPPORT
          // =====================================================================
          createChapterHeader(10, 'Quick Troubleshooting & Support', 'REFERENCE', false),
          sp(140),
          createStatusTable(
            ['Question / Situation', 'What to Do'],
            [
              ['I uploaded a Menu or Gallery photo — why isn’t it visible yet?', 'Live GitHub/Vercel updates take roughly 45–60 seconds to rebuild. Wait one minute and refresh your browser.'],
              ['I forgot the Admin Passcode or Staff PIN', 'Contact your website developer (itsmyapp.co.uk) to reset ADMIN_PASSCODE or STAFF_PIN securely in Vercel.'],
              ['I want to turn a DEMO ONLY feature live for customers', 'Simply confirm which feature (POSH News/Events, ShipWreck Festival, Guest Testimonials, Email Campaigns, or Gift Vouchers) you are happy with and we will switch it live and remove all DEMO ONLY banners.'],
              ['How do I lock the Admin Hub on a shared device?', 'Tap the green "Unlocked / Lock" button in the top-right corner of the Admin Hub or Testimonials page.']
            ],
            [36, 64]
          ),
          sp(180),
          createCallout(
            'Need Help or Want to Activate a Feature?',
            'Website Support & Development: itsmyapp.co.uk  |  Live Website: www.theshipinnporlockweir.co.uk  |  Admin Hub: www.theshipinnporlockweir.co.uk/admin',
            false
          )
        ]
      }
    ]
  })

  const buf = await Packer.toBuffer(doc)
  const outPath = path.join(process.cwd(), 'docs', 'The_Ship_Inn_Staff_User_Manual_2026.docx')
  const brainPath = 'C:/Users/mcozens/.gemini/antigravity/brain/e5463797-c943-4e43-9d65-f99c29f86a55/The_Ship_Inn_Staff_User_Manual_2026.docx'

  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, buf)
  fs.writeFileSync(brainPath, buf)

  console.log('Branded Staff User Manual generated successfully!')
  console.log('1.', outPath)
  console.log('2.', brainPath)
  console.log('File size:', (buf.length / 1024).toFixed(1), 'KB')
}

generateStaffManual().catch((err) => {
  console.error('Error generating Staff User Manual:', err)
  process.exit(1)
})
