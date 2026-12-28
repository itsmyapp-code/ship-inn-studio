import type { CalendarMonthConfig } from '@/data/calendarMonths'

export type CampaignTemplateId =
  | 'blank'
  | 'shipslog'
  | 'gallery'
  | 'events'
  | 'general'
  | 'merrychristmas'
  | 'christmas'
  | 'newyear'
  | 'valentines'
  | 'mothersday'
  | 'easter'
  | 'fathersday'
  | 'shipwreck'
  | 'sundayroast'

export type EmailGalleryLayout = 'grid' | 'side_by_side' | 'stacked'

export interface EmailGalleryImage {
  url: string
  caption?: string
  description?: string
  linkUrl?: string
}

export interface PromoVoucherAttachment {
  enabled: boolean
  mode?: 'shared' | 'single_use'
  code: string
  campaignName: string
  amount: number
  maxRedemptions: number
  expiresDateIso: string // YYYY-MM-DD
  conditionText?: string
}

export type EmailFontSize = 'sm' | 'md' | 'lg' | 'xl'
export type EmailFontFamily = 'auto' | 'sans' | 'serif' | 'nautical'
export type EmailTextAlign = 'left' | 'center'

export type EmailHeroSize = 'sm' | 'md' | 'lg' | 'full'

export interface CampaignDraft {
  templateId: CampaignTemplateId
  subject: string
  preheader: string
  eyebrow: string
  headline: string
  subheadline: string
  heroImageUrl: string
  heroImageSize?: EmailHeroSize
  heroLinkUrl: string
  heroCaption: string
  galleryLayout?: EmailGalleryLayout
  galleryImages?: EmailGalleryImage[]
  bodyParagraphs: string
  bodyFontSize?: EmailFontSize
  bodyFontFamily?: EmailFontFamily
  bodyAlign?: EmailTextAlign
  primaryCtaText: string
  primaryCtaUrl: string
  secondaryCtaText?: string
  secondaryCtaUrl?: string
  promoVoucher?: PromoVoucherAttachment
}

const STATIC_EMAIL_JPEG_MAP: Record<string, string> = {
  '/images/Ship_Inn_Exterior_06.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/january-hero.jpg',
  '/images/Ship_Inn_Exterior_03.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/february-hero.jpg',
  '/images/Porlock_Beach.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/march-hero.jpg',
  '/images/Ship_Inn_Interior_05.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/happy-hour.jpg',
  '/images/calendar-2027/pie1.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/pie1.jpg',
  '/images/721626006_122132621229039461_4785115120299414845_n-gwNz.webp':
    'https://www.theshipinnporlockweir.co.uk/images/email-calendar/fish-and-chips.jpg',
  '/images/calendar-2027/valentines.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/valentines.jpg',
  '/images/shipinn-216.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/sloe-gin.jpg',
  '/images/shipinn-207.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/mothers-day.jpg',
  '/images/Ship_Inn_Bedroom 1_02.webp': 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/rooms.jpg',
}

/**
 * Converts any site/Blob WebP or AVIF image URL into an Outlook-safe JPEG URL.
 * Classic Microsoft Outlook Desktop cannot render .webp images in HTML emails.
 */
function toEmailSafeImageUrl(rawPath?: string): string {
  if (!rawPath || !rawPath.trim()) return ''
  const trimmed = rawPath.trim()

  // 1. Direct static JPEG match for known calendar assets
  if (STATIC_EMAIL_JPEG_MAP[trimmed]) {
    return STATIC_EMAIL_JPEG_MAP[trimmed]
  }

  let absoluteUrl = trimmed
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
    if (STATIC_EMAIL_JPEG_MAP[normalized]) {
      return STATIC_EMAIL_JPEG_MAP[normalized]
    }
    const encodedPath = normalized
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/')
    absoluteUrl = `https://www.theshipinnporlockweir.co.uk${encodedPath}`
  }

  try {
    const parsed = new URL(absoluteUrl)
    const decodedPath = decodeURIComponent(parsed.pathname)
    if (
      parsed.hostname.includes('theshipinnporlockweir.co.uk') &&
      STATIC_EMAIL_JPEG_MAP[decodedPath]
    ) {
      return STATIC_EMAIL_JPEG_MAP[decodedPath]
    }

    const lowerPath = parsed.pathname.toLowerCase()
    const isModernOnlyFormat = lowerPath.endsWith('.webp') || lowerPath.endsWith('.avif')
    const isAllowedOrigin =
      parsed.hostname.includes('theshipinnporlockweir.co.uk') ||
      parsed.hostname.endsWith('.public.blob.vercel-storage.com')

    if (isModernOnlyFormat && isAllowedOrigin) {
      return `https://www.theshipinnporlockweir.co.uk/api/email-image?src=${encodeURIComponent(parsed.toString())}`
    }
  } catch {
    return absoluteUrl
  }

  return absoluteUrl
}

export function buildEmailDraftFromCalendarMonth(month: CalendarMonthConfig): CampaignDraft {
  const sections: string[] = []

  if (month.introNote) {
    sections.push(month.introNote)
  }

  if (month.weeklyOffers.length > 0) {
    const offerLines = month.weeklyOffers.map((o) => {
      const detail = o.highlight ? `${o.highlight} — ${o.schedule}` : o.schedule
      return `- **${o.title} (${o.badge}):** ${detail}. ${o.description}`
    })
    sections.push(`## ${month.barsSectionTitle}\n${offerLines.join('\n')}`)
  }

  if (month.fixtures.length > 0) {
    const fixLines = month.fixtures.map(
      (f) => `- **${f.dateLabel}:** ${f.match} — **${f.kickOffUk}**${f.note ? ` (${f.note})` : ''}`
    )
    sections.push(`## ${month.fixturesSectionTitle || 'Live Sport in the Bars'}\n${fixLines.join('\n')}`)
  }

  if (month.comingSoon.length > 0) {
    const soonLines = month.comingSoon.map((c) => `- **${c.title} (${c.badge}):** ${c.description}`)
    sections.push(`## ${month.comingSoonTitle}\n${soonLines.join('\n')}`)
  }

  if (month.roomsUpdate) {
    sections.push(`## In the Rooms — ${month.roomsUpdate.title}\n${month.roomsUpdate.description}`)
  }

  sections.push('Warm regards,\nThe Team at The Ship Inn, Porlock Weir')

  const calendarUrl = `https://www.theshipinnporlockweir.co.uk/calendar?month=${encodeURIComponent(month.id)}`

  // Automatically collect all images from the month's offers, coming soon items, and rooms update
  const galleryImages: EmailGalleryImage[] = []
  const seenUrls = new Set<string>()
  const pushImage = (item: EmailGalleryImage) => {
    if (!item.url || seenUrls.has(item.url)) return
    seenUrls.add(item.url)
    galleryImages.push(item)
  }

  for (const offer of month.weeklyOffers) {
    if (offer.image) {
      pushImage({
        url: toEmailSafeImageUrl(offer.image),
        caption: offer.title,
        description: offer.highlight ? `${offer.highlight} — ${offer.schedule}` : offer.schedule,
        linkUrl: `${calendarUrl}#in-the-bars`
      })
    }
  }

  for (const soon of month.comingSoon) {
    if (soon.image) {
      pushImage({
        url: toEmailSafeImageUrl(soon.image),
        caption: `${soon.title} (${soon.badge})`,
        description: soon.description,
        linkUrl: soon.ctaHref
          ? soon.ctaHref.startsWith('http')
            ? soon.ctaHref
            : `https://www.theshipinnporlockweir.co.uk${soon.ctaHref}`
          : calendarUrl
      })
    }
  }

  if (month.roomsUpdate?.image) {
    pushImage({
      url: toEmailSafeImageUrl(month.roomsUpdate.image),
      caption: month.roomsUpdate.title,
      description: month.roomsUpdate.description,
      linkUrl: 'https://www.theshipinnporlockweir.co.uk/rooms'
    })
  }

  return {
    templateId: 'events',
    subject: `${month.headline} — ${month.monthLabel} ${month.year} at The Ship Inn, Porlock Weir`,
    preheader: `${month.subheadline} Bar specials, Six Nations Rugby 2027, and upcoming dates at Porlock Weir.`,
    eyebrow: month.eyebrow,
    headline: month.headline,
    subheadline: month.subheadline,
    heroImageUrl: month.emailHeroImage,
    heroImageSize: 'lg',
    heroLinkUrl: calendarUrl,
    heroCaption: `Tap above to view our full ${month.monthLabel} ${month.year} guide online`,
    galleryLayout: 'side_by_side',
    galleryImages,
    bodyParagraphs: sections.join('\n\n'),
    primaryCtaText: `View Full ${month.monthLabel} ${month.year} Calendar →`,
    primaryCtaUrl: calendarUrl,
    secondaryCtaText: 'Book a Table or Call 01643 863288',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact?type=restaurant-reservation&source=calendar_email#contact-form'
  }
}

export const CAMPAIGN_PRESETS: Record<CampaignTemplateId, CampaignDraft> = {
  blank: {
    templateId: 'blank',
    subject: 'Update from The Ship Inn, Porlock Weir',
    preheader: 'News and updates from The Ship Inn at Porlock Weir Harbour.',
    eyebrow: 'THE SHIP INN  •  PORLOCK WEIR',
    headline: 'A Note from The Ship Inn',
    subheadline: 'Porlock Weir Harbour, Exmoor',
    heroImageUrl: '',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk',
    heroCaption: '',
    bodyParagraphs:
      'Write your message here...\n\nYou can leave this clean text-only or tap "Choose Photo" or "Choose Video (MP4/MOV)" above to add an image or video.',
    primaryCtaText: 'Visit Our Website →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk',
    secondaryCtaText: '',
    secondaryCtaUrl: ''
  },
  shipslog: {
    templateId: 'shipslog',
    subject: "The Ship's Log — Dispatches from Porlock Weir Harbour",
    preheader: 'Tides on the Bristol Channel, roaring hearth fires, fresh Exmoor ales & dispatches from The Ship Inn.',
    eyebrow: "THE SHIP'S LOG  •  PORLOCK WEIR HARBOUR  •  EST. 15TH CENTURY",
    headline: "Entries from The Ship's Log",
    subheadline: 'Dispatches from the Quayside, the Galley & the Saloon Bar',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/icons/the-ships-log.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/news-events',
    heroCaption: 'Logged by the Harbour Hearth — Porlock Weir, Somerset',
    galleryLayout: 'side_by_side',
    galleryImages: [],
    bodyParagraphs:
      'Log Entry — Porlock Weir Harbour. Tide rising steady along the Weir, salt air blowing fresh off the Bristol Channel, and a grand fire roaring in the 15th-century hearth.\n\nAhoy, friends ashore & travellers of the Exmoor coast — all hands in the Galley have been hard at work charting our latest seasonal fare, with fresh West Country dishes, Porlock Bay catch, and proper Exmoor ales poured straight from the cellar.\n\nWhether you are dropping anchor after a blustery march along the South West Coast Path or seeking safe harbour for a cosy fireside supper, our lantern is lit and a warm welcome awaits below deck.\n\nFair winds, calm seas & warm fires,\nThe Captain & Crew of The Ship Inn, Porlock Weir',
    primaryCtaText: 'Read the Full Log on Our Website →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/news-events',
    secondaryCtaText: 'Drop Anchor — Book a Table',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact'
  },
  gallery: {
    templateId: 'gallery',
    subject: 'A Taste of The Ship Inn, Porlock Weir — Photo Highlights',
    preheader: 'Roaring fires, harbourside dining, live music & cosy rooms at The Ship Inn, Porlock Weir.',
    eyebrow: 'PHOTO SHOWCASE  •  THE SHIP INN, PORLOCK WEIR',
    headline: 'Life by Porlock Weir Harbour',
    subheadline: 'Seasonal Dishes, Fireside Ales & Coastal Stays',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/ship-new-thatch.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk',
    heroCaption: 'Our historic 15th-century inn beside Porlock Weir Harbour',
    galleryLayout: 'side_by_side',
    galleryImages: [
      {
        url: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
        caption: 'Roaring 15th-Century Hearth & Exmoor Ales',
        description: 'Warm up by our open log fire with local real ales, West Country ciders, and hearty harbourside suppers.',
        linkUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink'
      },
      {
        url: 'https://www.theshipinnporlockweir.co.uk/videos/santa-poster.jpg',
        caption: 'Festive & Seasonal Dining by the Sea',
        description: 'Fresh Porlock Bay seafood, locally sourced roasts, and cosy tables overlooking the historic weir.',
        linkUrl: 'https://www.theshipinnporlockweir.co.uk/christmas'
      }
    ],
    bodyParagraphs:
      'Here is a quick look at what has been happening down at Porlock Weir Harbour this week.\n\nSwap or add up to 6 photos below to showcase new dishes, Sunday roasts, live bands, or cosy rooms — every photo is automatically formatted in a clean 2-column grid for Outlook, Gmail & iPhone!',
    primaryCtaText: 'Explore Menus & Book a Table →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    secondaryCtaText: 'View Our Rooms & Stays',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/accommodation'
  },
  merrychristmas: {
    templateId: 'merrychristmas',
    subject: 'Merry Christmas from The Ship Inn, Porlock Weir',
    preheader:
      'Watch our festive video from Porlock Weir Harbour and update your details for 2027.',
    eyebrow: 'SEASON’S GREETINGS  •  THE SHIP INN, PORLOCK WEIR',
    headline: 'Merry Christmas and a Happy New Year',
    subheadline: 'Warm Wishes from All of Us at Porlock Weir Harbour',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/merry-christmas-video-thumb.jpg',
    heroLinkUrl:
      'https://www.theshipinnporlockweir.co.uk/watch?v=%2Fvideos%2Fmerry-christmas-ship-inn.mp4&title=Merry%20Christmas%20from%20The%20Ship%20Inn&poster=%2Fvideos%2Fmerry-christmas-poster.jpg',
    heroCaption: 'Tap above to watch our festive video from Porlock Weir',
    bodyParagraphs:
      'Wishing you a very Merry Christmas and a peaceful, happy New Year from all of us at The Ship Inn, Porlock Weir.\n\nThank you for joining us by the fire, on the harbour wall, and throughout another memorable year on the Exmoor coast.\n\n## Quick 10-Second Update for 2027\nWe are refreshing our newsletter so we only send you what is most relevant. Tap the button below to add your first name, let us know if you live locally in Exmoor or West Somerset for short-notice midweek Food and Drink offers, or update your email preferences.\n\nWarmest festive wishes,\nThe Team at The Ship Inn, Porlock Weir',
    primaryCtaText: 'Update Your Details & Preferences →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/preferences',
    secondaryCtaText: "See What's On This Christmas",
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/news-events'
  },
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
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/images/email-calendar/ship-new-thatch.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk',
    heroCaption: 'The Ship Inn, Porlock Weir Harbour',
    bodyParagraphs:
      'We are delighted to share our latest seasonal updates from The Ship Inn at Porlock Weir.\n\nJoin us in the Galley & Saloon for freshly prepared local West Country dishes, or book a relaxing coastal break in one of our heritage rooms overlooking the harbour.',
    primaryCtaText: 'Explore Menus & Rooms →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    secondaryCtaText: 'Contact & Bookings',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact'
  },
  newyear: {
    templateId: 'newyear',
    subject: "New Year's Eve Celebrations at The Ship Inn, Porlock Weir",
    preheader: 'Ring in the New Year by Porlock Weir Harbour with fine West Country dining, live music & midnight cheer.',
    eyebrow: "NEW YEAR'S EVE  •  THE SHIP INN, PORLOCK WEIR",
    headline: "New Year's Eve by the Harbour",
    subheadline: 'Fine Coastal Dining, Live Music & Midnight Toast',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    heroCaption: 'Celebrate New Year’s Eve beside our roaring 15th-century hearth',
    bodyParagraphs:
      'Welcome the New Year in unforgettable style at The Ship Inn, Porlock Weir.\n\nEnjoy our special New Year’s Eve menu showcasing the finest local Exmoor produce and Porlock Bay seafood, followed by great company, local real ales, and a midnight toast by the harbour.\n\nTables and overnight rooms are strictly limited — reserve early to avoid disappointment!',
    primaryCtaText: "Book Your New Year's Table →",
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    secondaryCtaText: 'View Food & Drink Menus',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink'
  },
  valentines: {
    templateId: 'valentines',
    subject: "Valentine's Evening by the Sea at The Ship Inn, Porlock Weir",
    preheader: 'Candlelit tables, roaring log fires, fresh Porlock Bay oysters & romantic coastal stays.',
    eyebrow: "VALENTINE'S EVENING  •  THE SHIP INN, PORLOCK WEIR",
    headline: "Candlelit Valentine's by the Sea",
    subheadline: 'Romantic Dining, Fine Wines & Cosy Harbourside Rooms',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    heroCaption: 'Treat someone special to an intimate candlelit supper at Porlock Weir',
    bodyParagraphs:
      'Escape to Porlock Weir Harbour for an intimate candlelit Valentine’s supper in our historic 15th-century inn.\n\nOur kitchen team has crafted a romantic seasonal menu featuring fresh Porlock Bay oysters, West Country steaks, decadent desserts, and carefully paired wines.\n\nWhy not make a night of it? Ask about our cosy harbour-view rooms for a peaceful Exmoor coastal retreat.',
    primaryCtaText: "Reserve a Valentine's Table →",
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    secondaryCtaText: 'Explore Our Rooms',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/rooms'
  },
  mothersday: {
    templateId: 'mothersday',
    subject: "Treat Mum This Mother's Day at The Ship Inn, Porlock Weir",
    preheader: 'Traditional West Country Sunday lunch, sea air & a warm Exmoor welcome for Mum.',
    eyebrow: "MOTHER'S DAY  •  THE SHIP INN, PORLOCK WEIR",
    headline: "Mother's Day by the Harbour",
    subheadline: 'Traditional Sunday Roasts, Coastal Views & Sweet Treats for Mum',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    heroCaption: 'Celebrate Mum with a relaxed Sunday lunch at The Ship Inn',
    bodyParagraphs:
      'Say thank you to Mum this Mother’s Day with a relaxed family lunch beside Porlock Weir Harbour.\n\nEnjoy our famous West Country Sunday Roasts with all the trimmings, fresh local seafood, homemade puddings, and a glass of fizz by the fire.\n\nMother’s Day is always one of our busiest Sundays of the year — book your family table early!',
    primaryCtaText: "Book Mother's Day Lunch →",
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    secondaryCtaText: 'Explore Our Menus',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink'
  },
  easter: {
    templateId: 'easter',
    subject: 'Easter Weekend by the Sea at The Ship Inn, Porlock Weir',
    preheader: 'Spring coastal walks, fresh Exmoor ales, family dining & Easter Sunday roasts at Porlock Weir.',
    eyebrow: 'EASTER WEEKEND  •  THE SHIP INN, PORLOCK WEIR',
    headline: 'Spring & Easter at Porlock Weir',
    subheadline: 'Coastal Walks, Family Dining & Easter Sunday Roasts',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    heroCaption: 'Enjoy spring sunshine and hearty coastal dining at The Ship Inn',
    bodyParagraphs:
      'Spring has arrived on the Exmoor coast, and we are ready to welcome you for a wonderful Easter Bank Holiday weekend at The Ship Inn!\n\nWhether you are walking the South West Coast Path with the dog, stopping in for Good Friday fish & chips, or gathering the family for Easter Sunday Roast, our harbourside tables and garden are waiting.\n\nReserve your table early to guarantee your spot over the Easter weekend.',
    primaryCtaText: 'Book Your Easter Table →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    secondaryCtaText: 'See Food & Drink Menus',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink'
  },
  fathersday: {
    templateId: 'fathersday',
    subject: "Father's Day Ales & Sunday Roast at The Ship Inn, Porlock Weir",
    preheader: 'Proper Exmoor real ales, hearty West Country roasts & harbour views for Dad.',
    eyebrow: "FATHER'S DAY  •  THE SHIP INN, PORLOCK WEIR",
    headline: "Father's Day at The Ship Inn",
    subheadline: 'Exmoor Real Ales, Hearty Sunday Roasts & Harbour Views',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    heroCaption: 'Treat Dad to proper Exmoor ales and a hearty Sunday roast by the sea',
    bodyParagraphs:
      'Celebrate Dad this Father’s Day with everything he loves best — freshly poured Exmoor real ales, a hearty West Country Sunday Roast, and unbeatable views over Porlock Weir Harbour.\n\nBring the whole family (four-legged friends welcome too!) and let us take care of the cooking and washing up.\n\nTables fill quickly for Father’s Day — call 01643 863288 or book online today.',
    primaryCtaText: "Book Father's Day Table →",
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    secondaryCtaText: 'View Sunday & Drinks Menus',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink'
  },
  sundayroast: {
    templateId: 'sundayroast',
    subject: 'Roaring Fires & Sunday Roasts at The Ship Inn, Porlock Weir',
    preheader: 'Locally sourced West Country roasts, crispy Yorkshire puddings & cosy harbourside pints.',
    eyebrow: 'SUNDAY TRADITION  •  THE SHIP INN, PORLOCK WEIR',
    headline: 'Sunday Roasts by the Fire',
    subheadline: 'West Country Meats, Homemade Trimmings & Exmoor Real Ales',
    heroImageUrl: 'https://www.theshipinnporlockweir.co.uk/videos/ship-inn-fireplace-thumb.jpg',
    heroLinkUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink',
    heroCaption: 'Nothing beats a crisp coastal walk followed by Sunday Roast by the hearth',
    bodyParagraphs:
      'There is no better way to spend a Sunday on Exmoor than a brisk walk along Porlock Weir followed by a traditional Sunday Roast beside our roaring log fire.\n\nServed with crispy roast potatoes, seasonal West Country vegetables, giant Yorkshire puddings, and rich homemade gravy — alongside freshly pulled Exmoor ales and fine wines.\n\nBook your Sunday table now so you don’t miss out!',
    primaryCtaText: 'Reserve Your Sunday Table →',
    primaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/contact',
    secondaryCtaText: 'View Food & Drink Menus',
    secondaryCtaUrl: 'https://www.theshipinnporlockweir.co.uk/food-drink'
  }
}

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatInlineRichText(rawLine: string): string {
  // Escape HTML first for safety, then apply simple **bold**, __underline__, and *italic*
  let safe = escapeHtml(rawLine)
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  safe = safe.replace(/__(.+?)__/g, '<u>$1</u>')
  safe = safe.replace(/(^|[^*])\*([^*]+?)\*(?!\*)/g, '$1<em>$2</em>')
  return safe
}

export function renderBrandedEmailHtml(draft: CampaignDraft, isBroadcast = false): string {
  const isShipsLogTpl = draft.templateId === 'shipslog'

  const fontSizeMap: Record<EmailFontSize, number> = {
    sm: 13,
    md: isShipsLogTpl ? 15.5 : 14.5,
    lg: 17,
    xl: 19
  }
  const resolvedFontSize = fontSizeMap[draft.bodyFontSize || 'md']
  const resolvedAlign: EmailTextAlign = draft.bodyAlign || 'left'

  const fontStyleChoice: EmailFontFamily = draft.bodyFontFamily || 'auto'
  const isNauticalFont =
    fontStyleChoice === 'nautical' || (fontStyleChoice === 'auto' && isShipsLogTpl)
  const isSerifFont = fontStyleChoice === 'serif' || isNauticalFont
  const bodyFontCss = isSerifFont
    ? "Georgia, 'Palatino Linotype', 'Book Antiqua', 'Times New Roman', serif"
    : 'Arial, Helvetica, sans-serif'
  const bodyColor = isShipsLogTpl ? '#1e293b' : '#334155'

  const paragraphs = (draft.bodyParagraphs || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      if (line.startsWith('## ')) {
        const headingText = formatInlineRichText(line.slice(3).trim())
        return `<h3 style="margin:18px 0 8px 0; font-family:Georgia, 'Times New Roman', serif; font-size:${resolvedFontSize + 4}px; line-height:1.3; color:#0a192f; font-weight:bold; text-align:${resolvedAlign};">${headingText}</h3>`
      }
      if (line.startsWith('- ') || line.startsWith('• ')) {
        const bulletText = formatInlineRichText(line.slice(2).trim())
        return `<p style="margin:0 0 8px 0; padding-left:14px; font-family:${bodyFontCss}; font-size:${resolvedFontSize}px; line-height:1.65; color:${bodyColor}; text-align:${resolvedAlign};">&bull;&nbsp; ${bulletText}</p>`
      }
      const formatted = formatInlineRichText(line)
      const firstLogEntryCss =
        isShipsLogTpl && idx === 0
          ? ' font-style:italic; color:#0a192f; border-left:3px solid #b89f72; padding-left:12px;'
          : ''
      const nauticalItalicCss = fontStyleChoice === 'nautical' ? ' font-style:italic;' : ''
      return `<p style="margin:0 0 14px 0; font-family:${bodyFontCss}; font-size:${resolvedFontSize}px; line-height:${isSerifFont ? '1.75' : '1.65'}; color:${bodyColor}; text-align:${resolvedAlign};${firstLogEntryCss}${nauticalItalicCss}">${formatted}</p>`
    })
    .join('\n')

  const themeStyles: Record<
    CampaignTemplateId,
    {
      outerBg: string
      headerBg: string
      headerText: string
      eyebrowCol: string
      borderCol: string
      subCol: string
    }
  > = {
    blank: {
      outerBg: '#ffffff',
      headerBg: '#ffffff',
      headerText: '#0a192f',
      eyebrowCol: '#1e3a8a',
      borderCol: '#e2e8f0',
      subCol: '#64748b'
    },
    shipslog: {
      outerBg: '#e8dcc2',
      headerBg: '#f5ecd8',
      headerText: '#0a192f',
      eyebrowCol: '#1e3a8a',
      borderCol: '#b89f72',
      subCol: '#475569'
    },
    gallery: {
      outerBg: '#f1f5f9',
      headerBg: '#0a192f',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#0f172a',
      subCol: '#cbd5e1'
    },
    merrychristmas: {
      outerBg: '#0a192f',
      headerBg: '#0f2342',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#fde68a'
    },
    christmas: {
      outerBg: '#2a0a10',
      headerBg: '#5b0f1b',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#fde68a'
    },
    newyear: {
      outerBg: '#090d1a',
      headerBg: '#0f172a',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#eab308',
      subCol: '#fef08a'
    },
    valentines: {
      outerBg: '#2d0a1a',
      headerBg: '#6b1235',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#f472b6',
      subCol: '#fbcfe8'
    },
    mothersday: {
      outerBg: '#27122c',
      headerBg: '#4c1d57',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#f5d0fe'
    },
    easter: {
      outerBg: '#0f2419',
      headerBg: '#164e33',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#bbf7d0'
    },
    fathersday: {
      outerBg: '#1a1410',
      headerBg: '#2c1e16',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#fde68a'
    },
    shipwreck: {
      outerBg: '#0b1220',
      headerBg: '#0a192f',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#38bdf8'
    },
    sundayroast: {
      outerBg: '#1f120d',
      headerBg: '#451a03',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#d97706',
      subCol: '#fed7aa'
    },
    events: {
      outerBg: '#f1f5f9',
      headerBg: '#0a192f',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#cbd5e1',
      subCol: '#38bdf8'
    },
    general: {
      outerBg: '#f1f5f9',
      headerBg: '#0a192f',
      headerText: '#ffffff',
      eyebrowCol: '#fcd34d',
      borderCol: '#cbd5e1',
      subCol: '#38bdf8'
    }
  }
  const { outerBg, headerBg, headerText, eyebrowCol, borderCol, subCol } =
    themeStyles[draft.templateId] || themeStyles.general
  const isBlank = draft.templateId === 'blank'
  const isShipsLog = draft.templateId === 'shipslog'
  const isLightHeader = isBlank || isShipsLog
  const heroWidthMap: Record<EmailHeroSize, number> = {
    sm: 260,
    md: 360,
    lg: 460,
    full: 552
  }
  const heroWidthPx = heroWidthMap[draft.heroImageSize || (isShipsLog ? 'md' : 'lg')]
  const paperBgCss = isShipsLog
    ? "background-color:#f5ecd8; background-image:url('https://www.theshipinnporlockweir.co.uk/icons/vintage-parchment-bg.jpg'); background-repeat:repeat;"
    : 'background-color:#ffffff;'
  const cardBgColor = isShipsLog ? '#f5ecd8' : '#ffffff'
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

  const formatUkDate = (iso?: string): string => {
    if (!iso) return ''
    const parts = iso.split('-')
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
  }

  const pv = draft.promoVoucher
  const isSingleUsePromo = pv?.mode === 'single_use'
  const claimSlug = (pv?.campaignName || 'christmas-2026')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  const claimUrl = pv
    ? `https://www.theshipinnporlockweir.co.uk/demo-claim-promo?campaign=${encodeURIComponent(claimSlug)}&name=${encodeURIComponent(pv.campaignName || 'The Ship Inn Promo')}&amount=${encodeURIComponent(String(pv.amount || 5))}&cap=${encodeURIComponent(String(pv.maxRedemptions || 50))}&expires=${encodeURIComponent(pv.expiresDateIso || '2027-02-28')}`
    : ''

  const promoBlockHtml =
    pv && pv.enabled && (isSingleUsePromo || pv.code.trim())
      ? isSingleUsePromo
        ? `<!-- Attached Strictly 1-Use Per Subscriber Promo Claim Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 18px 0; background-color:#FAF6E9; border:2px dashed #b45309; border-radius:12px;">
                <tr>
                  <td align="center" style="padding:20px 18px;">
                    <p style="margin:0 0 4px 0; font-family:Arial, Helvetica, sans-serif; font-size:10px; font-weight:bold; letter-spacing:1.5px; text-transform:uppercase; color:#b45309;">
                      PERSONAL 1-USE SUBSCRIBER VOUCHER &bull; ${escapeHtml(pv.campaignName || 'THE SHIP INN')}
                    </p>
                    <p style="margin:0 0 6px 0; font-family:Georgia, serif; font-size:28px; font-weight:bold; color:#0a192f; line-height:1.1;">
                      &pound;${Number(pv.amount || 5).toFixed(2)} OFF
                    </p>
                    <p style="margin:0 0 14px 0; font-family:Arial, Helvetica, sans-serif; font-size:12px; color:#334155; line-height:1.45;">
                      ${escapeHtml(pv.conditionText || 'Tap below to claim your unique personal QR code to scan at the bar.')}
                    </p>
                    <a href="${escapeHtml(claimUrl)}" target="_blank" style="display:inline-block; background-color:#0a192f; color:#fcd34d; font-family:Arial, Helvetica, sans-serif; font-size:14px; font-weight:bold; text-decoration:none; padding:12px 24px; border-radius:10px; border:2px solid #d97706;">
                      Claim Your Personal QR Voucher &rarr;
                    </a>
                    <p style="margin:10px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:10px; color:#64748b;">
                      Strictly 1 personal voucher per subscribed email &bull; First ${Number(pv.maxRedemptions || 50)} guests &bull; Valid until ${escapeHtml(formatUkDate(pv.expiresDateIso))}
                    </p>
                  </td>
                </tr>
              </table>`
        : `<!-- Attached Capped Campaign Promo Voucher (Shared QR) -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 18px 0; background-color:#FAF6E9; border:2px dashed #b45309; border-radius:12px;">
                <tr>
                  <td style="padding:18px 18px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:14px;">
                          <p style="margin:0 0 4px 0; font-family:Arial, Helvetica, sans-serif; font-size:10px; font-weight:bold; letter-spacing:1.5px; text-transform:uppercase; color:#b45309;">
                            EXCLUSIVE EMAIL VOUCHER &bull; ${escapeHtml(pv.campaignName || 'THE SHIP INN')}
                          </p>
                          <p style="margin:0 0 6px 0; font-family:Georgia, serif; font-size:26px; font-weight:bold; color:#0a192f; line-height:1.1;">
                            &pound;${Number(pv.amount || 5).toFixed(2)} OFF
                          </p>
                          <p style="margin:0 0 8px 0; font-family:Arial, Helvetica, sans-serif; font-size:12px; color:#334155; line-height:1.4;">
                            ${escapeHtml(pv.conditionText || 'Present this QR code at the bar to redeem on Food, Drink or Accommodation.')}
                          </p>
                          <p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:11px; color:#0a192f; font-weight:bold;">
                            Code: <span style="font-family:monospace; background:#ffffff; padding:2px 6px; border:1px solid #cbd5e1; border-radius:4px;">${escapeHtml(pv.code.trim().toUpperCase())}</span>
                          </p>
                          <p style="margin:6px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:10px; color:#64748b;">
                            Limited to first ${Number(pv.maxRedemptions || 50)} guests &bull; Valid until ${escapeHtml(formatUkDate(pv.expiresDateIso))}
                          </p>
                        </td>
                        <td width="118" align="center" valign="middle" style="background-color:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:8px;">
                          <img src="https://www.theshipinnporlockweir.co.uk/api/demo-vouchers/qr?code=${encodeURIComponent(pv.code.trim().toUpperCase())}" alt="Scan at Bar" width="102" height="102" style="display:block; width:102px; height:102px;" />
                          <p style="margin:4px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:9px; font-weight:bold; color:#0a192f; letter-spacing:0.5px;">
                            SCAN AT BAR
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>`
      : ''

  const galleryList = (draft.galleryImages || [])
    .filter((img) => img && img.url && img.url.trim())
    .map((img) => ({ ...img, url: toEmailSafeImageUrl(img.url) }))
  const safeHeroImageUrl = toEmailSafeImageUrl(draft.heroImageUrl)
  const galleryLayout: EmailGalleryLayout = draft.galleryLayout || 'grid'
  let galleryBlockHtml = ''
  if (galleryList.length > 0) {
    const rowsHtml: string[] = []
    if (galleryLayout === 'side_by_side') {
      // Horizontal Magazine Rows: Photo Left + Heading & Description Right
      for (let i = 0; i < galleryList.length; i++) {
        const item = galleryList[i]
        const href = item.linkUrl ? withUtm(item.linkUrl, `gallery_${i + 1}`) : trackedHeroUrl
        rowsHtml.push(`
          <tr>
            <td colspan="2" style="padding:0 0 14px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${isShipsLog ? '#efe3c6' : '#f8fafc'}; border:1px solid ${isShipsLog ? '#c9b48a' : '#e2e8f0'}; border-radius:10px;">
                <tr>
                  <td width="44%" valign="top" style="padding:10px;">
                    <a href="${escapeHtml(href)}" target="_blank" style="text-decoration:none; display:block;">
                      <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.caption || draft.headline)}" width="220" style="display:block; width:100%; max-width:220px; height:auto; border-radius:8px;" />
                    </a>
                  </td>
                  <td width="56%" valign="middle" style="padding:10px 14px 10px 4px;">
                    ${item.caption ? `<p style="margin:0 0 6px 0; font-family:Georgia, serif; font-size:15px; line-height:1.3; color:#0a192f; font-weight:bold;">${escapeHtml(item.caption)}</p>` : ''}
                    ${item.description ? `<p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:12.5px; line-height:1.55; color:#475569;">${escapeHtml(item.description)}</p>` : ''}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`)
      }
    } else if (galleryLayout === 'stacked') {
      // Full-Width Photos with Text Directly Underneath
      for (let i = 0; i < galleryList.length; i++) {
        const item = galleryList[i]
        const href = item.linkUrl ? withUtm(item.linkUrl, `gallery_${i + 1}`) : trackedHeroUrl
        rowsHtml.push(`
          <tr>
            <td colspan="2" align="center" valign="top" style="padding:0 0 18px 0;">
              <a href="${escapeHtml(href)}" target="_blank" style="text-decoration:none; display:block;">
                <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.caption || draft.headline)}" width="536" style="display:block; width:100%; max-width:536px; height:auto; border-radius:10px; border:1px solid #e2e8f0;" />
              </a>
              ${item.caption ? `<p style="margin:8px 0 3px 0; font-family:Georgia, serif; font-size:15px; line-height:1.3; color:#0a192f; font-weight:bold; text-align:left;">${escapeHtml(item.caption)}</p>` : ''}
              ${item.description ? `<p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:12.5px; line-height:1.55; color:#475569; text-align:left;">${escapeHtml(item.description)}</p>` : ''}
            </td>
          </tr>`)
      }
    } else {
      // 2-Column Grid with Text Directly Underneath Each Photo
      for (let i = 0; i < galleryList.length; i += 2) {
        const left = galleryList[i]
        const right = galleryList[i + 1]
        const leftHref = left.linkUrl ? withUtm(left.linkUrl, `gallery_${i + 1}`) : trackedHeroUrl
        const rightHref = right ? (right.linkUrl ? withUtm(right.linkUrl, `gallery_${i + 2}`) : trackedHeroUrl) : ''

        if (right) {
          rowsHtml.push(`
            <tr>
              <td width="50%" valign="top" style="padding:0 6px 16px 0;">
                <a href="${escapeHtml(leftHref)}" target="_blank" style="text-decoration:none; display:block;">
                  <img src="${escapeHtml(left.url)}" alt="${escapeHtml(left.caption || draft.headline)}" width="262" style="display:block; width:100%; max-width:262px; height:auto; border-radius:8px; border:1px solid #e2e8f0;" />
                </a>
                ${left.caption ? `<p style="margin:7px 0 3px 0; font-family:Georgia, serif; font-size:13px; line-height:1.3; color:#0a192f; font-weight:bold; text-align:center;">${escapeHtml(left.caption)}</p>` : ''}
                ${left.description ? `<p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:11.5px; line-height:1.45; color:#475569; text-align:center;">${escapeHtml(left.description)}</p>` : ''}
              </td>
              <td width="50%" valign="top" style="padding:0 0 16px 6px;">
                <a href="${escapeHtml(rightHref)}" target="_blank" style="text-decoration:none; display:block;">
                  <img src="${escapeHtml(right.url)}" alt="${escapeHtml(right.caption || draft.headline)}" width="262" style="display:block; width:100%; max-width:262px; height:auto; border-radius:8px; border:1px solid #e2e8f0;" />
                </a>
                ${right.caption ? `<p style="margin:7px 0 3px 0; font-family:Georgia, serif; font-size:13px; line-height:1.3; color:#0a192f; font-weight:bold; text-align:center;">${escapeHtml(right.caption)}</p>` : ''}
                ${right.description ? `<p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:11.5px; line-height:1.45; color:#475569; text-align:center;">${escapeHtml(right.description)}</p>` : ''}
              </td>
            </tr>`)
        } else {
          rowsHtml.push(`
            <tr>
              <td colspan="2" align="center" valign="top" style="padding:0 0 16px 0;">
                <a href="${escapeHtml(leftHref)}" target="_blank" style="text-decoration:none; display:block;">
                  <img src="${escapeHtml(left.url)}" alt="${escapeHtml(left.caption || draft.headline)}" width="536" style="display:block; width:100%; max-width:536px; height:auto; border-radius:8px; border:1px solid #e2e8f0;" />
                </a>
                ${left.caption ? `<p style="margin:7px 0 3px 0; font-family:Georgia, serif; font-size:14px; line-height:1.3; color:#0a192f; font-weight:bold; text-align:center;">${escapeHtml(left.caption)}</p>` : ''}
                ${left.description ? `<p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:12px; line-height:1.5; color:#475569; text-align:center;">${escapeHtml(left.description)}</p>` : ''}
              </td>
            </tr>`)
        }
      }
    }
    galleryBlockHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 6px 0;">
        ${rowsHtml.join('\n')}
      </table>`
  }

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
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; width:100%; ${paperBgCss} border-radius:16px; overflow:hidden; border:2px solid ${borderCol};">
          <!-- Header -->
          <tr>
            <td align="center" style="${isShipsLog ? paperBgCss : `background-color:${headerBg};`} padding:30px 26px 24px 26px; border-bottom:${isShipsLog ? '2px double #b89f72' : isBlank ? '2px solid #e2e8f0' : '4px solid #d97706'};">
              <img src="https://www.theshipinnporlockweir.co.uk/icons/ship-inn-email-logo.png" alt="The Ship Inn" width="70" height="70" style="display:block; margin:0 auto 12px auto; background:#ffffff; border-radius:50%; padding:5px;${isShipsLog ? ' border:1px solid #cbb68d;' : ''}" />
              ${draft.eyebrow.trim()
      ? `<p style="margin:0 0 8px 0; font-family:Arial, Helvetica, sans-serif; font-size:11px; font-weight:bold; letter-spacing:2px; text-transform:uppercase; color:${eyebrowCol};">
                ${escapeHtml(draft.eyebrow)}
              </p>`
      : ''
    }
              <h1 style="margin:0 0 8px 0; font-family:Georgia, serif; font-size:30px; line-height:1.15; color:${headerText}; font-weight:bold;">
                ${escapeHtml(draft.headline)}
              </h1>
              <p style="margin:0; font-family:Arial, Helvetica, sans-serif; font-size:14px; font-weight:bold; color:${subCol};">
                ${escapeHtml(draft.subheadline)}
              </p>
            </td>
          </tr>

          ${safeHeroImageUrl
      ? `<!-- Hero Image -->
          <tr>
            <td align="center" style="${isShipsLog ? paperBgCss : `background-color:${isBlank ? '#ffffff' : '#0f172a'};`} padding:16px 22px;">
              <a href="${escapeHtml(trackedHeroUrl)}" target="_blank" style="text-decoration:none; display:inline-block;">
                <img src="${escapeHtml(safeHeroImageUrl)}" alt="${escapeHtml(draft.headline)}" width="${heroWidthPx}" style="display:block; margin:0 auto; width:100%; max-width:${heroWidthPx}px; height:auto; border-radius:10px; border:${isShipsLog ? '2px solid #b89f72' : isBlank ? '1px solid #e2e8f0' : '2px solid #f59e0b'};" />
              </a>
              ${draft.heroCaption
        ? `<p style="margin:9px 0 0 0; font-family:${isShipsLog ? "Georgia, 'Times New Roman', serif; font-style:italic" : 'Arial, Helvetica, sans-serif; font-weight:bold'}; font-size:12px; color:${isLightHeader ? '#475569' : '#fcd34d'};">${escapeHtml(draft.heroCaption)}</p>`
        : ''
      }
            </td>
          </tr>`
      : ''
    }

          <!-- Body Copy & CTAs -->
          <tr>
            <td style="padding:28px 28px 24px 28px; ${paperBgCss}">
              ${paragraphs}
              ${galleryBlockHtml}
              ${promoBlockHtml}

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 10px 0;">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(trackedPrimaryUrl)}" target="_blank" style="display:inline-block; background-color:${isShipsLog ? '#0a192f' : '#d97706'}; color:${isShipsLog ? '#fcd34d' : '#0a192f'}; font-family:Arial, Helvetica, sans-serif; font-size:15px; font-weight:bold; text-decoration:none; padding:13px 26px; border-radius:10px;">
                      ${escapeHtml(draft.primaryCtaText)}
                    </a>
                  </td>
                </tr>
              </table>

              ${draft.secondaryCtaText && draft.secondaryCtaUrl
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0 0;">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(trackedSecondaryUrl)}" target="_blank" style="display:inline-block; background-color:${isShipsLog ? '#efe3c6' : '#0a192f'}; color:${isShipsLog ? '#0a192f' : '#fcd34d'};${isShipsLog ? ' border:1px solid #b89f72;' : ''} font-family:Arial, Helvetica, sans-serif; font-size:13px; font-weight:bold; text-decoration:none; padding:11px 22px; border-radius:8px;">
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
            <td align="center" style="background-color:${isShipsLog ? '#ebe0c5' : isBlank ? '#f8fafc' : '#0a192f'}; padding:20px 24px; border-top:${isShipsLog ? '2px double #b89f72' : isBlank ? '1px solid #e2e8f0' : 'none'}; font-family:Arial, Helvetica, sans-serif; font-size:11px; line-height:1.6; color:${isLightHeader ? '#475569' : '#94a3b8'};">
              <p style="margin:0 0 6px 0; color:${isLightHeader ? '#0a192f' : '#e2e8f0'}; font-weight:bold;">
                The Ship Inn, Porlock Weir, Minehead, Somerset, TA24 8PB
              </p>
              <p style="margin:0 0 10px 0;">
                Tel: 01643 863288 &nbsp;|&nbsp;
                <a href="${escapeHtml(trackedFooterUrl)}" style="color:${isLightHeader ? '#1e3a8a' : '#fcd34d'}; text-decoration:none; font-weight:bold;">www.theshipinnporlockweir.co.uk</a>
              </p>
              <p style="margin:0; font-size:10px; color:#64748b;">
                You received this email because you subscribed to updates from The Ship Inn, Porlock Weir.<br/>
                <a href="https://www.theshipinnporlockweir.co.uk/preferences" style="color:${isLightHeader ? '#475569' : '#94a3b8'}; text-decoration:underline;">Update your details &amp; preferences</a> &nbsp;&bull;&nbsp;
                <a href="${unsubHref}" style="color:${isLightHeader ? '#475569' : '#94a3b8'}; text-decoration:underline;">Unsubscribe from future emails</a>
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
