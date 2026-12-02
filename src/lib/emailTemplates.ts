export type CampaignTemplateId = 'christmas' | 'shipwreck' | 'events' | 'general'

export interface CampaignDraft {
  templateId: CampaignTemplateId
  subject: string
  preheader: string
  eyebrow: string
  headline: string
  subheadline: string
  heroImageUrl: string
  heroLinkUrl: string
  heroCaption: string
  bodyParagraphs: string
  primaryCtaText: string
  primaryCtaUrl: string
  secondaryCtaText?: string
  secondaryCtaUrl?: string
}

export const CAMPAIGN_PRESETS: Record<CampaignTemplateId, CampaignDraft> = {
  christmas: {
    templateId: 'christmas',
    subject: 'Christmas & Festive Dining at The Ship Inn, Porlock Weir',
    preheader:
      'Roaring log fires, West Country turkey roast, Porlock Bay oysters & festive cheer by the harbour. Book your Christmas table now!',
    eyebrow: 'FESTIVE SEASON  •  THE SHIP INN, PORLOCK WEIR',
    headline: 'Christmas by the Sea',
    subheadline: 'Roaring Log Fires, Festive Feasts & Cosy Harbour Nights',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/santa-poster.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/christmas',
    heroCaption: 'Tap above to watch our festive video & explore our Christmas menus',
    bodyParagraphs:
      'Celebrate the most wonderful time of the year in our historic 15th-century inn beside Porlock Weir Harbour.\n\nJoin us by the roaring open hearth for our traditional West Country Christmas menu — featuring locally sourced Exmoor turkey, fresh Porlock Bay oysters, rich Christmas pudding, and warm mulled cider.\n\nFestive party tables and cosy overnight cabins are filling up fast — reserve early to guarantee your preferred date!',
    primaryCtaText: 'Explore Christmas Menus & Book Now →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/christmas',
    secondaryCtaText: 'Call 01643 863288 or Enquire Online',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact'
  },
  shipwreck: {
    templateId: 'shipwreck',
    subject: 'Save the Date! ShipWreck Music Festival 2027 at The Ship Inn (4th–6th June)',
    preheader:
      'Friday 4th – Sunday 6th June 2027 at Porlock Weir Harbour. Free quayside admission, 3 stages & live sea shanties!',
    eyebrow: 'THE SHIP INN  •  PORLOCK WEIR QUAYSIDE',
    headline: 'ShipWreck Music Festival 2027',
    subheadline: 'Friday 4th – Sunday 6th June 2027  •  Free Quayside Admission',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/shipwreck-email-hero.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/demo-shipwreck-7924',
    heroCaption: 'Tap the image above to watch the official promo video & listen to band previews',
    bodyParagraphs:
      'We are thrilled to invite you to Porlock Weir Harbour next June for three unforgettable days of roaring sea shanties, Celtic folk-rock, 16+ Exmoor real ales, and quayside acoustic sessions under the Exmoor cliffs.\n\nFriday 4th June — Candlelit Fireside Opening Sessions in the 15th-century Saloon Bar.\nSaturday 5th June — The Quay Stage Headline Night with sea shanties & maritime folk.\nSunday 6th June — Harbour Lawn Acoustic Afternoon, Porlock Bay oysters & our pirate folk-rock finale!',
    primaryCtaText: 'Explore Lineup & Listen to Sample Music →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/demo-shipwreck-7924',
    secondaryCtaText: 'Download Printable Pocket Timetable (Live PDF)',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/api/demo-shipwreck/pdf'
  },
  events: {
    templateId: 'events',
    subject: "What's On at The Ship Inn, Porlock Weir",
    preheader: 'Live music by the hearth, fresh Exmoor ales, and upcoming harbour events.',
    eyebrow: 'NEWS & EVENTS  •  THE SHIP INN, PORLOCK WEIR',
    headline: "What's On by the Harbour",
    subheadline: 'Live Music, Seasonal Specials & Cosy Fireside Evenings',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/news-events',
    heroCaption: 'Warm up by our roaring 15th-century hearth at Porlock Weir',
    bodyParagraphs:
      'The fires are lit, the Exmoor ales are pouring, and we have a wonderful line-up of live music, Sunday roasts, and seasonal menus coming up at The Ship Inn.\n\nWhether you are walking the South West Coast Path or looking for a relaxed coastal supper, we would love to welcome you.',
    primaryCtaText: 'See All Upcoming Events →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/news-events',
    secondaryCtaText: 'Reserve a Table',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact'
  },
  general: {
    templateId: 'general',
    subject: 'Latest News from The Ship Inn, Porlock Weir',
    preheader: 'Seasonal menus, cosy harbour rooms, and warm West Country hospitality.',
    eyebrow: 'THE SHIP INN  •  EXMOOR NATIONAL PARK',
    headline: 'Greetings from Porlock Weir',
    subheadline: 'Historic Charm Meets Modern Comfort by the Sea',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/images/Ship%20-new-thatch.webp',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk',
    heroCaption: 'The Ship Inn, Porlock Weir Harbour',
    bodyParagraphs:
      'We are delighted to share our latest seasonal updates from The Ship Inn at Porlock Weir.\n\nJoin us in the Galley & Saloon for freshly prepared local West Country dishes, or book a relaxing coastal break in one of our heritage rooms overlooking the harbour.',
    primaryCtaText: 'Explore Menus & Rooms →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    secondaryCtaText: 'Contact & Bookings',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact'
  }
}

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderBrandedEmailHtml(draft: CampaignDraft, isBroadcast = false): string {
  const paragraphs = (draft.bodyParagraphs || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(
      (line) =>
        `<p style="margin:0 0 14px 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; line-height:1.65; color:#334155;">${escapeHtml(line)}</p>`
    )
    .join('\n')

  const isShipwreck = draft.templateId === 'shipwreck'
  const isChristmas = draft.templateId === 'christmas'
  const outerBg = isChristmas ? '#2a0a10' : isShipwreck ? '#0b1220' : '#f1f5f9'
  const headerBg = isChristmas ? '#5b0f1b' : '#0a192f'
  const borderCol = isChristmas || isShipwreck ? '#d97706' : '#cbd5e1'
  const subCol = isChristmas ? '#fde68a' : '#38bdf8'
  const unsubHref = isBroadcast ? '{{{RESEND_UNSUBSCRIBE_URL}}}' : 'https://www.theshipinnporlockweir.co.uk/contact'

  // Automatically tag Ship Inn links with UTM parameters for Vercel Analytics & GA4
  const monthTag = new Date().toISOString().slice(0, 7)
  const withUtm = (rawUrl: string, slot: string): string => {
    if (!rawUrl || !rawUrl.trim()) return rawUrl
    try {
      const parsed = new URL(rawUrl.trim())
      if (!parsed.hostname.includes('theshipinnporlockweir.co.uk')) return rawUrl
      if (!parsed.searchParams.has('utm_source')) {
        parsed.searchParams.set('utm_source', 'email')
        parsed.searchParams.set('utm_medium', 'resend')
        parsed.searchParams.set('utm_campaign', `${draft.templateId}-${monthTag}`)
        parsed.searchParams.set('utm_content', slot)
      }
      return parsed.toString()
    } catch {
      return rawUrl
    }
  }

  const trackedHeroUrl = withUtm(draft.heroLinkUrl || draft.primaryCtaUrl, 'hero_image')
  const trackedPrimaryUrl = withUtm(draft.primaryCtaUrl, 'primary_button')
  const trackedSecondaryUrl = draft.secondaryCtaUrl ? withUtm(draft.secondaryCtaUrl, 'secondary_button') : ''
  const trackedFooterUrl = withUtm('https://www.theshipinnporlockweir.co.uk', 'footer_link')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(draft.subject)}</title>
</head>
<body style="margin:0; padding:0; background-color:${outerBg}; font-family:Georgia, 'Times New Roman', serif; color:#1e293b;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; line-height:1px; color:${outerBg};">
    ${escapeHtml(draft.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${outerBg}; padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; width:100%; background-color:#ffffff; border-radius:16px; overflow:hidden; border:2px solid ${borderCol};">
          <!-- Header -->
          <tr>
            <td align="center" style="background-color:${headerBg}; padding:30px 26px 24px 26px; border-bottom:4px solid #d97706;">
              <img src="https://www.theshipinnporlockweir.co.uk/icons/ship-inn-email-logo.png" alt="The Ship Inn" width="70" height="70" style="display:block; margin:0 auto 12px auto; background:#ffffff; border-radius:50%; padding:5px;" />
              <p style="margin:0 0 8px 0; font-family:Arial, Helvetica, sans-serif; font-size:11px; font-weight:bold; letter-spacing:2px; text-transform:uppercase; color:#fcd34d;">
                ${escapeHtml(draft.eyebrow)}
              </p>
              <h1 style="margin:0 0 8px 0; font-family:Georgia, serif; font-size:30px; line-height:1.15; color:#ffffff; font-weight:bold;">
                ${escapeHtml(draft.headline)}
              </h1>
              <p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:14px; font-weight:bold; color:${subCol};">
                ${escapeHtml(draft.subheadline)}
              </p>
            </td>
          </tr>

          ${draft.heroImageUrl
      ? `<!-- Hero Image -->
          <tr>
            <td align="center" style="background-color:#0f172a; padding:20px 22px;">
              <a href="${escapeHtml(trackedHeroUrl)}" target="_blank" style="text-decoration:none; display:block;">
                <img src="${escapeHtml(draft.heroImageUrl)}" alt="${escapeHtml(draft.headline)}" width="552" style="display:block; width:100%; max-width:552px; height:auto; border-radius:10px; border:2px solid #f59e0b;" />
              </a>
              ${draft.heroCaption
        ? `<p style="margin:10px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:12px; color:#fcd34d; font-weight:bold;">${escapeHtml(draft.heroCaption)}</p>`
        : ''
      }
            </td>
          </tr>`
      : ''
    }

          <!-- Body Copy & CTAs -->
          <tr>
            <td style="padding:28px 28px 24px 28px; background-color:#ffffff;">
              ${paragraphs}

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 10px 0;">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(trackedPrimaryUrl)}" target="_blank" style="display:inline-block; background-color:#d97706; color:#0a192f; font-family:Arial, Helvetica, sans-serif; font-size:15px; font-weight:bold; text-decoration:none; padding:13px 26px; border-radius:10px;">
                      ${escapeHtml(draft.primaryCtaText)}
                    </a>
                  </td>
                </tr>
              </table>

              ${draft.secondaryCtaText && draft.secondaryCtaUrl
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0 0;">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(trackedSecondaryUrl)}" target="_blank" style="display:inline-block; background-color:#0a192f; color:#fcd34d; font-family:Arial, Helvetica, sans-serif; font-size:13px; font-weight:bold; text-decoration:none; padding:11px 22px; border-radius:8px;">
                      ${escapeHtml(draft.secondaryCtaText)}
                    </a>
                  </td>
                </tr>
              </table>`
      : ''
    }
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background-color:#0a192f; padding:20px 24px; font-family:Arial, Helvetica, sans-serif; font-size:11px; line-height:1.6; color:#94a3b8;">
              <p style="margin:0 0 6px 0; color:#e2e8f0; font-weight:bold;">
                The Ship Inn, Porlock Weir, Minehead, Somerset, TA24 8PB
              </p>
              <p style="margin:0 0 10px 0;">
                Tel: 01643 863288 &nbsp;|&nbsp;
                <a href="${escapeHtml(trackedFooterUrl)}" style="color:#fcd34d; text-decoration:none;">www.theshipinnporlockweir.co.uk</a>
              </p>
              <p style="margin:0; font-size:10px; color:#64748b;">
                You received this email because you subscribed to updates from The Ship Inn, Porlock Weir.<br/>
                <a href="${unsubHref}" style="color:#94a3b8; text-decoration:underline;">Unsubscribe from future emails</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
